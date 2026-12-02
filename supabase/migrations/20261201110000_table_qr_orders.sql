begin;

create table servezy_private.restaurant_tables (
  id uuid primary key default gen_random_uuid(),
  label text not null unique check (char_length(btrim(label)) between 1 and 40),
  qr_token uuid not null unique default gen_random_uuid(),
  accepting_orders boolean not null default false
);
alter table servezy_private.restaurant_tables enable row level security;
revoke all on servezy_private.restaurant_tables from public, anon, authenticated;

alter table public.orders
  add column table_id uuid references servezy_private.restaurant_tables,
  add column table_label text,
  add constraint orders_table_details check ((table_id is null) = (table_label is null));
create unique index orders_table_request_idx on public.orders(table_id, request_id) where table_id is not null;
create index orders_table_recent_idx on public.orders(table_id, created_at desc) where table_id is not null;

create function public.servezy_lookup_table(p_token uuid) returns text
language sql stable security definer set search_path = '' as $$
  select label from servezy_private.restaurant_tables where qr_token = p_token and accepting_orders;
$$;

create function public.servezy_staff_tables() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_servezy_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(t) order by t.label) from servezy_private.restaurant_tables t), '[]'::jsonb);
end;
$$;

create function public.servezy_staff_save_table(p_id uuid, p_label text, p_accepting boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_servezy_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
  if coalesce(char_length(btrim(p_label)), 0) not between 1 and 40 or p_accepting is null then
    raise exception 'Enter a table label of 1 to 40 characters.';
  end if;
  if p_id is null then
    insert into servezy_private.restaurant_tables(label, accepting_orders) values (btrim(p_label), p_accepting);
  else
    update servezy_private.restaurant_tables set label = btrim(p_label), accepting_orders = p_accepting where id = p_id;
    if not found then raise exception 'Table not found'; end if;
  end if;
end;
$$;

create function public.servezy_place_table_order(
  p_token uuid, p_request_id uuid, p_instructions text, p_items jsonb, p_expected_total numeric
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_table servezy_private.restaurant_tables%rowtype;
  v_order uuid;
  v_count integer;
  v_total numeric;
  v_items jsonb;
begin
  if p_request_id is null then raise exception 'Missing request ID'; end if;
  select * into v_table from servezy_private.restaurant_tables where qr_token = p_token for update;
  if not found then raise exception 'This table QR is invalid.'; end if;
  select id into v_order from public.orders where table_id = v_table.id and request_id = p_request_id;
  if found then return v_order; end if;
  if not v_table.accepting_orders then raise exception 'This table is not accepting orders. Ask a staff member.'; end if;
  if (select count(*) from public.orders where table_id = v_table.id
        and created_at > now() - interval '1 minute') >= 5 then
    raise exception 'Too many recent orders for this table. Wait a minute or ask a staff member.';
  end if;
  if char_length(coalesce(p_instructions, '')) > 500 then raise exception 'Instructions are too long'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Invalid cart';
  end if;
  if jsonb_array_length(p_items) not between 1 and 100 then
    raise exception 'Invalid cart size';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_items) x(dish_id integer, quantity integer)
    where x.dish_id is null or coalesce(x.quantity, 0) not between 1 and 99
  ) then
    raise exception 'Invalid dish or quantity';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_items) x(dish_id integer, quantity integer)
    group by x.dish_id having count(*) > 1
  ) then
    raise exception 'Duplicate dish';
  end if;

  select count(*), sum(d.price * x.quantity), jsonb_agg(jsonb_build_object(
    'dish_id', d.id, 'dish_name', d.name, 'unit_price', d.price, 'quantity', x.quantity
  )) into v_count, v_total, v_items
  from jsonb_to_recordset(p_items) x(dish_id integer, quantity integer)
  join public.dishes d on d.id = x.dish_id and d.is_available and d.is_visible
  join public.categories c on c.id = d.category_id and c.is_visible;

  if v_count <> jsonb_array_length(p_items) then
    raise exception 'Some dishes are no longer available';
  end if;
  if v_total is distinct from p_expected_total then
    raise exception 'Menu prices changed. Review your cart and try again.';
  end if;

  insert into public.orders (table_id, table_label, request_id, customer_name, phone, address, instructions, total)
  values (v_table.id, v_table.label, p_request_id, 'Dine-in guest', '', '',
    btrim(coalesce(p_instructions, '')), v_total) returning id into v_order;

  insert into public.order_items (order_id, dish_id, dish_name, unit_price, quantity)
  select v_order, x.dish_id, x.dish_name, x.unit_price, x.quantity
  from jsonb_to_recordset(v_items) x(dish_id integer, dish_name text, unit_price numeric, quantity integer);

  return v_order;
end;
$$;

revoke all on function public.servezy_lookup_table(uuid),
  public.servezy_place_table_order(uuid, uuid, text, jsonb, numeric),
  public.servezy_staff_tables(), public.servezy_staff_save_table(uuid, text, boolean)
  from public, anon, authenticated;
grant execute on function public.servezy_lookup_table(uuid),
  public.servezy_place_table_order(uuid, uuid, text, jsonb, numeric) to anon, authenticated;
grant execute on function public.servezy_staff_tables(),
  public.servezy_staff_save_table(uuid, text, boolean) to authenticated;

create or replace function public.servezy_staff_orders(p_offset integer, p_status text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_servezy_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
  if p_status is null or p_status not in ('all','active','placed','preparing','out_for_delivery','delivered','cancelled') then
    raise exception 'Invalid order status filter' using errcode = '22023';
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(o) || jsonb_build_object('items', (
      select jsonb_agg(jsonb_build_object('name', i.dish_name, 'quantity', i.quantity, 'price', i.unit_price) order by i.dish_id)
      from public.order_items i where i.order_id = o.id
    )) order by o.created_at desc, o.id desc)
    from (select id, customer_name, phone, address, instructions, total, status, created_at, table_label
      from public.orders
      where p_status = 'all' or status = p_status
        or (p_status = 'active' and status in ('placed','preparing','out_for_delivery'))
      order by created_at desc, id desc limit 26 offset greatest(p_offset, 0)) o
  ), '[]'::jsonb);
end;
$$;

create or replace function public.servezy_staff_find_order(p_order_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_servezy_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_build_array(to_jsonb(o) || jsonb_build_object('items', (
      select jsonb_agg(jsonb_build_object('name', i.dish_name, 'quantity', i.quantity, 'price', i.unit_price) order by i.dish_id)
      from public.order_items i where i.order_id = o.id
    )))
    from (select id, customer_name, phone, address, instructions, total, status, created_at, table_label
      from public.orders where id = p_order_id) o
  ), '[]'::jsonb);
end;
$$;
commit;
