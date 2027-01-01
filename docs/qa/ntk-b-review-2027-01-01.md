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
| Supabase | API and database logs: Free 1 day, Pro 7, Team 28, Enterprise 90. A logged request can hold path, IP address, country, browser; request bodies of Edge Functions are not logged | supabase.com/pricing; docs: log-field-reference, functions/logging |
| Cloudflare | Sampled request records: at least 31 days on every plan | developers.cloudflare.com/analytics/graphql-api/limits |

**Not confirmed:** whether Cloudflare's records hold the visitor's IP address and the end of the tapped address. P5 says so, and promises nothing about it.
