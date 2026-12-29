-- قوانین سفارش: ساعت واقعی، یک سفارش در روز، حداکثر ۲ پرس
create table public.app_settings (id boolean primary key default true check (id), demo boolean not null default false);
insert into public.app_settings default values;
alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;
grant select on public.app_settings to authenticated;
create policy read_settings on public.app_settings for select to authenticated using (true);

create or replace function public.check_slot() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.due <= coalesce((select minutes + coalesce((cooking->>'minutes')::int, 0) from public.kitchen_state where day = new.day), 0)
    then raise exception 'slot_passed'; end if;
  -- بازه ۳۰ یعنی ساعت ۱۳:۳۰؛ در حالت دمو ساعت واقعی بررسی نمی‌شود
  if not (select demo from public.app_settings)
    and (now() at time zone 'Asia/Tehran') >= new.day + time '13:00' + make_interval(mins => new.due)
    then raise exception 'slot_passed'; end if;
  if exists (select 1 from public.orders where user_id = new.user_id and day = new.day)
    then raise exception 'daily_limit'; end if;
  return new;
end $$;

create function public.check_portions() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select sum(qty) from public.order_items where order_id = new.order_id) > 2
    then raise exception 'portion_limit'; end if;
  return new;
end $$;
revoke execute on function public.check_portions from public, anon, authenticated;
create trigger check_portions after insert on public.order_items for each row execute function public.check_portions();

-- تصویر لحظه‌ای صف آشپزخانه برای Edge Function
create function public.kitchen_snapshot() returns jsonb language sql stable security definer set search_path = '' as $$
  with d as (select (now() at time zone 'Asia/Tehran')::date as day),
  k as (select s.minutes, s.cooking from public.kitchen_state s, d where s.day = d.day),
  t as (
    select o.id, i.food_id as food, i.qty, m.duration, o.due
    from d join public.orders o on o.day = d.day and o.status < 2
    join public.order_items i on i.order_id = o.id and not i.done
    join public.menu_items m on m.id = i.food_id
    where not exists (select 1 from k where (k.cooking->>'food')::int = i.food_id and k.cooking->'orderIds' @> to_jsonb(o.id))
  )
  select jsonb_build_object(
    'seen', concat_ws('|', (select count(*) from public.orders o, d where o.day = d.day), (select minutes from k), (select cooking::text from k)),
    'offset', coalesce((select minutes + coalesce((cooking->>'minutes')::int, 0) from k), 0),
    'tasks', coalesce((select jsonb_agg(to_jsonb(t)) from t), '[]'::jsonb),
    'durations', (select jsonb_object_agg(id, duration) from public.menu_items)) $$;

create function public.place_order_checked(p_user uuid, p_due int, p_items jsonb, p_seen text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_day date := (now() at time zone 'Asia/Tehran')::date;
  v_id bigint; v_new int;
begin
  perform pg_advisory_xact_lock(hashtext('canteen:' || v_day));
  if public.kitchen_snapshot()->>'seen' is distinct from p_seen then raise exception 'queue_changed'; end if;
  select sum(value::int) into v_new from jsonb_each_text(p_items);
  if v_new is null then raise exception 'empty_order'; end if;
  if v_new + (select coalesce(sum(i.qty),0) from public.order_items i join public.orders o on o.id = i.order_id
    where o.day = v_day and o.due = p_due) > 24 then raise exception 'slot_full'; end if;
  if exists (
    select 1 from jsonb_each_text(p_items) r left join public.menu_items m on m.id = r.key::int
    where m.id is null or r.value::int + (select coalesce(sum(i.qty),0) from public.order_items i
      join public.orders o on o.id = i.order_id where o.day = v_day and i.food_id = m.id) > m.stock
  ) then raise exception 'out_of_stock'; end if;
  insert into public.orders (user_id, due) values (p_user, p_due) returning id into v_id;
  insert into public.order_items (order_id, food_id, qty, unit_price)
    select v_id, m.id, r.value::int, m.price from jsonb_each_text(p_items) r join public.menu_items m on m.id = r.key::int;
  return v_id;
end $$;

revoke execute on function public.kitchen_snapshot, public.place_order_checked from public, anon, authenticated;
grant execute on function public.kitchen_snapshot, public.place_order_checked to service_role;
