begin;

create or replace function public.servezy_staff_kitchen(p_offset integer, p_status text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_servezy_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
  if p_status is null or p_status not in ('all','active','placed','preparing','out_for_delivery','delivered','cancelled') then
    raise exception 'Invalid order status filter' using errcode = '22023';
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(o) || jsonb_build_object('items', (
      select jsonb_agg(jsonb_build_object('name', i.dish_name, 'quantity', i.quantity) order by i.dish_id)
      from public.order_items i where i.order_id = o.id
    )) order by o.created_at asc, o.id asc)
    from (
      select id, instructions, status, created_at, is_takeaway, pickup_at, is_counter, acceptance,
        estimated_pickup_from, estimated_pickup_until
      from public.orders
      where is_takeaway and status = p_status and (acceptance = 'accepted' or acceptance is null)
      order by created_at asc, id asc limit 26 offset greatest(p_offset, 0)
    ) o
  ), '[]'::jsonb);
end;
$$;

commit;
