# CGT — contract (server-side consent gate for join / home claim / invite accept)
Status: agreed 2026-12-19 (Claude; intent check)
Plan: /plan-change in lane CGT, 2026-12-19. Source: ROADMAP R8 "Legal pack" → "CNS follow-ups, decided" and Zeeshan's
follow-ups the same day (relayed by the main session).

Zeeshan's words this contract answers:
- ROADMAP R8 (2026-12-19): "skip the catch-up screen, add the server-side consent gate". "Server-side consent gate:
  pre-launch, approved. Follow-up join / claim / invite-accept RPCs that refuse without a current `jc_consents` row
  (never change the live signatures; new RPCs, the client switches to them)."
- 2026-12-19: the e2e community is removed before launch and everyone joins Jubail fresh, so existing tester accounts
  are not a design driver (the e2e suite must keep passing meanwhile). The old join / claim / invite-accept RPCs must
  not stay a bypass: they refuse with a distinct code the page recognises ("app out of date, reload"); they do not
  check consent themselves.
- 2026-12-19 (cached pages, verified on commons.ae): pages revalidate on every load and `update.js` reloads within
  about 4 minutes of a deploy, or shows the "new version ready" banner mid-form. So: (1) a staged rollout: migration 1
  adds the gated RPCs (old ones untouched) → app deploy → wait one update cycle → migration 2 makes the old RPCs
  refuse with a distinct code; (2) the page maps that code to the existing update banner, not a generic error;
  (3) a test for each.

Scope: DB (two migrations, dry run only; live applies are done at integration by the main session, in the staged
order of row 7) + app (`account/account.js`, `home/home.js`, `assets/update.js`, none protected) + the SQL suite's
test harness (`tests/sql/`) + e2e specs. Tier: data / auth: full rigor.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **Join is refused without a current join consent.** `jc_join_v2(p_community, p_code)` (same arguments and result as `jc_join`) called by a signed-in account with no `jc_consents` row of kind `join` at the current version raises `CONSENT_REQUIRED` and makes no `jc_accounts` row; after `jc_consent_record('join', <current>)` the same call joins (account row in that community). "Current" = the newest listed version for the kind in `jc_legal_versions`: an account holding only an older `join` version, once a newer one is listed, is refused. A wrong code with a current consent still answers `BAD_CODE` exactly as `jc_join` did; signed out → `NOT_SIGNED_IN`. | SQL slice `tests/sql/s68_cgt_gate.test.sql` (checks named CG01–CG04) in the `/db-rehearse` dry run | PASS: s68 CG01–CG04 + CG12e/f (older join version refused once a newer one is published; a future-dated row ignored) in the dry run on live, rolled back, 2026-12-19: both migrations → part 1 `ALL_TESTS_PASSED (1609 checks)`, part 2 `ALL_TESTS_PASSED (2031 checks)` |
| 2 | **Home claim and invite accept are refused without a current home acknowledgement.** `jc_home_claim_v2` (same 4 arguments as `jc_home_claim`) and `jc_invite_accept_v2(p_token)` raise `CONSENT_REQUIRED` for a member with no current `home_location` row, and create no home / household membership; with the row, a claim gives the member that home and an accept puts them in the inviter's household (or parks it for approval past the cap, as today). A `join` row alone does not satisfy them. | `s68_cgt_gate.test.sql` CG05–CG08 in the dry run | PASS: s68 CG05–CG08 + CG12g/h (home_location version bump) in the same dry run |
| 3 | **The old RPCs are no longer a bypass.** After migration 2, `jc_join(text, text)`, `jc_home_claim(text, text, text, text)` and `jc_invite_accept(text)` keep their exact signatures, results and `authenticated` grant, and every call raises `APP_OUTDATED` and changes nothing, **even for an account holding current consents**. After migration 1 alone they still behave as today (so a page open across the app deploy keeps working until migration 2). | `s68_cgt_gate.test.sql` CG09–CG11 (dry run with both migrations: refusal, signatures via `pg_get_function_identity_arguments`, zero rows written); dry run with migration 1 only: the full SQL suite passes on the old RPCs (`s57` J11 "the right code still joins" and every slice using them) | PASS: both migrations → CG09 (signatures + authenticated grant), CG10a–c `APP_OUTDATED` with consents held, CG11 nothing written; migration 1 only → part 1 `ALL_TESTS_PASSED (1609 checks)`, part 2 `ALL_TESTS_PASSED (2031 checks)` (s68's stage-a branch: old `jc_join` and `jc_invite_accept` still work) |
| 4 | **Nothing else is gated.** A member with no consent rows at all can still read their state (`jc_me_get`), edit their home (`jc_home_edit`), set the pin (`jc_home_pin_set`) and create an invite (`jc_invite_create`); `jc_consent_record` is unchanged. | `s68_cgt_gate.test.sql` CG12 | PASS: s68 CG12a–d (a member with every consent row deleted: me_get, home_edit, pin_set, invite_create work) |
| 5 | **Only the gated RPCs are callable; the suite passes; nothing persists.** The three `_v2` RPCs are executable by `authenticated` only (not `anon`), security definer with a pinned search_path; the moved bodies and the "current consent" helper live in `jc_private` and are executable by neither `anon` nor `authenticated`. The full SQL suite passes with both migrations in a rolled-back transaction (`build_dryrun.sh --part 1` and `--part 2`, each ending `ALL_TESTS_PASSED`), `s68` fails without the migrations, and a read-only query afterwards finds no `_v2` function, no `jc_private.jc_join_core` and no history row for either version. | `00_grants.test.sql` allowlist (CGT lines) + `s68` CG13; dry-run outputs + the read-only check quoted in `docs/qa/cgt-db-security-review-2026-12-19.md` | PASS: G01/G08 + CG13a–c in the dry run on live, rolled back, 2026-12-19: both migrations → part 1 `ALL_TESTS_PASSED (1609 checks)`, part 2 `ALL_TESTS_PASSED (2031 checks)`; no migrations → part 2 fails `FAIL CG00 the gated RPCs do not exist`; read-only check afterwards: `_v2` 0, `*_core`/`consent_current` 0, `jc_test_cgt` 0, history rows 0, s68 fixtures 0 (`docs/qa/cgt-db-security-review-2026-12-19.md`) |
| 6 | **The page uses the gated RPCs, in the same order.** Create account with the box ticked → `signup` → `jc_consent_record {join}` → `jc_join_v2` (and **no** `jc_join` call); claim with the box ticked → `jc_consent_record {home_location}` → `jc_home_claim_v2` (no `jc_home_claim`); invite "Join this home?" ticked → record → `jc_invite_accept_v2` (no `jc_invite_accept`); editing a home still calls `jc_home_edit` with no record. Every CNS behaviour still holds (unticked = no calls; a failed record = no join / claim / accept). | Playwright `tests/e2e/specs/cgt-gate.spec.js` (call order + absence of the old names) and `cns-consent.spec.js` passing against the renamed stubs | PASS: `cgt-gate.spec.js` row 6 tests (3) + `cns-consent.spec.js` (all) pass, Chromium mobile, 2026-12-19 |
| 7 | **An out-of-date answer shows the existing update banner.** When `jc_join_v2`, `jc_home_claim_v2` or `jc_invite_accept_v2` answers `APP_OUTDATED` or `CONSENT_REQUIRED`, the page shows the existing update banner (`#jcUpdate`, "A new version of Commons is ready. Tap to refresh." / Arabic "نسخة جديدة من كومنز جاهزة. اضغط للتحديث.") and **not** a generic error ("Something went wrong" text absent); tapping it reloads the page. EN + AR. | `cgt-gate.spec.js`: each of the three steps × both codes → `#jcUpdate` visible with the EN text, no error text; one AR case with the AR text; tap → page reloads (navigation observed) | PASS: `cgt-gate.spec.js` row 7 (6 + 1 AR): banner text, no generic text on the page, join tap → reload; invite: token back on the URL, tap → reload → the invite question again |
| 8 | **Looks the same as the banner a deploy shows.** The banner raised by an out-of-date answer is the same element, text and style as the one `update.js` shows after a deploy mid-form. | Side-by-side screenshots `docs/qa/cgt/banner-{en,ar}-deploy-vs-outdated.png` (left: deploy path, right: `APP_OUTDATED` on the join step), looked at | PASS: both images looked at (same element, text, style, position; AR rtl); `cgt-gate.spec.js` row 8 also asserts the two banners' text, style, tag and parent are equal, EN + AR |
| 9 | **The staged rollout is written where the applier reads it.** Migration 1's header says it is safe on its own and comes first; migration 2's header says: apply only after the app that calls the `_v2` RPCs is live on commons.ae and at least 10 minutes have passed (one update cycle = two 2-minute polls, plus margin), and gives the rollback for each. | Both migration headers read; `CGT-shared-changes.md` carries the same order for the architecture / ROADMAP notes | PASS: CGT-a header "Safe to apply on its own, and FIRST" + STAGED ROLLOUT; CGT-b header "APPLY ONLY AFTER (a)… (b)… (c) at least 10 minutes" + rollback for each; `CGT-shared-changes.md` "Apply order at integration" |
| 10 | **Nothing else breaks.** Sign-up, sign-in, join retry, wrong community, Stay in the loop, metrics join source, claim → pin, invite, accessibility and strings parity still pass; no protected file is changed (protected-file edits are written up in `docs/plans/CGT-shared-changes.md` instead). | `account.spec.js`, `home.spec.js`, `ahs-signup.spec.js`, `metrics.spec.js`, `cns-consent.spec.js`, `a11y.spec.js`, `strings-parity.spec.js` pass (Chromium mobile); `git diff origin/main --stat -- <protected files>` empty | PASS: full Chromium mobile suite 1374 passed locally (incl. every named spec); `git diff origin/main --stat` on the protected-file list: empty |
| 11 | Post-merge: **live after the staged applies**, a signed-in call to `jc_join` answers `APP_OUTDATED`, and joining through commons.ae with the box ticked works (main session, at integration). | Live RPC probe + one join on commons.ae, recorded in the PR after integration | |

Decided (Claude): **old RPCs refuse with `APP_OUTDATED` (body replaced, same signature, grant kept), not revoke.**
Revoking execute makes PostgREST answer "permission denied", which every page shows as the generic error and which
looks the same as a real permission bug; a distinct raised code is what the page can map to the update banner.
Checking consent inside the old RPCs is not done (Zeeshan prefers refusal): one gated path, one place to maintain.
Decided (Claude): **the gated RPCs are `jc_join_v2`, `jc_home_claim_v2`, `jc_invite_accept_v2`** (the `jc_hit_v2`
precedent), same arguments and results as the originals. Migration 1 (`20261219200000_cgt_a_gated_rpcs.sql`): the
`_v2` RPCs check consent and then call the untouched originals. Migration 2 (`20261219210000_cgt_b_old_rpcs_refuse.sql`):
moves each original body unchanged into `jc_private` (`alter function … rename` + `set schema`, so no body is copied
by hand), points the `_v2` RPCs at it, and recreates the public originals with the same signature as one-line
`APP_OUTDATED` refusals. Versions: the next free after every reserved one (CNS `20261219100000`); no batch table row
existed for this lane.
Decided (Claude): **"current" = the newest listed version for the kind** (`jc_legal_versions`, by `published` then
`version`). A version bump is then: list the new row and ship the page constant together; a page still holding the old
constant gets `CONSENT_REQUIRED`, which is why the page treats `CONSENT_REQUIRED` like `APP_OUTDATED` (reload gets the
new constant). The page always records before calling, so `CONSENT_REQUIRED` cannot mean "not ticked".
Decided (Claude): **record, then call, as two requests (no combined RPC).** The record commits before the gated call
runs; a failure between them leaves a harmless consent row (idempotent) and no membership. The create-account path
already has a session before recording (sign-up returns one: email confirmation is off).
Decided (Claude): **the banner is `update.js`'s own**, exposed as one function the page calls; no new strings (the
existing `update_ready` key, EN + AR). Stale tabs running the *old* page can't know the new code: they see the generic
error once, and their own `update.js` shows the banner within one update cycle; migration 2 waits that cycle out
(row 9), so this window is only a tab kept open across both the deploy and the wait. Accepted pre-launch.
Decided (Claude): **the SQL suite keeps its ~450 calls to the old names** (57 slices): `build_dryrun.sh` adds one
test-only file right after the migrations that, when `jc_join_v2` exists, creates a rolled-back schema of three
same-named wrappers that record the current consent for the caller and call the `_v2` RPC, and puts it first on the
search path. Rewriting every slice is churn with no added proof; the gate itself is tested only by `s68`, which calls
`public.*` names explicitly so the wrappers never hide it.
Decided (Claude): **no catch-up screen, no lock-out work**: the gate applies only to the three gated calls (row 4);
existing tester accounts are not a driver (the e2e community is removed before launch).
Note 2026-12-19 (intent check finding, not a change to any row): the second and third bullets under "Zeeshan's words"
are the main session's relay of its own answer to his question "what can we do to mitigate cached pages?", not his
recorded words. The refusal (not revoke, not a consent check in the old RPCs), the staged rollout and the banner
mapping are Claude's proposal; his recorded words are the ROADMAP line and the 2026-12-19 message about the e2e
community and cached pages.
