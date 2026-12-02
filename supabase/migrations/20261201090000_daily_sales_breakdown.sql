begin;
create or replace function public.servezy_sales_period(p_days integer) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_last date := (now() at time zone 'Asia/Kolkata')::date;
  v_first date;
  v_start timestamptz;
  v_end timestamptz := (v_last + 1)::timestamp at time zone 'Asia/Kolkata';
begin
  if not public.is_servezy_staff() then raise exception 'Staff access required' using errcode = '42501'; end if;
  if p_days is null or p_days not in (1, 7, 30) then raise exception 'Invalid sales period' using errcode = '22023'; end if;
  v_first := v_last - (p_days - 1);
  v_start := v_first::timestamp at time zone 'Asia/Kolkata';

  return (
    with placed as (
      select (created_at at time zone 'Asia/Kolkata')::date as day, count(*) as orders
      from public.orders where created_at >= v_start and created_at < v_end group by 1
    ), deliveries as (
      select (delivered_at at time zone 'Asia/Kolkata')::date as day, count(*) as delivered, sum(total) as revenue
      from public.orders where delivered_at >= v_start and delivered_at < v_end group by 1
    ), daily as (
      select dates.day, coalesce(p.orders, 0) as orders, coalesce(d.delivered, 0) as delivered,
        coalesce(d.revenue, 0) as revenue
      from (select v_first + n as day from generate_series(0, p_days - 1) n) dates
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
          where o.delivered_at >= v_start and o.delivered_at < v_end
          group by i.dish_id order by quantity desc, name, i.dish_id limit 5) t), '[]'::jsonb)
    ) from daily
  );
end;
$$;
commit;
