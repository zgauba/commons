-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- DIG-a4 — digest email: each weekly reader's own day, the slow start, and one morning's run. Contract docs/plans/DIG-a4-contract.md. Needs DIG-a3 (20261229200000).
-- NOTHING HERE CAN SEND: no web call, no Vault read, no cron job. The switch stays off everywhere and everyone stays held.
--
-- 1. jc_digest_prefs: weekly_day (0 = Sunday), weekly_on (the last own day dealt with; at first the date the day was given), daily_at (the last daily
--    email's moment), let_in_at / let_in_how (the place under the slow start). Trigger jc_digest_prefs_day gives the day, whoever writes.
--    jc_digest_runs: one morning, numbers only. jc_digest_run_readers: the open run's list, no content and no address; deleted when the run finishes.
-- 2. jc_private.digest_limit(day), digest_let_in(day), digest_due(tz, day), digest_run_why(tz, day), digest_run_still(user, how): the rules.
-- 3. service_role only, in this order:
--    jc_digest_run_start() → {"run": id, "readers": n} | {"run": null, "why": off | held | early | late | already | nobody}
--                            | {"run": null, "why": "not_finished", "open": id, "stage": handing | sending | emptying}
--    jc_digest_run_give(run, limit) → {"readers": [{"id", "address", "contact", "how", "lang", "day", "code", "sections"}], "left": n[, "why"]}. 50 at most
--    jc_digest_run_answers(run, [{"id", "result": ready | failed, "contact"}]) → how many are ready by this call
--    jc_digest_run_check(run) → {"go", "readers": n, "out": [contacts to take out first], "unanswered": [ids][, "why"]}. Yes once
--    jc_digest_run_result(run, how, lang or null for both, sent | failed | unknown) → for how many readers
--    jc_digest_run_emptied(run, [{"id", "result": emptied | gone | failed}] or null) → {"finished", "left": [{"id", "contact", "answered"}]}. 100 at most
--    BAD_RESULTS = nothing changed.
-- 4. Changed: jc_digest_get (+ day, + queued), jc_digest_mail (three bounces hold from 3% of what was sent), records_retention (+ step i).
-- Grants: service_role +6, anon and authenticated unchanged. Rollback: tests/sql/rollback/20261229230000_diga4_digest_run.down.sql

set local lock_timeout = '5s';

-- ---------- 1. tables ----------
alter table public.jc_digest_prefs
  add column weekly_day smallint check (weekly_day between 0 and 6),
  add column weekly_on  date,
  add column daily_at   timestamptz,
  add column let_in_at  timestamptz,
  add column let_in_how text check (let_in_how in ('daily', 'weekly')),
  add check ((weekly_day is null) = (weekly_on is null)),
  add check ((let_in_at is null) = (let_in_how is null));

create table public.jc_digest_runs (
  id          bigint generated always as identity primary key,
  day         date not null,
  tz          text not null,
  stage       text not null default 'handing' check (stage in ('handing', 'sending', 'emptying', 'done')),
  started_at  timestamptz not null default now(),
  finished_at timestamptz,
  sent        int not null default 0,      -- 'unknown' counts here: it may have gone out
  failed      int not null default 0,
  nothing     int not null default 0,
  unique (tz, day)
);
create unique index jc_digest_runs_open on public.jc_digest_runs ((true)) where stage <> 'done';
alter table public.jc_digest_runs enable row level security;
revoke all on table public.jc_digest_runs from public, anon, authenticated, service_role;
revoke all on sequence public.jc_digest_runs_id_seq from public, anon, authenticated, service_role;

create table public.jc_digest_run_readers (
  id           uuid primary key default gen_random_uuid(),
  run_id       bigint not null references public.jc_digest_runs (id) on delete cascade,
  community_id text not null references public.jc_communities (id) on delete cascade,
  user_id      uuid unique references public.jc_digest_prefs (user_id) on delete set null,   -- the settings go = the link to the person goes
  contact_id   text,
  how          text not null,
  lang         text not null,
  own_day      date,                       -- a weekly reader's: today, or yesterday on the second try
  turn         int not null,
  state        text not null default 'waiting' check (state in ('waiting', 'given', 'ready', 'over')),
  read_at      timestamptz,                -- just before the address was read
  built_at     timestamptz,                -- 5 minutes before the sections were built
  holds        boolean not null default false,   -- Resend may hold sections for this one
  unanswered   boolean not null default false,   -- handed over, and the sender never said what became of it
  tried_at     timestamptz
);
create index jc_digest_run_readers_run on public.jc_digest_run_readers (run_id, state);
alter table public.jc_digest_run_readers enable row level security;
revoke all on table public.jc_digest_run_readers from public, anon, authenticated, service_role;

alter table public.jc_digest_counts drop constraint jc_digest_counts_what_check;
alter table public.jc_digest_counts add constraint jc_digest_counts_what_check check (what in ('confirmed', 'stopped', 'bounced', 'reported', 'sent', 'failed'));
alter table public.jc_digest_alarms drop constraint jc_digest_alarms_what_check, drop constraint jc_digest_alarms_check;
alter table public.jc_digest_alarms add constraint jc_digest_alarms_what_check check (what in ('by_hand', 'report', 'reports', 'bounces', 'refused', 'stuck', 'run')),
                                    add constraint jc_digest_alarms_check check (not holds or what not in ('report', 'stuck', 'run'));
create unique index jc_digest_alarms_run on public.jc_digest_alarms (what) where what = 'run' and lifted_at is null;

-- ---------- 2. the own day, and giving up a place under the slow start ----------
-- the weekday with the fewest weekly readers, all communities together; on a tie the soonest from tomorrow
create function jc_private.digest_day_give() returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_today date;
begin
  -- a pause, or Weekly to Daily, gives the place under the slow start up at once, also when it is over again before the next morning
  if new.paused is not null or (new.let_in_how = 'weekly' and new.how = 'daily') then new.let_in_at := null; new.let_in_how := null; end if;
  if new.how <> 'weekly' or new.confirmed_at is null or new.weekly_day is not null then return new; end if;
  perform pg_advisory_xact_lock(hashtext('jc_digest'), hashtext('day'));     -- two at once count one after the other
  select (now() at time zone tz)::date into v_today from jc_communities where id = new.community_id;
  select extract(dow from v_today + g), v_today into new.weekly_day, new.weekly_on
    from generate_series(1, 7) g
   order by (select count(*) from jc_digest_prefs p where p.how = 'weekly' and p.weekly_day = extract(dow from v_today + g) and p.user_id <> new.user_id), g
   limit 1;
  return new;
end;
$$;
create trigger jc_digest_prefs_day before insert or update on public.jc_digest_prefs
  for each row when ((new.how = 'weekly' and new.confirmed_at is not null and new.weekly_day is null) or new.let_in_at is not null) execute function jc_private.digest_day_give();

-- those already confirmed for Weekly, in the order they confirmed: the trigger does it
do $$
declare r record;
begin
  for r in select user_id from jc_digest_prefs where how = 'weekly' and confirmed_at is not null order by confirmed_at, user_id loop
    update jc_digest_prefs set how = how where user_id = r.user_id;
  end loop;
end $$;

-- ---------- 3. the rules ----------
-- emails a morning; null = no limit. Only earlier mornings on which one went out count
create function jc_private.digest_limit(p_day date) returns int
language sql stable security definer set search_path = public, pg_temp
as $$
  select case when count(distinct day) < 14 then 20 when count(distinct day) < 21 then 40 when count(distinct day) < 28 then 80 end
    from jc_digest_runs where sent > 0 and day < p_day;
$$;

create function jc_private.digest_let_in(p_day date) returns void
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

-- turn 2 = a weekly reader's second try, the morning after
create function jc_private.digest_due(p_tz text, p_day date) returns table (user_id uuid, own_day date, turn int)
language sql stable security definer set search_path = public, pg_temp
as $$
  select p.user_id, w.own_day, case when w.own_day < p_day then 2 else 1 end
    from jc_digest_prefs p join jc_communities c on c.id = p.community_id and c.digest_on and c.tz = p_tz
    cross join lateral (select case when p.how <> 'weekly' then null
                                    when p.weekly_day = extract(dow from p_day) then p_day
                                    when p.weekly_day = extract(dow from p_day - 1) then p_day - 1 end as own_day) w
   where p.let_in_at is not null and jc_private.digest_state(p.user_id) = 'on' and case p.how when 'weekly' then p.weekly_on < w.own_day
                    else coalesce((p.daily_at at time zone p_tz)::date < p_day, true) end;      -- a community whose time zone changed after today's run
$$;

-- why a run may not hand over or send now; null = it may
create function jc_private.digest_run_why(p_tz text, p_day date) returns text
language sql stable security definer set search_path = public, pg_temp
as $$
  select case when jc_private.digest_held() then 'held'
              when not exists (select 1 from jc_communities where digest_on and tz = p_tz) then 'off'
              when (now() at time zone p_tz)::date <> p_day or (now() at time zone p_tz)::time >= time '12:00' then 'late' end;
$$;

-- is this reader's email still right: their digest is on, their community's too, and Daily or Weekly as when the run began
create function jc_private.digest_run_still(p_user uuid, p_how text) returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select exists (select 1 from jc_digest_prefs p join jc_communities c on c.id = p.community_id and c.digest_on
                  where p.user_id = p_user and p.how = p_how and jc_private.digest_state(p_user) = 'on');
$$;

create function jc_private.digest_run_count(p_run bigint, p_what text, p_comm text, p_n int) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  update jc_digest_runs set sent = sent + case p_what when 'sent' then p_n else 0 end, failed = failed + case p_what when 'failed' then p_n else 0 end where id = p_run;
  insert into jc_digest_counts as c (community_id, day, what, n) values (p_comm, jc_private.metrics_day(p_comm, now()), p_what, p_n)
  on conflict (community_id, day, what) do update set n = c.n + excluded.n;
end;
$$;

-- ---------- 4. for the program that talks to Resend (service_role only) ----------
create function public.jc_digest_run_start() returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare o jc_digest_runs; r record; v_why text; v_run bigint; v_n int; v_room int;
begin
  perform pg_advisory_xact_lock(hashtext('jc_digest'), hashtext('run'));      -- two at once start one
  select * into o from jc_digest_runs where stage <> 'done';
  if found then
    if (now() at time zone o.tz)::date > o.day then insert into jc_digest_alarms (what) values ('run') on conflict do nothing; end if;
    return jsonb_build_object('run', null, 'why', 'not_finished', 'open', o.id, 'stage', o.stage);
  end if;
  if not exists (select 1 from jc_communities where digest_on) then return '{"run": null, "why": "off"}'; end if;
  if jc_private.digest_held() then return '{"run": null, "why": "held"}'; end if;
  for r in select z.tz, z.t::date as day, z.t::time as at,
                  exists (select 1 from jc_digest_runs x where x.tz = z.tz and x.day = z.t::date) as ran
             from (select distinct tz, now() at time zone tz as t from jc_communities where digest_on) z order by z.tz loop
    if r.at < time '09:00' then v_why := coalesce(v_why, 'early'); continue; end if;
    if r.at >= time '12:00' then v_why := coalesce(v_why, 'late'); continue; end if;
    if r.ran then v_why := 'already'; continue; end if;
    begin                                                                      -- nobody due: undone, the places given included
      perform jc_private.digest_let_in(r.day);
      insert into jc_digest_runs (day, tz) values (r.day, r.tz) returning id into v_run;
      v_room := jc_private.digest_limit(r.day);
      -- another time zone's run of the same date used part of the morning
      v_room := v_room - (select coalesce(sum(sent), 0) from jc_digest_runs where day = r.day);
      insert into jc_digest_run_readers (run_id, community_id, user_id, contact_id, how, lang, own_day, turn)
      select v_run, p.community_id, p.user_id, k.contact_id, p.how, p.lang, d.own_day, d.turn
        from jc_private.digest_due(r.tz, r.day) d join jc_digest_prefs p on p.user_id = d.user_id left join jc_digest_contacts k on k.user_id = p.user_id and jc_private.digest_contact_wanted(k.user_id, k.made_at)
       order by d.turn, p.let_in_at, p.confirmed_at, p.user_id limit case when v_room is not null then greatest(v_room, 0) end      -- null = no limit; greatest() alone would make it 0
         for key share of p;                                                   -- turned off this very moment: left out
      get diagnostics v_n = row_count;
      if v_n = 0 then raise exception using errcode = 'JCDG0', message = 'nobody'; end if;
      return jsonb_build_object('run', v_run, 'readers', v_n);
    exception when sqlstate 'JCDG0' then v_why := 'nobody';
    end;
  end loop;
  return jsonb_build_object('run', null, 'why', v_why);
end;
$$;

create function public.jc_digest_run_give(p_run bigint, p_limit int) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare o jc_digest_runs; r jc_digest_run_readers; p jc_digest_prefs; v_why text; v_read timestamptz; v_mail text; v_contact text; v jsonb; v_out jsonb := '[]';
begin
  select * into o from jc_digest_runs where id = p_run and stage = 'handing' for update;
  if not found then return '{"readers": [], "left": 0, "why": "stage"}'; end if;
  v_why := jc_private.digest_run_why(o.tz, o.day);
  if v_why is null then
    for r in select * from jc_digest_run_readers where run_id = p_run and state = 'waiting' order by turn, id
              limit least(greatest(coalesce(p_limit, 50), 1), 50) loop
      v_read := clock_timestamp() - interval '5 seconds';                      -- before the address is read, and a little early
      select d.* into p from jc_digest_prefs d where d.user_id = r.user_id for no key update;    -- before the list's row, as Off does
      -- never one on the list to delete: it can hold an address the reader has left
      select k.contact_id into v_contact from jc_digest_contacts k where k.user_id = r.user_id and jc_private.digest_contact_wanted(k.user_id, k.made_at);
      select u.email into v_mail from auth.users u where u.id = r.user_id;
      if not jc_private.digest_run_still(r.user_id, r.how) then
        update jc_digest_run_readers set state = 'over' where id = r.id;
        continue;
      end if;
      begin
        v := jc_private.digest_content(r.user_id, p.daily_at);
      exception when others then
        raise warning 'jc_digest_run_give: a digest was not built, error %', sqlstate;    -- the code only: a message could hold content
        update jc_digest_run_readers set state = 'over' where id = r.id;
        perform jc_private.digest_run_count(p_run, 'failed', r.community_id, 1);
        continue;
      end;
      if v is null then
        update jc_digest_run_readers set state = 'over' where id = r.id;
        update jc_digest_runs set nothing = nothing + 1 where id = p_run;
        update jc_digest_prefs set weekly_on = r.own_day where user_id = r.user_id and r.own_day is not null;
        continue;
      end if;
      update jc_digest_run_readers set state = 'given', holds = true, unanswered = true, contact_id = v_contact, read_at = v_read, built_at = now() - interval '5 minutes', lang = v ->> 'lang' where id = r.id;
      v_out := v_out || jsonb_build_object('id', r.id, 'address', v_mail, 'contact', v_contact, 'how', r.how, 'lang', v ->> 'lang',
                 'day', case r.how when 'weekly' then p.weekly_day end, 'code', p.link_code, 'sections', v -> 'sections');
    end loop;
  end if;
  return jsonb_build_object('readers', v_out, 'left', (select count(*) from jc_digest_run_readers where run_id = p_run and state = 'waiting'))
         || case when v_why is null then '{}' else jsonb_build_object('why', v_why) end;
end;
$$;

create function public.jc_digest_run_answers(p_run bigint, p_results jsonb) returns int
language plpgsql security definer set search_path = public, pg_temp
as $$
declare x record; y record; r jc_digest_run_readers; v_stage text; v_ok boolean; v_owner uuid; v_wanted boolean; v_mixed boolean; v_state text; v_new uuid[] := '{}';
begin
  if jsonb_typeof(p_results) is distinct from 'array' then raise exception 'BAD_RESULTS'; end if;
  if exists (select 1 from jsonb_array_elements(p_results) e
              where jsonb_typeof(e -> 'id') is distinct from 'string' or coalesce(e ->> 'result', '') not in ('ready', 'failed')) then
    raise exception 'BAD_RESULTS';
  end if;
  select stage into v_stage from jc_digest_runs where id = p_run and stage <> 'done' for update;
  if not found then return 0; end if;
  -- the settings rows first, as Off and a deleted account do: otherwise one of the two could be broken off
  perform 1 from jc_digest_prefs p
    where p.user_id in (select q.user_id from jc_digest_run_readers q join jsonb_array_elements(p_results) e on q.id::text = e ->> 'id' or q.contact_id = e ->> 'contact' where q.run_id = p_run
                        union select k.user_id from jc_digest_contacts k join jsonb_array_elements(p_results) e on k.contact_id = e ->> 'contact')
    order by p.user_id for no key update;
  for x in select e ->> 'id' as id, e ->> 'result' as result, case jsonb_typeof(e -> 'contact') when 'string' then e ->> 'contact' end as contact
             from jsonb_array_elements(p_results) e loop
    v_ok := coalesce(x.contact ~ '^[A-Za-z0-9_-]{1,100}$', false);
    select * into r from jc_digest_run_readers where run_id = p_run and id::text = x.id and read_at is not null for update;
    -- a late answer still tells which contact it is
    continue when not found or not (r.state = 'given' or r.unanswered or (v_ok and x.contact is distinct from r.contact_id));
    -- an id that is another reader's: the sender mixed them up, and either contact may hold the other's sections. Neither gets an email
    v_owner := null; v_wanted := false; v_mixed := false;
    if v_ok then
      select k.user_id, jc_private.digest_contact_wanted(k.user_id, k.made_at) into v_owner, v_wanted from jc_digest_contacts k
       where k.contact_id = x.contact and k.user_id is distinct from r.user_id;       -- also one to be deleted, whose owner Off has already cleared: it has someone's address
      v_mixed := found or exists (select 1 from jc_digest_run_readers q where q.run_id = p_run and q.id <> r.id and q.contact_id = x.contact);
      if not v_mixed then perform jc_private.digest_contact_save(r.user_id, x.contact, r.read_at);    -- nobody any more: a contact to delete
      elsif v_stage = 'handing' then
        for y in update jc_digest_run_readers q set state = 'over', holds = true where q.run_id = p_run and q.id <> r.id and q.state <> 'over' and (q.contact_id = x.contact or (v_wanted and q.user_id = v_owner))
                 returning q.id, q.community_id loop
          v_new := array_remove(v_new, y.id);
          perform jc_private.digest_run_count(p_run, 'failed', y.community_id, 1);
        end loop;
      end if;
    end if;
    v_state := case when r.state = 'given' and x.result = 'ready' and v_ok and not v_mixed and r.user_id is not null then 'ready'
                    when r.state = 'ready' and v_stage <> 'handing' then 'ready' else 'over' end;       -- after the last check nothing changes who is sent to
    -- the contact that was handed over may hold sections too: it stays on the list to empty, in a row of its own
    if v_ok and r.holds and r.contact_id <> x.contact and not exists (select 1 from jc_digest_run_readers q where q.run_id = p_run and q.id <> r.id and q.contact_id = r.contact_id and q.holds) then
      insert into jc_digest_run_readers (run_id, community_id, contact_id, how, lang, turn, state, holds) values (p_run, r.community_id, r.contact_id, r.how, r.lang, r.turn, 'over', true);
    end if;
    update jc_digest_run_readers set contact_id = case when v_ok then x.contact else contact_id end, state = v_state, holds = true, unanswered = false where id = r.id;
    if v_state = 'over' then v_new := array_remove(v_new, r.id); end if;       -- named twice in one call
    if v_state = 'ready' then if r.state = 'given' then v_new := v_new || r.id; end if;
    elsif r.state in ('given', 'ready') and r.user_id is not null then
      perform jc_private.digest_run_count(p_run, 'failed', r.community_id, 1);
    end if;
  end loop;
  return cardinality(v_new);
end;
$$;

create function public.jc_digest_run_check(p_run bigint) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare o jc_digest_runs; v_why text; v_n int; v_go boolean; x record;
begin
  select * into o from jc_digest_runs where id = p_run and stage = 'handing' for update;
  if not found then return '{"go": false, "readers": 0, "out": [], "unanswered": [], "why": "stage"}'; end if;
  v_why := jc_private.digest_run_why(o.tz, o.day);
  -- not theirs any more: no email, and no failure either
  update jc_digest_run_readers r set state = 'over'
   where r.run_id = p_run and r.state <> 'over'
     and (not jc_private.digest_run_still(r.user_id, r.how)
          or (r.state = 'ready' and not exists (select 1 from jc_digest_contacts k where k.contact_id = r.contact_id and k.user_id = r.user_id
                                                   and jc_private.digest_contact_wanted(k.user_id, k.made_at))));
  select count(*) into v_n from jc_digest_run_readers where run_id = p_run and state = 'ready';
  if v_why is null and v_n = 0 then v_why := 'nobody'; end if;
  v_go := v_why is null;
  -- never handed over, never answered, or a no for everyone
  for x in with f as (update jc_digest_run_readers set state = 'over' where run_id = p_run and (state in ('waiting', 'given') or (state = 'ready' and not v_go)) returning community_id)
           select community_id, count(*)::int as n from f group by community_id loop
    perform jc_private.digest_run_count(p_run, 'failed', x.community_id, x.n);
  end loop;
  update jc_digest_runs set stage = case when v_go then 'sending' else 'emptying' end where id = p_run;
  return jsonb_build_object('go', v_go, 'readers', case when v_go then v_n else 0 end,
           'out', (select coalesce(jsonb_agg(z.id order by z.id), '[]') from (
              select q.contact_id as id from jc_digest_run_readers q where q.run_id = p_run and q.holds and q.state = 'over' and q.contact_id is not null
              union select k.contact_id from jc_digest_run_readers q join jc_digest_contacts k on k.user_id = q.user_id where q.run_id = p_run and q.holds and q.state = 'over') z),
           'unanswered', (select coalesce(jsonb_agg(id order by id), '[]') from jc_digest_run_readers where run_id = p_run and holds and unanswered))
         || case when v_go then '{}' else jsonb_build_object('why', v_why) end;
end;
$$;

create function public.jc_digest_run_result(p_run bigint, p_how text, p_lang text, p_result text) returns int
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

create function public.jc_digest_run_emptied(p_run bigint, p_results jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_left jsonb;
begin
  if p_results is not null and jsonb_typeof(p_results) is distinct from 'array' then raise exception 'BAD_RESULTS'; end if;
  if exists (select 1 from jsonb_array_elements(coalesce(p_results, '[]')) e
              where jsonb_typeof(e -> 'id') is distinct from 'string' or coalesce(e ->> 'result', '') not in ('emptied', 'gone', 'failed')) then
    raise exception 'BAD_RESULTS';
  end if;
  perform 1 from jc_digest_runs where id = p_run and stage = 'emptying' for update;
  if not found then return jsonb_build_object('finished', exists (select 1 from jc_digest_runs where id = p_run and stage = 'done'), 'left', '[]'::jsonb); end if;
  update jc_digest_run_readers r
     set holds = not z.done and (r.unanswered or r.contact_id is null or exists (select 1 from jc_digest_contacts k where k.contact_id = r.contact_id)),    -- deleted at Resend meanwhile: nothing left to empty
         tried_at = case when z.told then now() else r.tried_at end
    from (select q.id, count(e) > 0 as told, coalesce(bool_and(e ->> 'result' <> 'failed'), false) as done
            from jc_digest_run_readers q left join jsonb_array_elements(coalesce(p_results, '[]')) e on q.id::text = e ->> 'id' where q.run_id = p_run and q.holds group by q.id) z
   where r.id = z.id;
  select jsonb_agg(jsonb_build_object('id', l.id, 'contact', l.contact_id, 'answered', not l.unanswered)) into v_left
    from (select id, contact_id, unanswered from jc_digest_run_readers where run_id = p_run and holds order by tried_at nulls first, id limit 100) l;
  if v_left is null then
    delete from jc_digest_run_readers where run_id = p_run;
    update jc_digest_runs set stage = 'done', finished_at = now() where id = p_run;
    update jc_digest_alarms set lifted_at = now() where what = 'run' and lifted_at is null;
  end if;
  return jsonb_build_object('finished', v_left is null, 'left', coalesce(v_left, '[]'));
end;
$$;

-- ---------- 5. DIG-a1's settings answer, DIG-a3's messages and the clean-up ----------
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

CREATE OR REPLACE FUNCTION jc_private.records_retention()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
 SET "TimeZone" TO 'UTC'
AS $function$
declare n int := 0; m int; v_err text;
begin
  -- a. sign-up answers, notes and event-only pins, 30 days after the event closed; the entry row stays
  begin
    update jc_event_entries en
       set payload = '{}', note = null, org_note = null, event_lat = null, event_lng = null
      from jc_events ev
     where ev.id = en.event_id and ev.status = 'archived' and ev.archived_at <= now() - interval '30 days'
       and (en.payload <> '{}' or en.note is not null or en.org_note is not null or en.event_lat is not null);
    get diagnostics m = row_count; n := n + m;
  exception when others then v_err := concat_ws('; ', v_err, 'answers: ' || sqlerrm);
  end;
  -- b. "out of treats" reports left on a closed event
  begin
    delete from jc_entry_reports r using jc_event_entries en, jc_events ev
     where en.id = r.entry_id and ev.id = en.event_id and ev.status = 'archived';
    get diagnostics m = row_count; n := n + m;
  exception when others then v_err := concat_ws('; ', v_err, 'reports: ' || sqlerrm);
  end;
  -- c. organizer log 24 months; resolved notices 12 months; status changes 12 months
  begin
    delete from jc_admin_log where at < now() - interval '24 months';
    get diagnostics m = row_count; n := n + m;
  exception when others then v_err := concat_ws('; ', v_err, 'admin_log: ' || sqlerrm);
  end;
  begin
    delete from jc_admin_notices where resolved_at < now() - interval '12 months';
    get diagnostics m = row_count; n := n + m;
  exception when others then v_err := concat_ws('; ', v_err, 'notices: ' || sqlerrm);
  end;
  begin
    delete from jc_state_log where at < now() - interval '12 months';
    get diagnostics m = row_count; n := n + m;
  exception when others then v_err := concat_ws('; ', v_err, 'state_log: ' || sqlerrm);
  end;
  -- d. INB: For You "seen" marks whose item has ended
  begin
    delete from jc_inbox_seen s
     where (s.event_id is not null and exists (
              select 1 from jc_events ev where ev.id = s.event_id
                 and (ev.status <> 'live' or coalesce(jc_private.event_ends(ev.starts_at, ev.ends_at) < now(), false))))
        or (s.kind in ('pet_missing', 'pet_found') and exists (
              select 1 from jc_pets p where p.id = s.pet_id
                 and (p.status <> 'active'
                      or (not p.missing and (p.found_at is null or p.found_at < now() - interval '7 days')))))
        or (s.kind = 'pet_seen' and s.stamp < now() - interval '24 hours')
        or not exists (select 1 from jc_accounts a where a.user_id = s.user_id and a.community_id = s.community_id);
    get diagnostics m = row_count; n := n + m;
  exception when others then v_err := concat_ws('; ', v_err, 'inbox: ' || sqlerrm);
  end;
  -- e. CMP: place reports older than 180 days (those an admin acted on are already gone)
  begin                                                                                    -- CMP
    delete from jc_place_reports where created_at < now() - interval '180 days';           -- CMP
    get diagnostics m = row_count; n := n + m;                                             -- CMP
  exception when others then v_err := concat_ws('; ', v_err, 'place_reports: ' || sqlerrm);   -- CMP
  end;                                                                                     -- CMP
  -- f. PN: parcel alerts after 7 days; one that is closed goes after a day (it only still counts towards the daily limit)
  begin                                                                                    -- PN
    delete from jc_parcel_alerts where created_at <= now() - interval '7 days'             -- PN
        or (closed_at is not null and created_at <= now() - interval '24 hours');          -- PN
    get diagnostics m = row_count; n := n + m;                                             -- PN
  exception when others then v_err := concat_ws('; ', v_err, 'parcels: ' || sqlerrm);      -- PN
  end;                                                                                     -- PN
  -- g. DIG-a1: a digest choice never confirmed after 7 days, a code after 24 hours, counts after 90 days
  begin                                                                                    -- DIG-a1
    delete from jc_digest_prefs where confirmed_at is null and turned_on_at <= now() - interval '7 days';
    get diagnostics m = row_count; n := n + m;
    update jc_digest_prefs set code_hash = null, code_fp = null, code_at = null, code_tries = 0
     where code_at <= now() - interval '24 hours';
    get diagnostics m = row_count; n := n + m;
    delete from jc_digest_asks where asked_at[cardinality(asked_at)] <= now() - interval '24 hours';
    get diagnostics m = row_count; n := n + m;
    delete from jc_digest_counts where day < current_date - 90;
    get diagnostics m = row_count; n := n + m;
  exception when others then v_err := concat_ws('; ', v_err, 'digest: ' || sqlerrm);
  end;                                                                                     -- DIG-a1
  -- h. DIG-a3: contacts still at Resend after 3 days; ids of spam reports and bounces after 32 days; alarms over and told after 12 months
  begin                                                                                    -- DIG-a3
    perform jc_private.digest_contacts_stamp();
    -- 30 seconds less: this runs once a day, and a run a moment early must not wait for the next
    if exists (select 1 from jc_digest_contacts where waiting_since <= now() - interval '3 days' + interval '30 seconds') then
      insert into jc_digest_alarms (what) values ('stuck') on conflict do nothing;         -- one, however many contacts and days
    else
      update jc_digest_alarms set lifted_at = now() where what = 'stuck' and lifted_at is null;
    end if;
    delete from jc_digest_mail_events where at <= now() - interval '32 days';
    get diagnostics m = row_count; n := n + m;
    delete from jc_digest_alarms where told_at is not null and (lifted_at is not null or not (holds or what in ('stuck', 'run')))
       and greatest(told_at, lifted_at) <= now() - interval '12 months';
    get diagnostics m = row_count; n := n + m;
  exception when others then v_err := concat_ws('; ', v_err, 'digest_stops: ' || sqlerrm);
  end;                                                                                     -- DIG-a3
  -- i. DIG-a4: the numbers of a finished morning after 12 months
  begin                                                                                    -- DIG-a4
    delete from jc_digest_runs where stage = 'done' and started_at <= now() - interval '12 months';
    get diagnostics m = row_count; n := n + m;
  exception when others then v_err := concat_ws('; ', v_err, 'digest_runs: ' || sqlerrm);
  end;                                                                                     -- DIG-a4
  insert into jc_maintenance_log (job, affected, error) values ('records_purge', n, left(v_err, 500));
  return n;
end;
$function$;

revoke execute on function jc_private.digest_day_give(), jc_private.digest_limit(date), jc_private.digest_let_in(date), jc_private.digest_due(text, date),
  jc_private.digest_run_why(text, date), jc_private.digest_run_still(uuid, text), jc_private.digest_run_count(bigint, text, text, int),
  public.jc_digest_run_start(), public.jc_digest_run_give(bigint, int), public.jc_digest_run_answers(bigint, jsonb), public.jc_digest_run_check(bigint),
  public.jc_digest_run_result(bigint, text, text, text), public.jc_digest_run_emptied(bigint, jsonb)
from public, anon, authenticated, service_role;
grant execute on function public.jc_digest_run_start(), public.jc_digest_run_give(bigint, int), public.jc_digest_run_answers(bigint, jsonb),
  public.jc_digest_run_check(bigint), public.jc_digest_run_result(bigint, text, text, text), public.jc_digest_run_emptied(bigint, jsonb) to service_role;
