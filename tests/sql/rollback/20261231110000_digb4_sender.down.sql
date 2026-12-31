-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- Rollback of 20261231110000_digb4_sender.sql (DIG-b4a). Run in one transaction.
-- BEFORE running it: deploy the jc-email-send of DIG-b3 again (it only sends codes). AFTERWARDS: the old jc-push-send. A run is open? Hold, let it empty, then go back.
-- What goes: the lease, when the daily check ran, and alarms of the kinds 'check' and 'twice'.
-- Afterwards: delete from supabase_migrations.schema_migrations where version = '20261231110000';
set local lock_timeout = '5s';

-- the five bodies as they were
create or replace function jc_private.digest_wake() returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if jc_private.digest_key() is null
     or not exists (select 1 from jc_digest_prefs where code_ask_state in ('waiting', 'morning') and coalesce(code_ask_due, code_ask_at) <= now()
                       and coalesce(code_ask_due, code_ask_at) > now() - interval '10 minutes') then return; end if;
  -- called a moment ago: that call takes this wish too, or the next minute's does
  update jc_digest_watch set woke_at = now() where woke_at is null or woke_at <= now() - interval '5 seconds';
  if not found then return; end if;
  perform net.http_post(
    url     := 'https://qrpxfssdeeuzmsmlbtbu.supabase.co/functions/v1/jc-email-send',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-jc-cron', jc_cron_nonce_new('email_send')),
    body    := '{}'::jsonb,
    timeout_milliseconds := 120000);
end;
$$;

create or replace function jc_private.digest_minute() returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  perform jc_private.digest_codes_sweep();
  perform jc_private.digest_wake();
end;
$$;

create or replace function jc_private.digest_let_in(p_day date) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_limit int := jc_private.digest_limit(p_day); v_load int[]; r record;
begin
  update jc_digest_prefs p set let_in_at = null, let_in_how = null
   where p.let_in_at is not null
     and (jc_private.digest_state(p.user_id) <> 'on' or not exists (select 1 from jc_communities c where c.id = p.community_id and c.digest_on));
  update jc_digest_prefs set let_in_how = 'weekly' where let_in_how = 'daily' and how = 'weekly';
  select array_agg((select count(*) from jc_digest_prefs p where p.let_in_at is not null and (p.how = 'daily' or p.weekly_day = d)) order by d)
    into v_load from generate_series(0, 6) d;
  for r in select p.user_id, p.how, p.weekly_day from jc_digest_prefs p join jc_communities c on c.id = p.community_id and c.digest_on
            where p.let_in_at is null and jc_private.digest_state(p.user_id) = 'on' order by p.confirmed_at, p.user_id loop
    if v_limit is not null then
      continue when r.how = 'daily' and v_limit <= any (v_load);
      continue when r.how = 'weekly' and v_load[r.weekly_day + 1] >= v_limit;
      if r.how = 'daily' then v_load := array(select x + 1 from unnest(v_load) with ordinality t(x, o) order by o);
      else v_load[r.weekly_day + 1] := v_load[r.weekly_day + 1] + 1; end if;
    end if;
    update jc_digest_prefs set let_in_at = now(), let_in_how = r.how where user_id = r.user_id;
  end loop;
end;
$$;

create or replace function public.jc_digest_get() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_state text; p jc_digest_prefs;
begin
  select o_user, o_community into v_user, v_comm from jc_me();
  v_state := jc_private.digest_state(v_user);
  if not (select digest_on from jc_communities where id = v_comm) then
    return jsonb_build_object('available', false, 'state', v_state);     -- the state, so that Turn Off can still be offered
  end if;
  select * into p from jc_digest_prefs where user_id = v_user;
  return jsonb_build_object('available', true, 'state', v_state, 'how', p.how, 'lang', p.lang,
    'email', (select jc_mask_email(u.email) from auth.users u where u.id = v_user),
    'sections', (select jsonb_agg(jsonb_build_object('key', s.key, 'on', not (s.key = any (coalesce(p.unticked, '{}')))) order by s.sort)
                   from jc_private.digest_sections(v_user, v_comm) s where s.offered))
    || case when p.how = 'weekly' and p.confirmed_at is not null then jsonb_build_object('day', p.weekly_day) else '{}' end                  -- DIG-a4: 0 = Sunday
    -- DIG-a4: a run has started since they confirmed, and there was no room
    || case when v_state = 'on' and p.let_in_at is null and jc_private.digest_limit(current_date) is not null and exists (select 1 from jc_digest_runs r where r.started_at > p.confirmed_at)
            then jsonb_build_object('queued', true) else '{}' end
    -- DIG-b3: a code was asked for: sending | sent | morning (+ date) | blocked | failed
    || case when p.code_ask_state is not null then jsonb_build_object('code', jc_private.digest_code_state(p)) else '{}' end;
end;
$$;

create or replace function public.jc_digest_contacts_seen(p_ids text[]) returns int
language plpgsql security definer set search_path = public, pg_temp
as $$
declare n int;
begin
  if p_ids is null or exists (select 1 from unnest(p_ids) x where x is null or x !~ '^[A-Za-z0-9_-]{1,100}$') then raise exception 'BAD_RESULTS'; end if;
  insert into jc_digest_contacts (contact_id, waiting_since) select distinct x, now() from unnest(p_ids) x on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end;
$$;

create or replace function public.jc_digest_refused(p_why text) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  perform jc_private.digest_hold('refused');                                 -- a hold, or one alarm for the hold that is open
  update jc_digest_alarms set why = case when p_why in ('key', 'limit', 'domain', 'closed') then p_why else 'unknown' end
   where id = (select max(id) from jc_digest_alarms where what = 'refused') and coalesce(why, 'unknown') = 'unknown';
end;
$$;

drop function public.jc_digest_unsubscribed(text[]), public.jc_digest_strangers(text[]), public.jc_digest_work_take(), public.jc_digest_work_done(uuid), public.jc_digest_run_open(bigint), public.jc_digest_alarm(text), public.jc_digest_checked(timestamptz, text[], int),
  jc_private.digest_check_now(), jc_private.digest_work(), jc_private.digest_check_on(), jc_private.digest_places(), jc_private.digest_unsubscribe(text[], timestamptz);

delete from public.jc_digest_alarms where what in ('check', 'twice', 'strangers');
alter table public.jc_digest_alarms drop constraint jc_digest_alarms_what_check;
alter table public.jc_digest_alarms add constraint jc_digest_alarms_what_check check (what in ('by_hand', 'report', 'reports', 'bounces', 'refused', 'stuck', 'run', 'messages',
                                                             'no_run', 'codes', 'code_report', 'code_account', 'codes_full', 'code_lost', 'count', 'webhook', 'ids', 'readers'));
alter table public.jc_digest_watch drop constraint jc_digest_watch_lease, drop column lease, drop column lease_until, drop column check_since, drop column check_tried_at, drop column checked_at, drop column check_done_at, drop column strangers_left, drop column refused_why;
alter table public.jc_digest_contacts drop column seen_at;
