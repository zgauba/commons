# FRM-a — review (2026-12-23)

**Scope:** the 13 resident first-run empty screens (`docs/plans/FRM-a-contract.md`): the shared `jcEmptyHtml` (FRM
block at the end of `commons/assets/api.js`), the pack `commons/assets/strings/frm.js` (EN + AR, loaded on every page
after `strings/evl.js`), the empty states in Events, Bookings, Marketplace (+ Borrow), Pets, Community Cats and The
Community, four new first-step buttons (`#bkBook` Book a Place, `#ptAddList` Add a Pet, `#cmPin` Pin My Home / `#cmClaim`
Claim My Home, `#mkBSee` See What's to Borrow). **Tier: screen logic** (no SQL, no RPC, no PII). Protected-file changes
other than the FRM block: `docs/plans/FRM-a-shared-changes.md` S1–S8.

Reviewers: `code-reviewer` (70e49a4; re-review of the round-1 fixes at dcbf177), `evaluator` (round 1 at 70e49a4: NOT READY, 4 FAIL; round 2 at dcbf177: PASS 6, HUMAN 2, FAIL 0).

## Findings and dispositions

| # | Reviewer | Severity | Finding | Disposition |
|---|---|---|---|---|
| CR-N1 | code | Note | Old keys still in the packs | **By design**: deletions are S2–S7 in the shared-changes file, applied at integration; `ca_cats_none` kept (S8) |
| EV1-1 | evaluator r1 | row 1 FAIL | Empty For Sale / Borrow: the Post button sat above the line, at the top of the tab | **Fixed** (c4756a8): on an empty tab the button is drawn in the `.row` under the line (`#mkPost`, moved, one copy); the loop asserts it |
| EV1-2 | evaluator r1 | row 2 FAIL | ai-tells-check not recorded; `frm_cm` (pinned member) gave no first step | **Fixed**: recorded below; `frm_cm` now ends "Tell your neighbours about Commons so theirs appear too."; a member with no home gets `frm_cm_claim` + Claim My Home |
| EV1-3 | evaluator r1 | row 3 FAIL | No home + Borrow on: My Listings still drew My Borrowed with the new See What's to Borrow button | **Fixed** (c4756a8): no home → no My Borrowed section (the Claim My Home screen is the step); spec asserts `#mkBSee` and `#mkBMineHead` absent |
| EV1-4 | evaluator r1 | row 5 FAIL | Bookings → My Bookings and the Pets list: button touched the line (0px; reference 12px) | **Fixed** (c4756a8): `jcEmptyHtml` wraps line + row in `.jcstack` (12px gap) so it holds inside non-stack wrappers; the loop asserts a 12px gap for every state with a button |
| EV1-5 | evaluator r1 | row 5 note | Several states use a ghost button where the reference is filled | **Kept, recorded in `design.md`**: the reused buttons (Request an Event, Ask for a Place, Suggest Info, Report a Stray Cat) keep their existing ghost style; the new See What's to Borrow is ghost because My Listings already has a filled Post a Listing below it (one primary action per screen, design.md "No home yet"). Every new button on a screen with no other primary is filled |
| EV1-6 | evaluator r1 | rows 3, 8 HUMAN | Re-agreed rows are weaker | **For Zeeshan** (see "Left for Zeeshan") |
| CR2-L1 | code r2 | Low | No home → My Listings no longer shows the My Borrowed section | **Intended** (row 3: no new button for a member with no home; a member with no home has no loans) |
| EV2-1 | evaluator r2 | rows 3, 8 HUMAN | #3: the Borrow label stays "Lend Something", and The Community gives a member with no home a Claim My Home button (`#cmClaim`, the app's existing no-home button, to `../home/`); the first #3 re-agreement line is superseded by the third. #8: `ca_cats_none` kept | **For Zeeshan** to accept; nothing else open |

## Copy: ai-tells-check (EN)

Result: **clean, 0 fixes.** Counts: em dashes 0; contrast constructions ("not X, Y") 0; sentences of four words or fewer
0; AI-vocabulary hits 0. "show up here" repeats on purpose in every line: one consistent pattern, the one the Commons
home already uses (`hv2_fy_empty_m`). Each line is at most two sentences: what the screen is for, then the first step
naming its button (labels filled from the button's own key, so EN and AR always match the button).

## Tests

| Run | Where | Code | Result |
|---|---|---|---|
| `frm-empty.spec.js` (13 states × EN + AR, taps, no-home, pinned, reference) | local Chromium | 70e49a4 | 31 passed |
| 25 affected specs (evl, courts, community, marketplace ×4, pets, pets-v2, cats, cats-reports, events, events-audit, strings-parity, a11y, hlf-help, help, hlp-help, hlp-links, button-case, home-v2, section-names, fbr, modules, frm-empty) | local Chromium | 70e49a4 | 809 passed |
| 12 specs after the round-1 fixes | local Chromium | c4756a8 | 368 passed (note: another lane's WebKit run was going at the same time on this laptop; nothing failed) |
| the same 25 specs | Mac mini Chromium | c4756a8 | 810 passed |
| 39 specs (evaluator r2) | Mac mini Chromium | dcbf177 | 1182 passed |
| CI (14 checks: e2e ×2, e2e-webkit ×3, design-guard, repo-rules, plan-followed, review-saved, secret-scan, Pages) | GitHub | dcbf177 | all green |
| design guard (`tests/ci/design-guard.mjs`) | local | 70e49a4 | OK, no new baseline line |
| repo rules (`tests/ci/repo-rules.mjs`) | local | 70e49a4 | OK (R1–R9) |

## Screens

`docs/qa/frm-a/frm-NN-<state>-<en|ar>-vs-ref.png`: 26 side-by-sides at 390px (13 states × EN / AR), each next to the
reference Pets → My Pets with no home. Looked at: text style matches (`.help`), 12px line-to-button gap, filled `.btn`
for new buttons, no chips, RTL mirrored in Arabic.

## Left for Zeeshan
- Accept the weaker re-agreements: **#3** (the Borrow button keeps the existing label "Lend Something" rather than a new
  "Post Something to Lend"; a member with no home sees Claim My Home, on The Community as a button under the line; the
  first #3 line is superseded by the third and can be struck) and **#8** (`ca_cats_none` kept: `cats/reports.js` reads it).
- Review `docs/plans/FRM-a-shared-changes.md` S1–S8 for integration.

## Zeeshan's acceptance (2026-12-23)

Zeeshan, in session, verbatim: "accept FRM-a rows 3 and 8; merge zgauba/commons#187".
- Row 3: the Borrow button keeps the existing label "Lend Something" (`mk_b_post`) instead of a new "Post Something to
  Lend"; The Community gives a member with no home the existing Claim My Home button (`#cmClaim`). The first
  "Re-agreed … #3" line in the contract (contract line 36, "no new [button] is added") is superseded by the third #3 line
  and is struck here, not in the contract (editing it would change the contract's hash).
- Row 8: `ca_cats_none` kept (read by `commons/cats/reports.js:79`), listed as S8 in `FRM-a-shared-changes.md`.
The evaluator's round-2 NOT READY (PASS 6 / HUMAN 2 / FAIL 0) stands as recorded; the merge is on Zeeshan's typed word.

## Merge evidence
TIER: 2
EVALUATOR: NOT READY head=dcbf17787356bd5ce5eaf44e89091d68c9e0d43e contract=0125534f
CODE-REVIEW: critical=0 high=0 head=dcbf17787356bd5ce5eaf44e89091d68c9e0d43e
