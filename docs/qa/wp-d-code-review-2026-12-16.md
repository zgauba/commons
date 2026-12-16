# WP-d code review — 2026-12-16

Reviewer: `code-reviewer` agent, static read of `git diff origin/main...HEAD` at `28da7ea` (migration, s60 slice, contract,
saved DB / security reviews, `WP-d-shared-changes.md` entries 1–5 against the current files).
Verdict: **APPROVE. 0 Critical, 0 High, 1 Medium, 3 Low.** `CODE-REVIEW: critical=0 high=0 head=28da7ea`

| # | Sev | Finding | Disposition |
|---|---|---|---|
| M1 | Medium | Shared-changes entry 3 (remove "Event notifications start soon.") would break `tests/e2e/specs/push.spec.js:109` and `:178`, which assert that text | **Fixed** in `f4cb683`: entry 3 now carries both spec edits (`toHaveCount(0)` on `#pushSec p.help:not(#pushState)`); contract #13 proof re-agreed (tighter) |
| L1 | Low | Contract row 3 / Decided line still said 90–150 minutes after the window became 90–160 | **Fixed**: `Re-agreed (self)` line under the table (tighter) |
| L2 | Low | Entry 4c must replace only its fragment of `docs/architecture.md:107` | **Fixed**: entry says the trailing "Re-read 2026-11-28 …" text stays |
| L3 | Low | Entry 4b's 70 → 72 jump looks like a typo | **Fixed**: entry notes WP-c's closeout skipped line 48 |

Checked sound (reviewer): `admin.js` renders the organizer-written title through `esc(noticeHead(n))`; a title-less
`push_failed` falls back to `adm_h_n_event` (EN + AR exist); every before-anchor in entries 1–5 matches the current file;
no bug in the migration beyond the two saved reviews; s60 assertions are specific (none tautological); no keys, codes or
resident data in the diff.

## Evaluator

Round 1 (final), HEAD `713fc4b`, contract `b0910bf7`: **NOT READY**. PASS 0 · FAIL 3 · DEFERRED 3 · HUMAN 9.
- Rows 1, 2, 4–8, 6b and 12 are HUMAN. Every s60 / suite proof runs against the live JubailCommons database, which the evaluator may not touch. The builder ran them: dry run with the migration 1427 + 1936, then live after apply 1427 + 1936 twice.
- Row 3 FAILED because its Check names an event "160 minutes later" as excluded, but the slice tested 170. **Fixed:** an exact-160-minute event was added to E31, and the live suite passes again (1427 + 1936).
- Row 11 FAILED: not READY, and no merge-check verdict.
- The intent check FAILED with `no intent check`. Three intent rounds all came back FIX; the last asked for rows 12 and 13, which were added. The 3-round cap was reached, so the contract goes to Zeeshan.
- Rows 9, 10 and 13 are DEFERRED (post-merge).

The merge stays on hold for Zeeshan (coordinating session). No further evaluator round was run: the HUMAN rows and the intent check can only be cleared by Zeeshan.

## Evaluator disputes
None.
