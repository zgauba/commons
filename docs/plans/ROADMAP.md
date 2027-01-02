# Jubail Commons — roadmap to launch

> **The plan of record (2026-11-06).** Synthesized from: Zee's ideas summary (Oct 4 – Nov 6 planning
> conversations, `commons-ideas-summary.md`, shared 2026-11-06), `docs/plans/backlog.md`, the T2–T5 plans,
> `docs/qa/SYNTHESIS-2026-11-03.md` (T6 launch gate) and Zee's decisions in session. **When this file and
> another plan disagree, this file wins; when this file and live infra disagree, live wins — fix this file.**
> The private Ops Reference still holds community context, contacts and codes (never this repo).
> Deferred review findings + Known Gaps folded in by `docs/qa/SYNTHESIS-2026-11-06.md` (marked "synthesis" below).
> Rule from that pass: a deferred finding ships with the phase that already touches its code.

## The launch rule

**Every module at launch (Zeeshan 2026-12-26: "all need to be there for launch", the parcel alert included):** Commons launches
to Jubail residents with Events, Courts, Pets, Community Cats, The Community (map with places, parcel alert), Marketplace and
Borrow switched on, each with its phone notifications, plus the digest email, once all of it is built and the launch gate (R8)
passes. The launch gate is still the **last** step before residents. The `e2e` test community stays the place to try
everything; Jubail's modules stay OFF until R8. The launch date is Zeeshan's call.
(Replaces "Events alone at launch", 2026-12-09. Older lines below that say Events-first or "after the Events launch" are history.)

## Build order (re-cut 2026-12-10 for the Events-first launch)

**Path to the Haq al Laila launch, in order.** Each step's detail stays where it sits further down.

| # | Step | Where | Status |
|---|---|---|---|
| 1 | SN-2: name required at sign-up | "SN-2" below | ✓ done 2026-12-10 (#27, #28) |
| 2 | AG-1: give admin roles by email (+ masked email on the Admins list) | "AG-1", "Masked email…" | ✓ done 2026-12-10 (#31, #32) |
| 3 | AM-1: community admins switch modules on / off | "AM-1" | ✓ done 2026-12-11 (#36, #37) |
| 4 | Popup-tap fix + per-event admin link `#eventadmin=` | "Moved from `backlog.md`" | popup-tap ✓ 2026-12-11 (#34); `#eventadmin=` ✓ 2026-12-11 (#39, EAL) |
| 5 | Organizer "Share to WhatsApp" (event screens) | "Email" rule 8 | ✓ done 2026-12-11 (#40, WSH, `docs/plans/WSH-contract.md`) |
| 6 | **Feature batch before launch prep** (Zeeshan 2026-12-14: "I do not want to get into R7 or R8 before we have [these] done … as quickly as possible", in parallel where possible): **R6 The Community**, **Pets profile v2**, **MK Marketplace** (Zeeshan 2026-12-14: in this batch too), then **Commons home v2** last (its tiles and "For you" draw on the other three) | "R6", "Pets profile v2", "MK", "Commons home v2" | ✓ done 2026-12-15: PV2 (#53, #56, #58), R6 (#54, #57, #63), MK (#55, #59, #60, #61, #62), HV2 (#66, #67, #68); lane integration PR closes it (shared changes applied, lane markers removed) |
| 7 | **Web push notifications** (Zeeshan 2026-12-15: before launch) | "Web push notifications" | plan written 2026-12-15 (`docs/plans/WP-plan.md`: WP-a DB → WP-b service worker + Notifications → WP-c sender → WP-d Events kinds); **WP-a ✓ applied live 2026-12-15** (`20261216090000 wpa_push_subs`, `docs/plans/WP-a-contract.md`); WP-b ✓, WP-c ✓ applied live 2026-12-16; **WP-d ✓ applied live 2026-12-16** (`20261216150000 wpd_event_pushes` + `20261216160000 wpd_drop_over_cap`, `docs/plans/WP-d-contract.md`): Events kinds queue; device check by Zeeshan pending (contract row 9) |
| 8 | R7, Events-launch slice (list below), incl. the **Help site** (Zeeshan 2026-12-15: before launch) | "R7", "Help site" | in progress; order set 2026-12-22 (below the table). **Checked against the merged pull requests, 2027-01-01.** Done: Help site (#130, #131), Help entry points HLF (#136), server-side consent gate CGT (#129, live), admin.js split ADS (#123), Platform metrics MET-b (#118), first-run messages FRM-a to FRM-d (#187, #194, #196, #199), re-consent RCN (#195, #200), stacked logo HDS (#167), help-copy review for Events (HCR, #206), RBR stage 1 (#204), stage 2 light mode (on since #245), stage 3 the redesigned screens (complete 2026-12-31), the Community map CMP-b / c / d (#286, #291, #293). Done since: the digest's first real email (DIG-b5 part 2, #307), notification totals (NTK), the residents' road-incident list. **The two Cats gaps, CVP (2027-01-01, `docs/plans/CVP-contract.md`):** a problem flagged on a feeding visit notifies the coordinators, and a vet visit updates the cat's record; with it, Email Digest has its own row in My Home → App (Zeeshan 2027-01-01). Still open: the digest's trial morning (DIG-d), "Cats: gaps against the team's list" below R7's entries in "After launch" (Zeeshan decides which come before launch), then R8 |
| 9 | R8 launch gate, with **every module** switched on for Jubail (Zeeshan 2026-12-26) | "R8" | |

**Order set by Zeeshan, 2026-12-22:** test cleanups (TCL) → **APP** → **FBR-b** → **EVL**, with NTB3 and first-run messages beside them → **batch 6 fully merged** (FRM-b, FRM-c, FRM-d, RCN-a, RCN-b) → **RBR stage 1, the rebrand** (Zeeshan 2026-12-23: next after batch 6, before any R8 work; stage 1 merged and live 2026-12-25 (#204), see its entry under R7) → the R8 work → **RBR stage 2, light mode** (Zeeshan agreed this order 2026-12-25; starting it still needs Zeeshan's own go) → **RBR stage 3, the redesigned screens** (Zeeshan 2026-12-27; needs its own go) → **CMP-b / CMP-c / CMP-d** (Zeeshan: "CMP needs to be done... but lets do it after R8"). CMP is still pre-launch: it is built after the R8 work and before residents are invited. **Zeeshan sets the launch date** ("I decide when the launch is"); no item is cut or moved to after launch to meet a date. **Status 2026-12-23:** TCL ✓ (#174), APP ✓ (#176), MH3 ✓ (#178, My Home tabs Household · App · Account), NTB3 ✓ (#179); FBR-b ✓ (#181); EVL ✓ (#183); B5 ✓ (#185: Privacy Policy 1.1, consent version 2026-12-23, in force 2026-12-26 00:00 UTC); FRM-a ✓ (#187); next FRM-b, with FRM-c / FRM-d beside it (`docs/plans/FRM-plan.md`). Batch 6 in flight 2026-12-23: PTT #193, FRM-b #194, RCN-a #195, FRM-c #196; FRM-d and RCN-b after RCN-a is live. Then RBR stage 1. **Status 2026-12-24: batch 6 done** (FRM-b #194, FRM-c #196, RCN-a #195 live, RCN-b #200 live and checked on a live account, FRM-d #199; follow-up #201: the consent screen shows one general line, not per-version detail; lane markers and worktrees removed). RBR stage 1 ✓ merged 2026-12-25 (#204, "RBR" under R7). Small leftovers, done 2026-12-26 (SMK, `docs/plans/SMK-contract.md`): `docs/qa/frm-c` Community intro screenshots retaken; `tests/e2e/smoke/real-backend.smoke.js` follows today's sign-up (name, both consent boxes, required pin, Stay in the loop), proved on the stubbed backend in CI and by one live run on `e2e`. **Status 2027-01-01:** stage 2, stage 3 and CMP-b / c / d are live; what is left before R8 is in row 8 of the table.

**R7 items on the launch path:** ~~SQL suite fixtures off `jubail` + drop the `00_grants` guard~~ ✓ SQLFIX
2026-12-11 · ~~`jc_assert_admin` community check~~ ✓ AAC 2026-12-11 (#41) · ~~join wrong-community help~~ ✓ JWC 2026-12-15 (#73) · ~~retire the shared `events`
organizer code~~ ✓ RE-1/RE-2 2026-12-14 · ~~structural
audit of the grant model~~ ✓ audited 2026-12-12 (`docs/qa/grant-model-audit-2026-12-12.md`: 0 critical / 0 high, 5
medium; fixes go in the retire-code migration, G5 with the account-deletion fixes) · ~~help-copy review for Events + the shared screens (Commons home, My Home, Organizer Tools)~~ ✓ HCR 2026-12-25 · **Help site**
(resident user guide + organizer guide; replaces the separate organizer guide item) · ~~Halloween site retirement~~ (site gone: zgauba.github.io private, Zeeshan 2026-12-19; only the SignalPost `jh_` data deletion is left, his call when) · ~~free-tier decision~~ stay on Free (Zeeshan 2026-12-19) · ~~CNS server-side consent gate~~ ✓ CGT 2026-12-19 (#129, live; R8 "Legal pack").
**Not on the launch path** (Zee 2026-12-10): per-community split of App Health can wait until after launch.

**Must be done before launch, found on Zeeshan's phone 2026-12-26** (Zeeshan: "yes on both fixes"):
- **Rounds from here** (Claude's proposal 2026-12-27; Zeeshan: "yes start round A in the new session"). **A:** build BLK and RHC side by
  side, plan NTF-b meanwhile. Proposed after that, not yet agreed: **B:** NTF-b + light mode, plan NTK and the digest; **C:** NTF-c + the
  Community map. NTF, NTK and the digest share the sender, so one at a time; light mode and the map never together; live migrations one at a time.
- ~~**RHC: database rehearsals run on a separate copy, never on the live database.**~~ ✓ done 2026-12-27 (`docs/plans/RHC-contract.md`).
  A rehearsal held a lock on `auth.users` for a minute or two; at 11:45 on 2026-12-26 Zeeshan's sign-in renewal waited 35 s, failed (504)
  and signed him out. Now `tests/sql/rehearse.sh` runs on a throwaway copy on the Mac mini, a rehearsal sent to live is refused, and
  live is checked with `tests/sql/compare_live.sh`. Steps: `docs/rehearsals.md`.
- **BLK: no blank page while the sign-in check is slow.** Every member page draws only its header and footer until `jcState()`
  answers. Show "Loading…", then a clear message with Try Again. Built right after PN.
  ✓ **Built 2026-12-27** (`docs/plans/BLK-contract.md`), and a sign-in renewal the server fails no longer signs anyone out.
- **PRL: a password-reset link that fails tells the truth.** ✓ **Built 2026-12-27** (`docs/plans/PRL-contract.md`): a server failure no
  longer reads as "expired", and a failed link never opens the password form of whoever is signed in.
  - **PFG** ✓ **Built 2026-12-27** (`docs/plans/PFG-contract.md`): a new-password form left open in one tab refuses to save if someone
    else has signed in since.
- **LSI: signed out, a tap on a Marketplace or Borrow notification ends on the home after sign-in, not on the listing** (found building NTK-b, 2027-01-01; so since NTF). `jcSafeNext` in `api.js` has no entry for `marketplace/?listing=`. ✓ **Fixed 2027-01-01** (`docs/plans/LSI-contract.md`).
- **NTAP: a notification tap must open its page when Commons is already open in the background** (iPhone; WebKit bug 263687).
  NTAP (#226) failed on the live app. NTAP2 (#228) puts the link in the notification itself (Apple's own format); works on his iPhone
  with the test notification, 2026-12-27.
- **NTK: see whether a notification was shown and opened** (Zeeshan 2026-12-27: "yes add the tracking to the roadmap"). Plan: `docs/plans/NTK-contract.md`. ✓ **Live 2027-01-01** (#304; database, app, sender version 11). Still to check: the first real send and the first finished day's count. **Zeeshan said to build it, before launch (2027-01-01: "Yes to all three questions", one being "Build notification totals before launch? I recommend yes, so its privacy line goes into the single legal update.").** **Totals only** (Zeeshan 2026-12-30: "Totals only"): sent and opened per kind, last 7 and 28 days, for the owner only, on Platform Metrics. No list of single notifications: in a small community its time can point to one person. **"Shown" is left out** (Zeeshan 2026-12-30: "Leave it out"): iPhones don't report it for our notifications, and asking them to could replace a real one with an empty "Commons" on some phones. So tracking can't explain a notification that never appeared. For about a week after the sender goes live, "None opened in 7 days" can show wrongly: notifications sent before it count as sent but can't count as opened. Needs Privacy Policy line P5 before residents join (text ready in `LAUNCH-legal-help.md`).
- **Notifications that never appeared after turning them off and on** (his iPhone, 2026-12-26 19:22 and 19:25): accepted by Apple, not seen;
  later ones arrived once the app had been reopened. **Closed (Zeeshan 2026-12-29: "don't worry about why the two notifications never appeared"):**
  no search for the cause; look again only if it happens again.
- **A fifth person waiting to join a full home notifies the community admins** (Zeeshan 2026-12-29: "Yes"). Its own small change after NTF-c, same sender. ✓ **Done: NTF-d, live 2026-12-29** (zgauba/commons#252, `docs/plans/NTF-d-contract.md`; row 13 proven: live = the repo with 0 unexplained, sender version 7 read back the same as the branch, commons.ae serves the 6 changed files). Undo the app part: `git revert -m 1 d73d6a0b747c`.
- **Repeated requests to join the same full home** (security review of NTF-d, 2026-12-29, Low, older than NTF-d): one person can accept invite after invite to a full home, and each adds a row to Waiting for You. Its own small change: a second request for the same home, while the first waits, adds nothing. ✓ **Done: RJR, live 2026-12-30** (#271, contract `docs/plans/RJR-contract.md`).
- ✓ fixed 2026-12-31 (SMF, `SMF-contract.md`). **Waiting for You keeps people who no longer need it** (found by RJR, 2026-12-30, Low): someone who asked for a full home and then joins it by another link, or gets another home, stays on the list until an admin declines; Approve answers that they already have a home. Its own small change.
- ✓ live 2026-12-31 (RMV, #284, `RMV-contract.md`). **Someone removed as a member, but whose account isn't deleted, can still read what every member reads** (found in CC-8a's security review, 2026-12-30; existing behaviour, not caused by it): the account stays a member account. Once Protocols is in use, this also covers phone numbers on the pages for everyone. **Decided (Zeeshan 2026-12-31: "Yes"):** Remove in Organizer Tools → Households also takes the person out of Commons; to come back they need the residents' code. Leaving a home by themselves stays as it is. Its own pull request (RMV), built after the join-request database part (SMF).
- ✓ **Help opened from the iPhone app** (Zeeshan 2026-12-31: "I have the site marked as light but when I opened help it was dark"): it opens in the app's look, language and community (SMF, 2026-12-31). Still to see on a real iPhone.
- ✓ fixed 2026-12-31 (SMF, `SMF-contract.md`). **The Cats page keeps what it has loaded until it is closed or reloaded** (CC-8c's security review, 2026-12-30, Low; stations, notes and reports already did): it should clear when the account on this phone changes. Its own small change, for the whole Cats page.
- ✓ fixed 2026-12-31 (SMF, `SMF-contract.md`). **Phone numbers in the page editor read in the wrong order in Arabic** (found by CC-8c, 2026-12-30, Low): only the line under a row, only for the person editing, in Info Pages and in Protocols. `info-editor.js`.
- ✓ fixed 2026-12-31 (SMF, `SMF-contract.md`). **Deleting an account while waiting reopens that person's link**: the request's person is cleared with the account (requested_by is set null on delete), so the link counts as unused again until it expires.
- ✓ fixed 2026-12-31 (SMF, `SMF-contract.md`). **A request can wait without a new alert**: if an admin resolves the over-limit notice without deciding, a repeat request gives no new alert, though the request stays on Waiting for You. An old request can also absorb one made after the home changed hands.
- ✓ fixed 2026-12-31 (SMF, `SMF-contract.md`). **Accepting an invite at the instant its sender leaves can deadlock once**: one takes the invite, then the home; the other the home, then its invites. It works on retry. Reproduced with two real sessions while fixing it.
- ✓ fixed 2026-12-31 (SMF, `SMF-contract.md`). **After an approval at the same moment the app gives the wrong advice**: it says "You already belong to a home. Leave it first in My Home", which could make someone leave the home they just got. It should read the account again and open Household (home.js, doAccept). App only.
- ✓ fixed 2026-12-31 (WFA, `WFA-contract.md` row 10). **The claim form gives the same wrong advice** (SMF's code review, 2026-12-31, Low): when an admin approves someone's request while they have the claim form open, Claim still says "You already belong to a home. Leave it first in My Home". SMF corrects this for accepting an invite only. Its own small change, in `home.js`.
- ✓ live 2026-12-31 (WFA, #284, `WFA-contract.md`). **Waiting for approval, said again** · DB + app · someone whose invite needs an admin's approval (home already has 4 members) is told once; opening My Home later shows Your Home as if nothing had been asked. The app isn't told they are waiting. Found while planning RB3-h, 2026-12-30. **Decided (Zeeshan 2026-12-31: "Yes"):** My Home keeps showing it. A small feature of its own (WFA), with a picture for Zeeshan first, built after the join-request database part (SMF).

**Also before launch since 2026-12-26** (this was the "after the Events launch" list; switched on for Jubail through AM-1 at R8): Cats pre-launch work
(✓ CC-6 import into `jubail`, live 2026-12-31; the two account-deletion DB fixes; what CC-6 leaves open is under Community Cats) →
**PN parcel alert** (Zeeshan 2026-12-16: push + Commons home card + digest email; built once WP-c is live, switched on together with The Community; detail under
"Parcel notice") → switch on The Community, Pets v2, Marketplace and Commons home v2 (built in step 6) → help-copy review
for each module as it switches on. Then the "After launch" list at the end of this file.

## Done (as of 2026-11-10)

| Phase | What shipped |
|---|---|
| T1–T4 | Halloween close-out + baseline (124 homes); Commons schema for every module (identity/homes, events, courts, pets) — RPC-only, RLS deny-all; rate limits; snapshots, state-change log, visit counter, health probe, cleanup jobs, canary |
| T5.0–T5.1 | Accounts (email + password + reset), join code, home claim + required pin, household invites, tab bar, hub, auto-update; Events for residents with Halloween parity |
| T5.2 | Organizer Tools (templates, question builder, kinds homes / one place, looks, sign-ups tab, pin moves, banner, CSV, per-event admins), event looks + pins, **event day** (two-sided switch, supply gauge, crowd reports + "We're Not Out", 2-min refresh), App Health & Notices, page help "?", Organizer Tools sub-menu, event Admin button, DB hardening |
| T5.3–T5.4 | Feedback to the platform owner (email via Resend); Coming Soon stage |
| R0 | WebKit e2e lane in CI (non-blocking until green ×2); its first catch fixed (map buttons over pin popups) — PR #62 |
| R1 | Organizer Tools → Community → **Households**: list by village, invite Approve / Decline, home edit, directory hide, member remove, admin log, notice → home — PR #63 |
| R2a | Events audit fixes: events end + auto-close 24 h later (stats always taken), vacated homes start clean, treat-night templates, homes events need a date, hidden households told, banners go with their event — PR #64 (DB `r2a_events_audit`) |
| R1.1 | Households: fix / set a home's pin (map + confirm naming the home + Undo) — PR #67 |
| R2b-1 | Organizer event-night acts (mark a home done / open, set or clear its supply, remove a no-show; household told, never who) + event page polish (Admin button on the title line, full-screen map) — PR #68 (DB `r2b_1_organizer_acts`) |
| R2b-2 | Per-event safety box (security line + lost-child meeting point), holiday lights look + template, clean event text on write — PR #69 (DB `r2b_2_safety_lights`). **R2 complete.** |
| R3 | App shell: "Save as an app" (R3b), your bar + start page + Settings (R3a), accessibility pass with shared WAI-ARIA tabs (R3c). **R3 complete.** |
| R4 | Courts: schema to spec + module / unified per-person admins (R4a–R4a-3), Admins screen + court editor (R4b-1), admin Day view (R4b-2), residents book (R4c), My Bookings → Past (R4d) — PRs #71–#85. **R4 complete** (Courts stays off for Jubail until R8). |
| R5a | Pets DB to spec (known & fine, territory, care record, sightings rules + retention, missing-pet show-home opt-in, members-only WhatsApp group link) — DB `r5a_pets`, applied 2026-11-10. Clients next: R5b / R5c / R5d (`docs/plans/R5-pets.md`) |
| B-1 | Courts → **Bookings** (section name, "Book a Court or Pitch", "place" wording EN/AR) + **Football** kind (never soccer; DB CHECK widened) — PR #145 (DB `b1_football_kind`, applied 2026-11-17) + PR #146 (app). Follow-ups F1 (server cancel reasons say "Court", English-only) and F2 (EN/AR key-parity test) in `docs/plans/B-1-bookings-football.md`. |
| Sign-up name | Sign-up asks for an optional **display name** (Zee 2026-11-17: buried in My Home → Account, nobody filled it — 1 of 5 live accounts), who-sees-it text under the field; saved after joining, never blocks it; disclosure copy fixed (organizers see it too; Account help no longer says "never your name"). Backlog: someone already signed in who then enters a join code skips the account step, so is not asked (My Home only). **Backlog (security review M1, DB):** harden `jc_display_name_set` — `jc_clean_line(left(p_name, 200))` + strip bidi overrides, BAD_NAME if nothing is left; show the masked email beside names in organizer rows (impersonation). |
| Link Done | A **Done** button beside Copy / Share on every one-time link box (Admins screen, per-event admins, household invite) closes it so another can be made; asks first only if the link was never copied or shared (it can't be shown again) — Zee 2026-11-17. |
| DL-1 | **Desktop layout** (Zee 2026-11-17): at ≥ 900 px resident pages are a 600 px column; Organizer Tools (`<body class="wide">`) goes up to 1200 px with forms kept at 600 px and card lists (events, sign-ups, households, pets, stray reports) in columns (`.jcgrid`); timelines stay one column; tab bar centred; `.jcsplit` (list beside map) ready for Community Cats. Phones unchanged. Tables deferred to the Cats register. |
| PV-1 | **Photo viewer** (Zee 2026-11-17): tap a saved photo (pet page, My Reports, Organizer Tools stray reports + stray editor) → full screen; Close / Escape / tap outside (never the end of a swipe); several photos: "n of t", previous / next, arrow keys, swipe, mirrored in Arabic. List cards keep opening the pet. Shared `jcPhotoView` in `pet-photo.js`, same signed URLs (no extra downloads). Plan `docs/plans/PV-photo-viewer.md` |

Detail: `docs/architecture.md` (Stack Manifest) and the reviews in `docs/qa/`.

## Pre-launch phases (in order)

Each phase ships as one or more PRs through `/plan-change` → `/ship-pr` (and `/db-rehearse` when it has a
migration). "DB" = needs a migration.

### R0 — WebKit test lane (synthesis S1, KG 17)  ·  tests only  ·  ✓ done 2026-11-06 (PR #62)
- Add a Playwright `webkit` project to the e2e suite and CI — three shipped bugs were iPhone-Safari-only and
  Chromium CI passed them. Non-blocking until green twice, then blocking. Flakes beyond one PR → their own
  test-only PR. Real-iPhone checks stay in R8.

### R1 — Households (Organizer Tools → Community)  ·  app only  ·  ✓ done 2026-11-06 (PR #63)
Community admins have database functions for homes but **no screen** — and invite requests over a
household's member limit currently have nowhere to go.
- Households list by village: home label, pin status, members (display name or masked email — never the
  full address), hidden-from-directory flag, pin flags; per-village counts (adoption).
- **Pending invites over the limit → Approve / Decline** (`jc_admin_invite_decide`).
- Fix a home's village / type / number (`jc_admin_home_edit`); ~~hide / show in the directory~~ (removed by HH,
  2026-11-12); remove a member, optionally deleting the account (`jc_admin_member_remove`).
- Admin log (`jc_admin_log_list`); links from App Health notices ("household left", "pin far away") to the home.
- Verify each RPC's live shape before building (they date from S1, never exercised by a screen).

### R1.1 — Households: fix a home's pin  ·  app only  ·  ✓ done 2026-11-06 (PR #67)
- Zee 2026-11-06: "Fix pin" / "Set pin" per home in Households, reusing the Sign-ups tab pin move (map +
  confirm naming the home + Undo) and the existing `jc_admin_home_pin_set` (clears pin flags, resolves the
  "pin far away" notice).

### Event page polish  ·  app only  ·  ✓ done 2026-11-07 (shipped inside R2b-1, PR #68)
- **Admin button on the title line**, not its own row (Zee 2026-11-06 screenshot: it pushes the title down).
- **Full-screen map button** — a CSS expand with a close ✕ (iOS Safari has no element Fullscreen API);
  Leaflet `invalidateSize` after resize; pins, popups, Find Me, Map Labels / Street keep working.
- Check the thin horizontal line across the map in iOS Safari (likely a tile seam); fix if it reproduces.

### R2 — Event-night extras + Events audit fixes  ·  DB  ·  ✓ done 2026-11-07 (R2a PR #64, R2b-1 PR #68, R2b-2 PR #69)
**R2a — Events audit fixes** (`docs/qa/events-qa-2026-11-06.md`; Zee 2026-11-06: fix all of them). Ships first:
it changes existing behaviour, and R2b builds on the same functions.
- **D1 + L1** — when a household leaves a home, its sign-ups lose the organizer's "hidden" flag and their spot,
  so the next family starts clean. The same household withdrawing + re-joining stays hidden.
- **D2** — at an event's end time sign-ups stop and the event moves to Past; a scheduled job closes it
  24 h after the end time, so its stats snapshot is always taken. Undated events are exempt. Needs a
  test that fails today (the live `e2e/halloween-test` row is the example).
- **F1** — the Halloween + Haq al Laila templates turn on switch, supply and crowd reports.
- **F2** — publishing a homes event asks for a start date (event day needs one).
- **U1** — a hidden or directory-hidden household sees "Your home isn't shown on the map" on My Sign-Up.
- **U3** — closing an event clears any banner about it; revoking an event admin clears their banner.

**R2b — Event-night extras** (plan: `docs/plans/R2-event-night.md` — R2b-1 = organizer acts → household told,
R2b-2 = safety block, holiday lights, clean text)
- **Organizer marks a home out** (Zee 2026-11-06: yes) — organizers + that event's admins set a home's
  live state / supply on event night; admin-logged; the household sees it on My Sign-Up. New RPC (never
  change `jc_entry_live_set`'s signature).
- **Per-event safety block** — community security number + agreed lost-child meeting point, set in the
  editor (`jc_events.safety` + the `safety` feature flag already exist); shown on the event page.
  Stores nothing about people; children are never named or matched to homes.
- **Holiday lights template** (Zee 2026-11-06: "just another event template") — a homes event: each
  decorated home is a stop; its own look (needs `holiday_lights` added to the `jc_events.look` CHECK — same
  migration) + template questions (e.g. best viewed from: street / garden; lights on until …).
- **Free a no-show's place** (synthesis; T5.2 3b #9 / PR 4, deferred by Zee to a DB PR) — organizers / that
  event's admins withdraw a sign-up; admin-logged. New RPC.
- **The household is told** (synthesis; 3a) — when an organizer moves its pin or marks it out, My Sign-Up says
  "adjusted by an organizer" (no organizer named).
- **Clear a supply level** (Zee 2026-11-06; R2b-1) — tapping the selected "How much is left" level again clears it.
  New RPC; `jc_entry_live_set`'s signature unchanged (its null means "leave as is").
- **Clean event text on write** (synthesis; KG 16) — `jc_clean_text` on event title / description in the save
  path; stored text left as is.

### R3 — App shell: your navigation, your start page, "Save as an app"  ·  app only
Plan: `docs/plans/R3-app-shell.md` (approved 2026-11-08). Three PRs: **R3b** "Save as an app" (static: manifest,
icons, head tags; installed name "Commons"; no service worker) → **R3a** bar + start page + Settings → **R3c**
accessibility.
- **Settings (My Home → Account):** choose which buttons appear in the bottom bar and their order
  (My Home always stays — Settings lives there); choose the **start page** the app opens on. Saved to the
  account (`jc_accounts.prefs` via `jc_prefs_set`, ≤ 2 KB — exists, unused), so it follows the person
  across phones. Modules that are off for the community never appear.
- **"Save as an app":** web manifest + icons + iOS meta. Gotcha: iOS home-screen apps keep separate
  storage from Safari (sign in again once) and bake in the name at install.
- **Accessibility pass** (synthesis S3) — first a11y audit (`design:accessibility-review`: hub, events, My Home,
  Organizer Tools); fix the tab rows (role=tab without tabpanel / arrow keys, focus lost on re-render — T5.2
  polish #6) as part of the nav rebuild, not before it.

### News on the Commons home  ·  sequenced after R3a  ·  **→ after launch** (tagged 2026-12-09)
- Zee 2026-11-08 (R3 Decision 2): a **News** section on the Commons home (hub) for community and household
  information. Needs its own `/plan-change` (who may post, how long items stay, EN + AR, zero-PII default).

### R4 — Courts: tennis + basketball  ·  DB
Zee 2026-11-06: **no padel**; households book; **no outside coaches** for now; **community admins add the
courts and their location**.
- Migration: `jc_facilities.kind` → `tennis | basketball` (today `padel | tennis | other`; no rows yet).
- Organizer Tools → Courts: add / edit a court (name EN/AR, kind, pin on the map, open–close hours, slot
  length 30–120 min), publish / unpublish, block slots (maintenance, official events, known official
  bookings).
- Residents: per-court day grid, book, one-tap cancel, My bookings; **"Official community-management
  bookings take precedence."** on the booking screen (Master Community Declaration §15.10).
- Anti-squatting (mandatory): advance window (~7 days), max slot length, per-home cap
  (`modules.bookings.per_home_per_day`, default 1) — **values to confirm with Zee**.
- Module flag = kill switch (off the same day if official management ships its own system or asks).
- **Prerequisite: facility inventory (Zee is compiling)** — which courts, where, walk-on vs booked, fees.
  If any court charges, Commons coordinates intent only; payment stays with management.
- Open: no-show handling — wait for real data (booking accountability is a candidate opt-in PII slot).

### RM — Renamable modules (platform)  ·  DB + app  ·  RM-a ✓ applied 2026-11-10 (PR #88); RM-b client in review (`docs/plans/RM-renamable-modules.md`)
Every module has a **fixed internal key** (code, URLs, flag — never changes), a **display name per community**
(EN + AR, in community config) and an optional **brand name** shown as the section title. Applies to events,
bookings, pets now and `directory` (The Neighbourhood Edit) later; **today's labels become the defaults**, so
nothing changes on screen until an admin renames. Names are public-safe → `modules.<key>` config (read via
`jc_config_get`). Needs its own `/plan-change`: where names show (bar, page titles, hub cards, Settings, app
install), length caps for the bar, AR required or falling back, who renames (community admins).

### R5 — Pets of Jubail  ·  R5a ✓ applied 2026-11-10 (PR #86); R5b-1 ✓ (#90, #92)
**Order (Zee 2026-11-11):** remove home hiding (`HH-remove-home-hiding.md`) → **R5c photos** (a photo matters more
than a map for finding a missing pet) → R5b-2a shared map kit → R5b-2b Pets maps / tabs / badges
(`R5b-2-pets-maps.md`) → R5d Organizer Tools. (`docs/plans/R5-pets.md`)
**Re-plan 2026-11-13:** R5b-2b = R5b-2b-0 DB ✓ (#102, applied) → R5b-2b-2a Pets · Strays · My Pets → R5b-2b-2b pet
page (Map tab, mini maps, Add Location Pin, out-alone reports + disclosure) → **scoped `/structural-audit`**
(duplication + cross-module consistency, `commons/` client only, ~4–5 agents; Zee 2026-11-13: once all four modules
are stable, so it compares settled code) ✓ SA-1 #105, SA-2 #106, NF-1 #107, NF-2 #108, NF-3 #109 → R5d; SA-3–SA-5 slot in between.
Schema exists (S4: pets, photos, care log, sightings, missing). Concept: canvas "Jubail Pets Concept" + PDF.
- Directory: **owned** · **community "known & fine"** · **stray under care** (care record: sterilized,
  dewormed, vaccination, under treatment — kept by the carer group).
- Photo, name, species, home. No owner names or phones. Members only (accounts replaced the old
  "viewing passcode" idea).
- **Missing** toggle: card turns red, tops the list.
- Never collects money.
- **Discuss in detail at the start of R5 (Zee 2026-11-06):** the ideas say "report a sighting only
  pre-fills a WhatsApp message — nothing stored", but the schema **stores** sightings (`jc_pet_sightings`:
  reporter, note, location).
- Carer-group access: "one shared link" in the ideas → in Commons terms a per-group admin grant (like
  per-event admins). Confirm.
- **Split decided 2026-11-17:** Pets stays the residents' module (owned pets, missing / found, Report a stray). Strays
  and the volunteer feeding work move to a new module: **Community Cats** below.

### Community Cats  ·  new module  ·  DB + app  ·  needs `/plan-change` (Zee 2026-11-17)
**Purpose (Zee 2026-11-17): visibility for residents, working records for volunteers.** Residents see which cats live
here and how they're cared for; volunteers and coordinators get the detailed records. Test every later request
against this.

**Why:** feedback from the person who runs Jubail's stray-cat feeding and TNVR (trap, neuter, vaccinate, return)
programme. Her sources (private, not in this repo): the working Google Doc "Jubail Cat Community Information" (about 40
cats, about 20 stations, ID cards), the "Locations & volunteer coverage" slide and "Programme Software Data
Requirements (draft)". She needs **colony and case management**, not a directory. Today's Pets module can't hold it:
- sightings are deleted after 30 days and the reporter is removed after 24 h, but she needs full dated history per cat;
- one photo per pet, but she needs several ID photos per cat (before and after summer, both sides);
- no permanent cat ID: her doc already has two different "Caramel"s (Souk, Maha) and "Gwen" filed twice;
- no stations, areas or volunteers; care states are too coarse (status, ear tip, sterilisation and TNVR stage are
  separate facts).

**Decisions (Zee 2026-11-17):**
- A separate module from Pets (named Community Cats: see "Name" below; the display name is renamable per community via RM).
- **Areas are created by coordinators** inside the module, not fixed in config. Jubail starts with Souk, Seef, Nad Al
  Dhabi (East / West as she chooses), Maha, Ain Al Maha. Not the same thing as villages.
- **PII is OK here, where the programme needs it:** volunteer names and contacts, microchip numbers, clinic and
  patient IDs, vet documents, private feeding locations. It's still **restricted to coordinators** (her own rule:
  "restrict private contacts, chip numbers, clinic documents and sensitive locations to authorised users") and
  disclosed on the screen that collects it. Exception to the "PII only when necessary" default, recorded here.
- **Desktop matters:** the coordinator works on a computer (see "Desktop layout" below).
- **No money in the app.** No appeals, contributions, invoice amounts, payments or reconciliation. Bill appeals stay
  in WhatsApp, as today, and people pay the vet directly. The programme does this on purpose: "we don't collect money
  exactly because of the UAE laws" (programme lead, 2026-11-17). Commons must not become the soliciting channel. Revisit
  only after a legal check on UAE donation rules, and then with contributors anonymous by default (most announce
  their contribution publicly, some don't).
  **Giving through the app is not at this stage at all** (Zee 2026-11-17: "baby steps"). A volunteer proposed per-cat
  vet bills, an "I want to help!" button, uploaded payment screenshots and a countdown of what's still owed: declined.
  It would be public solicitation from Zee's app, store bank screenshots, and show unverified amounts. Exploring it
  later needs, first: legal advice on UAE donation rules, Jubail management's approval, and possibly a licensed
  charity to handle it. Told to the volunteers' group the same day.
  **Exception (Zee 2026-11-19, CC-5):** a coordinator may mark a vet visit's invoice as **shared**; residents then see
  that invoice's number and Drive link on the cat (date and what was done, never the clinic or names). Still no
  amounts, appeals or payments in Commons; the document's own Drive sharing decides who can open it.
- **Invoices and vet documents live in the programme's own Google Drive folder**, not in Commons. Commons stores a
  link to the file on the vet visit. Proposed to the programme: a programme-owned Google account (not a volunteer's
  personal one), sharing restricted to specific people (never "anyone with the link"), and a file-naming rule (cat
  ID, date, clinic, what was done). Not a storage-cost decision: about 50 MB a year would fit the free tier; the
  reasons are liability for financial and medical paperwork, their control, and zero build.
- **Two views of a cat.** Residents: name, photos, area, ear-tipped / sterilised, "vaccinated ✓" (no dates), current
  status. Volunteers and coordinators: everything else (vet detail, dates, private locations, document links,
  contacts).

~~**Open: Jubail management.**~~ **Decided (Zee 2026-12-09): no management preview for Cats — there is no need.** Was: the programme runs with Jubail management's approval (they review its plans and meet
with the programme). Community Cats puts that programme into a resident app, so management should see it before it is
turned on for Jubail. Not yet decided how or when; at the latest, part of R8.
**CC-6 is live (2026-12-31):** 4 areas, 20 stations, 46 cats and 10 vet visits are in `jubail` (`CC-6-contract.md`). Still open, pre-launch:
- ✓ 2026-12-31: every station has its real pin (21 stations), and which ones are private is as Zeeshan chose. Before launch: check that no station's label holds a resident's name.
- Photos: 56 for 43 cats, only after someone has looked at each one (`CC-6-contract.md`, "Photos").
- Volunteers: once there are emails and roles.
- The programme's list of data requirements (kept with the private files) against today's app: check each point in the code and file each real gap here. No building.

**CC-9: ready for microchips, and Security's station reference (Zeeshan 2026-12-31: "Yes").** From the cat team's ID proposal. Built after the Places screens (CMP-d); doesn't hold up launch, because no cats are being chipped yet.
- **Microchip, optional:** a status (Not scanned, No chip found, Chipped; every cat starts at Not scanned) and a number that can only be filled in once Chipped. The cat team sees it, residents never do, and nobody has to fill it in. The 2026-11-17 decision kept chip numbers to coordinators: the plan settles whether volunteers see the number or only the status.
- **Security's reference** on a feeding station: optional, for the cat team only.
- **Numbers stay as they are:** one C-001 per cat, S-001 per station. No separate cat number per station (SOU01-001): a sighting already records the cat and the station, and a second number per station makes the duplicates the team wants to avoid. No JUB- or area codes.
- Small database change: `/plan-change`, rehearsal, database and security review.
- **Status, 2026-12-31:** the database part (CC-9a) is live, contract `docs/plans/CC-9a-contract.md`. Volunteers get the status, not the number. The screens (CC-9b) are live (#297).

**Where the real data goes (Zee 2026-12-09):** the CC-6 import loads into **`jubail`**, never `e2e`; `e2e` is for testing
only (its sample data goes with the R7 `e2e` teardown, not before the import). Cats on Jubail stays off until R8 like
every module.

**Roles (new):** *volunteer* (log feeding visits, sightings, incidents) and *coordinator* (create areas and stations,
verify or merge cats, edit, see private fields). Same invite-link → named grant → listed → removable model as every
other admin level (R4a-3). Maybe scoped to an area later.

**Phase 1: replaces her Google Doc**
- Cat register: permanent Cat ID, several photos, name, sex, age or life stage, coat and markings, usual area and
  station, provisional / confirmed ID, **merge duplicates while keeping their history**.
- **Story / personality** per cat (for example "very gentle, loves cuddles, bullied by the other males"), shown to
  residents: cats as individuals, not statistics (volunteer feedback 2026-11-17; promised in the group reply).
- Status (community, clinic or recovery, foster, adopted, transferred, missing, deceased, unknown) with date and source.
- Ear tip (present / absent / unclear, side) kept separate from **confirmed sterilisation** (with its source).
- TNVR stage: needs it, booked, captured, at clinic, returned (date and place).
- Areas (coordinator-created) and **feeding stations**: Station ID, area, pin, landmark, access notes, private
  location flag (for example Upper Terraces, a homeowner's villa: never a public pin), lead, regular feeders and
  backups. Keep old locations when a station moves.
- **Feeding visit form:** checkboxes for routine checks (food, water, cleaned), a headcount, photo thumbnails to tag
  recognised cats, unfamiliar cats or kittens, "flag a problem" opens the issue fields.
- Sightings kept as dated history (no 30-day purge for programme cats); a sighting allowed before a cat is
  identified.
- **Vet log** (moved up from Phase 2, 2026-11-17): per visit, date, clinic, what was done, vaccine, date given, next
  dose due, invoice number, link to the document in the programme's Drive. Medical facts only, no amounts. Use case:
  after a scratch or bite, check the cat's vaccine status in seconds (only as good as the cat's identification; a
  record never replaces seeing a doctor).
- One-time **import** of her doc's cats, stations and volunteers.
- Today's strays (`jc_pets` kind `stray`, care log, stray reports) move into the programme. Report a stray keeps
  feeding it.

**Phase 2:** vet follow-ups and next-dose reminders, welfare cases with urgency, owner
and due date, mother and kitten links, **incidents from anywhere** (road strikes, near misses, complaints, feeding
outside stations; station link optional), volunteer shifts (scheduled / done / missed), area dashboards (filter by
area, date and station; resident figures use the usual area, activity figures use the sighting location).

**Phase 3 (decide later):** printable monthly report for Jubail management (care figures only), stock, partners.
Start with **CSV export** of the figures. **Invoices, payments and contributions are out** (see "No money in the
app" above), not merely deferred.

**Counting rules from her doc** (Phase 2 reports must follow them): count a recognised cat once community-wide;
unidentified headcounts stay visit observations; clinic visits counted apart from cats treated; road deaths once in
total deaths; visit coverage measured against scheduled visits; sterilised residents shown against known residents
plus the unknown count.

**Name (Zee 2026-11-17): Community Cats.** Bar label "Cats"; module key `cats`; Arabic «قطط المجتمع» pending native review. Display name renamable per community (RM).

**Build plan: `docs/plans/CC-community-cats.md`** (`/plan-change` 2026-11-17, approved): Desktop layout → Photo viewer →
CC-1 foundation (module key + coordinator / volunteer roles) → CC-2 areas + stations → CC-3 cat register → CC-4
visits + sightings → CC-5 vet log → CC-6 import → CC-7 Pets just for pets (**CC-1…5 and CC-7 done by 2026-11-20; ✓ CC-6 import live 2026-12-31**) (strays removed, **no data move**: today's
strays are test data; Pets is left as is until then — Zee 2026-11-17). Testers told at CC-4 that Cats is the place for
strays and Pets test strays won't carry over. Decisions recorded there (Zee
2026-11-17): volunteers are an invite-link role on the Cats page only (no Organizer Tools); **no non-cat strays are
cared for, so strays leave Pets entirely** (Report a stray stays in Pets and feeds the Cats queue); volunteers see
each other's names, coordinators see contacts, a removed volunteer's contacts are deleted; Cat IDs are Commons-issued
C-001… (old programme IDs kept as a searchable field). **Tester feedback 2026-11-17** (in the plan): up to 4 photos per
cat (look-alike orange cats); no per-cat "fed" button (one log per station visit); the organizer's optional
"Pin here" step was missed while Report a stray's "Where" was intuitive → every Cats editor reuses the Where flow.

### Pets profile v2  ·  DB + app  ·  ✅ DONE 2026-12-15 (PV2a #53, PV2b #56, PV2c #58)
Make residents' pet pages richer and more fun now that strays leave Pets. Sequenced **after CC-7** (both touch
`pets.js`; no parallel work in the same area). All new fields optional; pet data only, so no new personal data.
- **New fields:** breed (free text with per-species suggestions incl. "Mixed", Arabian Mau, Saluki); sex
  female / male / unknown and **neutered / spayed** yes / no / unknown (same choices as the Cats register `jc_cats`,
  so a roaming owned cat that's neutered isn't trapped again); age = birthday **or** "about N years old" (store year +
  optional month / day; rescues often don't know the date); **size** instead of weight (weight goes stale), with
  guidance per species — dog: small < 10 kg, medium 10–25 kg, large > 25 kg; cat: small < 3.5 kg, medium 3.5–5.5 kg,
  large > 5.5 kg (rules of thumb); no size for bird / rabbit / other.
- **Description → prompts:** owner picks up to 2 short fill-ins (~80 chars): "Known for…", "Favourite spot in
  Jubail…", "Will do anything for…".
- **Badges = standard emoji in chips** (no artwork). Stored as fixed keys; labels in the EN/AR strings dictionary;
  emoji hidden from screen readers (the label carries the meaning). Use widely supported emoji only — **one exception:
  🛟 Proud Rescue** (2021 emoji; label still reads fine where it doesn't render). Display chips, not buttons; in the
  editor they are toggles.
  - **Good to know** (amber tint, shown first; contrast checked in both themes): 🧭 Wanderer (today's `wanderer`
    flag, restyled — must be clearly visible), 🚫 Please don't feed me, ✋ Ask before petting, 🏃 Escape artist,
    🐕 Good with dogs, 🐈 Good with cats, 🧒 Good with kids.
  - **Personality** (neutral chips, **up to 4**, hidden when they don't fit the species): 🦋 Social Butterfly,
    🎾 Playful, 💨 Zoomies, 🏖️ Beach Bum, 🐦 Bird Watcher, 💞 Velcro, 🦉 Night Owl, 🛟 Proud Rescue, 🛋️ Couch
    Potato, 🍗 Foodie, 💬 Chatterbox, ☀️ Sun Seeker, 🥏 Fetch Pro, 👑 Boss of the House, 🌊 Water Lover, 🧸 Gentle
    Giant.
- **Missing pets:** Good to know chips show on the missing banner / poster (finders need "Ask before petting",
  "Escape artist", "Please don't feed me") — **except Wanderer**, which is hidden while a pet is missing (it says
  "don't worry", missing says "worry").
- **Later, not v1:** automatic badges (🎂 birthday this week, Golden Oldie from age, New to Jubail for 30 days) and an
  opt-in birthday shout-out on the Commons home.
- **Wireframes (2026-11-30):** `docs/design/wireframes/pets-v2-r6/` (pet page, missing, edit, list); canvas
  https://claude.ai/artifact/WqLR4fgVoHrcBf6mv2hovU. Answers (Zeeshan 2026-12-14, `docs/plans/PV2-plan.md` §10):
  - Good to know chips: in the hero, under the name.
  - List cards: Good to know only, at most 2, then "+N".
  - WhatsApp: the missing-pet message carries the Good to know labels (not Wanderer); other messages don't.
  - Per-species Personality badges: yes (Bird Watcher cats only; Fetch Pro, Water Lover, Gentle Giant dogs only; …).
  - "About N years" is stored as a birth year and keeps counting up: wanted.

### Desktop layout (shared, every module)  ·  app only  (Zee 2026-11-17)  ·  ✓ DL-1 done (`docs/plans/DL-desktop-layout.md`)
- Today every page is a phone-width strip on a computer (`main{max-width:480px}` in `app.css`, no breakpoints
  anywhere). The coordinator uses a computer.
- One shared layout change: organizer / coordinator screens go wide on desktop (tables, map beside list, filters);
  resident screens stay a centred column, a little wider. Built once in `assets/`, used by every module.
- Before the Community Cats UI, so it's built wide from the start.

### Photo viewer (shared)  ·  app only  (Zee 2026-11-17)  ·  ✓ PV-1 done (`docs/plans/PV-photo-viewer.md`)
- Tap any pet / cat / stray-report photo → it opens large in a modal (close button, Escape, swipe or tap outside;
  next / previous when there are several photos). One shared component in `assets/`, reused by Events and Bookings
  wherever they show photos (cross-module consistency rule).

### Events: village-only events + sign-up limits  ·  DB + app  (idea, Zee 2026-11-11 — needs `/plan-change`)  ·  **→ after launch** (tagged 2026-12-09) unless Haq al Laila needs it
- An event open to selected villages only. Default: **only those villages see it**; optional "everyone sees it, only
  these villages can sign up" (the page says why you can't join). Enforced on the server in `jc_event_signup` (body
  only — frozen signature); new refusal code.
- Sign-up limit for every event kind (today only one-place events have a capacity).
- **A limit per sign-up option, and a waiting list** (2027-01-01, from Zeeshan's weekly scan): kayak trips have so many places per kind of craft. Claude's recommendation: after launch.

### Events map: house-number labels when zoomed in  ·  app only  (neighbour request via Zee, 2026-11-19)
- On an event's map, once zoomed in close (≈ street level), each home pin shows its number ("206") as a small
  permanent label; zoomed out, no labels (they'd pile up). The number is already sent and shown in the List
  (`jcHomeLabel`), so no new data. Match the Courts / venue pin label look (`bklabel`). Needs a light `/plan-change`
  (Localized): check Arabic digits, clustering at zoom ≥ 18, and the Halloween-night pin colours stay readable.
  **Built 2026-11-19** (PR `events-house-number-labels`; review `docs/qa/events-house-number-labels-review-2026-11-19.md`):
  labels from zoom 18; apartments keep their building ("Apt 5, B2"); also fixed every map's Arabic pin labels sitting
  left of their pins. Zoom 18 not yet checked on real home spacing: Zee tests on the phone, adjust if needed.

### Cats: cats and stations on one map  ·  idea (Zee, 2026-11-19)
- Cats have no coordinates of their own; a cat's place is its home station (`jc_cats.station_id`), and only the
  programme receives `station_id` (`jc_cat_json` full). Residents get the area name only.
- Programme (app only): each station pin on the Stations map shows how many cats call it home, and its popup lists
  them (missing in red, tap → cat page). One map, not a second one on the Cats tab.
- Optional: a missing cat's last pinned sighting as its own pin. Needs a per-cat last-sighting position: DB change.
- Residents: would need `station_id` for public stations only. DB change, and a call on whether "this cat lives
  at this station" should be public. Not decided.
- Needs `/plan-change` (Localized for the programme part).
- **Decided (Zee, 2026-11-19):** build the programme version (station pins carry their cats, one map). Missing
  cat's last sighting and the resident version stay ideas. Queued after the events house-number labels.
- **Built 2026-11-19** (PR `cats-stations-cats-map`; review `docs/qa/cats-stations-cats-map-review-2026-11-19.md`):
  programme pins show "· N cats" and turn red when one is missing; the popup lists the cats (missing first), tap → cat page.

### Cats map: dots only, name on tap  ·  decided (programme coordinator, 2026-11-30)
- **Ask:** "just show the dots on the map and then the name comes up when the dot is clicked", so the locations show
  clearly. Her screenshot: zoomed out, the always-on station labels pile up and hide the pins.
- **Cause:** `cats.js` `drawStations()` binds a permanent tooltip (`bklabel`) per station.
- **Fix:** drop the permanent label on the Cats map. The popup already shows the name, area and the cats; its heading
  gains the "· N cats" count. The red dot (a cat missing) stays. Courts and Events keep their labels (few pins / shown
  only from zoom 18). Screen-logic tier, no DB.

### Cats: the Stations tab is called "Map"  ·  done (Zee 2026-12-09)
- The tab holds the layered map (Stations · Sightings · Colonies · Incidents; residents Stations · Incidents) and the
  station list, so it is labelled **Map** (AR الخريطة) like Events, Courts and Pets. The list under the map gets a
  "Stations" heading. The tab id stays `stations` (links and tests). Cosmetic tier.

### Photos: show there is more than one  ·  app only  ·  tester feedback 2026-12-10 (Zee: do now)  ·  ✓ done (this PR)
- A tester added three photos of a cat and asked where to see them outside the editor. Tapping the page's photo
  already opens all of them in the viewer, but only one small photo shows with no hint. The hero photo now carries a
  "1 of 3" badge when it opens more than one (shared `jcPetPhotoHtml`, so Pets gets it if a pet ever has several);
  the button's label says the count too. Editor thumbnails unchanged.

### Cats: "Looking for a home"  ·  DB + app  ·  idea (tester feedback 2026-12-10)  ·  **→ after launch** (Cats)  ·  needs `/plan-change`
- Tester: "I really like the 'In foster' tab. I would love an 'up for adoption' tab for our cats that need a home."
  ("In foster" is the status chip; the register has no status filter today.)
- Recommended shape: a **separate yes / no** a coordinator sets, not a ninth status — a cat in foster or a friendly
  community cat can both be looking for a home. A chip on the cat page + a "Looking for a home" filter on the register.
- At the plan: how a resident asks to adopt (contact the programme: whose number, opt-in, PII-only-when-necessary);
  coordinators only set it; it clears itself when the status becomes Adopted / Transferred / Deceased; EN / AR wording.

### Cats: a feeding station with no location shown  ·  DB + app  ·  asked (programme coordinator via Zeeshan, 2026-12-19)  ·  **→ Cats switch-on**  ·  needs `/plan-change`
- Ask: a station at a volunteer's own home should not show where it is: the neighbours on both sides may complain.
  Zeeshan 2026-12-19: "we will need to be able to have certain feeding stations not have a location … need to figure
  out how to handle that". The programme's station list (Word document, v6) is the source for which stations.
- **What exists today:** every station has a required pin and a **Private** choice (CC-2). Private already hides the
  station completely from residents (`jc_cat_places` leaves it out, number included); coordinators, volunteers and
  community admins (`jc_cat_programme`) still see its pin on the map.
- **Gap:** "no location" is wider than Private: the pin is also shown to every programme member, and the schema
  requires one (`jc_cat_stations.lat / lng not null`, same in `jc_cat_station_moves`).
- **Decided (Zeeshan 2026-12-19: "private is a good solution"): (a) Private.** The coordinator is told her station will be set Private at the station import (CC-6); nothing to build unless she later asks to hide it from volunteers too (then option c).
- Options for the plan: (a) Private is enough (volunteers are trusted); (b) **no pin**: lat / lng optional, the
  station is listed by area + landmark only and never drawn on any map (map, incident and sighting code must handle a
  station with no point); (c) pin kept but shown to coordinators only, area only for volunteers. Ask the coordinator
  which, before the plan.

### Cats: Protocols section ("what to do when …")  ·  app (+ DB)  ·  asked (programme coordinator via Zeeshan, 2026-12-19)  ·  **→ Cats switch-on**  ·  needs `/plan-change`
- **Shape approved (Zeeshan 2026-12-19: "yes i like that solution for protocols"):** a Protocols tab in Cats on the Info-page model, pages written by Cats coordinators (Claude can help draft), each page shown to everyone or programme only.
- Ask: "a section for some sort of protocols like 'what to do when an injured cat is spotted', 'what to do when a cat
  dies'".
- **Prior art: Info pages** (R6c, The Community: rich text pages an admin writes, EN + AR, `admin/info.js`,
  `assets/rich.js`, `20261215130000_r6c_info_text_alm`). Recommended: reuse that page model inside Cats as a
  **Protocols** tab, written by Cats coordinators, not a new editor.
- At the plan: who sees each page (residents need "injured cat spotted": call / WhatsApp the coordinator, matching
  the road-incident decision Q2; volunteers need "a cat dies": steps + log it as Deceased / incident), so a page-level
  "everyone / programme only" choice; who can edit (Cats coordinators); a link from the incident and sighting screens.
- Content is the programme's to write; Claude can draft from their existing guidance for review.
- **Planned 2026-12-30:** `docs/plans/CC-8-plan.md`: ✓ CC-8a database (live 2026-12-30, `CC-8a-contract.md`) → ✓ CC-8b the Info reader and editor shared (#274) → ✓ CC-8c the tab (#279, live 2026-12-31, `CC-8c-contract.md`). A coordinator's own number may be shown "if that person agreed" (Zeeshan 2026-12-30).

### Cats: a playbook for coordinators and volunteers  ·  asked (Zeeshan 2027-01-01)  ·  ✓ **live 2027-01-01**
- **Asked:** "Is there enough in the help files for cat coordinators and volunteers to know what to do or should [we] still have a separate playbook for the prescribed way to use the module and help them [understand] the data model?"
- **Found (read 2027-01-01):** Help → Community Cats says who can do what and where the buttons are. It doesn't say the agreed way of working: when something is a visit, a sighting, an incident or a report; what each status, stage and ID means; how to avoid and merge duplicates; what residents can see.
- ✓ **Six pages, EN and AR, in Cats → Protocols** (Zeeshan 2027-01-01: "Yes draft the 6 pages and add them to the app"), for the programme only; coordinators can edit, rename, move and hide them. The texts are kept with the private files, never in this public repository. Help stays about the buttons and links to Protocols (`LAUNCH-legal-help.md`, H5).
- ✓ **CHT: the label "Commons How To", and the default for every new programme** (Zeeshan 2027-01-01: "It'll act as the default for any new community cat Programme"; `CHT-contract.md`): a community that gets Cats and has no pages starts with the six. Later changes to the defaults don't reach communities that already have them.
- **Idea (Claude), not asked:** the line under a how-to page says "Updated … by the Cats coordinators" although Commons wrote it. Say so only once a coordinator has changed it.
- **Two gaps the pages warn about (Claude, 2027-01-01), not decided:** flagging a problem on a visit notifies nobody; logging a vet visit doesn't update the cat's own record.

### Cats: road incidents, new colonies, one map with layers  ·  idea (programme coordinator, 2026-11-20)
**The asks (her words, paraphrased):** (1) pin where cats are found **hit or dead on community roads**: many are run
over, alive, and need expensive vet care; it is a traffic-safety issue too. She wants it as a programme metric so
patterns and hotspots show, and what measures could help. (2) pin **new cat colonies / sightings**, especially in
construction and under-development areas where cats appear. (3) **see each layer alone** (stations, sightings /
colonies, incidents) **or overlay any of them** to look for patterns.

**What exists today:** sightings already store a pin (`jc_cat_sightings.lat/lng`, or a station or area) and the
Activity feed returns it, but 50 at a time, as a list. "Deceased" is a cat status with no place. Road strikes are
Phase 2 "incidents from anywhere" above. The Stations map is the only Cats map. `map.js` toggles the base tiles only
(no overlay layers yet).

**Recommendation (not decided):** one programme **Map** (the Stations map grown, not a second map) with chips
Stations · Sightings · Incidents (multi-select = overlay) and a period (30 days · 90 days · 12 months · all).
- **M1 — Sightings on the map** (small DB read RPC: all pinned sightings in the period, not paged; app layer chips).
  A "colony" = a sighting with a **headcount** + "new colony" flag, not a new record type: one field, same form.
- **M2 — Road incidents** (DB + app; brings the Phase 2 item forward, road-only first): Log activity → **Incident**:
  where (pin required), when, outcome (injured → vet · killed · near miss), cat from the register or described,
  note; links to the vet visit that treated it; a killed register cat → status Deceased in the same step. Kept forever.
  Counting rule from her doc applies: road deaths count once in total deaths.
- **M3 — Overlay + period filter** on the shared map (lands with M1, used by M2).

**Decisions (Zee, 2026-11-30)** (she asked again on 2026-11-30; same asks):
- **Q1 Residents see incidents: yes.** Community safety outweighs the "distressing" concern. The resident view
  carries no photos (graphic) and no reporter; pin, date and outcome only. Exact fields settled in `/plan-change`.
- **Q2 Urgent cases go by WhatsApp:** residents with an injured cat WhatsApp the coordinator (the app has no alerts,
  so an in-app report could sit unseen). The app records the incident afterwards; no resident "report an injured
  cat" form for now.
- **Q3 Who logs incidents: volunteers and coordinators.** Matches the volunteer role
  above ("log feeding visits, sightings, incidents"). Volunteers are the ones on the roads; coordinators can edit or
  hide any incident (moderation, same as sightings).
- **Q4 Colonies: a flagged sighting, no lifecycle.** Colony = a sighting with a
  headcount and a "new colony" flag. A colony the programme starts managing becomes a **station** (stations are the
  managed colonies), so a watched → TNVR'd → stable lifecycle would duplicate stations and needs someone to keep
  updating it. Later, "Make a station from this colony" if wanted. Revisit after ~3 months of data.

Needs `/plan-change` (M1 Localized; M2 cross-layer: new table, resident-facing per Q1 → full data/PII review tier).
- **Backfill: none (Zee 2026-12-09).** Past road cases won't be loaded; the incident map starts empty and fills from live logging.
- Testers were told (tester guide, "Coming next") that these are being designed, with no date.

### Account deletion leaves names on Cats entries  ·  DB  ·  found 2026-12-08 (IM plan inventory)  ·  ✓ **done 2026-12-17** (RET, #105, `20261217150000`)
**Done (RET, #105, 2026-12-17):** deleting an account blanks the stored name on that person's visits, sightings and vet
visits; the app shows "Former volunteer". Leavers who keep an account keep their name. The account's id also leaves
organizer-log targets. All three deletion paths (Delete Account, the nightly orphan purge, an admin's "remove and
delete account"); a delete by hand in the Supabase dashboard skips it (Stack Manifest).
- `jc_account_delete` (unchanged since S1) deletes the user; `logged_by` goes null, but `logged_name` stays on Cats
  visits, sightings and vet visits (and the CC-4 test asserts names are *kept* after someone leaves the programme).
  Decide: blank `logged_name` on account deletion (PII only when necessary), keep it for leavers who still have an
  account. IM-3's incidents table stores no name (joined at read), so it doesn't add to this. Needs `/plan-change`
  (data / PII tier).

### Hide check on entries whose author deleted their account  ·  DB  ·  found 2026-12-08 (IM-3 code review CR-M1)  ·  ✓ **done 2026-12-25** (FBM, `20261225100000`, `docs/plans/FBM-contract.md`)
- `jc_cat_log_hide` allows an author to hide their own entry within 24 h with `v_by = auth.uid()`. After the author
  deletes their account, `logged_by` is null, the comparison is NULL, and the NOT_ADMIN check doesn't fire: any
  programme volunteer can hide that entry (visits, sightings and incidents alike; `can_hide` reads JSON null). Fix in
  one migration for all kinds: `coalesce(v_by = auth.uid(), false)` in the check and in `jc_cat_log_json`'s
  `can_hide`; add a test per kind. Small (a hide is reversible by a coordinator). Data tier.

### Feedback form: email and WhatsApp together  ·  DB + app  ·  asked by Zeeshan 2026-12-25  ·  ✓ **done 2026-12-25** (FCB, `20261226100000`, `docs/plans/FCB-contract.md`)
- "People should be able to select both by email AND whatsapp on the feedback form". Before FCB, "Can we contact you about this?" took one of No,
  Email or WhatsApp (`assets/feedback.js`; `jc_feedback.contact_via` and its CHECK). Same `jc_feedback_send_v2` signature: `p_contact` gains a
  value for both. Also touches both inboxes (Requests, Feedback Inbox), Help, and one Privacy Policy line ("... or the WhatsApp number").

### Feedback email: wait longer after a rejected send  ·  DB  ·  from FBM's review (2026-12-25), older than FBM
- `jc_private.feedback_notify` sends a failed batch again on its next run, every 10 minutes, for as long as Resend refuses
  it (a wrong key or sender, say). Accepted as it is: nothing is lost, and each failure is in `jc_maintenance_log`.
  Later: wait longer after each refusal in a row, and show it in App Health. Data tier, `/db-rehearse`.

### Email links in the inboxes: refuse `%` in an address  ·  app  ·  from FCB's security review (2026-12-25), older than FCB  ·  ✓ done 2026-12-25 (PR #211)
- Done: an address that could add a recipient is shown as text to copy, in the Feedback Inbox, Requests and The Community → Info (`jcMailHref`). Sign-up does accept `%` (supabase/auth v2.200.0, read from source).
- An encoded comma in an account email could add a second recipient when an admin taps the link (`fbExtrasHtml`, `admin/views.js`).
  Check first whether sign-up accepts such an address. Small.

### Residents' road-incident list: revisit its rows  ·  app  ·  found 2026-12-08 (IM-4 PR #19)  ·  ✓ done 2027-01-01 (RIL)
- **Chosen (Zeeshan 2027-01-01): B, record rows**, one line each: outcome, then the day, as a cat's status history. Review `docs/qa/ril-review-2027-01-01.md`.
- The plan (IM-incident-map, IM-4 Prior art) named NEW `ul.care` record rows for the residents' dated incident list under
  the Stations map; IM-4 shipped it on the shared dated-entry list (`jcEntriesHtml`: day as the meta line, the outcome
  as the body) to match the Pet page's Sightings rows (evaluator round 1 #7). Zee parked the choice here rather than
  accepting it outright: decide the row design (shared entries vs record rows, any grouping by month) before launch.
  Screen-logic tier. Code: `incListHtml` in `commons/cats/maplayers.js`.

### WebKit: "stations map (programme)" popup test fails  ·  tests  ·  found 2026-12-08 (IM-4 PR #19 CI)  ·  ✓ **fixed 2026-12-08** (below)
- `cats.spec.js` "stations map (programme): cats per station, red pin …" fails on WebKit at the S-002 popup (no
  popup after a forced click on the second station dot). It fails on local WebKit on `main` too (3/3), passed on #18's
  CI and failed on #19's; IM-4 doesn't change that path. Fix the test's click (as the 2026-11-24 fix did for the
  cat buttons) rather than re-running. `e2e-webkit` isn't a required check.
- **✓ Fixed 2026-12-08. Cause (logged events):** the mouse click's `pointerdown` hits the dot, Leaflet focuses the map,
  WebKit scrolls the page 74 px to show it, and `pointerup` lands on the map background, so no `click` reaches the dot.
  Not flaky: deterministic whenever the map sits partly below the fold. **Fix:** the step now uses `tap()` (the WebKit
  project is an iPhone 13). Passes 3/3 on WebKit and Chromium.
- **✓ Checked on a real iPhone 2026-12-09 (Zee):** the first tap on a station dot with the map below the fold does
  not make the page jump. No app change needed.

### SQL dry run outgrew the API gateway  ·  harness  ·  found 2026-12-08 (IM-1)  ·  **closed by RHC 2026-12-27** (rehearsals no longer go through the gateway: `tests/sql/rehearse.sh`; before that, fixed in SN-2a with `build_dryrun.sh --part 1|2`)
- The full `tests/sql/build_dryrun.sh` paste now takes > ~100 s via `supabase db query --linked` (HTTP 524). IM-1 ran
  it in two halves by hand (builder file order matters: `s6` unschedules a job `s13` needs). Make the builder emit the
  halves itself (or a `--part` flag) and update `/db-rehearse`, so every migration doesn't rediscover this.

### Events: per-event organizers draft, admin approves  ·  idea (2026-11-17)  ·  **→ after launch** (tagged 2026-12-09)
- Per-event organizers already exist (T5.2b: invite link, then they run that one event). They can't **create** or
  publish. Idea: an organizer drafts an event → it waits in Organizer Tools → a community admin publishes it.
  Not decided; needs `/plan-change` if wanted.

### Moved from `backlog.md` (2026-12-09)  ·  pre-launch  ·  each checked against code that day
- **Popup buttons lose their tap when Leaflet re-renders an open popup** (found 2026-11-24 in cats-960-flake): ✓ **done 2026-12-11** (#34,
  `docs/plans/POPUP-TAP-contract.md`: one delegated click on the map box for the shared `[data-popopen]` button in `jcMapPopups` and for
  Events' "They're Out" `[data-report]`; Cats' buttons were fixed earlier in #211). `cats/reports.js` `data-report` is a list-row attribute, not a popup button, so it was never affected.
- **Per-event admin link: token into the fragment** (Zee 2026-11-08, R4b-1 plan Q2): ✓ **done 2026-12-11** (#39,
  `docs/plans/EAL-contract.md`: `#eventadmin=`, kept per tab like `#admininvite=`, old links still work). Was: `admin.js:1747`
  builds `?eventadmin=<token>`. Move to `#eventadmin=` like the R4b-1a invites, so the token stays out of logs, Referer
  and the sign-in `next` (`api.js:240` allow-list changes with it). Small own PR; keep old `?eventadmin=` links working.
- ✓ fixed 2026-12-15 (commit 3ce8b5f: the test proves "no redraw" by the same checkbox node, not by focus). **Watch (found 2026-12-11, WSH):** WebKit `cats.spec.js:1057` ("CC-5: a coordinator logs a vet visit …") fails every local run at line 1079 (`[data-vtdone="vaccination"]` not focused after the tap) — also on `main` (9ecc8bb), so not from WSH. Likely Safari not focusing a tapped button; fix the cause (focus it in code, or assert what the user sees). Check whether CI's WebKit job shows it.
- ✓ **Commons home asked for the settings twice** and **`e2e-webkit` ran out of time in three groups**: both fixed in one PR,
  2026-12-30 (DSR, `docs/plans/DSR-contract.md`): a settings read that is still running is shared; four groups instead of three.
- ✓ fixed 2026-12-31 (SMF, `SMF-contract.md`). **A test that fails only on a Mac** (found by DSR, 2026-12-30, Low): `rcn.spec.js` "row 10 (ar)" in WebKit. Safari's engine on macOS
  writes the Arabic date with a comma ("1 يناير، 2099"), GitHub's Linux build doesn't. The app is right; the test should accept both.
- **Watch:** WebKit `event-day.spec.js:240` ("By Number, tap Nearest Me, a refresh redraws the list…") failed once
  (CI run 48047868127, alongside the since-fixed Cats popup test). Fix the cause if it fails again; no retries.
- ✓ fixed 2026-12-31 (SMF, `SMF-contract.md`). **Pin `supabase-js` in `jc-photo-purge`** (security review of DIG-b2, 2026-12-30, Low; `jc-push-send` done with DIG-b3): it says `@2`, which takes whatever is newest at the next deploy. Name the exact version, as DIG-b2's two do (`2.121.0`).
- **Look at the number of calls to `jc-email-link` and `jc-email-hook`** a week after the webhook is on (DIG-b2, accepted: no limit on calls; both are open to the internet).

### SN-2 — Name required at sign-up  ·  DB + app  ·  pre-launch (Zee 2026-12-09)  ·  ✓ **done 2026-12-10**: SN-2a DB #27 (`20261209120000_sn2a_name_required`, applied live; `docs/plans/SN-2a-contract.md`), SN-2b app #28 (`docs/plans/SN-2b-contract.md`); commons.ae live-checked
SN-2b row 8 note: commons.ae `build.txt` carries no commit hash, so the live deploy was proved by the served
`strings.js` / `api.js` and a live screenshot of the required name field. Not covered by app-check flows: the Your
Name screen and Households (Zee accepted sweep pictures for row 6); add flows for them later.
Reverses the 2026-11-17 "optional, never blocks joining" decision. **Why** (shown under the field): "so admins and
neighbours know who you are". It also makes the admin grant flow (AG-1) usable: a grant is confirmed by name.
- **New sign-ups only.** Existing test accounts are not prompted: Jubail starts fresh at launch (Zee 2026-12-09).
- **Fix the known bypass in the same change:** someone already signed in who then enters a join code skips the account
  step and is never asked. Every path into a community must ask.
- Fold in the R7 "Display names" hardening (it's the same function): clean on the server (security review M1:
  `jc_clean_line(left(p_name, 200))`, strip bidi overrides, BAD_NAME if nothing is left), reserved-name block,
  admin "clear name". A cleared name means the resident is asked again on their next visit.
- `jc_display_name_set` is a sign-up-class RPC: **never change its signature** — a follow-up RPC if the shape must change.
- Privacy copy: the disclosure under the field and the privacy promise say the name is required and who sees it.

### Masked email beside names on the other admin lists  ·  DB + app  ·  pre-launch  ·  from SN-2 (Zee 2026-12-09)  ·  ✓ **done 2026-12-12** (AG-1 #31, #32; ME, `20261212100000`)
**Admins list ✓ done 2026-12-10 in AG-1 (#31, #32).** **✓ Event admins + Cats station picker done 2026-12-12 (ME, `docs/plans/ME-contract.md`; migration `20261212100000` applied live).** Cats coordinator / volunteer rows were already covered by the Admins list (AG-1).
SN-2 shows the masked email (`z•••@gmail.com`) beside a chosen name on **Households** only (Zee chose "Households
only"). Still to do, so lookalike names can be told apart everywhere an organizer picks a person: the **Admins**
list, **event admins** and **Cats role rows** (coordinators / volunteers / station feeders). Each list's RPC gains
`email_masked` (new key, same signature) and its row shows it under the name. Fold into AG-1 where it touches the
Admins list.

### AG-1 — Give admin roles by email  ·  DB + app  ·  pre-launch (Zee 2026-12-09)  ·  ✓ **done 2026-12-10**: AG-1a DB #31 (`20261210120000_ag1a_admin_roles_by_email`, applied live; `docs/plans/AG-1a-contract.md`), AG-1b app #32 (`docs/plans/AG-1b-contract.md`); commons.ae live-checked. The invite-link flow stays as the fallback (not retired). A `marketplace` role already exists (Zee 2026-12-10) and shows on Add an Admin.
Simpler than today's link flow (`jc_module_admin_link_create` → share → `jc_module_admin_accept`).
- Admins screen → **Add an admin** → type the person's **email** (exact match, case-insensitive, members of this
  community only) → the screen shows their **name + village** to confirm → tick **one or more** roles (community,
  events, bookings, pets, cats coordinator / volunteer, marketplace) → Give access. Email, not a name list (Zee
  2026-12-09): it pins the right person when two members share a name.
- Not found → one generic reply ("No member with that email in this community") so the screen can't be used to test
  whether an address has an account elsewhere. Rate-limited per admin.
- The person sees "You're now Pets admin" on their next visit and can step down. Written to the admin log.
- Who may give which role follows today's grant rules (R4a-3); the last community admin still can't be removed.
- Keep the link flow for now as the fallback (e.g. someone who hasn't joined yet); decide at the plan whether to retire it.
- New RPC(s) only; the existing link RPCs keep their signatures.

### ✓ AM-1 — Community admins turn modules on / off  ·  **done 2026-12-11** (AM-1a #36 `jc_admin_module_set`, AM-1b #37 Organizer Tools → Modules)
Zee accepted (2026-12-11): a switched-on module joins an organizer's tab bar only when the bar has room (3 chosen sections); switching off always hides it at once.
Today `jc_communities.modules.<key>.enabled` is set only by SQL / migrations; there is no admin screen.
- Organizer Tools → **Modules**: one switch per module, community admins only; confirm screen says data is kept and
  the module is hidden from residents until switched back on. Admin log entry.
- Turning off stays the compliance kill switch (Bookings, MCD §15.10). No extra gate on turning on: Jubail has **no
  admins at all** (verified live 2026-12-09: 0 community admins, every module off), so nobody can switch Jubail early
  (Zee 2026-12-09). Revisit if a Jubail admin is appointed before R8.
- Handle a module key missing from a community's `modules` (Jubail has no `cats` key yet) as off.

### MK — Marketplace (Buy & Sell, Give away, Borrow)  ·  new module  ·  DB + app  ·  ✅ DONE 2026-12-15 (MK-a #55, MK-b #59, MK-c #60, MK-d #61, icon #62; plan `docs/plans/MK-plan.md`)
One module for both ideas (Zee 2026-12-09), not a tab in The Community: listings are resident posts with moderation and
expiry, so they need their own module flag (kill switch) and admin role (AG-1). The `marketplace` role already exists since AG-1
(2026-12-10: database scope, Add an Admin tick box, Admins list); MK only gives it something to run.
- **Listing types:** For sale (price in AED) · Free · To borrow. Photo(s), title, short description, village. Listings
  expire (length decided at the plan); the poster can mark Sold / Given / Closed.
- **No payments on the platform**, ever. (Copy made positive 2026-12-14, see below.)
- **Contact (Zee 2026-12-09):** the poster can **optionally add a phone number** to a listing; when they do, the listing
  shows a **WhatsApp** button (`wa.me` with a pre-filled "About your listing …" message). PII-only-when-necessary:
  opt-in per listing, disclosed where it's entered, visible to signed-in members of this community only, deleted when
  the listing closes or expires. No number → no contact button (decide at the plan whether a no-number listing is allowed).
- ~~**Borrow:** a listing + contact only in v1; no loan / return / damage tracking~~ **Replaced (Zeeshan 2026-12-14):**
  Borrow is separate from Buy & Sell ("showing all of them together is not ideal"): sub-tabs **Buy & Sell** (For sale +
  Free) · **Borrow** (a neighbours' lending library) · **Mine**. Borrow has **its own module switch** (key `borrow`) so it
  can go live even if the Master Community Declaration restricts trading; built in the MK lane (same tables, photos,
  moderation, `marketplace` admins), also linked from The Community's Info tab and the Commons home. Borrow listings
  don't expire ("Still lending this?" every 6 months). **Loan handshake:** borrower taps "I'm Borrowing This" → lender
  confirms → **Lent** for everyone → lender marks **Returned** → **Available**; optional return-by date; the borrower gets
  **My Borrowed** + a Commons home "For you" reminder (in-app only: no notification channel). Loan records deleted 30 days
  after return. Damage / disputes stay off-platform. Built last (MK-d) so Buy & Sell isn't blocked.
- **Contact copy is positive** (Zeeshan 2026-12-14, replaces "Commons isn't part of the deal."): "Message {h} directly to
  agree the price and pickup." / "Message {h} to arrange when to collect it." No payments on the platform still holds.
- Moderation: residents can report a listing; marketplace admins hide / remove; banned-items line on the post screen.
  Check the Master Community Declaration for rules on trading between residents before the plan.
- Name: working name "Marketplace", key `marketplace`, renamable per community (RM). Arabic name at the plan.
- **Decisions (Zeeshan 2026-12-14, `docs/plans/MK-plan.md` §0):**
  - D1: one page, sub-tabs Buy & Sell · Borrow · Mine.
  - D2: separate switches `marketplace` and `borrow`; one `marketplace` admin role moderates both.
  - D3: Borrow listings don't expire; "Still lending this?" every 6 months, 14 days unanswered → hidden.
  - D4: loan handshake (I'm Borrowing This → Confirm / Decline → Lent → Returned), optional return-by.
  - D5: My Borrowed in Mine; one read for the Commons home's For You; reminders in-app only.
  - D6: positive contact copy ("Message {h} directly to agree the price and pickup.").
  - D7: no "Wanted" posts in v1 (after-launch list).
  - D8: PR order MK-a → b → c → d.
  - Moderation stays on the Marketplace page (A6 not applied).
- Reuse: Pets card grid + photo upload + Photo viewer; the opt-in number pattern is the one Find a Game was to use.
- **MK-WA: share a listing to the community's WhatsApp classifieds group**  ·  DB + app  ·  asked (Zeeshan 2026-12-15)  ·  ✅ **DONE 2026-12-15** (Zeeshan moved it up: "Build it next"; For Sale + Free, not Borrow): MK-WA-a DB #71 (`20261215200000_mkwa_a_market_group`, applied live), MK-WA-b app #72 (link set under Marketplace → Reports → Classifieds Group; "Tell the Classifieds Group" on your own open For Sale / Free listing). Shared-file follow-ups wait in `docs/plans/MK-WA-shared-changes.md`. Same day, #70: Marketplace tab "Mine" → "My Listings", Type / Category labels on the Buy & Sell filters, My Home → Account link opens on the Bottom Bar section.
  Zeeshan: "For every listing for sale that goes on, we should allow the user to post it on the classifieds sub-group of
  the community … in admin, we should have an area for the admin to add that whatsapp group … similar to how we have for
  pets … so it looks like it works hand in hand." Shape (reuse, not new): an Organizer Tools → Marketplace field for the
  group invite link, like Pets' `jc_admin_pets_group_set` / `jc_pets_group_get` (members-only read, admin log,
  `jcWaGroupOk` check); on a listing, the shared `jcWaShareHtml` block ("Tell the Classifieds Group": copy the message,
  then open the group). Open at the plan: For sale only or Free (and Borrow) too; shown right after posting and/or on the
  listing page; who sets the link (Marketplace admins and/or community admins); what the message carries (title, price,
  a link to the listing, never the poster's number unless they added it). Marketplace is off at the Events-only launch,
  so this ships with Marketplace's switch-on for Jubail unless Zeeshan moves it up.

### R6 — The Community: map + directory  ·  app (+ DB if needed)  ·  ✅ DONE 2026-12-15 (R6a #54, R6b #57, R6c #63; plan `docs/plans/R6-plan.md`)
- Find a home that joined Commons and get directions (`jc_directory_list`); a full island list is a follow-up (R6-plan Q1).
- Optional per-home extras: none in v1 (PII only when necessary).
- **Community information** (Zee 2026-11-10): bus routes / timetables, waste collection, other practical info as
  editor-maintained static content in this section (was a follow-on of `docs/plans/neighbourhood-edit-brief.md`; The Neighbourhood Edit was dropped 2026-12-14, so Info is designed on its own at R6's `/plan-change`).
- ~~**Meetups**~~ — **removed (Zeeshan 2026-11-30).** Was (2026-11-11): a tab inside The Community for regular
  gatherings; residents suggest a meetup (or an event) → an admin approves. The resident "suggest an event" path went
  with it. R6's tabs are **Map · Homes · Info**.
- **Parcel notice**: moved to the "After launch" list (R6 integration, 2026-12-15); now **PN**, scheduled in the build
  order's "After the Events launch" list, before the switch-on of The Community (Zeeshan 2026-12-16).
  - **Decided no (Zeeshan 2026-12-27): "See Location" on the parcel card**, opening The Community's map at the villa that has the
    parcel. The card already has Directions to that pin and names the villa and village.
- **Gap found in the wireframes (2026-11-30):** "find any villa on the island" doesn't match `jc_directory_list`, which
  returns only homes that joined Commons. Covering every villa needs a full Jubail home list (where it comes from, who
  loads it): decide at R6's `/plan-change`.
- **Wireframes (2026-11-30):** `docs/design/wireframes/pets-v2-r6/` (Map, Homes, Info, Contacts, Buses, Parcel notice,
  Organizer Tools Info editor); canvas https://claude.ai/artifact/WqLR4fgVoHrcBf6mv2hovU. Info content is placeholder
  ([brackets]); verify the 999 / 998 / 997 emergency numbers before launch.
- **"Hidden homes stay hidden" above is void** — home hiding was removed 2026-11-12 (`docs/plans/HH-remove-home-hiding.md`).

### "See it as a resident" for admins  ·  app only  ·  idea (Zee 2026-11-18)  ·  **→ after launch** (tagged 2026-12-09)
Anyone holding an admin role (community, events, bookings, pets, Cats coordinator or volunteer) wants a button that shows
the app as a plain resident sees it, without signing out. Proposed shape: a **"See as a resident" switch in Settings**
(and a one-line banner "You're seeing what residents see · Back" on every page while it's on). Display only: the page
behaves as if `admin_scopes` were empty, so it calls the resident RPCs (Cats already has two families: `jc_cats_public`
vs `jc_cat_register`), hides Organizer Tools and every editor. The server is unchanged and still trusts the real role,
so nothing is weakened; per-session (`sessionStorage`), off on a new visit. Needs a short `/plan-change` (touches
`nav.js` / `api.js` shared state; every module's role checks read through one helper).

**Second idea (Zeeshan 2026-12-31): a "shadow" resident profile for each admin**, made when they become an admin, not counted
in the household, used to show the resident view. Its strength: the server itself answers as it would for a resident, which the
display-only switch above can't promise. Its cost: a second person per admin that every count, list, notification, the
four-per-home limit, Remove and account deletion must leave out; one miss shows a person who doesn't exist.
**Shape to plan (Claude's recommendation; the idea is Zeeshan's, after launch):** the same switch, with the server told too.
While it is on, requests carry "answer me as a resident", and the server treats the person as having no admin role. It can only
take rights away, so a faked one gains nothing. Same person, same home, no extra records. About 75 database functions already ask
one shared check; about 20 read the roles by themselves and need looking at one by one. Not checked yet: whether the browser may
send such a marker through Supabase. Replaces "The server is unchanged" above.

### The person who runs Commons: super admin  ·  decided (Zeeshan 2026-12-31: "Treat me as a super admin because I created Commons")
The role exists: a row in `jc_platform_owners`. It is what "super admin" means in the plans.
- **Before launch:** no other admin can take them out, in any way (`RMV-contract.md`; ✓ live 2026-12-31, #284).
- **After launch:** View as this person, below, is theirs alone.
- **Several communities at one time** (Zeeshan 2026-12-31: "well as a super admin, i need to be allowed to be in multiple communities
  at one time"): MCO, next entry. Replaces the 2026-11-08 line "one account per community; acting in several communities is designed
  when a second one is real" for the super admin. Everyone else stays one account, one community.

### MCO: the super admin in several communities  ·  app only  ·  **agreed (Zeeshan 2026-12-31: "yes"); MCO-0 done and MCO-a live 2026-12-31 (#287)**
Plan `docs/plans/MCO-plan.md`, contract `docs/plans/MCO-contract.md` (the intent check comes before any build).
- **How:** two separate sign-ins, one per community, kept side by side on the device, with a switch only he sees in My Home → Account.
  The drawback he accepted: "You appear as two people, with two emails". One account in several communities: not before launch.
- ✓ **MCO-0, by hand on live, done 2026-12-31:** a temporary Jubail join code, he joins, the code is removed right after, and that account gets a
  super admin row. **Only once the cats and the three courts are loaded in Jubail.** While the code exists the front page says Join
  instead of "Opens soon". Until the switch is live, he uses two browsers.
- ✓ **MCO-a, the switch:** merged and live 2026-12-31 (#287). Known limits: `docs/qa/mco-a-review-2026-12-31.md`.
- **Not now:** notifications stay with one community per phone; he decides after a week of use (MCO-b). ✓ Community in the digest's
  links (MCO-c): database and email sender live 2026-12-31, contract `docs/plans/MCO-c-contract.md`.
- **What each community is for** (Zeeshan 2026-12-31: "Well why don't we get rid of end to end now and work off of Jubail moving
  forward?", then "i agree with your plan"): **`jubail`** is the home for all real content and his own reviews; **`e2e`** is kept only
  for testing.
- ✓ **The `e2e` sign-ins, all except his, were deleted on 2026-12-31** (Zeeshan: "oh and let's get rid off all the test users in e2e").
  For any later clean-up: it must leave out every account with a super admin row: the protection against
  other admins does not stop a deletion run by hand in the database.

### View as this person  ·  DB + app  ·  idea (Zeeshan 2026-12-31)  ·  **→ after launch**  ·  needs `/plan-change`
When someone reports a problem, see the app as they see it. **Only for the person who runs Commons, no other admin** (Zeeshan
2026-12-31). To settle in the plan, with Claude's recommendations:
- view-only, enforced by the server: nothing can be saved, sent or deleted while it is on;
- short, with a banner on every page, and each use recorded: who, whom, when, why;
- the person agrees first, for example with a tick on the problem report, and can see that it was used;
- never shown: sign-in codes and links, or anything else that lets someone act as them;
- the Privacy Policy says it exists before it is switched on.
It shows account and data problems. It can't show what comes from the person's phone.

### Problem reports carry phone details  ·  DB + app  ·  idea (2026-12-31)  ·  **→ after launch**  ·  needs `/plan-change`
Today a report has the message, the page, the home and a contact if they leave one. Add: phone and browser type, app or browser,
screen size, language, light or dark, Commons version, last error code. The person sees the list before sending; deleted with the
report; one line in the Privacy Policy. The browser gives these to the app itself.
- **BuiltWith (Zeeshan 2026-12-31): not for this.** It looks up what a website is built with, from the outside. It knows nothing
  about the visitor's phone, so it would only describe commons.ae.

### Pets admins mark / un-mark a pet missing  ·  DB + app  ·  asked (Zee 2026-11-19)  ·  ✓ **built 2026-11-19** (`20261119140000_pets_admin_missing`, live; the pet page calls `jc_admin_pet_missing_set`)
Today only the owner's household can (`jc_pet_missing_set` → `jc_pet_manage`: an owned pet is the home's only). A
Pets / community admin needs to do it for an owner who phones or messages instead. Shape: a NEW admin RPC
(`jc_admin_pet_missing_set`, `jc_assert_admin('pets')`, logged with the admin) — never widen `jc_pet_manage`, which
gates every owner edit. Buttons on the pet page (admins) and in Organizer Tools → Pets. Open: does the owner see who
marked it? **Yes (Zee 2026-11-19): the owner sees "Marked missing by the Pets team".** Needs `/plan-change` +
`/db-rehearse` ("apply" word). Plan: `docs/plans/DS-design-system.md` (after DS-4).
**Built 2026-11-19**: DB #180 (`20261119140000_pets_admin_missing`, applied live, 1792 checks; marking missing rate-limited
20 / h per admin + 60 / h per community) + app PR `pets-admin-missing-app` (pet page only: a "Pets team" panel on a
neighbour's pet; Organizer Tools links to the pet page). Reviews `docs/qa/pets-admin-missing-{db,app}-review-2026-11-19.md`.

### Cats look and feel — match Pets  ·  app only  ·  review 2026-11-19 (`docs/qa/cats-design-review-2026-11-19.md`)
Zee: Cats doesn't look like the rest of the site. Findings + fix list in the review file; the cat page is rebuilt on
the Pets pet-page pattern (photo beside name, About / Sightings tabs, label-value facts), the cat list on the Pets
card grid, Activity gets one "Log activity" entry point (visit or sighting).

### Nearest first — one distance rule for every list  ·  DB + app  (planned 2026-11-14, `docs/plans/nearest-first.md`)
- Zee 2026-11-14: one unified way of showing distance and one set of buttons. Default origin = **your household pin**;
  the phone only after **Use Where I Am** (lists) or **Find Me** (maps), for that visit; never sent or stored.
- One control everywhere: "Sorted by: nearest your home [Use Where I Am]" ↔ "nearest where you are now [Use My Home]";
  "≈ 300 m" on rows. Courts list, Events List (your village first; By House Number kept), Strays cards. Owned pets:
  server order from your home pin, no phone re-sort (their homes never reach the phone).
- Organizer Tools never by distance: A–Z by village, then name (events stay by date).
- PRs: **NF-1** courts get an optional village (where it is, not who may book; none = Whole community) ✓ #107 → **NF-2** the
  shared control on Courts / Events / Strays ✓ #108 → **NF-3** Organizer A–Z ✓ #109 (Pets organizer lists come with R5d).

### Bookings (long term, Zee 2026-11-14)
- Courts grow into general **Bookings** for any community's shared spaces (rooms, BBQ areas, halls). The code is
  already "bookings" (module flag, folder) and a court is a facility with a `kind`, so it is mostly new kinds + labels.
  First step done in B-1 (2026-11-17): Bookings name, "place" wording, Football kind. Rooms / BBQ / halls not scheduled.

### Commons home v2  ·  app (+ DB only if "For you" needs one read)  ·  ✅ DONE 2026-12-15 (HV2a #66, HV2b #67, HV2c #68)
The hub today is one column of big module cards and "Welcome, Villa 12" — nothing tells a resident what needs them,
so the Commons button feels wasted. Needs `/plan-change`, and a clickable mockup first (Zee wants to see it).
- **For you** (top): from data the app already has — events open for sign-up your home hasn't joined, your next court
  booking, a missing pet nearby, an organizer's to-dos. ~~Check the hub's load cost (3–4 reads → maybe one RPC).~~ decided: one read, `jc_home_for_me` (H8).
  Organizer to-dos include **stray reports waiting** (Zee 2026-11-16: no notifications yet, so the count must reach
  organizers without opening Pets; interim: a line on the residents' Strays tab for Pets organizers).
- **Modules in 2 columns**: compact tiles (icon, name, one line).
- **What you can do here** (below the tiles): short explainer, doubles as onboarding.
- ~~Decide with the mockup: a small fixed Commons icon at the far left of the bottom bar (6 buttons for organizers;
  Apple's guidance is 3–5; Arabic / renamed labels get tight; Commons icon vs My Home icon confusion).~~ decided: no fixed icon (H1).
- **News** (organizer posts) stays its own track ("News on the Commons home" above) — DB + posting rules.
- **HV2 built (2026-12-15)**: plan `docs/plans/HV2-plan.md` (decisions H1–H8, A6: bar unchanged, no fixed Commons icon; one read `jc_home_for_me`). HV2a #66 (DB, live), HV2b #67 (Cats volunteers' read-only Reports), HV2c (the hub: For You · Explore · What You Can Do Here). Follow-ups: other organizer queues as to-dos, a sign-up close date on the event card, birthday shout-out, drop `jc_pets_alerts` (no caller since HV2c).

### Email — provider + minimization rules  ·  decision of record (Zee 2026-11-17)  ·  nothing built yet
**Provider: stay on Resend, Free plan** (3,000 / month, 100 / day). Already integrated (the feedback job; key in Vault).
No switch.
- Rejected, for the record:
  - **Brevo Free** (300 / day): its branding on resident emails can't be removed on Free; marketing-first product.
  - **Resend Pro** ($20 / month) / **Amazon SES** (~$0.10 per 1,000): only if all-resident email is ever wanted. Pro = no
    new work; SES = cheapest, but AWS setup and a sandbox-to-production approval.
  - **WhatsApp Business API**: needs every resident's phone number (PII that isn't necessary for this purpose), Meta
    business verification, pre-approved templates, per-message fees. Not for Commons.
  - **WhatsApp from a free / virtual number with an unofficial bot** (looked at again 2026-12-15): against WhatsApp's
    terms; automated bulk sending gets the number banned, so the channel could vanish on an event day. Same phone-number
    PII problem. Not for Commons. Free real-time alerts go through **Web push** (below) instead.
- **Trigger to revisit:** only if all-resident email is ever wanted; then choose between Resend Pro and Amazon SES.
- Prices and Free-plan limits are time-sensitive: re-check them at the R8 setup.

**Email is the last resort, by design:**
1. **In-app first, always.** Every notice lands in the app (notice → home, Commons home "For you", banner). Email only
   ever repeats an in-app notice.
2. **Only two emails are immediate:** password reset and household invite. Everything else is digest-only.
3. **One digest per person per day, max** (e.g. 07:00 Dubai), bundling everything for that person in sections:
   organizer to-dos (stray reports waiting, moderation), household notices, booking changes. Empty digest = nothing sent.
4. **Skip if already seen:** if the person opened the app after the item appeared, drop it; if all items were seen,
   no email. Needs a per-person "last seen" time (small, first-party behavioural data, disclosed in the privacy
   policy). If this rule is dropped instead, the digest plan says so.
5. **Coalesce:** several changes to one thing collapse to one line (book then cancel the same slot = nothing; three
   new stray reports = "3 new stray reports").
6. **Opt-in per kind, default OFF**, except account email (rule 2). Residents choose digest sections in Settings;
   organizers' to-do section defaults ON for organizers only. Weekly instead of daily is a per-person choice.
7. **No email for what the app already shows:** booking confirmations (My Bookings), event sign-up confirmations
   (event page), "your home was marked out" (My Sign-Up). Offer **Add to calendar** (.ics download) instead.
8. **Community-wide = never email.** In-app (banner, Commons home / News) + an organizer **Share to WhatsApp** button
   that pre-fills the announcement (EN + AR) for the community group. Free, no phone numbers, no daily-cap risk.
9. **Daily budget guard:** a send counter keeps total email under 80 / day (Free cap 100, leaving room for resets).
   Over budget → digests roll to the next day; password resets and invites are never held.
10. **Measure it:** App Health shows emails sent per day by kind, plus any roll-over.

**Sender addresses (Zeeshan 2026-12-19, agreed; sender name changed to "Commons" 2026-12-23):** digest from `Commons <digest@commons.ae>` with Reply-To `hello@commons.ae`; password reset from `Commons <account@commons.ae>`; never a `noreply@` address. The sender name is "Commons", not "Jubail Commons" (Zeeshan 2026-12-23: commons.ae serves any community, and Supabase's SMTP sender name is project-wide). `commons.ae` verified in Resend and Supabase Auth on Resend SMTP ✓ 2026-12-23 (Zeeshan: reset email received). Feedback email from `Commons <feedback@commons.ae>` with Reply-To `hello@commons.ae`, in the digest's look ✓ 2026-12-25 (FBM). Backup failure email from `Commons <backup@commons.ae>` (LGL). Digest look and the full per-module notification catalogue (every module on): mockup https://claude.ai/artifact/Dh78JVn6F2T7gZg3rTNA2x (Zeeshan 2026-12-19: "I love the mockup"; "what can be in the digest" agreed). Only the four Events push kinds are built; the other modules' kinds in the mockup are proposals, each confirmed at its module's `/plan-change`.

**Built from these rules (each its own `/plan-change`):**
- **Digest email** **(→ before launch, Zeeshan 2026-12-26, was after launch; weekly and staggered proposed, see NTF)** (rules 3, 5, 6, 9, 10): with Commons home v2's organizer to-dos, or its own PR. Needs
  `/db-rehearse` (digest queue, budget counter, per-person email preferences + confirmed address).
- ✓ **Organizer "Share to WhatsApp"** — **events done 2026-12-11 (WSH)**: Share beside Admin on a live event opens a window with the EN + AR message, Tell the Community Group (when `links.whatsapp` is a group invite) and Send on WhatsApp; the share block is shared now (`jcWaShareHtml`). **News screens:** use the same block when Commons home v2 builds them. Original entry: **(→ pre-launch, tagged 2026-12-09: how launch news reaches residents)** on event and news screens (rule 8). Prior art: Pets' WhatsApp button (copy the
  message + open the group link, `jcWaGroupOk`).
- **Add to calendar (.ics)** **(→ after launch, tagged 2026-12-09)** on bookings and event sign-ups (rule 7).

**Answers (Zee 2026-11-17, on Claude's review) — these amend the rules above:**
- **Invites stay links, not emails.** A member copies a one-time link and sends it themselves (`mh_invite_help`).
  So rule 2's only immediate email is the **password reset**; rule 9's "never held" applies to resets alone.
- **Confirm the address when someone opts in** to any digest (not at sign-up, which stays friction-free with email
  confirmation OFF). No digest goes to an unconfirmed address.
- **Rule 4 dropped for the first version:** no "last seen" time; the digest is opt-in, so its readers asked for it.
  Revisit only if people complain of repeats. Nothing extra to disclose.
- **Daily only for the first version** (rule 6's weekly option later).

### Web push notifications (self-hosted)  ·  DB + app  ·  Zeeshan 2026-12-15  ·  **→ pre-launch, build order step 7** (Zeeshan 2026-12-15: "notifications need to be prior to launch")  ·  needs `/plan-change`  ·  ✓ **built, live 2026-12-16** (WP-a `20261216090000`, WP-b #80, WP-c #81 and #84, WP-d #88 with `20261216150000` and `20261216160000`); still open: Zeeshan's check on his own phone (`docs/plans/WP-d-contract.md` row 9)
- **Launch scope (as of 2026-12-15; every module since 2026-12-26, see NTF):** Events is the only module on at launch, so v1 pushes are Events ones (decide the list at the plan,
  e.g. sign-up opens for an event, a change to an event you signed up for, organizer to-dos). Each module adds its own
  kinds when it switches on (Borrow return-by, stray reports, Parcel notice, Cats vet reminders).
- ~~**Daily digest email stays after launch** (it needs R8's custom SMTP)~~ (replaced 2026-12-26: the digest is before launch, see NTF); push is the launch-day channel.
- **NTF: notifications for every module, before launch** (Zeeshan 2026-12-26: "we need to make sure all modules have all the
  appropriate notifications ... I think notifications is incomplete"). Source list: the 2026-12-19 mockup's catalogue (link above).
  Built: the four Events kinds. Not built, 19 kinds: Courts (booking cancelled, court in 1 hour); Pets (missing nearby, someone saw
  your pet, found); Your home (parcel = PN, new member); Marketplace (still for sale?, listing ended); Borrow (request, confirmed,
  return tomorrow, overdue); Cats (new stray report, vet due, road incident); admins (pin flagged, a member left, reports spiking).
  - Proposed additions, not in the mockup (Claude, to confirm at `/plan-change`): borrow request declined; a place to check (with CMP).
  - Two mockup points differ from the live push rules and the live rules win unless Zeeshan says otherwise: phone text carries no
    names or home numbers (the mockup shows "Villa 212", "Omar"), and kinds default ON at the first Turn On (the mockup says off).
  - **Launch day (NTF-a, 2026-12-26):** turning notifications on switches on only the sections that are on at that moment. A
    section switched on later stays off for people who already have notifications on, so switch every section on before residents
    are invited; if one comes later, its change also switches its kinds on for them (as NTF-a's migration does).
  - Proposed parts, each its own contract: NTF-a Pets + Courts ✓; NTF-b Marketplace + Borrow ✓ built 2026-12-27 (`docs/plans/NTF-b-contract.md`); NTF-c Cats + home + admins ✓ live 2026-12-29 (#249; its phone check, contract row 17, passed the same day: Zeeshan, "cat reports work"); PN with
    The Community; then the digest.
  - **Digest before launch, after the push kinds** (Zeeshan 2026-12-26: "Yes digest before launch but I'm concerned about resend
    limit so not sure daily will work... maybe weekly digest with people staggering over different days?"). Claude recommends weekly:
    - At the 80 a day guard (rule 9), daily serves about 80 readers; weekly over seven days serves about 560 (80 x 7).
    - Each person gets a fixed day, the least full one when they turn it on; over budget rolls to the next day (rule 9 stands).
    - Replaces "daily only for the first version" and rule 3's daily cap. Settle at `/plan-change`: day assigned or chosen.
    - Weekly is too slow for urgent items (missing pet, booking cancelled, court in 1 hour): those rely on push and the in-app
      card. The digest becomes "your week": what is coming up, what still waits for you, what changed; drop anything already over.
    - The 2026-12-19 mockup's daily wording ("Your Commons day", "since yesterday's email", "One email a day") needs a weekly version.
    - Resend free limits checked 2026-12-26: 100 a day, 3,000 a month; over that an email is refused, not queued. The day resets at
      midnight UTC. At the last read, 5 emails had gone out this month.
  - **How the digest is built and sent** (Zeeshan's ideas, 2026-12-26; nothing decided until the digest's `/plan-change`):
    - **One layout with every section, empty sections left out** (Zeeshan: "all sections that pull content from our database but if a
      section for a user doesn't have info it automatically blanks out the section"). Claude recommends our own database builds each
      person's finished email, so any sender can send it. All sections empty: no email (rule 3).
    - **Staggered** (Zeeshan, from an earlier Google Sheets sender: "so they wouldn't all go at the same time"): over the week, and
      within the day in small batches (e.g. 5 every 10 minutes); a few readers first, more each week.
    - **A queue that empties itself** (Zeeshan: "once it sends, it would purge the list"): kept in our database, not a Google Sheet,
      so there is no second copy of residents' data.
    - **Sender, proposed:** Resend's normal sending at launch, up to 80 a day (about 560 weekly readers); then Amazon SES ($0.10 to
      $0.16 per 1,000; Amazon approves the account first). Google Workspace dropped: Zeeshan doesn't pay for it.
    - **Resend Broadcasts, to try first:** separate from the 100 a day, unlimited emails to 1,000 contacts a month, free. Its docs show
      per-reader values with a fallback, but no if/else, and don't say whether a value may hold HTML or how long it may be. Try
      it with test contacts (below). It would store readers' addresses, and any per-person values, at Resend: Privacy Policy, and account deletion.
    - **Broadcasts with ready-made sections** (Zeeshan 2026-12-26: "Pre-render the entire HTML block on your backend"): our database
      writes each section's HTML into a value on the contact, `{{{contact.<name>|}}}` places it, no value means no section.
      Resend's own guide recommends this for Templates; for Broadcasts it is likely but not documented. Clear a value with `null`,
      not `""`. 2,000 characters is the documented limit for Template values; none is stated for contact values. Risk: a failed
      update sends last week's section again, so every update is confirmed before sending.
    - **First step of the digest plan:** one test Broadcast to three of our own addresses: a formatted section, nothing, and
      over 2,000 characters in Arabic; change one value after scheduling, to see which version arrives.
    - **Daily or weekly, the reader's choice** (Zeeshan 2026-12-29: "if it works we can go to daily digest" and "maybe we give people
      the option of a daily digest or a weekly digest"). Depends on the Broadcast test: if it passes, offer both; if it fails, weekly
      only (normal sending's 80 a day). Claude recommends: Weekly preselected, one choice per person, switchable any time; each weekly
      reader on their own weekday, shared out evenly (Zeeshan 2026-12-29; replaces "all on one day"; `DIG-a4-contract.md`). Daily = today, tomorrow and what is new since
      yesterday; an item still waiting is not repeated every day. Weekly = the next 7 days and what still waits.
    - **Database part (DIG-a), 2026-12-29:** ✓ a1 settings and the code (#255) · ✓ a2 what each email says (#257) · ✓ a3 the list at Resend and stopping everyone (#259)
      · ✓ a4 one morning's run: own weekday, slow start, last check before sending (#263, `DIG-a4-contract.md`). Nothing can send: the digest is off in every community and everyone is held until
      Zeeshan has seen the email. Next: **DIG-b**, the program that sends (texts, Resend, the owner's alarms): planned in `DIG-b-plan.md`, five slices, agreed 2026-12-30: ✓ b1 the look, with test emails to Zeeshan only (#267, its GitHub job #268; `DIG-b1-contract.md`) · ✓ b2 stopping: the page behind the email's links and Resend's messages (#272, `DIG-b2-contract.md`) · ✓ b3 codes and telling the owner (#280, `DIG-b3-contract.md`) · ✓ b4a deletions and the daily check (#283, `DIG-b4-contract.md`), live 2026-12-31 · ✓ b4b the morning's run (#285), live 2026-12-31. Both off and on hold · ✓ b5 the first real digest, to Zeeshan only, 2027-01-01 (`DIG-b5-owner-contract.md`): arrived, right, stopped with Stop; digests don't count towards Resend's 100 a day. Still off and on hold · next DIG-d (trial in `e2e`; only Zeeshan lifts the hold). **DIG-c in three parts:** c1 the settings screen, built 2026-12-31 (`DIG-c1-contract.md`), hidden while the digest is off · c2 the box in Stay in the loop (`DIG-c2-contract.md`) · c3 App Health: state, numbers, Stop and Resume for the platform owner (`DIG-c3-contract.md`), its database part live 2026-12-31. The email's link "Choose What's In It" opens `#digest` (`DIG-b5-sender-contract.md`, 2027-01-01). Left, small, older than that: someone signed out who taps it signs in and lands on My Home, not on Email Digest (`jcSafeNext` in `api.js` allows no `#digest`).
    - ✓ **Closed 2026-12-31 (DIG-b5 part 1, `DIG-b5-gaps-contract.md`), with the words of the alarm.** What is left, and one check on the day of the key: `DIG-b5-gaps-go-live.md`. For b5 part 2, before residents: the Low deferred in `docs/qa/dig-b5-gaps-review-2026-12-31.md`. Was: **Before the digest is switched on, two gaps of DIG-b4 row 19:** an email can still go to someone who deletes their account in the seconds between the last check and Send, and to a whole community switched off in those seconds while another in the same time zone stays on. **Closed with a test, or accepted by Zeeshan in their own words: the account deletion before the digest is switched on for residents, the community before the digest is switched on in a second community in the same time zone.** Recommended: one small migration for both. Also before residents: the alarm `count` gets words of its own (`DIG-b-plan.md`, b5)
    - Whatever the sender, clean up text residents typed (listing titles, pet names) before it goes into an email.
    - **Count check instead of a nightly job** (Zeeshan asked for one): Resend returns the running count with each email sent through
      its API. Proposed: a phone notification to Zeeshan at 80 in a day, and the count in App Health (rule 10).
    - One-tap unsubscribe in every email; pause sending when bounces or spam reports climb (Resend's limits: 4% and 0.08%).
    - Consider its own subdomain, so digest complaints don't hurt password resets (Resend's free plan allows 3 domains).
    - **Its settings say what is sent and when** (Zeeshan 2026-12-26: "make sure we are clear in the notifications and digest section
      what we send out and when"): the settings list what is in the email, which day and about what time it comes, and that no
      email is sent when there is nothing to say. Same rule for every push kind (NTF-a, `docs/plans/NTF-a-contract.md` row 12).
    - Test with made-up readers: everything on, one section only, nothing to say, Arabic, very long lists.
- **MHA: My Home → App becomes a list of rows** (Zeeshan 2026-12-26: "the App section in my home is becoming too big and we may
  need to treat it the same as organizer tools > community"). Pre-launch; Claude recommends building it **before NTF-a**, because NTF
  adds 19+ switches to this tab.
  - Today the tab stacks Organizer Tools, the bottom bar, notifications and the whole Ideas & Feedback form on one page.
  - Proposed: the Settings rows Organizer Tools → Community uses (`docs/design.md` "Settings rows", `setRow` in
    `commons/admin/core.js`, shared rather than copied): Organizer Tools · Notifications · Bottom Bar · Ideas & Feedback, each on
    its own screen; notification switches grouped by module; the digest settings go under Notifications.
  - Keep working: `?tab=app#notifications`, `?tab=app#feedback`, the For You notifications card, the **?** Help link; update Help
    in English and Arabic.
  - ✓ **Built and live 2026-12-26** (#221, `docs/plans/MHA-contract.md`): rows, each on its own screen; the address names the
    screen (`?tab=app#notifications`, `#bar`, `#feedback`) and a reload stays on it. Digest settings come with the digest.
  - **Build order (Zeeshan 2026-12-26):** MHA → NTF-a → PN (parcel alert) → NTF-b → NTF-c → digest.
- **The Community, plan checked 2026-12-26** (Zeeshan: "check & confirm plans for The Community module"). Live: Map, Homes, Info,
  Suggest Info, and the places database (CMP-a). Not built on that day: CMP-b map + Places, CMP-c Report Status, CMP-d Organizer Tools (all three
  ✓ live 2026-12-31, #286, #291, #293), and PN parcel alert (needs its own `/plan-change`).
  - **Answered (Zeeshan 2026-12-26):** "Yes even parcel alert needs to be launched ... all need to be there for launch". The
    launch rule at the top is changed; PN is before launch.
  - **Order proposed (Claude), to confirm:** R8 build work → MHA → NTF-a → PN → NTF-b → NTF-c → light mode → CMP-b → CMP-c → CMP-d →
    digest → Cats import, help check of every module, launch gate. PN moved up to follow NTF-a (Zeeshan 2026-12-26); the
    digest comes late because it uses every notification kind.
The free, first-party **real-time** channel; email (above) stays the safety net and the digest. Together they are the
"notification channel" that Parcel notice, Borrow return reminders, stray-report alerts and Cats vet reminders wait on.
- **How:** standard Web Push with our own VAPID keys (private key in Vault). A resident taps **Turn On Notifications**
  → the browser's push subscription is stored against their account (new `jc_` table, `/db-rehearse`) → a Supabase
  Edge Function sends the push when something happens. No vendor, no per-message cost, no phone number or extra PII.
  Apple / Google push servers deliver it but only see an encrypted payload (name them in the privacy policy).
- **Rejected:** OneSignal / Firebase Cloud Messaging (free, but a third party holds the subscriber list), WhatsApp
  (see Email above).
- **Needs a service worker** (Commons has a `manifest.webmanifest` but no service worker today). Push only: it must
  **not** cache pages, or an old app gets served after a deploy.
- **iPhone catch (biggest risk):** push works on iOS 16.4+ **only after Add to Home Screen**; plain Safari gets nothing.
  Pair it with the "Save as an app" prompt (R3) and expect partial uptake; the launch invite and the Help site should
  tell iPhone users to Add to Home Screen. Residents who don't install still see everything in-app.
- **Rules carried over from Email:** in-app first (a push only ever repeats an in-app notice); opt-in per kind, default
  OFF; community-wide news is never pushed to everyone (rule 8); coalesce repeats; quiet hours.
- **Ask for permission only after a tap** (browsers block prompts on page load). Delete dead subscriptions when a send
  fails with "gone"; delivery is best-effort, so nothing important lives only in a push.
- **Free-tier check at the plan:** Edge Function invocations are well within Free for ~124 homes (re-check limits then).
- **Plan (2026-12-15):** `docs/plans/WP-plan.md`: split WP-a (DB, contract `docs/plans/WP-a-contract.md`) → WP-b (service worker + Notifications on My Home → Account) → WP-c (sender + Send Me a Test) → WP-d (v1 Events kinds); free tier checked (500,000 invocations, worst case 43,200 / month).


**Email language (Zeeshan 2026-12-19, agreed):** the digest language is asked when the person turns the daily email on (My Home → Notifications: English / العربية, preselected to the app's current language), changeable there and from the email footer ("Change Language"); stored only with the digest settings and deleted when the digest is turned off. No account-wide language field. Password reset and other account emails follow the language of the page that requested them (to verify: Supabase reset template switching on a value passed with the request). Arabic digest board added to the mockup above.

### R7 — Launch prep (not features)
- **RBR — the Commons rebrand**  ·  app only  ·  pre-launch  ·  contract `docs/plans/RBR-contract.md`  ·  **stage 1 ✓ merged and live 2026-12-25 (#204)** (new taglines, drawn wordmark in English and Arabic, the signed-out front door). **Stage 2** (light and dark) ✓ live 2026-12-28 and **stage 3** (the other screens, one module at a time) ✓ complete 2026-12-31.
  - **Stage 2, light mode (LGT)**: planned 2026-12-27, `docs/plans/LGT-light-mode-plan.md`; **built on Zeeshan's go of 2026-12-27; slices a to d merged 2026-12-28 (#237, #239, #240, #244), switched on by slice e after his "accept" of the pictures** (off again: revert #245). Before the Community map (CMP-b / c / d), which starts after stage 3 and is tested in both modes (order agreed by Zeeshan 2026-12-25, stage 3 added 2026-12-27; asked for by Zeeshan 2026-11-11). Slices: LGT-a groundwork → LGT-b event looks and maps → LGT-c every screen checked → LGT-d the setting → LGT-e switch on; residents see nothing until LGT-e. LGT-a finished the light palette in `tokens.css`. LGT-b gave events and map pins their light colours. Decided (Zeeshan 2026-12-27): follow the phone, **with a Light · Dark · Match Phone setting in My Home → App**, also offered during sign-up (on the last step); night event pages stay dark, with a light card in the list; first-time visitors on a light phone get the light front door; he sees pictures and says "accept" before it goes live. Kept on purpose: the blue "you are here" dot (Zeeshan 2026-11-11, the convention people recognise).
  - **Stage 3**: the redesigned screens, one module at a time, **right after light mode and before the Community map** (Zeeshan 2026-12-27: "Agree"); needs its own plan and his go. When the signed-in home is redesigned, keep the "What You Can Do Here" box with its Coming Soon badges (Zeeshan 2026-12-25: "I like that there's explanation in the what you can do section"); the mockup leaves the box out. **The whole logo stays green on every page, event pages included** (Zeeshan 2026-12-28: "yes whole logo always green please"): today the name takes the event's colour and only the ring stays green; done with the event pages, after checking the green on the Halloween, Haq al Laila and Holiday Lights backgrounds; `docs/brand.md` changes with it. The mockup's "For You" cards (date tile for events, larger tile, green label) and shorter Explore cards come with the Commons home; the red, amber, Dismiss and Show More cards aren't in the mockup and need designing.
    - **Progress** (`docs/plans/RB3-stage-3-plan.md`): ✓ a shared pieces · ✓ b Commons home (#250) · ✓ c Events (#253; Kinds of Events starts open: KOP, #260) · ✓ d Bookings (#258) · ✓ e Marketplace and Borrow (#262, `RB3-e-contract.md`), · ✓ f Pets (#265, `RB3-f-contract.md`), all live 2026-12-29 or the night after · ✓ g Community Cats (#270, `RB3-g-contract.md`) · ✓ h1 My Home (#273, `RB3-h1-contract.md`) · ✓ h2 sign up (#275, `RB3-h2-contract.md`) · ✓ i Organizer Tools and Platform Metrics (#278, live 2026-12-30, `RB3-i-contract.md`) · ✓ j section switched off, page not found, Commons Emails (`RB3-j-contract.md`): stage 3 is complete. ✓ fixed 2026-12-31 (SMF): small fix, found by g's evaluator (2026-12-30, Low, older than g): a Marketplace or Borrow photo opened full screen shows a paw while it loads or can't be loaded, not the section's own icon (`JC_PET_PHOTO_ICON`, set by the page as Cats does).
- ✓ **CSPH, faster first load**  ·  app only  ·  live 2026-12-29 (#261, `docs/plans/CSPH-contract.md`): the security rules come as a header from Cloudflare instead of a tag in each page. Measured on commons.ae in Chromium: first paint 4.7 s before, 0.8 s after (middle value; slowest 0.86 s). Row 9 proven: 29 of 29 addresses send the right rules. Undo: `git revert -m 1 13fe0980a05d`.
- **RBR follow-up: a picture for shared links (OGP)**  ·  app only  ·  built 2026-12-25 (`docs/plans/OGP-contract.md`), light picture (Zeeshan's choice, 2026-12-25); live and seen in WhatsApp by Zeeshan 2026-12-25; open: whether a tapped preview keeps `?s=wa` in the address, and a picture that suits everyone when a second community joins (Zeeshan, 2026-12-25). Other pages, such as events, still have no picture  ·  asked by Zeeshan 2026-12-24. Before this, `commons/index.html` had a link-preview title and description but no `og:image`, and it was the only page with link-preview tags. Use the Jubail Island illustration with the final wordmark, about 1200 × 630, JPG or PNG, with the full `https://commons.ae/…` address; check WhatsApp's current size and format limits first. Ask Zeeshan: the light or the dark picture, and whether a platform link should still show Jubail Island once a second community joins. Done when a real commons.ae link pasted into WhatsApp shows the picture, title and description.
- **RBR follow-up: the password reset email (PRE)**  ·  Supabase auth email, no app code  ·  ✓ live 2026-12-25: branded subject and template saved and read back; Zeeshan ran a reset from his phone: "password reset email works!"; the reset with the copied text link confirmed 2026-12-26. Contract `docs/plans/PRE-contract.md`, template `docs/plans/PRE-password-reset-email.html`.
- ✓ **TAP, typed answers stay with the household and the organizers** (Zeeshan 2026-12-25)  ·  DB  ·  applied live 2026-12-25  ·  `20261225110000`, `docs/plans/TAP-contract.md`.
- ✓ **SLA, no sign-up answers in the activity log** (Zeeshan 2026-12-25)  ·  DB  ·  applied live 2026-12-25 (#207)  ·  `20261225120000`, `docs/plans/SLA-contract.md`.
- **Empty For You lines name sections that may be off**  ·  app only  ·  ✓ done (LGL, `docs/plans/LGL-contract.md`): the line is built from the sections that are on  ·  found 2026-12-25 (code review of the help-text change). `hv2_fy_empty_m_todo`, `hv2_fy_empty_m_mk` and `hv2_fy_empty_m_todo_mk` (`commons/assets/strings/hv2.js`, removed by LGL) promised bookings and missing pets whether or not those sections were on.
- **NTB — "Notifications are off" bell + dismissable Home Screen card**  ·  app  ·  **pre-launch**  ·  ✓ done 2026-12-21 (#152, NTB2 #159)  ·  was: needs `/plan-change`, after HLB (#132) merges (shares the install steps)  ·  Zeeshan 2026-12-19: "the notification to add to home screen should have bullets and key info that notifications will not work until they add to home screen... this particular card should be dismissable but pop a warning that notifications will not work ... once it is dismissed, it should show a red bell icon with a slash through it on the left of the language button indicating that notifications are not on... if someone clicks it, it should pop up a modal explaining notifications are not on due to not being added to homescreen and a link to the instructions". **Replaces** the AHS decision "For You card: no Not Now" (2026-12-17). Decided (Zeeshan, question box 2026-12-19): the bell shows in **every** "notifications off on this phone" case once the card is dismissed (not on Home Screen, switched off, blocked in Settings, browser can't do them), the modal names the reason and links to its steps; the bell sits left of the language button on **every signed-in page**; a dismissed card **never comes back** (kept on the phone only; the bell is the reminder). Card text as bullets with the key line ("notifications won't work until…") in an info note. Red = `--jc-danger`; the crossed-out bell is a new UI glyph (no bell exists in the icon set).
- ✓ **HLF — Help entry points + HLB follow-ups**  ·  app (shared files)  ·  **pre-launch**  ·  ✓ done 2026-12-20 (#136, `docs/plans/HLF-contract.md`)  ·  was: after #132 merges  ·  Decided (Zeeshan 2026-12-19): the **?** button keeps its place at the top but **drops its pop-up**: it opens the matching Help section directly; the footer **Help** link goes to the same section (context-aware, same `JC_HELP_PAGE` map); help opens in the **same tab**, or a **new tab when a form on the screen has typed input**. Also approved from `docs/plans/HLB-shared-changes.md`: §1 My Home "Save Commons as an app" steps as bullets (ready patch), §4 a clear (×) in the shared search box. §2 ("?" pop-ups as bullets) is dropped by the above.
- **SGN — sign-up order + copy**  ·  app  ·  ✓ done 2026-12-20 (#135, `docs/plans/SGN-contract.md`)  ·  Zeeshan 2026-12-19 after a real sign-up on e2e: order Step 1 of 4 Create Your Account → 2 Your Home → 3 Pin → 4 Stay in the loop; "*" on every field + one "*Required" line, name explanation removed; tick box "I have read the Privacy Policy and agree to the Terms of Use" (replaces the 2026-12-16 wording with "including outside the UAE"); unticked error "Please tick the box to continue."; home box "My home will show on the community map"; no "See the steps" link on Stay in the loop. Zeeshan 2026-12-20: accepted keeping `ahs_see_steps`; approved removing `claim_step`, `pin_step`, `join_name_help` (S1).
- **HLF update (Zeeshan 2026-12-20)**: "we need to be consistent where the "?" shows up... if its not someplace where it should be then put it there": **every app screen has the ?** (both Commons homes, Marketplace, a pet's form, every Cats screen, every account step, Organizer Tools lock), same spot before the language button; none on Help / legal pages or a module's off screen. "The help page should have an arrow to go back": every Help page, the Help home included, gets a back arrow; opened from an app screen it returns there, otherwise up one level. Both in #136 (✓ merged 2026-12-20).
- **Replaced 2026-12-29 (Zeeshan): Help, Privacy Policy and Terms are updated once, last thing before launch.** Until then each change adds its lines to `docs/plans/LAUNCH-legal-help.md` and doesn't edit those pages. The rule it replaces:
- **Standing rule (Zeeshan 2026-12-20): every change checks the Help site.** "any changes edits i'm asking for, you have to make it a rule to check the help files and see what needs to be edited -- ALWAYS". Every plan / contract carries a "Help pages" row (sections changed, or "none: why"); `JC_HELP_PAGE` targets must still exist.
- **NTB**: Zeeshan 2026-12-20 picked reading A (a card dismissed in Safari shows once more in the Home Screen app; no server data).
- **APP — My Home "App" sub-section**  ·  app  ·  pre-launch  ·  ✓ done 2026-12-22 (#176; `docs/plans/APP-contract.md`); MH3 (#178) then made the My Home tabs Household · App · Account  ·  Zeeshan 2026-12-20: "Create a new sub-section in My Home called "App" and move Organizer Tools button, Bottom Bar & Start Page, Notifications, and Ideas & Feedback to that section". Help pages for My Home / Notifications / Organizers move with it (standing rule).
- **FBR — Feedback: contact permission, requests, and who sees them**  ·  DB + app  ·  pre-launch  ·  planned (`docs/plans/FBR-contract.md`, #153, intent PASS): FBR-a DB ✓ applied live 2026-12-21 (#154) → FBR-b app ✓ done 2026-12-22 (zgauba/commons#181); follow-up: a For You to-do card for area admins with new requests (not in FBR; FBR-plan §7); owns the shared form, the volunteer question (EVL's wording) and Organizer Tools → Requests; interface for EVL in the contract  ·  decided (FBR-a security review M2, Zeeshan 2026-12-21, re-confirmed 2026-12-22): contact details go only to named admins, never to shared-community-code holders (`FBR-contract.md` line 26)  ·  Zeeshan 2026-12-20:
  - **Contact permission:** "For ideas & feedback, we need to give an option if the person allows us to contact them regarding feedback. Either by email or they can enter their whatsapp number." Off by default; email = their account email (nothing new stored), WhatsApp = a number they type, kept only on that feedback and deleted with it (PII only when necessary; Privacy Policy "what we keep" gets the line).
  - **Bookings, request a place:** "I need a button to report a court or pitch missing from the list. Something like, "dont see a place, request it"… We could use the ideas & feedback but maybe add a drop down of the reason". Proposed button: **"Missing a Court or Pitch? Request It"**, opening the feedback form with the reason preset ("Request a place"); the reason list adds Request a place / Request an event to Idea / Problem / Other.
  - **Events, request an event:** "we need people to be able to request an event... using the same ideas and feedback flow... in the events module". Proposed: **"Request an Event"** on the Events list (named by Zeeshan 2026-12-20, see EVL), reason preset "Request an event", with the volunteer-to-organize question.
  - **The Community, suggest info:** Zeeshan 2026-12-20: "We will also need a feedback form in The Community asking if theres any information residents want there they can send in suggestion". Proposed: **"Suggest Info"** on the Info tab (also on its "Nothing here yet" state), reason preset "Suggest info", seen by The Community's admins (who add the Info pages).
  - **Sweep of the rest of the app (Zeeshan 2026-12-20: "look over the entire app and see if any other place needs a feedback form") — all three approved (Zeeshan 2026-12-20: "approve the three feedback entry points"); built with FBR:**
    - **Cats, offer to volunteer:** today volunteers exist only if an admin invites them; a resident has no way to offer. **"Want to Help? Volunteer"** on Cats, reason "Volunteer for Cats", seen by Cats coordinators. Recommended.
    - **Help, ask a question:** **"Didn't Find Your Answer? Ask Us"** at the foot of each Help page and on an empty search, reason "Help question", page = the Help section; signed-out visitors see Sign In first (feedback needs an account). Recommended: shows where Help falls short.
    - **Sign-up, village not listed:** the village list is fixed per community; "My Village Isn't Listed" on the claim step, reason "Problem", to the platform owner. Nice to have (Jubail's villages are known at launch).
    - Not proposed: Pets (the kind list already has "Other"), Marketplace / Borrow (asking neighbours for an item is a "Wanted" post, a listing feature, not feedback to admins: separate idea if wanted), Organizer Tools (admins only), My Home (already has Ideas & Feedback).
    - One form and one list of reasons for all of them; each entry point presets its reason, and the area's admins see their requests in Organizer Tools (as above).
  - **Who sees them:** "For those types of feedback submissions, admins of those areas need to be able to see it as well": place requests → Bookings module admins, event requests → event organizers / admins, in Organizer Tools; all feedback still reaches the platform owner.
- **CIN — "Community Info" as its own module: dropped** (Zeeshan 2026-12-20: "I still think we only need 1 map... not two... The Community should be the map with more robust filtering mechanisms...."). Places and Info stay in The Community (CMP below); a "Show homes" switch gives the privacy benefit the split was for.
- **CMP — The Community map shows places, not just homes**  ·  DB + app  ·  pre-launch  ·  planned 2026-12-20 (`docs/plans/CMP-plan.md`, contract `docs/plans/CMP-contract.md`, #151, intent PASS b0714ba4): CMP-a DB ✓ applied live 2026-12-21 (#155) → CMP-b map + Places ✓ live 2026-12-31 (#286) → CMP-c Report Status ✓ live 2026-12-31 (#291, contract `docs/plans/CMP-c-contract.md`; the 20-a-day stop kept and courts' reports with Community admins, both Zeeshan 2026-12-31) → CMP-d Organizer Tools ✓ 2026-12-31 (contract `docs/plans/CMP-d-contract.md`; pictures accepted by Zeeshan; Report Status now in its own file, the four duplicates gone). ✓ Jubail's place list is loaded: 82 places, 53 with a pin, after Zeeshan's answers on the 28 pins from Google (2027-01-01)  ·  Zeeshan 2026-12-20: "The Community needs to show more than just homes... we need to show the courts, pitches, playgrounds, bus stops, community centers, etc.... and each should have its own colored pin..."
  - **Courts and pitches:** already have pins (`jc_facilities` lat/lng, Bookings); shown from that data, tapping one opens its booking page. Nothing typed twice.
  - **Everything else** (playgrounds, bus stops, community centres, etc.): a new places list for the community, added and pinned by The Community's admins in Organizer Tools (same pin picker as homes), name EN + AR, kind, optional short note.
  - **Own coloured pin per kind**, from the design tokens, with a small icon or letter in each pin so colour is never the only difference (accessibility); a legend, and kind filters above the map (Homes on by default with the others). Directions link like homes.
  - Search on The Community finds places by name as well as homes by number.
  - Kind list and the Places tab: settled in the CMP contract (first Decided line); a Places tab sits beside Homes.
  - **Open, unconfirmed, coming, closed; residents confirm** (Zeeshan 2026-12-20: "need to figure out a plan of how to show confirmed open and un-confirmed or planned where residents can confirm it"). Proposed:
    - **Four statuses residents see:** Open (solid pin) · Not confirmed (outlined pin with "?") · Coming soon (planned or being built: grey dashed pin, hidden unless "Show coming soon" is on) · Closed for now (pin with a slash, still shown).
    - **"Report Status" on every place card** (Zeeshan 2026-12-20: "I think we need a Report Status or something like that where residents can report a place closed, temporarily closed, never opened, wrong place, or wrong pin.... maybe we handle it that way"). One button, six choices; one report per home per place every 30 days; the card shows counts and dates ("Reported closed by 1 neighbour · 12 Mar"), never who:
      - **It's open:** two homes → Open (added so Not confirmed places can be confirmed by residents, not only by an admin).
      - **Temporarily closed:** two homes → Closed for now at once, and into Places to Check (an admin can undo); back to Open when two homes say It's open or an admin reopens it. **Decided (Zeeshan 2026-12-20: "Yes").**
      - **Closed for good** and **Never opened / isn't here:** into Places to Check; an admin decides.
      - **Wrong details** (name or kind): into Places to Check, with an optional short note.
      - **Pin in the wrong spot:** "Drop the right pin" → a suggestion in Places to Check; never moves the pin on its own.
    - **Places with no pin yet** appear in the list (not the map) with "Know where it is? Drop a Pin"; a resident's pin is a suggestion an admin approves, never applied on its own (pins are easy to misplace or misuse).
    - **Admin-only fields:** source type (operator / developer listing / press / resident / site visit), evidence note, checked-on date. Developer "Now Open" listings start as Not confirmed.
    - **Bulk start:** an admin CSV/GeoJSON import in Organizer Tools (file stays on the admin's device and goes straight to the database), so a researched list is not typed in one place at a time. Real place data never goes in the repo: fixtures use placeholders.
    - **The pin key lives in the map's existing "Map Labels" window** (the Events / Pets pattern, `jcKeySheet`), never under the map (Zeeshan, earlier: a key under the map "looks very messy").
    - **Colours by group, an icon per kind** (eight colours stay tellable apart; one colour per kind would not): Shops & Services · Food & Drink · Sport & Fitness · Parks & Play · Faith & Community · Schools & Nurseries · Marina & Water · Getting Around. Bookable courts and pitches stay the Bookings facility (no duplicate place).
    - A Places tab beside Homes (for unpinned places and for scanning by status).
    - **Decided (Zeeshan 2026-12-20):** "Coming soon" places are hidden unless "Show coming soon" is on ("Yes").
    - **Decided (Zeeshan 2026-12-20, question box):** two homes' "open" marks a place Open; **never downgraded by age alone**: after 6 months the card shows "Last checked" + "Still open?" and the place goes to Places to Check.
    - PII: a confirmation stores the home (needed for one-per-home), nothing else; Privacy Policy "what we keep" gets the line.
  - **Jubail Info pages:** a researched content brief exists (held privately, not in this repo); an admin types the pages in Organizer Tools → Community → Info Pages. No code change.
  - **One map, robust filters (Zeeshan 2026-12-20, CIN dropped):** tabs Map · Homes · Places · Info. Quick chips above the map: Homes · Places · Coming Soon; a "Filters" button (with a count of what's off) opens the eight place groups and "Open only"; defaults homes on, all groups on, Coming Soon off; remembered on the phone; one search for house numbers and place names. Organizer Tools gets a **"Show homes"** switch: off, the map and tabs show places only (places and Info can launch before the homes directory). One admin role (The Community) for homes settings, places and Info.
  - **Courts and pitches show in both** (Zeeshan 2026-12-29: "we should not exclude them... yes they will show in Bookings but they should
    also show in the community"). Confirms the first bullet: each is added once, in Bookings, with its pin, and the map shows it from there.
    Jubail's three (tennis, basketball, football) are live in Bookings with their pins since 2026-12-31, all bookable.
  - **Jubail's place list and Info page brief are kept outside this repo**, in Zeeshan's private `commons-private/community` folder, with an
    import file in the database's columns (2026-12-29). ✓ Loaded into `jubail` 2026-12-31: 82 places, 47 with a pin.
  - **A Google Maps check replaces the site walk** (Zeeshan 2026-12-29: "anything that isnt confirmable via Google Maps should be marked as
    unconfirmed and should wait for resident feedback via the app"). Done, privately. Google's terms restrict copying its content, so pins
    come from OpenStreetMap (with its credit), residents' Drop a Pin or Zeeshan, never from Google.
  - **Every place can be reported, both ways** (Zeeshan 2026-12-29: "All places should be reportable by residents... if it's marked open on
    the app but isn't in reality, the residents should be able to report it... and vice versa for places not open yet"). CMP-a's rules cover
    most of it (two homes: Temporarily closed → Closed for now; It's open → Open, from any status). To add in CMP-c, with its own small
    database change ("Not open yet" is proposed (Claude), to confirm in its plan):
    - Courts and pitches get Report Status too (replaces C9's "it has no Report Status").
    - A place marked Open that hasn't opened: a "Not open yet" choice; two homes → Not confirmed, and into Places to Check.
    - **No 30-day limit** (Zeeshan 2026-12-29: "I do not agree with one report per place every 30 days ... we should not have that type of
      limit"; replaces the 30-day rule here, in `CMP-plan.md` and in CMP-a's `jc_place_report`). A home can report a place again whenever
      things change. Its latest report is the one that counts, and a change still needs two different homes, so one home can't flip a place
      alone. Proposed (Claude), to confirm in CMP-c's plan: keep the 20-a-day stop across all places as a guard against misuse.
  - Help → The Community gets the places and the legend (standing rule).
- **EVL — Events list: the kinds of events, past events folded away**  ·  app  ·  pre-launch  ·  ✓ done 2026-12-23 (zgauba/commons#183; plan `docs/plans/EVL-contract.md`, #150, intent PASS 129b6467)  ·  uses FBR's form (`jcFeedbackOpen`, "Request an Event"); FBR owns the form, the volunteer question and Requests; builds after FBR-b  ·  Zeeshan 2026-12-20: "The events page when someone lands on it, we need somwhere where it can show the types of events that are possible so when someone requests and event they can specify... maybe older events are hiddin behind an accordian style layout to make room?"
  - Proposed: a "Kinds of events" row on the Events list, built from the organizers' existing templates (Halloween, Haq al Laila, Community Gathering, Market, Yard Sale, Holiday Lights; not Blank), each with its one-line description; "Request an Event" sits with it and its form asks which kind (the same list + "Something else").
  - Past events: one collapsed "Past events (n)" section, closed by default, instead of the open "Past" list.
  - Help → Events gets the kinds and the suggest flow (standing rule).
  - **Decided 2026-12-20 (Zeeshan): layout B**, the one-list "What You Can Do Here" style (mockup https://claude.ai/artifact/H2mMJBUvaaiQy5MobmWB3S): "I like your list... but we need a Request an event button... and within the ask needs to be if they want to volunteer to run the event / be the organizer".
    - A visible **"Request an Event"** button with the list (the name replaces "Suggest an Event"; FBR uses the same name).
    - The request form asks whether they want to **volunteer to run it / be the organizer** (yes / no). A yes reaches the event organizers with the request, so they can follow up and grant organizer access the usual way (no automatic access).
    - Tapping a kind in the list opens the same form with that kind picked.
  - **Decided (EVL contract, 2026-12-20/23):** Past Events opens closed on every visit; the kind rows are mockup B's rows via the promoted "What You Can Do Here" box (`jcExplainHtml`); a Yes to organizing needs a contact way.
- **BKN — Bookings notice wording**  ·  copy  ·  ✓ done 2026-12-20: option A (#138)  ·  Zeeshan 2026-12-20: "an announcement that this is in place until community management releases their own app. But acknowledge that this sits outside of their call in process… not sure the current wording is right." Today: "Official community-management bookings take precedence." Options for Zeeshan to pick (EN; AR follows):
  - A: "Commons handles neighbour bookings until community management launches its own app. It's separate from booking by phone with community management, and their bookings always come first."
  - B: "A neighbour-run stopgap until community management's own app arrives. Not linked to their phone bookings; official bookings come first."
  - C: "Booking here doesn't replace booking with community management. Commons fills the gap until their app launches, and their bookings take priority."
- **Landing shows every built module** ✅ DONE 2026-12-19 (#133). Standing rule (Zeeshan 2026-12-19): pre-launch, develop and test with every module on (e2e); module-off is a separate scenario.
- ✅ **Join: wrong-community help: DONE 2026-12-15** (#73, `docs/plans/JWC-contract.md`; migration `20261215210000_jwc_join_wrong_community` applied live; shared-file follow-ups in `docs/plans/JWC-shared-changes.md`). R8 note: Jubail's join code must be long and random, since WRONG_COMMUNITY confirms a code is valid somewhere. Original entry:  ·  app (+ maybe one RPC)  ·  incident-driven 2026-11-17; **pre-launch item, not
  now** (Zee 2026-11-17). From `docs/incidents/2026-11-17-join-code-wrong-community.md`: a tester entered the test
  community's code on Jubail (the only community listed) and got "That code didn't work". Needs a short `/plan-change`:
  - BAD_CODE that is a valid join code elsewhere → "This code is for a different community — open the exact link you
    were sent" (never name it; keep the 10 / hour join limit).
  - Remember the chosen community beyond one tab (localStorage), so new tabs and the saved app keep it.
  - While Jubail has no join code (until R8), its Join button says the community opens soon.
  - Until then: send testers the join link with `?community=e2e`, opened in the tab they sign up in.
- ✅ **Notifications grouped by module: DONE 2026-12-16** (#87, `docs/plans/WPG-contract.md`). Original entry: **Notifications, grouped by module, with an "all" switch per module**  ·  app  ·  **pre-launch** (Zeeshan 2026-12-16:
  "make sure the notifications by section are clearly categorized where you can also turn on a module's notification
  all together")  ·  small follow-up to WP-b, before WP-d. My Home → Account → Notifications lists kinds under a
  heading per module (Events now; Parcels, Households, Pets / Cats as their kinds arrive). Each heading has its own
  switch: On when every kind under it is on; tapping it turns them all on or all off (one `jc_push_prefs_set`); a mix
  shows the heading switch Off with "Some on". Organizer kinds sit under their module, shown to organizers only.
- ✅ **"Add to Home Screen first" as step 1 of notifications: DONE 2026-12-17** (#98, docs/plans/AHS-contract.md). Original entry: **"Add to Home Screen first" as step 1 of notifications**  ·  app  ·  with the Help site install page (Zeeshan
  2026-12-16: "the flow probably needs to be for us to prompt them to save on homescreen first … to turn on
  notifications you must do this first"). Detection exists (`jcPushState`: iPhone/iPad not opened from the Home Screen
  → "ios"; standalone = `display-mode: standalone` / `navigator.standalone`). Flow: the Notifications section and the
  For You card show **Step 1 Add to Home Screen** (steps for this phone, link to `/help/install/`) → **Step 2 open
  Commons from the icon and sign in** → **Step 3 Turn On Notifications**; Turn On only appears at step 3. In
  WhatsApp's own browser: "Open in Safari / Chrome first". Android and desktop: push works in the browser, so install
  is offered (one-tap Install where Chrome allows) but not required. Gap to accept: a browser can't tell whether the
  app is already installed on this phone, so a person who installed it but is reading in Safari still sees step 1
  (it says "already added? open Commons from your Home Screen").
  - **Optional "Stay in the loop" step at sign-up** (Zeeshan 2026-12-17: "an optional step during sign up … after
    email and name has been given and the account has been set up … to save on home screen and we explain why that is
    important and then provide them steps if they want to do it … and then we ask them for email as well"). Shown once,
    right after the account is made (after the name screen, before the home claim / hub). Explains why: on iPhone,
    notifications only work from the Home Screen app. Then by phone: iPhone in Safari → Add to Home Screen steps +
    "open Commons from the icon and sign in" (no Turn On: it can't work there; the Home Screen app has its own
    sign-in); iPhone from the icon, Android, desktop → **Turn On Notifications** (the tap gives the permission
    prompt). Always a **Later** button; For You keeps the reminder until it's done.
  - **Android steps too** (Zeeshan 2026-12-17: "Make sure we have instructions for Android as well"). On Android,
    notifications work in the browser, so **Turn On Notifications** is offered straight away and installing is
    recommended, not required (an icon on the Home Screen, opens like an app). Steps by browser: **Chrome** → one-tap
    **Install** button where Chrome offers it (`beforeinstallprompt`), otherwise menu **⋮ → Add to Home screen /
    Install app**; **Samsung Internet** → menu **☰ → Add page to → Home screen**; other browsers / WhatsApp's own
    browser → "Open in Chrome first". Same steps on the Help site install page (`/help/install/`), EN + AR, with
    screenshots for iPhone Safari, Android Chrome and Samsung Internet.
  - **Email in the same step only once the daily digest exists** (decided with Zeeshan 2026-12-17): no checkbox for an
    email that can't arrive yet. When the digest ships (DIG-c), the step adds a box, not ticked. Ticking it
    offers Daily and Weekly, with Weekly already selected; the code is asked for there, and Later always works
    (Zeeshan 2026-12-31, `DIG-plan.md` section 9).
- ✅ **For You: nothing dropped, a More button (FYM): DONE 2026-12-17** (#104, docs/plans/FYM-contract.md). Original entry: **For You: nothing dropped, a More button (FYM)**  ·  app  ·  **pre-launch**, right after AHS (Zeeshan 2026-12-17: "we
  shouldnt be dropping anything... we should have a more button the shows the rest"). Replaces the HV2 H5 cut "at most 4
  cards" (2026-12-14), which silently drops everything past the 4th. The home still shows the first 4 in the same order
  (missing → to-do → deadline → booking); a **Show N More** button reveals the rest in place (then Show Less), state kept
  across re-reads. The inbox entry below builds on it (its To do / News split and Seen ✕ apply to the full list).
- ✅ **For You as the notification inbox, with dismiss**  ·  DONE 2026-12-19 (#117, #122, docs/plans/INB-contract.md)  ·  DB + app  ·  **pre-launch** (Zeeshan 2026-12-17: "an area
  for Notifications so someone can see the notifications within the app and dismiss them … Like the Lost pet, I want
  to be able to dismiss it because I have seen it")  ·  needs `/plan-change` + `/db-rehearse`; its own lane after the
  "Add to Home Screen first" lane (both edit the For You card). One place, not a separate bell list: For You holds
  **To do** cards (claim your home, organizer to-dos, turn on notifications: no dismiss, they leave when done) and
  **News** cards (lost pet, sign-ups open, event time changed: **Seen ✕** dismisses; they also leave when the thing
  ends: pet found, event over). Tapping a push opens the item, which stays in For You until dismissed, so For You is
  also the notification history. Something that changes after a dismiss (pet found, event moved again) comes back
  once with the update. Dismissals are **stored on the server** (person, item, time; deleted when the item ends),
  not on the phone: the Home Screen app and Safari keep separate storage, so a phone-only dismiss would reappear in
  the other. PII: needed by the feature, minimal, deleted with the item.
- ✅ **Platform landing page in the home v2 style: DONE 2026-12-17** (#89, `docs/plans/LV2-contract.md`): Sign Up + Sign In row, 2x2 module tiles, compact community list with Join only, "already in <A>" screen with Delete My <A> Account. Still open from this entry: the Find box / search once a second community is listed (needs a public community-list RPC with a "listed" flag). Original entry: **Platform landing page (signed out) in the Commons home v2 style**  ·  app  ·  **pre-launch** (Zeeshan 2026-12-16: "we also
  need to revamp this landing page to be in line with homepage v2")  ·  needs `/plan-change`. The signed-out page (Commons
  mark, four module cards, "Choose your community") still has the pre-v2 look; the signed-in hub was redone in HV2c.
  `landing.js` is a protected file, so this lane runs on its own. Include: the Home Screen app opens here signed out
  (the installed app keeps its own sign-in), so **Sign in** must be obvious. Agreed (Zeeshan 2026-12-16):
  - **One Sign In for the whole page**, not one per community card: an account belongs to one community, so sign-in
    identifies the person and opens their own community (`jc_me_get`); today's per-card Sign In lands a tester who taps
    the Jubail card in e2e, which looks wrong and will confuse people once there are several communities.
  - **Community cards offer only Join** (joining really is per community); the picker becomes a dropdown / search once
    the list is long (Zee 2026-11-04 item, R7 list below).
  - **Already in another community:** say it plainly at join ("This email is already in <Community>. Leave it in My
    Home first, or use another email.") instead of a bare `ALREADY_MEMBER_ELSEWHERE` error.
  - Later, only if needed: check the join code before the account is created, so a wrong code doesn't leave a
    half-joined account (needs a guess-proof "is this code valid" check).
- **Install page step illustrations** (Zeeshan 2026-12-17: "later I would ask you to research latest browser screens
  and create the screenshots as I do not have any android devices")  ·  app  ·  follow-up after AHS. AHS ships
  `/help/install/` with text steps only. Later: research the current iPhone Safari, Android Chrome and Samsung Internet
  screens and make the step illustrations (EN + AR alt text), one small PR.
  **Checked 2026-12-25: not built.** The Help site (#130) shipped drawings, then they were taken out on Zeeshan's word, 2026-12-19 ("remove the drawings within help"; `commons/help/install/page.js`), so the install page is text only today. Whether illustrations are still wanted is Zeeshan's call.
- ✅ **Help site: DONE 2026-12-19** (zgauba/commons#130 pages, #131 app links; docs/plans/HLP-contract.md). 14 pages, EN + AR at `/help/`: index (search), install, getting-started, home, notifications, privacy ("who sees what"), events, bookings, pets, cats, community, marketplace, organizers, organizers/events, organizers/community. Pages of modules that are off are hidden (anonymous `jc_config_get`, fails open). Footer "Help" link on every page; each "?" panel has "More Help". Install pictures are drawings (real screenshots optional later). Original entry:
  **Help site: knowledge base / user guide**  ·  app (static pages)  ·  **pre-launch** (Zeeshan 2026-12-15)  ·  needs
  `/plan-change`. One place with the **entire user guide**, replacing the separate organizer guide item:
  - **First page: "Save Commons as an app + turn on notifications"** (Zeeshan 2026-12-16: "a button or alert on
    homescreen … make it clear that in order to have notifications, this is the step … a landing page that describes in
    detail what they need to do"). Page `/help/install/` (EN + AR) shows only the visitor's phone's steps. Step 1 is
    "open this in Safari (iPhone) / Chrome (Android)": WhatsApp invite links open in WhatsApp's own browser, where
    neither installing nor push works. iPhone: Share → Add to Home Screen → open from the icon → **sign in again** (the
    installed app keeps its own sign-in, R3) → My Home → Account → Turn On Notifications. Android: one-tap Install where
    Chrome offers it (`beforeinstallprompt`; check Chrome's install rules with a push-only worker at the plan), else
    the ⋮ menu steps. Plus a **dismissible card on the Commons home** linking to it, hidden in the installed app and
    after Not Now; the WP-b Notifications section links to the same page. Built as its own lane after WP-b
    (Mac memory: one browser-test lane beside WP-b).
  - **For You card: "Turn on notifications"** (Zeeshan 2026-12-16: "if someone does not have them turned on, will we
    have a card in the For You section of the homepage?"). One card that adapts: in a browser that can't install,
    "Add Commons to your Home Screen" → `/help/install/`; in the installed app (or Android / desktop) with
    notifications off on this device, "Turn on notifications" → My Home → Account → Notifications. Hidden once on, when
    blocked in Settings (says where to fix it instead), and for a while after Not Now. Built with the install page lane.
  - **Residents:** getting started (join, account, home, household invites, Add to Home Screen + turning on
    notifications), then a page per module (Events, Courts / Bookings, Pets, Cats, The Community, Marketplace / Borrow),
    plus Settings, privacy and "who sees what".
  - **Organizers** (was the Organizer guide, Zee 2026-11-17): what each level can do (community, module, per-event,
    programme coordinator / volunteer) and what to do in specific scenarios.
  - **Shape (decide at the plan):** static pages on commons.ae (e.g. `/help/`), no build step, EN + AR + RTL, the
    shared design system, searchable, first-party (no third-party wiki or help-desk tool). A module's pages show only
    when that module is on for the community. In-app "?" panels link to the matching page. Screenshots from the
    `e2e` community only, never resident data.
  - **When:** written after the last feature (Commons home v2), together with the help-copy review, so both describe
    the final app once. Pages for modules switched on later are checked when each one switches on.
- ✓ **Retired 2026-12-14** (RE-1 #45 app; RE-2 migration `20261214100000` applied live). Organizer guide note (RE-2 security review L2): event-admin links made by a community admin who holds only the community code stop working when that code is changed or their unlock goes 60 days unused.
  **Retire the shared `events` organizer code** (Zee 2026-12-14: "Shared code only": the AG-1 `events` role and community admins replace it; the role stays). RE-1 app half (`docs/plans/RE-1-contract.md`), RE-2 migration (`docs/plans/RE-2-contract.md`). ~~Left for the help-copy review: the lock field label `adm_code` and the Health strings `adm_h_locked_here` / `adm_h_locked_text` / `adm_h_wrong_text`~~ ✓ 2026-12-14 (#48: "Community admin code" / "admin codes", EN + AR).
- ✅ **Halloween 2026 as a past event in Jubail: DONE 2026-12-17** (H26, #97, `docs/plans/H26-contract.md`; migration `20261217120000_h26_halloween_past` applied live). S2 (2026-11-03) had already seeded the event and its totals; H26 gave it the Halloween look, Arabic title and labels, added Bada 0 / apartment 0 / teal pumpkin 22, and shows the traffic and sign-up totals on the numbers screen. Live check passed, so the `jh_` deletion below may go ahead when Zeeshan chooses. Original entry: (Zeeshan 2026-12-16: "I want them to [show] in the Jubail community in
  Commons"). Today the season numbers live only in SignalPost (`jh_stats`, 58 hourly rows) and in
  `zgauba.github.io/docs/halloween-2026-final.md` (124 homes, 355 visitors, 4,947 map loads); ~~Commons never read them~~ (wrong: S2 seeded them).
  Add Halloween 2026 to `jubail` as an archived event (look `halloween`) whose numbers screen (Events → Past → the card)
  shows the season totals. Needs a short `/plan-change`: map each total onto the numbers screen, check it renders for an
  event with no Commons sign-ups, one migration via `/db-rehearse`; no resident data (totals only). **Order:** import
  before the `jh_` deletion below, and keep its totals table (zgauba.github.io#240) until the import is verified.
- **Retire the Halloween site** (Zeeshan 2026-12-19: retired, the repo is private; the `jh_` deletion below is the only thing left) (Zee 2026-12-11: zgauba.github.io went private, so the Halloween site, `/jubail/` and
  old `zgauba.github.io/commons/` links 404; **accepted**, no pointer page; commons.ae is the address). Leftovers in
  this repo removed by HCL (`canonical.js`, the `halloween_archive` link, the admin.js comment). **Left:** delete the
  `jh_` rows and RPCs in SignalPost, keeping totals only (the site promised "Data deleted after the season";
  `/db-rehearse`, live only on Zee's "apply"; needs Kardl paused while SignalPost is unpaused; Zee: later).
- **Re-review all help copy** (Zee 2026-11-16)  ·  **Events + the shared screens reviewed and fixed 2026-12-25** (HCR, `docs/plans/HCR-contract.md`); module pages still to do when each switches on — every page help "?" panel and in-screen help/explainer text across
  every module (Events, Courts, Pets incl. stray reports, The Community, My Home, Organizer Tools), EN + AR, against
  what the screens actually do at launch. Help was written feature by feature, so expect stale steps and drift.
  After the last feature (Commons home v2) so it's reviewed once, against the final app.
- **Platform metrics (investor-grade, first-party)**  ·  DB + app  ·  **pre-launch; Option A chosen by Zeeshan 2026-12-17; plan `docs/plans/MET-contract.md` (MET-a database ✓ applied live 2026-12-17 #99, MET-b app ✓ integrated 2026-12-18, ✓ merged 2026-12-18 (#118; was "PR pending merge"))** (Zeeshan 2026-12-17:
  "make sure I have enough analytics being captured that would be important for an investor to know if we ever want
  to commercialize this")  ·  needs `/plan-change` + `/db-rehearse`. Today: hourly `jc_snapshots` (homes, accounts,
  Events, Bookings, Pets, Cats, traffic) and the anonymous `jc_hits` page × hour counter. Missing:
  - **Active users + retention cohorts** (weekly / monthly active, month-1 / 3 / 6 retention by join month): needs a
    per-account activity record; **cannot be rebuilt later**, so launch week is cohort 1. Recommended shape: one row per
    account per active day (no pages, no actions), raw rows deleted after 13 months, aggregates kept. This is personal
    data, so it was a decision against the PII-only-when-necessary rule: **Zeeshan chose Option A (this record),
    2026-12-17**. Named in the Privacy Policy.
  - **Snapshots for every module:** Marketplace, Borrow, The Community, push subscriptions, household invites (the
    snapshot job was last extended for Cats, 2026-11-20).
  - **Funnel:** landing → sign-up → home claimed → first action in 7 days → notifications on / installed (installed vs
    browser is not recorded today; an anonymous flag on `jc_hits` is enough).
  - **Growth source:** household invite vs WhatsApp link vs direct (no referral capture today).
  - Owner-only **Platform metrics** view (penetration per community, active users, cohorts, per-module use).
  First-party only: Cloudflare Web Analytics stays off, no third-party tracker.
  - **Parked (MET-a database review L6):** `jc_snapshots` grows 12 rows per community per hour and is never purged; add
    a retention rule (e.g. keep hourly rows 90 days, then one row per day) before it matters.
- ✓ **Split `commons/admin/admin.js` into one file per section: done 2026-12-19** (ADS, #123, `docs/plans/ADS-contract.md`; 14 script files under `commons/admin/`). Original entry (Zeeshan asked 2026-12-17: "we had split the strings but not
  the admin")  ·  app only, no behaviour change. 4,188 lines and 221 functions in one file (Events organizer tools,
  Households, Codes, Modules, Pets, Courts, Admins, Cats, Info), changed 20 times since 2026-12-01. It is a protected
  file, so every lane that touches it needs marker blocks and a shared-changes review, and every agent reads all of it.
  Not needed for launch: the launch-path lanes (AHS, H26, R8 fixes, For You inbox, legal, Help site) barely touch it;
  every module switch-on after launch, the Cats work and the Codes item above do. **Recommended: before launch, as a
  short lane, while nothing else changes admin.js** (same pattern as the strings split #51: plain scripts loaded in
  order by `admin/index.html`; proof = the new files joined in load order equal the old file apart from the headers,
  plus the full suite). Watch for: a function declaration is only hoisted within its own file, so start-up code
  must stay in the last file. Zeeshan to confirm the timing.
- **`affected-specs.mjs` after the admin split** (ADS review medium, Zeeshan 2026-12-19: on the list): a change to `admin/events.js` can select too few specs locally, because `info.js` and `admins.js` use its pin-map helpers and `loadHome`. Local fast check only (CI runs the full suite). The obvious fix (a spec mapped to two sections) is refused by the script's own unit test, so it needs a small design choice (e.g. move the shared helpers into `core.js`, or allow a section to list the sections it depends on).
- Per-community split of App Health's platform numbers (needed before a second community admin exists).
- **Moved from `backlog.md` 2026-12-09 (each checked against code / live DB that day):**
  - ~~**SQL suite fixtures off `jubail`** + drop the `00_grants` ABORT guard~~ ✓ **Done 2026-12-11 (SQLFIX,
    `docs/plans/SQLFIX-contract.md`)**: s1–s5 run in their own island-shaped test communities (`testisle1`–`5`,
    `pg_temp.jc_test_island` in `tests/sql/01_fixtures.sql`, which documents the pattern for new slices); the ABORT is
    gone; `build_dryrun.sh` refuses to build if a test file names `jubail` or `'e2e'`, and `--residents` proves the
    suite passes with residents in every real community. ~~Follow-up: `s11_feedback` still wipes `jc_feedback` and
    the Resend vault secrets globally (rolled back) and counts exactly~~ ✓ **Done 2026-12-11 (AAC, #41)**: s11 no
    longer deletes `jc_feedback`; its checks read `testville11`'s rows or compare with what existed before; probes
    `tests/sql/probes/foreign_feedback*.sql` prove another community's feedback survives. The vault secrets and the
    feedback email-throttle log lines stay neutralised (global set-up, no community; rolled back).
  - ~~**`jc_assert_admin` code-grant lookup has no community check** (RM-a security L1)~~ ✓ **Done 2026-12-11 (AAC,
    #41, `docs/plans/AAC-contract.md`)**: migration `20261211140000_aac_assert_admin_community` adds
    `g.community_id = v_comm`; slice s47 proves a grant recorded for another community is refused. **For the
    grant-model structural audit:** `jc_admin_has`, `jc_events_organizer` and `jc_me_get` keep the same user + scope
    code-grant lookup (and the first two's `jc_module_admins` branch has no community filter). Latent (one community
    per account, enforced by FKs); fix them before any account-move, multi-community or super-admin feature (AAC
    security review).
  - **Codes section after code retirement**: once codes are retired (needs ≥ 2 invite-made community admins in
    different homes), hide the admin / organizer code rows and "Enter Another Code", and make `jc_admin_code_rotate`
    refuse retired scopes. Still open (live `jc_admin_code_rotate` has no retired check). The join code stays.
    **Checked 2026-12-25: the retired check is partly done** by RE-2 (`20261214100000`, live): `jc_admin_code_rotate` answers `BAD_SCOPE` for every scope except `join` and `community`, and the `jc_codes` scope CHECK allows only those two. Still open: hiding the code rows and "Enter Another Code", and refusing `community` once that code is retired.
    **Timing (Zeeshan 2026-12-17: a second community admin is invited as soon as Commons launches):** the "≥ 2 admins"
    condition is met in launch week, so this is the **first item after launch**, not "someday".
- ✓ **Display names, before any real resident joins** (Zee 2026-11-17: not now, while testing). **Done in SN-2
  (2026-12-10)**, except the masked email on organizer rows other than Households (own entry above, folded into AG-1). One small migration
  (`/db-rehearse`) + Households screen:
  - **Clean names on the server:** `jc_display_name_set` cleans like other text (`jc_clean_line(left(p_name, 200))`
    + strip bidi overrides; BAD_NAME if nothing is left). Security review M1, `docs/qa/signup-display-name-review-2026-11-17.md`.
  - **Block reserved names:** the same reserved list Section Names uses (Admin, Organizer, Commons, Settings, …, EN + AR).
  - **Community admins can clear a name** (clear only, never edit, so an admin can't put words in a resident's
    mouth): a button beside Remove on Households, written to the admin log; the resident sees their name is blank
    again. Today only the resident can change their own name; an admin's only lever is removing the member.
  - Show the masked email beside the name in organizer rows (lookalike names: "Zee G.").
- Teardown of `e2e` test data when Zee says testing is done.
  - **Tester accounts (decide before teardown; Zeeshan asked 2026-12-16):** one account = one community
    (`jc_accounts.user_id` is the primary key; `jc_join` refuses a second community with `ALREADY_MEMBER_ELSEWHERE`), so an
    `e2e` tester can't join Jubail with the same email today, and the name is stored per membership. Recommended: delete
    the `e2e` memberships but keep the sign-ins; testers sign in, enter Jubail's code, are asked for their name (a new
    membership starts `name_needed = true`) and claim a real home. Check at the plan: the code step shows for a signed-in
    non-member, and the never-joined purge (T4c, 30 days) does or doesn't count a left-`e2e` account. Zeeshan's own
    account is in `e2e` too.
    **Replaced (Zeeshan 2026-12-31: "oh and let's get rid off all the test users in e2e"):** every `e2e` sign-in except his is deleted,
    not kept. A tester who joins Jubail later signs up like any resident. See MCO.
- ~~**Commons into its own repo**~~ ✓ **Done 2026-11-26** as a **public** repo, `zgauba/commons` (contract `docs/plans/SPLIT-commons-repo-contract.md`): full history, commons.ae moved to Cloudflare project `commons-app`, zgauba.github.io keeps the personal page + Halloween site and forwards `/commons/` links. Going private moved to R8 (below). Leftovers:
  - ~~Old Cloudflare Pages project `commons` (was on zgauba.github.io): disconnect it from Git so it stops posting a failing "Cloudflare Pages" check on zgauba.github.io PRs.~~ ✓ Done 2026-11-27/28 by Zeeshan (Wrangler listed it with no Git provider on 2026-11-28). ✓ **Deleted 2026-11-28** as well: 553 deployments removed with Wrangler, then the project; `commons-7ii.pages.dev` no longer serves (HTTP 523), `commons-app` is the only Pages project left.
  - ~~Remove the `https://zgauba.github.io/commons/**` entry from Supabase Auth Redirect URLs (nothing is served there any more; the 404 page forwards before any auth step).~~ ✓ Done 2026-11-27 by Zeeshan (dashboard; not machine-verified).
  - ~~**Flaky e2e test:** `admin-admins.spec.js:348`~~ ✓ **Fixed 2026-11-27** (contract `docs/plans/flaky-admin-admins-contract.md`): `openAdmins` now waits for the lists to load before a test changes the backend; the test holds one list read back so the race runs every time.
- ✓ **Structural audit of the grant model: audited 2026-12-12** (`docs/qa/grant-model-audit-2026-12-12.md`); findings G1 to G4 and G6 to G9 fixed in RE-2 (`20261214100000`, live). **Still open: G5** (`jc_account_delete` has no last-admin guard, cancels no links and writes no log line; checked 2026-12-25 against its newest body in `20261217150000`). Original entry (synthesis S4, KG 14) — `/structural-audit` over `supabase/commons/`
  - **G5 moves before launch** (Zeeshan 2026-12-25: "Yes move the \"last admin can delete their account\" fix move before launch"). It was parked with the Cats account-deletion fixes, after launch; but the only community admin of Jubail could delete their account and leave the community with no admin, which matters for an Events-only launch too. DB, needs `/plan-change` + `/db-rehearse`; `jc_account_delete` keeps its signature (a signup-class RPC already live).
  - **G5 done 2026-12-25 (LAD):** "Warn, then allow" (Zeeshan's pick). App half PR #213; database half `20261226110000_lad_last_admin_delete` live. The last community admin is warned and may still "Delete Anyway"; their links are cancelled and the organizer log says the community has no admin.
  - **Next, before launch: tell the operator when a community is left with no admin** (Zeeshan 2026-12-25, to "Do you want Commons to tell you when a community is left with no admin?": "Yes"). Today only a community admin can read that log line, and there is none left. Small, data tier, its own plan. With no admin, recovery is by the community code (any member who has it), so the operator needs to know in time to change it.
    - ✓ Done 2026-12-25 (NAA, migration `20261226120000`): hourly check, one email to the operator, then weekly while it lasts. Contract `docs/plans/NAA-contract.md`.
  after the last migration (R6), then one hardening migration via `/db-rehearse`.
- ✅ **Free-tier decision: STAY ON FREE** (Zeeshan 2026-12-19: "we will remain on free tier as we implemented backup on mac mini"). Backups = BKP nightly dump on the Mac mini; the 1-week auto-pause is covered by its keep-alive call; Pro-only leaked-password protection is accepted as not available. Still open from the old plan: tile provider, Resend key + verified `commons.ae` sending domain (R8 Email), the canary's 60-day auto-disable (checked 2026-12-25: tile provider ✓ decided 2026-12-16; Resend key and `commons.ae` ✓ 2026-12-23; only the canary's 60-day auto-disable is left). Original entry: **Free-tier decision** (synthesis S5, KG 8) — pricing checked 2026-11-06: egress is fine on Free (5 GB vs
  ≈ 0.5 GB per event night); the reasons to upgrade are **no automatic backups on Free**, Pro-only leaked-password
  protection, and the 1-week auto-pause. Plan: **Pro at R8** ($25/month, spend cap on) — retire or move SignalPost
  out of the org first, or it adds $10/month. Same sitting: choose the tile provider, set the Resend key, plan for
  the canary's 60-day auto-disable.

### R8 — Launch gate (last)
From `docs/qa/SYNTHESIS-2026-11-03.md` T6, plus items found since:
- **Protocols in Jubail** (CC-8): after Cats is switched on and before residents are invited, enter the programme's pages, then open the "injured cat" page as a resident and try its button. **2027-01-02:** the page is in Jubail as a **draft** with [brackets] for the number, hours, backup, clinic and cost; Zeeshan is asking the coordinators. Fill every bracket and take out the draft line before residents are invited.
- **Digest: trial closed** (Zeeshan 2027-01-02: "I don't think we need to do anymore digest tests... it works"). One real daily email arrived and the mail app's Unsubscribe registered. Not tried, by decision: a second weekly round, a real bounce and spam report, a password reset on a digest day, Unsubscribe in a second mail app. It is off everywhere; **launch day: switch it on for Jubail and lift the sending hold.**
- ✓ **RQT: the ask buttons above the lists** (live 2027-01-02, #313) (Zeeshan 2027-01-02: "move up the 'request a...' buttons to higher on the module pages so people can take that action rather than having to scroll all the way down"): Events, Bookings, Cats, Pets, The Community → Info. Rule in `docs/design.md`.
- ✓ **HTD: diagrams on the Commons How To pages** (Zeeshan 2027-01-02: "We need some diagrams / visuals for the 'Commons How To' pages in the protocols -- especially for the how the records fit together"): records, what to log, TNVR, merging. The feeding visit and weekly routine pages stay as they are (his decision). Live 2027-01-02 (#313), the lines added to Jubail, e2e and the defaults.
- **CPG: a tap-by-tap guide for the cat team** (Zeeshan 2027-01-02: "those pages don't really give proper instructions on go to this page, click this and that. I think we need a more detailed playbook document"): an illustrated PDF, written 2027-01-02, with Zeeshan to check. The Protocols pages stay as the summary. English only: Arabic if someone asks for it. The guide and the script that retakes its screenshots are kept outside this public repo; retake them when a Cats button moves.
- ✓ **Admin Log: plain names for every action** (2027-01-02, #312): 19 actions showed their code name; `admin.spec.js` now checks every action the migrations log.
- **Privacy Policy, Terms and Help, all in one go, the last thing before launch** (Zeeshan 2026-12-29): work through `docs/plans/LAUNCH-legal-help.md`. Must be live before residents are invited: it names Mailtrap, which sends password resets since 2026-12-29.
- **The "New to …?" cards, checked for every module, at the very end** (Zeeshan 2026-12-31): once the last feature is in, read each card (Events, Bookings, Marketplace, Borrow, Pets, Community Cats, The Community) against the finished module, English and Arabic, and update what it says and the buttons and tabs it names. List and what is known so far: `docs/plans/LAUNCH-legal-help.md`, "New to …? cards".
- **Make Commons private, before launch** (Zeeshan 2027-01-01: "i would still go private before launch as I do not want live code in public"; first decided 2026-11-26). **When:** after the last feature and the legal and Help update have merged, before any resident is invited. Until then the repo stays public: tests are free there, and the last week of December used about 5 times a private month's free minutes. **No spend** (Zeeshan 2026-12-17): no GitHub Pro, no paid overage.
  - **Minutes after the switch:** 2,000 free a month. Measured 2026-12-25 → 12-31 (269 browser-test runs): WebKit 7,285 minutes, Chromium 4,053, small checks about 1,100 (partly estimated). WebKit moves to the Mac mini, which is free. Chromium stays on GitHub at about 40 minutes per tested push, so a month covers roughly 45 tested pushes, fewer if private runners are slower. Close to the limit → trial Chromium on the laptop (it failed on the mini).
  - **Timed 2027-01-01** (`eb794d63`, Node 24, 2 workers): 26 minutes, 3,005 passed, 3 failed. All three are how Safari on a Mac moves focus: two tests pressed Tab where a Mac needs Option+Tab, one small app gap (Filters, opened with a mouse, lost its place on closing). Fixed in PIN's PR, 30 of 30 on the mini. Other `jcKeySheet` windows may share the gap (not checked).
  - **Before switch day:** run the full WebKit suite on the mini once more (2 workers; the December trials used a smaller suite) and time it: it takes one job at a time.
  - **Switch day, one sitting, in this order:** (1) a separate non-admin user on the mini, logged in; (2) make the repo private; (3) register the mini as a runner, **never while the repo is public**; (4) set `E2E_WEBKIT_RUNNER`, `E2E_WEBKIT_SHARDS=[1]`, `E2E_WEBKIT_WORKERS=2` (top of `.github/workflows/commons-e2e.yml`); leave the Chromium parts at 4, because merge-check asks for `e2e shard 1` to `4`; (5) give the mini's test copies a GitHub login, they use the public address; (6) run `/gate-probe`, one PR that should pass and one that should fail; (7) confirm Cloudflare still deploys `main`. Measure the first real week.
  - **Two GitHub safety nets go away on a private Free repo. What covers them:**

    | Net lost | Covered by | Done when |
    |---|---|---|
    | Merge lock: GitHub requires the 5 small checks before a merge to `main` | Merge only through Claude on the Mac: `merge-guard` refuses without Zeeshan's "merge" or a fresh ELIGIBLE, and merge-check reads the required checks from `.claude/auto-merge.json`. **Never merge on github.com or in the phone app**: nothing stops a red PR there, and `main` is live on commons.ae | On switch day, merge-check refuses the should-fail probe PR by the name of its failed check |
    | Push protection: GitHub refuses a push that holds a key it recognises | Push only through Claude on the Mac: `git-guard` scans for keys before they leave. The `secret-scan` check still runs on every PR, after the push. A key that gets through is replaced at once, not just deleted | On switch day, the local scan refuses a made-up key, and `secret-scan` is green on the should-pass probe PR |

    On switch day, add both rules ("merge and push only through Claude on the Mac") to `CLAUDE.md`.
  - **What private doesn't hide:** the app's own JavaScript, HTML and CSS, which every visitor's browser downloads from commons.ae, and anything copied while the repo was public. It does hide the database code, tests, plans and history.
- **Privacy Policy page** (MET 2026-12-17: add the three MET paragraphs (activity record, visit counts, how you found
  Commons) from `docs/plans/MET-contract.md`; they must be in force before or with MET-b, which starts recording) (INB 2026-12-17: For You "seen" marks: person, item, time; deleted when the item ends or the account goes.) (Zeeshan 2026-12-16: the app makes no privacy promises; the policy says what is kept and who
  processes it). The promise was removed from the join screen and join help on 2026-12-16 (`copy/privacy-no-promise`);
  once the page exists, the join screen gets one line "By joining, you agree to the Privacy Policy" linking to it.
  **Built in #115 (2026-12-18):** `/legal/privacy/` and `/legal/terms/` (EN + AR), the join-screen line "By joining, you agree to the Privacy Policy and the Terms of Use", and footer links on every page. The required tick box + its log: built in #121.
  Zeeshan is researching what UAE law requires (PDPL, cross-border transfer to Supabase in India and Resend in the US,
  Terms of Use). Processors to name: Supabase, Cloudflare, Resend, OpenStreetMap, Esri, Apple / Google / Mozilla /
  Microsoft (push).
- **Legal pack (Zeeshan 2026-12-16)**, before launch, from UAE legal research kept in Zeeshan's **private** Claude
  project docs (never in this repo: it discusses commercialization). Decided: **operator = Zeeshan personally** for now;
  **no lawyer now** (the research's open questions stay open as accepted risks: whether the "personal purposes"
  exclusion covers a volunteer, contract necessity for hosting in India / US, household data as "family", Child
  Digital Safety and the under-15 social-media resolution, Arabic + consumer-law duties, licensing, use of the "Jubail
  Island" name, user-photo liability, the PDPL Executive Regulations still not issued). Items:
  - ✓ **Privacy Policy page** (built: #115, 2026-12-18; version 1.1 in B5, #185) (item above) following the research's outline; EN + AR; names every processor and country;
    "no promises" wording that keeps ads / partners / a later company open (notice + consent where the law requires).
  - ✓ **Terms of Use page** (built: #115, 2026-12-18) (EN + AR): operator, **18+ only**, one account per person, content rules (no photos of
    people without consent, **no children's names or faces**, no house numbers or plates in reports), licence to posted
    content, moderation and removal, marketplace "not a party", cat reports not an emergency service, change of operator
    told in advance, UAE law.
  - **Built in #121 (2026-12-19):** required tick box on the create-account and signed-in join-code steps; required acknowledgement on the claim and invite-accept steps; each logged in `jc_consents` (account, kind, version `2026-12-18`, time) via `jc_consent_record`; Terms intro + Privacy §7 back to tick-box wording; the Privacy Policy names the record. **Join screen:** one required tick box "I have read the Privacy Policy (what we keep, who processes it, including
    outside the UAE) and agree to the Terms of Use" (Zeeshan 2026-12-16: refer to the policy, don't name providers on
    the screen). Logged per account with time + policy/terms version (new columns or table, `/db-rehearse`).
  - **Built in #121 (2026-12-19).** **Home pin stays required** (Zeeshan 2026-12-16) + a required acknowledgement on the home-claim step: "I understand
    neighbours see my home's location on the community map", logged the same way. Basis = needed to run the service
    (Terms), not consent (consent must be refusable).
  - **CNS follow-ups, decided (Zeeshan 2026-12-19: "skip the catch-up screen, add the server-side consent gate"):**
    - ✓ **Server-side consent gate: done** (CGT, zgauba/commons#129, merged 2026-12-19, live; `docs/plans/CGT-contract.md`): `20261219200000_cgt_a_gated_rpcs` + `20261219210000_cgt_b_old_rpcs_refuse`; the app calls `jc_join_v2`, `jc_home_claim_v2` and `jc_invite_accept_v2`. Original entry: pre-launch, approved. Follow-up join / claim / invite-accept RPCs that refuse without a current `jc_consents` row (never change the live signatures; new RPCs, the client switches to them). Needs `/plan-change` + `/db-rehearse`.
    - ~~One-time catch-up screen for members with no record~~: **not built** (pre-launch, testers only).
  - **Photo screens** (pets, cats, marketplace) say: no children's names or faces, no people without their consent.
    EXIF / GPS already stripped on upload (`commons/assets/pet-photo.js`).
    ✓ **Done (LGL):** one shared sentence (`leg_photo_rule`) on every photo picker: Pets, the cat editor, the cat report, Marketplace, Borrow.
  - **Operator documents** (private, not in the repo): record of processing (PDPL Art. 7(4)), retention periods per
    data kind, breach-response plan; accept Supabase's and Resend's data processing agreements.
  - **Rights:** account deletion exists; data export by email request at launch (self-service later).
  - Re-check uaelegislation.gov.ae for the PDPL Executive Regulations and the Child Digital Safety resolutions before
    launch. **Age (Zeeshan 2027-01-02):** with no official platform classification yet, the join tick box is the age check for now: "I am 18 or over" (#312).
  - **Re-check the Privacy Policy and Terms before launch; if the text changes, update Last updated** (the pages carry "Last updated: 18 December 2026" and apply from publication; no fixed in-force date, Zeeshan 2026-12-18). Since B5 (#185): Privacy Policy **1.1**, "Last updated: 23 December 2026" (25 December since TAP's wording correction, no new consent version); Terms 1.0 (18 December).
  - ✓ **Re-consent prompt for existing members + an in-app notice when the policy changes: done 2026-12-24** (B5 option A, Zeeshan 2026-12-23). Before it, members were asked only at join / home claim / invite accept, so existing testers holding 2026-12-18 were not prompted for 1.1. Planned 2026-12-23 (`docs/plans/RCN-plan.md`): RCN-a DB ✓ applied live 2026-12-23 (zgauba/commons#195, `20261224100000`) → RCN-b app ✓ merged 2026-12-24 (#200; follow-up #201).
- Native Arabic review (strings; **Haq al Laila wording + design by an Emirati speaker**).
- **Launch messages link to `commons.ae/?s=wa`** (MET: counts members who arrived from WhatsApp; a plain link counts as "direct").
- Fresh Jubail codes (join, community admin) — never the Halloween code; rotate at invite time. The join code must be long and random (JWC 2026-12-15: a wrong-community message confirms a code is valid somewhere).
- ✓ Password-reset email tested end to end (Zeeshan 2026-12-23, sender `Commons <account@commons.ae>`).
- ✓ **Password reset email gets the new email design**: live 2026-12-25 (PRE, above).
- **Email (decision 2026-11-17, see "Email" above):**
  - ✓ Verify **commons.ae in Resend** (done 2026-12-23). ✓ Feedback email moved off the test sender (FBM, 2026-12-25). ✓ Backup failure email from
    Commons <backup@commons.ae> (LGL).
  - ✓ **Supabase Auth → custom SMTP pointed at Resend** (done 2026-12-23: `account@commons.ae`, `smtp.resend.com:465`, sender name "Commons"). **Replaced 2026-12-29: Mailtrap** (`live.smtp.mailtrap.io:587`, same sender), so a spam report against the digest at Resend can't stop a reset; `DIG-plan.md` section 14.
  - **Raise Supabase Auth's email rate limit** above the invite-burst peak (custom SMTP defaults to roughly
    30 / hour — confirm in the dashboard and write the chosen number here).
  - **Reconcile with "email confirmation OFF"** (below): if it stays off, joining sends no email and launch-day
    volume is mostly password resets. State which.
  - **Privacy policy:** residents' email addresses are processed by Resend (and Supabase), so the "first-party only,
    no third parties" wording is amended per the PII-only-when-necessary rule: per purpose, minimal, never silent.
    Account email only; every other email kind is opt-in (address confirmed at opt-in). Name each processor and where
    it is (cross-border: check the UAE data protection law). No "last seen" (rule 4 dropped for v1).
- ~~Free-tier auto-pause resolved.~~ Covered by the BKP keep-alive on the Mac mini (Zeeshan 2026-12-19: staying on Free).
- ~~**"No third parties" vs map tiles**~~ ✓ 2026-12-16: the "no third parties" promise is gone from the app copy;
  the Privacy Policy names OpenStreetMap and Esri.
- ✓ **Map tile provider: keep today's setup** (Zeeshan 2026-12-16: "we have to be able to use this map as that is the
  best option"): Esri keyless satellite + OpenStreetMap street, no key (research `docs/plans/MT-map-tiles-research.md`).
  ✓ Done in R8F (#96, 2026-12-17): the `tileerror` swap to the other layer so the map is never blank, and the "Maxar" credit (Esri now
  says Vantor). Revisit an Esri key only if the keyless endpoint is ever blocked.
- ~~**Upgrade JubailCommons to Supabase Pro** (backups; KG 8) before any resident data, spend cap on.~~ **Superseded 2026-12-18:** launch on
  Supabase **Free** with our own nightly backups (BKP, see "Decisions (2026-12-18)"). Revisit Pro only if the Free limits bite.
- Supabase dashboard: ~~email confirmation OFF~~ ✓ off (public Auth settings, re-read 2026-12-10), **leaked-password protection ON** (Pro-only —
  not available on Free: risk accepted 2026-12-18, see BKP decisions),
  Auth rate limits raised for the invite burst, Site URL + redirect allowlist for commons.ae.
- **Manual verification run** (synthesis S6, KG 11 + KG 15) — two-tab concurrency (~~rate-limit lock, event-admin
  link cap + accept vs close~~ not needed, Zeeshan 2027-01-02; ~~capacity at the last place~~ ✓ 2027-01-02, with the same court slot: `tests/sql/probes/last_place_two_sessions.sh`, 20 homes at the same instant, 10 rounds each, always exactly one got it),
  Storage smoke test with a real sign-in, real-iPhone pass (editor dates, Save as an app), `curl -sI` framing
  headers on commons.ae, every Arabic string still marked DRAFT reviewed. Each line ticked with date + who.
- **HDR: header lockup + module tiles** (Zeeshan 2026-12-21; mockup https://claude.ai/artifact/QNVkqMPc9vvV291tbgs3Mu)  ·  ✓ done 2026-12-22 (HDR-c #161, HDR-a #163 applied live, HDR-b #164, clean-up #166)  ·  data (per-community place-name setting) + app  ·  pre-launch  ·  planned 2026-12-21: `docs/plans/HDR-plan.md`, contract `docs/plans/HDR-contract.md`. Split: **HDR-a** place-name setting per community (migration via `/db-rehearse`), **HDR-b** header lockup, headings and icons, **HDR-c** hub tiles and bottom bar. Decided:
  - Top bar and Commons home: "Commons" in green on top, the place ("Jubail Island", AR كومنز over جزيرة الجبيل) in ink below; dot ring **36px**, the mark's SVG cropped to its dots (viewBox `8.5 8.5 79 79`); the name block never taller than the ring (Commons 21px / place 13px; the place shrinks to a floor, then "…"). Fixes today's "Jubail Commo…" cut.
  - Commons home only: the home line ("Villa 12 · Ain Al Maha") under the bell · ? · language icons, end-aligned, free to stretch for long village names.
  - Module page headings carry the module icon (20px, green) before the title.
  - Icons: The Community → new **"Neighbours"** (three people, middle one in front; today's is almost the Commons mark); Borrow → **pointed heads tightened** (tip + two dots close behind it like the cat's ears, shafts in smaller even dots; an exception to the equal-dot rule, as the paw is); Organizer sliders icon kept.
  - Hub tile order: Events · Bookings / Marketplace · Borrow / Pets · Community Cats / The Community · **Organizer** (new tile, admins only). Odd count → the last tile keeps its size and is centred.
  - Bottom bar: only My Home always shows; Organizer is no longer forced in, it becomes a choosable destination, in an organizer's default bar until they customise it, so nobody loses it on the day (Claude's recommendation, **confirmed by Zeeshan 2026-12-21**: "2. yes").
- ✓ **HDS: stacked logo on the signed-out home: done 2026-12-22** (#167; flash fix HDS2 #169) (Zeeshan 2026-12-22: "Can we go with the large stacked logo with the sub-line underneath it all center justified below the help and language ? I want the first impression to be better.")  ·  app only (CSS)  ·  pre-launch  ·  contract `docs/plans/HDS-contract.md`. Decided: the picker page (signed out, "Finish joining", network fallback) keeps ? · language on top on the end edge, then the shared ring at **88 px** over "Commons" **44 px**, then the tagline 17 px (max 300 px; sizes from the mockup Zeeshan approved: "yes mockup is great"); the signed-out tiles take the hub's order (Events, Bookings, Marketplace, Borrow, Pets, Cats, The Community), all centred; Sign Up stays on the first screen at 375 × 667. Signed-in hub and every other page keep the HDR-b lockup.
- ✓ done 2026-12-22 (#179) **NTB3: short notifications card on the Commons home** (Zeeshan 2026-12-21: "too long on the homepage… brief to just… the info icon copy and then when they click it, it opens to the appropriate help screen")  ·  app only  ·  after NTB2 (#159). The For You card keeps kicker + title + info line + Dismiss; the steps leave the card (the bell's window keeps them). Tap goes: iPhone Safari (both wordings) and unsupported browser → Help › Add Commons to your Home Screen; blocked → Help › Notifications › Unblock; off → My Home › Account › Notifications. Claude recommended this over a "See more" accordion (a toggle inside a link is two taps on one card); **confirmed by Zeeshan 2026-12-21** ("1. yes").
- **First-run screen messages** (Zeeshan 2026-12-21: "I think we should do both -- first run screen messages and tips")  ·  app only  ·  pre-launch  ·  ✓ done 2026-12-24 (`docs/plans/FRM-plan.md`): FRM-a ✓ 2026-12-23 (zgauba/commons#187, 13 resident empty screens) → FRM-b organizer empty states ✓ (#194) → FRM-c one-time intro (option B) ✓ (#196) → FRM-d "Start here" For You cards ✓ (#199).
  What a person sees the first time they reach a part of the app, before using it: (1) **empty states** say what the
  screen is for and offer the first step (e.g. Pets with no pets: why add one + **Add a Pet**), (2) a **one-time intro**
  line on a module's first visit, (3) the **sign-up hand-off** points to 2–3 first things (pin your home, this week's
  events) after "Stay in the loop". No targeting needed (an empty screen already says the feature is unused); "seen"
  for the intro is stored on the phone only. EN + AR, bullets rule, Help pages checked. Inventory every module's
  empty state first (cross-module consistency: one shared empty-state piece).
- **Help: the breadcrumb stays pinned under the top bar** ✓ done 2026-12-21 (#158) (Zeeshan 2026-12-21: "When the help opens to the anchored
  part of the page... we should make the breadcrumb be a floating element"; confirmed: pinned on every Help page)  ·
  app only  ·  pre-launch  ·  small PR after NTB. "Help › Pets › Report seeing a pet" stays visible while scrolling, so
  Help opened at a section still shows where you are and lets you go up a level. EN + AR (RTL), 320–393 px.
- **Lane batch follow-ups (lane integration, 2026-12-15):**
  - ✓ **Shared text toolbar a11y** (done in R8F, #96, 2026-12-17: named "1. Numbered list", exemption dropped): `commons/assets/rich.js` failed axe `label-content-name-mismatch` (the "1." button was
    named "Numbered list"); the R6c a11y test disabled that one rule.
  - ✓ `rich.js` strips U+061C and the other characters the server refuses, in Info text only (R8F, #96, 2026-12-17; event descriptions allow it).
  - Verify the emergency numbers 999 / 998 / 997 on the `e2e` Info page before any community gets that page.
  - ✓ Pets list: the "Please don't feed me" chip wrapped to two lines inside its pill. Done in R8F (#96, 2026-12-17): it still wraps on a phone, in a tidy rounded box with every word shown.
  - **Remove the `e2e` sample data and the fake "Sample Neighbour" auth user** (`docs/architecture.md`, "e2e sample
    data"): "(sample)" listings, loans, Info pages, the sample event and booking, the stray report, PV2 pet fields.
- **Every module** switched on for Jubail (Zeeshan 2026-12-26; was Events only); invites go out.

### PIN — Back and the tabs stay at the top  ·  app only  ·  Zeeshan 2027-01-01 ("Let's build it")
`docs/plans/PIN-contract.md`. One slim row stays on a scrolled page: the tabs (with Back on inner pages), or Back and the title. The small logo bar he first
asked about wasn't built: same room, less use. Jubail's Info pages were loaded the same day (5 of the brief's 7; text kept outside this repo).

## After launch

**Tagged "after launch" on 2026-12-09** (described where they sit above): News on the Commons home · Events
village-only events + sign-up limits (unless Haq al Laila needs it) · Events organizers draft / admin publishes ·
"See it as a resident" · ~~Daily digest email~~ (before launch since 2026-12-26) · Add to calendar (.ics) · Bookings rooms / BBQ / halls.
(Web push notifications moved to pre-launch, build order step 7, Zeeshan 2026-12-15.)
**Added 2026-12-31 (Zeeshan):** View as this person, only for the person who runs Commons · Problem reports carry phone details.

- **"Did you know…" tips** (Zeeshan 2026-12-21, idea; "do both" with first-run messages)  ·  app (+ reads existing
  data)  ·  **after launch** (Claude's recommendation, not contradicted: pick tips from MET's discovery gaps)  ·  needs
  `/plan-change`. A dismissable tip on module pages about a feature this person hasn't used. Decided by Zeeshan:
  every tip can be dismissed **and** there is a **"Turn off tips"** switch (fatigue is the risk; natural home: My Home →
  App tab); **"not used" comes only from data the app already holds** (no booking yet, no pet, notifications off), never
  new tracking and never MET's activity record (collected for metrics). "Seen / dismissed" stored on the phone only.
  At most one tip per screen, using the For You card look; hidden when its module is off; each links to its Help
  section; 10–15 tips EN + AR, kept true on every change (like Help pages). If a tip ever uses server data, the
  Privacy Policy says data is used for in-app suggestions.
- **"Home quick fixes" Info page** (2027-01-01, from Zeeshan's weekly scan)  ·  content only, in the Info tab  ·  **after launch** (Claude's recommendation): a first,
  small step towards Resolved issues. No gas-reset steps: a page must send people with a gas smell to the gas company.
- **Resolved issues: "I had this problem, here's how it was fixed"** (Zeeshan 2026-12-22, idea)  ·  new module  ·  DB + app  ·
  **after launch**  ·  needs `/plan-change`. A resident posts an issue they had at home or in the community and how it
  was resolved, with pictures, so neighbours with the same problem find the fix. Open for its `/plan-change`:
  - **Posts:** categories, search, and whether others can add "this worked for me too".
  - **Moderation:** who approves posts, and how a post gets reported and removed.
  - **What a post may name:** contractors, staff and Jubail management appear in many fixes. Naming one in a complaint
    is a legal and relationship risk, so decide the rule (e.g. name a company only for a fix that worked).
  - **Photos:** they can show a neighbour's home, faces or a house number. Reuse the shared photo pipeline (shrink,
    viewer) and say what a poster must not show.
  - **Who sees it:** members only, or one community only.
  - **Overlap with The Neighbourhood Edit:** check it stays separate (that directory is the curator's, not Commons').

- **Marketplace "Wanted" posts** (Zeeshan asked 2026-12-14; not in v1): residents post what they want to buy or borrow.
  Same listings table, a new type, no photo; 30-day expiry. Add if residents ask (the community WhatsApp group covers it today).
- **The Community: estimate an unjoined villa's place from its neighbours** (Zeeshan 2026-12-14: "derive villa numbers based on what the numbers are next it"): 12 and 16 joined and pinned on the same street → show 14 as an approximate area labelled as an estimate, never a confident pin, only between two joined neighbours on one street. Risks: odd / even sides, cul-de-sacs, corner plots, plot vs villa numbers. Needs a street column + its data source (none today). Plan: `docs/plans/R6-plan.md` §11. Needs `/plan-change`.
- **Parcel notice** (resident suggestion, 2026-11-16; moved here from R6 2026-12-15): a resident tells a household a
  parcel is at Villa X — one-way, in-app, no contact details shared; joins the digest only if that household opted in.
  Needs its own `/plan-change` (abuse limits, who can send to whom). Blocked on a notification channel.
  **Mis-delivered parcels (Zeeshan's problem brief, 2026-12-15; WhatsApp evidence 7 Nov – 14 Dec: ~20 parcel posts in
  5 weeks from two keyword searches).** Done: CM-PARCEL copy on The Community (Map note, Homes foot, help) tells a
  resident holding another home's parcel to find it there (CM-PARCEL, 2026-12-16). **Decided (Zeeshan 2026-12-16): the only
  parcel feature is the alert** — from The Community, a resident tells a home its parcel was delivered to them, sent as
  a web push notification ("…that would be the extent of it... no need for posting about packages or anything like
  that"). **Where the alert shows (Zeeshan 2026-12-16):** as a web push notification, as a card on the Commons home
  (home v2, built), and in the daily digest email (the digest is on this "After launch" list and not built yet: PN's digest
  part ships when the digest does; push and home card don't wait for it). No "My parcel is missing" ask, no "share my home's location", no found-parcels board. Its own change, **PN**, built after WP-c (the
  sender) as a new notification kind; **before launch since 2026-12-26**; was: ships after the Events launch, when The Community switches on for Jubail (its slot:
  the build order's "After the Events launch" list, before "switch on The Community", not this open-ended list). Needs its own `/plan-change`
  (who can alert whom, rate limit, what the alert says, a home that hasn't turned on notifications).

- **Two game ideas: stamp hunt and Island Explorer** (Zeeshan 2026-12-30: "add both of these to the roadmap, but after launch.
  This should not be worked on anytime soon")  ·  DB + app  ·  **after launch, nothing scheduled**  ·  each needs its own
  `/plan-change` and Zeeshan's go.
  - **Agreed for both (Zeeshan 2026-12-30):** prizes and stamps are **virtual only** (a stamped card on screen); one shared
    **location check** confirms the person is near. Artwork: Zeeshan makes it in ChatGPT; the app adds all words, numbers and Arabic.
    Dropped: a shared "X of Y homes" goal.
  - **Stamp hunt (event nights, Events).** Zeeshan: count the homes a family visits, and place stamps at random participating
    homes that move to other homes on a timer. Proposed (Claude), to confirm:
    - About 1 home in 8 has a stamp, moving about every 20 minutes; every family that reaches it can collect it.
    - No visible countdown and a 10-minute grace period: a countdown makes children run near roads in the dark.
    - Every home gets a turn before any gets a second; homes that have run out are skipped; quieter homes go first, using
      the crowd reports, to spread the crowd.
    - Phone location shows "near a villa", not which one: test the distance (30–40 m proposed) on the island.
    - Try it first without code: real lanterns outside 5 homes, moved by organizers.
  - **Island Explorer (The Community).** Zeeshan: residents visit places and help confirm them; it can **eventually become a
    hunt** where each household gets a set number of "eggs" to leave along the walking pathways, and the map shows roughly
    where there are some to collect. Proposed (Claude), to confirm:
    - **Confirming places:** at the place, one question that goes in as a normal Report Status answer. Every answer earns the
      same stamp, so nobody is nudged towards "Open"; the two-home rule still decides. Depends on CMP-b and CMP-c.
    - **The hunt:** 5 per household; approved paths only, never water, mangroves, roads or near homes; the map shows a wide
      circle, not the spot; several families can collect the same one; the hider sees how many found it, never who.
    - No free-text messages and no names. A hidden item's location is saved, so it is deleted when the hunt ends, and the
      Privacy Policy must say so.
    - Name: "pearls" instead of "eggs" (UAE pearl diving; not tied to one holiday).
    - Open: is there a reliable map of the paths, and are enough households active for it to feel alive?

**Moved from `backlog.md` 2026-12-09 (after launch):**
- **Buttons follow a renamed section** (Zee 2026-11-10): hub-card buttons ("See Events", "Book a Court or Pitch",
  "Add a Pet") and the Events back label keep the built-in words after a rename (still open: `landing.js` uses
  `cta_<key>`). Per-module button text in `module_labels`, or name-free verbs ("Open", "Book Now"). Move before launch
  only if Jubail renames a module.
- **"What's On in Abu Dhabi"** off-island events calendar (2026-11-10): blocked on who keeps it updated.
- **Resident submissions for events** (2026-11-10), separate from Neighbourhood Edit recommendations.

- ~~**The Neighbourhood Edit — FAST FOLLOWER, first after launch**~~ **Dropped (Zeeshan 2026-12-14):** the curator is building it on her own, so Commons won't. Kept below for the record. (Zee 2026-11-10: "launch without it, fast
  follower"). Module key `directory`, tab "Services" / «الخدمات», brand "The Neighbourhood Edit". Curated local
  vendors: categories + subcategories, Call / WhatsApp / Website / Instagram / Flyer buttons, the curator's
  phone editor (scoped `directory` admin), resident submissions → moderation queue, household "used by N ≥ 3"
  signal, no negative path, one-tap hide. Brief: `docs/plans/neighbourhood-edit-brief.md`.
  - **Vendor consent to be listed** (many vendors are individuals with personal numbers) — required before any
    listing goes live; **how** is designed at its `/plan-change` (Zee: details later).
  - **Start now, in parallel:** ask the curator whether her Wix content is a CMS collection (CSV export → import)
    or hand-built pages (manual transcription) — that sets the size of the import.
  - Depends on RM (renamable modules).
- **Find a Game — "looking for players" (Bookings)** (Zee 2026-11-04, feedback item 9; re-raised 2026-11-16 — it had
  dropped out of the plan). A resident posts "Tennis, Thu evenings, need 1, intermediate"; others tap "I'm in". Lives
  **inside Bookings** as a "Find a game" tab (sport = the court `kind`; a match ends in a booking; reuses the Bookings flag
  and admins), not in Events (organizer-run, community-wide) and not a new bar module. Zee's 2026-11-04 shape: sport,
  usual availability, contact — **PII opt-in, posts auto-expire, number tap-to-reveal**. Contact model decided at its
  `/plan-change`: home label only → opt-in WhatsApp number (stray-report pattern); **no in-app chat** (moderation +
  data). Needs real court traffic first, so after launch; depends on B-1.
- **Suggested walking route** (nearest-neighbor + 2-opt loop over stocked homes; `route` flag off) and
  **kilometers walked** (on-device only, "at least X km", nothing sent).
- **Second community / B2B** — trigger: a second community asks. Needs the platform console + per-community
  numbers (R7), and the sign-up community picker as a dropdown / search instead of a long list (Zee 2026-11-04, item 1).
- **Print maps** — parked on community privacy consensus; never re-enable without Zee.
- **Community Cats after launch — proposed order (2026-12-09, not yet confirmed by Zee).** Phase 2/3 content is in
  "Community Cats" above; this is the order, by value to the programme vs cost:
  1. **Vet follow-ups + next-dose due list** — an in-app "due this week" list for coordinators from the vet log's
     next-dose dates. No reminders yet: there is no notification channel (email digest not built).
  2. **Welfare cases** (urgency, owner, due date), with the **incident ↔ vet link** (deferred from IM) folded in.
  3. **Area figures + CSV export** (counting rules from her doc) — the first step of Phase 3's management report.
  4. **Incidents from anywhere** (near misses, complaints, feeding outside stations) — road incidents already ship.
  5. **Mother / kitten links.**
  6. **Volunteer shifts** last: the WhatsApp group already does this job; build only if coordinators ask.
  Revisit the shared red (incident pins vs missing-cat station dots) only if testers mix them up.
- **AI photo matching for cats** (is this the cat we already have?): after launch (Zeeshan 2027-01-01). Needs `/plan-change`: which service sees the photos, its cost and the Privacy Policy line.
- **Cats: gaps against the team's list** (checked 2027-01-01, 96 points: 36 covered, 15 partly, 16 not, 2 in CVP, 22 already listed here for after launch, 5 decided against). Four small ones, **before** launch (Zeeshan 2027-01-01: "build all 4."): ✓ **CTG, 2027-01-01** (`CTG-contract.md`):
  1. A coordinator marks a flagged problem as solved; Problems shows what is still open.
  2. Every change of a cat's TNVR stage is kept, with its day. Only `jc_cat_save` writes these lines: an import by direct SQL must add its own.
  3. A team note on a cat, never shown to residents. On a merged record it can only be changed after Undo Merge.
  4. The vet form's date is "Next dose due" only after a vaccine.

## Event calendar

**Haq al Laila ≈ Sat 23 Jan 2027** (15 Sha'ban 1448, ±1 day on moon sighting) — **Zee 2026-11-06: dev work
will be done well before then**, so it runs on the launched Commons. Working back: the Emirati native review
of its wording + design (R8) and the event itself need to be ready by early January.

## Decisions (2026-11-06)

- Launch only when the full app is built; launch gate last.
- Recovery PIN: **dropped** (accounts use email + password + reset email).
- Organizers / event admins **can mark a home out** on event night (R2).
- Recommendations directory: **not before launch**.
- Walking route + km walked: **after launch**.
- Courts: tennis + basketball, no padel; households book; no outside coaches; community admins add courts
  + locations.
- Navigation: users choose bottom-bar buttons + start page (R3).
- Holiday lights = an event template (R2), not a separate feature.
- Recommendations directory (after launch): Google Sheet + an "Update Commons" Apps Script menu that pushes
  to Commons.
- Haq al Laila runs on the launched Commons — dev done well before 23 Jan 2027.
- Pet sightings (stored vs WhatsApp-only): discuss at the start of R5.
- Events audit (all four answered yes): treat-night templates turn on supply + crowd reports; events stop
  sign-ups at their end time and auto-close 24 h later; hidden households are told; the hidden flag resets
  when a new family moves in. Every audit finding is fixed in R2a.
- Order: R0 → R1 → R2 as listed; R2 is planned (`/plan-change`) while R1 is built, and built after R1 merges.
- **Verification is tiered** (2026-11-06): cosmetic → suite once + CI + screenshots, a short review note, no
  reviewer agent; screen logic → + `code-reviewer`; data / auth / PII → rehearse, suite twice, database +
  security + code review (`/ship-pr` step 1b).
- **No two build agents on overlapping files** (2026-11-06) — `admin.js`, `strings.js`, `events.js` are shared
  by almost every phase, so builds run one at a time; planning, reviews and audits may run alongside.

## Decisions (2026-11-10)

- **Renamable modules (RM) next, then R5b** — fixed keys, per-community display names (EN + AR), optional brand.
- **The Neighbourhood Edit: launch without it, fast follower** (first after launch); in-app phone editor +
  moderation queue (supersedes the 2026-11-06 Google Sheet sync decision).
- **Vendor consent** to be listed is a requirement of the Edit; its mechanics are planned later.
- Pets: sightings stored only for missing pets / strays (reporter erased within 48 h, rows gone after 30 days);
  map secondary; My Pets inside Pets **and** in My Home; WhatsApp button = copy message + open the group.

## Decisions (2026-11-17)

- **Split Pets:** residents' Pets stays; strays and volunteer feeding / TNVR work move to a new module named
  **Community Cats** (key `cats`). Supersedes the 2026-11-10 30-day sighting purge **for programme cats**.
- **Areas are coordinator-created** in the programme, not fixed config.
- **PII is allowed in the programme where it needs it** (volunteer contacts, chip numbers, clinic IDs and documents,
  private locations), restricted to coordinators and disclosed where collected.
- **Desktop layout** is a shared change for every module; **photo viewer** is one shared component.
- **Community Cats: no money in the app** (appeals and contributions stay in WhatsApp; people pay the vet directly).
  Invoices live in the programme's Google Drive; Commons links to them from the vet log, which moves into Phase 1.
  Purpose: visibility for residents, working records for volunteers. ~~Jubail management to see it before it's on.~~
  (Superseded 2026-12-09: no management preview.)
- **Organizer guide** (what organizers can do, what to do in specific scenarios): written once development is
  finished, before launch (R7).
- **Email:** stay on Resend Free; email is the last resort (in-app first, one digest per person per day at most,
  opt-in per kind, community-wide never by email, under 80 / day). Brevo, Resend Pro / SES and the WhatsApp Business
  API rejected for now. Invites stay links; addresses confirmed at digest opt-in; no "last seen"; daily only at
  first. Full rules: "Email" above; launch setup in R8.
- **Display names:** clean + reserved-name block + admin "clear name" before any real resident joins (R7), not during
  testing.

## Decisions (2026-12-18)  ·  BKP: nightly backup (Zeeshan)

Supabase Free keeps no backups, so BKP builds our own. Contracts: `docs/plans/BKP-contract.md` (a), `docs/plans/BKP-b-contract.md` (b).

- **Launch on Supabase Free** (not Pro). **Leaked-password protection (Pro-only) is off: risk accepted.**
- **Backups run on the operator's Mac mini**, nightly 08:00 Dubai, in their own standard account, separate from any future CI runner account. The 14 newest are kept.
- **Photos are not backed up in phase 1** (the database dump holds only the `storage.objects` index).
- **Failure email** (Resend, send-only key) plus **healthchecks.io** for "no backup in 2 days".
- Sign-in accounts come through an export function (`jc_private.backup_auth_export()`), because `postgres` cannot share the `auth` tables. Supabase's PUBLIC grants on schema `net` (outbound HTTP reach for the backup login) are accepted (`docs/qa/bkp-a-db-security-review-2026-12-18.md`, R1).
- The push (VAPID) key pair, the one secret the backup cannot recover, is stored in the operator's password manager.
- Status: ✅ **BKP-a DONE 2026-12-18** (#111: read-only role `jc_backup_reader`, migration `20261218100000`). ✅ **BKP-b DONE 2026-12-18** (#112: nightly job, failure email, keep-alive, restore rehearsal `docs/qa/bkp-b-restore-rehearsal-2026-12-18.md`). ✅ **BKP-c** (this closeout): Privacy Policy draft, MET wording, manifest.
- ✅ **R1–R4 merged 2026-12-18** (zgauba/commons#114): the BKP-b review's fixes (lock race, `/usr/local` umask, silent missing certificate, Resend error body in the status log). Installed on the Mac mini the same day (#119: installed script matches the repo's, next backup OK).

## Decisions (2026-12-09)

- **Replaced 2026-12-26 by "every module at launch" (launch rule, top).** Was: Haq al Laila (≈ 23 Jan 2027): launch Commons with Events alone (Zee 2026-12-09, option a). The other modules
  stay off and are switched on after launch by community admins (AM-1). Supersedes "launch only when the full app is
  built" (2026-11-06) for Events; the build order below is to be re-cut so the Events launch path (SN-2, AG-1, AM-1,
  popup-tap fix + `#eventadmin=`, Share to WhatsApp, R7, R8) comes first. **Re-cut 2026-12-10:** see "Build order" at the top.
- **Cats: no Jubail management preview** (no need). **CC-6 real data goes into `jubail`**; `e2e` is test-only.

- **One list:** every open `backlog.md` item moved here and tagged pre-launch / after launch (Zee 2026-12-09);
  `backlog.md` is superseded. Stale entries closed after a code check (listed in `backlog.md`'s banner).
- **Name required at sign-up** (SN-2), new sign-ups only; the signed-in join-code bypass is fixed with it. Supersedes
  "optional display name, never blocks joining" (2026-11-17).
- **Admin roles given by email** (AG-1): type the email, confirm name + village, pick one or more roles.
- **Community admins switch modules on / off** (AM-1); no extra gate on switching on, because Jubail has no admins yet.
- **Marketplace** (MK): one module for Buy & Sell, Give away and Borrow; optional phone number per listing → WhatsApp
  button; no payments; **for launch**.
- ~~**Proposed build order (not yet confirmed by Zee):**~~ superseded 2026-12-10 by "Build order" at the top: SN-2 → AG-1 → AM-1 → popup-tap fix + `#eventadmin=` link → Share to WhatsApp → MK → R6 → Pets profile v2 → Commons home v2
  (last; its tiles must include Marketplace) → R7 → R8. Cats pre-launch work (CC-6 import into `jubail`, the two account-deletion DB
  fixes) runs whenever Zee's CSVs are ready, between PRs.

## Superseded ideas (from the Oct–Nov planning conversations)

| Earlier idea | What we do instead |
|---|---|
| Serve Commons from Vercel | Cloudflare Pages serves commons.ae from `commons/` |
| Crowd reports auto-flip a home at 3 | Never auto-flip: 3+ → "?" on the map; the household confirms or clears (30-min lock) |
| One giant switch; pin fill drains with supply | Two-sided switch (all values visible) + four supply levels; supply is a 4-bar gauge in the popup / list, not on the pin |
| An "Organizer" tab inside the event | Event **Admin** button → Organizer Tools (Sign-ups tab) |
| Courts: padel first | Tennis + basketball only |
| Haq al Laila lantern / bag icon, teal bag | 🌙 mark; nut-free = 🧡 tinted teal |
| Per-cat vet bills + "I want to help!" + payment screenshots in Community Cats (volunteer, 2026-11-17) | No giving in the app at this stage; appeals stay in WhatsApp, people pay the vet directly; legal advice + management approval first if ever explored |
| Pets behind a viewing passcode | Members only (accounts) |
| Recovery PIN | Dropped |
| Organizer copies a home's control link | Obsolete — accounts replaced edit links |
| Halloween baseline "125 homes" | 124 (127 entries, 3 removed) — `docs/halloween-2026-final.md` |
| Recommendations via Google Sheet + "Update Commons" script (2026-11-06) | The Neighbourhood Edit: in-app phone editor + moderation queue (2026-11-10) |

## Recommendations: where the data lives (options for the post-launch directory)

> **Superseded 2026-11-10** by the in-app editor (option C) — see `docs/plans/neighbourhood-edit-brief.md`.
> Kept for the record.

Zee's question: could the database be a Google Sheet she edits?

| Option | For | Against |
|---|---|---|
| **A. Google Sheet → Commons sync** (she edits a Sheet; a scheduled job copies it, validated, into a `jc_` table; the app reads only Commons) | She already knows spreadsheets; Google's sharing + version history; the app stays members-only and escapes / validates everything | Needs a sync job (pg_cron + pg_net, like the feedback email) and a published-CSV or service-account read; a bad edit shows up after the next sync; "who can edit" lives in Google, outside Commons' admin log |
| B. App reads the Sheet directly (published to web) | Simplest | **The list becomes public to anyone with the link** (not members-only); no validation; Google outages / rate limits hit residents directly — not recommended |
| C. In-app editor + a "directory editor" grant (like per-event admins) | Members-only, validated, logged, one system | Most work; she learns a new tool |
| D. Wix stays the source, Commons mirrors it | No change for her | Needs her content in a Wix CMS collection + API access on her plan (unverified); the access problems residents have today stay |

**Recommendation:** start with **A** (her comfort, Commons controls what residents see), keep the table
shape compatible with **C** so it can become an in-app editor later.

**Zee 2026-11-06 — the trigger is hers:** a Google Apps Script on the Sheet adds an **"Update Commons"**
menu; choosing it sends the rows to Commons. Shape (to plan when this phase starts):
- A dedicated endpoint (an Edge Function or a narrow RPC) that does exactly one thing: **replace the
  directory's rows** in one transaction — validated (lengths, https-only links, no HTML), never touching
  anything else.
- Authenticated by a **scoped, rotatable token** kept in the script's Script Properties (not in a cell);
  rotating it is a Community-tab action. Rate-limited; every update logged (when, how many rows) and the
  previous version kept so a bad update can be undone.
- The menu shows the result ("Updated: 42 listings" / what was rejected and why), so she never wonders.
- Members-only on the Commons side; the Sheet's own sharing stays hers. Zero-PII: no "which resident
recommended this" column unless deliberately opted in; vendor business contacts are fine.
