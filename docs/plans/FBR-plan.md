# FBR — plan (feedback: contact permission, requests, and who sees them)

Contract: `docs/plans/FBR-contract.md`. Source words: `docs/plans/ROADMAP.md` R7 "FBR" (Zeeshan 2026-12-20) + #146 sweep + EVL "Decided 2026-12-20".
Manifest LAST VERIFIED 2026-12-20 (fresh). `jc_feedback` re-queried live 2026-12-20: columns and kind check as in `20261105090000_t5_3_feedback.sql`, **0 rows**; `jc_feedback_send` / `_list` / `_mark_read` / `jc_purge_feedback` live bodies = repo; 81 migrations = 81 files.

## 1. Inventory (every layer)

| Layer | Touched? | Check that ran |
|---|---|---|
| Supabase tables | `jc_feedback`: kind check widened; + `topic`, `volunteer`, `contact_via`, `contact_user` (FK auth.users, set null), `contact_whatsapp`, `area_done_at`; 2 checks, 2 indexes, 1 trigger | live `information_schema` / `pg_constraint` query; draft migration |
| RPCs | new `jc_feedback_send_v2`, `jc_feedback_area_list`, `jc_feedback_area_done`; replaced bodies (same signatures): `jc_feedback_send` (wrapper), `jc_feedback_list`, `jc_purge_feedback`; new `jc_private.feedback_area`, `feedback_handled_at`, `feedback_item`, `feedback_contact_gone_trg` | `pg_proc` live query; grep `jc_feedback` in migrations (only T5.3) |
| RLS / grants | RLS stays on with 0 policies; new public RPCs: authenticated only; jc_private: no grants (G13) | rehearsal: 00_grants (+3 names), G13 |
| Cron / jobs | not changed: `jc-feedback-notify`, `jc-feedback-purge` keep their schedules; purge body changes | migration has no `cron.` call |
| Vault / email (Resend) | not touched: `feedback_notify` body unchanged (counts + home labels only) | contract row 7 md5 check |
| Rate limits | reused: bucket `feedback` (5/day/account, 10/home, 100/community) shared by all reasons | `jc_rate_bucket_check` live query (no new bucket) |
| Edge Functions | not touched: grep `feedback` in `supabase/functions` → none | `grep -rn feedback supabase/functions` |
| Front end (`commons/`) | new `assets/feedback.js`, `assets/strings/fbr.js`; entry points in `bookings/`, `community/`, `cats/`, `help/`, `home/`; Requests view in `admin/`; privacy text in `legal/` | grep results in §2 |
| Service worker / cache | `sw.js` precache list if it names assets (check in build); old pages keep working through the old RPC | `jc_feedback_send` kept |
| Cloudflare Pages | not touched (static deploy) | no config change |
| Tests | new SQL slice s69 (draft here), `00_grants` + `s60` E81 lines; new Playwright `fbr.spec.js`; stubs in `tests/e2e/specs/backends.js` | rehearsal |
| Cost | none: no paid API, no new email (Resend volume unchanged) | — |

## 2. Prior art (Step 1b)

Searches: `grep -rn "#feedback" commons`, `grep -n jcKeySheet commons/assets/map.js`, `grep -rn 'type="tel"' commons`, `grep -n jcWaPhone commons/assets/blocks.js`, `docs/design.md` §1 choice table, §7 dialogs, §8 never.

| Building block | Existing version | Decision |
|---|---|---|
| Feedback form | `home/home.js:141` + `wireFeedback` `:660` | **EXTRACT** into `assets/feedback.js` (one builder; My Home inline + window) |
| Window | `jcKeySheet` / `jcKeySheetHtml` `assets/map.js:339` (Events Share window `events/events.js:88`) | **REUSE**; Help page gains `map.js` (no Leaflet needed for the window) |
| Reason picker | today's `.opts` pills (3 kinds) | **DEPART** → `select` (8 reasons; design §1: drop-down above 5; Zeeshan "drop down of the reason") |
| Contact choice (No / Email / WhatsApp), volunteer Yes/No | `.opts` pills (`button[aria-pressed]`) | **REUSE** |
| Volunteer Yes/No (build, 2026-12-22) | `.opts` pills | **DEPART** → radios in `label.check` (design.md checkbox and radio rows, line ~417): a required yes/no that starts with nothing picked reads as a question, not a toggle; EVL row 3 says "Yes/No", which radios keep. Code review LOW-3 |
| WhatsApp number box + rule | Cats "Report a stray" `cats/report.js:82` (`type=tel`, placeholder "+971 50 123 4567"); `jcWaPhone` `assets/blocks.js:143` | **REUSE** (pages without `blocks.js` add it) |
| WhatsApp / email link for admins | `jcWaChatHref` `assets/blocks.js:150`; mailto | **REUSE** |
| Admin list | Ideas & Feedback inbox `admin/views.js:356` (`ul.fblist`) | **REUSE** markup; data from `jc_feedback_area_list` |
| Organizer Tools row with count | `fbButton()` `admin/events.js:718` (`#fbOpen`, `.hot`) | **REUSE** pattern for `#rqOpen` |
| Entry links | footer `api.js:450`, Community "Tell us" `community/community.js:206` | **REUSE** placement; they open the window instead of jumping (Community line = shared change) |
| Help foot / empty search | Help "related" foot `help/help.js:151`, `#helpNone` `:109` | **REUSE** placement |
| Server send rules | `jc_feedback_send` | **EXTRACT**: v1 becomes a wrapper over v2 |
| Area gate | `jc_admin_has(scope)` | **REUSE** |
| Module gate | `jc_module_on` | **REUSE** |
| Rate limit | `jc_rate_take(…, 'feedback', 5, '1 day')` | **REUSE** |
| Contact cleared with the account | trigger pattern `jc_private.inb_*_trg` (INB) | **REUSE** pattern |

### Screens to match

| New / changed screen | Must look like | Decision |
|---|---|---|
| Feedback window (all entry points) | Events "Share to WhatsApp" window (`events/events.js:88`) | MATCH |
| My Home → Ideas & Feedback | today's form (`home/home.js:141`) | MATCH, DEPART for the reason drop-down |
| WhatsApp number box | Cats "Report a stray" number box (`cats/report.js:82`) | MATCH |
| Organizer Tools → Requests | Organizer Tools → Ideas & Feedback inbox (`admin/views.js:356`) | MATCH |
| Bookings / Cats / Community / Help entry buttons | Community Info foot line (`community.js:206`) for text links; `.btn.ghost` for buttons | MATCH |

## 3. Impact map

| Change | Who else reads it | What could break | Assumption → how verified |
|---|---|---|---|
| `jc_feedback` columns + kind check | `feedback_notify`, `jc_purge_feedback`, `jc_feedback_list`, s11 | old kinds refused; email gains PII | widening keeps old kinds (s11 passes); notify body unchanged (md5) |
| `jc_feedback_send` → wrapper | cached pages, footer link | old reasons refused / errors change | s11 F01–F04 + s69 FB05 pass unchanged |
| `jc_feedback_list` new fields | owner inbox `admin/views.js` | owner inbox breaks on new shape | additive keys; `feedback.spec.js` passes |
| FK `contact_user` → auth.users | account delete (`jc_account_delete`, orphan purge) | delete fails or leaves numbers | s69 FB04d deletes the auth user in the rehearsal |
| purge "handled" rule | nightly purge, Privacy Policy retention line | early deletion of area requests the owner read | FB04c |
| new script tags on pages | every page's `index.html`, `sw.js` | missing file → page error | Playwright loads every changed page |
| Help gains `map.js` | Help CSP (`script-src 'self'`) | none: same origin | help spec |

## 4. Regression surface
- My Home → Ideas & Feedback: send Idea / Something's Wrong / Other; text kept while switching language.
- Footer "Ideas & Feedback" link → form, from every signed-in page.
- Organizer Tools (owner): Ideas & Feedback row count, list, Mark Read / Unread.
- Owner's hourly email: counts + home labels only.
- Nightly purge: read 12 months / any 24 months.
- Community → Info: pages list, "Something out of date? Tell us".
- Sign-up step 2 (Your Home): pick village, type, number.
- Help: search, related links, `JC_HELP_PAGE` targets.

## 5. Premortem (§0.5)

| Mode | Exposure | Mitigation |
|---|---|---|
| #1 data loss / PII leak (required) | WhatsApp numbers and emails now reach more people (area admins) | off by default, per message; own community + own area only (FB03); removed with the account and 90 days after handled (FB04); never in the email; Privacy Policy rows (10) |
| #2 wrong audience / auth (required) | a cats volunteer, another community or a community admin reading owner-only feedback | area fixed by reason on the server; `jc_admin_has`; NOT_FOUND for any other id (FB03c–h) |
| #2b config drift (required) | module flags decide which reasons exist | client lists from `cfg` modules; server re-checks `jc_module_on` (FB02a) |
| #3 cost | none | — |
| #4 performance | area list filters by community + kind | index `(community_id, kind, created_at)`; 200-row cap as today |
| #5 ops | requests sit unseen (no email/push to area admins) | open count on the Requests row; owner email still fires; follow-up: For You to-do card |
| #6 migration safety (required) | constraint swap on a live table | 0 rows today; `lock_timeout 3s`; rehearsal 1609 + 2061 checks; nothing persisted |
| #7 cached old pages | old pages call `jc_feedback_send` | kept, same signature, same three reasons |
| #8 visual drift / "behaves differently from …" | window vs My Home jump; drop-down vs pills | one builder; side-by-side screenshots (row 8) |

**Top 3:** (1) contact PII over-exposure / over-retention; (2) routing to the wrong admins; (3) shared-file collisions with NTB / CMP / EVL / APP / HLF (§6).

## 6. Files the build touches, and who else touches them

| File | FBR change | Also touched by |
|---|---|---|
| every `commons/*/index.html` with an entry point (home, bookings, community, cats, help, events, admin) | + `strings/fbr.js`, `assets/feedback.js`, (+`blocks.js`, Help + `map.js`), FBR-marked block | **NTB** (every signed-in page), **CMP** (community), **EVL** (events) |
| `commons/assets/feedback.js` (new), `assets/strings/fbr.js` (new) | the shared form | EVL calls it |
| `commons/home/home.js` | Ideas & Feedback section → shared builder; "My Village Isn't Listed" on the claim step | **APP** (moves Ideas & Feedback into the "App" sub-section), **SGN** (claim step), **NTB** |
| `commons/bookings/bookings.js` | "Missing a Court or Pitch? Request It" | BKN (notice copy, strings only) |
| `commons/community/community.js` | "Suggest Info" on Info + empty state; "Tell us" opens the window (changed line) | **CMP** (tabs Map · Homes · Places · Info) |
| `commons/cats/cats.js` | "Want to Help? Volunteer" | — |
| `commons/help/help.js`, `help/content*.js` | "Ask Us" foot + empty search; section text | **HLF** (help.js back arrow), **CMP** (Help → The Community), **EVL** (Help → Events), **NTB** (Help → Notifications) |
| `commons/admin/views.js`, `admin/events.js`, `admin/core.js` | Requests view + row + count | **CMP** (Places to Check in Organizer Tools), EVL (none expected) |
| `commons/legal/content-privacy.js` | three lines | **CMP** (place confirmations line) |
| `commons/assets/api.js` | none planned (footer link unchanged) | NTB (bell) |
| `tests/e2e/specs/backends.js` | stubs for the 3 new RPCs | every lane |
| `tests/sql/00_grants.test.sql`, `s60_event_pushes.test.sql` (E81 trigger list) | +3 names; + `jc_feedback.jc_feedback_contact_gone` | CMP (new RPCs/tables) |
| `supabase/commons/migrations/` | `20261221100000_fbr_feedback_requests.sql` | CMP (its places migration: pick a different timestamp; apply one at a time) |

## 7. Proposed edits for shared files (not made by this lane)
- **ROADMAP.md, FBR entry**: append "Plan: `docs/plans/FBR-contract.md` (FBR-a database, FBR-b app); interface for EVL in the contract." and a follow-up line: "For You to-do card for area admins with new requests (follow-up, not in FBR)."
- **ROADMAP.md, EVL entry**: "Uses FBR's `jcFeedbackOpen({reason:'event_request', topics, topic})`; FBR owns the form, the volunteer question and Organizer Tools → Requests; EVL places the button and kinds (assumptions A1–A4 in FBR-contract)." and the EVL header still says "with FBR's 'Suggest an Event'": → "Request an Event".
- **ROADMAP.md, APP entry**: "Ideas & Feedback moves as the FBR builder call (one line) once FBR-b lands."
- **`commons/assets/strings.js`**: `fb_disclosure` ("Only the person who runs Commons reads it.") becomes unused after FBR-b; delete it then (FBR-shared-changes at build time).
