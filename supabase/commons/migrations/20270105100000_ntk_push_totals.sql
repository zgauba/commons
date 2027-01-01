-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- NTK-a — how many notifications were sent and opened: totals per community, day and kind. Contract docs/plans/NTK-contract.md.
-- Live but idle until the app (NTK-b) and the sender (NTK-c) follow: nothing makes marks yet. "Sent" is counted from the first night on.
--
-- 1. jc_push_counts: sent and opened per community, UTC day and kind ('updates' = several at once). No person, device or time. 90 days.
--    jc_push_open_spent: the random part of a mark that was counted, and the day in the mark. Only stops double counting. 8 days.
-- 2. The key that signs marks: made here, inside the database, straight into Vault as jc_push_open_key. Never in the repo, never shown.
--    Deleting it switches tracking off at the next send. Backups don't hold it (docs/rehearsals.md).
--    jc_private.push_open_key() reads it: public functions never reference Vault directly (00_grants G17).
-- 3. Changed: jc_push_vapid() also returns open_key (null when missing). Same arguments and permissions; today's sender ignores the field.
-- 4. jc_push_opened(mark) (members): counts one opening on the day the notification was SENT, in the caller's community. The answer is always
--    empty, whatever the mark was. Mark: <YYYYMMDD, UTC>-<kind>-<32 hex>-<64 hex>; the last part = HMAC-SHA-256 of all before the last '-'.
-- 5. jc_push_numbers() (platform owner only, NOT_OWNER): the last 7 and 28 finished days.
-- 6. Changed: jc_push_retention() counts finished days into "sent" before its clean-up, in an error block of its own, and cleans up the two
--    new tables. A failed count is logged under push_purge, which turns jc_health red.
-- Grants: authenticated +2 (219 → 221), anon and service_role unchanged. Rollback: tests/sql/rollback/20270105100000_ntk_push_totals.down.sql

set local lock_timeout = '5s';

-- ---------- 1. tables ----------
create table public.jc_push_counts (
  community_id text not null references public.jc_communities(id) on delete cascade,
  day          date not null,                        -- UTC; the day it was sent, for opened too
  kind         text not null,
  sent         int not null default 0 check (sent >= 0),
  opened       int not null default 0 check (opened >= 0),
  primary key (community_id, day, kind)
);
alter table public.jc_push_counts enable row level security;
revoke all on table public.jc_push_counts from public, anon, authenticated, service_role;

create table public.jc_push_open_spent (
  mark text primary key check (mark ~ '^[0-9a-f]{32}$'),
  day  date not null
);
alter table public.jc_push_open_spent enable row level security;
revoke all on table public.jc_push_open_spent from public, anon, authenticated, service_role;

-- ---------- 2. the key ----------
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'jc_push_open_key') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'jc_push_open_key', 'NTK: signs the mark in a notification''s link');
  end if;
end;
$$;

-- null = no key, an empty one, or one that can't be read: sending goes on without marks
create function jc_private.push_open_key() returns text
language plpgsql stable security definer set search_path = ''
as $$
begin
  return (select nullif(decrypted_secret, '') from vault.decrypted_secrets where name = 'jc_push_open_key' limit 1);
exception when others then return null;
end;
$$;

-- ---------- 3. what the sender reads ----------
create or replace function public.jc_push_vapid() returns jsonb
language sql stable security definer set search_path = public, pg_temp
as $$ select jsonb_build_object('public_key', jc_private.push_vapid_public(),
                                'private_key', jc_private.push_vapid_private(),
                                'open_key', jc_private.push_open_key()) $$;   -- NTK

-- ---------- 4. opened ----------
create function public.jc_push_opened(p_mark text) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; v_key text; m text[]; v_day date;
begin
  select o_community into v_comm from jc_me();
  if p_mark is null or char_length(p_mark) > 200 then return; end if;
  m := regexp_match(p_mark, '^(([0-9]{8})-([a-z_]{3,30})-([0-9a-f]{32}))-([0-9a-f]{64})$');
  if m is null then return; end if;
  v_key := jc_private.push_open_key();
  if v_key is null then return; end if;
  if m[5] <> encode(extensions.hmac(convert_to(m[1], 'UTF8'), convert_to(v_key, 'UTF8'), 'sha256'), 'hex') then return; end if;
  -- today or one of the 7 days before it
  select d into v_day from (select (now() at time zone 'UTC')::date - i as d from generate_series(0, 7) i) x where to_char(d, 'YYYYMMDD') = m[2];
  if v_day is null then return; end if;
  insert into jc_push_open_spent (mark, day) values (m[4], v_day) on conflict (mark) do nothing;
  if not found then return; end if;                                            -- this insert decides which of two taps counts
  insert into jc_push_counts (community_id, day, kind, opened) values (v_comm, v_day, m[3], 1)
  on conflict (community_id, day, kind) do update set opened = jc_push_counts.opened + 1;
end;
$$;

-- ---------- 5. the owner's numbers ----------
create function public.jc_push_numbers() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_today date := (now() at time zone 'UTC')::date;
begin
  if not jc_is_owner() then raise exception 'NOT_OWNER'; end if;
  return jsonb_build_object(
    'to', v_today - 1,
    'communities', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'kinds', coalesce(k.kinds, '[]')) order by c.id), '[]')
      from jc_communities c left join (
        select x.community_id, jsonb_agg(to_jsonb(x) - 'community_id' order by x.kind) as kinds from (
          select n.community_id, n.kind,
                 coalesce(sum(n.sent) filter (where n.day >= v_today - 7), 0) as sent_7, coalesce(sum(n.opened) filter (where n.day >= v_today - 7), 0) as opened_7,
                 sum(n.sent) as sent_28, sum(n.opened) as opened_28
            from jc_push_counts n where n.day between v_today - 28 and v_today - 1 and n.sent > 0   -- not yet counted (before 03:30 UTC) = not shown
           group by n.community_id, n.kind) x
         group by x.community_id) k on k.community_id = c.id));
end;
$$;

-- ---------- 6. the nightly run ----------
create or replace function public.jc_push_retention() returns int
language plpgsql security definer set search_path = public, pg_temp
as $$
declare n int := 0; k int; v_today date := (now() at time zone 'UTC')::date; v_err text;
begin
  -- NTK: finished days into "sent", before the rows go. One notification = what one person got in one run of the sender (jc_push_done gives
  -- those rows the same sent_at); the owner's alarm goes out on its own. A day is counted once, for all communities together: counting it
  -- again after an account or half a bundle is gone would give other numbers.
  begin
    insert into jc_push_counts (community_id, day, kind, sent)
    select p.community_id, p.day, p.kind, count(*) from (
      select min(q.community_id) as community_id, (q.sent_at at time zone 'UTC')::date as day,
             case when count(*) = 1 then min(q.kind) else 'updates' end as kind
        from jc_push_queue q
       where q.error is null and q.sent_at < v_today::timestamp at time zone 'UTC'
       group by q.user_id, q.sent_at, q.kind = 'digest_alarm') p
     where not exists (select 1 from jc_push_counts c where c.day = p.day and c.sent > 0)
     group by p.community_id, p.day, p.kind
    on conflict (community_id, day, kind) do update set sent = excluded.sent;
  exception when others then v_err := left('count: ' || sqlerrm, 500);         -- the clean-up goes on
  end;
  delete from jc_push_queue where created_at < now() - interval '7 days';
  get diagnostics k = row_count; n := n + k;
  delete from jc_push_subs where last_seen_at < now() - interval '90 days';
  get diagnostics k = row_count; n := n + k;
  delete from jc_push_gone where at < now() - interval '7 days';
  delete from jc_maintenance_log where job = 'push_send' and at < now() - interval '30 days';
  delete from jc_push_counts where day < v_today - 90;                         -- NTK
  delete from jc_push_open_spent where day < v_today - 8;                      -- NTK: a mark counts for 7 days
  insert into jc_maintenance_log (job, affected, error) values ('push_purge', n, v_err);
  return n;
exception when others then
  insert into jc_maintenance_log (job, affected, error) values ('push_purge', 0, left(sqlerrm, 500));
  return 0;
end;
$$;

-- ---------- who may call what ----------
revoke execute on function jc_private.push_open_key(), public.jc_push_opened(text), public.jc_push_numbers()
from public, anon, authenticated, service_role;
grant execute on function public.jc_push_opened(text), public.jc_push_numbers() to authenticated;
