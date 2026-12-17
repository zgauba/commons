-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost (hrdmhifeynnokzjqtlsa).
-- MET-a — platform metrics, database half. Contract docs/plans/MET-contract.md (rows 1–8, 13–15).
-- Zeeshan 2026-12-17: analytics an investor would want; "yes Option A for the metrics" = one row per account per
-- active day (no pages, no actions), raw rows deleted after 13 months, aggregates kept, named in the Privacy Policy.
-- Replaced function bodies start from the LIVE bodies read 2026-12-17 (pg_get_functiondef), not older files.
--
--  1. jc_communities + metrics_exclude (platform totals leave it out; set for e2e) + metrics_since (first activity day;
--     set by the nightly run; cohorts and funnel months start there).
--  2. jc_activity_days (Option A): account + community + Dubai date. Cascades from jc_accounts (so account deletion,
--     the orphan purge and leaving a community all remove it). RLS on, no policies, no grants.
--     jc_private.metrics_day(community, at) = the community's local date. jc_active_mark(): members only, idempotent.
--  3. jc_hits + mode (unknown | browser | installed) in the primary key; page check + 'bookings' (bookings.js has sent
--     it since R4c and the check refused it). jc_hit(text, text) keeps its signature (mode 'unknown');
--     new anon jc_hit_v2(community, page, installed).
--  4. jc_join_sources: community × join month × source (invite | whatsapp | direct) counts; no account column.
--     jc_join_source_note(source): members who joined < 24 h ago, once per account (jc_rate bucket 'join_source').
--  5. jc_snapshot_run: + market, borrow, community, push, invites (7 → 12 rows per community per hour); traffic sums
--     every mode per page and adds a 'modes' total.
--  6. jc_metrics_daily / jc_metrics_cohorts / jc_metrics_funnel + jc_metrics_run(p_at) (nightly, job
--     jc-metrics-nightly 20:20 UTC = 00:20 Dubai): last 7 days of daily / 7-day / 30-day active, join-month
--     cohorts (months 0–12, frozen 1 day after each month ends, cohort size frozen with month 0), the funnel by join
--     month (frozen 8 days after the month ends). The 13-month purge runs FIRST, in its own block, so an
--     aggregation error never keeps raw rows past 13 months; each community runs in its own block, so one failing
--     community doesn't stop the others. Logs jc_maintenance_log 'metrics' (purged count + first error).
--     jc_maintenance_status() + 'metrics'. jc_hits gets an index on (community_id, hour) for the month and hour scans.
-- Apply as ONE transaction (the jc_hits key swap and the jc_hit replacement must land together).
--  7. jc_platform_metrics(): platform owner only (jc_is_owner); counts only, never an account id, email, name or home.
--
-- Rollback, as ONE transaction, in this order:
--   select cron.unschedule('jc-metrics-nightly');
--   drop function public.jc_platform_metrics(), public.jc_metrics_run(timestamptz), public.jc_join_source_note(text),
--     public.jc_hit_v2(text, text, boolean), public.jc_active_mark(), jc_private.metrics_day(text, timestamptz);
--   drop table public.jc_metrics_funnel, public.jc_metrics_cohorts, public.jc_metrics_daily, public.jc_join_sources,
--     public.jc_activity_days;
--   jc_hits FIRST (the old jc_hit needs the 3-column key): drop index jc_hits_comm_hour; sum rows per
--     (community, page, hour) into mode 'unknown', drop the mode rows, restore the 3-column key and the page check
--     without 'bookings' (delete its rows first), drop column mode;
--   then restore jc_snapshot_run, jc_hit and jc_maintenance_status from 20261120140000_cc7d_strays_off.sql,
--     20261103180000_s2_events.sql and 20261216120000_wpc_push_send.sql;
--   delete from jc_snapshots where module in ('market', 'borrow', 'community', 'push', 'invites');
--   delete from jc_maintenance_log where job = 'metrics'; delete from jc_rate where bucket = 'join_source';
--   restore the jc_snapshots / jc_rate / jc_maintenance_log checks; alter table jc_communities drop column
--     metrics_exclude, drop column metrics_since.

-- ---------- 1. communities ----------
alter table public.jc_communities
  add column metrics_exclude boolean not null default false,
  add column metrics_since   date;
update public.jc_communities set metrics_exclude = true where id = 'e2e';

-- ---------- 2. the activity record (Option A) ----------
create table public.jc_activity_days (
  user_id       uuid not null,
  community_id  text not null,
  day           date not null,                      -- the community's local date (jc_communities.tz)
  primary key (user_id, day),
  foreign key (user_id, community_id) references public.jc_accounts(user_id, community_id) on delete cascade
);
create index jc_activity_days_comm_day on public.jc_activity_days (community_id, day);
alter table public.jc_activity_days enable row level security;
revoke all on table public.jc_activity_days from public, anon, authenticated;

create function jc_private.metrics_day(p_comm text, p_at timestamptz) returns date
language sql stable security definer set search_path = public, pg_temp
as $$
  select (p_at at time zone coalesce((select tz from jc_communities where id = p_comm), 'Asia/Dubai'))::date;
$$;
revoke execute on function jc_private.metrics_day(text, timestamptz) from public, anon, authenticated, service_role;

create function public.jc_active_mark() returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text;
begin
  select o_user, o_community into v_user, v_comm from jc_me();
  insert into jc_activity_days (user_id, community_id, day)
  values (v_user, v_comm, jc_private.metrics_day(v_comm, now()))
  on conflict (user_id, day) do nothing;
end;
$$;

-- ---------- 3. visits: installed vs browser; bookings counted ----------
alter table public.jc_hits add column mode text not null default 'unknown'
  check (mode in ('unknown', 'browser', 'installed'));
alter table public.jc_hits drop constraint jc_hits_pkey;
alter table public.jc_hits add primary key (community_id, page, hour, mode);
create index jc_hits_comm_hour on public.jc_hits (community_id, hour);   -- hourly snapshot + nightly month scans
alter table public.jc_hits drop constraint jc_hits_page_check;
alter table public.jc_hits add constraint jc_hits_page_check
  check (page in ('landing', 'events', 'courts', 'bookings', 'pets', 'cats', 'community', 'home', 'admin', 'stats',
                  'marketplace'));                                                       -- MET: + bookings

create or replace function public.jc_hit(p_community text, p_page text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if not exists (select 1 from jc_communities where id = p_community) then raise exception 'NOT_FOUND'; end if;
  if p_page is null then raise exception 'BAD_PAGE'; end if;
  insert into jc_hits (community_id, page, hour, count)                                 -- mode: 'unknown' (default)
  values (p_community, p_page, date_trunc('hour', now()), 1)
  on conflict (community_id, page, hour, mode) do update set count = jc_hits.count + 1;   -- MET: + mode
exception when check_violation then raise exception 'BAD_PAGE';
end;
$function$;

create function public.jc_hit_v2(p_community text, p_page text, p_installed boolean) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if not exists (select 1 from jc_communities where id = p_community) then raise exception 'NOT_FOUND'; end if;
  if p_page is null then raise exception 'BAD_PAGE'; end if;
  insert into jc_hits (community_id, page, hour, mode, count)
  values (p_community, p_page, date_trunc('hour', now()),
          case when p_installed then 'installed' when not p_installed then 'browser' else 'unknown' end, 1)
  on conflict (community_id, page, hour, mode) do update set count = jc_hits.count + 1;
exception when check_violation then raise exception 'BAD_PAGE';
end;
$$;

-- ---------- 4. how new members arrived (totals only) ----------
create table public.jc_join_sources (
  community_id  text not null references public.jc_communities(id) on delete cascade,
  month         date not null check (month = date_trunc('month', month)::date),
  source        text not null check (source in ('invite', 'whatsapp', 'direct')),
  count         bigint not null default 0 check (count >= 0),
  primary key (community_id, month, source)
);
alter table public.jc_join_sources enable row level security;
revoke all on table public.jc_join_sources from public, anon, authenticated;

alter table public.jc_rate drop constraint jc_rate_bucket_check;
alter table public.jc_rate add constraint jc_rate_bucket_check
  check (bucket in ('join', 'admin_unlock', 'feedback', 'pet_archive', 'sighting_hide', 'pet_care_add', 'cat_log',
                    'pet_missing', 'admin_find', 'admin_give', 'push_subscribe', 'push_test',
                    'join_source'));                                                     -- MET

create function public.jc_join_source_note(p_source text) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_joined timestamptz;
begin
  select o_user, o_community into v_user, v_comm from jc_me();
  if p_source is null or p_source not in ('invite', 'whatsapp', 'direct') then raise exception 'BAD_SOURCE'; end if;
  select joined_at into v_joined from jc_accounts where user_id = v_user;
  if v_joined <= now() - interval '24 hours' then raise exception 'TOO_LATE'; end if;
  perform jc_rate_take(v_user, 'join_source', 1, interval '2 days');      -- once per account (a 2nd call: RATE_LIMITED)
  insert into jc_join_sources as s (community_id, month, source, count)
  values (v_comm, date_trunc('month', jc_private.metrics_day(v_comm, v_joined))::date, p_source, 1)
  on conflict (community_id, month, source) do update set count = s.count + 1;
end;
$$;

-- ---------- 5. hourly snapshots for every module ----------
alter table public.jc_snapshots drop constraint jc_snapshots_module_check;
alter table public.jc_snapshots add constraint jc_snapshots_module_check
  check (module in ('homes', 'accounts', 'events', 'bookings', 'pets', 'cats', 'traffic',
                    'market', 'borrow', 'community', 'push', 'invites'));               -- MET

create or replace function public.jc_snapshot_run(p_at timestamp with time zone DEFAULT now())
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare c record; v_bucket timestamptz := date_trunc('hour', p_at); n int := 0;
begin
  for c in select id, modules from jc_communities loop
    insert into jc_snapshots as s (community_id, module, bucket, metrics)
    values
    (c.id, 'homes', v_bucket, (
       select jsonb_build_object(
         'total', count(*),
         'occupied', count(*) filter (where exists (select 1 from jc_home_members m where m.home_id = h.id)),
         'pinned', count(*) filter (where h.lat is not null),
         'by_village', coalesce((select jsonb_object_agg(village_key, k) from
                (select village_key, count(*) k from jc_homes where community_id = c.id group by village_key) v), '{}'::jsonb))
         from jc_homes h where h.community_id = c.id)),
    (c.id, 'accounts', v_bucket, (
       select jsonb_build_object(
         'total', count(*),
         'joined_24h', count(*) filter (where a.joined_at > p_at - interval '24 hours'),
         'admins', (select count(distinct x.user_id) from (                                -- R4a-2: + module admins
                      select g.user_id from jc_admin_grants g
                       where g.community_id = c.id and g.last_used_at > p_at - interval '60 days'
                      union all
                      select ma.user_id from jc_module_admins ma
                       where ma.community_id = c.id and ma.scope <> 'cats_vol') x))   -- CC-1: volunteers aren't admins
         from jc_accounts a where a.community_id = c.id)),
    (c.id, 'events', v_bucket, jsonb_build_object(
       'enabled', (c.modules -> 'events' ->> 'enabled') is not distinct from 'true',
       'live_events', (select count(*) from jc_events e where e.community_id = c.id and e.status = 'live'),
       'entries_in', (select count(*) from jc_event_entries en join jc_events e on e.id = en.event_id
                       where en.community_id = c.id and e.status = 'live'
                         and en.status = 'in' and en.archived_at is null))),
    (c.id, 'bookings', v_bucket, jsonb_build_object(
       'enabled', (c.modules -> 'bookings' ->> 'enabled') is not distinct from 'true',
       'upcoming', (select count(*) from jc_bookings b where b.community_id = c.id
                     and b.status = 'booked' and b.starts_at > p_at),
       'next_24h', (select count(*) from jc_bookings b where b.community_id = c.id
                     and b.status = 'booked' and b.starts_at > p_at and b.starts_at <= p_at + interval '24 hours'),
       'created_24h', (select count(*) from jc_bookings b where b.community_id = c.id
                        and b.created_at > p_at - interval '24 hours'))),
    (c.id, 'pets', v_bucket, (
       select jsonb_build_object(
         'enabled', (c.modules -> 'pets' ->> 'enabled') is not distinct from 'true',
         'owned', count(*) filter (where p.kind = 'owned'),
         'missing', count(*) filter (where p.missing))
         from jc_pets p where p.community_id = c.id and p.status = 'active')),
    -- CC-3: the cat programme (merged cats are pointers, not cats)
    (c.id, 'cats', v_bucket, (
       select jsonb_build_object(
         'enabled', (c.modules -> 'cats' ->> 'enabled') is not distinct from 'true',
         'cats', count(*),
         'confirmed', count(*) filter (where k.confirmed),
         'stations', (select count(*) from jc_cat_stations s where s.community_id = c.id and s.archived_at is null),
         -- CC-4: the last 7 days (hidden entries left out)
         'visits_7d', (select count(*) from jc_cat_visits v where v.community_id = c.id and v.hidden_at is null
                         and v.logged_at > p_at - interval '7 days'),
         'problems_7d', (select count(*) from jc_cat_visits v where v.community_id = c.id and v.hidden_at is null
                           and v.problem is not null and v.logged_at > p_at - interval '7 days'),
         'sightings_7d', (select count(*) from jc_cat_sightings g where g.community_id = c.id and g.hidden_at is null
                            and g.logged_at > p_at - interval '7 days'))
         from jc_cats k where k.community_id = c.id and k.merged_into is null)),
    (c.id, 'traffic', v_bucket, jsonb_build_object(
       'hour', v_bucket - interval '1 hour',
       -- MET: one row per mode now, so sum per page (same shape as before) and add the mode totals
       'pages', coalesce((select jsonb_object_agg(page, cnt) from
                          (select page, sum(count) cnt from jc_hits
                            where community_id = c.id and hour = v_bucket - interval '1 hour' group by page) x), '{}'::jsonb),
       'modes', coalesce((select jsonb_object_agg(mode, cnt) from
                          (select mode, sum(count) cnt from jc_hits
                            where community_id = c.id and hour = v_bucket - interval '1 hour' group by mode) x), '{}'::jsonb))),
    -- MET: Marketplace (sale / free; open = listed and not hidden)
    (c.id, 'market', v_bucket, (
       select jsonb_build_object(
         'enabled', (c.modules -> 'marketplace' ->> 'enabled') is not distinct from 'true',
         'open_sale', count(*) filter (where l.kind = 'sale' and l.state = 'open' and l.hidden_at is null),
         'open_free', count(*) filter (where l.kind = 'free' and l.state = 'open' and l.hidden_at is null),
         'open_borrow', count(*) filter (where l.kind = 'borrow' and l.state = 'open' and l.hidden_at is null),
         'created_24h', count(*) filter (where l.created_at > p_at - interval '24 hours'))
         from jc_market_listings l where l.community_id = c.id)),
    -- MET: Borrow (loans)
    (c.id, 'borrow', v_bucket, (
       select jsonb_build_object(
         'enabled', (c.modules -> 'borrow' ->> 'enabled') is not distinct from 'true',
         'requested', count(*) filter (where o.state = 'requested'),
         'active', count(*) filter (where o.state = 'active'),
         'returned_7d', count(*) filter (where o.returned_at > p_at - interval '7 days'))
         from jc_market_loans o where o.community_id = c.id)),
    -- MET: The Community (Info pages)
    (c.id, 'community', v_bucket, (
       select jsonb_build_object(
         'enabled', (c.modules -> 'community' ->> 'enabled') is not distinct from 'true',
         'pages', count(*) filter (where not i.hidden),
         'updated_7d', count(*) filter (where not i.hidden and i.updated_at > p_at - interval '7 days'))
         from jc_info_pages i where i.community_id = c.id)),
    -- MET: web push
    (c.id, 'push', v_bucket, (
       select jsonb_build_object('devices', count(*), 'accounts_on', count(distinct ps.user_id))
         from jc_push_subs ps where ps.community_id = c.id)),
    -- MET: household invites
    (c.id, 'invites', v_bucket, (
       select jsonb_build_object(
         'created_24h', count(*) filter (where i.created_at > p_at - interval '24 hours'),
         'used_24h', count(*) filter (where i.used_at > p_at - interval '24 hours'),
         'open', count(*) filter (where i.used_at is null and i.declined_at is null and i.expires_at > p_at),
         'homes_via_invite', (select count(*) from jc_home_members m where m.community_id = c.id and m.via = 'invite'))
         from jc_home_invites i where i.community_id = c.id))
    on conflict (community_id, module, bucket)
      do update set metrics = excluded.metrics, taken_at = now();
    n := n + 12;                                                                         -- MET: 7 → 12
  end loop;
  return n;
end;
$function$;

-- ---------- 6. nightly aggregates ----------
create table public.jc_metrics_daily (
  community_id  text not null references public.jc_communities(id) on delete cascade,
  day           date not null,
  accounts      int not null,                       -- accounts that had joined by the end of the day (still existing)
  dau           int not null,
  wau           int not null,                       -- active on any of the 7 days ending on `day`
  mau           int not null,                       -- active on any of the 30 days ending on `day`
  taken_at      timestamptz not null default now(),
  primary key (community_id, day)
);
create table public.jc_metrics_cohorts (
  community_id  text not null references public.jc_communities(id) on delete cascade,
  cohort_month  date not null,                      -- join month (community's local time)
  month_n       int not null check (month_n between 0 and 12),
  cohort_size   int not null,                       -- frozen with month 0: later deletions count as lost
  active        int not null,                       -- cohort accounts with ≥ 1 active day in cohort_month + month_n
  frozen        boolean not null default false,
  taken_at      timestamptz not null default now(),
  primary key (community_id, cohort_month, month_n)
);
create table public.jc_metrics_funnel (
  community_id     text not null references public.jc_communities(id) on delete cascade,
  month            date not null,                   -- join month (community's local time)
  landing_views    bigint not null,                 -- page views of the landing page, every mode (not people)
  signups          int not null,
  homes_claimed    int not null,
  acted_7d         int not null,
  push_on          int not null,
  installed_views  bigint not null,
  browser_views    bigint not null,
  frozen           boolean not null default false,
  taken_at         timestamptz not null default now(),
  primary key (community_id, month)
);
alter table public.jc_metrics_daily enable row level security;
alter table public.jc_metrics_cohorts enable row level security;
alter table public.jc_metrics_funnel enable row level security;
revoke all on table public.jc_metrics_daily, public.jc_metrics_cohorts, public.jc_metrics_funnel
  from public, anon, authenticated;

alter table public.jc_maintenance_log drop constraint jc_maintenance_log_job_check;
alter table public.jc_maintenance_log add constraint jc_maintenance_log_job_check
  check (job in ('orphan_users', 'photo_purge', 'feedback_notify', 'feedback_purge', 'courts_purge', 'pets_purge',
                 'market_purge', 'push_send', 'push_purge', 'metrics'));                 -- MET

-- Purge, then aggregate, one community at a time. p_at only for tests (cron passes nothing). Never raises: a failing
-- community keeps none of its own work and is logged; the others are kept. Returns rows purged, or -1 on any error.
create function public.jc_metrics_run(p_at timestamptz default now()) returns int
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  c record; v_today date; v_since date; m date; v_mon date; i int;
  v_size int; v_fz boolean; v_act int; v_n int; v_purged int := 0; v_err text;
  v_land bigint; v_inst bigint; v_brow bigint;
begin
  for c in select id, tz, metrics_since from jc_communities order by id loop
    -- 1. the 13-month purge, on its own (the row dated exactly 13 months ago stays)
    begin
      v_today := (p_at at time zone c.tz)::date;
      delete from jc_activity_days where community_id = c.id and day < (v_today - interval '13 months')::date;
      get diagnostics v_n = row_count;
      v_purged := v_purged + v_n;
    exception when others then
      v_err := coalesce(v_err, c.id || ' purge: ' || left(sqlerrm, 400));
      continue;
    end;

    -- 2. the aggregates
    begin
      v_since := c.metrics_since;
      if v_since is null then
        select min(day) into v_since from jc_activity_days where community_id = c.id;
        if v_since is not null then update jc_communities set metrics_since = v_since where id = c.id; end if;
      end if;
      continue when v_since is null;

      -- daily / 7-day / 30-day active for the last 7 days (refills a missed night)
      insert into jc_metrics_daily as d (community_id, day, accounts, dau, wau, mau)
      select c.id, g.day,
             (select count(*) from jc_accounts a
               where a.community_id = c.id and (a.joined_at at time zone c.tz)::date <= g.day),
             (select count(distinct x.user_id) from jc_activity_days x where x.community_id = c.id and x.day = g.day),
             (select count(distinct x.user_id) from jc_activity_days x
               where x.community_id = c.id and x.day between g.day - 6 and g.day),
             (select count(distinct x.user_id) from jc_activity_days x
               where x.community_id = c.id and x.day between g.day - 29 and g.day)
        from (select gs::date as day from generate_series(v_today - 7, v_today - 1, interval '1 day') gs) g
       where g.day >= v_since
      on conflict (community_id, day) do update
        set accounts = excluded.accounts, dau = excluded.dau, wau = excluded.wau, mau = excluded.mau, taken_at = now();

      for m in select gs::date from generate_series(date_trunc('month', v_since), date_trunc('month', v_today),
                                                    interval '1 month') gs loop
        -- cohorts: size frozen with month 0
        select cohort_size, frozen into v_size, v_fz from jc_metrics_cohorts
         where community_id = c.id and cohort_month = m and month_n = 0;
        if not coalesce(v_fz, false) then
          select count(*) into v_size from jc_accounts a
           where a.community_id = c.id and date_trunc('month', a.joined_at at time zone c.tz)::date = m;
        end if;
        for i in 0..12 loop
          v_mon := (m + make_interval(months => i))::date;
          exit when v_mon > v_today;
          continue when exists (select 1 from jc_metrics_cohorts where community_id = c.id and cohort_month = m
                                   and month_n = i and frozen);
          select count(distinct x.user_id) into v_act
            from jc_activity_days x join jc_accounts a on a.user_id = x.user_id and a.community_id = c.id
           where x.community_id = c.id and date_trunc('month', a.joined_at at time zone c.tz)::date = m
             and x.day >= v_mon and x.day < (v_mon + interval '1 month')::date;
          insert into jc_metrics_cohorts as h (community_id, cohort_month, month_n, cohort_size, active, frozen)
          values (c.id, m, i, v_size, v_act, v_today > (v_mon + interval '1 month')::date)
          on conflict (community_id, cohort_month, month_n) do update
            set cohort_size = excluded.cohort_size, active = excluded.active, frozen = excluded.frozen, taken_at = now();
        end loop;

        -- funnel by join month (frozen once every join in the month has had its 7 days)
        continue when exists (select 1 from jc_metrics_funnel where community_id = c.id and month = m and frozen);
        select coalesce(sum(h.count) filter (where h.page = 'landing'), 0),
               coalesce(sum(h.count) filter (where h.mode = 'installed'), 0),
               coalesce(sum(h.count) filter (where h.mode = 'browser'), 0)
          into v_land, v_inst, v_brow
          from jc_hits h
         where h.community_id = c.id and h.hour >= (m::timestamp at time zone c.tz)
           and h.hour < ((m + interval '1 month')::timestamp at time zone c.tz);
        insert into jc_metrics_funnel as f (community_id, month, landing_views, signups, homes_claimed, acted_7d,
                                            push_on, installed_views, browser_views, frozen)
        select c.id, m, v_land,
               count(*),
               count(*) filter (where hm.home_id is not null),
               count(*) filter (where
                  exists (select 1 from jc_event_entries en where en.home_id = hm.home_id
                           and en.created_at between a.joined_at and a.joined_at + interval '7 days')
                  or exists (select 1 from jc_bookings b where b.booked_by = a.user_id
                           and b.created_at between a.joined_at and a.joined_at + interval '7 days')
                  or exists (select 1 from jc_pets p where p.created_by = a.user_id
                           and p.created_at between a.joined_at and a.joined_at + interval '7 days')
                  or exists (select 1 from jc_market_listings l where l.poster = a.user_id
                           and l.created_at between a.joined_at and a.joined_at + interval '7 days')
                  or exists (select 1 from jc_market_loans o where o.borrower = a.user_id
                           and o.requested_at between a.joined_at and a.joined_at + interval '7 days')
                  or exists (select 1 from jc_cat_visits v where v.logged_by = a.user_id
                           and v.logged_at between a.joined_at and a.joined_at + interval '7 days')),
               count(*) filter (where exists (select 1 from jc_push_subs ps where ps.user_id = a.user_id)),
               v_inst, v_brow,
               v_today > (m + interval '1 month')::date + 7
          from jc_accounts a left join jc_home_members hm on hm.user_id = a.user_id
         where a.community_id = c.id and date_trunc('month', a.joined_at at time zone c.tz)::date = m
        on conflict (community_id, month) do update
          set landing_views = excluded.landing_views, signups = excluded.signups,
              homes_claimed = excluded.homes_claimed, acted_7d = excluded.acted_7d, push_on = excluded.push_on,
              installed_views = excluded.installed_views, browser_views = excluded.browser_views,
              frozen = excluded.frozen, taken_at = now();
      end loop;
    exception when others then
      v_err := coalesce(v_err, c.id || ': ' || left(sqlerrm, 400));
    end;
  end loop;
  insert into jc_maintenance_log (job, affected, error) values ('metrics', v_purged, v_err);
  return case when v_err is null then v_purged else -1 end;
exception when others then
  insert into jc_maintenance_log (job, affected, error) values ('metrics', 0, left(sqlerrm, 500));
  return -1;
end;
$$;
revoke execute on function public.jc_metrics_run(timestamptz) from public, anon, authenticated, service_role;

create or replace function public.jc_maintenance_status()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select jsonb_object_agg(j.job, jsonb_build_object(
           'last_at', l.at, 'affected', l.affected, 'error', l.error,
           'stale', l.at is not null and l.at < now() - interval '36 hours',
           'never_run', l.at is null))
    from (values ('orphan_users'), ('photo_purge'), ('pets_purge'), ('market_purge'), ('push_purge'),  -- WP-c
                 ('metrics')) j(job)                                                                 -- MET
    left join lateral (select at, affected, error from jc_maintenance_log m
                        where m.job = j.job order by at desc, id desc limit 1) l on true;
$function$;

-- ---------- 7. the owner's numbers ----------
create function public.jc_platform_metrics() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_comms jsonb; v_total jsonb;
begin
  if not jc_is_owner() then raise exception 'NOT_OWNER'; end if;

  select coalesce(jsonb_agg(x.j order by x.id), '[]'::jsonb) into v_comms from (
    select c.id, jsonb_build_object(
      'id', c.id, 'name_en', c.name_en, 'excluded', c.metrics_exclude, 'metrics_since', c.metrics_since,
      'homes', (select jsonb_build_object(
                  'total', count(*),
                  'occupied', count(*) filter (where exists (select 1 from jc_home_members m where m.home_id = h.id)),
                  'penetration_pct', case when count(*) = 0 then null else round(100.0 * count(*) filter (
                     where exists (select 1 from jc_home_members m where m.home_id = h.id)) / count(*), 1) end)
                  from jc_homes h where h.community_id = c.id),
      'accounts', (select count(*) from jc_accounts a where a.community_id = c.id),
      'active', coalesce((select jsonb_agg(jsonb_build_object('day', d.day, 'accounts', d.accounts, 'dau', d.dau,
                                                             'wau', d.wau, 'mau', d.mau) order by d.day)
                            from jc_metrics_daily d where d.community_id = c.id and d.day > current_date - 84), '[]'::jsonb),
      'cohorts', coalesce((select jsonb_agg(jsonb_build_object('month', k.cohort_month, 'size', k.size,
                                                              'active', k.active) order by k.cohort_month)
                             from (select cohort_month, max(cohort_size) filter (where month_n = 0) size,
                                          jsonb_object_agg(month_n::text, active) active
                                     from jc_metrics_cohorts where community_id = c.id group by cohort_month) k), '[]'::jsonb),
      'funnel', coalesce((select jsonb_agg(jsonb_build_object(
                             'month', f.month, 'landing_views', f.landing_views, 'signups', f.signups,
                             'homes_claimed', f.homes_claimed, 'acted_7d', f.acted_7d, 'push_on', f.push_on,
                             'installed_views', f.installed_views, 'browser_views', f.browser_views,
                             'installed_share_pct', case when f.installed_views + f.browser_views = 0 then null
                               else round(100.0 * f.installed_views / (f.installed_views + f.browser_views), 1) end,
                             'final', f.frozen) order by f.month)
                            from jc_metrics_funnel f where f.community_id = c.id), '[]'::jsonb),
      'sources', coalesce((select jsonb_agg(jsonb_build_object('month', s.month, 'source', s.source, 'count', s.count)
                                            order by s.month, s.source)
                             from jc_join_sources s where s.community_id = c.id), '[]'::jsonb),
      'homes_via_invite', (select count(*) from jc_home_members m where m.community_id = c.id and m.via = 'invite'),
      'modules', coalesce((select jsonb_object_agg(sn.module, sn.metrics) from (
                             select distinct on (module) module, metrics from jc_snapshots
                              where community_id = c.id order by module, bucket desc) sn), '{}'::jsonb),
      'traffic_30d', jsonb_build_object(
         'pages', coalesce((select jsonb_object_agg(page, n) from (select page, sum(count) n from jc_hits
                              where community_id = c.id and hour > now() - interval '30 days' group by page) p), '{}'::jsonb),
         'modes', coalesce((select jsonb_object_agg(mode, n) from (select mode, sum(count) n from jc_hits
                              where community_id = c.id and hour > now() - interval '30 days' group by mode) p), '{}'::jsonb))
    ) j
    from jc_communities c) x;

  -- platform total: communities not marked metrics_exclude
  select jsonb_build_object(
    'homes', (select count(*) from jc_homes h join jc_communities c on c.id = h.community_id where not c.metrics_exclude),
    'occupied', (select count(*) from jc_homes h join jc_communities c on c.id = h.community_id
                  where not c.metrics_exclude and exists (select 1 from jc_home_members m where m.home_id = h.id)),
    'accounts', (select count(*) from jc_accounts a join jc_communities c on c.id = a.community_id where not c.metrics_exclude),
    'active', coalesce((select jsonb_agg(jsonb_build_object('day', day, 'dau', dau, 'wau', wau, 'mau', mau) order by day)
                          from (select d.day, sum(d.dau) dau, sum(d.wau) wau, sum(d.mau) mau
                                  from jc_metrics_daily d join jc_communities c on c.id = d.community_id
                                 where not c.metrics_exclude and d.day > current_date - 84 group by d.day) t), '[]'::jsonb),
    'cohorts', coalesce((select jsonb_agg(jsonb_build_object('month', cohort_month, 'month_n', month_n,
                                                            'size', size, 'active', active) order by cohort_month, month_n)
                           from (select k.cohort_month, k.month_n, sum(k.cohort_size) size, sum(k.active) active
                                   from jc_metrics_cohorts k join jc_communities c on c.id = k.community_id
                                  where not c.metrics_exclude group by k.cohort_month, k.month_n) t), '[]'::jsonb),
    'funnel', coalesce((select jsonb_agg(jsonb_build_object('month', month, 'landing_views', lv, 'signups', su,
                                                           'homes_claimed', hc, 'acted_7d', a7, 'push_on', po,
                                                           'installed_views', iv, 'browser_views', bv) order by month)
                          from (select f.month, sum(f.landing_views) lv, sum(f.signups) su, sum(f.homes_claimed) hc,
                                       sum(f.acted_7d) a7, sum(f.push_on) po, sum(f.installed_views) iv,
                                       sum(f.browser_views) bv
                                  from jc_metrics_funnel f join jc_communities c on c.id = f.community_id
                                 where not c.metrics_exclude group by f.month) t), '[]'::jsonb),
    'sources', coalesce((select jsonb_object_agg(source, n) from (
                           select s.source, sum(s.count) n from jc_join_sources s
                             join jc_communities c on c.id = s.community_id
                            where not c.metrics_exclude group by s.source) t), '{}'::jsonb))
    into v_total;
  v_total := v_total || jsonb_build_object('penetration_pct',
    case when (v_total ->> 'homes')::int = 0 then null
         else round(100.0 * (v_total ->> 'occupied')::int / (v_total ->> 'homes')::int, 1) end);

  return jsonb_build_object('generated_at', now(), 'total', v_total, 'communities', v_comms);
end;
$$;

-- ---------- grants + schedule ----------
grant execute on function public.jc_hit_v2(text, text, boolean) to anon, authenticated;
grant execute on function public.jc_active_mark(), public.jc_join_source_note(text), public.jc_platform_metrics()
  to authenticated;

select cron.schedule('jc-metrics-nightly', '20 20 * * *', 'select public.jc_metrics_run()');
