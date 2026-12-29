# CSPH — contract
Status: agreed 2026-12-29 (Claude; intent check)
Plan: in session, 2026-12-29. Zeeshan: "Yes make commons load faster", to: "Shall I move the security rules from the pages to the server so Commons loads faster in Chrome, and put it live once the tests and a security review pass?"

Cause, measured on commons.ae 2026-12-29: a Content-Security-Policy `<meta>` tag stops Chrome's engine from fetching scripts ahead, so a page's 39 scripts load one after another: about 4.5 s before anything shows, against 0.6 s with the same rules sent as a header. Safari's engine is not affected.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | In Chrome's engine a page asks for its last script without waiting for its first to arrive: on the Commons home and on Events, Bookings, Pets and My Home | A new browser test that holds the first script back and sees the last one asked for. Fails on today's pages in Chromium | Pass: `page-rules.spec.js`, 22 of 22 in both engines; on the old pages the five script tests fail in Chromium |
| 2 | Every page keeps exactly the security rules it has today, no looser and no tighter: all 29 pages, five sets of rules, plus today's rule that no other site may frame a page. The page-not-found page keeps its own tag as well | A new test with the five sets and each page's set written out, comparing what the test server sends for every page; a page missing from the list, or a page with a rules tag other than page-not-found, fails it | Pass: same run; 29 pages, five sets, no rules tag except page-not-found |
| 3 | A page added later without its own line is protected by the strictest page set, not left open | The same test: an address with no line of its own gets the base set | Pass: same run |
| 4 | The tests still run under the real rules: the test server reads the same `commons/_headers` file Cloudflare does, and a script from another site is still refused on a page | A new browser test that adds an outside script and an inline script and sees both refused, in both engines; the existing "no CSP violations" tests, unchanged | Pass: same run; the test server also stops on a file Cloudflare would read differently. The "no CSP violations" tests are unchanged |
| 5 | Cloudflare sends the rules as written, before anything goes live | Every page on the PR's Cloudflare preview address, header compared with the same list (script in `tests/e2e/`), run before the merge | Pass: 29 of 29 addresses right on the preview of `a2ddd236`, https://2c5a304f.commons-app-cp6.pages.dev (`node tests/e2e/check-headers.js <address>`) |
| 6 | Nothing else breaks | GitHub's `e2e` and `e2e-webkit` on the PR, every test green | Pass: run 52546134933 on `a2ddd236`: `e2e` 2,544 passed, `e2e-webkit` 2,454 passed. `e2e` shard 1 is its second attempt: the first hit the 20-minute limit after 8.5 minutes of slow font downloads, with no failed test |
| 7 | A security review finds nothing critical or high | `security-reviewer` report saved in `docs/qa/` | Pass: 0 critical, 0 high, `docs/qa/csph-review-2026-12-29.md`; its medium finding is fixed |
| 8 | It is faster, measured before the merge: on the PR's Cloudflare preview, five fresh loads of the home in Chromium from this Mac show something within 1 s in the middle one of the five, and within 2 s in every one. Today's commons.ae, loaded in turn with them, is written beside it | A timing script, both addresses, five loads each | Pass: preview of `a2ddd236`: middle 244 ms, slowest 984 ms; commons.ae in turn with it: middle 4,696 ms, slowest 4,996 ms (`node tests/e2e/time-first-load.js <preview> https://commons.ae`) |
| 9 | Post-merge: commons.ae sends every page its set and meets the same two times | The same two scripts against commons.ae | |

Decided (Claude): the rules live in `commons/_headers`: a base set for every address, and wider sets only for the eight sections that show maps, photos or both (three sets). A narrower line first removes the base set (`! Content-Security-Policy`), because Cloudflare joins repeated headers.
Decided (Claude): fewer script files would help every phone a little more, but it needs a build step the app doesn't have; not part of this.

Decided (Claude): the bar in row 8 is 1 s, not the 0.6 s measured: that figure replayed the page itself from this Mac, so a real load adds the trip to Cloudflare for the page (0.3 to 0.6 s here). 2 s for the slowest allows for one bad connection.

Main risks: a page left without its rules (rows 2, 3 and 5); Cloudflare reading the file differently from the test server (row 5, checked on the preview before the merge, and row 9 on live). Undo: revert the merge.
