# JWC review — Join: wrong-community help — 2026-12-15

Scope: `supabase/commons/migrations/20261215210000_jwc_join_wrong_community.sql` (**not applied live**: the lead applies
it), `tests/sql/s57_join_wrong_community.test.sql` (new), `tests/sql/00_grants.test.sql` (JWC block, `+jc_join_open`),
`commons/assets/api.js` (JWC block: `jcCommunity` in localStorage), `commons/assets/landing.js` (JWC block: Opens Soon),
`commons/assets/home.css` (2 rules), `commons/assets/strings/jwc.js` (new pack, loaded by all 10 pages),
`tests/e2e/specs/{account,landing}.spec.js`, `tests/e2e/specs/stub.js` (JWC block), `docs/plans/JWC-contract.md`,
`docs/plans/JWC-shared-changes.md`.
Tier 3 (data / auth: a signup RPC body change + a new anon RPC). Reviewers: intent-check (FIX → PASS), database-reviewer,
security-reviewer, code-reviewer.

## Test runs

SQL: `/db-rehearse` rolled-back dry run against JubailCommons `qrpxfssdeeuzmsmlbtbu`, migration included
(`tests/sql/build_dryrun.sh --part N <migration>` piped to a file, run with `supabase db query --linked -f`).

| Run | Code head | Part 1 | Part 2 |
|---|---|---|---|
| baseline (main, MK-WA-a, manifest) | — | 1,324 | 1,797 |
| 1 | 1fecaa3 (s57 first version) | `ALL_TESTS_PASSED (1324 checks)` | `ALL_TESTS_PASSED (1815 checks)` |
| 2 (database review: null / empty code, anon closed read) | 1acd1d9 | `ALL_TESTS_PASSED (1324 checks)` | `ALL_TESTS_PASSED (1817 checks)` |

- The slice bites: `01_fixtures + s57 + zz_finish` against the live schema **without** the migration →
  `FAIL J01 another community's join code`.
- Nothing persisted (read-only query after each run): `jc_join_open` 0 functions, `jc_join` 1 overload with the live
  body (md5 `26575f7a…`, no `WRONG_COMMUNITY`), `testville57%` communities 0, `@s57.test` users 0.

Playwright (Chromium iPhone 13 `--project=mobile --workers=2`, then `--project=webkit --workers=2`):
`account.spec.js landing.spec.js home-v2.spec.js strings-parity.spec.js` → mobile **101 passed**; WebKit **96 passed,
5 skipped** (the strings-parity Node checks skip outside Chromium by design). Also once on mobile: `home.spec
events-share a11y button-case desktop` (121 passed, 1 failed: home-v2, finding #0 below, fixed and re-run).
The 5 new JWC client tests were run once against the unfixed client (`git stash -- commons/`): all 5 failed.

Screenshots (scratchpad, not in the repo), looked at:
- Join step, wrong-community vs today's bad-code message: `sweep-jwc/001-…-en.png` / `003-…bad-code…` (EN),
  `002-…-ar.png` / `004-…bad-code…` (AR, RTL): same panel, same red message box, same Continue button.
- Landing card: `sweep-jwc-landing/001-…` (EN) and `002-…` (AR): Jubail "Opens Soon" chip + note next to the E2E card with
  Join, in the same picker; `003-…failed-read` keeps Join. Reference chip: `shot-hub-member-en.png` /
  `shot-hub-member-ar.png` (the hub's "Coming Soon" tiles): same `.chip` look.

## Findings and dispositions

| # | Source | Severity | Finding | Disposition |
|---|---|---|---|---|
| 0 | own run | — | `home-v2.spec.js` "a hub visit makes 3 reads": the first version read `jc_join_open` at boot for members too | Fixed: read only when the picker draws |
| D1 | database | Medium | The wrong-community scan is one bcrypt per community with a join code (1 row today; PK caps one per community) | Accepted; cost note added to the migration header (revisit past ~50 communities) |
| D2 | database | Medium | WRONG_COMMUNITY is an oracle "valid somewhere" | Accepted: the trade-off the ROADMAP names; same 10 / hour limit, admin codes never hinted (J05) |
| D3 | database | Low | Timing: BAD_CODE slightly slower than an early-match WRONG_COMMUNITY | Accepted: the answers already differ by design; names no community |
| D4 | database | Low | No null / empty code test | Fixed: J06c, J06d |
| D5 | database | Low | `jc_join_open` anon probe for an id | Accepted: ids are not secret (links); boolean only |
| D6 | database | Low | Slice gaps: anon false read | Fixed: J15 also reads a closed community as anon |
| S1 | security | Low | Oracle widened by the number of communities; accounts are free | Accepted (as D2). Action for launch (R8): Jubail's join code must be long and random |
| S2 | security | Low | A crafted `?community=` link now pins the browser until the next link (was one tab) | Accepted: membership is server-side; a join still needs that community's code; ids are regex-checked; same trust as before, longer-lived (contract Decided line) |
| S3 | security | Low | Timing (as D3) | Accepted |
| S4 | security | Info | `jc_join_open` is an anon existence probe | Accepted (as D5) |
| C1 | code | Medium | The signed-out picker's first paint ran before the wrapper, so Join showed for ~2 round trips before Opens Soon | Fixed: the block asks `jc_join_open` at once when the picker already drew; Join still shows until the answer (fail-open by design). The L1 fold-in at integration draws it in one pass |
| C2 | code | Low | No test of first-paint timing | Accepted: settled-state tests cover the behaviour; L1 removes the timing at integration |

Critical 0 · High 0 across all three reviewers (code review: `CODE-REVIEW: critical=0 high=0 head=1acd1d9`; the C1 fix
came after that head).

## Integration (lead session, 2026-12-15)
- Rebased onto main after MK-WA-b (#72) merged; branch renamed `feat/jwc-join-help` (the rebased history couldn't be force-pushed over the lane branch).
- Live apply: dry run re-run on the rebased branch (1324 + 1817 ALL_TESTS_PASSED), persistence check clean (jc_join_open 0, new body 0, fixtures 0, users 0), applied in one transaction with its history row; live checks: jc_join 1 overload with the new branch, jc_join_open('jubail') false, ('e2e') true, anon can execute, history 1; live suite 1324 + 1817; security advisors: same 5 categories (jc_join_open in anon 4 / authenticated 171, as planned). Manifest updated (69 migrations).

### Code review at the rebased head (1b88e80)
| Finding | Severity | Disposition |
|---|---|---|
| A mistyped `?community=` is now remembered in localStorage and breaks later visits until a correct link | Medium | **Fixed**: `jcCommunityForget()` (api.js JWC block); the landing picker forgets a remembered, unlinked community whose config couldn't be read (landing.js JWC block). Test "JWC: a remembered community that can't be loaded … is forgotten" fails without the fix (Received "typo") and passes with it. Edge accepted: a tester whose config read fails for a network reason loses the remembered choice and reopens their link |
| Contract row 7 still "pending live apply" | Medium | **Fixed**: row 7's proof and Pass cell filled from the live query |
| `jcCommunity` / `renderPicker` wrappers are temporary | Low | Deferred to the shared changes A1 / L1 (protected files) |

`CODE-REVIEW: critical=0 high=0 head=1b88e8070b45ee26e913a8edbfc4da17e267ed7a`

Re-review at eb9503b: the forget logic holds for render-before-load and link visits. Low (accepted): `configFailed` is one shared flag, so a Jubail config failure while a remembered test community is still loading also forgets it. Cost: that tester reopens their link once; residents (Jubail or nothing remembered) are never touched. Tightening (per-id failure set in `loadConfig`) goes with shared change L1.
`CODE-REVIEW: critical=0 high=0 head=eb9503bd52972575b3be349c5d4b00f616387227`

### Code review at the race-fix head (e94f69c)

The saved-app test signs out through `other.addInitScript` instead of `app.evaluate` while the page navigates (WebKit CI run 49513068765: "Execution context was destroyed"). 10/10 over 5 repeats locally.
`CODE-REVIEW: critical=0 high=0 head=e94f69c3aaa0f4fc9c5ccf46fa7962790107996a`

## Evaluator

### Evaluator — JWC, round 1 (interim), 2026-12-15, HEAD 25be420, contract 71df3da8

Two things the reader needs first:
1. **HEAD moved while I was judging.** I started at 1b88e80. The builder then committed eb9503b and 25be420 (13:41 and 13:42) into the checkout I was given. My first Playwright run (13:39) was on a tree that was changing, so I threw it away. I re-ran every local proof in my own detached worktree pinned at 25be420, so all the results below are for 25be420. That worktree was in the scratchpad and I have removed it. The given checkout is clean and still at 25be420.
2. **The SQL proofs need the live JubailCommons database.** `tests/sql/build_dryrun.sh` builds a paste that runs against the real project and rolls back. There is no local Postgres or Docker here. So every SQL part (s57 J01–J16, the 00_grants change, and the part 1 and part 2 dry runs) is HUMAN under rule 6. I read the s57 test file but did not run it.

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | WRONG_COMMUNITY answer and message (EN/AR), names nothing, no account; a code valid nowhere still gets BAD_CODE | HUMAN | Zeeshan must check the SQL slice s57 J01–J06d in the JubailCommons dry run (live database). Local parts pass. Playwright on 25be420: "JWC wrong-community code: says so, names nothing (en)/(ar)" and "JWC regression: a code valid nowhere keeps the BAD_CODE text (en)/(ar)" pass on both mobile and WebKit. Shown to fail before the fix: in my own worktree (25be420 with `commons/` taken from origin/main), the wrong-community tests fail with Received "Something went wrong. Try again in a moment." (AR: "حدث خطأ ما…"). The regression tests pass there, as they should. |
| 2 | Same 10-per-hour limit and counter; a good join still works; one `jc_join(text,text)->jsonb` | HUMAN | The proof is SQL only (s57 J07–J11b), and it runs on the live database. I read the slice: it asserts the counter goes up by 1, the limit bucket n=1, RATE_LIMITED on the 11th attempt, a good join, and exactly one overload with signature `p_community text, p_code text -> jsonb`. I did not run it. |
| 3 | Remembered community: new tab and the start_url entry point keep e2e; a later link switches it | PASS | Playwright on 25be420: "JWC remembered community: new tab + saved app keep ?community=e2e; a later link switches it" passes on mobile (618ms) and WebKit (1.0s). The test checks `.who` contains e2e on a new page in the same context, checks the e2e card on `./` and that its Join leads to the e2e join step, checks that `?community=jubail` leaves only the Jubail card, and checks that `jc_join` is sent with `args.p_community === "e2e"`. On the unfixed client it fails: `.community[data-community="e2e"]` is not visible. |
| 4 | "Opens Soon" chip and note on a community with no join code; Join stays where a code exists; a failed read keeps Join; `jc_join_open` answers only true/false and works signed out | HUMAN | Zeeshan must check s57 J12–J16 in the dry run (live database). Local parts pass. Playwright on 25be420: "JWC opens soon: closed community labelled, open community keeps Join (en)/(ar)" and "… a failed read keeps the Join button" pass on mobile and WebKit. All three fail on the unfixed client: no `.chip`, and no `jc_join_open` call. |
| 5 | Existing account, landing and strings-parity tests still pass; the whole SQL suite passes at ≥ 3,121 checks plus the new ones; grants change only by `jc_join_open` | HUMAN | Zeeshan must check the dry run `--part 1` and `--part 2` with the migration, plus 00_grants G01/G02 (live database). Local part passes: `npx playwright test specs/account.spec.js specs/landing.spec.js specs/strings-parity.spec.js --workers=2` on 25be420 gives exit 0, "135 passed, 5 skipped" across mobile and WebKit. The 5 skipped are WebKit strings-parity tests that skip outside Chromium. They pass on mobile. |
| 6 | Side by side, EN and AR: wrong-community vs bad-code join step; "Opens Soon" card vs the Join card vs the hub's "Coming Soon" chip; same panel, message box and chip style | PASS | Main's `.claude/app-check.json` has no flow that reaches these states, and `/shot` can't stub `jc_join` or `jc_join_open`. So I took the pictures with my own Playwright script against the repo's `stub.js` (my script, not the branch's harness). I opened every picture. The join step looks the same in both cases: same panel, same red message box, same Continue button. One shows "This code is for a different community…" (RTL in AR: "هذا الرمز لمجتمع آخر…"); the other shows the BAD_CODE text ("That code didn't work…" / "الرمز غير صحيح…"). On the landing page, the Jubail card has Sign In plus an outlined "Opens Soon" pill and the note; the E2E card has Sign In plus a Join button. The AR version is mirrored, with "يفتح قريباً". The pill matches the hub's "Coming Soon" / "قريباً" tile chips (same outline, radius and muted text), and it is clearly not a button. Files: /private/tmp/claude-501/s/753442676889/scratchpad/jwc/shots/{join-WRONG_COMMUNITY-en,join-BAD_CODE-en,join-WRONG_COMMUNITY-ar,join-BAD_CODE-ar,landing-en,landing-ar,hub-en,hub-ar}.png |
| 7 | Live after the apply: one `jc_join` overload; jubail=false, e2e=true; anon can execute | HUMAN | Read-only query on live JubailCommons. Zeeshan must run it. The builder's "PASS (live query)" in the Pass/Fail cell is not evidence. |

PASS 2 · FAIL 0 · DEFERRED 0 · HUMAN 5 · CI-LATER 0 → NOT READY (interim round; 5 HUMAN rows open)

Other checks:
- **Contract history (rule 3).** The contract was added in 7bd1b42 (hash cf493de1). I compared it with 25be420 row by row. No Check cell changed and no row was removed. The only changes are text the builder appended ("Ran: …") to the Proof and Pass/Fail cells, which I ignored.
- **Intent check.** The contract hash as added (cf493de1) has a record in `~/.claude/state/merge-verdicts.jsonl` (not a symlink) with kind intent, verdict PASS and cwd /Users/zeegauba/code/commons. Satisfied.
- **Tests weakened (rule 8).** No. `git diff origin/main...HEAD -- tests/` shows only additions:
  - new JWC tests in account.spec.js and landing.spec.js (including the M1 "remembered community that can't be loaded is forgotten" test, which passes on 25be420 and fails on the unfixed client);
  - a `jc_join_open: () => ok(true)` default in stub.js;
  - `jc_join_open` added to the anon and authenticated expected lists in 00_grants;
  - the new file s57.
- **Injection.** None found.
- **node_modules.** My temporary worktrees symlinked `tests/e2e/node_modules` from the main checkout. The given checkout already had that symlink. All temporary worktrees are removed.

Proofs run (each once, on 25be420):
- `npx playwright test specs/account.spec.js specs/landing.spec.js specs/strings-parity.spec.js --workers=2`, both projects
- the same JWC tests (`-g "JWC"`, account + landing) on 25be420 with origin/main's `commons/`, to show they fail before the fix
- my own screenshot script (8 shots, mobile Chromium, port 4993)

Possible flakes: none.
Re-agreed rows: none.
Disputes: none.
EVALUATOR: NOT READY head=25be420cfb53d0deb2beb6e221d446b93e68d59e contract=71df3da8

### Evaluator — JWC, round 2 (final), 2026-12-15, HEAD 25be420, contract 71df3da8

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | WRONG_COMMUNITY from `jc_join` plus the EN/AR message, names nothing, no account row; a code valid nowhere stays BAD_CODE | HUMAN | **Playwright part passes.** `account.spec.js` "JWC wrong-community code: says so, names nothing (en)/(ar)" and "JWC regression: a code valid nowhere keeps the BAD_CODE text (en)/(ar)" pass on mobile (70 passed, 0 failed) and WebKit (65 passed, 5 skipped, 0 failed). They assert the exact EN and AR `#msg` text, the `dir` attribute, that `#view` does not contain "e2e", 1 `jc_join` call and no `jc_display_name_set`. **Failed before the fix:** in my own worktree with `commons/` reset to origin/main, both wrong-community tests fail on `toHaveText`. **SQL part not run:** the s57 J01–J06 slice only runs through `build_dryrun.sh`, which pastes into the live JubailCommons database (rolled back). Zeeshan must confirm that s57 J01–J06 pass in the dry run. |
| 2 | Shared 10/hour limit, failure counter +1, a good join still works, one `jc_join(text,text)→jsonb` | HUMAN | Every proof is in the SQL slice s57 J07–J11, which needs the live JubailCommons dry run. Zeeshan must confirm s57 J07–J11 pass. |
| 3 | The chosen community outlives the tab: (a) a new tab sends `p_community:"e2e"`; (b) from `start_url` `./`, the e2e card's Join leads to a join step that sends `p_community:"e2e"`; a later `?community=jubail` link switches it back | FAIL | `account.spec.js` "JWC remembered community: …" passes on mobile and WebKit, and failed on the unfixed client (`toBeVisible` failed). But for (b) the test only asserts `.who` contains "e2e" after clicking Join on the `./` page. It never submits that join step or checks a `jc_join` call. `p_community==="e2e"` is asserted only for (a). The (b) send in the Check is unproved. To pass: the named test must assert that the join step reached from the `start_url` card sends `jc_join` with `p_community:"e2e"`. |
| 4 | "Opens Soon" chip plus note on a closed community, Join kept when open or when the read fails; `jc_join_open` is anon, true/false only | HUMAN | **Playwright part passes.** `landing.spec.js` "JWC opens soon: closed community labelled, open community keeps Join (en)/(ar)" and "… a failed read keeps the Join button" pass on mobile and WebKit. They assert the chip text, the exact note, no Join link and no button on the closed card, Sign In visible, Join kept on e2e, and Join kept when the read returns 500. **Failed before the fix:** the labelled tests fail on origin/main's `commons/`. **SQL part not run:** s57 J12–J15 (true/false/unknown/anon) need the live dry run. Zeeshan must confirm J12–J15. |
| 5 | Nothing else changes: account, landing and strings-parity specs, the full SQL suite (≥ 3,121 checks plus the new slice) and grants change only by `jc_join_open` | HUMAN | **Playwright part passes.** `account.spec.js landing.spec.js strings-parity.spec.js` on mobile: 70 passed, 0 failed. On WebKit: 65 passed, 5 skipped, 0 failed. **Test files checked:** `git diff origin/main...HEAD -- tests/e2e/specs/ tests/sql/00_grants.test.sql` removes no lines; the grants test only appends `jc_join_open` to the anon and authenticated lists. **SQL part not run:** `build_dryrun.sh --part 1/2` runs against live JubailCommons. Zeeshan must confirm both parts end `ALL_TESTS_PASSED` with ≥ 3,121 + slice checks. |
| 6 | Side by side, EN and AR: join step with wrong-community vs bad-code message; landing "Opens Soon" vs a Join card vs the hub "Coming Soon" chip | PASS | I took and looked at each picture. The join and landing shots come from my own scratch Playwright script using the repo's `stub.js`. The base app-check `hub`/`member` flow can't stub these states, so I used the script; I used that flow (base config) only for the hub shots. **Join step:** `/private/tmp/claude-501/s/753442676889/scratchpad/jwcshots/out/join-wrong-en.png` vs `join-bad-en.png`, and `join-wrong-ar.png` vs `join-bad-ar.png`. Same panel, same red outlined message box, same green Continue. AR is right-to-left. The wrong-community text matches the contract and names no community. **Landing:** `landing-en.png` and `landing-ar.png` show the Jubail card with Sign In, an outlined "Opens Soon" / "يفتح قريباً" chip and the note, next to the E2E card with a Join button. AR is mirrored. **Hub:** `/private/tmp/claude-501/s/753442676889/scratchpad/app-check/hub-member-en.png` and `hub-member-ar.png` show "Coming Soon" / "قريباً" tile chips with the same outlined pill style. |
| 7 | Live after apply: one `jc_join` overload, `jc_join_open` jubail=false and e2e=true, anon can execute | HUMAN | Needs a read-only query on live JubailCommons, which I must not run. Zeeshan must check those values on the live project. |
| — | intent check docs/plans/JWC-contract.md | (clear) | Hash as added at 7bd1b42 is `cf493de1`. `~/.claude/state/merge-verdicts.jsonl` is not a symlink and has `kind:intent`, `verdict:PASS`, `contract:cf493de1`, `cwd:/Users/zeegauba/code/commons` (the main checkout). No row needed. |

Contract history: the contract was added in 7bd1b42. Comparing it with the branch version, no Check cell changed and no row was removed. Only "Ran: …" text and Pass/Fail cells were added, which are builder's words and ignored.
CI: not needed by any Proof cell. For the record, all PR #73 checks are green on eb9503b, which is an ancestor of HEAD, and `git diff --name-only --no-renames eb9503b HEAD` lists only `docs/qa/jwc-review-2026-12-15.md`.

PASS 1 · FAIL 1 · DEFERRED 0 · HUMAN 5 · CI-LATER 0 → NOT READY
Proofs run (each once):
- `npx playwright test specs/account.spec.js specs/landing.spec.js specs/strings-parity.spec.js --project=mobile --workers=2`
- the same three files with `--project=webkit --workers=2`
- The "failed before the fix" check: JWC tests (`-g JWC`, mobile) in my own temporary worktree with `commons/` from origin/main. Result: 7 failed, 2 passed; the 2 that passed are the BAD_CODE regression tests, as expected. The worktree is removed. Its `tests/e2e/node_modules` was a symlink to the main checkout.
- Row 6 screenshots from the scratch spec `/private/tmp/claude-501/s/753442676889/scratchpad/jwcshots/spec/jwc.js`, plus app-check `hub`/`member` in en and ar (exit 0, `SHOT` marker present).

Notes on my own steps:
- I captured the mobile run's output badly: it was tailed, so web-server noise pushed out the per-test lines. I relied on its "70 passed", with no failures, and a `--list` of the same selection showing the 9 JWC tests among those 70. I did not re-run it.
- My first scratch screenshot attempt failed because of my own harness (the web server ran from the wrong directory, giving 404s). It is not a contract proof. I fixed the harness and moved its stray `test-results/jwc.js-*` folders out of the worktree into the scratchpad. The worktree is clean (`git status` empty).

Possible flakes: none
Re-agreed rows: none
Disputes: none
EVALUATOR: NOT READY head=25be420cfb53d0deb2beb6e221d446b93e68d59e contract=71df3da8

### Evaluator — JWC, round 3 (final), 2026-12-15, HEAD e94f69c, contract 71df3da8

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Wrong-community code: `WRONG_COMMUNITY` from `jc_join`, EN/AR message, names nothing, no account row; a code valid nowhere still gets BAD_CODE | HUMAN | The SQL half (s57 J01–J06 "in the dry run") runs on the live JubailCommons database. `build_dryrun.sh` only builds a paste for `supabase db query --linked`, and this machine has no local Postgres or docker. Under rule 6 I can't run it: **Zeeshan must check that the s57 J01–J06 dry run passes.** The Playwright half passed: `account.spec.js` "JWC wrong-community code (en)/(ar)" and "JWC regression … BAD_CODE text (en)/(ar)" ran green on mobile and webkit. Fail-before shown: in my own worktree of origin/main with the branch's specs, both wrong-community tests fail (`expect(locator).toHaveText` failed). The tests check the text, `dir`, that `#view` doesn't contain "e2e", one `jc_join` call and no `jc_display_name_set` |
| 2 | Join limit unchanged (shared 10/h, counter +1, good join, one `jc_join(text,text)→jsonb`) | HUMAN | The only proof is s57 J07–J11 in the live dry run (rule 6). **Zeeshan must check that it passes.** From reading the migration (not a proof): the WRONG_COMMUNITY branch sits after `jc_rate_take(…'join',10,'1 hour')` and returns through `jc_fail_return`. The header and signature are unchanged |
| 3 | Remembered community: new tab and the saved app's `start_url` send `p_community:"e2e"`; a later `?community=jubail` switches it back | PASS | Ran `npx playwright test specs/account.spec.js specs/landing.spec.js specs/strings-parity.spec.js --project=mobile --project=webkit --workers=2` → "135 passed, 5 skipped" (140 listed). "JWC remembered community: new tab + saved app keep ?community=e2e; a later link switches it" is in the list on both projects. The 5 skips are the strings-parity `test.skip(browserName !== "chromium")` Node checks on webkit. The test checks `jc_join.args.p_community === "e2e"` on the `./` page and on a new tab, and checks that only the Jubail card shows after the jubail link. Fail-before: on main's client the same test fails (`toBeVisible` failed) |
| 4 | "Opens Soon" chip and note for a community with no join code; Join stays for an open one; a failed read keeps Join; `jc_join_open` is boolean and anon-callable | HUMAN | SQL J12–J16 run only in the live dry run (rule 6). **Zeeshan must check that they pass.** The Playwright half passed: `landing.spec.js` "JWC opens soon: … (en)/(ar)" and "… a failed read keeps the Join button" are green on mobile and webkit. Fail-before on main: all 3 fail |
| 5 | Nothing else changes: account, landing and parity specs pass, full SQL suite ≥ 3,121 checks, grants change only by `jc_join_open` | HUMAN | The dry run `--part 1/2` with the migration needs the live database (rule 6). **Zeeshan must check that both parts end `ALL_TESTS_PASSED` with ≥ 3,121 + the new slice's checks.** I built both pastes locally (exit 0, real-community guard clean) but did not run them. Playwright half: the run above (mobile + webkit) → 135 passed, 0 failed. The `00_grants` diff adds only `jc_join_open` to the anon and auth lists |
| 6 | Side by side, EN + AR: wrong-community vs bad-code join step; landing "Opens Soon" vs Join card, and the hub's "Coming Soon" chip; same panel, message box and chip | PASS | I took the pictures myself with `/shot sweep` (`playwright.sweep.config.js`, JWC tests) and app-check `hub › member` (main's config) in EN and AR, and looked at each. The 4 join-step pictures (001–004) show the same panel, the same red-bordered message box and the same green Continue button. Only the message text changes. AR is RTL. Landing full-page (sweep-jwc-full 001/002): the Jubail card has Sign In plus a pill "Opens Soon" / "يفتح قريباً" and the note line. The E2E card has Sign In plus Join, and AR is RTL. The hub pictures show the "Coming Soon" / "قريباً" pills in the same outlined pill style. The viewport-only landing sweep (005/006) stopped above the picker, so I retook it full-page: the pictures were missing, the test had not failed |
| 7 | Live after apply: one `jc_join` overload, `jc_join_open` jubail=false and e2e=true, anon can execute | HUMAN | Needs a read-only query on live JubailCommons (rule 6). **Zeeshan must run or confirm it.** The builder's "Ran:" text is not evidence |

PASS 2 · FAIL 0 · DEFERRED 0 · HUMAN 5 · CI-LATER 0 → NOT READY
Proofs run (each once):
- Playwright `account.spec.js landing.spec.js strings-parity.spec.js`, `--project=mobile --project=webkit --workers=2`. I also ran `--list` to confirm which test names were matched.
- Fail-before: the JWC tests (`--grep JWC`, mobile) in my own temporary worktree of origin/main, with the branch's specs. It is removed now.
- `/shot sweep` of the JWC tests (viewport), then a full-page sweep of the landing "closed" tests.
- app-check `hub › member` in EN and AR.
- `git diff` of the contract against 7bd1b42, of `tests/` against origin/main, and of the migration.
- `build_dryrun.sh --part 1/2` built only, never run (it would need the live database).

Possible flakes: none
Re-agreed rows: none. Against the adding commit 7bd1b42, the Check cells are byte-identical. The Proof cells only add "Ran: …" text after the original proof, so no proof kind was swapped.
Intent check: `docs/plans/JWC-contract.md` added at 7bd1b42, hash cf493de1. `merge-verdicts.jsonl` (not a symlink) has `kind:intent`, `verdict:PASS`, `contract:cf493de1`, `cwd:/Users/zeegauba/code/commons` → on record.
Test-weakening check: `git diff origin/main...HEAD -- tests/` removes no lines. It only adds: the JWC tests, a `jc_join_open` stub that answers true by default, and the grants block that adds `jc_join_open`.
Notes:
- The worktree's `tests/e2e/node_modules` was already a symlink to the main checkout. I created nothing in the repo.
- CI on the PR was not judged: no row names a CI proof.
- Screenshots: /private/tmp/claude-501/s/753442676889/scratchpad/sweep-jwc/ (001–007 and index.md), /private/tmp/claude-501/s/753442676889/scratchpad/sweep-jwc-full/001-…png and 002-…png, /private/tmp/claude-501/s/753442676889/scratchpad/app-check/hub-member-en.png and hub-member-ar.png
To clear the HUMAN rows: Zeeshan confirms that the s57 / full-suite dry run (rows 1, 2, 4, 5) and the live read-only query (row 7) give the results the Check cells describe.
Disputes: none
EVALUATOR: NOT READY head=e94f69c3aaa0f4fc9c5ccf46fa7962790107996a contract=71df3da8

## Evaluator disputes

None. The round 2 FAIL (row 3, the saved-app join was not submitted) was a real gap: the test was extended, not disputed.

## Evidence for the HUMAN rows (lead session, run against live JubailCommons)

| Row | What ran | Result |
|---|---|---|
| 1, 2, 4 | Dry run with the migration, `build_dryrun.sh --part 1` and `--part 2` (s57 J01–J16 inside) | `ALL_TESTS_PASSED` 1,324 + 1,817 = 3,141 checks (≥ 3,121) |
| 5 | Same dry run; persistence check after it | All created objects absent (all 0); grants diff adds only `jc_join_open` |
| 7 | After apply, read-only query | `jc_join` overloads 1 · new body 1 · `jc_join_open(jubail)` false · `(e2e)` true · anon execute true · history row 1 |
| 5 (live) | Live suite re-run with no migration argument | 1,324 + 1,817 `ALL_TESTS_PASSED` |

The evaluator never touches the live database, so these stay HUMAN until Zeeshan accepts them.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=e94f69c3aaa0f4fc9c5ccf46fa7962790107996a contract=71df3da8
CODE-REVIEW: critical=0 high=0 head=e94f69c3aaa0f4fc9c5ccf46fa7962790107996a
