-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- SN-2a Name required at sign-up, database half (ROADMAP "SN-2"; contract docs/plans/SN-2a-contract.md, approved by
-- Zee 2026-12-09). The app half (SN-2b) asks for the name; this stores who still owes one and cleans what is saved.
--
-- 1. jc_accounts.name_needed: true = this member must give a name before using Commons. Default false, so every
--    account that exists today is never asked (Zee 2026-12-09: new sign-ups only).
-- 2. jc_join (signature unchanged): a new member starts with name_needed = true.
-- 3. jc_display_name_set (signature unchanged): reads at most 200 characters, NFKC-normalises, strips every invisible
--    character (soft hyphen, joiners, fillers, variation selectors, tags, C1 controls) and turns every Unicode space
--    into a plain one, then cleans like other text (jc_clean_line) and collapses runs of spaces. Nothing left, no
--    letter or digit, or > 40 → BAD_NAME; a reserved name → RESERVED_NAME. A valid name clears name_needed. An empty
--    name is now refused for everyone. (DB + security reviews 2026-12-09: blank-looking names and look-alike bypasses.)
-- 4. jc_name_fold(text) + jc_name_reserved(text): internal (no grants). Fold = lower-case, letters/digits only, Arabic
--    harakat + tatweel dropped, alef / ta marbuta / alef maqsura variants unified. Reserved = the whole folded name is
--    an app label, a built-in section name (as Section Names) or a staff-like word (EN + AR), or any single word of
--    it is a staff-like word ("Admin 1", "Commons Admin"). Latin/Cyrillic homoglyphs are not caught (accepted).
-- 5. jc_me_get: account.name_needed (new key; every other key unchanged).
-- 6. jc_admin_homes_list: per member `named` + `email_masked`; per pending request `email_masked` (new keys only).
-- 7. jc_admin_member_name_clear(p_user): community admins only. Clears the name, sets name_needed (asked again on the
--    next visit), admin log 'member_name_clear' with the user id only (never the old name). Returns the Households list.
-- +1 authenticated function; anon unchanged (3).
--
-- Down: tests/sql/rollback/20261209120000_sn2a_name_required.down.sql (old bodies back, drops the two functions and
--   the column). Roll the app (SN-2b) back first: it reads name_needed and calls the clear function.

set local lock_timeout = '5s';   -- jc_accounts is read by nearly every RPC: fail fast rather than queue (db review)

-- ---------- 1. column ----------
alter table public.jc_accounts add column name_needed boolean not null default false;

-- ---------- 4. reserved names (internal) ----------
create function public.jc_name_fold(p text) returns text
language sql immutable set search_path = public, pg_temp
as $$
  select translate(regexp_replace(regexp_replace(lower(normalize(p, NFKC)), '[ـً-ٰٟ]', '', 'g'),
                                  '[^[:alnum:]]', '', 'g'),
                   'أإآٱةى', 'ااااهي')
$$;

create function public.jc_name_reserved(p text) returns boolean
language sql immutable set search_path = public, pg_temp
as $$
  with staff as (select jc_name_fold(x) f from unnest(array[
         'Admin', 'Admins', 'Administrator', 'Organizer', 'Organiser', 'Moderator', 'Mod', 'Official', 'Staff',
         'Support', 'Commons', 'Owner', 'Team', 'JICM', 'Management', 'Security', 'Helpdesk',
         'مدير', 'المدير', 'مشرف', 'المشرف', 'منظم', 'المنظم', 'الإدارة', 'إدارة', 'رسمي', 'الدعم', 'الأمن', 'كومنز']) x),
       whole as (select jc_name_fold(x) f from unnest(array[
         -- fixed app labels (as jc_admin_module_label_set's c_fixed)
         'Commons', 'Home', 'My Home', 'Admin', 'Organizer', 'Organizer Tools', 'Sign In', 'Account', 'Settings', 'Help',
         'Back', 'كومنز', 'الرئيسية', 'منزلي', 'الإدارة', 'التنظيم', 'أدوات المنظمين', 'تسجيل الدخول', 'حسابي',
         'الإعدادات', 'مساعدة', 'رجوع',
         -- built-in section names (as c_builtin)
         'Events', 'الفعاليات', 'Bookings', 'Courts', 'الحجوزات', 'الملاعب', 'Pets', 'الحيوانات الأليفة', 'Cats', 'القطط',
         'The Community', 'Community', 'المجتمع', 'Jubail Commons', 'Management Office']) x)
  select jc_name_fold(p) in (select f from whole union select f from staff)
      or exists (select 1 from regexp_split_to_table(lower(normalize(p, NFKC)), '[^[:alnum:]ـً-ٰٟ]+') w
                  where w <> '' and jc_name_fold(w) in (select f from staff))
$$;
revoke all on function public.jc_name_fold(text), public.jc_name_reserved(text) from public, anon, authenticated, service_role;

-- ---------- 2. jc_join: live body (t3_rate_limits) + name_needed on insert ----------
create or replace function public.jc_join(p_community text, p_code text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_uid uuid := auth.uid(); v_existing text;
begin
  if v_uid is null then raise exception 'NOT_SIGNED_IN'; end if;
  select community_id into v_existing from jc_accounts where user_id = v_uid;
  if v_existing is not null then
    if v_existing = p_community then return jc_me_get(); end if;
    raise exception 'ALREADY_MEMBER_ELSEWHERE';
  end if;
  perform jc_rate_take(v_uid, 'join', 10, interval '1 hour');
  if not jc_code_ok(p_community, 'join', p_code) then return jc_fail_return('BAD_CODE'); end if;
  perform jc_rate_clear(v_uid, 'join');
  begin
    insert into jc_accounts (user_id, community_id, name_needed) values (v_uid, p_community, true);   -- SN-2a
  exception when unique_violation then null;  -- double-submit: the other call won
  end;
  return jc_me_get();
end;
$$;

-- ---------- 3. jc_display_name_set ----------
create or replace function public.jc_display_name_set(p_name text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid;
        v_name text;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  -- SN-2a (security M1 + reviews 2026-12-09): bounded read, NFKC, invisibles out, every space → ' ', clean, collapse
  v_name := regexp_replace(normalize(left(p_name, 200), NFKC),
              '[\u0080-\u009F­͏؜ᅟᅠ឴឵᠋-᠏​-‏‪-‮⁠-⁯⠀ㅤ︀-️﻿ﾠ\U000E0000-\U000E007F]',
              '', 'g');
  v_name := regexp_replace(v_name, '[   -     　]', ' ', 'g');
  v_name := regexp_replace(jc_clean_line(v_name), ' {2,}', ' ', 'g');
  if v_name is null or char_length(v_name) > 40 or v_name !~ '[[:alnum:]]' then raise exception 'BAD_NAME'; end if;
  if jc_name_reserved(v_name) then raise exception 'RESERVED_NAME'; end if;
  update jc_accounts set display_name = v_name, name_needed = false where user_id = v_user;
  return jc_me_get();
end;
$$;

-- ---------- 5. jc_me_get: live body (r4a2 / t5_3) + account.name_needed ----------
create or replace function public.jc_me_get() returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  return jsonb_build_object(
    'community', v_comm,
    'account', (select jsonb_build_object('email', u.email, 'display_name', a.display_name,
                                          'prefs', a.prefs, 'joined_at', a.joined_at,
                                          'name_needed', a.name_needed)                    -- SN-2a
                  from jc_accounts a join auth.users u on u.id = a.user_id
                 where a.user_id = v_user),
    'home', (select jsonb_build_object(
                      'id', h.id, 'village', h.village_key, 'type', h.home_type,
                      'building', h.building, 'number', h.number_raw,
                      'lat', h.lat, 'lng', h.lng, 'pin_set_at', h.pin_set_at,
                      'members', (select jsonb_agg(jsonb_build_object(
                                           'you', m.user_id = v_user,
                                           'name', coalesce(a2.display_name, jc_mask_email(u2.email)),
                                           'joined_at', m.joined_at) order by m.joined_at)
                                    from jc_home_members m
                                    join jc_accounts a2 on a2.user_id = m.user_id
                                    join auth.users u2 on u2.id = m.user_id
                                   where m.home_id = h.id))
               from jc_homes h where h.id = v_home),
    -- R4a-2: code unlocks + per-person module grants (distinct, sorted — same shape as before)
    'admin_scopes', coalesce((
      select jsonb_agg(s order by s) from (
        select g.scope as s
          from jc_admin_grants g
          join jc_codes c on c.community_id = g.community_id and c.scope = g.scope
                         and c.version = g.code_version
         where g.user_id = v_user and g.last_used_at > now() - interval '60 days'
        union
        select ma.scope from jc_module_admins ma
         where ma.user_id = v_user and ma.community_id = v_comm) x), '[]'::jsonb),
    -- T5.2b: events this person runs (incl. the 5-day read window after close)
    'admin_events', coalesce((
      select jsonb_agg(ea.event_id order by ev.created_at desc)
        from jc_event_admins ea join jc_events ev on ev.id = ea.event_id
       where ea.user_id = v_user and ev.community_id = v_comm
         and (ev.status <> 'archived' or ev.archived_at > now() - interval '5 days')), '[]'::jsonb),
    'is_owner', jc_is_owner());                                                  -- T5.3: the feedback inbox
end;
$$;

-- ---------- 6. jc_admin_homes_list: live body (hh_remove_home_hiding) + named, email_masked ----------
create or replace function public.jc_admin_homes_list() returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text;
begin
  v_comm := jc_assert_admin('community');
  return jsonb_build_object(
    'homes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', h.id, 'village', h.village_key, 'type', h.home_type, 'building', h.building,
               'number', h.number_raw, 'lat', h.lat, 'lng', h.lng, 'pin_set_at', h.pin_set_at,
               'flags', h.flags, 'created_at', h.created_at,
               'members', coalesce((
                 select jsonb_agg(jsonb_build_object(
                          'user_id', m.user_id,
                          'name', coalesce(a.display_name, jc_mask_email(u.email)),
                          'named', a.display_name is not null,                         -- SN-2a
                          'email_masked', jc_mask_email(u.email),                      -- SN-2a: lookalike names
                          'joined_at', m.joined_at, 'via', m.via) order by m.joined_at)
                   from jc_home_members m
                   join jc_accounts a on a.user_id = m.user_id
                   join auth.users u on u.id = m.user_id
                  where m.home_id = h.id), '[]'::jsonb))
             order by h.village_key, h.building_norm, h.number_norm)
        from jc_homes h where h.community_id = v_comm), '[]'::jsonb),
    'pending', coalesce((
      select jsonb_agg(jsonb_build_object(
               'invite_id', i.id, 'home_id', i.home_id,
               'requester', coalesce(a.display_name, jc_mask_email(u.email)),
               'email_masked', jc_mask_email(u.email),                                -- SN-2a
               'created_at', i.created_at))
        from jc_home_invites i
        join jc_accounts a on a.user_id = i.requested_by
        join auth.users u on u.id = i.requested_by
       where i.community_id = v_comm and i.used_at is null and i.declined_at is null), '[]'::jsonb));
end;
$$;

-- ---------- 7. jc_admin_member_name_clear ----------
create function public.jc_admin_member_name_clear(p_user uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text;
begin
  v_comm := jc_assert_admin('community');
  update jc_accounts set display_name = null, name_needed = true
   where user_id = p_user and community_id = v_comm and display_name is not null;
  if not found then raise exception 'NOT_FOUND'; end if;
  perform jc_admin_log_add(v_comm, 'member_name_clear', jsonb_build_object('user_id', p_user));
  return jc_admin_homes_list();
end;
$$;
revoke all on function public.jc_admin_member_name_clear(uuid) from public, anon;
grant execute on function public.jc_admin_member_name_clear(uuid) to authenticated;
