# MK — plan (Marketplace: Buy & Sell + Borrow)
Status: **final** 2026-12-14 — every open question decided by Zeeshan the same day (section 0). One contract per PR:
`MK-a-contract.md` (database, Buy & Sell), `MK-b-contract.md` (resident screens), `MK-c-contract.md` (moderation +
Organizer Tools), `MK-d-contract.md` (Borrow). Each PR adds only its own contract file; the rows are drafted in
section 7 here.
Plan: /plan-change in the MK lane worktree, 2026-12-14 (ROADMAP "MK — Marketplace", build order step 6; lane rule
`docs/plans/PARALLEL-lanes.md`; shared-file needs `docs/plans/MK-shared-changes.md`).
Manifest: `docs/architecture.md` LAST VERIFIED 2026-12-14 (fresh).

## 0. Decisions (all by Zeeshan, 2026-12-14)

**Shape.** His words: "the marketplace should separate borrow from the sell / free … Borrow is people putting things up
that they will allow people to borrow … borrow items should always be there and the person lending can mark it borrowed
so people dont bother that person … then when its returned, it then becomes available … the person who borrowed it
should have some area which shows what they have borrowed or a reminder on the homepage saying to return the item".

| # | Decided by Zeeshan 2026-12-14 |
|---|---|
| D1 | Two areas, one lane: **Buy & Sell** (For sale + Free) and **Borrow** (a lending library). One page, sub-tabs **Buy & Sell · Borrow · Mine** (my listings + what I've borrowed). |
| D2 | **Separate on/off switches:** module `marketplace` = Buy & Sell, module `borrow` = Borrow, both in Organizer Tools → Modules (AM-1) and Section names (RM), so each can go live on its own. One admin role (`marketplace` admins) moderates both. Borrow is linked from The Community's Info tab (R6 adds that card; URL `marketplace/?tab=borrow`). |
| D3 | **Borrow listings don't expire.** Every 6 months the lender is asked "Still lending this?"; no answer within 14 days → hidden. A listing ends when the lender leaves their home or deletes their account. |
| D4 | **Loan handshake:** borrower taps "I'm Borrowing This" (after arranging on WhatsApp) → lender Confirms or Declines → the listing shows **Lent** to everyone (the borrower's home visible to the lender only, while it's out). Optional return-by date. Lender taps **Returned** → **Available**. Fallback: lender marks Lent without naming a borrower (no reminder). The lender's word is final. Loan records deleted 30 days after return. |
| D5 | **Borrower side:** "My Borrowed" in Mine; one read for Commons home v2's "For you". Reminders in-app only. |
| D6 | **Positive contact copy** (he disliked "Commons isn't part of the deal" as negative): Buy & Sell "Message {h} directly to agree the price and pickup."; Borrow "Message {h} to arrange when to collect it." `{h}` = the poster's home label. |
| D7 | No "Wanted" posts in v1 (after launch). "To borrow" means "I can lend this". |
| D8 | PR order MK-a → MK-b → MK-c → **MK-d Borrow** last, so Buy & Sell isn't blocked if Borrow runs late. |
| D9 | "Marketplace listings should be up for 90 days but after every 15 days, we should show a message on the homepage to ask if its sold or not... after 90 days, expire it and notify the seller on homepage": **90-day lifetime; a check-in every 15 days** "Is ⟨title⟩ still for sale?" (Free: "still available?") with Still Available / Mark Sold (Free: Mark Given); `last_confirmed_at` recorded; listings show "Still available · confirmed N days ago" (or "Listed N days ago"). Day 90: expired, "Your listing ⟨title⟩ has ended" with Relist / Dismiss; Expired in Mine; number deleted at expiry, Relist asks for it again. Until Commons home v2 ships, these cards sit at the top of Mine plus a one-line notice on today's Commons home; one read serves both and HV2. |
| A1 | ("agree with your reco's") **A WhatsApp number is required** to post, for Buy & Sell and Borrow. |
| A2 | A 15-day check-in **unanswered for 7 days hides the listing** from Buy & Sell until the seller answers (one tap restores it). Day-90 expiry unchanged. |
| A3 | An unanswered "I'm Borrowing This" request **auto-cancels after 3 days**, and the borrower is told (in-app). |
| A4 | Borrower reminder: a home card **1 day before** the return-by date, then an amber **Overdue** card. |
| A5 | The WhatsApp button is **hidden while an item is Lent**. |
| A6 | The Commons home shows **separate Marketplace and Borrow tiles** (HV2 builds them); the for-me read keeps the two apart. |
| C1 | **Categories** (he asked for them): required at post, one tap; fixed keys with EN + draft AR labels in `strings/mk.js`; filter chips under the type filter, only for categories with at least one visible listing; "All" default; title search stays. Keys: `furniture_home` Furniture & Home · `appliances` Appliances · `electronics` Electronics · `kids_baby` Kids & Baby · `toys_games` Toys & Games · `sports_outdoors` Sports & Outdoors · `vehicles` Vehicles (Buy & Sell only) · `tools_garden` Tools & Garden · `building` Building & Renovation (Buy & Sell only; countertops, tiles, bricks, leftover materials) · `party_events` Party & Events · `clothing_books` Clothing & Books · `other` Other. The server enforces the Borrow exclusions. Price cap allows car prices: AED 1–1,000,000. |

**Defaults accepted** ("defaults are good"): Arabic names **السوق** (Buy & Sell) and **استعارة** (Borrow); up to **4
photos**, optional; post / borrow needs a **claimed home**; caps **3 new a day, 10 open per account, 20 per home, 60 new a
day per community**; moderation on a **Reports tab on the Marketplace page** (Marketplace admins keep not seeing
Organizer Tools); members see the **poster's home label**, no name; the banned-items line "Not allowed: weapons,
medicines, alcohol, tobacco, live animals, counterfeit or stolen goods, anything illegal in the UAE, and business
services."; paused Borrow items close after **90 days**; request limits **3 open per borrower, 10 a day, 5 waiting per
item, 7 days before asking again after a Decline**; return-by at most **90 days** ahead, seen by **lender and borrower
only**; **two bar destinations** (Marketplace, Borrow), each shown only while its switch is on; a borrower **can't cancel
after Confirm** (only withdraw while waiting). Both modules ship switched off, like every new module.

---

## 1. Scope

**In:** page `commons/marketplace/` with sub-tabs Buy & Sell (while `marketplace` is on) · Borrow (while `borrow` is on)
· Mine (while either is on), `?tab=sell|borrow|mine`. Buy & Sell: For sale (AED) / Free, category, title, description,
0–4 photos, village from the poster's home, required WhatsApp number, 90-day life with 15-day check-ins (D9, A2), Edit,
Mark Sold / Given / Closed. Borrow (MK-d): category (no Vehicles / Building), no price, never expires, Available / Lent,
loan handshake (D4, A3–A5), 6-monthly check (D3). Mine: cards ("things for you") at the top, my listings, Requests to
answer, My Borrowed. WhatsApp button with the D6 line. Reports + moderation for both kinds. Platform wiring: two flags,
two names, two bar destinations, Commons-home cards + notice, Organizer Tools (Modules, Section names, Admins), log.

**Out:** Wanted posts; loan damage / disputes; notifications outside the app; payments; snapshot metrics (follow-up);
the HV2 "For you" card and the separate HV2 tiles (HV2 builds them on `jc_market_for_me`).

## 2. Prior art (inventory: Events, Courts, Pets, Cats)

| Need | Existing piece | Decision |
|---|---|---|
| List of things with photos | Pets list: `jcCardHtml` + `ul.ptgrid` | **REUSE** |
| Type + category filter, search | `jcPillsHtml` / `jcChipsHtml` (Pets filters), `jcSearchHtml` (OT-3) | **REUSE** |
| Sub-tabs | `jcTabsHtml` / `jcTabPanel` / `jcTabsWire` | **REUSE** |
| A listing's page | `jcHeroHtml` + `jcFactsHtml` + `p.desc` (pet page) | **REUSE** |
| Several photos + viewer | `pet-photo.js` (`{view: paths}`, `.ptcount`, `jcPhotoView`) | **REUSE** |
| Photo upload, storage, purge | `pet-photo.js`; bucket `pet-photos`; ledger `jc_pet_photos`; Cats multi-photo RPC shape; `jc-photo-purge` | **REUSE**; ledger owner `listing_id`, path `<community>/m/<listing>/<random>.<ext>` |
| Add / edit form | Edit pet (`.panel`, photos above one Save, danger zone) | **REUSE** |
| ≤ 5 fixed choices (kind, report reason) | choice pills | **REUSE**; 12 categories = a tap-to-pick grid (design §5 "Tap-to-pick grid": a list too long for pills, one tap) |
| Required number + disclosure | Cats "Report a stray" help line under the field; `repPhone` | **REUSE**; **EXTRACT** `repPhone` → `jcWaPhone` (`blocks.js`, 2nd use) |
| WhatsApp chat link to one number | Cats Reports `rqDigits` / `data-rqwa` | **EXTRACT** → `jcWaChatHref` (`blocks.js`); Cats calls it in the same PR |
| Confirm / Decline a request | Events sign-up moderation, Cats report close (`jcEntriesHtml` + `.acts`) | **REUSE** |
| Moderation queue on the module page | Cats Reports tab | **REUSE** |
| Rate-limited moderation | `jc_admin_sighting_hide` caps from `jc_admin_log` | **REUSE** |
| Exact caps, idempotent create | `jc_stray_report_add` | **REUSE** |
| Nightly retention + canary | `jc_pets_retention` → `jc_maintenance_log` → `jc_maintenance_status` | **REUSE** (`jc_market_retention`, `jc-market-purge`, `market_purge`) |
| Amber heads-up line / box | shared `.notice.warn` | **REUSE** |
| Commons-home alert lines | `petAlertsHtml` / `loadPetAlerts` (one read per visit, flag-gated, silent on error) | **COPY THE PATTERN** (shared change A2) |
| Flag, names, role | `jc_module_on`, `jc_admin_module_set`, RM labels, AG-1 `marketplace` | **REUSE** |
| No home | `jcNoHomeHtml` | **REUSE** |

## 3. Screens to match

| New screen | Match | Reference |
|---|---|---|
| Buy & Sell tab (type pills, category chips, search, card grid: photo, title, "AED 50" / "Free", "Still available · confirmed 3 days ago") | Pets list | `docs/design/pets-list.jpg` |
| Borrow tab (same grid; "Available" / "Lent") | Pets list | `docs/design/pets-list.jpg` |
| Mine (cards at the top: check-in / ended / still lending / due / overdue / request lapsed; my listings grid; Requests to answer; My Borrowed) | Pets list → My Pets; list cards with card actions | `docs/design/pets-list.jpg` · `docs/design/admin.jpg` |
| A listing's page | Pet page, About | `docs/design/pet-stray.jpg` · AR `docs/design/pet-stray-ar.jpg` |
| Post / Edit a listing | Edit pet | `docs/design/pet-edit.jpg` |
| Reports tab (admins) | Organizer list with card actions | `docs/design/admin.jpg` |

---

## 4. Database

RPC-only tables (RLS on, no policies, grants revoked). Functions `security definer`, `search_path = public, pg_temp`,
`authenticated` only. Reads that call `jc_assert_admin` are VOLATILE (G20). Flag per kind: `sale` / `free` →
`marketplace`, `borrow` → `borrow`; off → `MODULE_OFF`. Migration header names `qrpxfssdeeuzmsmlbtbu`.

### 4.1 `jc_market_listings` (MK-a; MK-d widens for Borrow)
| Column | Rule |
|---|---|
| `id uuid pk` (made on the phone), `community_id` → `jc_communities`, `unique (id, community_id)` | |
| `poster uuid` → `auth.users` on delete set null; `home_id uuid` | `home_id` = the poster's home at save (its label is `{h}`) |
| `kind` | MK-a `sale` · `free`; MK-d + `borrow` |
| `category` | one of the 12 keys (C1); CHECK `kind <> 'borrow' or category not in ('vehicles', 'building')` (written in MK-a, live once MK-d adds the kind) |
| `title` 3–60 (`jc_clean_line`), `description` null or 1–500 | |
| `price_aed int` | CHECK `(kind = 'sale') = (price_aed is not null)`, 1–1,000,000 |
| `village_key` | from the home |
| `contact text` | `^\+[0-9]{8,15}$`; CHECK `(state = 'open') = (contact is not null)` — required while open (A1), gone once not |
| `state` | `open` · `sold` (sale) · `given` (free) · `closed` · `expired` (sale / free) · `removed`; CHECK `(state = 'open') = (closed_at is null)` |
| `hidden_at`, `hidden_by`, `hidden_reason` | admin hide or 3-homes auto-hide (`hidden_by` null, reason `reports`) |
| `expires_at` | sale / free: `created_at + 90 days`, reset by Relist; MK-d: null for borrow (CHECK) |
| `last_confirmed_at` | sale / free check-in (D9) |
| `ended_seen_at` | Dismiss on the ended card |
| MK-d: `lending_until`, `paused_at`, `paused_why` (`lender` · `unconfirmed`) | borrow 6-monthly check |
| `created_at`, `updated_at`, `relisted_at`, `closed_at`, `closed_by` | |

**Check-in clock (sale / free):** `anchor = coalesce(last_confirmed_at, relisted_at, created_at)`; **due** at `anchor + 15
days`; **lapsed** (hidden, A2) at `anchor + 22 days`. **Visible to a member** = own community, kind's flag on, `open`,
not hidden, poster still a member with a home in the community, and sale / free: `now() < expires_at` and `now() <
anchor + 22 days`; borrow: not paused and `now() < lending_until + 14 days`. Decided by time on every read.

### 4.2 `jc_market_reports` (MK-a)
`listing_id` (cascade), `community_id`, `reporter` (set null), `reporter_home`, `reason` (`banned` · `scam` · `offensive` ·
`wrong_info` · `other`), `note` ≤ 280, `created_at`, `resolved_at`, `resolution`; `unique (listing_id, reporter)`. Admins
never see who reported.

### 4.3 `jc_market_loans` (MK-d)
`id` (made on the phone), `listing_id` (cascade), `community_id`, `borrower` (set null), `borrower_home`, `state`
(`requested` · `declined` · `withdrawn` · `lapsed` · `active` · `returned` · `ended`), `return_by date` (today … +90 days),
`requested_at`, `decided_at`, `returned_at`, `seen_at` (borrower dismissed a lapsed / declined notice). One `active` per
listing (partial unique); one `requested` per (listing, borrower); `requested` needs a borrower. Lender sees the
borrower's **home only**, only while requested / active. Deleted: returned / ended 30 days after return; declined /
withdrawn / lapsed after 7 days.

### 4.4 Photos (MK-a)
`jc_pet_photos.listing_id` (FK NO ACTION), owner CHECK `num_nonnulls(pet_id, report_id, cat_id, listing_id) = 1`.
`jc_private.pet_photo_can_read` + listing branch (poster; members while visible; Marketplace / community admins);
`_can_write` + listing branch (poster, own open listing, pending ≤ 15 min, flag on). Bodies from live
`pg_get_functiondef` at integration (`20261120140000_cc7d_strays_off`), lines marked `MK`. `jc_market_photo_begin(p_id,
p_ext)` / `_commit(p_id, p_path)` / `_remove(p_path)`: 4 current per listing (`TOO_MANY_PHOTOS`), 20 uploads / day per
account (`TOO_MANY_UPLOADS`). Close / remove retire them; an expired listing keeps them (poster-only) for Relist;
retired when the row is deleted.

### 4.5 Resident RPCs
| RPC | PR | Does |
|---|---|---|
| `jc_market_list(p_kind, p_mine)` | a (+d) | `p_kind` `sell` (sale + free) or `borrow`: visible listings, newest first (cap 200), card fields (id, kind, category, title, price, village, first photo, created_at, last_confirmed_at, `lent`), **never the number**. `p_mine`: own listings of both kinds, every state, ended ones for 30 days, with `checkin_due`, `checkin_lapsed`, `expired`, hidden, paused, active loan (borrower home, return-by). |
| `jc_market_get(p_id)` | a (+d) | + description, photos, poster's home label, `contact` only while visible **and not Lent** (A5). Poster: state, hidden reason, `checkin_due`, `checkin_lapsed`, `can_relist`; lender: requests, active loan. Others (borrow): `lent`, `my_request`. Invisible → `NOT_FOUND`. |
| `jc_market_save(p_id, p_kind, p_category, p_title, p_description, p_price, p_contact)` | a (+d) | Create (idempotent) / edit own open listing. Number required (`NUMBER_REQUIRED`), home required (`NO_HOME`), category valid for the kind (`BAD_CATEGORY`). |
| `jc_market_still(p_id)` | a | Still Available: `last_confirmed_at = now()` — clears a due card and restores a lapsed listing in one tap (A2). `expires_at` unchanged. |
| `jc_market_relist(p_id, p_contact)` | a | Own `expired` listing → `open`, 90 more days, number required again, photos back; counts against the caps; hidden / removed → `NOT_FOUND`. |
| `jc_market_ended_dismiss(p_id)` | a | `ended_seen_at = now()`. |
| `jc_market_close(p_id, p_outcome)` | a (+d) | `sold` / `given` / `closed`; number cleared, photos retired; loans ended / declined. Works with the flag off. |
| `jc_market_report(p_id, p_reason, p_note)` | a | One per account per listing; not own (`OWN_LISTING`); 3 homes → hidden. |
| `jc_market_for_me()` | a (+d) | **The one "for you" read** for Mine's cards, today's home notice and HV2, kept apart by area (A6): `{ "sell": { "checkin": [{ listing, title, kind, due_at, lapsed }], "ended": [{ listing, title, kind, ended_at }] }, "borrow": { "borrowed": [], "to_answer": [], "still_lending": [], "lapsed_requests": [] } }`. MK-a fills `sell` (borrow lists empty); MK-d fills `borrow`: `borrowed` = active loans due tomorrow or overdue (`{ listing, title, lender_home, return_by, overdue }`, A4), `to_answer` = open requests on my items, `still_lending` = my items due the 6-monthly check, `lapsed_requests` = my requests auto-cancelled (A3) or declined, not yet seen. Own items only, ≤ 10 per list, an area whose flag is off returns empty lists. Signature frozen; keys only added. STABLE. |
| MK-d: `jc_market_lending_set(p_id, p_state)` (`still` · `pause` · `resume`), `jc_market_borrow_request(p_id, p_loan_id)`, `jc_market_borrow_withdraw(p_loan_id)`, `jc_market_request_seen(p_loan_id)`, `jc_market_loan_decide(p_loan_id, p_confirm, p_return_by)`, `jc_market_loan_lent(p_id, p_return_by)`, `jc_market_loan_return_by(p_loan_id, p_return_by)`, `jc_market_loan_returned(p_id)` | d | As D4: request only on an Available item, not your own, with a home; Confirm declines the other open requests; `ALREADY_LENT` on a second Confirm; only the lender marks Returned (works with the flag off). |

**Caps** (on the tables, under per-account then per-community locks): new listings (incl. Relist) 3 / 24 h per account,
open 10 per account and 20 per home → `TOO_MANY_LISTINGS`, 60 new / 24 h per community → `RATE_LIMITED`; reports 10 /
24 h → `TOO_MANY_REPORTS`; MK-d requests: 3 open per account, 10 / 24 h → `TOO_MANY_REQUESTS`, 5 open per item →
`ITEM_BUSY`, 7 days after a Decline → `DECLINED_RECENTLY`.

### 4.6 Admin RPCs (`jc_assert_admin('marketplace')`; both kinds, whatever the flags)
`jc_admin_market_queue(p_show)` (`reported` | `hidden`: card, description, photos, report count / reasons / notes,
poster name + masked email + home; never reporters, never loans) · `jc_admin_market_hide(p_id, p_reason)` ·
`_unhide(p_id)` · `_remove(p_id, p_reason)` (number cleared, photos retired, loans ended) · `_dismiss(p_id)`. Admin log
`market_hide` / `market_unhide` / `market_remove` / `market_dismiss`, ids + reason key only. Hide + remove: 20 / h per
admin, 60 / h per community (from `jc_admin_log`) → `RATE_LIMITED`.

### 4.7 Nightly `jc_market_retention()`, cron `jc-market-purge` `40 3 * * *`, job `market_purge`
1. sale / free open past `expires_at` → `expired`, number cleared (photos kept for Relist);
2. open listings whose poster is gone / left / has no home → `closed`, number cleared, photos retired, loans ended;
3. (MK-d) borrow unanswered past `lending_until + 14 days` → paused `unconfirmed`; paused > 90 days → `closed`, number
   cleared, photos retired; requests older than 3 days → `lapsed` (A3); loan rows deleted as 4.3;
4. closed / given / sold / removed > 30 days and expired > 30 days → deleted once their photo rows are purged (expired:
   photos retired first, deleted on a later run);
5. one `jc_maintenance_log` row; `jc_maintenance_log_job_check` + `market_purge`; `jc_maintenance_status` lists it.
A request's 3-day lapse is also enforced at read time (`requested_at + 3 days`), so a late job never lets an old
request be confirmed.

### 4.8 Shared objects replaced (`MK-shared-changes.md` §B; bodies from the live definition at integration)
MK-a: `jc_admin_module_set` (+ `marketplace`), `jc_admin_module_label_set` (+ `marketplace`, built-ins `Marketplace` /
`Market` / `السوق`), `jc_hits_page_check` (+ `marketplace`), `jc_pet_photos_owner`, photo rule bodies,
`jc_maintenance_log_job_check`, `jc_maintenance_status`. MK-d: `jc_admin_module_set` (+ `borrow`),
`jc_admin_module_label_set` (+ `borrow`, `Borrow` / `Lending` / `استعارة`), photo rule bodies (kind-aware flag).

### 4.9 Rollback (pre-launch)
Flags off = instant. MK-d: drop its functions and `jc_market_loans`, delete borrow rows after their photos purge,
narrow the kind CHECK, restore the MK-a bodies. MK-a: unschedule the cron, restore the replaced objects from their
previous migrations, retire + purge listing photos, drop `listing_id`, the functions and both tables, delete history rows.

## 5. Personal data

| Data | Who sees it | Deleted |
|---|---|---|
| WhatsApp number (required, A1) | members of the community, on the listing's own page, only while visible and not Lent; never in lists, queue, log, snapshots | close, remove, expiry (hidden at once, erased by the job), poster gone / left; a paused / lapsed listing keeps it unseen; DB CHECK: none on a non-open listing |
| Poster's home label | members, on visible listings; admins also name + masked email | with the listing |
| Borrower's home | the lender only, while requested / active | 30 days after return; declined / withdrawn / lapsed after 7 days |
| Return-by date | lender + borrower | with the loan |
| Reporter | nobody | with the listing |
| Photos | as the listing | retired at close / remove / row deletion; purged nightly |

Disclosure under the number field: "Members of {community} who open this listing see your number and can message you
on WhatsApp. Commons deletes it when the listing closes or expires. Anyone who already messaged you keeps it in their
WhatsApp." On I'm Borrowing This: "{h} will see your home so they know who has it. It's deleted 30 days after it's
returned."

## 6. Flows
- **Buy & Sell:** post (category, number required) → listed → "Message {h} directly to agree the price and pickup." →
  every 15 days "Is ⟨title⟩ still for sale?" → Still Available / Mark Sold (Given); 7 days unanswered → hidden until
  Still Available → day 90 expired → "Your listing ⟨title⟩ has ended" → Relist / Dismiss.
- **Borrow:** post → Available → "Message {h} to arrange when to collect it." → I'm Borrowing This → lender Confirm
  (return-by) / Decline; no answer in 3 days → lapsed, borrower told → Lent (WhatsApp hidden) → borrower's card 1 day
  before return-by, then Overdue → Returned → Available. Every 6 months "Still lending this?"; 14 days unanswered →
  hidden; 90 days paused → closed.
- **Where the cards show:** top of Mine; one line per area inside the Marketplace / Borrow cards on today's Commons
  home (shared change A2); HV2 later.
- **Moderation:** Report → 3 homes hide → Reports tab: Hide · Remove · Keep it up · Show again.

## 7. Done when (by PR; each PR's contract copies its rows)

**MK-a — database, Buy & Sell**
| # | Check | Proof |
|---|---|---|
| a1 | A member with a claimed home posts a For sale listing (category, title, AED price, description, WhatsApp number). Another member of the same community sees it in `jc_market_list('sell')` **without** any number field and gets the number and the poster's home label from `jc_market_get`; neither `jc_market_list` nor `jc_market_get` ever returns the poster's name or email to another member. Another community's member gets `NOT_FOUND` and doesn't see it; `anon` is denied every new function; the same `p_id` twice makes one listing. Posting without a number → `NUMBER_REQUIRED`; without a home → `NO_HOME`; every one of the 12 category keys is accepted for For sale and for Free (including `appliances` and `building`), a key outside them → `BAD_CATEGORY`; price AED 85,000 (a car, category `vehicles`) and 1,000,000 accepted, 1,000,001 and 0 refused, a Free listing with a price refused. With `marketplace` off, list / get / save / still / relist / report / photo begin → `MODULE_OFF`, but the poster's close still works and clears the number. | `s53_marketplace.test.sql` MK01–MK14 |
| a2 | The number is never kept or shown beyond its purpose: null after Sold / Given / Closed, admin Remove, the job's expiry, and the job closing a listing whose poster's account was deleted or who left their home; a closed listing with a number, or an open one without, fails the table CHECK; `jc_market_get` returns no number for a hidden listing, a lapsed one, one past day 90 before the job runs, or a closed one; no admin-log row from an MK function contains the number or listing text. | `s53` MK20–MK31 |
| a3 | Lifetime and check-ins (D9, A2): 15 days after posting `jc_market_for_me().sell.checkin` lists it (`lapsed` false) and it is still listed; 22 days after with no answer it leaves other members' lists and `lapsed` is true; `jc_market_still` restores it at once, removes it from `checkin` and leaves `expires_at` unchanged; the check-in **recurs**: 15 days after that confirmation it is back in `checkin` (`lapsed` false, still listed) and 22 days after it, unanswered, it is hidden again (`lapsed` true); past day 90 it leaves the lists at once, the job marks it `expired` with the number null and photos kept for the poster only; it appears in `sell.ended` until `jc_market_ended_dismiss`; `jc_market_relist` (number required) opens it for 90 more days with its photos and counts against the caps, and is refused for a hidden or removed listing; an expired or closed listing is deleted 30 days later once its photos are purged; the job writes a `market_purge` row and `jc_maintenance_status` lists it; `jc_pets_retention` leaves listing photos alone. `borrow` lists are present and empty. | `s53` MK40–MK55 |
| a4 | Caps and reports: 4th new in 24 h, 11th open per account, 21st open per home → `TOO_MANY_LISTINGS`; the 61st new listing in 24 h across one community → `RATE_LIMITED`; 5th photo → `TOO_MANY_PHOTOS`; 11th report in 24 h → `TOO_MANY_REPORTS`; reporting twice adds no row; own → `OWN_LISTING`; 2 accounts of one home don't hide it, 3 homes do, at once. | `s53` MK60–MK72 |
| a5 | Moderation: Marketplace and community admins read the queue (count, reasons, notes, poster name + masked email + home; never reporters), hide (reason required → `REASON_REQUIRED`), unhide, remove (number null, photos retired), dismiss; Pets admin, Cats coordinator, resident → `NOT_ADMIN`; other community → `NOT_FOUND`; one log row per action with ids + reason key; 21st hide-or-remove in an hour by one admin → `RATE_LIMITED`. | `s53` MK80–MK94 |
| a6 | Photo access: readable by members while the listing is visible and the flag is on, by the poster, and by Marketplace / community admins; not by another community, not when closed / hidden / lapsed (poster and admins excepted), not with the flag off; writable only by the poster on their own open listing within 15 minutes of begin; every existing pet / report / cat photo case still passes. | `s53` MK100–MK112; `s30`, `s34`, `s38` unchanged |
| a7 | Platform: `jc_admin_module_set('marketplace', …)` works for community admins only; `jc_admin_module_label_set('marketplace', …)` renames it and `Marketplace` / `السوق` are refused for another section; `jc_hit` accepts `marketplace`; new functions are `authenticated` only; the whole SQL suite passes in the rolled-back dry run and leaves nothing behind. | `s45` + `s53` MK120–MK126; dry-run log |

**MK-b — resident screens (Buy & Sell)**
| # | Check | Proof |
|---|---|---|
| b1 | With `marketplace` on: a Marketplace bar destination (when there's room) and a Marketplace card on the Commons home; off → neither, and `marketplace/` shows the "switched off" screen; Buy & Sell tab only while on; a renamed section shows its own name. | `marketplace.spec.js` |
| b2 | Posting: category (one tap, 12 options, Vehicles and Building included), price only for For sale (AED 85,000 accepted), 2 photos, required number with the disclosure under the field, the banned-items line; no "Commons isn't part of the deal" anywhere; the listing appears first with photo, title, "AED 85,000", village; no home → Claim My Home; no number → the form says it's needed and sends nothing. | `marketplace.spec.js` |
| b3 | Browsing: type pills For sale · Free; category chips only for categories with a listing, "All" by default; title search; a card reads "Listed N days ago" or "Still available · confirmed N days ago". | `marketplace.spec.js` |
| b4 | A listing's page: "Message Villa 12 directly to agree the price and pickup." above a WhatsApp button whose link is exactly `https://wa.me/<digits>?text=` + encoded "Hi, about your listing on Commons: ⟨title⟩"; Report sends the chosen reason; the poster sees Edit and Mark Sold / Given / Closed, never Report. | `marketplace.spec.js` |
| b5 | Mine cards (D9, A2): "Is ⟨title⟩ still for sale?" (Free: "still available?") with Still Available / Mark Sold (Given); a lapsed one says it's hidden until answered; "Your listing ⟨title⟩ has ended" with Relist (asks for the number) / Dismiss; Expired line in Mine. Today's Commons home: one line inside the Marketplace card ("2 Marketplace listings need a look") linking to `marketplace/?tab=mine` when `jc_market_for_me().sell` has any card, nothing otherwise, one call per visit, none while both flags are off. | `marketplace.spec.js`; `landing.spec.js` (needs shared change A2 applied on the branch) |
| b6 | Looks like Commons: Buy & Sell tab, listing page, post form at phone width in EN and AR side by side with Pets list / pet page / Edit pet; `design-guard` with no new baseline line; string parity; axe. | `docs/qa/mk-b/` screenshots + UI review; CI |

**MK-c — moderation + Organizer Tools**
| # | Check | Proof |
|---|---|---|
| c1 | Reports tab only for Marketplace and community admins; Hide (reason), Show again, Remove (confirm), Keep it up each call their RPC once and redraw; a Marketplace admin never sees Organizer Tools. | `marketplace-moderation.spec.js` |
| c2 | Organizer Tools: Modules lists Marketplace with a switch; Section names lists it while on; Admins lists "Marketplace admins" while Marketplace or Borrow is on or the role is held, with the new "can" line; the log shows the four market actions in words. | `modules.spec.js`, `section-names.spec.js`, `admin-admins.spec.js` (need shared changes A4, A5, A7 on the branch) |

**MK-d — Borrow**
| # | Check | Proof |
|---|---|---|
| d1 | Loan lifecycle: post a borrow item (category not Vehicles / Building → else `BAD_CATEGORY`; no price; number required; no expiry) → Available; a member requests; the lender sees the borrower's home only and confirms with a return-by → Lent for all, no number returned to non-lenders (A5), a second Confirm → `ALREADY_LENT`, other open requests declined; Returned (lender only) → Available; Decline → `DECLINED_RECENTLY` for 7 days; Mark as lent with no borrower works; loan rows deleted 30 days after return. | `s54_borrow.test.sql` BR01–BR30 |
| d2 | Limits and lifetime: 4th open request → `TOO_MANY_REQUESTS`, 11th in 24 h → `TOO_MANY_REQUESTS`, 6th on one item → `ITEM_BUSY`, own → `OWN_LISTING`; a request unanswered for 3 days can't be confirmed and the job marks it `lapsed`, shown in the borrower's `lapsed_requests` until seen (A3); a borrow item never expires; 6 months + 14 days unanswered → hidden, `still` restores it; paused 90 days → closed, number null; the lender leaving closes it and ends its loan; `borrow` off → `MODULE_OFF` except close and Returned; the `borrow` switch / name work like `marketplace` (`Borrow` / `استعارة` reserved). | `s54` BR40–BR70; `s45` borrow rows |
| d3 | `jc_market_for_me().borrow`: `borrowed` lists an active loan from 1 day before its return-by (A4) with `overdue` true after it; `to_answer`, `still_lending`, `lapsed_requests` as specified; the `sell` part unchanged; never a name; a borrower's home only to that loan's lender. | `s54` BR80–BR90 |
| d4 | Borrow screens: Borrow tab with Available / Lent; I'm Borrowing This (home disclosure first) → "Waiting for Villa 12"; lender's Requests to answer with Confirm (return-by) / Decline; Lent hides the WhatsApp button; My Borrowed; Mine cards "Return ⟨item⟩ to Villa 12 by Sat" (from 1 day before) then amber Overdue, "Still lending this?", "Villa 12 didn't answer about ⟨item⟩"; the Borrow card on today's Commons home carries its own line; only `borrow` on → no Buy & Sell tab, bar / card name Borrow; `marketplace/?tab=borrow` opens Borrow; EN + AR side by side with Pets; axe. | `marketplace-borrow.spec.js`; `docs/qa/mk-d/` + UI review |

Every PR also: protected files show only MK-block additions plus the shared changes Zeeshan approved; strings only in
`strings/mk.js`; rebased on the current `main`, full e2e + SQL suites green. Post-merge (MK-a, MK-d): live bodies match
the file, history row, both flags off for `jubail`, cron active.

## 8. Premortem (catalog §0.5)

| # | Mode | Mitigation |
|---|---|---|
| 1 | **Cross-lane / cross-PR overwrite** of `jc_admin_module_set` (`marketplace`, `borrow`, R6's `community`), label set, photo rules | Bodies from live `pg_get_functiondef` at integration; `s45` rows for every key in each dry run; §B of the shared-changes file. |
| 2 | Silent zero-output (job stops) | Run logged; canary on `market_purge`; visibility, lapses and expiry decided by time on every read, so a dead job never shows a number or an expired / lapsed listing. |
| 2b | Config drift (cached JS calling RPCs not yet live) | App PR ships after its own apply; new RPCs only; signatures frozen once live. |
| 3 | Storage (90-day listings, Borrow photos for years, expired photos 30 days) | Caps; ≈ 3 GB worst case vs 1 GB free; surface as a gap past 300 open listings. |
| 4 | Contract drift: three callers of `jc_market_for_me`, two PRs writing it | Shape fixed in a3 / d3; keys only added. `wa.me` via one helper. |
| 5 | Races (mirrored taps, two Confirms, Confirm vs Close) | Idempotent ids, row locks, one-active-loan unique index, caps under locks. |
| 6 | **Auth / PII**: number, borrower home, photos to the wrong person | One function returns the number; borrower home only in lender fields; a1, a2, a6, d1, d3 test other-community, lapsed, expired-before-job, Lent, non-lender. Security + database reviews. |
| 7 | Rollback | Flags off; 4.9. |
| 8 | Visual drift | Screens to match; shared pieces only; side-by-side + UI review. |

MK-specific: request spam (limits, 3-day lapse, 7-day cool-off, Lent hides the button); items not returned (lender's
word final, off-platform; the reminder and the lender's view are the tools); scams / banned items (plain text, report +
auto-hide, banned line); cards nobody sees before HV2 (A2 hides lapsed listings, so stale posts leave the board on their
own; the home notice); check-in fatigue (one card per listing at a time, silenced for 15 days by one tap).

## 9. Test plan
SQL `s53_marketplace.test.sql` (MK-a), `s54_borrow.test.sql` (MK-d), `s45` rows; rolled-back dry run in two parts.
e2e (stubbed, `marketBackend` in the MK block): `marketplace.spec.js`, `marketplace-moderation.spec.js`,
`marketplace-borrow.spec.js`; existing specs only where a shared change needs it. Tiers: MK-a / MK-d full rigor
(database + security + code review); MK-b / MK-c code review + security review on number paths.

## 10. PR split and size
| PR | Contents | Size |
|---|---|---|
| MK-a | migration + `s53` + `s45` rows | ~1,850 lines, 3 files |
| MK-b | `commons/marketplace/` (Buy & Sell, Mine cards), `strings/mk.js`, MK blocks, `icons.js`, `blocks.js` helpers (+ Cats), `marketplace.spec.js` | ~2,150 lines, ~12 files |
| MK-c | `moderation.js`, `marketplace-moderation.spec.js`, spec updates | ~650 lines, ~7 files |
| MK-d | migration + `s54` + `s45` rows; `borrow.js`; strings; `marketplace-borrow.spec.js` | ~2,450 lines, ~9 files |
Total ≈ 26 files, ~7,100 lines (≈ 45 % tests).
