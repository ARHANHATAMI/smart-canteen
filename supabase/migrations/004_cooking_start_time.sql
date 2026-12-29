-- زمان واقعی شروع هر دسته ثبت می‌شود تا پایان آن درست تخمین زده شود
create function public.stamp_cooking() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.cooking is not null and old.cooking is null then
    new.cooking := new.cooking || jsonb_build_object('at',
      ceil(extract(epoch from (now() at time zone 'Asia/Tehran') - (new.day + time '13:00')) / 60)::int);
  end if;
  return new;
end $$;
revoke execute on function public.stamp_cooking from public, anon, authenticated;
create trigger stamp_cooking before update on public.kitchen_state for each row execute function public.stamp_cooking();

create or replace function public.kitchen_snapshot() returns jsonb language sql stable security definer set search_path = '' as $$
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
    'offset', greatest(
      coalesce((select minutes + coalesce((cooking->>'minutes')::int, 0) from k), 0),
      -- خارج از حالت دمو، دقیقه‌های گذشته از ساعت ۱۳ هم حساب می‌شود
      case when (select demo from public.app_settings) then 0
        else greatest(
        ceil(extract(epoch from (now() at time zone 'Asia/Tehran') - ((select day from d) + time '13:00')) / 60)::int,
        coalesce((select (cooking->>'at')::int + (cooking->>'minutes')::int from k), 0)) end),
    'tasks', coalesce((select jsonb_agg(to_jsonb(t)) from t), '[]'::jsonb),
    'durations', (select jsonb_object_agg(id, duration) from public.menu_items)) $$;

