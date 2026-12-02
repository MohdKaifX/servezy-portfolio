begin;

alter table servezy_private.restaurant_tables
  add column table_code text not null unique
  default upper(left(replace(gen_random_uuid()::text, '-', ''), 16));

create function public.servezy_lookup_table_code(p_code text) returns uuid
language sql stable security definer set search_path = '' as $$
  select qr_token from servezy_private.restaurant_tables
  where table_code = upper(translate(btrim(p_code), '- ', '')) and accepting_orders;
$$;
revoke all on function public.servezy_lookup_table_code(text) from public, anon, authenticated;
grant execute on function public.servezy_lookup_table_code(text) to anon, authenticated;

create function public.servezy_staff_rotate_table_code(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_servezy_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
  update servezy_private.restaurant_tables set table_code = default where id = p_id;
  if not found then raise exception 'Table not found'; end if;
end;
$$;
revoke all on function public.servezy_staff_rotate_table_code(uuid) from public, anon, authenticated;
grant execute on function public.servezy_staff_rotate_table_code(uuid) to authenticated;

revoke execute on function public.place_order(uuid, text, text, text, text, jsonb, numeric)
  from public, anon, authenticated;

commit;
