begin;
create or replace function public.servezy_place_pickup_with_bill(
  p_request_id uuid, p_counter boolean, p_name text, p_pickup_at timestamptz,
  p_instructions text, p_items jsonb, p_expected_total numeric
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_order uuid;
  v_token uuid;
begin
  if p_counter and (auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous', 'false') = 'true') then
    raise exception 'Sign in to place a counter order.' using errcode = '42501';
  end if;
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
