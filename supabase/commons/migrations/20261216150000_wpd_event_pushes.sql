-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- WP-d — the v1 Events push kinds start queuing. Contract docs/plans/WP-d-contract.md; plan docs/plans/WP-plan.md
-- ("the v1 Events push kinds", "Rules carried over", "WP-d — Events kinds"). Needs WP-a (20261216090000) and WP-c
-- (20261216120000: jc_push_queue, jc_private.push_enqueue, jc_private.push_is_events_admin, the sender + its
-- send-time re-checks). No RPC signature changes (cached pages keep working); nothing on jc_event_entries.
--
-- 1. jc_admin_notices_kind_check + 'push_failed': a trigger that could not queue a push leaves one unresolved notice
--    per community (refreshed on repeat), detail = { kind, event_id?, title?, error: SQLSTATE }: never message text.
-- 2. jc_private.push_due_at(community, at): quiet hours 22:00–07:00 in jc_communities.tz → 07:00 local.
-- 3. jc_private.push_fail(community, kind, event, title, sqlstate): writes / refreshes the push_failed notice; if even
--    that fails, raise warning (Postgres log) and return, so the organizer's save always goes through.
-- 4. jc_private.push_events_trg() AFTER UPDATE on jc_events (trigger jc_events_push):
--      event_open    live + signups_open, and it was not (live + open) before: publish, open, a Coming Soon opened.
--                    Members of the event's community with the kind on and a device; not someone whose event_open
--                    for this event was already delivered. Due +5 min; expires min(start, +24 h).
--      event_changed live before and after, starts_at / ends_at changed. Members of homes with an 'in', unarchived
--                    entry. Due +10 min (edits coalesce: push_enqueue keeps the first due time, n counts);
--                    expires min(new start, +24 h), also written onto the unsent row, so an earlier start wins.
--    Events module off → nothing. Each kind in its own exception block.
-- 5. jc_private.push_notices_trg() AFTER INSERT on jc_admin_notices (trigger jc_admin_notices_push): over_cap,
--    event_ended, autoclose_failed → event_todo (ref '') for that community's Events organizers
--    (jc_private.push_is_events_admin) with the kind on and a device. Due +10 min; expires +24 h. Other kinds: nothing.
--    over_cap (resident-caused, no one-open limit): only when no other over_cap notice in that community in 6 hours.
--    A time change also lowers (never raises) the expiry of the event's unsent event_open / event_starting rows.
-- 6. jc_private.push_starting_scan() + cron jc-push-starting '0 * * * *': event_starting for 'in' homes' members of
--    live dated events starting in [now + 90 min, now + 160 min); expires at the start; skipped for anyone already
--    queued for that event in the last 3 hours (a rerun, or a second pass after the first was sent, is a no-op).
-- Every enqueue: due time through push_due_at; a row whose expiry is not after its due time is not queued.
-- Grants: no new API-callable function (all in jc_private, callable by no API role); anon 4 / authenticated 176.
-- Rollback: select cron.unschedule('jc-push-starting');
--   drop trigger jc_events_push on public.jc_events; drop trigger jc_admin_notices_push on public.jc_admin_notices;
--   drop function jc_private.push_events_trg(), jc_private.push_notices_trg(), jc_private.push_starting_scan(),
--     jc_private.push_fail(text, text, uuid, text, text), jc_private.push_due_at(text, timestamptz);
--   delete from public.jc_admin_notices where kind = 'push_failed';
--   restore jc_admin_notices_kind_check without 'push_failed' (the list in 20261117090000_soft_archive.sql);
--   delete from public.jc_push_queue where kind in ('event_open', 'event_changed', 'event_starting', 'event_todo')
--     and sent_at is null;  (optional: unsent event rows would otherwise still be sent by WP-c)
--   delete from supabase_migrations.schema_migrations where version = '20261216150000'.

set local lock_timeout = '5s';   -- a constraint swap + two triggers: never queue behind traffic

-- ---------- 1. notice kind ----------
alter table public.jc_admin_notices drop constraint jc_admin_notices_kind_check;
alter table public.jc_admin_notices add constraint jc_admin_notices_kind_check check
  (kind = any (array['departure', 'over_cap', 'pin_flag', 'event_ended', 'autoclose_failed', 'moderation_spike',
                     'push_failed']));                                                                   -- WP-d

-- ---------- 2. quiet hours ----------
create function jc_private.push_due_at(p_comm text, p_at timestamptz) returns timestamptz
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_tz text; v_local timestamp;
begin
  select coalesce(tz, 'Asia/Dubai') into v_tz from jc_communities where id = p_comm;
  v_tz := coalesce(v_tz, 'Asia/Dubai');
  v_local := p_at at time zone v_tz;
  if v_local::time >= time '22:00' then return ((v_local::date + 1) + time '07:00') at time zone v_tz; end if;
  if v_local::time < time '07:00' then return (v_local::date + time '07:00') at time zone v_tz; end if;
  return p_at;
end;
$$;

-- ---------- 3. failure → App Health notice (never raises) ----------
create function jc_private.push_fail(p_comm text, p_kind text, p_event uuid, p_title text, p_state text)
returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_detail jsonb;
begin
  v_detail := jsonb_strip_nulls(jsonb_build_object('kind', p_kind, 'event_id', p_event,
                                                   'title', left(p_title, 120), 'error', left(p_state, 5)));
  update jc_admin_notices set detail = v_detail, created_at = now()
   where community_id = p_comm and kind = 'push_failed' and resolved_at is null;
  if not found then
    insert into jc_admin_notices (community_id, kind, detail) values (p_comm, 'push_failed', v_detail);
  end if;
exception when others then
  raise warning 'jc_private.push_fail: no notice for % % (%)', p_comm, p_kind, sqlstate;
end;
$$;

-- ---------- 4. jc_events: event_open, event_changed ----------
create function jc_private.push_events_trg() returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_due timestamptz; v_exp timestamptz;
begin
  if new.status <> 'live' or new.archived_at is not null
     or not coalesce((select (c.modules -> 'events' ->> 'enabled')::boolean from jc_communities c
                       where c.id = new.community_id), false) then
    return null;
  end if;

  -- sign-ups opened (publish, open, a Coming Soon event opened)
  if new.signups_open and not (old.status = 'live' and old.signups_open) then
    begin
      v_due := jc_private.push_due_at(new.community_id, now() + interval '5 minutes');
      v_exp := least(coalesce(new.starts_at, 'infinity'::timestamptz), now() + interval '24 hours');
      if v_exp > v_due then
        perform jc_private.push_enqueue(a.user_id, new.community_id, 'event_open', new.id::text, v_due, v_exp)
           from jc_accounts a join jc_push_prefs p on p.user_id = a.user_id
          where a.community_id = new.community_id and 'event_open' = any (p.kinds)
            and exists (select 1 from jc_push_subs s where s.user_id = a.user_id)
            and not exists (select 1 from jc_push_queue q
                             where q.user_id = a.user_id and q.kind = 'event_open' and q.ref = new.id::text
                               and q.sent_at is not null and q.error is null)            -- once per event per person
          order by a.user_id;                                       -- one lock order for every fan-out (DB L2)
      end if;
    exception when others then
      perform jc_private.push_fail(new.community_id, 'event_open', new.id, new.title_en, sqlstate);
    end;
  end if;

  -- date / time changed on an event that was already live
  if old.status = 'live' and (new.starts_at is distinct from old.starts_at or new.ends_at is distinct from old.ends_at) then
    begin
      v_due := jc_private.push_due_at(new.community_id, now() + interval '10 minutes');
      v_exp := least(coalesce(new.starts_at, 'infinity'::timestamptz), now() + interval '24 hours');
      -- the latest start decides: push_enqueue keeps the later expiry, so set it on the unsent rows first
      update jc_push_queue set expires_at = v_exp
       where kind = 'event_changed' and ref = new.id::text and sent_at is null;
      -- an earlier start also caps the other unsent rows of this event (never raises them; DB review M3)
      update jc_push_queue set expires_at = least(expires_at, coalesce(new.starts_at, expires_at))
       where kind in ('event_open', 'event_starting') and ref = new.id::text and sent_at is null;
      if v_exp > v_due then
        perform jc_private.push_enqueue(m.user_id, new.community_id, 'event_changed', new.id::text, v_due, v_exp)
           from jc_event_entries en
           join jc_home_members m on m.home_id = en.home_id and m.community_id = new.community_id
           join jc_accounts a on a.user_id = m.user_id and a.community_id = new.community_id
           join jc_push_prefs p on p.user_id = m.user_id
          where en.event_id = new.id and en.status = 'in' and en.archived_at is null
            and 'event_changed' = any (p.kinds)
            and exists (select 1 from jc_push_subs s where s.user_id = m.user_id)
          order by m.user_id;
      end if;
    exception when others then
      perform jc_private.push_fail(new.community_id, 'event_changed', new.id, new.title_en, sqlstate);
    end;
  end if;
  return null;
exception when others then          -- belt and braces: nothing here may fail the organizer's save
  perform jc_private.push_fail(new.community_id, 'event', new.id, null, sqlstate);
  return null;
end;
$$;

create trigger jc_events_push
  after update of status, signups_open, coming_soon, starts_at, ends_at, archived_at on public.jc_events
  for each row execute function jc_private.push_events_trg();

-- ---------- 5. jc_admin_notices: event_todo ----------
create function jc_private.push_notices_trg() returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_due timestamptz; v_exp timestamptz := now() + interval '24 hours';
begin
  if new.kind not in ('over_cap', 'event_ended', 'autoclose_failed')
     or not coalesce((select (c.modules -> 'events' ->> 'enabled')::boolean from jc_communities c
                       where c.id = new.community_id), false) then
    return null;
  end if;
  -- over_cap comes from residents (an invite accepted into a full home) and has no one-open limit: at most one
  -- over_cap-driven push round per community per 6 hours, so two residents can't page the organizers all day
  -- (security review M1). The notice itself is still written and listed.
  if new.kind = 'over_cap' and exists (select 1 from jc_admin_notices o
                                        where o.community_id = new.community_id and o.kind = 'over_cap'
                                          and o.id <> new.id and o.created_at > now() - interval '6 hours') then
    return null;
  end if;
  begin
    v_due := jc_private.push_due_at(new.community_id, now() + interval '10 minutes');
    if v_exp > v_due then
      perform jc_private.push_enqueue(a.user_id, new.community_id, 'event_todo', '', v_due, v_exp)
         from jc_accounts a join jc_push_prefs p on p.user_id = a.user_id
        where a.community_id = new.community_id and 'event_todo' = any (p.kinds)
          and exists (select 1 from jc_push_subs s where s.user_id = a.user_id)
          and jc_private.push_is_events_admin(a.user_id, new.community_id)
        order by a.user_id;
    end if;
  exception when others then
    perform jc_private.push_fail(new.community_id, 'event_todo',
                                 case when new.detail ->> 'event_id' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                                      then (new.detail ->> 'event_id')::uuid end,
                                 new.detail ->> 'title', sqlstate);
  end;
  return null;
exception when others then
  perform jc_private.push_fail(new.community_id, 'event_todo', null, null, sqlstate);
  return null;
end;
$$;

create trigger jc_admin_notices_push
  after insert on public.jc_admin_notices
  for each row execute function jc_private.push_notices_trg();

-- ---------- 6. event_starting (hourly) ----------
create function jc_private.push_starting_scan() returns int
language plpgsql security definer set search_path = public, pg_temp
as $$
declare r record; n int := 0; k int; v_due timestamptz;
begin
  for r in select ev.id, ev.community_id, ev.starts_at, ev.title_en from jc_events ev
             join jc_communities c on c.id = ev.community_id
            where ev.status = 'live' and ev.archived_at is null
              -- 70 minutes wide for an hourly job: a late run leaves no gap; the 3-hour guard makes overlap a no-op
              and ev.starts_at >= now() + interval '90 minutes' and ev.starts_at < now() + interval '160 minutes'
              and coalesce((c.modules -> 'events' ->> 'enabled')::boolean, false) loop
    begin
      v_due := jc_private.push_due_at(r.community_id, now());
      if r.starts_at > v_due then
        perform jc_private.push_enqueue(m.user_id, r.community_id, 'event_starting', r.id::text, v_due, r.starts_at)
           from jc_event_entries en
           join jc_home_members m on m.home_id = en.home_id and m.community_id = r.community_id
           join jc_accounts a on a.user_id = m.user_id and a.community_id = r.community_id
           join jc_push_prefs p on p.user_id = m.user_id
          where en.event_id = r.id and en.status = 'in' and en.archived_at is null
            and 'event_starting' = any (p.kinds)
            and exists (select 1 from jc_push_subs s where s.user_id = m.user_id)
            and not exists (select 1 from jc_push_queue q
                             where q.user_id = m.user_id and q.kind = 'event_starting' and q.ref = r.id::text
                               and q.created_at > now() - interval '3 hours')
          order by m.user_id;
        get diagnostics k = row_count; n := n + k;
      end if;
    exception when others then
      perform jc_private.push_fail(r.community_id, 'event_starting', r.id, r.title_en, sqlstate);
    end;
  end loop;
  return n;
exception when others then
  -- the scan itself broke (not one event): tell every community that has Events on, so App Health shows that
  -- "starting soon" stopped (DB review M4); push_fail never raises
  perform jc_private.push_fail(c.id, 'event_starting', null, null, sqlstate)
     from jc_communities c where coalesce((c.modules -> 'events' ->> 'enabled')::boolean, false);
  return n;
end;
$$;

-- ---------- grants: none of these is an API function ----------
revoke execute on function jc_private.push_due_at(text, timestamptz),
  jc_private.push_fail(text, text, uuid, text, text), jc_private.push_events_trg(),
  jc_private.push_notices_trg(), jc_private.push_starting_scan()
from public, anon, authenticated, service_role;

-- ---------- schedule (UTC minute 0; re-running updates by name) ----------
select cron.schedule('jc-push-starting', '0 * * * *', 'select jc_private.push_starting_scan()');
