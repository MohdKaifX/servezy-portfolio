begin;

alter table public.dishes add column prep_minutes integer not null default 10
  check (prep_minutes between 1 and 120);

alter table public.orders
  add column estimated_pickup_from timestamptz,
  add column estimated_pickup_until timestamptz,
  add column ready_at timestamptz;

create function public.servezy_save_dish_with_prep(
  p_id integer, p_category integer, p_name text, p_description text, p_price numeric,
  p_image text, p_emoji text, p_rating text, p_available boolean, p_visible boolean,
  p_prep_minutes integer
) returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_id integer;
begin
  if not public.is_servezy_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
  if p_prep_minutes is null or p_prep_minutes not between 1 and 120 then
    raise exception 'Prep time must be between 1 and 120 minutes' using errcode = '22023';
  end if;
  v_id := public.servezy_save_dish(p_id, p_category, p_name, p_description, p_price,
    p_image, p_emoji, p_rating, p_available, p_visible);
  update public.dishes set prep_minutes = p_prep_minutes where id = v_id;
  return v_id;
end;
$$;

revoke all on function public.servezy_save_dish_with_prep(integer,integer,text,text,numeric,text,text,text,boolean,boolean,integer) from public, anon, authenticated;
grant execute on function public.servezy_save_dish_with_prep(integer,integer,text,text,numeric,text,text,text,boolean,boolean,integer) to authenticated;

create function servezy_private.record_pickup_timing() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_now timestamptz := statement_timestamp();
  v_prep integer;
  v_queue integer;
begin
  if not new.is_takeaway then return new; end if;

  if new.acceptance = 'accepted' and old.acceptance is distinct from 'accepted' then
    select coalesce(max(d.prep_minutes), 10) + least(10, greatest(0, coalesce(sum(i.quantity), 1) - 1))::integer
      into v_prep
      from public.order_items i join public.dishes d on d.id = i.dish_id where i.order_id = new.id;
    select least(count(*), 10)::integer into v_queue
      from public.orders o
      where o.id <> new.id and o.is_takeaway and o.acceptance = 'accepted'
        and o.status in ('placed', 'preparing')
        and (o.pickup_at is null or o.pickup_at <= greatest(v_now, new.pickup_at) + interval '30 minutes');

    new.estimated_pickup_from := greatest(new.pickup_at, v_now + make_interval(mins => v_prep + 3 * v_queue));
    new.estimated_pickup_until := new.estimated_pickup_from + interval '5 minutes';
  end if;

  if new.status = 'out_for_delivery' and old.status is distinct from new.status then
    new.ready_at := coalesce(old.ready_at, v_now);
  end if;
  return new;
end;
$$;
revoke all on function servezy_private.record_pickup_timing() from public, anon, authenticated;

create trigger record_pickup_timing before update of acceptance, status on public.orders
for each row execute function servezy_private.record_pickup_timing();

create or replace function public.servezy_track_pickup(p_token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', o.id, 'reference', upper(left(o.id::text, 8)), 'total', o.total,
    'createdAt', o.created_at, 'pickupAt', o.pickup_at, 'counter', o.is_counter, 'status', o.status,
    'acceptance', o.acceptance, 'paidAt', o.paid_at, 'paymentMethod', o.payment_method,
    'estimatedPickupFrom', o.estimated_pickup_from, 'estimatedPickupUntil', o.estimated_pickup_until,
    'items', (select jsonb_agg(jsonb_build_object('name', i.dish_name, 'quantity', i.quantity,
      'unitPrice', i.unit_price) order by i.dish_id) from public.order_items i where i.order_id = o.id)
  )
  from servezy_private.pickup_tracking t join public.orders o on o.id = t.order_id
  where t.token = p_token and o.is_takeaway;
$$;

commit;
