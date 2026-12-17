# Jubail Commons — working backlog  ·  **SUPERSEDED 2026-12-09**

> **Do not add to this file. `docs/plans/ROADMAP.md` is the one list** (Zee 2026-12-09). Every item that was still open
> here was moved into ROADMAP and tagged pre-launch / after launch. Kept below as history only.
>
> **Moved to ROADMAP (still open, checked 2026-12-09):** popup buttons lose their tap on re-render · per-event admin link
> → `#eventadmin=` · SQL fixtures off `jubail` + `00_grants` ABORT · `jc_assert_admin` community check · codes section
> after retirement · "no third parties" vs map tiles · buttons follow a renamed section · What's On in Abu Dhabi ·
> resident event submissions. Already in ROADMAP before: Find a Game, walking route + km walked, parcel notice.
>
> **Closed as stale (checked 2026-12-09):**
> - `jc_season_close` paste: the function was removed from the foundation migration ("(removed) jc_season_close").
> - WebKit lane times out: fixed by #213 (timeout) and #220 (WebKit in 3 shards).
> - Flaky WebKit Courts tests (`courts.spec.js:271/475/589`): no Courts failure in the last 6 failed e2e runs
>   (2026-11-30 → 12-08); the only WebKit failures were the Cats popup test (fixed 2026-12-08) and one
>   `event-day.spec.js:240`, now a watch line in ROADMAP.
> - Pet card's home has no type: shipped (`20261111120000_r5b_pet_home_type.sql`).
> - Haq al Laila theme: the `haq_al_laila` event look exists (`events.js`); its native review is in R8.
> - December holiday-lights re-skin: shipped as the holiday lights look + template (R2b-2, #69).
> - Commons foundation, EN/AR + RTL, identity model, control panel, supply gauge, crowd reports, facility booking,
>   privacy-clean visit counter, per-event safety block, pet directory, organizers rename modules: all shipped (see
>   ROADMAP "Done").
> - Native-speaker review of the Pets AR strings: covered by R8's native Arabic review.
> - Set the `jubail` passcode + admin code: covered by R8 "Fresh Jubail codes".
> - Update stale stats on `/` and `/jubail/`: those pages live in `zgauba.github.io`, not this repo.
> - "Backend hardening (private)": tracked in the private Ops Reference only.


> **The plan of record is `docs/plans/ROADMAP.md` (2026-11-06).** This file is the raw idea log; when they
> disagree, the roadmap wins.

> This is the technical, public-safe backlog. The **authoritative backlog + ops
> context live in the private ops reference doc** (Claude project "Jubail Villa")
> — community context, contacts, and priorities stay there, never in this public
> repo. When the two disagree, the private doc wins.

Last groomed: 2026-11-02

## Now / near-term

- [ ] **Apply `jc_season_close` to JubailCommons** — part 2 of
      `supabase/commons/migrations/20261102180000_foundation.sql`; the local
      tooling's permission policy declines delete-bearing SQL, so paste that
      function block into the Supabase SQL editor once. Everything else in the
      migration is applied and verified.
- [ ] **Set the `jubail` community's passcode + admin code** (seeded NULL =
      fail-closed) via an out-of-band UPDATE — never committed here.

- [ ] **Backend hardening (private)** — scope and details tracked only in the
      private ops doc, deliberately not in this repo.
- [x] 2026-11-03 — ~~**Commons: edge-function gateway for admin/auth RPCs**~~ —
      superseded by T3: account-keyed limits in Postgres (failures return instead
      of raise, so the counter commits) + Supabase Auth per-IP limits. See
      `docs/plans/T3-rate-limits.md`.
- [ ] **Commons foundation** (`commons/`): per-community config (villages, map
      center, branding, WhatsApp links, zero-PII default) + per-module feature
      flags (events / bookings / pets — flags double as the compliance kill
      switch). New, dedicated Supabase project (decision 2026-11-02); `jc_`
      tables via migrations in `supabase/commons/migrations/`; folder-per-event URLs
      under /commons/; landing page.
- [x] 2026-11-03 — **Halloween season close-out** (T1): dashboard baked,
      final numbers in `docs/halloween-2026-final.md`, season-2026 rows deleted,
      cron unscheduled. Private CSV export to be deleted 2026-11-17.
- [ ] Update stale stats on `/` and `/jubail/` with final event numbers.
- [ ] 2026-11-24 (found in cats-960-flake) **Popup buttons lose their tap when Leaflet re-renders an open popup.**
      Leaflet 1.9.4 can redo an open popup's content without a new `popupopen` (e.g. `openPopup` on an already-open
      circle pin → `_prepareOpen` → `update()`); listeners added on `popupopen` are then gone. Cats' cat buttons now use
      one listener on the map box (#cats-960). Same pattern still in: the shared History / open button
      (`jcMapPopups` `[data-popopen]`, `commons/assets/map.js` ~110: Events, Courts, Pets, Cats) — delegate on
      `m.getContainer()`; and Events' "They're Out" (`[data-report]`, `events.js` ~880, needs the entry by
      `dataset.report` and the open popup). What triggers the natural re-render (~1 in 400 test runs) is unconfirmed.
- [ ] 2026-11-19 (found in DS-3) **WebKit e2e lane times out**: the job's 15-min limit cancels it on ~half the runs
      (3 of the last 6, incl. #172 and earlier PRs); the suite takes 11–15 min there. A cancelled lane says nothing about
      WebKit. Options: shard the WebKit job, or raise its `timeout-minutes` (`.github/workflows/commons-e2e.yml:49`).

## Commons platform features

> **Launch rule (Zee 2026-11-06):** no launch to residents until the FULL app is built — Events, Courts,
> Pets, The Community (map + directory) and the planned backlog ideas (e.g. customizable main navigation).
> The T6 launch gate (`docs/qa/SYNTHESIS-2026-11-03.md`) is the LAST step, not the next one.

- [ ] EN/AR toggle + RTL (centralized strings dictionary first).
- [ ] Identity model with optional-PII slots from day one (zero-PII default;
      deviations per-feature, opt-in, minimal, disclosed).
- [x] ~~Recovery PIN at sign-up~~ — **dropped 2026-11-06** (accounts use email + password + reset). Was: (user-chosen 4–6 digits; recover via
      unit+village+PIN, rate-limited). Fallback: optional email magic-link
      (disclose if adopted).
- [ ] Control-panel UI rework: explicit-state controls (toggles / segmented
      groups), event-night mode where "Mine" collapses to one giant
      availability switch.
- [ ] Candy-level indicator: quantized four-level supply state; pin fill
      drains; top state = surplus signal.
- [ ] Crowd reporting "this home is out": 1 report → owner banner; 3+ →
      "reported out ❓" state, never auto-toggle; owner confirms or
      clears+locks 30 min; localStorage dedup.
- [ ] Suggested walking route: nearest-neighbor + 2-opt loop over stocked
      homes, polyline + optional Google Maps handoff; recompute as homes go out.
- [ ] Kilometers-walked counter: strictly client-side, localStorage,
      "at least X km" framing; community total only as explicit opt-in.
- [ ] **Facility booking module** — **tennis + basketball courts only, NO padel (Zee 2026-11-06;
      the schema's `jc_facilities.kind` still says padel|tennis|other → change in the Courts migration)**: per-facility slot
      grid; anti-squatting rules (advance window, max slot length, per-villa
      caps) mandatory; one-tap cancellation; admin slot-blocking; "official
      community-management bookings take precedence" on the booking screen;
      feature-flag kill switch. Prerequisite: facility inventory.
- [ ] **Find a Game / "looking for players"** (Zee 2026-11-04, item 9): post sport + usual availability, others join;
      opt-in contact, auto-expire, tap-to-reveal. → ROADMAP "After launch" (inside Bookings).
- [ ] Privacy-clean analytics: anonymous hit counter in our own backend — no
      cookies, no IPs, no third parties.
- [ ] Per-event safety info block (static: security number + agreed meeting
      point; stores nothing).
- [ ] Pet directory (concept canvas exists): owned / community / stray-under-care
      boards, care record, missing toggle; passcode-gated; no donations. → ROADMAP R5 (R5a done 2026-11-10; R5b-1 residents 2026-11-11; next R5b-2 Map, R5c photos, R5d Organizer Tools).
- [ ] 2026-11-11 (R5b-1) **Pet card's home has no type**: `jc_pet_card` sends `{village, building, number}` only, so the
      Pets page shows a neutral "Home 12" instead of "Villa 12" / "Townhouse 7" / "Apt 304, B2" (a guessed "Villa" would
      be wrong for apartments). Fix: add `type` to the card in a small follow-up migration, then use `jcHomeLabel`.
- [ ] 2026-11-11 (R5b-1) **Native-speaker review: ~130 new AR Pets strings** (`pt_*`, `help_pets_*`, `help_pet_*`,
      `mh_my_pets`, marked DRAFT in `strings.js`). Pre-launch, together with RM-b's 19 section-name strings.
- [ ] Haq Al Laila event theme (~Sat Jan 23, 2027 ±1 day): indigo/gold lantern
      palette; native-speaker review before launch.
- [ ] December holiday-lights map re-skin (idea).

- [ ] Per-event admin grant link `?eventadmin=` → fragment (`#eventadmin=`) like R4b-1a's invites, so the token stays out of logs / Referer and the sign-in `next` (Zee 2026-11-08, R4b-1 plan Q2: "later, own small PR").
- [ ] Launch prep: move the SQL suite's fixtures off `jubail` (a test community) and drop the `00_grants` abort — required before any real Jubail account (R4b-1 plan, super-admin track).

- [ ] 2026-11-09 (Zee) **Parcel for another home**: a finder tells the household "I have your parcel" without
      WhatsApp. Leaning: structured, not free chat — sender picks the home + one of "collect from <my home>" / "left at
      your door" / "with security"; the household answers "Thanks, coming" / "Collected"; 72 h expiry, rate-limited,
      the sender's home shown only to that household; "this home isn't on Commons yet" said BEFORE writing.
      **Blocker: a notification channel** (Web Push for the installed app on iOS 16.4+, and/or email after SMTP) —
      without it, the note sits unread while the WhatsApp post gets seen. Post-launch; /plan-change first.
- [ ] 2026-11-09 **Codes section after code retirement**: once codes are retired (manifest R4a-3 "Code retirement"
      steps; needs ≥ 2 invite-made community admins in different homes), hide the admin / organizer code rows and
      "Enter Another Code", and make `jc_admin_code_rotate` refuse retired scopes. The join code stays. Pre-launch.

- [ ] 2026-11-10 (Zee) **Organizers rename modules** → scheduled as ROADMAP **RM**, next (before R5b). RM-a applied (PR #88); RM-b client.
- [ ] 2026-11-10 (Zee) **Buttons follow a renamed section**: hub-card buttons ("See Events", "Book a Court", "Add a Pet") and
      the Events back label still use the built-in words after a rename (RM Q1 kept sentences generic). Option: per-module
      button text in `module_labels` (EN + AR, same allow-lists), or name-free verbs ("Open", "Book Now").
- [ ] 2026-11-10 (RM-a security L1) **`jc_assert_admin` cross-community filter**: the code-grant lookup doesn't check
      `g.community_id = v_comm`. Latent while an account belongs to one community; fix in its own migration + test before
      any multi-community account (super-admin track).
- [ ] 2026-12-17 **Flaky Chromium test**: `account.spec.js:613` "JWC remembered community: new tab + saved app keep
      ?community=e2e; a later link switches it": `context.newPage()` at line 639 (right after `app.close()`) hung to the
      30 s timeout with "Protocol error (Target.createTarget): browserContextId" (#102, run 50039418309, shard 1; 650 of
      651 passed; not re-run). Seen once: find the race around closing the first page before opening the next.
- [ ] 2026-11-11 **Flaky WebKit lane**: `courts.spec.js:271` "a failed Private switch puts the tick back and says why" fails (2026-11-11 PR #94: fails 1 in 5 locally on WebKit; same run also failed `courts.spec.js:589` "Past: no home" once — 5/5 locally, CI-only so far. **PR #95 (2026-11-11) failed both again** — `:589` is now 2/2 on CI Linux WebKit: treat as a real CI-only bug, not noise.)
      ~2 in 5 on WebKit (macOS), independent of RM-b; on CI Linux WebKit also `courts.spec.js:475` / `:589` ("navigation
      interrupted by another navigation to /commons/home/"). The lane is non-blocking, so flakes hide real findings (RM-b
      finding 11 was nearly missed). Fix the races, then make the lane blocking.
- [ ] 2026-11-10 "**What's On in Abu Dhabi**" off-island events calendar — blocked on who keeps it updated.
- [ ] 2026-11-10 **Resident submissions for events** (separate from Neighbourhood Edit recommendations).
- [x] 2026-11-09 (R4c security L5, closed 2026-12-16: promise removed from app copy; Privacy Policy names the map providers) **"No third parties" vs map tiles**: map pages fetch tiles from OpenStreetMap / Esri (IP + tile coordinates). Soften `join_privacy` ("map tiles load from OpenStreetMap / Esri") or self-host tiles. Pre-launch.

## Done

- [x] 2026-11-02 — Monorepo switchover: pushed, old repo Pages disabled +
      archived, folder serves identical URL.
- [x] 2026-11-02 — `jh_stats` RLS lockdown + `jh_snapshot` execute revoked
      (`supabase/signalpost/migrations/20261102160000_jh_stats_rls_lockdown.sql`).
- [x] 2026-11-02 — dashboard.html escapes village names (stored-XSS hardening).
- [x] 2026-11-02 — Stack Manifest rewritten for the monorepo.
- [x] 2026-11-02 — jh_admin_* brute-force tar-pit + failure counter
      (`supabase/signalpost/migrations/20261102170000_jh_admin_tarpit.sql`).
