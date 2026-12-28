create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  role text not null default 'student' check (role in ('student','kitchen','admin'))
);
create table public.menu_items (
  id int primary key, name text not null, price int not null check (price > 0),
  category text not null, duration int not null check (duration > 0), stock int not null check (stock >= 0)
);
create table public.orders (
  id bigint generated always as identity (start with 1041) primary key,
  user_id uuid not null references auth.users,
  day date not null default (now() at time zone 'Asia/Tehran')::date,
  due smallint not null check (due in (30,45,60)),
  status smallint not null default 0 check (status between 0 and 3),
  created_at timestamptz not null default now()
);
create table public.order_items (
  order_id bigint references public.orders on delete cascade,
  food_id int references public.menu_items,
  qty int not null check (qty between 1 and 10),
  unit_price int not null,
  done boolean not null default false,
  primary key (order_id, food_id)
);
create index on public.orders (day, due);
create index on public.orders (user_id);
create index on public.order_items (food_id);

insert into public.menu_items values
  (1,'چلو کباب کوبیده',98000,'کبابی',13,60),
  (2,'جوجه کباب زعفرانی',89000,'کبابی',11,50),
  (3,'خورشت قیمه',79000,'خورشتی',6,50);

create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin insert into public.profiles (id) values (new.id); return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create function public.is_staff() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('kitchen','admin')) $$;

-- ثبت سفارش فقط از این مسیر: ظرفیت، موجودی و قیمت سمت سرور بررسی می‌شود
create function public.place_order(p_due int, p_items jsonb) returns bigint language plpgsql security definer set search_path = '' as $$
declare
  v_day date := (now() at time zone 'Asia/Tehran')::date;
  v_id bigint; v_new int; v_used int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  perform pg_advisory_xact_lock(hashtext('canteen:' || v_day));
  select sum(value::int) into v_new from jsonb_each_text(p_items);
  if v_new is null then raise exception 'empty_order'; end if;
  select coalesce(sum(i.qty),0) into v_used from public.order_items i join public.orders o on o.id = i.order_id
    where o.day = v_day and o.due = p_due;
  if v_used + v_new > 24 then raise exception 'slot_full'; end if;
  if exists (
    select 1 from jsonb_each_text(p_items) r left join public.menu_items m on m.id = r.key::int
    where m.id is null or r.value::int + (select coalesce(sum(i.qty),0) from public.order_items i
      join public.orders o on o.id = i.order_id where o.day = v_day and i.food_id = m.id) > m.stock
  ) then raise exception 'out_of_stock'; end if;
  insert into public.orders (user_id, due) values (auth.uid(), p_due) returning id into v_id;
  insert into public.order_items (order_id, food_id, qty, unit_price)
    select v_id, m.id, r.value::int, m.price from jsonb_each_text(p_items) r join public.menu_items m on m.id = r.key::int;
  return v_id;
end $$;

alter table public.profiles enable row level security;
alter table public.menu_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

create policy own_profile on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy read_menu on public.menu_items for select to anon, authenticated using (true);
create policy read_orders on public.orders for select to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy read_items on public.order_items for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id));
create policy staff_orders on public.orders for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy staff_items on public.order_items for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));

revoke all on public.profiles, public.menu_items, public.orders, public.order_items from anon, authenticated;
grant select on public.menu_items to anon, authenticated;
grant select on public.profiles, public.orders, public.order_items to authenticated;
grant update (status) on public.orders to authenticated;
grant update (done) on public.order_items to authenticated;
revoke execute on function public.place_order, public.is_staff, public.handle_new_user from public, anon;
grant execute on function public.place_order, public.is_staff to authenticated;

-- users created before the trigger existed
insert into public.profiles (id) select id from auth.users on conflict do nothing;

-- aggregate only: students can't read others' orders but need remaining capacity and stock
create function public.today_usage() returns table (due smallint, food_id int, qty bigint)
language sql stable security definer set search_path = '' as $$
  select o.due, i.food_id, sum(i.qty) from public.order_items i join public.orders o on o.id = i.order_id
  where o.day = (now() at time zone 'Asia/Tehran')::date group by o.due, i.food_id $$;
revoke execute on function public.today_usage from public, anon;
revoke execute on function public.handle_new_user from authenticated;
grant execute on function public.today_usage to authenticated;

alter publication supabase_realtime add table public.orders, public.order_items;

alter table public.orders add column eta int;
grant update (eta) on public.orders to authenticated;

create table public.kitchen_state (
  day date primary key, minutes int not null default 0, cooking jsonb
);
alter table public.kitchen_state enable row level security;
revoke all on public.kitchen_state from anon, authenticated;
grant select on public.kitchen_state to authenticated;
create policy read_kitchen on public.kitchen_state for select to authenticated using (true);

create function public.start_batch(p_food int, p_ids bigint[], p_minutes int, p_etas jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare v_day date := (now() at time zone 'Asia/Tehran')::date; v_cooking jsonb; v_count int; v_qty int;
begin
  if not public.is_staff() then raise exception 'not_staff'; end if;
  insert into public.kitchen_state (day) values (v_day) on conflict do nothing;
  select cooking into v_cooking from public.kitchen_state where day = v_day for update;
  if v_cooking is not null then raise exception 'busy'; end if;
  select count(*), sum(i.qty) into v_count, v_qty from public.order_items i join public.orders o on o.id = i.order_id
    where o.day = v_day and o.status < 2 and i.food_id = p_food and not i.done and o.id = any(p_ids);
  if v_count = 0 or v_count <> cardinality(p_ids) or p_minutes <= 0 then raise exception 'stale'; end if;
  update public.orders set status = 1 where id = any(p_ids);
  update public.orders o set eta = e.value::int from jsonb_each_text(p_etas) e where o.id = e.key::bigint and o.day = v_day;
  update public.kitchen_state set cooking = jsonb_build_object('food', p_food, 'qty', v_qty, 'orderIds', to_jsonb(p_ids), 'minutes', p_minutes) where day = v_day;
end $$;

create function public.finish_batch() returns void language plpgsql security definer set search_path = '' as $$
declare v_day date := (now() at time zone 'Asia/Tehran')::date; c jsonb; v_ids bigint[];
begin
  if not public.is_staff() then raise exception 'not_staff'; end if;
  select cooking into c from public.kitchen_state where day = v_day for update;
  if c is null then raise exception 'idle'; end if;
  select array_agg(x::bigint) into v_ids from jsonb_array_elements_text(c->'orderIds') x;
  update public.order_items set done = true where food_id = (c->>'food')::int and order_id = any(v_ids);
  update public.orders o set status = 2 where o.id = any(v_ids) and o.status < 2
    and not exists (select 1 from public.order_items i where i.order_id = o.id and not i.done);
  update public.kitchen_state set minutes = minutes + (c->>'minutes')::int, cooking = null where day = v_day;
end $$;

-- بازه‌ای که از ساعت آشپزخانه گذشته قابل سفارش نیست
create function public.check_slot() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.due <= coalesce((select minutes + coalesce((cooking->>'minutes')::int, 0) from public.kitchen_state where day = new.day), 0)
    then raise exception 'slot_passed'; end if;
  return new;
end $$;
create trigger check_slot before insert on public.orders for each row execute function public.check_slot();

revoke execute on function public.start_batch, public.finish_batch from public, anon;
revoke execute on function public.check_slot from public, anon, authenticated;
grant execute on function public.start_batch, public.finish_batch to authenticated;
alter publication supabase_realtime add table public.kitchen_state;
