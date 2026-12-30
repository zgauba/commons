# DSR: one settings read on Commons home, Safari tests in four groups: contract
Status: agreed 2026-12-30 (Claude; intent check)
Plan: in session, 2026-12-30. Zeeshan: "So let's start with the 2 test fixes, then open round 1 in 3 separate work trees." The two fixes are the two "next" entries of 2026-12-30 in `docs/plans/ROADMAP.md`: "To fix next" (Commons home asks for the settings twice) and "To do next" (`e2e-webkit` into four groups).

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | When the account answers before the community's settings do, Commons home still asks for the settings once, and then draws Commons home as usual | New test in `rcn.spec.js` that holds `jc_config_get` until `jc_me_get` has answered and expects one read. Fails on today's code (two reads). Both engines | Pass: "DSR: the settings read still running when the account answers: one read", both engines; on the old code it fails in both (received 2) |
| 2 | A settings read that has failed can still be asked for again: only a read that is still running is shared | The same test file: the first read fails before the account answers, a second one is made, and Commons home shows. Both engines | Pass: "DSR: the settings read failed before the account answers: asked again", and "… still running when the account answers, then failed: asked again", both engines |
| 3 | The test that failed now and then passes every time | `rcn.spec.js` "row 11: consent absent …", 10 runs in a row in each engine, no retries | Pass: 20 of 20, run together with the three new tests (80 of 80) |
| 4 | The Safari tests run in four groups on GitHub, every test still runs once, and each group finishes well under the 20-minute limit | The PR's own run: four `e2e-webkit shard` jobs green, their passed and skipped counts adding up to `npx playwright test --project=webkit --list`; the slowest job's minutes written down | Pass: GitHub run 52771436139 on `92ca3947`: 640 + 640 + 640 + 639 = 2,559 passed, none skipped, the same total as `--list`; jobs took 11.2, 11.5, 12.8 and 10.8 minutes |
| 5 | The merge gate still works: the summary check keeps its name `e2e-webkit` and is green only when all four groups are; the Chromium groups are unchanged | The diff of `commons-e2e.yml`: only the group list and comments change; the PR's checks | Pass: 3 lines changed, two of them comments; `e2e-webkit` green under its own name behind four groups; `e2e` still has two |
| 6 | Nothing else breaks | GitHub's `e2e` and `e2e-webkit` on the PR, green | Pass: same run: `e2e` 1,326 + 1,325 passed, `e2e-webkit` 2,559 passed, 0 failed |

Decided (Claude): one PR for both fixes, so the full browser run happens once (Zeeshan: long browser runs "only … after like multiple small changes").
Decided (Claude): the time limit stays at 20 minutes. A higher limit would hide the growth; a fourth group removes it.
Decided (Claude): no pictures: nothing on a screen changes.
Condition: `.github/workflows/commons-e2e.yml` is a gate file, so this PR merges only on Zeeshan's own "merge". Because both fixes share the PR, the settings fix waits for that word too (told to him in chat, 2026-12-30).
