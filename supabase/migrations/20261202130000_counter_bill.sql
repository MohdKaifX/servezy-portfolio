begin;
alter table public.orders add column is_counter boolean not null default false,
  add constraint orders_counter_details check (not is_counter or (is_takeaway and pickup_at is null));
create function public.servezy_place_pickup_with_bill(
  p_request_id uuid, p_counter boolean, p_name text, p_pickup_at timestamptz,
  p_instructions text, p_items jsonb, p_expected_total numeric
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_order uuid;
begin
  if p_counter is null then raise exception 'Missing pickup type'; end if;
  v_order := public.servezy_place_takeaway_order(p_request_id,
    case when p_counter then 'Counter guest' else p_name end,
    case when p_counter then null else p_pickup_at end,
    p_instructions, p_items, p_expected_total);
  if p_counter then
    update public.orders set is_counter = true where id = v_order and pickup_at is null and customer_name = 'Counter guest';
  end if;
  return (select jsonb_build_object(
    'id', o.id, 'reference', upper(left(o.id::text, 8)), 'total', o.total,
    'createdAt', o.created_at, 'pickupAt', o.pickup_at, 'counter', o.is_counter,
    'items', (select jsonb_agg(jsonb_build_object('name', i.dish_name, 'quantity', i.quantity,
      'unitPrice', i.unit_price) order by i.dish_id) from public.order_items i where i.order_id = o.id)
  ) from public.orders o where o.id = v_order);
end;
$$;
revoke all on function public.servezy_place_pickup_with_bill(uuid, boolean, text, timestamptz, text, jsonb, numeric) from public, anon, authenticated;
grant execute on function public.servezy_place_pickup_with_bill(uuid, boolean, text, timestamptz, text, jsonb, numeric) to anon, authenticated;
revoke execute on function public.servezy_place_table_order(uuid, uuid, text, jsonb, numeric) from public, anon, authenticated;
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
    from (select id, customer_name, phone, address, instructions, total, status, created_at, table_label, is_takeaway, pickup_at, is_counter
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
    from (select id, customer_name, phone, address, instructions, total, status, created_at, table_label, is_takeaway, pickup_at, is_counter
      from public.orders where id = p_order_id) o
  ), '[]'::jsonb);
end;
$$;
create index orders_pickup_reference_idx on public.orders ((left(id::text, 8))) where is_takeaway;
create function public.servezy_staff_find_pickup_reference(p_reference text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_servezy_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(payload.order_data order by o.created_at desc)
    from public.orders o
    cross join lateral jsonb_array_elements(public.servezy_staff_find_order(o.id)) payload(order_data)
    where o.is_takeaway and left(o.id::text, 8) = lower(p_reference)), '[]'::jsonb);
end;
$$;
revoke all on function public.servezy_staff_find_pickup_reference(text) from public, anon, authenticated;
grant execute on function public.servezy_staff_find_pickup_reference(text) to authenticated;
commit;
