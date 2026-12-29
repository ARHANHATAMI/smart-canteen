-- همان قفل place_order_checked، قبل از هر قفل ردیف
do $mig$
declare f text; d text;
begin
  foreach f in array array['public.start_batch(integer,bigint[],integer,jsonb)','public.finish_batch()'] loop
    d := pg_get_functiondef(f::regprocedure);
    if position('if not public.is_staff() then raise exception ''not_staff''; end if;' in d) = 0 then raise exception 'anchor not found in %', f; end if;
    execute replace(d, 'if not public.is_staff() then raise exception ''not_staff''; end if;',
      'if not public.is_staff() then raise exception ''not_staff''; end if;
  perform pg_advisory_xact_lock(hashtext(''canteen:'' || v_day));');
  end loop;

  -- "seen" باید با لغو یک سفارش و ثبت سفارشی دیگر هم عوض شود
  d := pg_get_functiondef('public.kitchen_snapshot()'::regprocedure);
  if position('(select minutes from k)' in d) = 0 then raise exception 'anchor not found in kitchen_snapshot'; end if;
  execute replace(d, '(select minutes from k)',
    '(select max(o.id) from public.orders o, d where o.day = d.day), (select minutes from k)');
end $mig$;

create function public.cancel_order(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare v_day date := (now() at time zone 'Asia/Tehran')::date;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  perform pg_advisory_xact_lock(hashtext('canteen:' || v_day));
  perform 1 from public.orders where id = p_id and user_id = auth.uid() and day = v_day and status = 0 for update;
  if not found then raise exception 'cannot_cancel'; end if;
  if exists (select 1 from public.order_items where order_id = p_id and done)
     or exists (select 1 from public.kitchen_state where day = v_day and cooking->'orderIds' @> to_jsonb(p_id))
    then raise exception 'cannot_cancel'; end if;
  delete from public.order_items where order_id = p_id;
  delete from public.orders where id = p_id;
end $$;
revoke execute on function public.cancel_order(bigint) from public, anon;
grant execute on function public.cancel_order(bigint) to authenticated;

create function public.forbid_status_rollback() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status < old.status then raise exception 'status_rollback'; end if;
  return new;
end $$;
revoke execute on function public.forbid_status_rollback() from public, anon, authenticated;
create trigger forbid_status_rollback before update of status on public.orders
  for each row execute function public.forbid_status_rollback();

drop function if exists public.place_order(integer, jsonb);
