begin;
create or replace function public.servezy_place_pickup_with_bill(
  p_request_id uuid, p_counter boolean, p_name text, p_pickup_at timestamptz,
  p_instructions text, p_items jsonb, p_expected_total numeric
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_order uuid;
  v_token uuid;
  v_user uuid := auth.uid();
  v_existing public.orders%rowtype;
begin
  if p_counter and (v_user is null or coalesce(auth.jwt()->>'is_anonymous', 'false') = 'true') then
    raise exception 'Sign in to place a counter order.' using errcode = '42501';
  end if;
  if p_counter is null then raise exception 'Missing pickup type'; end if;
  -- Use the same lock as the pickup insert so ownership checks and retries are atomic.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('servezy-takeaway-create', 0));
  select * into v_existing from public.orders where is_takeaway and request_id = p_request_id;
  if found and (v_existing.is_counter is distinct from p_counter
      or (p_counter and v_existing.user_id is distinct from v_user)) then
    raise exception 'This order request belongs to another checkout.' using errcode = '42501';
  end if;
  v_order := public.servezy_place_takeaway_order(p_request_id,
    case when p_counter then 'Counter guest' else p_name end,
    case when p_counter then null else p_pickup_at end,
    p_instructions, p_items, p_expected_total);
  if p_counter then
    update public.orders set is_counter = true, user_id = v_user where id = v_order and pickup_at is null and customer_name = 'Counter guest' and not is_counter;
  end if;

  insert into servezy_private.pickup_tracking(order_id) values (v_order) on conflict (order_id) do nothing;
  select token into strict v_token from servezy_private.pickup_tracking where order_id = v_order;
  return public.servezy_track_pickup(v_token) || jsonb_build_object('trackingToken', v_token);
end;
$$;

create function public.servezy_my_pickup_tracking(p_order_id uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select t.token from servezy_private.pickup_tracking t
  join public.orders o on o.id = t.order_id
  where o.id = p_order_id and o.is_takeaway and o.user_id = (select auth.uid());
$$;
revoke all on function public.servezy_my_pickup_tracking(uuid) from public, anon, authenticated;
grant execute on function public.servezy_my_pickup_tracking(uuid) to authenticated;

commit;
