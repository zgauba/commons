# MK-c review — Marketplace moderation (Reports tab) + Organizer Tools wiring, 2026-12-14

Contract: `docs/plans/MK-c-contract.md` (intent check PASS, contract=3de010e6). Plan: `docs/plans/MK-plan.md`.
Tier 3 (admin screen showing poster PII: name, masked email, home), so code review + security review on the PII and
number paths. No SQL changed: MK-c uses MK-a's live RPCs (`jc_admin_market_queue` / `_hide` / `_unhide` / `_remove` /
`_dismiss`).

## What changed
- `commons/marketplace/moderation.js` (new): the Reports tab for Marketplace admins + community admins (display gate
  only; the server checks `jc_assert_admin('marketplace')`). Reported · Hidden filter; each card shows photo, title,
  price · category, report count by reason, reporters' notes, "Posted by" name · masked email · home; Hide (reason),
  Show Again, Keep It Up, Remove (reason + confirm). Small card actions are `.acts` > `.mini` (the Cats reports
  queue's pattern).
- `marketplace.js`: the third tab, `?tab=reports` falls back to Buy & Sell for anyone else; `index.html` loads
  `moderation.js`; `marketplace.css`: the card's photo + text block (`.mkrq*`).
- `strings/mk.js`: `mk_tab_reports`, `mk_rq_*`, `adm_log_market_*` (EN + AR).
- Organizer Tools (`admin.js` MK block): the four log actions in words.
- Shared changes **A4, A5, A7 applied on this branch** (row 2 can't be tested without them), exactly as written in
  `docs/plans/MK-shared-changes.md`: A4 `adShown` (Marketplace admins listed while Marketplace or Borrow is on, or
  held); A5 `adm_ad_can_marketplace` EN + AR; A7 `scopeName` + `mnKeys()` + `MD_KEYS`. Waiting for Zeeshan's review.
- Tests: `marketplace-moderation.spec.js` (18), `market-backend.js` (the five admin RPCs, mirroring MK-a's checks),
  `modules.spec.js` (+2, five sections), `section-names.spec.js` (+2), `admin-admins.spec.js` (+2 Marketplace-on /
  Borrow-only).

## Protected-file diff (`git diff origin/feat/mk-b-screens -- <protected>`)
- `commons/admin/admin.js`: 2 added lines inside the MK block (`LOG_KEYS`) + A4 + A7.
- `commons/assets/strings/admin.js`: A5 only (2 lines).
- No other protected file touched. Strings otherwise only in `mk.js` (lane-owned).

## Screens (`docs/qa/mk-c/`, compared with `docs/design/admin.jpg`)
`mk-reports-{en,ar}.png`, `mk-remove-{en,ar}.png`. First take had full-width `.btn` actions ("Keep It Up" wrapping
onto two lines), unlike the reference's compact card buttons; changed to `.acts` > `.mini`, re-shot. Card, chips with
counts, tab underline and meta line match the Organizer list card. AR reads right to left; listing text keeps its own
direction (`dir="auto"`).

## Test runs
| Run | Head | Result |
|---|---|---|
| Full e2e (`--project=mobile`) | c744ce7 | 1008 passed |
| Full e2e after review fixes | 59d96a6 | 1011 passed |
| Review-fix tests on the pre-fix code | c744ce7 code + new spec | 4 failed (as they should) |
| design-guard / repo-rules | 59d96a6 | OK / OK (R1–R9) |
| SQL suite, rolled-back dry run against JubailCommons `qrpxfssdeeuzmsmlbtbu` (live schema, no migration) | 59d96a6 | part 1 `ALL_TESTS_PASSED (1190 checks)`, part 2 `ALL_TESTS_PASSED (1653 checks)`; nothing persisted (listings 0, reports 0, extra communities 0) |

## Code review (code-reviewer, head c744ce7): critical=0 high=1 medium=3 low=4
| # | Finding | Disposition |
|---|---|---|
| H1 | One `rq.seq` for both filters: switching filter while a read is out dropped it, leaving "Working…" for good | **Fixed** 59d96a6: one sequence per filter (`rq.seq[which]`), `rqReset()` invalidates all. Test "switching filters while a queue read is still out…" (fails on old code) |
| M2 | `rqFail` left a stale row after NOT_OPEN / NOT_FOUND / NOT_HIDDEN | **Fixed**: those codes re-read the queue and say why. Test "a refused write that means the queue moved…" |
| M3 | Queue never refreshed on coming back to Reports; Buy & Sell kept a hidden / removed listing | **Fixed**: entering Reports resets the queue; a write sets `items = null`. Test "coming back to Reports reads the queue again…" |
| M4 | Success said even when the re-read failed | **Fixed**: both said, as an error, with Retry. Test "a write that lands but whose queue re-read fails says both" |
| L5 | XSS clean | No action |
| L6 | Design system OK | No action |
| L7 | Test gaps (race, mid-session NOT_ADMIN, tab click while busy) | Race covered (H1). NOT_ADMIN mid-session and busy tab clicks: accepted, simple guarded paths |
| L8 | `mk_rq_hidden_auto` hard-codes "3 homes" | Accepted: matches MK-a (migration line 427); change both together if the threshold moves |

Re-review of the fixes (code-reviewer, delta c744ce7..59d96a6, head 8d71173): H1, M2, M3, M4 fixed, no regressions;
two non-blocking nits (MODULE_OFF leaves the list `null` while the view switches to "off"; `items = null` set while on
Reports, read only by Buy & Sell). **critical=0 high=0.**

## Security review (security-reviewer, head c744ce7): critical=0 high=0 medium=0 low=2
PASS on all five: the queue never carries the reporter or the number (`jc_market_card(l,false)` + listed fields; the
client has no number path); after Remove the contact is null (table check), photos retired, reports resolved, client
caches cleared; server enforces every call (`jc_assert_admin`, community filter, grants authenticated only); all text
escaped; no secrets.
| # | Finding | Disposition |
|---|---|---|
| L1 | A reporter's free-text note can identify them ("I live next door") | Accepted: admin-only, structural rule holds; noted for Zeeshan (optional hint under the report note field, MK-b screen) |
| L2 | Retired photos stay reachable via an already-signed URL until it expires / the nightly purge | Accepted: MK-a design; Marketplace signs for 300 s (MK-b) |

## Evaluator
- Round 1 (head c05fa65): NOT READY. Rows 3 and 5 PASS. Row 1 FAIL: no test asserted a queue card's photo. Row 2
  FAIL: no test of an open invite link alone keeping "Marketplace admins" listed. Row 4 FAIL: Zeeshan's review of
  A4/A5/A7 not yet recorded, #59 not merged, SQL dry run only in this file.
- Fixed: the queue test now asserts the signed photo (and the bag tile when there is none); new admin-admins test
  "an open invite link alone keeps the box listed" (fails when `held` ignores links, checked).
- Round 2 (final, head 47a7ec9): NOT READY. Rows 1, 2, 3, 5 PASS (photo and open-link gaps closed). Row 4 FAIL only on
  the human / merge steps: Zeeshan's review of A4/A5/A7 not yet recorded, #59 not merged, SQL dry-run log to accept.
- Round 3 (final, head 4ade545, after main + #59 merged in and the approvals recorded): NOT READY. Rows 1, 2, 3, 5
  PASS; row 4 HUMAN on the SQL suite only: this branch's `tests/sql` equals main's, and a fresh dry run today fails
  `MK123` because the live test community has Marketplace switched on by hand (not by a migration). `MK123` is
  narrowed in #61 (MK-d), whose final rehearsal passes both parts (1254 / 1772). For Zeeshan to accept.

## Zeeshan's decision (2026-12-15, question tool: "Accept + merge")
- Shared changes A4, A5 and A7 **approved** (recorded in `docs/plans/MK-shared-changes.md`); row 4 accepted.
- #59 merged into main; `origin/main` merged into this branch (no force-push).

## Code review on the final head (3928956, after main + #59 merged in): critical=0 high=0 medium=0 low=0
No conflict damage from the merge (no markers; moderation.js's 18 outside names all defined; nothing declared twice;
admin.js shared lines A4/A5/A7 and the MK block in order). APPROVE.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=4ade54588926cbd21150f5fdd5766535be131e4a contract=3de010e6
CODE-REVIEW: critical=0 high=0 head=3928956be49bb64debcbbb75b35b62f4a12a7efb
