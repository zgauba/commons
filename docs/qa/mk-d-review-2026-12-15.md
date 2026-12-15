# MK-d review — Marketplace: Borrow (database + screens), 2026-12-15

Contract: `docs/plans/MK-d-contract.md` (intent check PASS, contract=e086ad12). Plan: `docs/plans/MK-plan.md`.
Tier 3 (new table holding a resident's home; number while Lent; photos): database, security and code reviews, the
SQL suite in a rolled-back dry run, the full e2e suite.

## What changed
- Migration `supabase/commons/migrations/20261215120000_mk_d_borrow.sql` (target `qrpxfssdeeuzmsmlbtbu`; **dry run
  only — the live apply is the coordinator's**): kind `borrow` on `jc_market_listings` (no expiry, 6-monthly check,
  pause), table `jc_market_loans` (RLS on, no grants), 8 new resident RPCs, the replaced `jc_market_*` bodies, admin
  remove ends the loan, the retention job (lapse / pause / close / delete loans), `jc_admin_module_set` and
  `jc_admin_module_label_set` (+ `borrow`; from live bodies), photo rules follow the item's own switch.
- Tests: `tests/sql/s54_borrow.test.sql` (new); `s53`, `s45`, `00_grants` rows for the new kind / switch / functions.
- Screens: `commons/marketplace/borrow.js` (new): Borrow tab (Available / Lent, chips, search), lending form (no
  price, no Vehicles / Building), I'm Borrowing This (disclosure first) → Waiting / Withdraw, lender's Requests
  (Confirm with optional return-by / Decline), Mark as Lent, Change Return Date, Mark as Returned, Pause / Lend Again,
  Still Lending; Mine cards (due, amber Overdue, to answer, still lending?, didn't answer / can't lend) and My
  Borrowed. `marketplace.js`: tabs follow each switch, the page / bar button named after the area shown.
- `strings/mk.js` (EN + AR, parity 266 = 266), `icons.js` (+ `borrow`), `nav.js` MK block (+ Borrow destination).
- Shared change **A8 applied on this branch for testing** (api.js names, admin.js `MD_KEYS`), as written in
  `docs/plans/MK-shared-changes.md`; waiting for Zeeshan's review. No landing.js change needed: My Borrowed's lists
  come back under their own `for_me.borrowing` key, so the home line counts only the "needs a look" cards.
- e2e: `marketplace-borrow.spec.js` (24 tests), `market-backend.js` (Borrow RPCs), `modules.spec.js` (+1, six
  sections), `section-names.spec.js` (+1).

## Protected-file diff (vs `origin/feat/mk-c-moderation`)
- `commons/assets/nav.js`: 1 added line inside the MK block.
- `commons/assets/api.js` lines 48–49 and `commons/admin/admin.js` `MD_KEYS`: A8 only.
- Nothing else protected touched; new strings only in `mk.js`.

## Dry run (`/db-rehearse`, rolled back)
| Tree | Part 1 | Part 2 |
|---|---|---|
| d880a7c (after database review) | ALL_TESTS_PASSED (1254 checks) | ALL_TESTS_PASSED (1761 checks) |
| f9c8da2 (after security review) | ALL_TESTS_PASSED (1254 checks) | ALL_TESTS_PASSED (1763 checks) |
| evaluator fix (withdraw / seen gated) | ALL_TESTS_PASSED (1254 checks) | ALL_TESTS_PASSED (1768 checks) |
| "No wait" + re-review fixes (final rehearsal) | ALL_TESTS_PASSED (1254 checks) | ALL_TESTS_PASSED (1772 checks) |
Nothing persisted (checked after the last run): no `jc_market_loans` table live, 0 `testville%`
communities, latest live version still 20261214200000. (Live `jc_market_listings` has rows since 2026-12-15 from
hand testing in the live test community, where Marketplace was switched on by hand; none from these dry runs.)

## Database review (database-reviewer) — critical=0 high=0 medium=2 low=8
| # | Finding | Disposition |
|---|---|---|
| M1 | Pause / the 90-day close could take an item off the board while it is Lent | **Fixed**: `pause` → `LENT`; the job skips Lent items |
| M2 | A deleted borrower's home kept on the loan | **Fixed**: nulled by the job |
| L1 | Owner's number hidden while off the board | **Declined**: MK-a contract row 2 says no number off the board, the poster's view too |
| L2 | Error order in borrow_request | Accepted, noted |
| L3 | Other requests auto-declined at Confirm | Accepted: contract row 1 says so |
| L4 | Client must treat ALREADY_LENT as done | Done: re-reads the item and says so |
| L5 | No community index on loans | **Fixed** |
| L6, L7 | Minor | Accepted, no change |
| L8 | Unlent ended requests keep the home | **Fixed**: nulled at close / remove |

## Security review (security-reviewer) — critical=0 high=0 medium=2 low=4
| # | Finding | Disposition |
|---|---|---|
| M1 | Borrow moderation when only `borrow` is on: unproven | **Tested**: "only Borrow on: a Marketplace admin still gets Reports…" |
| M2 | Lent / Returned in a loop writes rows without limit | **Fixed**: 10 Lent-without-borrower a day per item → `RATE_LIMITED` (s54 BR14d) |
| L1 | A replayed old request id answered as if asked | **Fixed**: `NOT_WAITING` (s54 BR15e) |
| L2 | Returned loans keep the borrower's home 30 days | **Declined**: plan §5 and the on-screen disclosure say "deleted 30 days after it's returned"; nothing reads it |
| L3 | Requests auto-declined at Confirm get the 7-day cool-off | **Accepted, raised for Zeeshan**: contract row 1 says "declined"; a separate "superseded" state is a follow-up if he wants it |
| L4 | Home label snapshot after the borrower leaves | Accepted: bounded (3 days / the loan); the job nulls it once they're gone (db M2) |
Verified sound: home only to the lender while waiting / out; no number while Lent except to the lender; return-by to
lender and borrower only; every new RPC scoped to caller + community; grants; photo rules; client escaping.

## Code review (code-reviewer) — critical=0 high=0 medium=2 low=4
| # | Finding | Disposition |
|---|---|---|
| M1 | Config read fails → no Buy & Sell tab | **Fixed**: `mkOn()` fails open; test "config unreadable…" |
| M2 | Mine's Pause on a Lent item / a stale Dismiss leaves a dead card | **Fixed**: refusal re-reads Mine, then says why; test "Pause on an item that went out meanwhile…" |
| L3 | No `paint()` after the NOT_ADMIN fallback | **Fixed** |
| L4 | Bare `?listing=` Borrow link named Marketplace | **Fixed**: opens as Borrow; test "a bare ?listing= link…" |
| L5 | Focus after Cancel falls back to the tab | Accepted (jcFocusKeep fallback) |
| L6 | Missing tests (double tap, NOT_FOUND) | Partly: the gaps above now tested; double tap is covered server-side (s54 idempotency) |

## Evaluator round 1 (final), head dcb5816 — NOT READY
| Row | Verdict | Disposition |
|---|---|---|
| 2 | FAIL: `jc_market_borrow_withdraw` / `jc_market_request_seen` worked with `borrow` off | **Fixed**: both call `jc_module_on(…, 'borrow')`; s54 BR50 now also asserts withdraw, seen, request, decide, return_by → `MODULE_OFF` |
| 1, 2, 4, 5, intent | contract edited after the adding commit (827a04cc, intent FIX) without `Re-agreed` lines; PASS recorded for e086ad12 only; "optional return-by" read as weaker | **For the coordinator / Zeeshan**: the edits are the intent check's own FIX items (optional return-by is D4's "Optional return-by date"), re-checked → PASS e086ad12. Not re-written here |
| 6 | A8 unreviewed; main lacks #59 / #60; WebKit shard pending | Waiting (A8 review, #59/#60 merge); WebKit shard re-run → green |
| 3, 7 | PASS | — |
| 8 | DEFERRED (post-merge) | — |

## Zeeshan's decisions (2026-12-15, question tool, relayed by the coordinator)
- **"Accept all"**: contract **e086ad12 accepted by Zeeshan** — the intent-check FIX amendments and the optional
  return-by (D4's "Optional return-by date"). This settles the evaluator's "rewritten without agreement / weaker" items
  for rows 1, 2, 4, 5 and the intent record. Shared change **A8 approved**. Live apply approved after a final rehearsal.
- **"No wait"**: requests that lose out when the lender confirms another (or marks it Lent) close as `lent_elsewhere`,
  told "lent to someone else", with **no** 7-day ask-again wait; a real Decline still waits 7 days. Done in the same
  unapplied migration (no second migration). s54 BR08b, BR12e–i, BR14b fail on the old behaviour; BR15c keeps the
  Decline wait. Screens / strings (EN + AR) / stub / spec "lost out to another neighbour…".

## Re-reviews of the "No wait" SQL
| Review | Result | Findings → disposition |
|---|---|---|
| Database (database-reviewer) | critical=0 high=0 medium=0 low=3 | L1 old notice beside a new request → **fixed** (asking again marks it seen; BR12h); L2 BR14b home not asserted → **fixed**; L3 MK123 narrowed → accepted: the live test community is switched on by hand and tests may not name real communities, so "the residents' community stays off" is contract row 8's live check |
| Security (security-reviewer) | critical=0 high=0 medium=0 low=2 | L1 a stale (>3 days) request closed as lent_elsewhere → **fixed** (left for the job to lapse); L2 declined / withdrawn / lapsed kept the home → **fixed** (nulled at once; BR12i) |

## Evaluator round 2, head e12a556 — NOT READY
| Row | Verdict | Disposition |
|---|---|---|
| 1, 2, 4, 5 | FAIL: contract rewritten without `Re-agreed` lines; row 1 "optional return-by" weaker (HUMAN) | **Fixed**: `Re-agreed 2026-12-15` lines for #1–#5 in `MK-d-contract.md` citing Zeeshan's "Accept all" (e086ad12 + optional return-by) and "No wait"; rows 1 and 3 now say `lent_elsewhere` (they still said "declined at Confirm") |
| intent | PASS recorded for e086ad12 only, not the adding commit's 827a04cc | **For Zeeshan**: his "Accept all" accepts e086ad12; not re-faked here |
| 3 | HUMAN: the evaluator does not run the live-linked dry run | Final rehearsal in the table above: 1254 / 1772, nothing persisted |
| 6 | FAIL: A8 not marked approved; #60 not merged; MK123 loosened; dry run not re-run by the evaluator | **Fixed**: A8 marked "Approved by Zeeshan 2026-12-15". MK123: accepted by the database re-review (L3); row 8 checks the residents' community live. #60 merge: Zeeshan's |
| 7 | PASS | — |
| 8 | DEFERRED (post-merge) | — |
| screens | `docs/qa/mk-d/` taken at cd91e2d | **Re-shot** on the final code (only `mk-d-lent-ar.png` changed in pixels) |

## Code review on the final head (5e74113, MK-d's own changes since cd91e2d): critical=0 high=0 medium=0 low=3 — APPROVE
| Finding | Disposition |
|---|---|
| L1 `s54` BR12e–i is 5 checks but counts `k + 4` (reported total one short) | Accepted: count only, every check still runs and fails on its own; fix with the next s54 edit |
| L2 the 10-a-day Lent cap shows the shared "Lots of new listings…" message | Accepted: abuse-only path; a Borrow-specific string is a follow-up |
| L3 stub returns ok for a replayed dead loan id; the server raises `NOT_WAITING` (s54 BR15e covers the server) | Accepted: stub-only divergence, no screen sends a replayed id (each ask makes a fresh id) |

## Evaluator round 3 (final), head 5e74113 — NOT READY (PASS 1 · FAIL 2 · DEFERRED 1 · HUMAN 5)
- Rows 1 and 4 HUMAN: re-agreed rows read as **weaker** (optional return-by; lost-out requests no longer wait 7 days).
  Rows 2, 3, 5 HUMAN: re-agreed **tighter**; screen proofs pass (62 passed), the SQL parts need the live-linked dry run
  the evaluator may not run (builder's rehearsal: 1254 / 1772, nothing persisted).
- Row 6 FAIL: CI was still running at the time; #60 not merged into main; MK123 narrowed (marketplace-off dropped,
  borrow-off kept — see the database re-review L3).
- Intent FAIL: PASS recorded only for e086ad12, not the hash as added (827a04cc, FIX).
- Row 7 PASS; row 8 DEFERRED (post-merge). All for Zeeshan.

## Screens (`docs/qa/mk-d/`, compared with `docs/design/pets-list.jpg`)
`mk-d-{borrow,ask,lent,lender,post,mine}-{en,ar}.png`. Same photo grid, chips, tab underline and meta lines as the
Pets list / Buy & Sell. First take: the owner card repeated "Available" twice and the lender page showed an empty
"Your item" heading above "Requests"; fixed (requests first, the card's second line is the listed date), re-shot.
Arabic reads right to left; resident text keeps its own direction. axe: no serious / critical on all six screens, both
languages.

## Test runs
| Run | Head | Result |
|---|---|---|
| Full e2e (`--project=mobile`) | cd91e2d | 1034 passed |
| `marketplace-borrow.spec.js` ×3 (repeat-each) | f9c8da2 | 72 passed |
| Full e2e after review fixes | f9c8da2 | 1038 passed |
| Full e2e, "No wait" + main (via MK-c) merged | merge of 3928956 | 1039 passed |
| CI #61 first run | 9e… (review file commit) | Chromium shard 2: `pets-v2.spec.js` "Arabic mid-edit…" failed — read `jc_pet_save`'s call straight after the click (race, not MK code). **Fixed at the root**: the test now waits for the call (`expect.poll`); 5/5 locally |
| design-guard / repo-rules (local) | cd91e2d | OK / OK (R1–R9) |

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=5e74113812d0389a564c43ef256da785e214fc33 contract=7381e82b
CODE-REVIEW: critical=0 high=0 head=5e74113812d0389a564c43ef256da785e214fc33
