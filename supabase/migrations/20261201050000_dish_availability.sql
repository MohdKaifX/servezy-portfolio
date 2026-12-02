begin;
create function public.servezy_set_dish_availability(p_id integer, p_available boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_servezy_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
  if p_available is null then raise exception 'Choose an availability status.' using errcode = '22023'; end if;
  update public.dishes set is_available=p_available where id=p_id;
  if not found then raise exception 'Dish no longer exists'; end if;
end;
$$;
revoke all on function public.servezy_set_dish_availability(integer,boolean) from public, anon, authenticated;
grant execute on function public.servezy_set_dish_availability(integer,boolean) to authenticated;
commit;
