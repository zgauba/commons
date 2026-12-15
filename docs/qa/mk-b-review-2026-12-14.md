# MK-b review — Marketplace (Buy & Sell) resident screens, 2026-12-14

Contract: `docs/plans/MK-b-contract.md` (intent check PASS, contract=ed6c4e85). Plan: `docs/plans/MK-plan.md`.
Tier 3 (a screen that collects PII: the WhatsApp number), so code review + security review on the number paths.

## What changed
- New page `commons/marketplace/` (index.html, marketplace.js, marketplace.css): Buy & Sell (type pills, category
  chips for used categories, title search, photo cards), Mine (check-in / ended cards from `jc_market_for_me`, my
  listings with their state), a listing's page (contact line + WhatsApp button, Report with reason, hint and who-sees
  line, owner actions), Post / Edit (12-category grid, price for sale only, up to 4 photos, required number with the
  disclosure under it, banned-items line).
- `blocks.js`: `jcWaPhone`, `jcWaChatHref` extracted from Cats (`report.js` `repPhone`, `reports.js` `rqDigits`; Cats
  now calls them, same output). `pet-photo.js`: `JC_PET_PHOTO_EARLY` (re-sign margin, default 300 = unchanged for
  Pets) and `opt.icon`; the Marketplace page signs for 300 s, re-signs at 240 s.
- `icons.js`: a dot-only shopping bag (`marketplace`), 8% dots, tight box (landing icon tests pass).
- `strings/mk.js`: every new key, EN + AR.
- `nav.js` MK block: the Marketplace bar destination.
- Shared changes **A1–A3 applied on this branch only so rows 1 and 5 can be tested** (see below); waiting for
  Zeeshan's review.
- Tests: `tests/e2e/specs/marketplace.spec.js` (18), `market-backend.js` (stub mirroring MK-a), 4 cases in
  `landing.spec.js` (home notice: check-in only, ended only, empty, flag off).

## Protected-file diff check (`git diff origin/main` on the protected list)
Only `api.js`, `nav.js`, `landing.js` changed (38 insertions, 8 deletions):
- `nav.js`: 1 line inside the MK block (destination) + A3 (comment lines 42–44, `jcRoleName` line 50).
- `api.js`: A1 (the two map lines).
- `landing.js`: A2 (a), (b), (c) exactly as written in `docs/plans/MK-shared-changes.md`.
- `backends.js`: **not touched.** Lane-rule finding for the coordinator: an `Object.assign(module.exports, …)` line
  inside backends.js's MK block runs *before* the shared `module.exports = { … }` line and is replaced by it, so a
  lane can't export from its block. MK's stub lives in its own file `tests/e2e/specs/market-backend.js` instead.
- No SQL changed (`git diff origin/main -- supabase tests/sql` is empty).

## Screens (docs/qa/mk-b/, 390 px, EN + AR; taken with a one-off SHOT_DIR test, removed afterwards: repo rule R9 bans skipped tests)
`mk-sell-*` vs `docs/design/pets-list.jpg` (same card grid, chips, search, bar); `mk-listing-*` vs `pet-stray.jpg` /
`pet-stray-ar.jpg` (hero photo beside the name, facts list, then actions; RTL mirrored); `mk-post-*` vs `pet-edit.jpg`
(one `.panel` form, Save at the bottom); `mk-mine-*` (amber `.notice.warn` cards, then the grid). One fix from looking:
two-line category buttons read as blobs as full pills → a 12 px radius on the module's grid only.

## Code review (code-reviewer, head 142f30c) — 0 critical, 0 high, 1 medium, 4 low → all actionable ones fixed
| # | Sev | Finding | Disposition |
|---|---|---|---|
| M1 | MEDIUM | A late `jc_market_for_me` redraw wiped the success message on Mine | Fixed: `loadMine` waits for both reads (`Promise.all`, for-me failure swallowed) and draws once; test "a slow for-you read never wipes the success message" |
| L1 | LOW | `backToList` fetched twice and could show a stale error | Fixed: errors cleared, load started before `show` |
| L2 | LOW | A Mine write's message lost if the tab changed mid-write | Fixed: `afterMine` says it directly when not on Mine |
| L3 | LOW | Borrow branches on the home page are inert (no strings) | Kept: they are shared change A2 as approved in the plan; inert until MK-d adds the `borrow` switch and its strings |
| L4 | LOW | Arabic-Indic digits refused for price / number | Fixed: mapped to 0–9 before checking; covered in the drafts test |
| L5 | LOW | No test for drafts across a language switch | Added: "drafts survive a language switch" (form, report) |

## Security review (security-reviewer, number paths) — 0 critical, 0 high, 0 medium, 3 low, 1 info
| # | Sev | Finding | Disposition |
|---|---|---|---|
| S1 | LOW | Client accepts any country code (`+00000000`) | Kept: matches the server's `jc_market_phone`; a stricter rule would be a DB change |
| S2 | LOW | `autocomplete="tel"` autofills the resident's own number | Kept: it is the number they mean to share, and the disclosure sits directly under the field |
| S3 | LOW | The 300 s override depends on script order | Covered: `marketplace.spec.js` "safe display" asserts every sign call asks for ≤ 300 s |
| S4 | INFO | Tapping WhatsApp hands the number to WhatsApp | Inherent, user-initiated, disclosed |
Clean: disclosure on both collecting screens; number only in memory / input values, never URL, storage or text;
href digits-only `https://wa.me/` set as an attribute with `encodeURIComponent` text; all resident text escaped; CSP
tight; Cats helpers byte-identical.

## Shared changes waiting for Zeeshan (exact before → after in `docs/plans/MK-shared-changes.md`)
A1 `api.js` 48–49 (`marketplace` in `JC_MOD_NAME` / `JC_MOD_TITLE`) · A2 `landing.js` (card note, `mkNote*` /
`loadMkNote`, `renderHub` keys) · A3 `nav.js` (comment, `jcRoleName`). Applied on this branch for testing only.

## Tests run
- `npx playwright test --project=mobile` full suite before the review: 970 passed, 1 failed (button-case: Title Case
  on new labels → fixed), 1 skipped; after fixes `marketplace` + `landing` + `button-case` + Cats + Pets +
  photo-viewer + strings-parity + a11y: all passed; full suite again after the review fixes: **973 passed, 1 skipped
  (screenshots on demand), 0 failed**.
- `design-guard`: OK, no new baseline line.

## Evaluator round 1 (head 12b9a2c) — NOT READY
Rows 1–6 PASS. Row 7 FAIL only because CI was still running. Row 8 FAIL: A1–A3 not yet reviewed by Zeeshan (expected;
HUMAN), SQL dry run needs the live database (no SQL changed). Outside the contract: `repo-rules` R9 (the skipped
screenshot test) → test removed; ~78 unrelated screenshots had landed in `docs/qa/mk-b/` from a SHOT_DIR run → removed.

## Evaluator round 2 (head e74e307) — NOT READY
Rows 1–6 PASS (45 tests re-run by the evaluator). Row 7 FAIL: the evaluator may only take its own pictures through
`.claude/app-check.json`, which has no Marketplace flow (a gate file, not changed by a lane), and the Pets reference
shots had been removed with the stray ones → the three Pets references are restored; **HUMAN: Zeeshan accepts or
rejects `docs/qa/mk-b/` (mk-* next to pets-list-photos / pet-page-photo / pet-edit-photo)**. Row 8 FAIL: main moved
(PV2b #56, PV2c #58) → **merged into the branch, clean, full local suite 987 passed**; A1–A3 still await Zeeshan's
review; the SQL dry run is HUMAN (no SQL changed on this branch).

## Zeeshan's decision (2026-12-15, question tool: "Accept + merge")
- Shared changes A1–A3 **approved** (recorded in `docs/plans/MK-shared-changes.md`).
- Screenshots `docs/qa/mk-b/` **accepted** (row 7's HUMAN item).
- Rows 7 and 8 accepted; #59 merged into main by the coordinator.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=e74e30739f12c0dc49869c0d3140fc0631927467 contract=ed6c4e85
CODE-REVIEW: critical=0 high=0 head=142f30c4956d3b24c80f2fa0b9a6e457b7088aab
