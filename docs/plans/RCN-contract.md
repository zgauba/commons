# RCN — contract (re-consent for existing members + in-app notice of a policy change)
Status: agreed 2026-12-23 (Claude; intent check)
Plan: `docs/plans/RCN-plan.md` (/plan-change in lane RCN, 2026-12-23)

Zeeshan's words this contract answers:
- 2026-12-23, B5 review (verbatim): "accept B5 rows 1, 2, 3 and 7 and option A". Option A as recorded: members are asked
  again only at join / home claim / invite accept for now; "A re-consent prompt for existing members and the in-app change
  notice the Policy's §12 promises go on the R8 list (before the first policy change after launch)."
- ROADMAP R8 (2026-12-23): "Re-consent prompt for existing members + an in-app notice when the policy changes … today
  members are asked only at join / home claim / invite accept, so existing testers holding 2026-12-18 are not prompted
  for 1.1. Needs `/plan-change`."
- B5 recommendation he said yes to: "each tester sees the agreement prompt once more".

Scope: RCN-a, one migration `20261224100000` (JubailCommons `qrpxfssdeeuzmsmlbtbu`, dry run in the lane; live apply at
integration) + SQL slice `tests/sql/s73_rcn_consent_state.test.sql` + the `00_grants` allowlist line. RCN-b, `account/account.js`,
`assets/strings/cns.js`, `commons/index.html` (one container), `help/content-start.js`, a new `tests/e2e/specs/rcn.spec.js`;
protected `api.js` and `landing.js` only inside the RCN blocks plus the two lines in `RCN-shared-changes.md`.
Tier: data / auth / PII (consent): full rigor.

## RCN-a (database)

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **A member not holding the documents in force is told so.** With the `join` row `2026-12-23` re-dated to `current_date` inside the rolled-back test: for a member holding no `join` record, and for a member holding only `2026-12-18`, `jc_me_get() -> 'consent'` is `{"needed": true, "version": "2026-12-23", "upcoming": null}`. After `jc_consent_record('join', '2026-12-23')` the same call gives `needed: false`. | SQL slice `s73` checks RC01–RC03 in the `/db-rehearse` dry run | Pass (dry run 2026-12-23, part 2: 1981 checks) |
| 2 | **A listed version not yet in force is announced, not required.** With an extra `join` row (version `2099-01-01`, published `2099-01-01`) inserted inside the rolled-back test, a member holding the version in force gets `needed: false`, `version: "2099-01-01"`, `upcoming: {"version": "2099-01-01", "published": "2099-01-01"}`; after recording `2099-01-01`, `upcoming` is `null` and `needed` stays `false`; a member holding nothing gets `needed: true` and the same `upcoming`. "Today" is the UTC date whatever the session's TimeZone (checked with `set local timezone = 'Asia/Dubai'` at 23:30 UTC). | `s73` RC04–RC07 | Pass (+ RC06b; RC07 zone see re-agreement) |
| 3 | **Only the `join` kind counts.** A member holding the current `join` version and no `home_location` record gets `needed: false`, `upcoming: null`; a member holding the current `home_location` and an old `join` gets `needed: true`. | `s73` RC08–RC09 | Pass |
| 4 | **Nothing else in `jc_me_get` changes.** For the s73 fixture member, every key `jc_me_get()` returned before the migration is still there with the same value (the result minus `consent` equals the result captured before the migration in the same transaction); the signature (`jc_me_get()` → `jsonb`), security definer, `search_path` and its `authenticated` grant are unchanged; `NOT_MEMBER` / `NOT_SIGNED_IN` answers are unchanged. The 12 SQL slices that call `jc_me_get` pass. | `s73` RC10–RC12 (captured result, `pg_get_function_identity_arguments`, `has_function_privilege`) + the full SQL suite | Pass (suite 1869 + 1981 = 3850 checks) |
| 5 | **The helper is private.** `jc_private.consent_state(uuid)` is security definer with a pinned `search_path` and executable by neither `anon` nor `authenticated`; it reads `jc_private.consent_current` for "needed" (no copy of that rule). | `00_grants.test.sql` allowlist (RCN line) + `s73` RC13 | Pass (G22 + RC13a–d) |
| 6 | **Rehearsed, reviewed, applied, verified live.** Full SQL suite passes with the migration in a rolled-back dry run (parts 1 + 2, check counts ≥ before); `s73` fails without the migration; nothing persisted (no `consent_state`, no history row for `20261224100000` after the dry run); database-reviewer + security-reviewer 0 critical / 0 high, saved; the live `jc_me_get` body re-read just before apply and matches the migration's base; applied in one transaction with its history row; live re-run passes; advisors show no new warning. | `docs/qa/rcn-a-db-security-review-<date>.md` | Rehearsal parts Pass (3850 ≥ 3825; s73 fails without the migration; nothing persisted; reviews 0 C / 0 H, `docs/qa/rcn-a-db-security-review-2026-12-23.md`). Live body re-read before apply / applied with history row / live re-run / advisors: at integration |

Re-agreed 2026-12-23 (self): #2: Postgres' clock cannot be set to 23:30 UTC, so RC07 sets a session zone whose local date differs from the UTC date at run time (UTC+14 `Etc/GMT-14` from 12:00 UTC, UTC-12 `Etc/GMT+12` before; `Asia/Dubai` added from 20:00 UTC) plus RC07b (TimeZone=UTC pinned on the helper). Same property, provable at any hour.
Re-agreed 2026-12-23 (self): #4: "the result captured before the migration" = `build_dryrun.sh` captures `jc_me_get`'s definition (and ACL / config) before the migrations, s73 re-creates it under `pg_temp` and runs it in the same transaction for the same member (RC10), plus a definition-text comparison with only the `consent` line taken out (RC10c, review D1).
Re-agreed 2026-12-23 (self): #5: `jc_me_get` is already on the `00_grants` allowlist and the helper must be on neither list, so the RCN line is a named check (G22: `consent_state` executable by neither `anon` nor `authenticated`) rather than a list entry.

## RCN-b (app)

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 7 | **A member asked again sees one screen before anything else, EN + AR.** Stubbed `jc_me_get` with `consent: {needed: true, version: "2026-12-23", upcoming: null}`: opening the Commons home, Events and Pets each lands on `account/?view=consent&next=<that page>`. The screen shows the title "We've updated our terms" (AR twin), the line "What's new in this version: if you send feedback or a request, you can let admins contact you about it; who sees requests; how long contact details are kept." (AR twin), the unticked join box with its Privacy Policy and Terms of Use links (`jcConsentBoxHtml("join")`), an "Agree and Continue" button, "Sign out", and "Don't agree? You can delete your account" linking to My Home › Account. Unticked + Agree → "Please tick the box to continue." and no `jc_consent_record` call. Ticked + Agree → `jc_consent_record {p_kind: "join", p_version: "2026-12-23"}`, then the member is back on the page they opened. In Arabic the screen is right-to-left with the Arabic text. | `rcn.spec.js` "asked again" loop (3 pages × EN, AR): URL, texts, call log | |
| 8 | **The member can refuse and leave.** While `needed` is true: Sign out signs out (signed-out Commons home); "delete your account" opens `home/?tab=account` with the Delete Account control and no hop back; the Privacy Policy, Terms and Help pages open without a hop. Every other app page (Commons home, Events, Bookings, Marketplace, Pets, Cats, The Community, Organizer Tools, My Home's other tabs) hops to the screen. | `rcn.spec.js` "refuse" cases (each page's final URL) | |
| 9 | **A stale page never loops.** `consent.version` is `"2099-01-01"` (not this page's `JC_CNS_VERSION`): Agree shows the existing update banner (`#jcUpdate`, EN + AR text) and makes no `jc_consent_record` call; no generic error. | `rcn.spec.js` "stale page" EN + AR | |
| 10 | **An upcoming change is announced on the Commons home, without blocking.** `consent: {needed: false, version: "2099-01-01", upcoming: {version: "2099-01-01", published: "2099-01-01"}}`: the Commons home shows one note card "Our Privacy Policy and Terms of Use change on 1 January 2099." with a "Review and Agree" button (AR twin, date in the page's language); no page hops. The button opens the screen of row 7 with "Later" in place of the delete line; Later goes back; Agree records `2099-01-01` (with `JC_CNS_VERSION` stubbed to it) and the card is gone on return. Not shown in For You. | `rcn.spec.js` "upcoming" EN + AR | |
| 11 | **Nothing changes for everyone else.** With `consent` absent, or `{needed: false, upcoming: null}`: no hop, no card, and the Commons home, Events and My Home make the same RPC calls as before (no extra request). The SN-2 name screen still comes first when both a name and consent are owed (name, then consent). | `rcn.spec.js` "unchanged" + `account.spec.js`, `hv2.spec.js` passing unchanged | |
| 12 | **Looks like its references.** The screen side by side with the SN-2 name screen, EN + AR; the Commons home note side by side with the AG-1 role note. | `docs/qa/rcn/consent-vs-name-{en,ar}.png`, `docs/qa/rcn/note-vs-rolenote-{en,ar}.png` (`/shot`), looked at | |
| 13 | **Help says it.** Help → Getting Started (EN + AR) adds: "When the Privacy Policy or Terms of Use change in a way that matters, Commons tells you in the app before the change, and asks you to agree again. If you don't agree, you can delete your account." | `help/content-start.js` diff + `hlp`/`strings-parity.spec.js` pass | |
| 14 | **Nothing else breaks.** `account.spec.js`, `cns-consent.spec.js`, `cgt-gate.spec.js`, `hv2.spec.js`, `ahs-signup.spec.js`, `a11y.spec.js`, `strings-parity.spec.js` pass locally (Chromium mobile, 2 workers); `design-guard` passes with no new baseline line; protected-file diff is only inside the RCN blocks (plus S1/S2 applied at integration); CI e2e + e2e-webkit green on the PR head; the real-backend smoke account records `2026-12-23` before its next smoke run. | local run counts + CI + `git diff origin/main -- <protected files>` | |
| 15 | Post-merge: **live**, after RCN-a is applied and RCN-b deployed, a test account holding only `2026-12-18` opening commons.ae lands on the screen, agrees, and `jc_consents` gains its `join` `2026-12-23` row. | live run by the main session, recorded in the PR | |
Re-agreed 2026-12-24 (self): #11, #14: `hv2.spec.js` never existed; the Commons home v2 spec is `tests/e2e/specs/home-v2.spec.js`, which is the proof in its place (same screen, same suite).
Accepted 2026-12-24 (Zeeshan, "accept RCN-b row 14 smoke step"): #14's smoke-account step is met by construction: `real-backend.smoke.js` signs up a fresh account each run, and that account joins at the current version (`JC_CNS_VERSION = "2026-12-23"`), so it holds `2026-12-23` before its next run.

Decided (Claude): **"needed" = not `consent_current(user, 'join')`**: the rule B5 put in force (holds the version in force or
a newer listed one). One rule, no special case: a member with no record at all (11 of today's 12 testers) is asked like one
holding `2026-12-18`. The 2026-12-19 "skip the catch-up screen" was a separate one-off screen for no-record members; this
screen replaces the need for it, and in production every Jubail member joins after CNS (the `e2e` community is removed
before launch), so no member is ever asked "for the first time" by it.
Decided (Claude): **only the `join` kind is re-asked.** It stands for the Privacy Policy + Terms. The home acknowledgement's
wording has not changed; it stays asked only at home claim / invite accept (CGT gate).
Decided (Claude): **a new version is listed only for a change that matters, and at least 14 days before its `published`
date** (Terms §17). A typo or wording fix changes "Last updated" but gets no `jc_legal_versions` row. Not enforced by the
database (rows come only from reviewed migrations); the RCN-a migration header adds this as the checklist for every
future version row. Privacy Policy 1.1 (listed 2026-12-23, published 2026-12-26) predates this feature: pre-launch, testers
only, so its 3-day notice is accepted.
Decided (Claude): **the state comes inside `jc_me_get`** (one `consent` key from `jc_private.consent_state`), not a new RPC:
every page already calls it, so no extra request. Body change only, same signature; not a signup-class RPC.
Decided (Claude): **the block is client-side routing** (the SN-2 pattern), not a server refusal on every RPC. The legal
record is `jc_consents`; the server gate stays where CGT put it (join, claim, invite accept).
Decided (Claude): **the page records its own `JC_CNS_VERSION` only when it equals `consent.version`**; otherwise it is a
stale page and shows the update banner (no loop).
Decided (Claude): **upcoming notice = a card on the Commons home** (AG-1 role-note markup), never a For You card (FRM-d's
space) and never a hop. It stays until agreed or until the version takes effect (then row 7 takes over). No dismiss: Terms
§17 says "asked to accept", and the card is one line.
Decided (Claude): **while its prompt is open, RCN sets `data-jc-prompt="rcn"` on `<html>`** (the interface FRM-c reads to
skip drawing its module intro and skip marking it "seen"; agreed with the FRM-c lane 2026-12-23). Set by `jcGoConsentScreen()`
before the hop (RCN block in `api.js`) and by the account page's consent view while it shows (`account.js`); removed when
the member agrees, taps Later, or leaves the view. Proved in `rcn.spec.js`: present while the screen shows (row 7, row 10's
Review), absent after Agree / Later and on every page in row 11.
Decided (Claude): **"What's new" text lives in `strings/cns.js` per version** (`rcn_new_2026_12_23`, EN + AR), not in the
database. A future version adds its own key with the migration that lists it.
Re-agreed 2026-12-24 (Zeeshan, after seeing the live prompt: "i dont like the 'what's new' section because it gives too much detail... we should simply have a generic write up and leave it up to the user to read it if they want to by clicking on the links"): #7 and the Decided line above. The consent screen's line is now one general sentence for every version, `rcn_new` in `strings/cns.js` (EN "Our Privacy Policy and Terms of Use have changed. You can read them using the links below before you agree." + AR twin), in place of the per-version `rcn_new_<version>` text; a future version needs no new key. Row 9's stale page shows the same line. Proof: `rcn.spec.js` (rows 7 and 9 assert the general line), screenshots `docs/qa/rcn/consent-generic-{en,ar}.png`.

**Open question for Zeeshan (fork in meaning).** Once a new version is in force, does a member who has not agreed keep using
Commons? Terms §17 reads both ways ("the old version applies until you [delete your account] or until the new one takes
effect").
- **A (recommended):** blocked, as built above: one screen with Agree / Sign out / delete your account. The consent record is
  the evidence the PDPL position rests on, and the join / claim / invite steps already refuse without it.
- **B:** not blocked: the screen shows once per day with "Later", and use continues on the new version.

Answered 2026-12-23 (Zeeshan, question box: "Block (Recommended)"): the open question above is settled as A, blocked once a new version is in force; rows 7 and 8 stand as written.
