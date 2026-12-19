# INB — For You as the notification inbox, with dismiss (contract)

Status: agreed 2026-12-17 (Claude; intent check)
Plan: /plan-change in session, 2026-12-17; ROADMAP R7 entry "For You as the notification inbox, with dismiss";
docs/plans/PARALLEL-lanes.md batch 3 (lane INB, branch `feat/inb-*`, migration version `20261218120000`).
Builds on FYM (#104: nothing dropped, Show N More), AHS (#98: the "Turn on notifications" to-do card), HV2a/c
(`jc_home_for_me`, H5 order), WP-c/WP-d (the push kinds), RET (#105: `jc_private.records_retention()`).

## Zeeshan's words
- 2026-12-17: "an area for Notifications so someone can see the notifications within the app and dismiss them … Like
  the Lost pet, I want to be able to dismiss it because I have seen it".
- ROADMAP entry as recorded (2026-12-17): one place, not a separate bell list. **To do** cards (claim your home,
  organizer to-dos, turn on notifications): no dismiss, they leave when done. **News** cards (lost pet, sign-ups open,
  event time changed): **Seen ✕** dismisses; they also leave when the thing ends (pet found, event over). Tapping a
  push opens the item, which stays in For You until dismissed, so For You is also the notification history. Something
  that changes after a dismiss (pet found, event moved again) comes back once with the update. Dismissals are stored
  on the server (person, item, time; deleted when the item ends), not on the phone. PII: needed by the feature,
  minimal, deleted with the item.
- FYM (2026-12-17): "we shouldnt be dropping anything... we should have a more button the shows the rest"; the To-do /
  News split and Seen ✕ "live on that full list".

## What changes (plain English)
For You stays the one list on the Commons home, in today's order (missing → to-do → deadline → booking), top 4 shown
and Show N More for the rest. Each card is either **To do** (no button; it leaves when the thing is done) or **News**
(a **Seen ✕** button). Seen ✕ is saved on the server for that person, so the card is gone on every phone and browser
they use. A News card also leaves when its thing ends. If the thing changes after Seen ✕ (the event is moved again,
the lost pet is found, the pet goes missing again) the card comes back once, marked "Updated", until Seen ✕ again.
Every push the app sends today has a card here, so a tapped push leaves a card behind until it is dismissed or ends.

## Split (two PRs, both on this lane, in order)
- **INB-a (DB):** migration `supabase/commons/migrations/20261218120000_inb_inbox.sql` (header comment names project
  ref `qrpxfssdeeuzmsmlbtbu`, never SignalPost) + SQL slice `tests/sql/s65_inb_inbox.test.sql`. Rehearsed with
  `/db-rehearse` as a dry run only in the lane (transaction that always rolls back, whole SQL suite); the live apply
  happens at integration, one lane at a time. Database + security reviews saved to `docs/qa/` before merge.
- **INB-b (app):** `commons/assets/landing.js` (INB block + the shared changes L1–L6), `commons/assets/home.css`,
  `commons/assets/strings/inb.js`, `tests/e2e/specs/inb.spec.js` (new), `stub.js` / `backends.js` (INB blocks only),
  `docs/design.md` For You entry. Merges after INB-a is live. Code review saved to `docs/qa/`.

## The migration (INB-a), in brief
1. **Table `jc_inbox_seen`** (one row per person per dismissed item): `user_id` (→ auth.users, on delete cascade),
   `community_id`, `kind` (check: `pet_missing`, `pet_found`, `pet_seen`, `event_open`, `event_changed`,
   `event_starting`), `pet_id` (→ jc_pets, on delete cascade) or `event_id` (→ jc_events, on delete cascade), exactly
   one set by kind, `stamp timestamptz not null` (the item's version the person saw), `seen_at timestamptz default
   now()`. Unique per (user, kind, item) via two partial unique indexes. RLS on, no grants to anon / authenticated
   (RPC-only, like `jc_push_queue`). Nothing else about the person is stored.
2. **Two item stamps** (the "what changed" signal, set by BEFORE UPDATE triggers so no live RPC body or signature
   changes): `jc_pets.found_at` (set when an active pet goes missing → not missing; cleared when it goes missing
   again) and `jc_events.time_changed_at` (set when `starts_at` / `ends_at` change on an event live before and after:
   the same rule as WP-d's `event_changed` push).
3. **`jc_home_for_me()` body replaced** (signature, STABLE, SECURITY DEFINER, grants unchanged; body from the live
   definition at rehearsal): `v` becomes 2; every v1 key keeps its shape and values for cached pages; two keys added:
   - `news`: `[{kind, ref, stamp, back, …display fields}]`, the caller's News items not dismissed at or after their
     current stamp; `back: true` when an older dismissal of the same item exists (it came back with an update).
     Per kind (each section in its own exception block, failures into `failed`, as today):
     | kind | Shown to | While | stamp |
     |---|---|---|---|
     | `pet_missing` | every member (Pets on) | the owned pet is active and missing | `missing_since` |
     | `pet_found` | only members who dismissed its `pet_missing` before it was found | 7 days after `found_at` | `found_at` |
     | `pet_seen` | the pet's home (as `seen_out` today) | 24 h after the latest sighting | latest sighting time |
     | `event_open` | the caller's home (as `event` today: live, sign-ups open, not coming soon, not ended, not full, no entry) | those conditions hold | `coalesce(time_changed_at, epoch)` |
     | `event_changed` | members of homes with an `in`, unarchived entry made before the change | until the event ends; not while `event_starting` shows for it | `time_changed_at` |
     | `event_starting` | members of homes with an `in`, unarchived entry | from start − 160 min (the push scan's window) until the event ends | `starts_at` |
   - `org_todo`: `{n}` unresolved Events notices (`over_cap`, `event_ended`, `autoclose_failed`) for a caller who is
     an Events or community admin (`jc_private.push_is_events_admin`, the push's own rule), else null. A count only.
4. **`jc_inbox_dismiss(p_items jsonb)`** (authenticated, members only via `jc_me()`, VOLATILE, SECURITY DEFINER): an
   array of 1–50 `{kind, ref, stamp}`; each item must exist in the caller's community (pet / event) → else
   `NOT_FOUND`; unknown kind → `BAD_KIND`; missing / bad ref or stamp → `BAD_FIELDS`; more than 50 → `TOO_MANY`.
   Upserts (keeps the greater stamp). Returns `{ok: true, n}`. New RPC: no existing signature changes.
5. **Deletion when the item ends:** at once by cascade when the pet, event or account is deleted; otherwise by a new
   step **d** in `jc_private.records_retention()` (RET's nightly `jc-records-purge`, 03:20 UTC; body replaced from the
   live definition + the step, in its own exception block like a–c): rows of events that ended or are no longer live;
   `pet_missing` / `pet_found` rows once the pet is active-and-missing no more and `found_at` is null or > 7 days old,
   or the pet is archived; `pet_seen` rows older than 24 h; rows of people no longer a member of that community.
   The read never shows an ended item, so the nightly lag (≤ 24 h) is never visible.
6. Grants: authenticated +1 (`jc_inbox_dismiss`; 180 → 181 at today's live count); anon unchanged (5). Rollback in the
   file header: drop the RPC, triggers, columns and table; restore `jc_home_for_me` from 20261215180000 and
   `records_retention` from 20261217150000; delete the history row.

## Done when
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **Stored on the server, per person, every device.** Member A dismisses a missing-pet item and a sign-ups-open item with `jc_inbox_dismiss`; A's next `jc_home_for_me` has neither in `news`; member B of the same home still has both; one `jc_inbox_seen` row per item holds only user, community, kind, item, stamp and time. In the app: Seen ✕ in one browser context, then a second context with empty storage on the same backend state, signed in as the same person → the card is absent. Errors: anon cannot call it; an item from another community → `NOT_FOUND`; unknown kind → `BAD_KIND`; 51 items → `TOO_MANY`; bad stamp → `BAD_FIELDS`. | `tests/sql/s65_inb_inbox.test.sql` IN01–IN09 (fails on today's code: no `jc_inbox_dismiss`, no `news`); `tests/e2e/specs/inb.spec.js` "dismissed in one browser, gone in another" | |
| 2 | **Comes back once with the update.** After A dismisses sign-ups-open for an event, the organizer moves its time → the item is back for A with `back: true`; A dismisses again → gone, and a second dismiss of the same stamp changes nothing. After A dismisses a missing pet and it is marked found → A gets a `pet_found` item; B, who never dismissed, gets none and B's missing card is gone. The pet goes missing again → A's `pet_missing` is back with `back: true`. In the app a returned card shows the "Updated" kicker. | s65 IN10–IN16; `inb.spec.js` "a returned card says Updated" | |
| 3 | **Leaves when the thing ends; dismissals deleted with the item.** Event ended or archived → its `event_open` / `event_changed` / `event_starting` items are gone; pet found → `pet_missing` gone for everyone; `pet_found` gone 7 days after `found_at`. `jc_private.records_retention()` deletes dismissals of an ended event, of a pet found > 7 days ago, `pet_seen` older than 24 h and of a person no longer in that community, and keeps a dismissal of a still-missing pet and of a live future event; deleting the pet, the event or the account deletes its rows at once. Step d failing leaves a log row and does not stop RET's steps a–c. | s65 IN17–IN26; s64 (RET) still passes | |
| 4 | **Every push sent today has its For You card.** `event_open` → the sign-ups-open item; `event_changed` → a "New time" item only for members of homes signed in (`in`, unarchived) before the change, not withdrawn homes, not homes that signed up after it; `event_starting` → a "Starting soon" item from 160 minutes before the start until the event ends, replacing that event's "New time" item meanwhile; `event_todo` → `org_todo.n` = unresolved `over_cap` / `event_ended` / `autoclose_failed` notices for an Events or community admin, null for a resident. In the app the organizer card is a To do card (amber, no Seen ✕) linking to `admin/?tab=events`, the push's own link. | s65 IN27–IN34; `inb.spec.js` "organizer to-dos card" | |
| 5 | **Cached pages keep working.** `jc_home_for_me` keeps its signature and every v1 key (`missing`, `seen_out`, `cat_reports`, `event`, `booking`, `market`, `failed`) with the same shape and the same values as before for the same data, dismissals ignored there; authenticated functions 180 → 181, anon 5; no existing function's signature changed. The app given a v1 answer (no `news`) draws today's cards exactly as now, with no Seen ✕. | s65 IN35–IN37 + `tests/sql/00_grants.test.sql`; `/db-rehearse` dry run of the whole SQL suite, twice, nothing persisted; existing `home-v2.spec.js` + `fym.spec.js` unchanged and green | |
| 6 | **Seen ✕ in the app.** On the signed-in Commons home every News card (missing pet, found, seen out, sign-ups open, new time, starting soon) has a **Seen** ✕ button (Title Case, its own button outside the card's link, `aria-label` "Mark as seen: <card title>", 44 px target); To do cards (stray reports, Marketplace to-dos, returns, Turn on notifications, organizer to-dos) and the booking card have none. Tapping it sends exactly one `jc_inbox_dismiss` call with that card's `{kind, ref, stamp}`; the card leaves; the list reflows (the 5th card moves into the top 4, "Show N More" counts one fewer, or the button goes); focus moves to the next card's link (or the For You heading when none). Works on a card behind Show N More. A failed call keeps the card and shows "Couldn't mark it as seen." with `role="alert"`. Tapping the card itself opens the item with no dismiss call, and after Back the card is still there. | `tests/e2e/specs/inb.spec.js` (fails on today's code: no Seen button exists) | |
| 7 | **Arabic and the look.** With Arabic on, Seen ✕, its label, the "Updated" kicker and the new card texts are Arabic and the button sits on the mirrored side; nothing touches or overflows at phone width. Side-by-side screenshots of the new home (EN + AR, folded and with a returned card) next to the current home `docs/qa/fym/en-folded.png` / `ar-folded.png`: same card list look, the button matches the existing ghost buttons (Show N More, Try Again) and never looks like a chip. | `inb.spec.js` (AR); `docs/qa/inb/*.png` looked at; `strings-parity.spec.js`, `button-case.spec.js`, design-guard CI | |
| 8 | **Nothing else breaks.** The For You order, Show N More / Show Less, the AHS card, the empty and failed states, Try Again and the Back re-read work as before. | `home-v2.spec.js`, `fym.spec.js`, `ahs-foryou.spec.js`, `home.spec.js` locally (Chromium) + CI full suite | |

## Prior art (Step 1b)
Searches: `docs/design.md` §For You card / §Dialogs; `grep -n 'jc_admin_roles_seen\|rolenote' commons/assets/landing.js`;
`grep -rn 'dismiss\|Not Now' commons/assets`; `grep -n 'jc_push_queue\|push_enqueue' supabase/commons/migrations`.

| Building block | Existing version | Decision |
|---|---|---|
| The list, card, kicker, order, Show N More | `landing.js` `forYouCards` / `fyCardHtml` / `forYouHtml` (HV2c, FYM); `home.css` `.foryou`, `a.fy` | REUSE: News cards are the same `a.fy` card; only the button is added beside the link |
| Server-stored "I've seen it" | `jc_admin_roles_seen(p_scopes)` + the role note's Got It (AG-1, `landing.js` `renderRoleNotes`) | REUSE the pattern (seen stored server-side, the card leaves on success, error shown in the card) |
| The button's look | `.btn.ghost` (Show N More `#fyMore`, Try Again `#fyRetry`) | REUSE `.btn ghost`; only a placement rule in `home.css` (module CSS never restyles bare elements) |
| One read per hub draw | `jc_home_for_me` (HV2a) | REUSE: extended body, not a second read |
| Items per kind | today's `missing`, `seen_out`, `event` sections (same WHERE clauses) | REUSE the conditions; NEW per-item lists |
| Change stamp for an event | WP-d's `event_changed` rule (live before and after, start / end changed) | REUSE the rule in a BEFORE trigger setting `time_changed_at` |
| Nightly deletion | RET `jc_private.records_retention()` steps a–c, `jc-records-purge`, `records_purge` log → `jc_health` | REUSE: new step d |
| Strings | lane pack `strings/inb.js` (loaded everywhere by the markers PR) | REUSE |
| Undo after dismiss | none in the app (searched `undo` in `commons/assets`) | NEW is not built: no undo (Decided below) |

Screens to match:
| New / changed screen | Must look like | MATCH / DEPART |
|---|---|---|
| Commons home, For You with Seen ✕ (EN + AR) | today's Commons home For You (`commons/index.html` + `landing.js`; `docs/qa/fym/en-folded.png`, `ar-folded.png`) | MATCH; the button matches Show N More's ghost button |

## Impact map (Step 2) and regression surface (Step 3)
- `jc_home_for_me`: read by every cached hub page (v1 keys) → v1 keys untouched (row 5). New keys are ignored by old pages.
- `jc_events` / `jc_pets` gain a column + a BEFORE UPDATE trigger: every RPC that updates them now fires it. Check at
  rehearsal: no function returns `to_jsonb(<row>)` / `select *` of these tables to a client (grep found none); WP-d's
  AFTER trigger `jc_events_push` reads old/new start / end only. s-suite (events, pets, autoclose, archive) must pass.
- `records_retention()` body replaced: RET's s64 must still pass (row 3).
- `landing.js` For You: FYM's `h.replace("<li>", "<li hidden>")` would miss a `<li class=…>` → shared change L5.
- Regression list: hub order missing → to-do → deadline → booking; Show N More / Show Less with focus; AHS card states;
  empty card wording by role; failed box + Try Again; Back (bfcache) re-read; Arabic RTL; role notes above For You.

## Premortem (Step 5)
| # | Mode | Exposed? | Mitigation |
|---|---|---|---|
| 1 | Data loss / irreversible | Low: dismissals are disposable; no existing row changes | Rollback in the header; dry run proves nothing persists |
| 2 | Silent failure | Yes: a failing `news` section could look like "nothing new"; a failing dismiss could look done | each section in its own exception block → `failed` → the existing failure box (row 5 / 8); dismiss failure keeps the card + `role="alert"` (row 6); step d failure logged on the `records_purge` row → `jc_health` (row 3) |
| 2b | Out-of-band drift | `records_retention` and `jc_home_for_me` bodies copied from the live definitions; another lane changing either first | Bodies read with `pg_get_functiondef` at rehearsal and again just before the live apply; MET-b (the other batch-3 lane) is app-only |
| 3 | Scale | One extra anti-join per section; per-item lists for missing pets / open events | Bounded by community size (124 homes); indexes on (user_id) and the partial uniques |
| 4 | Privacy | New personal data: who has seen what | Minimal (person, item, stamp, time), RPC-only, deleted with the item (row 3) and with the account; Privacy Policy line queued (shared change R2) |
| 5 | Abuse | A member could dismiss items for themselves only | `user_id` is always `auth.uid()`; 50-item cap; items checked against the caller's community |
| 6 | Breaking cached clients | `jc_home_for_me` shape | v1 keys unchanged, new RPC instead of signature changes (row 5) |
| 7 | UX surprise | Per-item cards replace "3 events open for sign-up"; a mis-tap hides a card with no undo | FYM's Show N More holds a longer list; the item is still in its module (Pets list, Events) |
| 8 | Visual drift | The new button on the card | Side-by-side screenshots EN + AR (row 7) |

## Decided (Claude)
- Decided (Claude): **push → card map.** `event_open` → sign-ups open; `event_changed` → New time; `event_starting` →
  Starting soon; `event_todo` → organizer to-dos (To do). `test` → none (it is a test). No lost-pet push exists yet;
  when the Pets plan adds one it maps to `pet_missing`. Why: "For You is also the notification history" only holds if
  every push has a card.
- Decided (Claude): **To do vs News.** To do (no Seen ✕, leave when done): stray reports, Marketplace to-dos, overdue /
  due returns, Turn on notifications (AHS), Events organizer to-dos, and the next-booking reminder (it leaves when the
  booking starts; it is about the person's own plan, not news). News (Seen ✕): missing pet, pet found, your pet seen
  out, sign-ups open, new time, starting soon.
- Decided (Claude): **"Claim your home" needs no card.** The hub never draws for a member without a home: it sends
  them to `home/` to claim one first (`landing.js`, "onboarding isn't finished until the home is claimed"), so the
  To do is already enforced there.
- Decided (Claude): **one card per item** for missing pets and open events (was coalesced: "2 pets missing", "3 events
  open"): a Seen ✕, a push and an "Updated" return are per item. FYM's Show N More keeps the home short.
- Decided (Claude): **"comes back once" = a stamp.** Each item carries a version stamp (table above); a dismissal
  stores the stamp the person saw, sent by the app; the item shows again only when its stamp is later. Re-dismissing
  stores the new stamp, so it comes back once per change. Sending the seen stamp (not the server's now) means a change
  landing between the read and the tap still comes back.
- Decided (Claude): **pet found → a "found" card only for people who had dismissed the missing card**, for 7 days.
  People who never dismissed it see the missing card simply leave. This is the ROADMAP's wording ("something that
  changes after a dismiss … comes back"); see Q2.
- Decided (Claude): **"the item ends"**: missing pet = found, archived or deleted; found = 7 days after found; seen
  out = 24 h after the latest sighting; an event item = the event ended (`event_ends`), archived or no longer live,
  or (sign-ups open) closed / full / your home answered.
- Decided (Claude): **deletion rides on RET's nightly job** (new step d) plus FK cascades, not new triggers on every
  "end" path: one job, already watched by App Health; a found pet's dismissal must outlive the "found" moment for the
  found card anyway. The read hides ended items at once, so the ≤ 24 h lag is not visible.
- Decided (Claude): **no undo** after Seen ✕ (nothing in the app has undo; the item remains in its module).
- Decided (Claude): `jc_home_for_me` is extended (body only), not replaced by a second read: one read per hub draw
  (HV2 H8), one failure box.
- Decided (Claude): **split** into INB-a (DB) and INB-b (app) per /plan-change Step 4 (data migration).
- Decided (Claude): no Edge Function or `sw.js` change: pushes already open the item (`/events/?id=…`,
  `/admin/?tab=events`).

## Questions for Zeeshan (answered 2026-12-18)
Answered by Zeeshan 2026-12-18 (question box): Q1 "One list (Recommended)" = (A); Q2 "Card just leaves (Recommended)" = (A). Both match the contract as written; no contract row changes.

- **Q1. How To do and News sit in the list.** Recommendation **(A)**: one list in today's order (missing → to-do →
  deadline → booking); News cards are told apart by their Seen ✕ button and kicker. (B): two headed groups, "To Do"
  first, then "News" (missing pets would move below the to-dos). The contract is written for (A); (B) changes rows 6–8
  only.
- **Q2. Pet found, for people who never tapped Seen ✕ on the missing card.** Recommendation **(A)**: their missing
  card just leaves (your words: the update comes back "after a dismiss"). (B): everyone who could see the missing card
  gets a "back home" card for 7 days (closure for all, but a community-wide news card each time a pet is found).

## Lane basis (protected files)
Additions only inside the INB blocks of `landing.js`, `stub.js`, `backends.js` (and `api.js` / `app.css` only if
needed; the CSS goes in the unprotected `home.css`). Every change to an existing line of a protected file is listed in
`docs/plans/INB-shared-changes.md` for Zeeshan's review and applied at integration.

## Intent check
INTENT: PASS, round 1, 2026-12-17, contract 47e5e990 (as first committed), session cdbb2242-f3a2-4a46-ae48-8e42684ed294,
agent `aef10a57fea62b53a`. Follow-ups it named: Q1 / Q2 are built on recommendation (A); a (B) answer is a contract
edit with a fresh intent check. INB-b waits on Zeeshan's review of `INB-shared-changes.md`.

## Build notes — INB-a (2026-12-18; no Check cell changed)
- Review fixes (docs/qa/inb-review-2026-12-18.md), all tighter than the plan: `jc_inbox_seen` references
  `jc_accounts (user_id, community_id)` on delete cascade (leaving the community deletes the marks at once, not
  nightly); `jc_inbox_dismiss` accepts only showable items (active pet, owned for missing / found; live event) else
  `NOT_FOUND`, runs in `kind, ref` order, and is revoked from service_role; stamps are kept and compared in
  milliseconds (a JS `Date` round trip keeps ms).
- Existing slices edited for the new shape: s55 HF01 / HF10 / HF11 (v 2, `news` / `org_todo` keys, null with their
  modules off) and s60 E81 (the two new BEFORE UPDATE triggers in the public trigger list). 00_grants + `jc_inbox_dismiss`.
- Dry run (migration, rolled back), twice: part 1 1520, part 2 2043 checks, ALL_TESTS_PASSED; s65 78 checks.
