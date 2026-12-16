begin;

alter table public.dishes add column addons jsonb not null default '[]';
create function servezy_private.configure_dish_addons()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_category text;
begin
  select lower(name) into v_category from public.categories where id = new.category_id;
  new.addons := case
  when v_category = 'burger' and new.name ~* 'burger' then '[{"id":"extra-cheese","label":"Extra cheese","price":30},{"id":"no-onion","label":"No onion","price":0},{"id":"spicy","label":"Make it spicy","price":0}]'::jsonb
  when v_category = 'pizza' and new.name ~* 'pizza' then '[{"id":"extra-cheese","label":"Extra cheese","price":40},{"id":"no-onion","label":"No onion","price":0},{"id":"jalapenos","label":"Extra jalapeños","price":25}]'::jsonb
  else '[]'::jsonb end;
  return new;
end;
$$;
revoke all on function servezy_private.configure_dish_addons() from public, anon, authenticated;
create trigger configure_dish_addons before insert or update of name, category_id on public.dishes
for each row execute function servezy_private.configure_dish_addons();
update public.dishes d set name = d.name
from public.categories c where c.id = d.category_id and lower(c.name) in ('burger','pizza')
  and d.name ~* '(burger|pizza)';

alter table public.order_items add column addon_ids text[] not null default '{}';
alter table public.order_items drop constraint order_items_pkey;
alter table public.order_items add primary key (order_id, dish_id, addon_ids);

create or replace function public.servezy_place_takeaway_order(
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
  if jsonb_typeof(p_items) is distinct from 'array' then raise exception 'Invalid cart'; end if;
  if jsonb_array_length(p_items) not between 1 and 100 then raise exception 'Invalid cart size'; end if;
  if exists (
    select 1 from jsonb_to_recordset(p_items) x(dish_id integer, quantity integer, addon_ids text[])
    where x.dish_id is null or coalesce(x.quantity, 0) not between 1 and 99 or coalesce(cardinality(x.addon_ids), 0) > 3
  ) then raise exception 'Invalid dish, quantity or add-ons'; end if;

  with requested as (
    select x.dish_id, x.quantity, array(select k from unnest(x.addon_ids) k order by k) addon_ids
    from jsonb_to_recordset(p_items) x(dish_id integer, quantity integer, addon_ids text[])
  ), priced as (
    select d.id, d.name || coalesce(' (' || extras.labels || ')', '') as dish_name,
      d.price + extras.price as unit_price, x.quantity, x.addon_ids
    from requested x
    join public.dishes d on d.id = x.dish_id and d.is_available and d.is_visible
    join public.categories c on c.id = d.category_id and c.is_visible
    cross join lateral (
      select count(*) as matched, coalesce(sum(a.price), 0) as price, string_agg(a.label, ', ' order by a.id) as labels
      from jsonb_to_recordset(d.addons) a(id text, label text, price numeric)
      where a.id = any(x.addon_ids)
    ) extras
    where extras.matched = cardinality(x.addon_ids)
  )
  select count(*), sum(unit_price * quantity), jsonb_agg(to_jsonb(priced))
  into v_count, v_total, v_items from priced;

  if v_count <> jsonb_array_length(p_items) then raise exception 'Some dishes or add-ons are no longer available'; end if;
  if exists (
    select 1 from jsonb_to_recordset(v_items) x(id integer, addon_ids text[]) group by x.id, x.addon_ids having count(*) > 1
  ) then raise exception 'Duplicate cart line'; end if;
  if v_total is distinct from p_expected_total then raise exception 'Menu prices changed. Review your cart and try again.'; end if;

  insert into public.orders(request_id, customer_name, phone, address, instructions, total, is_takeaway, pickup_at)
  values (p_request_id, btrim(p_name), '', '', btrim(coalesce(p_instructions, '')), v_total, true, p_pickup_at)
  returning id into v_order;
  insert into public.order_items(order_id, dish_id, dish_name, unit_price, quantity, addon_ids)
  select v_order, x.id, x.dish_name, x.unit_price, x.quantity, x.addon_ids
  from jsonb_to_recordset(v_items) x(id integer, dish_name text, unit_price numeric, quantity integer, addon_ids text[]);
  return v_order;
end;
$$;

create function public.servezy_cancel_my_pickup(p_token uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  update public.orders o set status = 'cancelled', acceptance = case when o.acceptance = 'pending' then null else o.acceptance end
  from servezy_private.pickup_tracking t
  where t.token = p_token and t.order_id = o.id and o.is_takeaway
    and (o.user_id = auth.uid() or (o.user_id is null and o.is_counter))
    and o.status = 'placed' and o.paid_at is null
    and clock_timestamp() < o.created_at + interval '60 seconds';
  if not found then
    raise exception 'This order can no longer be cancelled online.' using errcode = '22023';
  end if;
  return public.servezy_track_pickup(p_token);
end;
$$;
revoke all on function public.servezy_cancel_my_pickup(uuid) from public, anon, authenticated;
grant execute on function public.servezy_cancel_my_pickup(uuid) to anon, authenticated;

commit;
