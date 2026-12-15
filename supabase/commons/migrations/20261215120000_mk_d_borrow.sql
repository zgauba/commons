-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- MK-d — Marketplace, Borrow: database (contract docs/plans/MK-d-contract.md; plan docs/plans/MK-plan.md, all
-- decisions by Zeeshan 2026-12-14: D1–D9, A1–A6, C1, defaults).
--
-- New module `borrow` (its own switch, D2): a lending library inside the Marketplace page. A Borrow item is a
-- jc_market_listings row of kind 'borrow': no price, never expires, no Vehicles / Building (the CHECK written in MK-a
-- is live from here). The number is required while open (A1) and returned to nobody but the lender while it is Lent (A5).
--   jc_market_loans   RPC-only. The handshake (D4): a member asks ("I'm Borrowing This") → the lender Confirms (an
--                     optional return-by, today … +90 days) or Declines → Lent → the lender marks Returned → Available.
--                     The lender can also mark it Lent without naming anyone (no reminder). One active loan per item.
--                     The borrower's home is returned to that item's lender only, while asked / out. Deleted 30 days
--                     after return; declined / lent_elsewhere / withdrawn / lapsed after 7 days. A request that lost out
--                     to another (lent_elsewhere, Zeeshan 2026-12-15 "No wait") never starts the 7-day ask-again wait.
-- Lifetime (D3): every 6 months "Still lending this?" (lending_until); 14 days unanswered → hidden (decided by time on
--   every read), the job marks it paused 'unconfirmed'; paused 90 days → closed, number cleared, photos retired.
--   A request unanswered for 3 days lapses (A3): refused at Confirm by time, marked by the job, shown to the borrower.
-- Limits: 3 open requests per account and 10 per 24 h (TOO_MANY_REQUESTS); 5 waiting per item (ITEM_BUSY); 7 days
--   after a Decline (DECLINED_RECENTLY). Borrow items count against the MK-a listing caps and the 4-photo limit.
--
-- +8 authenticated fns: jc_market_lending_set, jc_market_borrow_request, jc_market_borrow_withdraw,
--   jc_market_request_seen, jc_market_loan_decide, jc_market_loan_lent, jc_market_loan_return_by,
--   jc_market_loan_returned. +4 internal (no grants): jc_market_flag, jc_market_home_label, jc_market_lent,
--   jc_market_return_by_ok.
-- Replaced (signatures unchanged; bodies = MK-a's file, which equals the LIVE definitions read 2026-12-15 — checked by
--   comparing pg_get_functiondef with 20261214200000 — + lines marked MK-d; the integrator re-reads them LIVE at apply):
--   jc_market_visible, jc_market_card, jc_market_list, jc_market_get, jc_market_save, jc_market_still,
--   jc_market_relist, jc_market_close, jc_market_report, jc_market_photo_begin, jc_market_photo_commit,
--   jc_market_photo_remove, jc_market_for_me, jc_admin_market_remove, jc_market_retention; shared (MK-shared-changes
--   §B): jc_admin_module_set (+ borrow), jc_admin_module_label_set (+ borrow: Borrow / Lending / استعارة),
--   jc_private.pet_photo_can_write (the listing branch follows the item's own switch). jc_private.pet_photo_can_read
--   needs no change: its listing branch calls jc_market_visible, which is kind-aware from here.
-- No module is switched on: `borrow` is off everywhere until an admin switches it on.
--
-- Rollback (pre-launch, test data only), in this order: (1) restore the 15 replaced MK-a bodies and the 3 shared ones
-- from 20261214200000; (2) drop the 12 new functions; (3) drop table jc_market_loans; (4) retire and purge
-- the photos of borrow rows, delete them, then drop constraints jc_market_listings_kind / _expiry / _lending /
-- _paused / _expired and columns lending_until, paused_at, paused_why, re-add the MK-a kind CHECK and
-- `expires_at set not null`; (5) remove the `borrow` key from jc_communities.modules / module_labels; (6) delete the
-- history row.

-- ---------- 1. listings: the borrow kind ----------
alter table public.jc_market_listings drop constraint jc_market_listings_kind_check;
alter table public.jc_market_listings alter column expires_at drop not null;
alter table public.jc_market_listings
  add column lending_until timestamptz,                -- borrow: "Still lending this?" is due from here (6 months)
  add column paused_at     timestamptz,                -- borrow: off the board (the lender paused it, or no answer)
  add column paused_why    text check (paused_why is null or paused_why in ('lender', 'unconfirmed')),
  add constraint jc_market_listings_kind    check (kind in ('sale', 'free', 'borrow')),
  add constraint jc_market_listings_expiry  check ((kind = 'borrow') = (expires_at is null)),        -- D3: never expires
  add constraint jc_market_listings_lending check ((kind = 'borrow') = (lending_until is not null)),
  add constraint jc_market_listings_paused  check ((paused_at is null) = (paused_why is null) and (paused_at is null or kind = 'borrow')),
  add constraint jc_market_listings_expired check (state <> 'expired' or kind <> 'borrow');

-- ---------- 2. loans ----------
create table public.jc_market_loans (
  id            uuid primary key,                      -- made on the phone (a request), or by the server (Mark as Lent)
  listing_id    uuid not null references public.jc_market_listings(id) on delete cascade,
  community_id  text not null references public.jc_communities(id),
  borrower      uuid references auth.users(id) on delete set null,      -- null: marked Lent without naming anyone
  borrower_home uuid,                                  -- shown to the lender only (its label), while asked / out
  state         text not null check (state in ('requested', 'declined', 'lent_elsewhere', 'withdrawn', 'lapsed', 'active', 'returned', 'ended')),
  return_by     date,                                  -- optional (D4); lender + borrower only
  requested_at  timestamptz not null default now(),
  decided_at    timestamptz,
  returned_at   timestamptz,
  seen_at       timestamptz                            -- the borrower dismissed a lapsed / declined notice
);
alter table public.jc_market_loans enable row level security;
revoke all on table public.jc_market_loans from public, anon, authenticated;
create unique index jc_market_loans_active    on public.jc_market_loans (listing_id) where state = 'active';
create unique index jc_market_loans_asked     on public.jc_market_loans (listing_id, borrower) where state = 'requested';
create index        jc_market_loans_borrower  on public.jc_market_loans (borrower, requested_at) where borrower is not null;
create index        jc_market_loans_listing   on public.jc_market_loans (listing_id, state);
create index        jc_market_loans_community on public.jc_market_loans (community_id);            -- db review L5: FK

-- ---------- 3. internal helpers (no grants) ----------
-- the switch a kind follows: sale / free → marketplace (Buy & Sell), borrow → borrow
create function public.jc_market_flag(p_kind text) returns text
language sql immutable set search_path = public, pg_temp
as $$ select case when p_kind = 'borrow' then 'borrow' else 'marketplace' end $$;
revoke execute on function public.jc_market_flag(text) from public, anon, authenticated;

-- a home's label parts (never a name): the client words it ("Villa 12")
create function public.jc_market_home_label(p_home uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp
as $$
  select jsonb_build_object('village', h.village_key, 'type', h.home_type, 'building', h.building, 'number', h.number_raw)
    from jc_homes h where h.id = p_home;
$$;
revoke execute on function public.jc_market_home_label(uuid) from public, anon, authenticated;

create function public.jc_market_lent(p_listing uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$ select exists (select 1 from jc_market_loans where listing_id = p_listing and state = 'active') $$;
revoke execute on function public.jc_market_lent(uuid) from public, anon, authenticated;

-- ---------- 4. replaced: visibility, card ----------
-- Visible to members (not to the poster's own view): open, not hidden, the poster still a member with a home in the
-- listing's community, the kind's switch on; sale / free before day 90 and before the check-in lapse (anchor + 22
-- days); borrow not paused and before the 6-monthly lapse (lending_until + 14 days). A Lent item stays visible.
create or replace function public.jc_market_visible(l public.jc_market_listings) returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select l.state = 'open' and l.hidden_at is null and l.poster is not null
     and (case when l.kind = 'borrow'                                                                     -- MK-d
               then l.paused_at is null and now() < l.lending_until + interval '14 days'                 -- MK-d
               else now() < l.expires_at
                    and now() < coalesce(l.last_confirmed_at, l.relisted_at, l.created_at) + interval '22 days' end)
     and exists (select 1 from jc_home_members m where m.user_id = l.poster and m.community_id = l.community_id)
     and coalesce((select (c.modules -> jc_market_flag(l.kind) ->> 'enabled')::boolean from jc_communities c   -- MK-d
                    where c.id = l.community_id), false);
$$;

-- One card. p_owner true = the poster's own view (state, check-in, expiry; MK-d: lending check, pause, the loan).
-- Never the number, never a name. MK-d: `lent` for a Borrow item, to everyone.
create or replace function public.jc_market_card(l public.jc_market_listings, p_owner boolean) returns jsonb
language sql stable security definer set search_path = public, pg_temp
as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'id', l.id, 'kind', l.kind, 'category', l.category, 'title', l.title, 'price', l.price_aed,
    'village', l.village_key,
    'photo', (select ph.path from jc_pet_photos ph where ph.listing_id = l.id and ph.state = 'current'
               order by ph.created_at, ph.path limit 1),
    'listed_at', coalesce(l.relisted_at, l.created_at), 'last_confirmed_at', l.last_confirmed_at,
    'lent', case when l.kind = 'borrow' and l.state = 'open' then jc_market_lent(l.id) end,          -- MK-d
    'mine', p_owner))
  || case when p_owner then jsonb_strip_nulls(jsonb_build_object(
       'state', l.state, 'hidden', l.hidden_at is not null, 'hidden_reason', l.hidden_reason,
       'expires_at', l.expires_at, 'ended_at', case when l.state <> 'open' then l.closed_at end,
       'checkin_due', l.state = 'open' and l.kind <> 'borrow'                                            -- MK-d: sell only
                      and now() >= coalesce(l.last_confirmed_at, l.relisted_at, l.created_at) + interval '15 days',
       'checkin_lapsed', l.state = 'open' and l.kind <> 'borrow'
                      and now() >= coalesce(l.last_confirmed_at, l.relisted_at, l.created_at) + interval '22 days',
       -- MK-d: Borrow — the 6-monthly check, a pause, the loan out (the borrower's home label, never a name)
       'lending_due', case when l.kind = 'borrow' and l.state = 'open' then now() >= l.lending_until end,
       'lending_lapsed', case when l.kind = 'borrow' and l.state = 'open'
                             then now() >= l.lending_until + interval '14 days' or l.paused_why = 'unconfirmed' end,
       'paused', case when l.kind = 'borrow' and l.state = 'open' then l.paused_at is not null end,
       'paused_why', l.paused_why,
       'loan', (select jsonb_strip_nulls(jsonb_build_object('id', lo.id, 'home', jc_market_home_label(lo.borrower_home),
                                                            'return_by', lo.return_by, 'since', lo.decided_at))
                  from jc_market_loans lo where lo.listing_id = l.id and lo.state = 'active')))
     else '{}'::jsonb end;
$$;

-- ---------- 5. replaced: resident RPCs ----------
-- p_kind 'sell' = For sale + Free, 'borrow' = Borrow (MK-d). p_mine: the caller's own listings of every kind whose
-- switch is on, every state, ended ones for 30 days.
create or replace function public.jc_market_list(p_kind text, p_mine boolean) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; v_mods jsonb;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  if coalesce(p_kind, '') not in ('sell', 'borrow') then raise exception 'BAD_KIND'; end if;             -- MK-d
  select modules into v_mods from jc_communities where id = v_comm;
  if coalesce(p_mine, false) then
    -- MK-d: Mine works while either switch is on and holds the kinds whose switch is on
    if not (coalesce((v_mods -> 'marketplace' ->> 'enabled')::boolean, false)
            or coalesce((v_mods -> 'borrow' ->> 'enabled')::boolean, false)) then raise exception 'MODULE_OFF'; end if;
    return coalesce((select jsonb_agg(jc_market_card(l, true) order by coalesce(l.relisted_at, l.created_at) desc, l.id)
                       from jc_market_listings l
                      where l.community_id = v_comm and l.poster = v_user
                        and coalesce((v_mods -> jc_market_flag(l.kind) ->> 'enabled')::boolean, false)
                        and (l.state = 'open' or l.closed_at > now() - interval '30 days')), '[]'::jsonb);
  end if;
  perform jc_module_on(v_comm, case when p_kind = 'borrow' then 'borrow' else 'marketplace' end);       -- MK-d
  if v_home is null then raise exception 'NO_HOME'; end if;   -- review: a removed member
  return coalesce((select jsonb_agg(c order by o desc, i)
                     from (select jc_market_card(l, l.poster = v_user) c, coalesce(l.relisted_at, l.created_at) o, l.id i
                             from jc_market_listings l
                            where l.community_id = v_comm and l.state = 'open' and jc_market_visible(l)
                              and (case when p_kind = 'borrow' then l.kind = 'borrow' else l.kind <> 'borrow' end)   -- MK-d
                            order by coalesce(l.relisted_at, l.created_at) desc, l.id
                            limit 200) q), '[]'::jsonb);
end;
$$;

-- One listing. The number only while it is visible (the poster always sees their own) — MK-d: and, for a Borrow item,
-- not while it is Lent unless you are the lender (A5). The poster's home label, never their name or email.
-- MK-d: the lender gets the waiting requests and the loan out (the borrower's home label only); anyone else gets their
-- own request / loan on it (`my_request`).
create or replace function public.jc_market_get(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; l public.jc_market_listings%rowtype; v_own boolean; v_vis boolean;
        v_lent boolean;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  select * into l from jc_market_listings where id = p_id and community_id = v_comm;
  if not found then                                                  -- MK-d: a missing id is NOT_FOUND while either
    if not coalesce((select (c.modules -> 'marketplace' ->> 'enabled')::boolean           -- switch is on, else MODULE_OFF
                            or (c.modules -> 'borrow' ->> 'enabled')::boolean
                       from jc_communities c where c.id = v_comm), false) then raise exception 'MODULE_OFF'; end if;
    raise exception 'NOT_FOUND';
  end if;
  perform jc_module_on(v_comm, jc_market_flag(l.kind));                                                -- MK-d
  v_own := l.poster = v_user;
  v_vis := jc_market_visible(l);
  if not v_own and not v_vis then raise exception 'NOT_FOUND'; end if;
  if not v_own and v_home is null then raise exception 'NO_HOME'; end if;   -- review: a removed member reads nothing
  v_lent := l.kind = 'borrow' and jc_market_lent(l.id);                                                -- MK-d
  return jc_market_card(l, v_own) || jsonb_strip_nulls(jsonb_build_object(
    'description', l.description,
    'photos', jc_market_photos(l.id),
    'home', jc_market_home_label(l.home_id),
    'contact', case when v_vis and (v_own or not v_lent) then l.contact end,   -- MK-d: not while Lent (A5); off the
                                                                               -- board = no number, the poster's view too (MK-a row 2)
    'reported_by_me', case when not v_own then exists (select 1 from jc_market_reports r
                                                         where r.listing_id = l.id and r.reporter = v_user) end,
    'can_relist', case when v_own and l.kind <> 'borrow' then (l.state = 'expired' or (l.state = 'open' and l.expires_at <= now()))
                                       and l.hidden_at is null
                                       and coalesce(l.closed_at, l.expires_at) > now() - interval '30 days' end,
    -- MK-d: the lender's view — waiting requests (not yet lapsed) with the asker's home only
    'requests', case when v_own and l.kind = 'borrow' then coalesce((
        select jsonb_agg(jsonb_build_object('id', lo.id, 'home', jc_market_home_label(lo.borrower_home),
                                            'requested_at', lo.requested_at) order by lo.requested_at, lo.id)
          from jc_market_loans lo
         where lo.listing_id = l.id and lo.state = 'requested' and lo.borrower is not null
           and lo.requested_at > now() - interval '3 days'), '[]'::jsonb) end,
    -- MK-d: anyone else — their own request / loan on it (a Decline is shown for 7 days)
    'my_request', case when not v_own and l.kind = 'borrow' then (
        select jsonb_strip_nulls(jsonb_build_object('id', lo.id,
                 'state', case when lo.state = 'requested' and lo.requested_at <= now() - interval '3 days' then 'lapsed'
                               else lo.state end,
                 'requested_at', lo.requested_at, 'return_by', case when lo.state = 'active' then lo.return_by end))
          from jc_market_loans lo
         where lo.listing_id = l.id and lo.borrower = v_user
           and (lo.state in ('requested', 'active')
                or (lo.state in ('declined', 'lent_elsewhere', 'lapsed') and coalesce(lo.decided_at, lo.requested_at) > now() - interval '7 days'))
         order by lo.state in ('requested', 'active') desc, lo.requested_at desc, lo.id limit 1) end));   -- a live one first
end;
$$;

-- Create (idempotent on p_id, made on the phone) or edit the caller's own open listing. MK-d: kind 'borrow' — no
-- price, never Vehicles / Building, never expires (asked every 6 months instead); a listing keeps its area.
create or replace function public.jc_market_save(p_id uuid, p_kind text, p_category text, p_title text, p_description text,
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
  if coalesce(p_kind, '') not in ('sale', 'free', 'borrow') then raise exception 'BAD_KIND'; end if;     -- MK-d
  perform jc_module_on(v_comm, jc_market_flag(p_kind));                                                -- MK-d
  if p_id is null then raise exception 'BAD_FIELDS'; end if;
  if coalesce(p_category, '') not in ('furniture_home', 'appliances', 'electronics', 'kids_baby', 'toys_games',
       'sports_outdoors', 'vehicles', 'tools_garden', 'building', 'party_events', 'clothing_books', 'other')
     or (p_kind = 'borrow' and p_category in ('vehicles', 'building')) then                             -- MK-d (C1)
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
    if (l.kind = 'borrow') <> (p_kind = 'borrow') then raise exception 'BAD_KIND'; end if;             -- MK-d
    update jc_market_listings
       set kind = p_kind, category = p_category, title = v_title, description = v_desc, price_aed = p_price,
           contact = v_phone, updated_at = now()
     where id = p_id;
    return jc_market_get(p_id);
  end if;

  if v_home is null then raise exception 'NO_HOME'; end if;
  perform jc_market_caps(v_user, v_comm, v_home);
  insert into jc_market_listings (id, community_id, poster, home_id, kind, category, title, description, price_aed,
                                  village_key, contact, expires_at, lending_until)
  values (p_id, v_comm, v_user, v_home, p_kind, p_category, v_title, v_desc, p_price,
          (select h.village_key from jc_homes h where h.id = v_home), v_phone,
          case when p_kind <> 'borrow' then now() + interval '90 days' end,                             -- MK-d
          case when p_kind = 'borrow' then now() + interval '6 months' end);                            -- MK-d
  return jc_market_get(p_id);
end;
$$;

-- "Still Available": clears a due check-in and restores a lapsed listing in one tap. Day 90 stays day 90.
-- MK-d: Buy & Sell only (a Borrow item answers with jc_market_lending_set).
create or replace function public.jc_market_still(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; l public.jc_market_listings%rowtype;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_module_on(v_comm, 'marketplace');
  select * into l from jc_market_listings where id = p_id and community_id = v_comm and poster = v_user for update;
  if not found or l.kind = 'borrow' then raise exception 'NOT_FOUND'; end if;                          -- MK-d
  if l.state <> 'open' or l.expires_at <= now() then raise exception 'NOT_OPEN'; end if;
  update jc_market_listings set last_confirmed_at = now(), updated_at = now() where id = p_id;
  return jc_market_get(p_id);
end;
$$;

-- Relist an expired listing of mine: open again for 90 days with its photos; the number is asked again.
-- MK-d: never a Borrow item (it never expires; its null expiry must not slip through the checks below).
create or replace function public.jc_market_relist(p_id uuid, p_contact text) returns jsonb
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
  if not found or l.kind = 'borrow' then raise exception 'NOT_FOUND'; end if;                          -- MK-d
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

-- Sold / Given / Closed. Works with the module off: the poster can always withdraw their number. Again = no-op.
-- MK-d: a Borrow item only closes ('closed'); its loan ends and its waiting requests end with it.
create or replace function public.jc_market_close(p_id uuid, p_outcome text) returns jsonb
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
  update jc_market_loans set state = 'ended', decided_at = coalesce(decided_at, now()),                 -- MK-d
         returned_at = case when state = 'active' then now() end,
         borrower_home = case when state = 'active' then borrower_home end      -- db review L8: a request never lent
   where listing_id = p_id and state in ('requested', 'active');
  return jsonb_build_object('id', p_id, 'state', p_outcome);
end;
$$;

-- Report a listing. One per account per listing (again = no new row). 3 different homes → hidden until an admin looks.
-- MK-d: the switch of the listing's own kind.
create or replace function public.jc_market_report(p_id uuid, p_reason text, p_note text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; l public.jc_market_listings%rowtype; v_note text := jc_clean_text(p_note);
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  if coalesce(p_reason, '') not in ('banned', 'scam', 'offensive', 'wrong_info', 'other') then raise exception 'BAD_REASON'; end if;
  if v_note is not null and char_length(v_note) > 280 then raise exception 'BAD_NOTE'; end if;
  select * into l from jc_market_listings where id = p_id and community_id = v_comm for update;
  perform jc_module_on(v_comm, jc_market_flag(coalesce(l.kind, 'sale')));                              -- MK-d
  if v_home is null then raise exception 'NO_HOME'; end if;
  if l.id is null then raise exception 'NOT_FOUND'; end if;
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

-- photos: step 1 — a fresh path (15 minutes). Up to 4 current photos per listing. MK-d: the listing's own switch.
create or replace function public.jc_market_photo_begin(p_id uuid, p_ext text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; l public.jc_market_listings%rowtype; v_path text;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  if coalesce(p_ext, '') not in ('jpg', 'png', 'webp') then raise exception 'BAD_FIELDS'; end if;
  select * into l from jc_market_listings where id = p_id and community_id = v_comm and poster = v_user for update;
  perform jc_module_on(v_comm, jc_market_flag(coalesce(l.kind, 'sale')));                              -- MK-d
  if l.id is null then raise exception 'NOT_FOUND'; end if;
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
create or replace function public.jc_market_photo_commit(p_id uuid, p_path text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; l public.jc_market_listings%rowtype; ph public.jc_pet_photos%rowtype;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  select * into l from jc_market_listings where id = p_id and community_id = v_comm and poster = v_user for update;
  perform jc_module_on(v_comm, jc_market_flag(coalesce(l.kind, 'sale')));                              -- MK-d
  if l.id is null then raise exception 'NOT_FOUND'; end if;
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

create or replace function public.jc_market_photo_remove(p_path text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; v_id uuid; v_kind text;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  select l.id, l.kind into v_id, v_kind from jc_pet_photos ph join jc_market_listings l on l.id = ph.listing_id
   where ph.path = p_path and ph.state = 'current' and l.community_id = v_comm and l.poster = v_user
   for update of ph;
  perform jc_module_on(v_comm, jc_market_flag(coalesce(v_kind, 'sale')));                              -- MK-d
  if v_id is null then raise exception 'NOT_FOUND'; end if;
  update jc_pet_photos set state = 'retired', retired_at = now() where path = p_path;
  return jc_market_get(v_id);
end;
$$;

-- The one "for you" read (Mine's cards, today's Commons-home line, Commons home v2 later). Buy & Sell and Borrow
-- are kept apart (A6). MK-a fills `sell`; MK-d fills `borrow` (keys only ever added). An area whose module is off
-- returns empty lists. The caller's own items only, at most 10 per list.
-- MK-d borrow: borrowed (my loans due tomorrow or overdue, A4), to_answer (requests on my items), still_lending (my
-- items due the 6-monthly check), lapsed_requests (my requests that lapsed or were declined, not yet seen, A3). An added
-- top-level key `borrowing` for Mine's My Borrowed: out (every loan I have out), waiting (my requests still waiting) —
-- kept out of `borrow`, whose lists are all "needs a look" (the Commons home counts them).
create or replace function public.jc_market_for_me() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; v_on boolean; v_bon boolean; v_today date;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  v_on := coalesce((select (modules -> 'marketplace' ->> 'enabled')::boolean from jc_communities where id = v_comm), false);
  v_bon := coalesce((select (modules -> 'borrow' ->> 'enabled')::boolean from jc_communities where id = v_comm), false);   -- MK-d
  select (now() at time zone coalesce(c.tz, 'Asia/Dubai'))::date into v_today from jc_communities c where c.id = v_comm;  -- MK-d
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
             and l.kind <> 'borrow'                                                                       -- MK-d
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
             and l.kind <> 'borrow'                                                                       -- MK-d
             and (l.state = 'expired' or (l.state = 'open' and l.expires_at <= now()))
           order by e desc, i limit 10) q), '[]'::jsonb) end),
    'borrow', case when not v_bon then jsonb_build_object('borrowed', '[]'::jsonb, 'to_answer', '[]'::jsonb,   -- MK-d
                     'still_lending', '[]'::jsonb, 'lapsed_requests', '[]'::jsonb)
    else jsonb_build_object(
      'borrowed', coalesce((
        select jsonb_agg(x order by d, i) from (
          select jsonb_strip_nulls(jsonb_build_object('listing', l.id, 'loan', lo.id, 'title', l.title,
                   'lender_home', jc_market_home_label(l.home_id), 'return_by', lo.return_by,
                   'overdue', v_today > lo.return_by)) x, lo.return_by d, lo.id i
            from jc_market_loans lo join jc_market_listings l on l.id = lo.listing_id
           where lo.borrower = v_user and lo.state = 'active' and l.community_id = v_comm and l.state = 'open'
             and lo.return_by is not null and v_today >= lo.return_by - 1
           order by d, i limit 10) q), '[]'::jsonb),
      'to_answer', coalesce((
        select jsonb_agg(x order by d, i) from (
          select jsonb_build_object('loan', lo.id, 'listing', l.id, 'title', l.title,
                   'home', jc_market_home_label(lo.borrower_home), 'requested_at', lo.requested_at) x,
                 lo.requested_at d, lo.id i
            from jc_market_loans lo join jc_market_listings l on l.id = lo.listing_id
           where l.poster = v_user and l.community_id = v_comm and l.state = 'open'
             and lo.state = 'requested' and lo.borrower is not null and lo.requested_at > now() - interval '3 days'
           order by d, i limit 10) q), '[]'::jsonb),
      'still_lending', coalesce((
        select jsonb_agg(x order by d, i) from (
          select jsonb_build_object('listing', l.id, 'title', l.title, 'due_at', l.lending_until,
                   'lapsed', now() >= l.lending_until + interval '14 days' or l.paused_why = 'unconfirmed') x,
                 l.lending_until d, l.id i
            from jc_market_listings l
           where l.community_id = v_comm and l.poster = v_user and l.state = 'open' and l.kind = 'borrow'
             and l.hidden_at is null and (l.paused_at is null or l.paused_why = 'unconfirmed')
             and now() >= l.lending_until
           order by d, i limit 10) q), '[]'::jsonb),
      'lapsed_requests', coalesce((
        select jsonb_agg(x order by d desc, i) from (
          select jsonb_build_object('loan', lo.id, 'listing', l.id, 'title', l.title,
                   'lender_home', jc_market_home_label(l.home_id),
                   'state', case when lo.state in ('declined', 'lent_elsewhere') then lo.state else 'lapsed' end) x,
                 lo.requested_at d, lo.id i
            from jc_market_loans lo join jc_market_listings l on l.id = lo.listing_id
           where lo.borrower = v_user and l.community_id = v_comm and lo.seen_at is null
             and (lo.state in ('lapsed', 'declined', 'lent_elsewhere')
                  or (lo.state = 'requested' and lo.requested_at <= now() - interval '3 days'))
           order by d desc, i limit 10) q), '[]'::jsonb)) end,
    'borrowing', case when not v_bon then jsonb_build_object('out', '[]'::jsonb, 'waiting', '[]'::jsonb)   -- MK-d
    else jsonb_build_object(
      'out', coalesce((
        select jsonb_agg(x order by d, i) from (
          select jsonb_strip_nulls(jsonb_build_object('listing', l.id, 'loan', lo.id, 'title', l.title,
                   'lender_home', jc_market_home_label(l.home_id), 'return_by', lo.return_by,
                   'overdue', v_today > lo.return_by, 'since', lo.decided_at)) x, lo.decided_at d, lo.id i
            from jc_market_loans lo join jc_market_listings l on l.id = lo.listing_id
           where lo.borrower = v_user and lo.state = 'active' and l.community_id = v_comm and l.state = 'open'
           order by d, i limit 10) q), '[]'::jsonb),
      'waiting', coalesce((
        select jsonb_agg(x order by d, i) from (
          select jsonb_build_object('listing', l.id, 'loan', lo.id, 'title', l.title,
                   'lender_home', jc_market_home_label(l.home_id), 'requested_at', lo.requested_at) x,
                 lo.requested_at d, lo.id i
            from jc_market_loans lo join jc_market_listings l on l.id = lo.listing_id
           where lo.borrower = v_user and lo.state = 'requested' and l.community_id = v_comm and l.state = 'open'
             and lo.requested_at > now() - interval '3 days'
           order by d, i limit 10) q), '[]'::jsonb)) end);
end;
$$;

-- ---------- 6. new resident RPCs: Borrow ----------
-- "Still lending this?" (D3): 'still' — yes, ask again in 6 months (also brings back an item hidden for no answer);
-- 'pause' — off the board for now (closed after 90 days paused); 'resume' — back on the board.
create function public.jc_market_lending_set(p_id uuid, p_state text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; l public.jc_market_listings%rowtype;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_module_on(v_comm, 'borrow');
  if coalesce(p_state, '') not in ('still', 'pause', 'resume') then raise exception 'BAD_VALUE'; end if;
  select * into l from jc_market_listings where id = p_id and community_id = v_comm and poster = v_user for update;
  if not found or l.kind <> 'borrow' then raise exception 'NOT_FOUND'; end if;
  if l.state <> 'open' then raise exception 'NOT_OPEN'; end if;
  if p_state = 'pause' then
    if jc_market_lent(l.id) then raise exception 'LENT'; end if;    -- db review M1: never off the board while it is out
    update jc_market_listings set paused_at = coalesce(paused_at, now()), paused_why = coalesce(paused_why, 'lender'),
           updated_at = now() where id = p_id;
  else
    update jc_market_listings set paused_at = null, paused_why = null, lending_until = now() + interval '6 months',
           updated_at = now() where id = p_id;
  end if;
  return jc_market_get(p_id);
end;
$$;

-- "I'm Borrowing This" (D4): asks the lender, who sees the asker's home. Idempotent on p_loan_id (made on the phone).
-- Only on an Available item of someone else's, with a claimed home; limits under the account lock.
create function public.jc_market_borrow_request(p_id uuid, p_loan_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; l public.jc_market_listings%rowtype; lo public.jc_market_loans%rowtype;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_module_on(v_comm, 'borrow');
  if p_id is null or p_loan_id is null then raise exception 'BAD_FIELDS'; end if;
  if v_home is null then raise exception 'NO_HOME'; end if;
  perform pg_advisory_xact_lock(hashtext('jc_market:borrow'), hashtext(v_user::text));
  select * into lo from jc_market_loans where id = p_loan_id;
  if found then                                                      -- a double tap: the first one's answer
    if lo.borrower is distinct from v_user or lo.listing_id <> p_id then raise exception 'NOT_FOUND'; end if;
    if lo.state not in ('requested', 'active') then raise exception 'NOT_WAITING'; end if;   -- security review L1: an
    return jc_market_get(p_id);                                      -- old id replayed is never "asked" again
  end if;
  select * into l from jc_market_listings where id = p_id and community_id = v_comm for update;
  if not found or l.kind <> 'borrow' then raise exception 'NOT_FOUND'; end if;
  if l.poster = v_user then raise exception 'OWN_LISTING'; end if;
  if not jc_market_visible(l) then raise exception 'NOT_FOUND'; end if;
  if jc_market_lent(l.id) then raise exception 'NOT_AVAILABLE'; end if;
  -- my own old request on it, unanswered past 3 days, makes room for a new one
  update jc_market_loans set state = 'lapsed', decided_at = requested_at + interval '3 days', borrower_home = null
   where listing_id = p_id and borrower = v_user and state = 'requested' and requested_at <= now() - interval '3 days';
  if exists (select 1 from jc_market_loans where listing_id = p_id and borrower = v_user and state = 'requested') then
    return jc_market_get(p_id);                                      -- already asked: nothing new
  end if;
  if exists (select 1 from jc_market_loans where listing_id = p_id and borrower = v_user and state = 'declined'
               and decided_at > now() - interval '7 days') then
    raise exception 'DECLINED_RECENTLY';
  end if;
  if (select count(*) from jc_market_loans where borrower = v_user and state = 'requested'
        and requested_at > now() - interval '3 days') >= 3
     or (select count(*) from jc_market_loans where borrower = v_user and requested_at > now() - interval '1 day') >= 10 then
    raise exception 'TOO_MANY_REQUESTS';
  end if;
  if (select count(*) from jc_market_loans where listing_id = p_id and state = 'requested'
        and requested_at > now() - interval '3 days') >= 5 then
    raise exception 'ITEM_BUSY';
  end if;
  -- asking again clears my old "lent to someone else" / "can't lend" / "didn't answer" notice on it (db review)
  update jc_market_loans set seen_at = now()
   where listing_id = p_id and borrower = v_user and seen_at is null and state in ('lent_elsewhere', 'declined', 'lapsed');
  insert into jc_market_loans (id, listing_id, community_id, borrower, borrower_home, state)
  values (p_loan_id, p_id, v_comm, v_user, v_home, 'requested');
  return jc_market_get(p_id);
end;
$$;

-- the borrower takes back a request that is still waiting (not after Confirm: NOT_WAITING)
create function public.jc_market_borrow_withdraw(p_loan_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; lo public.jc_market_loans%rowtype;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_module_on(v_comm, 'borrow');                            -- evaluator: Borrow off → MODULE_OFF (row 2)
  select * into lo from jc_market_loans where id = p_loan_id and borrower = v_user and community_id = v_comm for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if lo.state = 'withdrawn' then return jsonb_build_object('id', lo.id, 'state', lo.state); end if;
  if lo.state <> 'requested' then raise exception 'NOT_WAITING'; end if;
  update jc_market_loans set state = 'withdrawn', decided_at = now(), borrower_home = null where id = p_loan_id;
  return jsonb_build_object('id', p_loan_id, 'state', 'withdrawn');
end;
$$;

-- the borrower dismissed the "didn't answer" / "said no" card
create function public.jc_market_request_seen(p_loan_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_module_on(v_comm, 'borrow');                            -- evaluator: Borrow off → MODULE_OFF (row 2)
  update jc_market_loans set seen_at = coalesce(seen_at, now())
   where id = p_loan_id and borrower = v_user and community_id = v_comm
     and (state in ('lapsed', 'declined', 'lent_elsewhere') or (state = 'requested' and requested_at <= now() - interval '3 days'));
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('id', p_loan_id, 'seen', true);
end;
$$;

-- return-by: optional; when given, today … +90 days in the community's own calendar
create function public.jc_market_return_by_ok(p_comm text, p_date date) returns void
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_today date;
begin
  if p_date is null then return; end if;
  select (now() at time zone coalesce(c.tz, 'Asia/Dubai'))::date into v_today from jc_communities c where c.id = p_comm;
  if p_date < v_today or p_date > v_today + 90 then raise exception 'BAD_RETURN_BY'; end if;
end;
$$;
revoke execute on function public.jc_market_return_by_ok(text, date) from public, anon, authenticated;

-- The lender answers a request: Confirm (optional return-by) → Lent, the other waiting requests closed as lent_elsewhere
-- (no 7-day wait: nobody said no to them, Zeeshan 2026-12-15); or Decline.
create function public.jc_market_loan_decide(p_loan_id uuid, p_confirm boolean, p_return_by date) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; lo public.jc_market_loans%rowtype; l public.jc_market_listings%rowtype;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_module_on(v_comm, 'borrow');
  if p_confirm is null then raise exception 'BAD_VALUE'; end if;
  select * into lo from jc_market_loans where id = p_loan_id and community_id = v_comm;
  if not found then raise exception 'NOT_FOUND'; end if;
  select * into l from jc_market_listings where id = lo.listing_id and poster = v_user for update;    -- the item's lock
  if not found then raise exception 'NOT_FOUND'; end if;
  select * into lo from jc_market_loans where id = p_loan_id for update;
  if l.state <> 'open' then raise exception 'NOT_OPEN'; end if;
  if lo.state = 'active' and p_confirm then return jc_market_get(l.id); end if;                         -- a double tap
  if lo.state = 'declined' and not p_confirm then return jc_market_get(l.id); end if;
  if lo.state <> 'requested' or lo.borrower is null or lo.requested_at <= now() - interval '3 days' then
    raise exception 'NOT_WAITING';                                   -- A3: lapsed by time, whether the job ran or not
  end if;
  if not p_confirm then
    update jc_market_loans set state = 'declined', decided_at = now(), borrower_home = null where id = p_loan_id;
    return jc_market_get(l.id);
  end if;
  if jc_market_lent(l.id) then raise exception 'ALREADY_LENT'; end if;
  perform jc_market_return_by_ok(v_comm, p_return_by);
  update jc_market_loans set state = 'active', decided_at = now(), return_by = p_return_by where id = p_loan_id;
  update jc_market_loans set state = 'lent_elsewhere', decided_at = now(), borrower_home = null
   where listing_id = l.id and state = 'requested' and id <> p_loan_id
     and requested_at > now() - interval '3 days';                   -- one already past 3 days is the job's to lapse
  return jc_market_get(l.id);
end;
$$;

-- Mark as Lent without naming anyone (D4 fallback): no borrower, so no reminder; waiting requests closed as lent_elsewhere.
create function public.jc_market_loan_lent(p_id uuid, p_return_by date) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; l public.jc_market_listings%rowtype;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_module_on(v_comm, 'borrow');
  select * into l from jc_market_listings where id = p_id and community_id = v_comm and poster = v_user for update;
  if not found or l.kind <> 'borrow' then raise exception 'NOT_FOUND'; end if;
  if l.state <> 'open' then raise exception 'NOT_OPEN'; end if;
  if jc_market_lent(l.id) then raise exception 'ALREADY_LENT'; end if;
  perform jc_market_return_by_ok(v_comm, p_return_by);
  -- security review M2: Lent / Returned in a loop would write rows without end; 10 a day per item is plenty
  if (select count(*) from jc_market_loans where listing_id = l.id and borrower is null
        and decided_at > now() - interval '1 day') >= 10 then raise exception 'RATE_LIMITED'; end if;
  insert into jc_market_loans (id, listing_id, community_id, borrower, borrower_home, state, return_by, decided_at)
  values (gen_random_uuid(), l.id, v_comm, null, null, 'active', p_return_by, now());
  update jc_market_loans set state = 'lent_elsewhere', decided_at = now(), borrower_home = null
   where listing_id = l.id and state = 'requested' and requested_at > now() - interval '3 days';
  return jc_market_get(l.id);
end;
$$;

-- The lender changes (or clears) the return-by of the loan out.
create function public.jc_market_loan_return_by(p_loan_id uuid, p_return_by date) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; lo public.jc_market_loans%rowtype;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_module_on(v_comm, 'borrow');
  select lo2.* into lo from jc_market_loans lo2 join jc_market_listings l on l.id = lo2.listing_id
   where lo2.id = p_loan_id and l.poster = v_user and l.community_id = v_comm for update of lo2;
  if not found then raise exception 'NOT_FOUND'; end if;
  if lo.state <> 'active' then raise exception 'NOT_LENT'; end if;
  perform jc_market_return_by_ok(v_comm, p_return_by);
  update jc_market_loans set return_by = p_return_by where id = p_loan_id;
  return jc_market_get(lo.listing_id);
end;
$$;

-- Returned → Available. The lender only; works with the switch off (it only ends a loan). Again = no-op.
create function public.jc_market_loan_returned(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; l public.jc_market_listings%rowtype;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  select * into l from jc_market_listings where id = p_id and community_id = v_comm and poster = v_user for update;
  if not found or l.kind <> 'borrow' then raise exception 'NOT_FOUND'; end if;
  update jc_market_loans set state = 'returned', returned_at = now() where listing_id = p_id and state = 'active';
  return jsonb_build_object('id', p_id, 'lent', false);
end;
$$;

-- ---------- 7. replaced: admin remove (MK-d: ends the loan) ----------
create or replace function public.jc_admin_market_remove(p_id uuid, p_reason text) returns jsonb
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
  update jc_market_loans set state = 'ended', decided_at = coalesce(decided_at, now()),                 -- MK-d
         returned_at = case when state = 'active' then now() end,
         borrower_home = case when state = 'active' then borrower_home end      -- db review L8: a request never lent
   where listing_id = p_id and state in ('requested', 'active');
  perform jc_admin_log_add(v_comm, 'market_remove', jsonb_build_object('listing', p_id, 'reason', p_reason));
  return jsonb_build_object('id', p_id, 'state', 'removed');
end;
$$;

-- ---------- 8. replaced: nightly job ----------
create or replace function public.jc_market_retention() returns int
language plpgsql security definer set search_path = public, pg_temp
as $$
declare n int := 0; k int;
begin
  -- 1. day 90: expired; the number goes, the photos stay (poster-only) for Relist (sale / free: borrow has no expiry)
  update jc_market_listings set state = 'expired', contact = null, closed_at = expires_at, updated_at = now()
   where state = 'open' and expires_at <= now();
  get diagnostics k = row_count; n := n + k;
  -- 2. the poster is gone, left the community or has no home in it: closed, number and photos gone
  update jc_market_listings l set state = 'closed', contact = null, closed_at = now(), updated_at = now()
   where l.state = 'open'
     and (l.poster is null
          or not exists (select 1 from jc_home_members m where m.user_id = l.poster and m.community_id = l.community_id));
  get diagnostics k = row_count; n := n + k;
  -- MK-d 2b. Borrow: no answer to "Still lending this?" 14 days on → paused; paused 90 days → closed
  update jc_market_listings set paused_at = now(), paused_why = 'unconfirmed', updated_at = now()
   where state = 'open' and kind = 'borrow' and paused_at is null and lending_until + interval '14 days' <= now()
     and not jc_market_lent(id);                                    -- db review M1: a loan out is never ended by silence
  get diagnostics k = row_count; n := n + k;
  update jc_market_listings set state = 'closed', contact = null, closed_at = now(), updated_at = now()
   where state = 'open' and kind = 'borrow' and paused_at <= now() - interval '90 days' and not jc_market_lent(id);
  get diagnostics k = row_count; n := n + k;
  -- MK-d 2c. loans: requests unanswered 3 days → lapsed (A3); a closed item's loan / requests end
  update jc_market_loans set state = 'lapsed', decided_at = requested_at + interval '3 days', borrower_home = null
   where state = 'requested' and requested_at <= now() - interval '3 days';   -- a request that ended keeps no home (review)
  get diagnostics k = row_count; n := n + k;
  update jc_market_loans lo set state = 'ended', decided_at = coalesce(lo.decided_at, now()),
         returned_at = case when lo.state = 'active' then now() end,
         borrower_home = case when lo.state = 'active' then lo.borrower_home end
    from jc_market_listings l
   where lo.listing_id = l.id and l.state <> 'open' and lo.state in ('requested', 'active');
  get diagnostics k = row_count; n := n + k;
  update jc_pet_photos ph set state = 'retired', retired_at = now()
    from jc_market_listings l
   where ph.listing_id = l.id and ph.state in ('current', 'pending')
     and (l.state in ('sold', 'given', 'closed', 'removed')
          or (l.state = 'expired'
              and (l.closed_at < now() - interval '30 days' or l.poster is null
                   or not exists (select 1 from jc_home_members m where m.user_id = l.poster and m.community_id = l.community_id))));
  -- MK-d 2d. a deleted account's home label goes at once (db review M2); a request that ended unlent keeps none (L8)
  update jc_market_loans set borrower_home = null
   where borrower_home is not null and (borrower is null or (state = 'ended' and returned_at is null));
  get diagnostics k = row_count; n := n + k;
  -- MK-d 2d. loan rows: returned / ended 30 days after return; declined / lent_elsewhere / withdrawn / lapsed after 7 days
  delete from jc_market_loans
   where (state in ('returned', 'ended') and coalesce(returned_at, decided_at, requested_at) < now() - interval '30 days')
      or (state in ('declined', 'lent_elsewhere', 'withdrawn', 'lapsed') and coalesce(decided_at, requested_at) < now() - interval '7 days');
  get diagnostics k = row_count; n := n + k;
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

-- ---------- 9. platform (shared, §B): switch, name, photo write rule ----------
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
  if p_module is null or p_module not in ('events', 'bookings', 'pets', 'cats', 'community', 'marketplace', 'borrow') then   -- R6a: + community; MK: + marketplace; MK-d: + borrow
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
    "marketplace": ["Marketplace", "Market", "السوق"], "borrow": ["Borrow", "Lending", "استعارة"]}';   -- MK; MK-d: + borrow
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
  if p_module is null or p_module not in ('events', 'bookings', 'pets', 'cats', 'community', 'marketplace', 'borrow') then   -- CC-1: + cats; MK: + marketplace; MK-d: + borrow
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
  -- MK: a listing photo — its poster, within 15 minutes of begin, on their own open listing, its own switch on
  -- (MK-d: Buy & Sell for sale / free, Borrow for borrow)
  or exists (
    select 1 from public.jc_pet_photos ph
      join public.jc_market_listings l on l.id = ph.listing_id
      join public.jc_communities c on c.id = l.community_id
     where ph.path = p_name and ph.state = 'pending' and ph.created_by = auth.uid() and l.poster = auth.uid()
       and ph.created_at > now() - interval '15 minutes' and l.state = 'open'
       and coalesce((c.modules -> public.jc_market_flag(l.kind) ->> 'enabled')::boolean, false));   -- MK-d
$function$;

-- ---------- 10. grants ----------
revoke execute on function public.jc_market_lending_set(uuid, text), public.jc_market_borrow_request(uuid, uuid),
  public.jc_market_borrow_withdraw(uuid), public.jc_market_request_seen(uuid),
  public.jc_market_loan_decide(uuid, boolean, date), public.jc_market_loan_lent(uuid, date),
  public.jc_market_loan_return_by(uuid, date), public.jc_market_loan_returned(uuid)
  from public, anon;
grant execute on function public.jc_market_lending_set(uuid, text), public.jc_market_borrow_request(uuid, uuid),
  public.jc_market_borrow_withdraw(uuid), public.jc_market_request_seen(uuid),
  public.jc_market_loan_decide(uuid, boolean, date), public.jc_market_loan_lent(uuid, date),
  public.jc_market_loan_return_by(uuid, date), public.jc_market_loan_returned(uuid)
  to authenticated;
