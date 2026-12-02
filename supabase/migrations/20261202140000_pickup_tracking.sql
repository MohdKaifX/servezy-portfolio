begin;

-- Store the tracking credential away from orders, which customers can select through RLS.
create table servezy_private.pickup_tracking (
  order_id uuid primary key references public.orders(id) on delete cascade,
  token uuid not null unique default gen_random_uuid()
);
alter table servezy_private.pickup_tracking enable row level security;
revoke all on servezy_private.pickup_tracking from public, anon, authenticated;

create function public.servezy_track_pickup(p_token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', o.id, 'reference', upper(left(o.id::text, 8)), 'total', o.total,
    'createdAt', o.created_at, 'pickupAt', o.pickup_at, 'counter', o.is_counter, 'status', o.status,
    'items', (select jsonb_agg(jsonb_build_object('name', i.dish_name, 'quantity', i.quantity,
      'unitPrice', i.unit_price) order by i.dish_id) from public.order_items i where i.order_id = o.id)
  )
  from servezy_private.pickup_tracking t join public.orders o on o.id = t.order_id
  where t.token = p_token and o.is_takeaway;
$$;
revoke all on function public.servezy_track_pickup(uuid) from public, anon, authenticated;
grant execute on function public.servezy_track_pickup(uuid) to anon, authenticated;

create or replace function public.servezy_place_pickup_with_bill(
  p_request_id uuid, p_counter boolean, p_name text, p_pickup_at timestamptz,
  p_instructions text, p_items jsonb, p_expected_total numeric
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_order uuid;
  v_token uuid;
begin
  if p_counter is null then raise exception 'Missing pickup type'; end if;
  v_order := public.servezy_place_takeaway_order(p_request_id,
    case when p_counter then 'Counter guest' else p_name end,
    case when p_counter then null else p_pickup_at end,
    p_instructions, p_items, p_expected_total);
  if p_counter then
    update public.orders set is_counter = true where id = v_order and pickup_at is null and customer_name = 'Counter guest' and not is_counter;
  end if;

  insert into servezy_private.pickup_tracking(order_id) values (v_order) on conflict (order_id) do nothing;
  select token into strict v_token from servezy_private.pickup_tracking where order_id = v_order;
  return public.servezy_track_pickup(v_token) || jsonb_build_object('trackingToken', v_token);
end;
$$;

commit;
