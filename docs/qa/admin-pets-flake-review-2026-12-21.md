# admin-pets search flake — review note (2026-12-21)

Tier 2 (test-only change under `tests/e2e/specs/`; no app code). Contract: `docs/plans/admin-pets-flake-contract.md`.

## Root cause
CI run 50819247774 (e2e-webkit shard 1, PR #158): `admin-pets.spec.js:310` "Expected: 15, Received: 16". The failing
trace (`1-trace.network`) lists 16 RPCs; the 16th is `rpc/jc_push_status` at t=275190.1, 0.6 ms after
`Fill "ginger"` (t=275189.5), i.e. after the test's baseline. It is the notifications bell's once-per-page-view status
read (`commons/assets/nav.js` `ntbRefresh` → `ntbPushReady` loads `assets/push.js` via its own script tag →
`jcPushStatusShared`). The iPhone 13 profile makes `jcPushState()` "ios" in both projects, so the read always
happens, at no fixed moment. The app is right (NTB2 H1: one shared read per page view); the counting window was wrong.

## Fix
`askedSince(calls, from)` in `tests/e2e/specs/stub.js`: `names` = RPCs in the window without `jc_push_status`,
`bell` = how many `jc_push_status` reads, `other` = non-RPC traffic. Applied to every window the bell can fall in:
admin-pets search (names [], other [], bell ≤ 1), admin-households search (same), community borrow card
(names [], bell ≤ 1), shell Settings save (names exactly `[jc_me_get, jc_prefs_set]`, bell ≤ 1).
`pets.spec.js:1118` filters by `jc_pets_list` and is immune. No sleeps, retries or skips.

## Proofs (local)
- **Race forced:** scratch spec holding `push.js` until after the baseline: old assertion fails "Expected: 15 /
  Received: 16" on webkit and mobile (same as CI); new assertions pass on both.
- **Still fails when search asks the server** (mutations in `commons/admin/pets.js` / `views.js`, reverted): search →
  `jc_admin_pets_list` fails (5 names listed); search → `jc_push_status` per keystroke fails ("Expected: <= 1,
  Received: 5"); households search → `jc_admin_households_list` fails. Both engines.
- **Repeat runs:** local repeat runs were not usable. The machine's load average was 55–93 (other sessions), so
  untouched tests timed out at 20–30s, and later no browser would launch at all (mach-port bootstrap failure). Repeat
  evidence comes from CI instead (see the PR).

## Code review (code-reviewer agent)
APPROVE, 0 critical / 0 high.
- Medium (fixed): the new helper counted RPCs only, so the two admin search windows had lost coverage of auth and
  storage calls and unstubbed requests. Added `other`, which both admin search tests assert is `[]`.
- Low (no action): community and shell were RPC-only before as well.
- Accepted trade-off: a single stray `jc_push_status` caused by a search would pass; several fail.

## Repeat evidence (2026-12-21, load rule: no local Playwright)
- CI run 50854305715, head 5eb0c5c (test code identical to the final head; the later commits are docs only): full-run
  attempts 1, 2, 3, 5 all green on all 8 jobs (e2e and e2e-webkit shards). Attempt 4 was cancelled by GitHub's
  concurrency group when the docs-commit run started, not a failure. The 5th full green run is on the final head
  (see Merge evidence). These are repeats of one head that all had to pass, not retries until one passed.
- Mac mini, WebKit, the four specs: 110 passed once. `--repeat-each=3`: 329 of 330 passed; the one failure,
  `community.spec.js:243` (an untouched test), shows three script loads dying with "The network connection was
  lost". `--repeat-each=5`: a mass failure with `ECONNREFUSED ::1:4319` / `ECONNRESET 127.0.0.1:4319`, i.e. the test
  web server on port 4319 went away mid-run. The mini is shared and port 4319 is a single fixed port that other
  sessions also free with `lsof | kill`, the cause was not confirmed (most likely a collision with another session), so these two runs are not
  evidence about the change. They are not counted either way.
- Unrelated flake found, not fixed here: e2e run 50861750444 on 593f73b (docs-only commit over 5eb0c5c), `e2e-webkit shard 1`:
  `account.spec.js:455` "SN-2 signed-in join asks for the name" failed at line 474 (`expect(h1).not.toHaveText("Your Name")`
  on the home page: "element(s) not found" for 5 s, server log shows BrokenPipeError just before). Same family as the
  community:243 mini failure: a WebKit page load that never draws its `h1`. Not in a file this PR touches and no
  `askedSince` involved. Tracked as a follow-up for Zeeshan; the next full run on the final head decides whether it repeats.

## Zeeshan's decision (2026-12-22)

Row 4 and the Chromium half of rows 1–2: Zeeshan accepted the CI evidence ("accept the CI evidence") in place of the local `--repeat-each=5` runs, which the one-local-Playwright-run rule (2026-12-21) rules out on the MacBook. Evidence: e2e runs 50854305715 (attempts 1, 2, 3, 5) and 50871479985, 0 failures in the four touched specs.
