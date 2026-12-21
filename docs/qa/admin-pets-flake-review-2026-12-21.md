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
- CI run 50854305715, head 5eb0c5c, full-run attempts 1, 2, 3: all 8 jobs (e2e and e2e-webkit shards) green each time.
  These are repeats of one head that all had to pass, not retries until one passed.
- Mac mini, WebKit, the four touched specs: 110 passed once; `--repeat-each=3` 329 of 330 passed. The one failure,
  `community.spec.js:243` "module off: message, no RPC" (repeat 2, second loop pass: `h1` never drew), is in code this
  PR does not touch and does not use `askedSince`. Not caused by this change; noted as a separate low-rate flake
  (mini load); not fixed here.
