begin;
alter table public.orders
  add column acceptance text check (acceptance in ('pending','accepted','rejected')),
  add column paid_at timestamptz,
  add column payment_method text check (payment_method in ('cash','upi')),
  add constraint orders_payment_pair check ((paid_at is null) = (payment_method is null));
alter table public.orders alter column acceptance set default 'pending';

create function public.servezy_decide_pickup(p_id uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_servezy_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
  if p_accept is null then raise exception 'Choose accept or reject'; end if;
  update public.orders set acceptance = case when p_accept then 'accepted' else 'rejected' end,
    status = case when p_accept then 'placed' else 'cancelled' end
  where id = p_id and is_takeaway and acceptance = 'pending' and status = 'placed';
  if not found then raise exception 'Order already updated. Refresh and try again.'; end if;
end;
$$;

create function public.servezy_record_pickup_payment(p_id uuid, p_method text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_servezy_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
  if p_method is null or p_method not in ('cash','upi') then raise exception 'Choose Cash or UPI'; end if;
  update public.orders set payment_method = p_method, paid_at = now()
    where id = p_id and is_takeaway and acceptance = 'accepted'
      and status in ('placed','preparing','out_for_delivery') and paid_at is null;
  if not found then raise exception 'Order is not eligible for payment. Refresh and try again.'; end if;
end;
$$;

create or replace function public.servezy_set_order_status(p_id uuid, p_current text, p_next text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_servezy_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
  if not coalesce(
    (p_current = 'placed' and p_next in ('preparing','cancelled')) or
    (p_current = 'preparing' and p_next in ('out_for_delivery','cancelled')) or
    (p_current = 'out_for_delivery' and p_next = 'delivered'), false
  ) then raise exception 'Invalid status transition'; end if;
  update public.orders set status = p_next, delivered_at = case when p_next = 'delivered' then now() end
  where id = p_id and status = p_current
    and (not is_takeaway or acceptance is null or acceptance = 'accepted')
    and (p_next <> 'delivered' or not is_takeaway or acceptance is null or paid_at is not null)
    and (p_next <> 'cancelled' or paid_at is null);
  if not found then raise exception 'Order changed or acceptance/payment is required. Refresh and try again.'; end if;
end;
$$;

revoke all on function public.servezy_decide_pickup(uuid, boolean), public.servezy_record_pickup_payment(uuid,text) from public, anon, authenticated;
grant execute on function public.servezy_decide_pickup(uuid, boolean), public.servezy_record_pickup_payment(uuid,text) to authenticated;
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
    from (select id, customer_name, phone, address, instructions, total, status, created_at, table_label, is_takeaway, pickup_at, is_counter, acceptance, paid_at, payment_method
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
    from (select id, customer_name, phone, address, instructions, total, status, created_at, table_label, is_takeaway, pickup_at, is_counter, acceptance, paid_at, payment_method
      from public.orders where id = p_order_id) o
  ), '[]'::jsonb);
end;
$$;
create or replace function public.servezy_staff_kitchen(p_offset integer, p_status text) returns jsonb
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
    )) order by o.created_at asc, o.id asc)
    from (select id, customer_name, phone, address, instructions, total, status, created_at, table_label, is_takeaway, pickup_at, is_counter, acceptance, paid_at, payment_method
      from public.orders
      where is_takeaway and status = p_status
      order by created_at asc, id asc limit 26 offset greatest(p_offset, 0)) o
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.servezy_staff_kitchen(integer,text) from public, anon, authenticated;
grant execute on function public.servezy_staff_kitchen(integer,text) to authenticated;
create or replace function public.servezy_track_pickup(p_token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', o.id, 'reference', upper(left(o.id::text, 8)), 'total', o.total,
    'createdAt', o.created_at, 'pickupAt', o.pickup_at, 'counter', o.is_counter, 'status', o.status,
    'acceptance', o.acceptance, 'paidAt', o.paid_at, 'paymentMethod', o.payment_method,
    'items', (select jsonb_agg(jsonb_build_object('name', i.dish_name, 'quantity', i.quantity,
      'unitPrice', i.unit_price) order by i.dish_id) from public.order_items i where i.order_id = o.id)
  )
  from servezy_private.pickup_tracking t join public.orders o on o.id = t.order_id
  where t.token = p_token and o.is_takeaway;
$$;
commit;
