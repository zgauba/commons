-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- FBR-a — Feedback: contact permission, requests, and who sees them (contract docs/plans/FBR-contract.md;
-- ROADMAP "FBR", Zeeshan 2026-12-20). Rehearsed in a rolled-back transaction (FBR-a, 2026-12-20); applied only at
-- integration, after Zeeshan's review of the replaced live bodies.
--
-- 1. jc_feedback gains: 5 more reasons (kind), the topic + volunteer answer of an event request, the contact
--    permission (email = a link to the sender's account, so the address is read live and nothing new is stored;
--    WhatsApp = the number they typed, on this message only), and the area admins' "done" mark.
-- 2. Contact details go when no longer needed: with the account (FK set null + trigger clears the number), and
--    90 days after the request is handled, or 180 days after it was sent if nobody handled it (nightly purge;
--    review FBR-a). The message itself keeps today's retention, with
--    "handled" = read by the platform owner (owner-only reasons) or marked done by the area's admins (area reasons).
-- 3. jc_feedback_send_v2 (new). jc_feedback_send keeps its signature, grant and 3 reasons (cached pages keep working)
--    and becomes a thin wrapper over v2, so the send rules live in one place. An event request needs a kind
--    (TOPIC_REQUIRED) and a Yes/No organizer answer (VOLUNTEER_REQUIRED); a Yes needs a contact (CONTACT_REQUIRED).
-- 4. Area admins read their area's requests: jc_feedback_area_list / jc_feedback_area_done (new). Area = fixed by
--    the reason on the server, never chosen by the client:
--      place_request → bookings · event_request → events · info_suggest → community · cats_volunteer → cats.
--    Gate = jc_admin_has(area) in the caller's own community (community admins pass every area, as everywhere).
--    idea / problem / other / help_question stay platform-owner only.
-- 5. jc_feedback_list (owner, all communities): + area, topic, volunteer, contact, done. Same signature.
--    Contact (both lists) only for the platform owner or a NAMED admin (jc_module_admins) of the item's area or
--    'community'; shared-code holders get contact null + contact_hidden true (Zeeshan 2026-12-21, sec review M2).
-- 6. jc_purge_feedback: + the contact clearing; "handled" as above. Same signature.
-- 9. Adding named admins (jc_admin_roles_give, jc_module_admin_link_create) needs the platform owner or a named
--    community admin (NAMED_ADMIN_REQUIRED); a link works only while its maker is still named (jc_module_admin_accept,
--    BAD_LINK); open admin links made by code-only holders are revoked. Same signatures.
-- Not changed: jc_feedback_mark_read, jc_private.feedback_notify (the owner's email still says
-- counts and home labels only: never the text, never contact details), jc_me_get, the cron jobs, the rate buckets.
--
-- Replaced bodies start from the LIVE definitions (pg_get_functiondef, read 2026-12-20). md5(prosrc) before apply:
--   jc_feedback_send 56a25306dff2d0dae2028430d521b386 · jc_feedback_list 6e01fb942158c9923017d9f8ed81cab1 ·
--   jc_purge_feedback ab69515f0695c5dc2368b10d55483440; unchanged: jc_feedback_mark_read 1e252c4adbae132498517c334704f48e,
--   jc_private.feedback_notify 973c5be88c356beb2146472d186e5b4d. jc_feedback had 0 rows on 2026-12-20.
--   Section 9 (read 2026-12-21): jc_admin_roles_give d093d7e7a331016de5db373d1b2cf4a8 ·
--   jc_module_admin_link_create 3e40aad231393a83d8065f78deca4cfe (both = 20261210120000_ag1a_admin_roles_by_email.sql) ·
--   jc_module_admin_accept 7ea514c00035be387ee7fe1287a5cc94 (= 20261108200000_r4a3_unified_admins.sql).
--
-- ROLLBACK (one transaction, in this order):
--   begin;
--   -- section 9: re-run jc_admin_roles_give + jc_module_admin_link_create from 20261210120000_ag1a_admin_roles_by_email.sql
--   -- and jc_module_admin_accept from 20261108200000_r4a3_unified_admins.sql (md5 after = the three values above);
--   -- drop function jc_private.admin_named_community(text); drop function jc_private.admin_named(uuid, text);
--   -- links revoked by section 9 stay revoked (a named admin makes new ones)
--   drop function public.jc_feedback_area_done(uuid, boolean);
--   drop function public.jc_feedback_area_list();
--   -- restore jc_feedback_send, jc_feedback_list, jc_purge_feedback: re-run their CREATE OR REPLACE bodies from
--   -- 20261105090000_t5_3_feedback.sql (= the live bodies above); md5(prosrc) after must equal the three values above
--   drop function public.jc_feedback_send_v2(text, text, text, text, text, text, boolean);
--   drop function jc_private.feedback_item(public.jc_feedback);
--   drop trigger jc_feedback_contact_gone on public.jc_feedback;
--   drop function jc_private.feedback_contact_gone_trg();
--   drop function jc_private.feedback_handled_at(text, timestamptz, timestamptz);
--   drop function jc_private.feedback_area(text);
--   delete from public.jc_feedback where kind not in ('idea', 'problem', 'other');
--   alter table public.jc_feedback drop constraint jc_feedback_contact_check,
--     drop constraint jc_feedback_event_fields_check, drop constraint jc_feedback_kind_check,
--     drop column topic, drop column volunteer, drop column contact_via, drop column contact_user,
--     drop column contact_whatsapp, drop column area_done_at;   -- jc_feedback_contact_user_idx goes with its column
--   alter table public.jc_feedback add constraint jc_feedback_kind_check check (kind in ('idea', 'problem', 'other'));
--   delete from supabase_migrations.schema_migrations where version = '20261221100000';   -- live only
--   commit;
--   Then in the repo: remove the FBR blocks from tests/sql/00_grants.test.sql and s60_event_pushes.test.sql (E81),
--   and tests/sql/s69_fbr_feedback.test.sql. Lossy: new-reason rows and every contact detail are gone.
-- Apply as one transaction (begin; file; history row; commit;) so `set local lock_timeout` holds: the FK takes
-- SHARE ROW EXCLUSIVE on auth.users until commit, so apply at a quiet hour; a lock timeout rolls back cleanly.

set local lock_timeout = '3s';            -- one small table gets constraint swaps: never queue behind traffic

-- ---------- 1. the columns ----------
alter table public.jc_feedback drop constraint jc_feedback_kind_check;
alter table public.jc_feedback add constraint jc_feedback_kind_check check (kind in (
  'idea', 'problem', 'other',                                              -- T5.3
  'place_request', 'event_request', 'info_suggest', 'cats_volunteer', 'help_question'));   -- FBR

alter table public.jc_feedback
  add column topic            text check (topic is null or topic ~ '^[a-z0-9_]{1,40}$'),
  add column volunteer        boolean,
  add column contact_via      text check (contact_via is null or contact_via in ('email', 'whatsapp')),
  add column contact_user     uuid references auth.users(id) on delete set null,
  add column contact_whatsapp text check (contact_whatsapp is null or contact_whatsapp ~ '^\+[1-9][0-9]{7,14}$'),
  add column area_done_at     timestamptz;

-- an event request always carries its kind + organizer answer, nothing else does; contact fields all-or-nothing
alter table public.jc_feedback add constraint jc_feedback_event_fields_check check (
     (kind = 'event_request' and topic is not null and volunteer is not null)
  or (kind <> 'event_request' and topic is null and volunteer is null));
alter table public.jc_feedback add constraint jc_feedback_contact_check check (
     (contact_via is null and contact_user is null and contact_whatsapp is null)
  or (contact_via = 'email' and contact_user is not null and contact_whatsapp is null)
  or (contact_via = 'whatsapp' and contact_user is not null and contact_whatsapp is not null));

create index jc_feedback_contact_user_idx on public.jc_feedback (contact_user) where contact_user is not null;  -- FK

-- ---------- 2. contact goes with the account ----------
-- auth.users delete → ON DELETE SET NULL updates contact_user → this clears the rest before the CHECK runs
create function jc_private.feedback_contact_gone_trg() returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if new.contact_user is null then
    new.contact_via := null;
    new.contact_whatsapp := null;
  end if;
  return new;
end;
$$;
create trigger jc_feedback_contact_gone before update of contact_user on public.jc_feedback
  for each row execute function jc_private.feedback_contact_gone_trg();

-- ---------- 3. which admins see a reason; when it counts as handled ----------
create function jc_private.feedback_area(p_kind text) returns text
language sql immutable security definer set search_path = ''   -- G13: every jc_private function is a definer
as $$
  select case p_kind when 'place_request' then 'bookings' when 'event_request' then 'events'
                     when 'info_suggest' then 'community' when 'cats_volunteer' then 'cats' end
$$;

create function jc_private.feedback_handled_at(p_kind text, p_read_at timestamptz, p_done_at timestamptz)
returns timestamptz language sql immutable security definer set search_path = ''
as $$ select case when jc_private.feedback_area(p_kind) is null then p_read_at else p_done_at end $$;

revoke execute on function jc_private.feedback_contact_gone_trg(), jc_private.feedback_area(text),
  jc_private.feedback_handled_at(text, timestamptz, timestamptz) from public, anon, authenticated, service_role;

-- ---------- 4. send (any member; same limits as jc_feedback_send, same bucket) ----------
create function public.jc_feedback_send_v2(p_kind text, p_body text, p_page text default null,
                                           p_contact text default null, p_whatsapp text default null,
                                           p_topic text default null, p_volunteer boolean default null)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; v_body text; v_page text; v_label text; v_area text;
        v_topic text; v_vol boolean; v_via text; v_wa text;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  if p_kind is null or p_kind not in ('idea', 'problem', 'other', 'place_request', 'event_request',
                                      'info_suggest', 'cats_volunteer', 'help_question') then
    raise exception 'BAD_KIND';
  end if;
  v_area := jc_private.feedback_area(p_kind);
  if v_area is not null then perform jc_module_on(v_comm, v_area); end if;   -- never to admins of a hidden module
  if length(p_body) > 4000 then raise exception 'TOO_LONG'; end if;
  v_body := jc_clean_text(p_body);
  if v_body is null then raise exception 'EMPTY'; end if;
  if char_length(v_body) > 1000 then raise exception 'TOO_LONG'; end if;
  v_page := left(jc_clean_text(left(p_page, 200)), 60);

  if p_kind = 'event_request' then
    v_topic := nullif(lower(btrim(p_topic)), '');
    if v_topic is null then raise exception 'TOPIC_REQUIRED'; end if;    -- re-agreed with EVL: "Something Else" = other
    if v_topic !~ '^[a-z0-9_]{1,40}$' then raise exception 'BAD_TOPIC'; end if;
    if p_volunteer is null then raise exception 'VOLUNTEER_REQUIRED'; end if;   -- re-agreed 2026-12-20: no default answer
    v_vol := p_volunteer;
  elsif p_topic is not null or p_volunteer is not null then
    raise exception 'BAD_TOPIC';                                       -- only an event request carries them
  end if;

  v_via := nullif(coalesce(p_contact, 'none'), 'none');
  if v_via is not null and v_via not in ('email', 'whatsapp') then raise exception 'BAD_CONTACT'; end if;
  if v_via = 'whatsapp' then
    if length(p_whatsapp) > 40 then raise exception 'BAD_PHONE'; end if;
    v_wa := regexp_replace(coalesce(p_whatsapp, ''), '[[:space:]().-]', '', 'g');
    if v_wa like '00%' then v_wa := '+' || substr(v_wa, 3); end if;
    if v_wa !~ '^\+[1-9][0-9]{7,14}$' then raise exception 'BAD_PHONE'; end if;   -- with its country code
  elsif p_whatsapp is not null and btrim(p_whatsapp) <> '' then
    raise exception 'BAD_CONTACT';                                     -- a number is kept only when asked for
  end if;
  if p_kind = 'event_request' and v_vol and v_via is null then
    raise exception 'CONTACT_REQUIRED';                                -- a volunteer must be reachable by the organizers
  end if;

  perform jc_rate_take(v_user, 'feedback', 5, interval '1 day');
  if v_home is not null and (select count(*) from jc_feedback
                              where home_id = v_home and created_at > now() - interval '1 day') >= 10 then
    raise exception 'RATE_LIMITED';
  end if;
  if (select count(*) from jc_feedback where community_id = v_comm and created_at > now() - interval '1 day') >= 100 then
    raise exception 'RATE_LIMITED';
  end if;
  if v_home is not null then
    select left(regexp_replace(
             initcap(coalesce(h.home_type, 'home')) || ' ' || coalesce(h.number_raw, '?') || coalesce(', ' || h.building, '')
             || ' · ' || coalesce(vl.name_en, h.village_key, ''), '[[:cntrl:]]+', ' ', 'g'), 120)
      into v_label
      from jc_homes h
      left join jc_villages vl on vl.community_id = h.community_id and vl.key = h.village_key
     where h.id = v_home;
  end if;
  insert into jc_feedback (community_id, home_id, home_label, kind, body, page, topic, volunteer,
                           contact_via, contact_user, contact_whatsapp)
  values (v_comm, v_home, v_label, p_kind, v_body, v_page, v_topic, v_vol,
          v_via, case when v_via is not null then v_user end, v_wa);
  return jsonb_build_object('ok', true, 'area', v_area);
end;
$$;

-- ---------- 4b. jc_feedback_send: live signature + grant, the T5.3 reasons only, through v2 ----------
CREATE OR REPLACE FUNCTION public.jc_feedback_send(p_kind text, p_body text, p_page text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  perform jc_me();                                                       -- NOT_SIGNED_IN / NOT_MEMBER first, as before
  if p_kind is null or p_kind not in ('idea', 'problem', 'other') then raise exception 'BAD_KIND'; end if;
  perform jc_feedback_send_v2(p_kind, p_body, p_page);                   -- FBR: one set of send rules
  return jsonb_build_object('ok', true);
end;
$function$;

-- ---------- 5. one item as a reader sees it (owner and area admins alike) ----------
-- Contact goes only to the platform owner and to NAMED admins (jc_module_admins) of the item's area or the whole
-- community. Holders of the shared community code see the request with contact null and contact_hidden true
-- (Zeeshan 2026-12-21, security review M2 option 1: a shared code is not an accountable person).
create function jc_private.feedback_item(f public.jc_feedback) returns jsonb
language sql stable security definer set search_path = public, pg_temp
as $$
  with c as (
    select exists (select 1 from jc_accounts a          -- sender left: no contact (sec review L1)
                    where a.user_id = f.contact_user and a.community_id = f.community_id) as sender_here,
           jc_is_owner() or exists (select 1 from jc_module_admins m
                                     where m.user_id = auth.uid() and m.community_id = f.community_id
                                       and m.scope in (jc_private.feedback_area(f.kind), 'community')) as named)
  select jsonb_build_object(
    'id', f.id, 'community', f.community_id, 'home', f.home_label, 'kind', f.kind,
    'area', jc_private.feedback_area(f.kind), 'body', f.body, 'page', f.page,
    'topic', f.topic, 'volunteer', f.volunteer, 'created_at', f.created_at,
    'read', f.read_at is not null, 'done', f.area_done_at is not null,
    'contact_hidden', f.contact_via is not null and c.sender_here and not c.named,
    'contact', case when not (c.sender_here and c.named) then null
               else case f.contact_via
                 when 'email' then jsonb_build_object('via', 'email',
                                   'email', (select u.email from auth.users u where u.id = f.contact_user))
                 when 'whatsapp' then jsonb_build_object('via', 'whatsapp', 'whatsapp', f.contact_whatsapp)
               end end)
  from c
$$;
revoke execute on function jc_private.feedback_item(public.jc_feedback) from public, anon, authenticated, service_role;

-- ---------- 6. area admins: their areas, own community ----------
create function public.jc_feedback_area_list() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_comm text; v_areas text[];
begin
  select o_community into v_comm from jc_me();
  select coalesce(array_agg(a order by a), '{}') into v_areas
    from unnest(array['bookings', 'cats', 'community', 'events']) a where jc_admin_has(a);
  if cardinality(v_areas) = 0 then raise exception 'NOT_ADMIN'; end if;
  return jsonb_build_object(
    'areas', to_jsonb(v_areas),
    'open', (select count(*) from jc_feedback f where f.community_id = v_comm and f.area_done_at is null
               and jc_private.feedback_area(f.kind) = any (v_areas)),
    'items', coalesce((
      select jsonb_agg(jc_private.feedback_item(f) order by f.area_done_at is not null, f.created_at desc)
        from jc_feedback f
       where f.id in (select g.id from jc_feedback g
                       where g.community_id = v_comm and jc_private.feedback_area(g.kind) = any (v_areas)
                       order by g.area_done_at is not null, g.created_at desc limit 200)), '[]'::jsonb));
end;
$$;

create function public.jc_feedback_area_done(p_id uuid, p_done boolean default true) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; v_area text;
begin
  select o_community into v_comm from jc_me();
  select jc_private.feedback_area(f.kind) into v_area from jc_feedback f where f.id = p_id and f.community_id = v_comm;
  -- someone else's community, an owner-only reason, or an area the caller doesn't hold: all look the same
  if v_area is null or not jc_admin_has(v_area) then raise exception 'NOT_FOUND'; end if;
  update jc_feedback set area_done_at = case when coalesce(p_done, true) then coalesce(area_done_at, now()) end
   where id = p_id;
  return jc_feedback_area_list();
end;
$$;

revoke all on function public.jc_feedback_send_v2(text, text, text, text, text, text, boolean),
  public.jc_feedback_area_list(), public.jc_feedback_area_done(uuid, boolean) from public, anon;
grant execute on function public.jc_feedback_send_v2(text, text, text, text, text, text, boolean),
  public.jc_feedback_area_list(), public.jc_feedback_area_done(uuid, boolean) to authenticated;

-- ---------- 7. jc_feedback_list (owner): live body 2026-12-20 + FBR fields ----------
CREATE OR REPLACE FUNCTION public.jc_feedback_list()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  perform jc_me();                                                       -- signed in + a member
  if not jc_is_owner() then raise exception 'NOT_OWNER'; end if;
  return jsonb_build_object(
    'unread', (select count(*) from jc_feedback where read_at is null),
    'items', coalesce((
      select jsonb_agg(jc_private.feedback_item(f) || jsonb_build_object('community_name', c.name_en)   -- FBR
             order by f.read_at is not null, f.created_at desc)
        -- unread first, so nothing unread is ever pushed out of the 200 (review)
        from jc_feedback f
        join jc_communities c on c.id = f.community_id
       where f.id in (select g.id from jc_feedback g order by g.read_at is not null, g.created_at desc limit 200)),  -- FBR
      '[]'::jsonb));
end;
$function$;

-- ---------- 8. jc_purge_feedback: live body 2026-12-20 + FBR ----------
CREATE OR REPLACE FUNCTION public.jc_purge_feedback()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare n int;
begin
  -- FBR: contact details 90 days after the request was handled, or 180 days after it was sent if nobody handled it
  -- (security review M1); the message stays until the rule below
  update jc_feedback set contact_via = null, contact_user = null, contact_whatsapp = null
   where contact_via is not null
     and (jc_private.feedback_handled_at(kind, read_at, area_done_at) < now() - interval '90 days'
          or created_at < now() - interval '180 days');
  with gone as (delete from jc_feedback
                 where jc_private.feedback_handled_at(kind, read_at, area_done_at) < now() - interval '365 days'  -- FBR
                    or created_at < now() - interval '730 days' returning 1)
  select count(*) into n from gone;
  insert into jc_maintenance_log (job, affected) values ('feedback_purge', n);
  return n;
end;
$function$;

-- ---------- 9. only accountable people add named admins (Zeeshan 2026-12-21, security re-review S2-H1) ----------
-- Contact goes to named admins (section 5), so a shared-code holder must not be able to name anyone, themselves
-- included. Adding named admins (give roles, admin links) needs a NAMED community admin; the platform owner counts
-- too, but like everyone else must first be an admin of that community (jc_assert_admin runs first).
-- Code holders keep every other admin power. Bodies = live AG-1a bodies (md5 above) + one check each, placed after
-- the existing input checks so BAD_SCOPE / NOT_FOUND come first as before.
create function jc_private.admin_named(p_user uuid, p_comm text) returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select exists (select 1 from jc_platform_owners o where o.user_id = p_user)
      or exists (select 1 from jc_module_admins m
                  where m.user_id = p_user and m.community_id = p_comm and m.scope = 'community')
$$;
create function jc_private.admin_named_community(p_comm text) returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$ select jc_private.admin_named(auth.uid(), p_comm) $$;
revoke execute on function jc_private.admin_named(uuid, text), jc_private.admin_named_community(text)
  from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.jc_admin_roles_give(p_user uuid, p_scopes text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_comm text; v_added text[];
begin
  v_comm := jc_assert_admin('community');
  perform jc_rate_take(auth.uid(), 'admin_give', 20, interval '1 hour');
  if p_scopes is null or cardinality(p_scopes) = 0 or cardinality(p_scopes) > 20
     or exists (select 1 from unnest(p_scopes) s
                 where s is null or s not in ('community', 'events', 'bookings', 'pets', 'cats', 'cats_vol', 'marketplace')) then
    raise exception 'BAD_SCOPE';
  end if;
  if p_user is null or not exists (select 1 from jc_accounts where user_id = p_user and community_id = v_comm) then
    raise exception 'NOT_FOUND';
  end if;
  if not jc_private.admin_named_community(v_comm) then raise exception 'NAMED_ADMIN_REQUIRED'; end if;   -- FBR M2
  with ins as (
    insert into jc_module_admins (user_id, community_id, scope, granted_by, seen_at)
    select p_user, v_comm, s, auth.uid(), null from (select distinct unnest(p_scopes) as s) x
    on conflict (user_id, scope) do nothing
    returning scope)
  select array_agg(scope order by scope) into v_added from ins;
  if v_added is null then raise exception 'ALREADY_ADMIN'; end if;
  perform jc_admin_log_add(v_comm, 'admin_roles_give', jsonb_build_object('user_id', p_user, 'scopes', to_jsonb(v_added)));
  return jsonb_build_object('added', to_jsonb(v_added));
end;
$function$;

CREATE OR REPLACE FUNCTION public.jc_module_admin_link_create(p_scope text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_comm text; v_token text; v_exp timestamptz; v_id uuid;                  -- R4a-3: + v_id
begin
  v_comm := jc_assert_admin('community');
  -- R4a-3: + community, events; CC-1: + cats, cats_vol; AG-1a: + marketplace
  if coalesce(p_scope, '') not in ('community', 'events', 'bookings', 'pets', 'cats', 'cats_vol', 'marketplace') then raise exception 'BAD_SCOPE'; end if;
  if not jc_private.admin_named_community(v_comm) then raise exception 'NAMED_ADMIN_REQUIRED'; end if;   -- FBR M2
  -- serializes creators for this community + scope (the open-link cap)
  perform pg_advisory_xact_lock(hashtext('jc_module_admin_link'), hashtext(v_comm || ':' || p_scope));
  -- R4a-3 (security M2): a community link is a root bearer token — at most 3 open, 24 h; other scopes 10, 72 h
  if (select count(*) from jc_module_admin_links
       where community_id = v_comm and scope = p_scope
         and used_at is null and revoked_at is null and expires_at > now())
     >= (case when p_scope = 'community' then 3 else 10 end) then
    raise exception 'TOO_MANY_LINKS';
  end if;
  v_token := translate(encode(extensions.gen_random_bytes(18), 'base64'), '+/', '-_');
  insert into jc_module_admin_links (community_id, scope, token_hash, created_by, expires_at)
  values (v_comm, p_scope, encode(extensions.digest(v_token, 'sha256'), 'hex'), auth.uid(),
          now() + case when p_scope = 'community' then interval '24 hours' else interval '72 hours' end)
  returning id, expires_at into v_id, v_exp;
  perform jc_admin_log_add(v_comm, 'module_admin_link', jsonb_build_object(
    'scope', p_scope, 'link_id', v_id, 'expires_at', v_exp));                    -- R4a-3: + link_id, expires_at
  return jsonb_build_object('token', v_token, 'scope', p_scope, 'expires_at', v_exp);
end;
$function$;


-- a link stays usable only while its maker is still named (sec re-review S2-1): a named admin who is removed but
-- keeps the code can't hand out the links they made before
CREATE OR REPLACE FUNCTION public.jc_module_admin_accept(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_user uuid; v_comm text; v_home uuid; l public.jc_module_admin_links%rowtype;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  select * into l from jc_module_admin_links
   where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex')
   for update;
  if l.id is null or l.community_id <> v_comm
     or l.used_at is not null or l.revoked_at is not null or l.expires_at <= now()
     or not jc_community_admin_is(l.created_by, l.community_id)                  -- R4a-3 (security H1)
     or not jc_private.admin_named(l.created_by, l.community_id) then             -- FBR M2: maker still named
    raise exception 'BAD_LINK';
  end if;
  -- already holds this scope: the link stays unused (it can go to someone else) and nothing is logged
  if exists (select 1 from jc_module_admins where user_id = v_user and scope = l.scope) then
    raise exception 'ALREADY_ADMIN';
  end if;
  insert into jc_module_admins (user_id, community_id, scope, granted_by)
  values (v_user, v_comm, l.scope, l.created_by);
  update jc_module_admin_links set used_by = v_user, used_at = now() where id = l.id;
  perform jc_admin_log_add(v_comm, 'module_admin_accept', jsonb_build_object('scope', l.scope, 'link_id', l.id));
  return jsonb_build_object('scope', l.scope);
end;
$function$;

-- links a code-only holder already made would still name someone: revoke the open ones
update jc_module_admin_links l set revoked_at = now()
 where l.used_at is null and l.revoked_at is null and l.expires_at > now()
   and not exists (select 1 from jc_platform_owners o where o.user_id = l.created_by)
   and not exists (select 1 from jc_module_admins m
                    where m.user_id = l.created_by and m.community_id = l.community_id and m.scope = 'community');
