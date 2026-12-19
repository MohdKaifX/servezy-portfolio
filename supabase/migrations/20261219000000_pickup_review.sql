begin;

-- Never expose a customer-entered test marker as a reporting control.
alter table public.orders add column is_test boolean not null default false;

create function public.servezy_set_test_order(p_id uuid, p_test boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_servezy_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
  if p_test is null then raise exception 'Choose a reporting status'; end if;
  update public.orders set is_test = p_test where id = p_id;
  if not found then raise exception 'Order not found'; end if;
end;
$$;
revoke all on function public.servezy_set_test_order(uuid,boolean) from public, anon, authenticated;
grant execute on function public.servezy_set_test_order(uuid,boolean) to authenticated;

alter table public.dishes add column dietary_label text not null default 'unverified'
  check (dietary_label in ('unverified','vegetarian','non-vegetarian','vegan')),
  add column ingredients text not null default '' check (char_length(ingredients) <= 800),
  add column allergen_notes text not null default '' check (char_length(allergen_notes) <= 500);
-- Zero-priced drafts are allowed only when hidden and unavailable; published food must have a positive price.
alter table public.dishes add constraint published_dish_positive_price
  check (price > 0 or (not is_visible and not is_available));

create function public.servezy_save_dish_details(
  p_id integer, p_category integer, p_name text, p_description text, p_price numeric,
  p_image text, p_emoji text, p_rating text, p_available boolean, p_visible boolean,
  p_prep_minutes integer, p_dietary_label text, p_ingredients text, p_allergen_notes text
) returns integer language plpgsql security definer set search_path = '' as $$
declare v_id integer;
begin
  if not public.is_servezy_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
  if p_price is null or (p_price <= 0 and (p_available or p_visible)) then
    raise exception 'Published or available dishes require a positive price.' using errcode = '22023';
  end if;
  if p_dietary_label is null or p_dietary_label not in ('unverified','vegetarian','non-vegetarian','vegan')
    or char_length(coalesce(p_ingredients,'')) > 800 or char_length(coalesce(p_allergen_notes,'')) > 500 then
    raise exception 'Invalid dietary information' using errcode = '22023';
  end if;
  v_id := public.servezy_save_dish_with_prep(p_id,p_category,p_name,p_description,p_price,p_image,p_emoji,p_rating,p_available,p_visible,p_prep_minutes);
  update public.dishes set dietary_label=p_dietary_label, ingredients=btrim(coalesce(p_ingredients,'')),
    allergen_notes=btrim(coalesce(p_allergen_notes,'')) where id=v_id;
  return v_id;
end;
$$;
revoke all on function public.servezy_save_dish_details(integer,integer,text,text,numeric,text,text,text,boolean,boolean,integer,text,text,text) from public, anon, authenticated;
grant execute on function public.servezy_save_dish_details(integer,integer,text,text,numeric,text,text,text,boolean,boolean,integer,text,text,text) to authenticated;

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
    from (select id, customer_name, phone, address, instructions, total, status, created_at, table_label, is_takeaway, pickup_at, is_counter, acceptance, paid_at, payment_method, is_test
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
    from (select id, customer_name, phone, address, instructions, total, status, created_at, table_label, is_takeaway, pickup_at, is_counter, acceptance, paid_at, payment_method, is_test
      from public.orders where id = p_order_id) o
  ), '[]'::jsonb);
end;
$$;
create function public.servezy_sales_range(p_first date, p_last date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_last date := p_last;
  v_first date := p_first;
  v_start timestamptz;
  v_end timestamptz := (v_last + 1)::timestamp at time zone 'Asia/Kolkata';
begin
  if not public.is_servezy_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
  if v_first is null or v_last is null or v_first > v_last or v_last - v_first > 365 or v_last > (now() at time zone 'Asia/Kolkata')::date then raise exception 'Choose a valid sales range of up to 366 days.' using errcode = '22023'; end if;
  v_start := v_first::timestamp at time zone 'Asia/Kolkata';

  return (
    with placed as (
      select (created_at at time zone 'Asia/Kolkata')::date as day, count(*) as orders
      from public.orders where not is_test and created_at >= v_start and created_at < v_end group by 1
    ), deliveries as (
      select (delivered_at at time zone 'Asia/Kolkata')::date as day, count(*) as delivered, sum(total) as revenue
      from public.orders where not is_test and delivered_at >= v_start and delivered_at < v_end group by 1
    ), daily as (
      select dates.day, coalesce(p.orders, 0) as orders, coalesce(d.delivered, 0) as delivered,
        coalesce(d.revenue, 0) as revenue
      from (select v_first + n as day from generate_series(0, v_last - v_first) n) dates
      left join placed p using (day)
      left join deliveries d using (day)
    )
    select jsonb_build_object(
      'first_date', v_first,
      'last_date', v_last,
      'orders', sum(daily.orders),
      'delivered', sum(daily.delivered),
      'revenue', sum(daily.revenue),
      'daily', jsonb_agg(to_jsonb(daily) order by daily.day desc),
      'popular', coalesce((select jsonb_agg(to_jsonb(t) order by t.quantity desc, t.name)
        from (select (array_agg(i.dish_name order by o.delivered_at desc, o.id desc))[1] as name,
          sum(i.quantity) as quantity
          from public.order_items i join public.orders o on o.id = i.order_id
          where not o.is_test and o.delivered_at >= v_start and o.delivered_at < v_end
          group by i.dish_id order by quantity desc, name, i.dish_id limit 5) t), '[]'::jsonb)
    ) from daily
  );
end;
$$;

revoke all on function public.servezy_sales_range(date,date) from public, anon, authenticated;
grant execute on function public.servezy_sales_range(date,date) to authenticated;
create or replace function public.servezy_sales_period(p_days integer) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_last date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if not public.is_servezy_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
  if p_days is null or p_days not in (1,7,30) then raise exception 'Invalid sales period' using errcode = '22023'; end if;
  return public.servezy_sales_range(v_last - (p_days - 1), v_last);
end;
$$;
create or replace function public.servezy_sales_today() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_sales jsonb;
begin
  v_sales := public.servezy_sales_period(1);
  return v_sales || jsonb_build_object('date', v_sales->'first_date');
end;
$$;
-- These older delivery/table and menu methods are no longer called by Servezy.
revoke execute on function public.servezy_lookup_table(uuid),
  public.servezy_lookup_table_code(text), public.servezy_place_table_order(uuid,uuid,text,jsonb,numeric),
  public.servezy_staff_tables(), public.servezy_staff_save_table(uuid,text,boolean),
  public.servezy_staff_rotate_table_code(uuid), public.servezy_staff_orders(integer),
  public.servezy_sales_today(), public.servezy_save_dish(integer,integer,text,text,numeric,text,text,text,boolean,boolean),
  public.servezy_save_dish_with_prep(integer,integer,text,text,numeric,text,text,text,boolean,boolean,integer)
  from public, anon, authenticated;
commit;
