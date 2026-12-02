begin;
create unique index categories_name_case_insensitive_idx on public.categories (lower(name));
create function public.servezy_save_category(p_id integer, p_name text, p_visible boolean) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := btrim(p_name);
  v_id integer;
begin
  if not public.is_servezy_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
  if coalesce(char_length(v_name), 0) not between 1 and 40
    or lower(v_name) = 'all' or p_visible is null then
    raise exception 'Use a category name between 1 and 40 characters. All is reserved.';
  end if;
  if p_id is null then
    insert into public.categories(name,is_visible) values (v_name,p_visible) returning id into v_id;
  else
    update public.categories set name=v_name,is_visible=p_visible where id=p_id returning id into v_id;
    if not found then raise exception 'Category no longer exists'; end if;
  end if;
  return v_id;
exception when unique_violation then
  raise exception 'A category with that name already exists.' using errcode = '23505';
end;
$$;
revoke all on function public.servezy_save_category(integer,text,boolean) from public, anon, authenticated;
grant execute on function public.servezy_save_category(integer,text,boolean) to authenticated;
commit;
