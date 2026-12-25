-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- FCB — feedback form: be contacted by email, WhatsApp or both (contract docs/plans/FCB-contract.md; Zeeshan 2026-12-25:
-- "People should be able to select both by email AND whatsapp on the feedback form").
--
-- 1. jc_feedback.contact_via also takes 'both' = the account link AND the number, both required. The CHECK now also
--    refuses an account link or number with no contact_via (NULL used to slip through, and the purge would miss it).
-- 2. jc_feedback_send_v2: p_contact 'both', with the number in p_whatsapp (same phone rule, same errors).
-- 3. jc_private.feedback_item: a 'both' row is sent as {"via": "email", "email": …, "whatsapp": …}.
-- Signatures, language, volatility, security definer, search_path and grants unchanged. Nothing else changes: who sees
-- contact, the purge and the account trigger already work on all three contact columns whatever contact_via says.
--
-- SHIP ORDER: this migration first, then the page (it sends 'both' only after its own deploy). Cached pages keep working.
--
-- BASE: 20261221100000_fbr_feedback_requests.sql. md5(prosrc) computed from that file; re-read live just before the
-- rehearsal and the apply, and stop and rebase this file if one differs:
--   public.jc_feedback_send_v2 0aa17c2e006b0d41eeb49454269f0791 (after this file: d6ba151a33562995f383a613dd2def87)
--   jc_private.feedback_item   7396d4fbf9c2ca86c92b2e30e334d27c (after this file: 823a051d5fb06a032f14dd6aac14d164)
-- CHECKs replaced, by name: jc_feedback_contact_via_check, jc_feedback_contact_check.
--
-- ROLLBACK (the page goes back first, then this, in one transaction). Lossy: a 'both' row becomes an 'email' row and its
-- number is gone for good, because the old CHECKs refuse 'both'.
--   begin;
--   set local lock_timeout = '3s';
--   alter table public.jc_feedback drop constraint jc_feedback_contact_check, drop constraint jc_feedback_contact_via_check;
--   update public.jc_feedback set contact_via = 'email', contact_whatsapp = null where contact_via = 'both';
--   alter table public.jc_feedback add constraint jc_feedback_contact_via_check
--     check (contact_via is null or contact_via in ('email', 'whatsapp'));
--   alter table public.jc_feedback add constraint jc_feedback_contact_check check (
--        (contact_via is null and contact_user is null and contact_whatsapp is null)
--     or (contact_via = 'email' and contact_user is not null and contact_whatsapp is null)
--     or (contact_via = 'whatsapp' and contact_user is not null and contact_whatsapp is not null));
--   -- REQUIRED before commit: paste the two base bodies here. From the repo root this prints them as create or replace (grants survive):
--   --   sed -n -e '/^create function public.jc_feedback_send_v2(/,/^\$\$;/p' -e '/^create function jc_private.feedback_item(/,/^\$\$;/p' \
--   --     supabase/commons/migrations/20261221100000_fbr_feedback_requests.sql | sed 's/^create function/create or replace function/'
--   delete from supabase_migrations.schema_migrations where version = '20261226100000';   -- live only
--   commit;
--   md5(prosrc) after must be the two base values. In the repo: remove tests/sql/s78_fcb_contact_both.test.sql.
-- Apply as one transaction (begin; file; history row; commit;) so `set local lock_timeout` holds.

set local lock_timeout = '3s';            -- one small table gets constraint swaps: never queue behind traffic

-- ---------- 1. 'both' = the account link and the number ----------
alter table public.jc_feedback drop constraint jc_feedback_contact_via_check;
alter table public.jc_feedback add constraint jc_feedback_contact_via_check
  check (contact_via is null or contact_via in ('email', 'whatsapp', 'both'));
alter table public.jc_feedback drop constraint jc_feedback_contact_check;
alter table public.jc_feedback add constraint jc_feedback_contact_check check (
     (contact_via is null and contact_user is null and contact_whatsapp is null)
  or (contact_via is not null and contact_via = 'email' and contact_user is not null and contact_whatsapp is null)
  or (contact_via is not null and contact_via in ('whatsapp', 'both') and contact_user is not null and contact_whatsapp is not null));

-- ---------- 2. send ----------
create or replace function public.jc_feedback_send_v2(p_kind text, p_body text, p_page text default null,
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
  if v_via is not null and v_via not in ('email', 'whatsapp', 'both') then raise exception 'BAD_CONTACT'; end if;
  if v_via in ('whatsapp', 'both') then                                 -- FCB: both = the number too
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

-- ---------- 3. one item as a reader sees it (owner and area admins alike) ----------
create or replace function jc_private.feedback_item(f public.jc_feedback) returns jsonb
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
                 -- FCB: via stays 'email', so an inbox page cached before FCB still shows the email link
                 when 'both' then jsonb_build_object('via', 'email',
                                  'email', (select u.email from auth.users u where u.id = f.contact_user),
                                  'whatsapp', f.contact_whatsapp)
               end end)
  from c
$$;
