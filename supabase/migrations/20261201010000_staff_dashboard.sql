begin;
create table servezy_private.staff (
  user_id uuid primary key references auth.users on delete cascade
);
alter table servezy_private.staff enable row level security;
revoke all on servezy_private.staff from public, anon, authenticated;
alter table public.orders add column delivered_at timestamptz;
create index orders_delivered_at_idx on public.orders(delivered_at) where delivered_at is not null;
create index orders_created_at_idx on public.orders(created_at desc, id desc);

create function public.is_servezy_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from servezy_private.staff where user_id = (select auth.uid()));
$$;

create function public.servezy_staff_orders(p_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_servezy_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(o) || jsonb_build_object('items', (
      select jsonb_agg(jsonb_build_object('name', i.dish_name, 'quantity', i.quantity, 'price', i.unit_price) order by i.dish_id)
      from public.order_items i where i.order_id = o.id
    )) order by o.created_at desc, o.id desc)
    from (select id, customer_name, phone, address, instructions, total, status, created_at
      from public.orders order by created_at desc, id desc limit 26 offset greatest(p_offset, 0)) o
  ), '[]'::jsonb);
end;
$$;

create function public.servezy_set_order_status(p_id uuid, p_current text, p_next text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_servezy_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
  if not coalesce(
    (p_current = 'placed' and p_next in ('preparing','cancelled')) or
    (p_current = 'preparing' and p_next in ('out_for_delivery','cancelled')) or
    (p_current = 'out_for_delivery' and p_next = 'delivered'), false
  ) then raise exception 'Invalid status transition'; end if;
  update public.orders set status = p_next, delivered_at = case when p_next = 'delivered' then now() end
  where id = p_id and status = p_current;
  if not found then raise exception 'Order changed. Refresh and try again.'; end if;
end;
$$;

create function public.servezy_staff_menu() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_servezy_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
  return jsonb_build_object(
    'categories', coalesce((select jsonb_agg(to_jsonb(c) order by c.name) from public.categories c), '[]'::jsonb),
    'dishes', coalesce((select jsonb_agg(to_jsonb(d) order by d.name, d.id) from public.dishes d), '[]'::jsonb)
  );
end;
$$;

create function public.servezy_save_dish(
  p_id integer, p_category integer, p_name text, p_description text, p_price numeric,
  p_image text, p_emoji text, p_rating text, p_available boolean, p_visible boolean
) returns integer language plpgsql security definer set search_path = '' as $$
declare v_id integer;
begin
  if not public.is_servezy_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
  if coalesce(char_length(btrim(p_name)), 0) not between 1 and 100
    or coalesce(char_length(btrim(p_description)), 0) not between 1 and 800
    or p_price is null or p_price < 0 or p_price > 99999999.99 or p_price <> round(p_price, 2)
    or coalesce(p_image, '') !~ '^https://[^[:space:]]+$' or char_length(p_image) > 1500
    or coalesce(char_length(btrim(p_emoji)), 0) not between 1 and 16
    or coalesce(p_rating, '') !~ '^([0-4]([.][0-9])?|5([.]0)?)$'
    or p_available is null or p_visible is null then raise exception 'Invalid dish details'; end if;
  if p_id is null then
    insert into public.dishes(category_id,name,description,price,image,emoji,rating,is_available,is_visible)
      values(p_category,btrim(p_name),btrim(p_description),p_price,p_image,btrim(p_emoji),p_rating,p_available,p_visible)
      returning id into v_id;
  else
    update public.dishes set category_id=p_category,name=btrim(p_name),description=btrim(p_description),
      price=p_price,image=p_image,emoji=btrim(p_emoji),rating=p_rating,is_available=p_available,is_visible=p_visible
    where id=p_id returning id into v_id;
    if not found then raise exception 'Dish no longer exists'; end if;
  end if;
  return v_id;
end;
$$;

create function public.servezy_sales_today() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_day date := (now() at time zone 'Asia/Kolkata')::date;
  v_start timestamptz := v_day::timestamp at time zone 'Asia/Kolkata';
  v_end timestamptz := (v_day + 1)::timestamp at time zone 'Asia/Kolkata';
begin
  if not public.is_servezy_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
  return jsonb_build_object(
    'date', v_day,
    'orders', (select count(*) from public.orders where created_at >= v_start and created_at < v_end),
    'delivered', (select count(*) from public.orders where delivered_at >= v_start and delivered_at < v_end),
    'revenue', (select coalesce(sum(total), 0) from public.orders where delivered_at >= v_start and delivered_at < v_end),
    'popular', coalesce((select jsonb_agg(to_jsonb(t) order by t.quantity desc, t.name)
      from (select (array_agg(i.dish_name order by o.delivered_at desc, o.id desc))[1] as name,
        sum(i.quantity) as quantity
        from public.order_items i join public.orders o on o.id = i.order_id
        where o.delivered_at >= v_start and o.delivered_at < v_end
        group by i.dish_id order by quantity desc, name, i.dish_id limit 5) t), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.is_servezy_staff(), public.servezy_staff_orders(integer),
  public.servezy_set_order_status(uuid,text,text), public.servezy_staff_menu(),
  public.servezy_save_dish(integer,integer,text,text,numeric,text,text,text,boolean,boolean),
  public.servezy_sales_today() from public, anon, authenticated;
grant execute on function public.is_servezy_staff(), public.servezy_staff_orders(integer),
  public.servezy_set_order_status(uuid,text,text), public.servezy_staff_menu(),
  public.servezy_save_dish(integer,integer,text,text,numeric,text,text,text,boolean,boolean),
  public.servezy_sales_today() to authenticated;
commit;
