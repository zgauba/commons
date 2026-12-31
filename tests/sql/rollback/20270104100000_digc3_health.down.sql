-- Undo of 20270104100000_digc3_health.sql (DIG-c3): the owner's five functions go, what was changed as it was (20261229230000, 20261231100000),
-- the update without a where in jc_digest_code_take and digest_codes_resume included: no code can be handed out then.
-- Put the app of before back first: App Health calls these. A hold that is open stays open.
set local lock_timeout = '5s';

drop function public.jc_digest_codes_resume(bigint[]), public.jc_digest_alarms_seen(bigint[]), public.jc_digest_resume(bigint, bigint[]), public.jc_digest_pause(), public.jc_digest_health(),
  jc_private.digest_seen_all(bigint[]), jc_private.digest_owner_log(text), jc_private.digest_red(), jc_private.digest_alarms_open();

create or replace function public.jc_digest_code_done(p_id uuid, p_result text, p_today int) returns boolean
language plpgsql security definer set search_path = public, pg_temp
as $$
declare p jc_digest_prefs; v_day date := (now() at time zone 'UTC')::date; v_taken date;
begin
  if p_id is null or p_result is null or p_result not in ('sent', 'blocked', 'full', 'failed', 'refused') or p_today < 0 then raise exception 'BAD_RESULTS'; end if;
  -- 'failed' too: an answer that comes after the 3 minutes
  select * into p from jc_digest_prefs where code_ask_id = p_id and code_ask_state in ('taken', 'failed') for update;
  -- the day the email was handed out. Its count says nothing about the next one; nor is the day known when the person is gone
  v_taken := (p.code_at at time zone 'UTC')::date;
  -- before the row of jc_digest_watch, as digest_minute does: two at once can't block each other
  if p_result = 'failed' then perform jc_private.digest_alarm('code_lost', now() - interval '24 hours'); end if;
  update jc_digest_watch set theirs = greatest(theirs, p_today, case when p_result = 'full' then 70 end),
                             ours = ours - case when p_result = 'blocked' then 1 else 0 end where day = v_day and v_taken = v_day;
  if p_result = 'full' then perform jc_private.digest_alarm('codes_full', coalesce(v_taken, v_day)::timestamp at time zone 'UTC'); end if;
  if p.user_id is null then return false; end if;
  if p_result = 'full' then                                                    -- not sent: it doesn't count as one of the 3
    update jc_digest_asks set asked_at = array_remove(asked_at, p.code_at)
     where p.code_at is not null and who in (select z.who from auth.users u cross join jc_private.digest_askers(u.id, u.email) z where u.id = p.user_id);
    delete from jc_digest_asks where cardinality(asked_at) = 0;
  end if;
  update jc_digest_prefs set
    code_ask_state = case p_result when 'full' then 'morning' when 'refused' then 'failed' else p_result end, code_ask_moved = now(),
    code_ask_due = case when p_result = 'full' then jc_private.digest_code_morning(p.community_id, coalesce(p.code_at, p.code_ask_moved)) end,
    code_ask_id = case when p_result = 'full' then gen_random_uuid() else code_ask_id end,      -- another code tomorrow, so another repeat key
    code_hash = case when p_result in ('blocked', 'full') then null else code_hash end, code_fp = case when p_result in ('blocked', 'full') then null else code_fp end,
    code_at = case when p_result in ('blocked', 'full') then null else code_at end, code_tries = case when p_result in ('blocked', 'full') then 0 else code_tries end
   where user_id = p.user_id;
  return true;
end;
$$;

create or replace function public.jc_digest_run_result(p_run bigint, p_how text, p_lang text, p_result text) returns int
language plpgsql security definer set search_path = public, pg_temp
as $$
declare x record; n int := 0; v_day date;
begin
  if p_how is null or p_how not in ('daily', 'weekly') or p_lang not in ('en', 'ar') or p_result is null or p_result not in ('sent', 'failed', 'unknown') then
    raise exception 'BAD_RESULTS';
  end if;
  select day into v_day from jc_digest_runs where id = p_run and stage = 'sending' for update;
  if not found then return 0; end if;
  if p_result <> 'failed' then                                                 -- 'unknown': never again for a weekly reader, the old moment for a daily one
    -- a Daily email counts for the own day too: whoever goes back to Weekly gets no second try the next morning. A late report never moves the date back
    update jc_digest_prefs p
      set weekly_on = case when p.weekly_day is not null then greatest(p.weekly_on, coalesce(r.own_day, v_day)) end, daily_at = case when r.how = 'daily' and p_result = 'sent' then r.built_at else p.daily_at end
      from jc_digest_run_readers r where r.run_id = p_run and r.user_id = p.user_id and r.state = 'ready' and r.how = p_how and r.lang = coalesce(p_lang, r.lang);
  end if;
  for x in with f as (update jc_digest_run_readers set state = 'over' where run_id = p_run and state = 'ready' and how = p_how and lang = coalesce(p_lang, lang) returning community_id)
           select community_id, count(*)::int as n from f group by community_id loop
    perform jc_private.digest_run_count(p_run, case p_result when 'failed' then 'failed' else 'sent' end, x.community_id, x.n);
    n := n + x.n;
  end loop;
  if not exists (select 1 from jc_digest_run_readers where run_id = p_run and state = 'ready') then update jc_digest_runs set stage = 'emptying' where id = p_run; end if;
  return n;
end;
$$;

create or replace function public.jc_digest_code_take() returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare p jc_digest_prefs; v_day date := (now() at time zone 'UTC')::date; v_code text; v_email text;
begin
  loop
    select * into p from jc_digest_prefs
     where code_ask_state in ('waiting', 'morning') and coalesce(code_ask_due, code_ask_at) <= now() and coalesce(code_ask_due, code_ask_at) > now() - interval '10 minutes'
     order by code_ask_at, user_id limit 1 for update skip locked;
    if not found then return null; end if;
    perform 1 from jc_digest_watch for update;                                 -- two at once count one after the other
    if jc_private.digest_code_barred(encode(sha256(convert_to(p.user_id::text, 'UTF8')), 'hex')) then      -- one came back or was reported after the asking
      update jc_digest_prefs set code_ask_state = 'blocked', code_ask_due = null, code_ask_moved = now() where user_id = p.user_id;
      continue;
    end if;
    if jc_private.digest_codes_stopped() then                                  -- the owner has the alarm that says why
      update jc_digest_prefs set code_ask_state = 'failed', code_ask_due = null, code_ask_moved = now() where user_id = p.user_id;
      continue;
    end if;
    if jc_private.digest_codes_full() then
      update jc_digest_prefs set code_ask_state = 'morning', code_ask_due = jc_private.digest_code_morning(community_id, now()), code_ask_moved = now() where user_id = p.user_id;
      perform jc_private.digest_alarm('codes_full', v_day::timestamp at time zone 'UTC');
      continue;
    end if;
    begin
      select o_code, o_email into v_code, v_email from jc_private.digest_code_new(p.user_id);
    exception when raise_exception then                                        -- switched off meanwhile, no address, or a 4th
      update jc_digest_prefs set code_ask_state = 'failed', code_ask_due = null, code_ask_moved = now() where user_id = p.user_id;
      continue;
    end;
    update jc_digest_prefs set code_ask_state = 'taken', code_ask_due = null, code_ask_moved = now() where user_id = p.user_id;
    update jc_digest_watch set ours = case when day = v_day then ours else 0 end + 1, theirs = case when day = v_day then theirs else 0 end, day = v_day;
    return jsonb_build_object('id', p.code_ask_id, 'address', v_email, 'code', v_code, 'lang', p.lang);
  end loop;
end;
$$;

create or replace function jc_private.digest_codes_resume() returns boolean
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v boolean := jc_private.digest_codes_over() is not null;
begin
  update jc_digest_watch set codes_from = now();
  return v;                                                                  -- false = they weren't stopped by this
end;
$$;

create or replace function jc_private.digest_alarms_read() returns int
language plpgsql security definer set search_path = public, pg_temp
as $$
declare n int;
begin
  update jc_digest_alarms set told_at = now() where told_at is null;
  get diagnostics n = row_count;
  return n;
end;
$$;

alter table public.jc_digest_prefs drop column blocked_fp;
alter table public.jc_digest_watch drop column accepted_at;
alter table public.jc_digest_alarms drop column read_at;
