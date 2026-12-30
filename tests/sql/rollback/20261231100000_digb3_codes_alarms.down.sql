-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- Rollback of 20261231100000_digb3_codes_alarms.sql (DIG-b3). Run in one transaction.
-- BEFORE running it: deploy the jc-email-hook of DIG-b2 again (this database will not know 'code_bounced' and 'code_reported'). AFTERWARDS: the old jc-push-send, and delete jc-email-send.
-- What goes: wishes, the watch's notes, alarms and queued notifications of the new kinds, ids of code emails that came back or were reported. Codes already sent keep working.
-- The key stays in Vault; to remove it too: delete from vault.secrets where name = 'jc_resend_digest_key';
-- Afterwards: delete from supabase_migrations.schema_migrations where version = '20261231100000';
set local lock_timeout = '5s';

select cron.unschedule('jc-email-send');
select cron.unschedule('jc-digest-watch');

-- the five bodies as they were
create or replace function jc_private.digest_code_new(p_user uuid, out o_code text, out o_email text)
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_who text; v_n int;
begin
  select u.email into o_email
    from jc_digest_prefs p join jc_communities c on c.id = p.community_id and c.digest_on join auth.users u on u.id = p.user_id
   where p.user_id = p_user and u.email <> '' for update of p;
  if o_email is null then raise exception 'DIGEST_OFF'; end if;         -- switched off, nothing chosen, or no address
  -- at most 3 in any 24 hours. Not jc_rate_take: it counts from the first one, which lets 5 through around the 24th hour
  foreach v_who in array array[p_user::text, lower(o_email)] loop
    insert into jc_digest_asks as a (who, asked_at) values (encode(sha256(convert_to(v_who, 'UTF8')), 'hex'), array[now()])
    on conflict (who) do update set asked_at = array(select t from unnest(a.asked_at) t where t > now() - interval '24 hours' order by t) || now()
    returning cardinality(asked_at) into v_n;
    if v_n > 3 then raise exception 'RATE_LIMITED'; end if;
  end loop;
  o_code := lpad((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint % 1000000)::text, 6, '0');
  update jc_digest_prefs set code_hash = extensions.crypt(o_code, extensions.gen_salt('bf', 8)), code_fp = jc_private.digest_fp(p_user, o_email),
                             code_at = now(), code_tries = 0
   where user_id = p_user;
end;
$$;

CREATE OR REPLACE FUNCTION public.jc_push_claim(p_limit integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_lim int := least(greatest(coalesce(p_limit, 100), 1), 100); v_users uuid[]; v jsonb;
begin
  -- never sent late
  update jc_push_queue set sent_at = now(), error = 'expired'
   where id in (select x.id from jc_push_queue x                               -- NTF-a: skip locked (DB review L1)
                 where x.sent_at is null and x.expires_at <= now()
                   and (x.claimed_at is null or x.claimed_at < now() - interval '10 minutes')   -- in flight: done decides (DB review L3)
                   for update skip locked);

  -- NTF-a: quiet hours hold at sending too, not only at queuing; out of date by 07:00 = expired then, never sent
  update jc_push_queue q set not_before = d.due, claimed_at = null
    from (select c.id, jc_private.push_due_at(c.id, now()) as due from jc_communities c) d
   where d.due > now() and q.community_id = d.id
     and q.id in (select x.id from jc_push_queue x
                   where x.sent_at is null and x.not_before <= now() and x.kind <> 'test'
                     and (x.claimed_at is null or x.claimed_at < now() - interval '10 minutes')
                     for update skip locked);

  -- every recipient rule, re-checked now (WP-d enqueues freely; a stale row is closed, never sent)
  update jc_push_queue q set sent_at = now(), error = r.reason
    from (select q2.id,
                 case
                   when a.user_id is null or a.community_id <> q2.community_id then 'not_member'
                   when not jc_private.push_section_on(c.modules, q2.kind, k.module) then 'module_off'       -- NTF-a: by kind; NTF-c: home and organizer kinds have no section
                   when q2.kind <> 'test' and not (q2.kind = any (coalesce(p.kinds, '{}'))) then 'kind_off'
                   when q2.kind = 'event_todo' and not jc_private.push_is_events_admin(q2.user_id, q2.community_id)
                     then 'not_admin'
                   when q2.kind in ('event_open', 'event_changed', 'event_starting')
                        and not exists (select 1 from jc_events e where e.id = nullif(q2.ref, '')::uuid
                                           and e.community_id = q2.community_id and e.status = 'live'
                                           and e.archived_at is null) then 'event_gone'
                   when q2.kind = 'event_open'
                        and not exists (select 1 from jc_events e where e.id = nullif(q2.ref, '')::uuid and e.signups_open)
                     then 'signups_closed'
                   when q2.kind in ('event_changed', 'event_starting')
                        and not exists (select 1 from jc_event_entries en
                                          join jc_home_members m on m.home_id = en.home_id
                                         where en.event_id = nullif(q2.ref, '')::uuid and m.user_id = q2.user_id
                                           and en.status = 'in' and en.archived_at is null) then 'not_signed_up'
                   -- NTF-a: the booking is still what the text says, and still this person's home's
                   when q2.kind in ('booking_cancelled', 'booking_soon')
                        and not exists (select 1 from jc_bookings b
                                          join jc_home_members m on m.home_id = b.home_id and m.user_id = q2.user_id
                                         where b.id = nullif(q2.ref, '')::uuid and b.community_id = q2.community_id
                                           and b.starts_at > now()
                                           and b.status = case q2.kind when 'booking_soon' then 'booked' else 'cancelled' end)
                     then 'booking_gone'
                   -- NTF-a: the pet is still missing / found / this home's, and a sighting from someone else still shows
                   when q2.kind in ('pet_missing', 'pet_found')
                        and not exists (select 1 from jc_pets t where t.id = nullif(q2.ref, '')::uuid
                                           and t.community_id = q2.community_id and t.status = 'active'
                                           and t.missing = (q2.kind = 'pet_missing')
                                           and (q2.kind = 'pet_found' or not exists (
                                                  select 1 from jc_home_members m
                                                   where m.user_id = q2.user_id and m.home_id = t.home_id)))
                     then 'pet_changed'
                   when q2.kind = 'pet_seen'
                        and not exists (select 1 from jc_pets t
                                          join jc_home_members m on m.home_id = t.home_id and m.user_id = q2.user_id
                                          join jc_pet_sightings s on s.pet_id = t.id and not s.hidden
                                               and s.seen_at >= q2.created_at and s.reporter is distinct from q2.user_id
                                         where t.id = nullif(q2.ref, '')::uuid and t.community_id = q2.community_id
                                           and t.status = 'active') then 'sighting_gone'
                   -- PN: still open, still this person's home, and homes still shown in The Community
                   when q2.kind = 'parcel'
                        and (c.modules #>> '{community,homes}' = 'false'
                             or not exists (select 1 from jc_parcel_alerts pa
                                              join jc_home_members m on m.home_id = pa.to_home_id and m.user_id = q2.user_id
                                             where pa.id = nullif(q2.ref, '')::uuid and pa.community_id = q2.community_id
                                               and pa.closed_at is null and pa.created_at > now() - interval '7 days'))
                     then 'parcel_gone'
                   -- NTF-b: still due, still waiting, still lent: the same rules that queued it
                   when k.module in ('marketplace', 'borrow')
                        and not jc_private.push_market_ok(q2.kind, nullif(q2.ref, '')::uuid, q2.user_id, q2.community_id, q2.created_at)
                     then 'market_changed'
                   -- NTF-c: still in the role the kind is for, and still true
                   when k.module in ('home', 'cats', 'admins')
                        and not jc_private.push_has_role(q2.user_id, q2.community_id, k.scope) then 'not_admin'
                   when k.module in ('home', 'cats', 'admins')
                        and not jc_private.push_still_true(q2.kind, q2.user_id, q2.community_id, q2.created_at) then 'over'
                   when not exists (select 1 from jc_push_subs s where s.user_id = q2.user_id) then 'no_device'
                 end as reason
            from jc_push_queue q2
            join jc_push_kinds k on k.kind = q2.kind
            left join jc_accounts a on a.user_id = q2.user_id
            left join jc_communities c on c.id = q2.community_id
            left join jc_push_prefs p on p.user_id = q2.user_id
           where q2.sent_at is null and q2.not_before <= now()
             and (q2.claimed_at is null or q2.claimed_at < now() - interval '10 minutes')
             for update of q2 skip locked) r
   where q.id = r.id and r.reason is not null;

  -- at most v_lim people, longest waiting first; NTF-a: whoever only has a missing alert waits for the rest, so a
  -- community-wide one never holds up a court reminder
  select array_agg(x.user_id) into v_users from (
    select q.user_id from jc_push_queue q
     where q.sent_at is null and q.not_before <= now() and q.expires_at > now()
       and (q.claimed_at is null or q.claimed_at < now() - interval '10 minutes')
     group by q.user_id order by bool_and(q.kind = 'pet_missing'), min(q.not_before), q.user_id limit v_lim) x;
  if v_users is null then return '[]'::jsonb; end if;

  with c as (
    update jc_push_queue q set claimed_at = now()
     where q.id in (select q3.id from jc_push_queue q3
                     where q3.user_id = any (v_users) and q3.sent_at is null and q3.not_before <= now()
                       and q3.expires_at > now()
                       and (q3.claimed_at is null or q3.claimed_at < now() - interval '10 minutes')
                       for update skip locked)
    returning q.id, q.user_id, q.community_id, q.kind, q.ref, q.n)
  select coalesce(jsonb_agg(z.person), '[]'::jsonb) into v from (
    select jsonb_build_object(
             -- NTF-a: a court's or pet's name travels as the title; species and the local start only where a text needs it
             'items', jsonb_agg(jsonb_build_object('id', c.id, 'kind', c.kind, 'ref', c.ref, 'n', c.n,
                                                   'title_en', coalesce(e.title_en, f.name_en, t.name, ml.title),
                                                   'title_ar', coalesce(e.title_ar, f.name_ar))
                                || case when t.id is not null then jsonb_build_object('species', t.species) else '{}' end
                                || case when b.id is not null then jsonb_build_object('at',
                                     to_char(b.starts_at at time zone coalesce(cm.tz, 'Asia/Dubai'), 'YYYY-MM-DD"T"HH24:MI'))
                                   else '{}' end
                                -- NTF-b: the listing a tap opens (a loan's own id opens nothing)
                                || case when ml.id is not null then jsonb_build_object('listing', ml.id) else '{}' end
                                -- NTF-c: which text (today / in a week) and which screen; the cat's id, never its name
                                || case when c.kind <> 'cat_vet_due' then '{}'
                                        when vet.coord then jsonb_build_object('today', vet.today, 'list', true)
                                        else jsonb_build_object('today', vet.today, 'cat', vet.cat) end order by c.id),
             'devices', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'endpoint', s.endpoint,
                                                                      'p256dh', s.p256dh, 'auth', s.auth,
                                                                      'lang', s.lang) order by s.created_at), '[]')
                           from jc_push_subs s where s.user_id = c.user_id)) as person
      from c join jc_communities cm on cm.id = c.community_id
             left join jc_events e on c.kind in ('event_open', 'event_changed', 'event_starting')
                                    and e.id = nullif(c.ref, '')::uuid
             left join jc_bookings b on c.kind in ('booking_cancelled', 'booking_soon') and b.id = nullif(c.ref, '')::uuid
             left join jc_facilities f on f.id = b.facility_id
             left join jc_pets t on c.kind in ('pet_missing', 'pet_seen', 'pet_found') and t.id = nullif(c.ref, '')::uuid
             left join jc_market_loans lo on c.kind in ('borrow_accepted', 'borrow_declined', 'borrow_due', 'borrow_overdue')
                                           and lo.id = nullif(c.ref, '')::uuid
             left join jc_market_listings ml on ml.id = case when c.kind in ('market_check', 'market_ended', 'borrow_request', 'borrow_check')
                                                             then nullif(c.ref, '')::uuid else lo.listing_id end
             left join lateral (select bool_or(x.due = x.day) as today, (array_agg(x.cat_id order by x.due, x.cat_id))[1] as cat,
                                       jc_private.push_has_role(c.user_id, c.community_id, 'cats') as coord
                                  from jc_private.push_vet_cats(c.user_id, c.community_id) x
                                 where c.kind = 'cat_vet_due'               -- in here, so no other kind reads the vet log
                                having c.kind = 'cat_vet_due') vet on true
     group by c.user_id) z;
  return v;
end;
$function$;

create or replace function public.jc_digest_mail(p_id text, p_address text, p_what text, p_at timestamptz) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_at timestamptz := least(p_at, now()); v_changed boolean; v_counted boolean := true;
begin
  if p_what = 'refused' then                                               -- Resend answered 401 or 403: nobody's message
    perform jc_private.digest_hold('refused');
    return jsonb_build_object('changed', false, 'counted', true);
  end if;
  v_changed := jc_digest_event(p_address, p_what, p_at);                   -- the reader first; BAD_EVENT comes from here
  if p_what in ('reported', 'bounced') then
    begin                                                                  -- an error in here is caught and the reader stays paused. Not a timeout: that undoes the pause
                                                                           -- too, the caller gets an error, and Resend sends the message again
      perform pg_advisory_xact_lock(hashtext('jc_digest'), hashtext('hold'));   -- two at once count one after the other
      insert into jc_digest_mail_events (id, what, at) select p_id, p_what, v_at where v_at > now() - interval '32 days' on conflict do nothing;
      if found and p_what = 'reported' then
        if exists (select 1 from jc_digest_mail_events e where e.what = 'reported' and e.id <> p_id
                      and e.at between v_at - interval '30 days' and v_at + interval '30 days') then
          perform jc_private.digest_hold('reports');
        else
          insert into jc_digest_alarms (what) values ('report');
        end if;
      elsif found and exists (                                             -- any 30 days with this one and two others in it
          select 1 from jc_digest_mail_events f join jc_digest_mail_events e on e.what = 'bounced' and e.at between f.at and f.at + interval '30 days'
           where f.what = 'bounced' and f.at between v_at - interval '30 days' and v_at
           group by f.id, f.at having count(*) >= 3
             -- DIG-a4: and at least 3% of what was sent in the 30 days up to the last of them: an email goes out before it bounces. While a run is sending, its readers count
             and count(*) * 100 >= 3 * (select coalesce(sum(s.sent + case s.stage when 'sending' then (select count(*) from jc_digest_run_readers q where q.run_id = s.id and q.state = 'ready') else 0 end), 0)
                                          from jc_digest_runs s where s.started_at between max(e.at) - interval '30 days' and max(e.at))) then
        perform jc_private.digest_hold('bounces');
      end if;
    exception when others then
      v_counted := false;
      raise warning 'jc_digest_mail: % not counted, error %', p_what, sqlstate;    -- the code only: a message could hold an address
    end;
  end if;
  return jsonb_build_object('changed', v_changed, 'counted', v_counted);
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
            then jsonb_build_object('queued', true) else '{}' end;
end;
$$;

CREATE OR REPLACE FUNCTION public.jc_health(p_community text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_last timestamptz; v_active boolean; v_maint boolean; v_push boolean;
begin
  if not exists (select 1 from jc_communities where id = p_community) then raise exception 'NOT_FOUND'; end if;
  select max(taken_at) into v_last from jc_snapshots where community_id = p_community;
  select bool_and(active) and count(*) = 3 into v_active from cron.job
   where jobname in ('jc-hourly-snapshot', 'jc-orphan-users', 'jc-photo-purge');
  select coalesce(bool_and(not (s.value ->> 'stale')::boolean and s.value ->> 'error' is null), true)
    into v_maint from jsonb_each(jc_maintenance_status()) s;
  -- WP-c: one sender for every community, so any due push waiting > 30 min is a stuck sender
  v_push := not exists (select 1 from jc_push_queue
                         where sent_at is null and expires_at > now() and not_before < now() - interval '30 minutes');
  return jsonb_build_object(
    'ok', coalesce(v_active, false) and v_maint and v_push and v_last is not null and v_last > now() - interval '3 hours',
    'cron_active', coalesce(v_active, false),
    'maintenance_ok', v_maint,
    'push_ok', v_push,
    'snapshot_age_minutes', floor(extract(epoch from now() - v_last) / 60));
end;
$function$;

drop trigger jc_digest_prefs_code_clear on public.jc_digest_prefs;
drop function public.jc_digest_code_ask(), public.jc_digest_code_take(), public.jc_digest_code_done(uuid, text, int), public.jc_digest_refused(text), public.jc_digest_key(),
  jc_private.digest_watch(), jc_private.digest_someone_due(text, date), jc_private.digest_minute(), jc_private.digest_codes_sweep(), jc_private.digest_wake(),
  jc_private.digest_code_clear(), jc_private.digest_code_state(jc_digest_prefs), jc_private.digest_code_morning(text, timestamptz), jc_private.digest_codes_full(),
  jc_private.digest_codes_stopped(), jc_private.digest_codes_over(), jc_private.digest_codes_resume(), jc_private.digest_code_barred(text), jc_private.digest_codes_since(), jc_private.digest_bounced_by(text), jc_private.digest_askers(uuid, text), jc_private.digest_key(), jc_private.digest_alarms_read(), jc_private.digest_alarms_given(jsonb),
  jc_private.digest_alarms_untold(), jc_private.digest_alarm(text, timestamptz);

delete from public.jc_push_queue where kind = 'digest_alarm';
delete from public.jc_push_kinds where kind = 'digest_alarm';
delete from public.jc_cron_nonces where job = 'email_send';
alter table public.jc_cron_nonces drop constraint jc_cron_nonces_job_check;
alter table public.jc_cron_nonces add constraint jc_cron_nonces_job_check check (job in ('photo_purge', 'push_send'));
delete from public.jc_digest_mail_events where what in ('code', 'code_report');
alter table public.jc_digest_asks drop column acct;
alter table public.jc_digest_mail_events drop constraint jc_digest_mail_events_what_check, drop constraint jc_digest_mail_events_acct, drop column acct;
alter table public.jc_digest_mail_events add constraint jc_digest_mail_events_what_check check (what in ('bounced', 'reported'));

delete from public.jc_digest_alarms where what in ('no_run', 'codes', 'code_report', 'code_account', 'codes_full', 'code_lost', 'count', 'webhook', 'ids', 'readers');
alter table public.jc_digest_alarms drop constraint jc_digest_alarms_why, drop constraint jc_digest_alarms_what_check, drop constraint jc_digest_alarms_check, drop column why, drop column told_in;
alter table public.jc_digest_alarms add constraint jc_digest_alarms_what_check check (what in ('by_hand', 'report', 'reports', 'bounces', 'refused', 'stuck', 'run', 'messages')),
                                    add constraint jc_digest_alarms_check check (not holds or what not in ('report', 'stuck', 'run', 'messages'));
drop table public.jc_digest_mornings, public.jc_digest_watch;
alter table public.jc_digest_prefs drop constraint jc_digest_prefs_code_ask, drop column code_ask_id, drop column code_ask_state, drop column code_ask_at, drop column code_ask_due, drop column code_ask_moved;
