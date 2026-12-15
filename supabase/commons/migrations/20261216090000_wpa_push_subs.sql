-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- WP-a — web push device subscriptions and preferences (database). Contract docs/plans/WP-a-contract.md; plan
-- docs/plans/WP-plan.md "## WP-a — database". No sender yet (WP-c): this stores devices and choices only.
--
-- 1. jc_push_subs: one row per browser/device (endpoint unique), owned by an account in a community; cascades from
--    auth.users, so jc_account_delete and jc_purge_orphan_users clear it. RLS on, no policies, no table grants.
-- 2. jc_push_prefs: one row per account, kinds text[] (default '{}' = everything OFF until chosen); cascades too.
-- 3. jc_rate_bucket_check + 'push_subscribe'.
-- 4. jc_private.push_vapid_public(): the Vault secret jc_push_vapid_public (null until stored). In jc_private because
--    00_grants G17 pins that no public function references Vault; callable by no API role.
-- 5. jc_push_subscribe(p_endpoint, p_p256dh, p_auth, p_lang): member only (jc_me). Validated before any write:
--    https:// on fcm.googleapis.com | updates.push.services.mozilla.com | web.push.apple.com | *.notify.windows.com
--    (host parsed strictly: letters, digits, dots, hyphens only, so no userinfo '@', no ':port', and a path must
--    follow), ≤ 1024 characters; p256dh 87 and auth 22 base64url characters; lang en | ar → else BAD_SUBSCRIPTION.
--    Then jc_rate_take(user, 'push_subscribe', 20, 1 hour). Upsert on endpoint: refreshes keys, lang, last seen and
--    clears the failure state; an endpoint held by another account moves to the caller. Keeps the caller's 5 most
--    recently seen devices (this one always kept), deletes the rest. Returns jc_push_status(p_endpoint).
-- 6. jc_push_unsubscribe(p_endpoint): deletes the caller's own row for that endpoint (anyone else's: no-op).
--    Returns jc_push_status(p_endpoint).
-- 7. jc_push_status(p_endpoint): { public_key, this_device, devices, kinds }; never an endpoint, a subscription key
--    or the private key.
-- 8. jc_push_prefs_set(p_kinds): replaces the caller's kinds; null / null element / unknown kind → BAD_KIND;
--    event_todo needs the Events admin scope (jc_assert_admin('events'): an events role or a community admin) →
--    NOT_ADMIN; deduplicated, stored in list order. Returns { devices, kinds }.
-- Grants: +4 authenticated functions (171 → 175); anon unchanged (4); jc_private.push_vapid_public callable by none.
-- Rollback: drop function public.jc_push_prefs_set(text[]), public.jc_push_status(text),
--   public.jc_push_unsubscribe(text), public.jc_push_subscribe(text, text, text, text),
--   jc_private.push_vapid_public(); drop table public.jc_push_prefs, public.jc_push_subs;
--   delete from public.jc_rate where bucket = 'push_subscribe'; then restore jc_rate_bucket_check without
--   'push_subscribe' (the 10-bucket list in 20261210120000_ag1a_admin_roles_by_email.sql).
--   delete from supabase_migrations.schema_migrations where version = '20261216090000'.
--   The Vault secrets (if stored by WP-b/WP-c ops) are left alone.

-- ---------- 1–2. tables ----------
create table public.jc_push_subs (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  community_id text not null references public.jc_communities(id) on delete cascade,  -- disposable (DB review M1)
  endpoint     text not null unique check (char_length(endpoint) <= 1024 and endpoint like 'https://%'),
  p256dh       text not null check (p256dh ~ '^[A-Za-z0-9_-]{87}$'),
  auth         text not null check (auth ~ '^[A-Za-z0-9_-]{22}$'),
  lang         text not null check (lang in ('en', 'ar')),
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  fail_count   int not null default 0,
  last_error   text check (char_length(last_error) <= 500)  -- WP-c writes a status code / fixed text only
);
create index jc_push_subs_user_idx on public.jc_push_subs (user_id);
create index jc_push_subs_community_idx on public.jc_push_subs (community_id);
alter table public.jc_push_subs enable row level security;
revoke all on table public.jc_push_subs from anon, authenticated;

create table public.jc_push_prefs (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  kinds      text[] not null default '{}'
             check (kinds <@ array['event_open', 'event_changed', 'event_starting', 'event_todo']::text[]),
  updated_at timestamptz not null default now()
);
alter table public.jc_push_prefs enable row level security;
revoke all on table public.jc_push_prefs from anon, authenticated;

-- ---------- 3. rate bucket ----------
alter table public.jc_rate drop constraint jc_rate_bucket_check;
alter table public.jc_rate add constraint jc_rate_bucket_check
  check (bucket = any (array['join', 'admin_unlock', 'feedback', 'pet_archive', 'sighting_hide', 'pet_care_add',
                             'cat_log', 'pet_missing', 'admin_find', 'admin_give', 'push_subscribe']));

-- ---------- 4. the public VAPID key (Vault) ----------
create function jc_private.push_vapid_public() returns text
language sql stable security definer set search_path = ''
as $$ select decrypted_secret from vault.decrypted_secrets where name = 'jc_push_vapid_public' limit 1 $$;
revoke execute on function jc_private.push_vapid_public() from public, anon, authenticated;

-- ---------- 7. status (defined first: subscribe / unsubscribe return it) ----------
create function public.jc_push_status(p_endpoint text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  return jsonb_build_object(
    'public_key',  jc_private.push_vapid_public(),
    'this_device', exists (select 1 from jc_push_subs s where s.endpoint = p_endpoint and s.user_id = v_user),
    'devices',     (select count(*) from jc_push_subs s where s.user_id = v_user),
    'kinds',       coalesce((select to_jsonb(p.kinds) from jc_push_prefs p where p.user_id = v_user), '[]'::jsonb));
end;
$$;

-- ---------- 5. subscribe ----------
create function public.jc_push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_lang text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; v_host text;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  -- validation first: a refused call writes nothing (not even the rate counter)
  v_host := lower(substring(p_endpoint from '^https://([A-Za-z0-9.-]+)/[!-~]*$'));
  if p_endpoint is null or char_length(p_endpoint) > 1024 or v_host is null
     or not (v_host in ('fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com')
             or v_host ~ '^([a-z0-9-]+\.)+notify\.windows\.com$')
     or p_p256dh is null or p_p256dh !~ '^[A-Za-z0-9_-]{87}$'
     or p_auth is null or p_auth !~ '^[A-Za-z0-9_-]{22}$'
     or p_lang is null or p_lang not in ('en', 'ar') then
    raise exception 'BAD_SUBSCRIPTION';
  end if;
  perform jc_rate_take(v_user, 'push_subscribe', 20, interval '1 hour');

  insert into jc_push_subs as s (user_id, community_id, endpoint, p256dh, auth, lang)
  values (v_user, v_comm, p_endpoint, p_p256dh, p_auth, p_lang)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, community_id = excluded.community_id,   -- a device that changed hands
        p256dh = excluded.p256dh, auth = excluded.auth, lang = excluded.lang,
        last_seen_at = now(), fail_count = 0, last_error = null;

  -- at most 5 devices per account: this one always stays, then the most recently seen
  delete from jc_push_subs d
   where d.user_id = v_user
     and d.id not in (select k.id from jc_push_subs k where k.user_id = v_user
                       order by (k.endpoint = p_endpoint) desc, k.last_seen_at desc, k.created_at desc, k.id desc
                       limit 5);

  return jc_push_status(p_endpoint);
end;
$$;

-- ---------- 6. unsubscribe ----------
create function public.jc_push_unsubscribe(p_endpoint text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  delete from jc_push_subs where endpoint = p_endpoint and user_id = v_user;
  return jc_push_status(p_endpoint);
end;
$$;

-- ---------- 8. kinds ----------
create function public.jc_push_prefs_set(p_kinds text[]) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; v_kinds text[];
        c_all constant text[] := array['event_open', 'event_changed', 'event_starting', 'event_todo'];
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  if p_kinds is null or array_position(p_kinds, null) is not null or not (p_kinds <@ c_all) then
    raise exception 'BAD_KIND';
  end if;
  if 'event_todo' = any (p_kinds) then perform jc_assert_admin('events'); end if;   -- NOT_ADMIN for others
  select coalesce(array_agg(k order by i), '{}') into v_kinds
    from unnest(c_all) with ordinality as a(k, i) where a.k = any (p_kinds);
  insert into jc_push_prefs (user_id, kinds) values (v_user, v_kinds)
  on conflict (user_id) do update set kinds = excluded.kinds, updated_at = now();
  return jsonb_build_object('devices', (select count(*) from jc_push_subs s where s.user_id = v_user),
                            'kinds', to_jsonb(v_kinds));
end;
$$;

revoke execute on function public.jc_push_subscribe(text, text, text, text), public.jc_push_unsubscribe(text),
  public.jc_push_status(text), public.jc_push_prefs_set(text[]) from public, anon;
grant execute on function public.jc_push_subscribe(text, text, text, text), public.jc_push_unsubscribe(text),
  public.jc_push_status(text), public.jc_push_prefs_set(text[]) to authenticated;
