-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- MK-a — Marketplace, Buy & Sell: database (contract docs/plans/MK-a-contract.md; plan docs/plans/MK-plan.md, all
-- decisions by Zeeshan 2026-12-14).
--
-- New module `marketplace` (= Buy & Sell: For sale + Free). Borrow is MK-d (its own `borrow` module, loans).
--   jc_market_listings   RPC-only. A WhatsApp number is REQUIRED while a listing is open and gone once it isn't
--                        (CHECK (state = 'open') = (contact is not null)). 12 fixed categories (Vehicles / Building are
--                        refused for a future `borrow` kind). Price AED 1–1,000,000, For sale only.
--   jc_market_reports    one per account per listing; reporters are never shown to anyone. 3 reports from 3
--                        different homes hide the listing until an admin decides.
--   jc_pet_photos        + listing_id: listing photos live in the `pet-photos` bucket under <community>/m/<listing>/,
--                        purged by the existing sweep (jc-photo-purge, unchanged).
-- Lifetime (D9 + A2): 90 days. A check-in every 15 days from the anchor (last confirmation, else relist, else post);
--   unanswered 7 days after it is due (anchor + 22 days) the listing is hidden from Buy & Sell until the seller taps
--   Still Available. Day 90: expired (number cleared; photos kept, poster-only, for Relist), deleted 30 days later.
--   Visibility is decided by time on every read, so nothing waits for the nightly job.
-- Caps (counted on the tables under advisory locks; no jc_rate bucket): 3 new (incl. relists) per 24 h and 10 open
--   per account, 20 open per home (TOO_MANY_LISTINGS); 60 new per 24 h per community (RATE_LIMITED); 10 reports per
--   24 h per account (TOO_MANY_REPORTS); 4 current photos per listing; the existing 20 uploads / day per account.
-- Moderation: jc_assert_admin('marketplace') = Marketplace admins (AG-1 role) + community admins. Hide + remove:
--   20 / h per admin, 60 / h per community, counted from jc_admin_log. Log targets hold ids + reason keys only.
-- Nightly: jc_market_retention (cron jc-market-purge, job market_purge, listed by jc_maintenance_status).
--
-- +17 authenticated fns: jc_market_list, _get, _save, _still, _relist, _ended_dismiss, _close, _report,
--   _photo_begin, _photo_commit, _photo_remove, _for_me; jc_admin_market_queue, _hide, _unhide, _remove, _dismiss.
--   +7 internal (no grants): jc_market_visible, jc_market_photos, jc_market_card, jc_market_phone, jc_market_caps,
--   jc_market_mod_caps, jc_market_retention.
-- Replaced (signatures unchanged; bodies = the repo's last definition + lines marked MK — the integrator regenerates
--   them from the LIVE definition at apply time, so a lane that applied first is never undone):
--   all 5 = the LIVE definitions read 2026-12-14 after R6a (20261214170000) and PV2a (20261214160000) were applied
--   (pg_get_functiondef), + MK lines: jc_admin_module_set, jc_admin_module_label_set, jc_private.pet_photo_can_read /
--   _can_write, jc_maintenance_status.
-- Widened: jc_hits_page_check (+ marketplace), jc_maintenance_log_job_check (+ market_purge),
--   jc_pet_photos_owner (+ listing_id). No module is switched on: `marketplace` is off everywhere until an admin
--   switches it on.
--
-- Rollback (pre-launch, test data only), in this order: (1) select cron.unschedule('jc-market-purge');
-- (2) restore the 5 replaced bodies and the 3 widened CHECKs from the migrations named above; (3) retire every
-- listing photo row, let the sweep purge them, then delete from jc_pet_photos where listing_id is not null; drop
-- constraint jc_pet_photos_listing_fk, index jc_pet_photos_listing, column listing_id; (4) drop the 24 functions;
-- (5) drop table jc_market_reports, jc_market_listings; (6) delete from jc_hits where page = 'marketplace' and from
-- jc_maintenance_log where job = 'market_purge' BEFORE restoring their CHECKs in (2); remove the `marketplace` key
-- from jc_communities.modules / module_labels; (7) delete the history row.

-- ---------- 1. tables ----------
create table public.jc_market_listings (
  id                uuid primary key,
  community_id      text not null references public.jc_communities(id),
  poster            uuid references auth.users(id) on delete set null,
  home_id           uuid,                                -- the poster's home at save: its label is shown, never a name
  kind              text not null check (kind in ('sale', 'free')),          -- MK-d adds 'borrow'
  category          text not null check (category in ('furniture_home', 'appliances', 'electronics', 'kids_baby',
                      'toys_games', 'sports_outdoors', 'vehicles', 'tools_garden', 'building', 'party_events',
                      'clothing_books', 'other')),
  title             text not null check (char_length(title) between 3 and 60),
  description       text check (description is null or char_length(description) between 1 and 500),
  price_aed         int check (price_aed is null or price_aed between 1 and 1000000),
  village_key       text,
  contact           text check (contact is null or contact ~ '^\+[0-9]{8,15}$'),
  state             text not null default 'open'
                      check (state in ('open', 'sold', 'given', 'closed', 'expired', 'removed')),
  hidden_at         timestamptz,
  hidden_by         uuid references auth.users(id) on delete set null,
  hidden_reason     text check (hidden_reason is null
                                or hidden_reason in ('banned', 'scam', 'offensive', 'wrong_info', 'other', 'reports')),
  expires_at        timestamptz not null,                -- MK-d: null for borrow
  last_confirmed_at timestamptz,
  ended_seen_at     timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  relisted_at       timestamptz,
  closed_at         timestamptz,
  closed_by         uuid references auth.users(id) on delete set null,
  unique (id, community_id),                                                 -- target of the photo ledger's FK
  constraint jc_market_listings_village  foreign key (community_id, village_key) references public.jc_villages(community_id, key),
  constraint jc_market_listings_price    check ((kind = 'sale') = (price_aed is not null)),
  constraint jc_market_listings_contact  check ((state = 'open') = (contact is not null)),
  constraint jc_market_listings_closed   check ((state = 'open') = (closed_at is null)),
  constraint jc_market_listings_outcome  check ((state <> 'sold' or kind = 'sale') and (state <> 'given' or kind = 'free')),
  constraint jc_market_listings_borrow   check (kind <> 'borrow' or category not in ('vehicles', 'building')),
  constraint jc_market_listings_hidden   check ((hidden_at is null) = (hidden_reason is null))
);
alter table public.jc_market_listings enable row level security;
revoke all on table public.jc_market_listings from public, anon, authenticated;
create index jc_market_listings_board  on public.jc_market_listings
  (community_id, (coalesce(relisted_at, created_at)) desc, id) where state = 'open';
create index jc_market_listings_poster on public.jc_market_listings (poster, created_at) where poster is not null;
create index jc_market_listings_home   on public.jc_market_listings (home_id, state) where home_id is not null;
create index jc_market_listings_ended  on public.jc_market_listings (closed_at) where closed_at is not null;
create index jc_market_listings_expiry on public.jc_market_listings (expires_at) where state = 'open';

create table public.jc_market_reports (
  id            bigint generated always as identity primary key,
  listing_id    uuid not null references public.jc_market_listings(id) on delete cascade,
  community_id  text not null references public.jc_communities(id),
  reporter      uuid references auth.users(id) on delete set null,
  reporter_home uuid,
  reason        text not null check (reason in ('banned', 'scam', 'offensive', 'wrong_info', 'other')),
  note          text check (note is null or char_length(note) between 1 and 280),
  created_at    timestamptz not null default now(),
  resolved_at   timestamptz,
  resolution    text check (resolution is null or resolution in ('dismissed', 'hidden', 'removed')),
  unique (listing_id, reporter),
  constraint jc_market_reports_resolved check ((resolved_at is null) = (resolution is null))
);
alter table public.jc_market_reports enable row level security;
revoke all on table public.jc_market_reports from public, anon, authenticated;
create index jc_market_reports_open     on public.jc_market_reports (listing_id) where resolved_at is null;
create index jc_market_reports_reporter on public.jc_market_reports (reporter, created_at) where reporter is not null;

-- ---------- 2. photo ledger: a 4th owner ----------
alter table public.jc_pet_photos add column listing_id uuid;
alter table public.jc_pet_photos drop constraint jc_pet_photos_owner;
alter table public.jc_pet_photos
  add constraint jc_pet_photos_owner check (num_nonnulls(pet_id, report_id, cat_id, listing_id) = 1),
  add constraint jc_pet_photos_listing_fk foreign key (listing_id, community_id)
    references public.jc_market_listings(id, community_id);                 -- NO ACTION: never cascade (db review 1a)
create index jc_pet_photos_listing on public.jc_pet_photos (listing_id, created_at) where listing_id is not null;

-- ---------- 3. widened checks ----------
alter table public.jc_hits drop constraint jc_hits_page_check;
alter table public.jc_hits add constraint jc_hits_page_check
  check (page = any (array['landing', 'events', 'courts', 'pets', 'cats', 'community', 'home', 'admin', 'stats',
                           'marketplace']));                                                          -- MK
alter table public.jc_maintenance_log drop constraint jc_maintenance_log_job_check;
alter table public.jc_maintenance_log add constraint jc_maintenance_log_job_check
  check (job in ('orphan_users', 'photo_purge', 'feedback_notify', 'feedback_purge', 'courts_purge', 'pets_purge',
                 'market_purge'));                                                                    -- MK

-- ---------- 4. internal helpers (no grants) ----------
-- Visible to members (not to the poster's own view): open, not hidden, the poster still a member with a home in the
-- listing's community, Buy & Sell switched on, before day 90 and before the check-in lapse (anchor + 22 days).
create function public.jc_market_visible(l public.jc_market_listings) returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select l.state = 'open' and l.hidden_at is null and l.poster is not null
     and now() < l.expires_at
     and now() < coalesce(l.last_confirmed_at, l.relisted_at, l.created_at) + interval '22 days'
     and exists (select 1 from jc_home_members m where m.user_id = l.poster and m.community_id = l.community_id)
     and coalesce((select (c.modules -> 'marketplace' ->> 'enabled')::boolean from jc_communities c
                    where c.id = l.community_id), false);
$$;
revoke execute on function public.jc_market_visible(public.jc_market_listings) from public, anon, authenticated;

create function public.jc_market_photos(p_listing uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp
as $$
  select coalesce(jsonb_agg(ph.path order by ph.created_at, ph.path), '[]'::jsonb)
    from jc_pet_photos ph where ph.listing_id = p_listing and ph.state = 'current';
$$;
revoke execute on function public.jc_market_photos(uuid) from public, anon, authenticated;

-- One card. p_owner true = the poster's own view (state, check-in, expiry). Never the number, never a name.
create function public.jc_market_card(l public.jc_market_listings, p_owner boolean) returns jsonb
language sql stable security definer set search_path = public, pg_temp
as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'id', l.id, 'kind', l.kind, 'category', l.category, 'title', l.title, 'price', l.price_aed,
    'village', l.village_key,
    'photo', (select ph.path from jc_pet_photos ph where ph.listing_id = l.id and ph.state = 'current'
               order by ph.created_at, ph.path limit 1),
    'listed_at', coalesce(l.relisted_at, l.created_at), 'last_confirmed_at', l.last_confirmed_at,
    'mine', p_owner))
  || case when p_owner then jsonb_strip_nulls(jsonb_build_object(
       'state', l.state, 'hidden', l.hidden_at is not null, 'hidden_reason', l.hidden_reason,
       'expires_at', l.expires_at, 'ended_at', case when l.state <> 'open' then l.closed_at end,
       'checkin_due', l.state = 'open'
                      and now() >= coalesce(l.last_confirmed_at, l.relisted_at, l.created_at) + interval '15 days',
       'checkin_lapsed', l.state = 'open'
                      and now() >= coalesce(l.last_confirmed_at, l.relisted_at, l.created_at) + interval '22 days'))
     else '{}'::jsonb end;
$$;
revoke execute on function public.jc_market_card(public.jc_market_listings, boolean) from public, anon, authenticated;

-- ---------- 5. resident RPCs ----------
-- p_kind 'sell' = For sale + Free (MK-d adds 'borrow'). p_mine: the caller's own listings, every state, ended ones
-- for 30 days.
create function public.jc_market_list(p_kind text, p_mine boolean) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_module_on(v_comm, 'marketplace');
  if coalesce(p_kind, '') <> 'sell' then raise exception 'BAD_KIND'; end if;
  if not coalesce(p_mine, false) and v_home is null then raise exception 'NO_HOME'; end if;   -- review: a removed member
  if coalesce(p_mine, false) then
    return coalesce((select jsonb_agg(jc_market_card(l, true) order by coalesce(l.relisted_at, l.created_at) desc, l.id)
                       from jc_market_listings l
                      where l.community_id = v_comm and l.poster = v_user
                        and (l.state = 'open' or l.closed_at > now() - interval '30 days')), '[]'::jsonb);
  end if;
  return coalesce((select jsonb_agg(c order by o desc, i)
                     from (select jc_market_card(l, l.poster = v_user) c, coalesce(l.relisted_at, l.created_at) o, l.id i
                             from jc_market_listings l
                            where l.community_id = v_comm and l.state = 'open' and jc_market_visible(l)
                            order by coalesce(l.relisted_at, l.created_at) desc, l.id
                            limit 200) q), '[]'::jsonb);
end;
$$;

-- One listing. The number only while it is visible (the poster always sees their own). The poster's home label,
-- never their name or email.
create function public.jc_market_get(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; l public.jc_market_listings%rowtype; v_own boolean; v_vis boolean;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_module_on(v_comm, 'marketplace');
  select * into l from jc_market_listings where id = p_id and community_id = v_comm;
  if not found then raise exception 'NOT_FOUND'; end if;
  v_own := l.poster = v_user;
  v_vis := jc_market_visible(l);
  if not v_own and not v_vis then raise exception 'NOT_FOUND'; end if;
  if not v_own and v_home is null then raise exception 'NO_HOME'; end if;   -- review: a removed member reads nothing
  return jc_market_card(l, v_own) || jsonb_strip_nulls(jsonb_build_object(
    'description', l.description,
    'photos', jc_market_photos(l.id),
    'home', (select jsonb_build_object('village', h.village_key, 'type', h.home_type, 'building', h.building,
                                       'number', h.number_raw) from jc_homes h where h.id = l.home_id),
    'contact', case when v_vis then l.contact end,          -- only while visible, the poster's own view included
    'reported_by_me', case when not v_own then exists (select 1 from jc_market_reports r
                                                         where r.listing_id = l.id and r.reporter = v_user) end,
    'can_relist', case when v_own then (l.state = 'expired' or (l.state = 'open' and l.expires_at <= now()))
                                       and l.hidden_at is null
                                       and coalesce(l.closed_at, l.expires_at) > now() - interval '30 days' end));
end;
$$;

-- the number: international only (+971 50 …, or 00971 …), spaces / dashes / brackets dropped
create function public.jc_market_phone(p text) returns text
language sql immutable set search_path = public, pg_temp
as $$
  select case when d ~ '^\+[0-9]{8,15}$' and d !~ '^\+9710' then d end   -- +971 (0)50 … is a wrong number
    from (select regexp_replace(regexp_replace(coalesce(p, ''), '[\s().-]', '', 'g'), '^00', '+') d) x;
$$;
revoke execute on function public.jc_market_phone(text) from public, anon, authenticated;

-- caps for a new listing (or a relist): takes the per-account, per-home, then per-community locks itself (fixed order)
create function public.jc_market_caps(p_user uuid, p_comm text, p_home uuid) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  perform pg_advisory_xact_lock(hashtext('jc_market:user'), hashtext(p_user::text));
  if (select count(*) from jc_market_listings
       where poster = p_user and greatest(created_at, coalesce(relisted_at, created_at)) > now() - interval '1 day') >= 3
     or (select count(*) from jc_market_listings where poster = p_user and state = 'open') >= 10 then
    raise exception 'TOO_MANY_LISTINGS';
  end if;
  perform pg_advisory_xact_lock(hashtext('jc_market:home'), hashtext(p_home::text));
  if (select count(*) from jc_market_listings where home_id = p_home and state = 'open') >= 20 then
    raise exception 'TOO_MANY_LISTINGS';
  end if;
  perform pg_advisory_xact_lock(hashtext('jc_market:comm'), hashtext(p_comm));
  if (select count(*) from jc_market_listings
       where community_id = p_comm and greatest(created_at, coalesce(relisted_at, created_at)) > now() - interval '1 day') >= 60 then
    raise exception 'RATE_LIMITED';
  end if;
end;
$$;
revoke execute on function public.jc_market_caps(uuid, text, uuid) from public, anon, authenticated;

-- Create (idempotent on p_id, made on the phone) or edit the caller's own open listing.
create function public.jc_market_save(p_id uuid, p_kind text, p_category text, p_title text, p_description text,
                                      p_price int, p_contact text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_user uuid; v_comm text; v_home uuid; l public.jc_market_listings%rowtype;
  v_title text := regexp_replace(jc_clean_line(p_title), ' {2,}', ' ', 'g');
  v_desc text := jc_clean_text(p_description);
  v_phone text;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_module_on(v_comm, 'marketplace');
  if p_id is null then raise exception 'BAD_FIELDS'; end if;
  if coalesce(p_kind, '') not in ('sale', 'free') then raise exception 'BAD_KIND'; end if;
  if coalesce(p_category, '') not in ('furniture_home', 'appliances', 'electronics', 'kids_baby', 'toys_games',
       'sports_outdoors', 'vehicles', 'tools_garden', 'building', 'party_events', 'clothing_books', 'other') then
    raise exception 'BAD_CATEGORY';
  end if;
  if v_title is null or char_length(v_title) not between 3 and 60 then raise exception 'BAD_TITLE'; end if;
  if v_desc is not null and char_length(v_desc) > 500 then raise exception 'BAD_DESCRIPTION'; end if;
  if (p_kind = 'sale') <> (p_price is not null) or (p_price is not null and p_price not between 1 and 1000000) then
    raise exception 'BAD_PRICE';
  end if;
  if nullif(trim(coalesce(p_contact, '')), '') is null then raise exception 'NUMBER_REQUIRED'; end if;
  v_phone := jc_market_phone(p_contact);
  if v_phone is null then raise exception 'BAD_NUMBER'; end if;

  -- review: the account lock first, so a double submit of one new p_id finds the first one's row and edits it
  perform pg_advisory_xact_lock(hashtext('jc_market:user'), hashtext(v_user::text));
  select * into l from jc_market_listings where id = p_id for update;
  if found then
    if l.community_id <> v_comm or l.poster is distinct from v_user then raise exception 'NOT_FOUND'; end if;
    if l.state <> 'open' then raise exception 'NOT_OPEN'; end if;
    update jc_market_listings
       set kind = p_kind, category = p_category, title = v_title, description = v_desc, price_aed = p_price,
           contact = v_phone, updated_at = now()
     where id = p_id;
    return jc_market_get(p_id);
  end if;

  if v_home is null then raise exception 'NO_HOME'; end if;
  perform jc_market_caps(v_user, v_comm, v_home);
  insert into jc_market_listings (id, community_id, poster, home_id, kind, category, title, description, price_aed,
                                  village_key, contact, expires_at)
  values (p_id, v_comm, v_user, v_home, p_kind, p_category, v_title, v_desc, p_price,
          (select h.village_key from jc_homes h where h.id = v_home), v_phone, now() + interval '90 days');
  return jc_market_get(p_id);
end;
$$;

-- "Still Available": clears a due check-in and restores a lapsed listing in one tap. Day 90 stays day 90.
create function public.jc_market_still(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; l public.jc_market_listings%rowtype;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_module_on(v_comm, 'marketplace');
  select * into l from jc_market_listings where id = p_id and community_id = v_comm and poster = v_user for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if l.state <> 'open' or l.expires_at <= now() then raise exception 'NOT_OPEN'; end if;
  update jc_market_listings set last_confirmed_at = now(), updated_at = now() where id = p_id;
  return jc_market_get(p_id);
end;
$$;

-- Relist an expired listing of mine: open again for 90 days with its photos; the number is asked again.
create function public.jc_market_relist(p_id uuid, p_contact text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; l public.jc_market_listings%rowtype; v_phone text;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_module_on(v_comm, 'marketplace');
  if nullif(trim(coalesce(p_contact, '')), '') is null then raise exception 'NUMBER_REQUIRED'; end if;
  v_phone := jc_market_phone(p_contact);
  if v_phone is null then raise exception 'BAD_NUMBER'; end if;
  if v_home is null then raise exception 'NO_HOME'; end if;
  perform pg_advisory_xact_lock(hashtext('jc_market:user'), hashtext(v_user::text));
  select * into l from jc_market_listings where id = p_id and community_id = v_comm and poster = v_user for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  -- a double tap: the first relist already opened it
  if l.state = 'open' and l.relisted_at > now() - interval '1 minute' then return jc_market_get(p_id); end if;
  -- expired (by the job, or past day 90 before it ran), not hidden, and its photos not yet gone (30 days)
  if not (l.state = 'expired' or (l.state = 'open' and l.expires_at <= now())) or l.hidden_at is not null
     or coalesce(l.closed_at, l.expires_at) <= now() - interval '30 days' then
    raise exception 'NOT_FOUND';
  end if;
  perform jc_market_caps(v_user, v_comm, v_home);
  update jc_market_listings
     set state = 'open', contact = v_phone, closed_at = null, closed_by = null, home_id = v_home,
         village_key = (select h.village_key from jc_homes h where h.id = v_home),
         expires_at = now() + interval '90 days', relisted_at = now(), last_confirmed_at = null,
         ended_seen_at = null, updated_at = now()
   where id = p_id;
  return jc_market_get(p_id);
end;
$$;

-- Dismiss the "has ended" card. Works with the module off (it only hides a card of my own).
create function public.jc_market_ended_dismiss(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  update jc_market_listings set ended_seen_at = coalesce(ended_seen_at, now())
   where id = p_id and community_id = v_comm and poster = v_user
     and (state = 'expired' or (state = 'open' and expires_at <= now()));   -- review: before the job has run too
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('id', p_id, 'dismissed', true);
end;
$$;

-- Sold / Given / Closed. Works with the module off: the poster can always withdraw their number. Again = no-op.
create function public.jc_market_close(p_id uuid, p_outcome text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; l public.jc_market_listings%rowtype;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  select * into l from jc_market_listings where id = p_id and community_id = v_comm and poster = v_user for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if coalesce(p_outcome, '') not in ('sold', 'given', 'closed')
     or (p_outcome = 'sold' and l.kind <> 'sale') or (p_outcome = 'given' and l.kind <> 'free') then
    raise exception 'BAD_OUTCOME';
  end if;
  if l.state <> 'open' then return jsonb_build_object('id', l.id, 'state', l.state); end if;
  update jc_market_listings
     set state = p_outcome, contact = null, closed_at = now(), closed_by = v_user, updated_at = now()
   where id = p_id;
  update jc_pet_photos set state = 'retired', retired_at = now()
   where listing_id = p_id and state in ('current', 'pending');
  return jsonb_build_object('id', p_id, 'state', p_outcome);
end;
$$;

-- Report a listing. One per account per listing (again = no new row). 3 different homes → hidden until an admin looks.
create function public.jc_market_report(p_id uuid, p_reason text, p_note text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; l public.jc_market_listings%rowtype; v_note text := jc_clean_text(p_note);
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_module_on(v_comm, 'marketplace');
  if coalesce(p_reason, '') not in ('banned', 'scam', 'offensive', 'wrong_info', 'other') then raise exception 'BAD_REASON'; end if;
  if v_note is not null and char_length(v_note) > 280 then raise exception 'BAD_NOTE'; end if;
  if v_home is null then raise exception 'NO_HOME'; end if;
  select * into l from jc_market_listings where id = p_id and community_id = v_comm for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if l.poster = v_user then raise exception 'OWN_LISTING'; end if;
  if not jc_market_visible(l) then raise exception 'NOT_FOUND'; end if;
  if exists (select 1 from jc_market_reports where listing_id = p_id and reporter = v_user) then
    return jsonb_build_object('id', p_id, 'reported', true);
  end if;
  perform pg_advisory_xact_lock(hashtext('jc_market:report'), hashtext(v_user::text));
  if (select count(*) from jc_market_reports where reporter = v_user and created_at > now() - interval '1 day') >= 10 then
    raise exception 'TOO_MANY_REPORTS';
  end if;
  insert into jc_market_reports (listing_id, community_id, reporter, reporter_home, reason, note)
  values (p_id, v_comm, v_user, v_home, p_reason, v_note);
  if (select count(distinct reporter_home) from jc_market_reports
       where listing_id = p_id and resolved_at is null and reporter_home is not null) >= 3 then
    update jc_market_listings set hidden_at = now(), hidden_by = null, hidden_reason = 'reports', updated_at = now()
     where id = p_id and hidden_at is null;
  end if;
  return jsonb_build_object('id', p_id, 'reported', true);
end;
$$;

-- photos: step 1 — a fresh path (15 minutes). Up to 4 current photos per listing.
create function public.jc_market_photo_begin(p_id uuid, p_ext text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; l public.jc_market_listings%rowtype; v_path text;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_module_on(v_comm, 'marketplace');
  if coalesce(p_ext, '') not in ('jpg', 'png', 'webp') then raise exception 'BAD_FIELDS'; end if;
  select * into l from jc_market_listings where id = p_id and community_id = v_comm and poster = v_user for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if l.state <> 'open' then raise exception 'NOT_OPEN'; end if;
  if (select count(*) from jc_pet_photos where listing_id = l.id and state = 'current') >= 4 then
    raise exception 'TOO_MANY_PHOTOS'; end if;
  if (select count(*) from jc_pet_photos where created_by = v_user and created_at > now() - interval '1 day') >= 20 then
    raise exception 'TOO_MANY_UPLOADS'; end if;
  update jc_pet_photos set state = 'retired', retired_at = now()
   where listing_id = l.id and state = 'pending' and created_by = v_user;
  v_path := v_comm || '/m/' || l.id || '/' || encode(extensions.gen_random_bytes(12), 'hex') || '.' || p_ext;
  insert into jc_pet_photos (path, community_id, listing_id, created_by) values (v_path, v_comm, l.id, v_user);
  return jsonb_build_object('bucket', 'pet-photos', 'path', v_path, 'expires_in_seconds', 900);
end;
$$;

-- step 3 — the uploaded object becomes one of the listing's photos
create function public.jc_market_photo_commit(p_id uuid, p_path text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; l public.jc_market_listings%rowtype; ph public.jc_pet_photos%rowtype;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_module_on(v_comm, 'marketplace');
  select * into l from jc_market_listings where id = p_id and community_id = v_comm and poster = v_user for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if l.state <> 'open' then raise exception 'NOT_OPEN'; end if;
  select * into ph from jc_pet_photos where path = p_path and listing_id = l.id and state = 'pending' and created_by = v_user;
  if not found then raise exception 'NO_PENDING_PHOTO'; end if;
  if ph.created_at <= now() - interval '15 minutes' then raise exception 'PHOTO_EXPIRED'; end if;
  if (select count(*) from jc_pet_photos where listing_id = l.id and state = 'current') >= 4 then
    raise exception 'TOO_MANY_PHOTOS'; end if;
  if not exists (select 1 from storage.objects o
                  where o.bucket_id = 'pet-photos' and o.name = ph.path
                    and (o.metadata ->> 'size') is not null
                    and o.metadata ->> 'mimetype' in ('image/jpeg', 'image/png', 'image/webp')) then
    raise exception 'PHOTO_MISSING';
  end if;
  update jc_pet_photos set state = 'current' where path = ph.path;
  return jc_market_get(p_id);
end;
$$;

create function public.jc_market_photo_remove(p_path text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; v_id uuid;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_module_on(v_comm, 'marketplace');
  select l.id into v_id from jc_pet_photos ph join jc_market_listings l on l.id = ph.listing_id
   where ph.path = p_path and ph.state = 'current' and l.community_id = v_comm and l.poster = v_user
   for update of ph;
  if not found then raise exception 'NOT_FOUND'; end if;
  update jc_pet_photos set state = 'retired', retired_at = now() where path = p_path;
  return jc_market_get(v_id);
end;
$$;

-- The one "for you" read (Mine's cards, today's Commons-home line, Commons home v2 later). Buy & Sell and Borrow
-- are kept apart (A6). MK-a fills `sell`; MK-d fills `borrow` (keys only ever added). An area whose module is off
-- returns empty lists. The caller's own items only, at most 10 per list.
create function public.jc_market_for_me() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; v_on boolean;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  v_on := coalesce((select (modules -> 'marketplace' ->> 'enabled')::boolean from jc_communities where id = v_comm), false);
  return jsonb_build_object(
    'sell', jsonb_build_object(
      'checkin', case when not v_on then '[]'::jsonb else coalesce((
        select jsonb_agg(x order by d, i) from (
          select jsonb_build_object('listing', l.id, 'title', l.title, 'kind', l.kind,
                   'due_at', coalesce(l.last_confirmed_at, l.relisted_at, l.created_at) + interval '15 days',
                   'lapsed', now() >= coalesce(l.last_confirmed_at, l.relisted_at, l.created_at) + interval '22 days') x,
                 coalesce(l.last_confirmed_at, l.relisted_at, l.created_at) d, l.id i
            from jc_market_listings l
           where l.community_id = v_comm and l.poster = v_user and l.state = 'open' and l.hidden_at is null
             and now() < l.expires_at
             and now() >= coalesce(l.last_confirmed_at, l.relisted_at, l.created_at) + interval '15 days'
           order by d, i limit 10) q), '[]'::jsonb) end,
      'ended', case when not v_on then '[]'::jsonb else coalesce((
        select jsonb_agg(x order by e desc, i) from (
          select jsonb_build_object('listing', l.id, 'title', l.title, 'kind', l.kind,
                   'ended_at', coalesce(l.closed_at, l.expires_at)) x,
                 coalesce(l.closed_at, l.expires_at) e, l.id i
            from jc_market_listings l
           where l.community_id = v_comm and l.poster = v_user and l.ended_seen_at is null and l.hidden_at is null
             and (l.state = 'expired' or (l.state = 'open' and l.expires_at <= now()))
           order by e desc, i limit 10) q), '[]'::jsonb) end),
    'borrow', jsonb_build_object('borrowed', '[]'::jsonb, 'to_answer', '[]'::jsonb,
                                 'still_lending', '[]'::jsonb, 'lapsed_requests', '[]'::jsonb));
end;
$$;

-- ---------- 6. admin RPCs (Marketplace admins + community admins) ----------
create function public.jc_admin_market_queue(p_show text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp      -- VOLATILE: jc_assert_admin writes (G20)
as $$
declare v_comm text;
begin
  v_comm := jc_assert_admin('marketplace');
  if coalesce(p_show, '') not in ('reported', 'hidden') then raise exception 'BAD_FILTER'; end if;
  return coalesce((
    select jsonb_agg(x order by n desc, last desc, i) from (
      select jc_market_card(l, false) || jsonb_strip_nulls(jsonb_build_object(
               'state', l.state, 'hidden', l.hidden_at is not null, 'hidden_reason', l.hidden_reason,
               'description', l.description, 'photos', jc_market_photos(l.id),
               'reports', (select count(*) from jc_market_reports r where r.listing_id = l.id and r.resolved_at is null),
               'reasons', (select jsonb_object_agg(reason, c) from (
                             select r.reason, count(*) c from jc_market_reports r
                              where r.listing_id = l.id and r.resolved_at is null group by r.reason) z),
               'notes', (select jsonb_agg(r.note order by r.created_at) from jc_market_reports r
                          where r.listing_id = l.id and r.resolved_at is null and r.note is not null),
               'poster', jsonb_build_object(
                  'name', (select a.display_name from jc_accounts a where a.user_id = l.poster),
                  'email_masked', (select jc_mask_email(u.email) from auth.users u where u.id = l.poster),
                  'home', (select jsonb_build_object('village', h.village_key, 'type', h.home_type,
                                                     'building', h.building, 'number', h.number_raw)
                             from jc_homes h where h.id = l.home_id)))) x,
             (select count(*) from jc_market_reports r where r.listing_id = l.id and r.resolved_at is null) n,
             (select max(r.created_at) from jc_market_reports r where r.listing_id = l.id) last, l.id i
        from jc_market_listings l
       where l.community_id = v_comm and l.state = 'open'
         and case when p_show = 'hidden' then l.hidden_at is not null
                  else exists (select 1 from jc_market_reports r where r.listing_id = l.id and r.resolved_at is null) end
      ) q), '[]'::jsonb);
end;
$$;

-- hide + remove share the caps: 20 / h per admin, 60 / h per community (counted from the admin log)
create function public.jc_market_mod_caps(p_comm text) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  perform pg_advisory_xact_lock(hashtext('jc_market:mod'), hashtext(p_comm));
  if (select count(*) from jc_admin_log where community_id = p_comm and actor = auth.uid()
        and action in ('market_hide', 'market_remove') and at > now() - interval '1 hour') >= 20
     or (select count(*) from jc_admin_log where community_id = p_comm
        and action in ('market_hide', 'market_remove') and at > now() - interval '1 hour') >= 60 then
    raise exception 'RATE_LIMITED';
  end if;
end;
$$;
revoke execute on function public.jc_market_mod_caps(text) from public, anon, authenticated;

create function public.jc_admin_market_hide(p_id uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; l public.jc_market_listings%rowtype;
begin
  v_comm := jc_assert_admin('marketplace');
  if nullif(trim(coalesce(p_reason, '')), '') is null then raise exception 'REASON_REQUIRED'; end if;
  if p_reason not in ('banned', 'scam', 'offensive', 'wrong_info', 'other') then raise exception 'BAD_REASON'; end if;
  select * into l from jc_market_listings where id = p_id and community_id = v_comm for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if l.state <> 'open' then raise exception 'NOT_OPEN'; end if;
  perform jc_market_mod_caps(v_comm);
  update jc_market_listings set hidden_at = now(), hidden_by = auth.uid(), hidden_reason = p_reason, updated_at = now()
   where id = p_id;
  update jc_market_reports set resolved_at = now(), resolution = 'hidden' where listing_id = p_id and resolved_at is null;
  perform jc_admin_log_add(v_comm, 'market_hide', jsonb_build_object('listing', p_id, 'reason', p_reason));
  return jsonb_build_object('id', p_id, 'hidden', true);
end;
$$;

create function public.jc_admin_market_unhide(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; l public.jc_market_listings%rowtype;
begin
  v_comm := jc_assert_admin('marketplace');
  select * into l from jc_market_listings where id = p_id and community_id = v_comm for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if l.state <> 'open' or l.hidden_at is null then raise exception 'NOT_HIDDEN'; end if;
  update jc_market_listings set hidden_at = null, hidden_by = null, hidden_reason = null, updated_at = now() where id = p_id;
  update jc_market_reports set resolved_at = now(), resolution = 'dismissed' where listing_id = p_id and resolved_at is null;
  perform jc_admin_log_add(v_comm, 'market_unhide', jsonb_build_object('listing', p_id));
  return jsonb_build_object('id', p_id, 'hidden', false);
end;
$$;

create function public.jc_admin_market_remove(p_id uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; l public.jc_market_listings%rowtype;
begin
  v_comm := jc_assert_admin('marketplace');
  if nullif(trim(coalesce(p_reason, '')), '') is null then raise exception 'REASON_REQUIRED'; end if;
  if p_reason not in ('banned', 'scam', 'offensive', 'wrong_info', 'other') then raise exception 'BAD_REASON'; end if;
  select * into l from jc_market_listings where id = p_id and community_id = v_comm for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if l.state <> 'open' then raise exception 'NOT_OPEN'; end if;
  perform jc_market_mod_caps(v_comm);
  update jc_market_listings
     set state = 'removed', contact = null, closed_at = now(), closed_by = auth.uid(), updated_at = now()
   where id = p_id;
  update jc_pet_photos set state = 'retired', retired_at = now() where listing_id = p_id and state in ('current', 'pending');
  update jc_market_reports set resolved_at = now(), resolution = 'removed' where listing_id = p_id and resolved_at is null;
  perform jc_admin_log_add(v_comm, 'market_remove', jsonb_build_object('listing', p_id, 'reason', p_reason));
  return jsonb_build_object('id', p_id, 'state', 'removed');
end;
$$;

-- "Keep it up": open reports dismissed; an automatic (3-homes) hide is lifted, an admin's hide stays.
create function public.jc_admin_market_dismiss(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; l public.jc_market_listings%rowtype;
begin
  v_comm := jc_assert_admin('marketplace');
  select * into l from jc_market_listings where id = p_id and community_id = v_comm for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  update jc_market_reports set resolved_at = now(), resolution = 'dismissed' where listing_id = p_id and resolved_at is null;
  update jc_market_listings set hidden_at = null, hidden_by = null, hidden_reason = null, updated_at = now()
   where id = p_id and hidden_reason = 'reports';
  perform jc_admin_log_add(v_comm, 'market_dismiss', jsonb_build_object('listing', p_id));
  return jsonb_build_object('id', p_id, 'dismissed', true);
end;
$$;

-- ---------- 7. nightly job ----------
create function public.jc_market_retention() returns int
language plpgsql security definer set search_path = public, pg_temp
as $$
declare n int := 0; k int;
begin
  -- 1. day 90: expired; the number goes, the photos stay (poster-only) for Relist
  update jc_market_listings set state = 'expired', contact = null, closed_at = expires_at, updated_at = now()
   where state = 'open' and expires_at <= now();
  get diagnostics k = row_count; n := n + k;
  -- 2. the poster is gone, left the community or has no home in it: closed, number and photos gone
  update jc_market_listings l set state = 'closed', contact = null, closed_at = now(), updated_at = now()
   where l.state = 'open'
     and (l.poster is null
          or not exists (select 1 from jc_home_members m where m.user_id = l.poster and m.community_id = l.community_id));
  get diagnostics k = row_count; n := n + k;
  update jc_pet_photos ph set state = 'retired', retired_at = now()
    from jc_market_listings l
   where ph.listing_id = l.id and ph.state in ('current', 'pending')
     and (l.state in ('sold', 'given', 'closed', 'removed')
          or (l.state = 'expired'
              and (l.closed_at < now() - interval '30 days' or l.poster is null
                   or not exists (select 1 from jc_home_members m where m.user_id = l.poster and m.community_id = l.community_id))));
  -- 3. ended more than 30 days ago: deleted once every photo of it is purged (purged ledger rows go first)
  delete from jc_pet_photos ph using jc_market_listings l
   where ph.listing_id = l.id and ph.purged_at is not null
     and l.state <> 'open' and l.closed_at < now() - interval '30 days';
  delete from jc_market_listings l
   where l.state <> 'open' and l.closed_at < now() - interval '30 days'
     and not exists (select 1 from jc_pet_photos ph where ph.listing_id = l.id);
  get diagnostics k = row_count; n := n + k;
  insert into jc_maintenance_log (job, affected) values ('market_purge', n);
  return n;
exception when others then
  insert into jc_maintenance_log (job, affected, error) values ('market_purge', 0, left(sqlerrm, 500));
  return 0;
end;
$$;
revoke execute on function public.jc_market_retention() from public, anon, authenticated;
select cron.schedule('jc-market-purge', '40 3 * * *', 'select public.jc_market_retention()');

CREATE OR REPLACE FUNCTION public.jc_maintenance_status()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select jsonb_object_agg(j.job, jsonb_build_object(
           'last_at', l.at, 'affected', l.affected, 'error', l.error,
           'stale', l.at is not null and l.at < now() - interval '36 hours',
           'never_run', l.at is null))
    from (values ('orphan_users'), ('photo_purge'), ('pets_purge'), ('market_purge')) j(job)   -- MK: + market_purge
    left join lateral (select at, affected, error from jc_maintenance_log m
                        where m.job = j.job order by at desc, id desc limit 1) l on true;
$function$;

-- ---------- 8. platform: switch, name, photo rules ----------
CREATE OR REPLACE FUNCTION public.jc_admin_module_set(p_module text, p_on boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_comm text;
  v_mods jsonb;
begin
  v_comm := jc_assert_admin('community');
  if p_module is null or p_module not in ('events', 'bookings', 'pets', 'cats', 'community', 'marketplace') then   -- R6a: + community; MK: + marketplace
    raise exception 'BAD_MODULE';
  end if;
  if p_on is null then raise exception 'BAD_VALUE'; end if;

  -- one statement: the row lock and the read-modify-write can't interleave with another admin's switch
  update jc_communities
     set modules = jsonb_set(modules, array[p_module],
                             (case when jsonb_typeof(modules -> p_module) = 'object' then modules -> p_module
                                   else '{}'::jsonb end) || jsonb_build_object('enabled', p_on))
   where id = v_comm
     and coalesce((modules -> p_module ->> 'enabled') = 'true', false) is distinct from p_on   -- missing / odd = off, no cast error
  returning modules into v_mods;

  if found then
    perform jc_admin_log_add(v_comm, 'module_set', jsonb_build_object('module', p_module, 'on', p_on));
    return v_mods;
  end if;
  return (select modules from jc_communities where id = v_comm);   -- already in that state: nothing to do
end;
$function$;

CREATE OR REPLACE FUNCTION public.jc_admin_module_label_set(p_module text, p_name_en text, p_name_ar text, p_title_en text, p_title_ar text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  c_lat  constant text := 'A-Za-z0-9À-ÖØ-öø-ɏ';
  c_ara  constant text := 'ء-غف-ي0-9٠-٩';
  c_builtin constant jsonb := '{"events": ["Events", "الفعاليات"], "bookings": ["Bookings", "Courts", "الحجوزات", "الملاعب"],
    "pets": ["Pets", "الحيوانات الأليفة"], "cats": ["Cats", "القطط"], "community": ["The Community", "Community", "المجتمع"],
    "marketplace": ["Marketplace", "Market", "السوق"]}';   -- MK
  c_fixed constant text[] := array['Commons', 'Home', 'My Home', 'Admin', 'Organizer', 'Organizer Tools', 'Sign In',
    'Account', 'Settings', 'Help', 'Back', 'كومنز', 'الرئيسية', 'منزلي', 'الإدارة', 'التنظيم', 'أدوات المنظمين',
    'تسجيل الدخول', 'حسابي', 'الإعدادات', 'مساعدة', 'رجوع'];
  v_comm text;
  v_ne text := regexp_replace(jc_clean_line(p_name_en), ' {2,}', ' ', 'g');
  v_na text := regexp_replace(jc_clean_line(p_name_ar), ' {2,}', ' ', 'g');
  v_te text := regexp_replace(jc_clean_line(p_title_en), ' {2,}', ' ', 'g');
  v_ta text := regexp_replace(jc_clean_line(p_title_ar), ' {2,}', ' ', 'g');
  v_reserved text[];
  v_labels jsonb; v_entry jsonb;
begin
  v_comm := jc_assert_admin('community');
  if p_module is null or p_module not in ('events', 'bookings', 'pets', 'cats', 'community', 'marketplace') then   -- CC-1: + cats; MK: + marketplace
    raise exception 'BAD_MODULE';
  end if;
  if (v_ne is null) <> (v_na is null) then raise exception 'NAME_BOTH'; end if;
  if coalesce(char_length(v_ne), 0) > 14 or coalesce(char_length(v_na), 0) > 18
     or coalesce(char_length(v_te), 0) > 40 or coalesce(char_length(v_ta), 0) > 40 then
    raise exception 'TOO_LONG';
  end if;
  if v_ne !~ ('^[' || c_lat || '][' || c_lat || ' &''/.-]*$')
     or v_na !~ ('^[' || c_ara || '][' || c_ara || ' &''/.-]*$')
     or v_te !~ ('^[' || c_lat || '][' || c_lat || ' &''/.,:!?()-]*$')
     or v_ta !~ ('^[' || c_ara || c_lat || '][' || c_ara || c_lat || ' &''/.,:!?()،؟-]*$') then
    raise exception 'BAD_CHARS';
  end if;

  if v_ne is not null then
    select array_agg(lower(replace(x, ' ', ''))) into v_reserved
      from (select unnest(c_fixed) as x
            union all
            select jsonb_array_elements_text(b.value) from jsonb_each(c_builtin) b where b.key <> p_module) r;
    if lower(replace(v_ne, ' ', '')) = any(v_reserved) or lower(replace(v_na, ' ', '')) = any(v_reserved) then
      raise exception 'RESERVED_NAME';
    end if;
  end if;

  -- the lock must stay BEFORE the NAME_TAKEN read (two admins naming two modules alike serialize here)
  select module_labels into v_labels from jc_communities where id = v_comm for update;

  if v_ne is not null and exists (
       select 1 from jsonb_each(v_labels) e
        where e.key <> p_module
          and (lower(replace(e.value #>> '{name,en}', ' ', '')) = lower(replace(v_ne, ' ', ''))
               or replace(e.value #>> '{name,ar}', ' ', '') = replace(v_na, ' ', ''))) then
    raise exception 'NAME_TAKEN';
  end if;

  v_entry := jsonb_strip_nulls(jsonb_build_object(
    'name',  case when v_ne is not null then jsonb_build_object('en', v_ne, 'ar', v_na) end,
    'title', case when v_te is not null or v_ta is not null
                  then jsonb_strip_nulls(jsonb_build_object('en', v_te, 'ar', v_ta)) end));

  if v_entry = '{}'::jsonb then v_labels := v_labels - p_module;          -- reset to the built-in labels
  else v_labels := jsonb_set(v_labels, array[p_module], v_entry); end if;

  update jc_communities set module_labels = v_labels where id = v_comm;
  -- never the text; a short fingerprint makes a change traceable (security L2, as pets_group_set)
  perform jc_admin_log_add(v_comm, 'module_label_set',
    jsonb_strip_nulls(jsonb_build_object('module', p_module, 'reset', v_entry = '{}'::jsonb,
                       'ref', case when v_entry <> '{}'::jsonb then left(md5(v_entry::text), 8) end)));
  return v_labels;
end;
$function$;

CREATE OR REPLACE FUNCTION jc_private.pet_photo_can_read(p_name text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select exists (
    select 1 from public.jc_pets p
      join public.jc_accounts a on a.user_id = auth.uid() and a.community_id = p.community_id
      join public.jc_communities c on c.id = p.community_id
     where p.status = 'active'
       and coalesce((c.modules -> 'pets' ->> 'enabled')::boolean, false)
       and (p.photo_path = p_name
            or (p.pending_photo_path = p_name and p.pending_photo_by = auth.uid())))
  -- PHOTOS: a report's photo — its reporter or this community's queue holders; a pending one — its uploader
  -- CC-7d: Cats only — the reporter + Cats coordinators / community admins while Cats is on (Pets admins' transition
  -- branch from CC-7a removed with Organizer Tools' Reported strays)
  or exists (
    select 1 from public.jc_stray_reports r
      join public.jc_accounts a on a.user_id = auth.uid() and a.community_id = r.community_id
      join public.jc_communities c on c.id = r.community_id
     where coalesce((c.modules -> 'cats' ->> 'enabled')::boolean, false)
       -- organizers: only while the reporter is still a member (security 1b M2). Community isolation of the admin
       -- branch rests on the join above: jc_accounts.user_id is the PK (one community per account) and grants are
       -- tied to that account — jc_admin_has has no community check of its own (security 1b L1).
       and ((r.photo_path = p_name
             and (r.reporter = auth.uid()
                  or (public.jc_admin_has('cats')
                      and exists (select 1 from public.jc_accounts ra
                                   where ra.user_id = r.reporter and ra.community_id = r.community_id))))
            or (r.pending_photo_path = p_name and r.pending_photo_by = auth.uid())))
  -- CC-3: a cat's current photo — any member of its community while Cats is on (photos are in the resident view);
  -- a pending one — its uploader only
  or exists (
    select 1 from public.jc_pet_photos ph
      join public.jc_cats k on k.id = ph.cat_id
      join public.jc_accounts a on a.user_id = auth.uid() and a.community_id = k.community_id
      join public.jc_communities c on c.id = k.community_id
     where ph.path = p_name
       and coalesce((c.modules -> 'cats' ->> 'enabled')::boolean, false)
       and (ph.state = 'current' or (ph.state = 'pending' and ph.created_by = auth.uid())))
  -- MK: a listing's photo — its poster (also while expired, for Relist), members while the listing is visible,
  -- Marketplace / community admins of its community (to judge a report); a pending one — its uploader only
  or exists (
    select 1 from public.jc_pet_photos ph
      join public.jc_market_listings l on l.id = ph.listing_id
      join public.jc_accounts a on a.user_id = auth.uid() and a.community_id = l.community_id
     where ph.path = p_name
       and ((ph.state = 'pending' and ph.created_by = auth.uid())
            or (ph.state = 'current'
                and (l.poster = auth.uid()
                     or (public.jc_market_visible(l)
                         and exists (select 1 from public.jc_home_members hm                  -- review: not a removed member
                                      where hm.user_id = auth.uid() and hm.community_id = l.community_id))
                     or (l.state = 'open' and public.jc_admin_has('marketplace'))))));
$function$;

CREATE OR REPLACE FUNCTION jc_private.pet_photo_can_write(p_name text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select exists (
    select 1 from public.jc_pets p
      join public.jc_communities c on c.id = p.community_id
     where p.pending_photo_path = p_name and p.pending_photo_by = auth.uid()
       and p.pending_photo_at > now() - interval '15 minutes' and p.status = 'active'
       and coalesce((c.modules -> 'pets' ->> 'enabled')::boolean, false)
       and p.kind = 'owned'                                                       -- CC-7d: strays left Pets
       and exists (select 1 from public.jc_home_members m where m.user_id = auth.uid() and m.home_id = p.home_id))
  -- PHOTOS: the reporter's own pending upload on their own open report (CC-7a: while Cats is on)
  or exists (
    select 1 from public.jc_stray_reports r
      join public.jc_communities c on c.id = r.community_id
     where r.pending_photo_path = p_name and r.pending_photo_by = auth.uid() and r.reporter = auth.uid()
       and r.pending_photo_at > now() - interval '15 minutes' and r.state = 'open'
       and coalesce((c.modules -> 'cats' ->> 'enabled')::boolean, false))
  -- CC-3: a cat photo — the coordinator who began it, within 15 minutes, on a cat of their own community, Cats on
  or exists (
    select 1 from public.jc_pet_photos ph
      join public.jc_cats k on k.id = ph.cat_id
      join public.jc_accounts a on a.user_id = auth.uid() and a.community_id = k.community_id
      join public.jc_communities c on c.id = k.community_id
     where ph.path = p_name and ph.state = 'pending' and ph.created_by = auth.uid()
       and ph.created_at > now() - interval '15 minutes' and k.merged_into is null
       and coalesce((c.modules -> 'cats' ->> 'enabled')::boolean, false)
       and public.jc_admin_has('cats'))
  -- MK: a listing photo — its poster, within 15 minutes of begin, on their own open listing, Buy & Sell on
  or exists (
    select 1 from public.jc_pet_photos ph
      join public.jc_market_listings l on l.id = ph.listing_id
      join public.jc_communities c on c.id = l.community_id
     where ph.path = p_name and ph.state = 'pending' and ph.created_by = auth.uid() and l.poster = auth.uid()
       and ph.created_at > now() - interval '15 minutes' and l.state = 'open'
       and coalesce((c.modules -> 'marketplace' ->> 'enabled')::boolean, false));
$function$;

-- ---------- 9. grants ----------
revoke execute on function public.jc_market_list(text, boolean), public.jc_market_get(uuid),
  public.jc_market_save(uuid, text, text, text, text, int, text), public.jc_market_still(uuid),
  public.jc_market_relist(uuid, text), public.jc_market_ended_dismiss(uuid), public.jc_market_close(uuid, text),
  public.jc_market_report(uuid, text, text), public.jc_market_photo_begin(uuid, text),
  public.jc_market_photo_commit(uuid, text), public.jc_market_photo_remove(text), public.jc_market_for_me(),
  public.jc_admin_market_queue(text), public.jc_admin_market_hide(uuid, text), public.jc_admin_market_unhide(uuid),
  public.jc_admin_market_remove(uuid, text), public.jc_admin_market_dismiss(uuid)
  from public, anon;
grant execute on function public.jc_market_list(text, boolean), public.jc_market_get(uuid),
  public.jc_market_save(uuid, text, text, text, text, int, text), public.jc_market_still(uuid),
  public.jc_market_relist(uuid, text), public.jc_market_ended_dismiss(uuid), public.jc_market_close(uuid, text),
  public.jc_market_report(uuid, text, text), public.jc_market_photo_begin(uuid, text),
  public.jc_market_photo_commit(uuid, text), public.jc_market_photo_remove(text), public.jc_market_for_me(),
  public.jc_admin_market_queue(text), public.jc_admin_market_hide(uuid, text), public.jc_admin_market_unhide(uuid),
  public.jc_admin_market_remove(uuid, text), public.jc_admin_market_dismiss(uuid)
  to authenticated;
