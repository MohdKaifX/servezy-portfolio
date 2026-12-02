begin;
alter table public.orders
  add column is_takeaway boolean not null default false,
  add column pickup_at timestamptz,
  add constraint orders_takeaway_details check ((not is_takeaway or table_id is null) and (is_takeaway or pickup_at is null));
create unique index orders_takeaway_request_idx on public.orders(request_id) where is_takeaway;
create index orders_takeaway_recent_idx on public.orders(created_at desc) where is_takeaway;

create function public.servezy_place_takeaway_order(
  p_request_id uuid, p_name text, p_pickup_at timestamptz, p_instructions text, p_items jsonb, p_expected_total numeric
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_order uuid;
  v_count integer;
  v_total numeric;
  v_items jsonb;
begin
  if p_request_id is null then raise exception 'Missing request ID'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('servezy-takeaway-create', 0));
  select id into v_order from public.orders where is_takeaway and request_id = p_request_id;
  if found then return v_order; end if;
  if coalesce(char_length(btrim(p_name)), 0) not between 2 and 100 then raise exception 'Enter your pickup name'; end if;
  if p_pickup_at is not null and (p_pickup_at <= now() or p_pickup_at > now() + interval '24 hours') then
    raise exception 'Choose a pickup time within the next 24 hours.';
  end if;
  if char_length(coalesce(p_instructions, '')) > 500 then raise exception 'Instructions are too long'; end if;
  if (select count(*) from public.orders where is_takeaway and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'Takeaway is busy. Wait a minute before trying again.';
  end if;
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


  insert into public.orders(request_id, customer_name, phone, address, instructions, total, is_takeaway, pickup_at)
  values (p_request_id, btrim(p_name), '', '', btrim(coalesce(p_instructions, '')), v_total, true, p_pickup_at)
  returning id into v_order;
  insert into public.order_items(order_id, dish_id, dish_name, unit_price, quantity)
  select v_order, x.dish_id, x.dish_name, x.unit_price, x.quantity
  from jsonb_to_recordset(v_items) x(dish_id integer, dish_name text, unit_price numeric, quantity integer);
  return v_order;
end;
$$;
revoke all on function public.servezy_place_takeaway_order(uuid,text,timestamptz,text,jsonb,numeric) from public, anon, authenticated;
grant execute on function public.servezy_place_takeaway_order(uuid,text,timestamptz,text,jsonb,numeric) to anon, authenticated;
revoke execute on function public.servezy_lookup_table_code(text), public.servezy_staff_rotate_table_code(uuid) from public, anon, authenticated;
create or replace function public.servezy_staff_tables() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_servezy_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(t) - 'table_code' order by t.label) from servezy_private.restaurant_tables t), '[]'::jsonb);
end;
$$;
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
    from (select id, customer_name, phone, address, instructions, total, status, created_at, table_label, is_takeaway, pickup_at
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
    from (select id, customer_name, phone, address, instructions, total, status, created_at, table_label, is_takeaway, pickup_at
      from public.orders where id = p_order_id) o
  ), '[]'::jsonb);
end;
$$;
commit;
