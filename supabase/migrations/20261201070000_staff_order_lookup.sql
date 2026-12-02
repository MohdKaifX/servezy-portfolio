begin;
create function public.servezy_staff_find_order(p_order_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_servezy_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_build_array(to_jsonb(o) || jsonb_build_object('items', (
      select jsonb_agg(jsonb_build_object('name', i.dish_name, 'quantity', i.quantity, 'price', i.unit_price) order by i.dish_id)
      from public.order_items i where i.order_id = o.id
    )))
    from (select id, customer_name, phone, address, instructions, total, status, created_at
      from public.orders where id = p_order_id) o
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.servezy_staff_find_order(uuid) from public, anon, authenticated;
grant execute on function public.servezy_staff_find_order(uuid) to authenticated;
commit;
