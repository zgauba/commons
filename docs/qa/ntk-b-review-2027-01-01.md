# NTK-b review: notification totals, app part (2027-01-01)

Scope: `git diff 3857336e..525c8850`. `code-reviewer`: approve. Critical 0, High 0, Medium 0. Contract rows 9 to 14, 21, 22 and 5a (app half): all FOLLOWED. Names, answer shape and the mark's format match the database (NTK-a) and the sender (NTK-c).
Tests, local, both browsers: 607 passed, 0 failed (metrics, push, update, shell, strings-parity, blk-wait, mco); after the last Arabic fix `metrics` and `strings-parity` again: 74 passed. 23 faults planted, all caught. Full suite: GitHub.
Pictures: `docs/qa/ntk/`, EN and AR at 320 and 375, next to Modules.

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | Low | When the open page doesn't answer within half a second, a tap on the page already open can add one Back step | **Accepted**: rare; the fix is in `sw.js`, which the plan leaves alone |
| 2 | Low | A tap that lands on the name or consent screen can send the report twice | **Accepted**: the database counts a mark once |
| 3 | Low | A community missing from the answer reads "Nothing sent in 28 days" | **Accepted**: the database always returns every community (`s101` T81) |
| 4 | Test gap | Account page, older answer after Refresh, escaping of names in the new part | **Accepted**: read as correct by the reviewer; the shared `row()` and `esc()` do the escaping |

Found while building, already so before this change: signed out, a tap on a Marketplace or Borrow notification ends on the home after sign-in, not on the listing (`jcSafeNext` has no entry for it). Goes on the roadmap as its own small change.

## After the review: the report as tables (Zeeshan 2027-01-01)
Asked: "Make sure the notification report is easy to read -- headings, bullets, bold etc..." and "Tables even". Each community is a heading with a table; the explanation is two bullets; the words of the two numbers moved to column headings. New test: at 320 px, with four-digit numbers, each number and heading stays on one line and nothing scrolls sideways (EN, AR). It failed on the first design, which broke numbers in two. `metrics` and `strings-parity` with the pictures: 90 passed, both browsers. Pictures taken again and looked at.
Second review, head `ec302d27`: approve, 0 critical, 0 high. One new Low: the group headings named no column group; **fixed** (`colgroup`).

## The hosting companies' request logs (contract row 19), read 2027-01-01
| Company | What its own pages say | Source |
|---|---|---|
| Supabase | API and database logs: Free 1 day, Pro 7, Team 28, Enterprise 90. A logged request can hold path, IP address, country, browser, and can be searched by the signed-in account's ID | supabase.com/pricing; docs: observability/log-field-reference, observability/logs |
| Cloudflare | Sampled request records: at least 31 days on every plan, with the visitor's IP address | developers.cloudflare.com/analytics/graphql-api: limits, migration-guides/deprecated-graphql-names |

The end of the tapped address at Cloudflare: its docs show the field for security events only and don't say for ordinary requests (eight of its documentation sets searched). P5 treats it as kept.

## Third review and the independent check, on app and sender together (head `ce8fb5bf`)
`code-reviewer`: approve, 0 critical, 0 high, 0 medium, 2 low: row 15 waits for GitHub; Supabase's log also knows the account (**fixed** in P5).
Evaluator round 1 (interim): 17 PASS, 1 FAIL, 1 HUMAN, 1 CI-LATER, 2 DEFERRED, NOT READY.

| Row | It said | Done |
|---|---|---|
| 19 | P5 didn't say what the hosts keep about the tapped address | **Fixed**: P5 says it, with sources |
| 14 | At 320 px a name broke inside a word; the cards differed a little from Modules; the table is Zeeshan's to accept | **Fixed**: each name has its own line with its numbers under it, in the same cards as Modules. New check in the 320 px test; it failed on a planted break, EN and AR. `metrics`, `strings-parity` and pictures: 90 passed, both browsers. The table itself: Zeeshan asked for it, his to accept |

Fourth review, head `e39da822`: approve, 0 critical, 0 high, 0 medium, 4 low. **Fixed**: the word-break check reads every name, not only the first; a style that never applied is gone; "pending" in contract row 15 and a stale word in `design.md`. **Accepted**: some screen readers may not repeat the kind's name with each number (`scope="rowgroup"`); read in order it is right, and only the platform owner opens this page.
Confirmed at `5fa1f09b`: fixed, nothing new. No final evaluator round: what is left is row 14, Zeeshan's to accept, and GitHub's own runs.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=ce8fb5bf1b82742d15f2e8884761ca3b60fa83e5 contract=7196aaeb
CODE-REVIEW: critical=0 high=0 head=5fa1f09b8c572e4f294bfb3c133d21cb73f1bd23
