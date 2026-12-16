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
