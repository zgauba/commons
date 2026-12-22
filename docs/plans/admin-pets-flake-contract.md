# admin-pets-flake — contract
Status: written by the builder (no /plan-change: a flaky-test fix; tests only, no app change)
Plan: none — fix the flake in `admin-pets.spec.js:310` seen on CI run 50819247774 (e2e-webkit shard 1, PR #158), root cause first, no sleeps/retries/skips, and fix other specs that share the race

**Root cause.** The notifications bell (`commons/assets/nav.js`, NTB) reads `jc_push_status` once per page view, but only after `assets/push.js` has loaded through its own script tag. With the iPhone 13 profile (both projects) `jcPushState()` is `"ios"`, so the read always happens — just not at a fixed moment. On the failing run it landed 0.6 ms after `Fill "ginger"` began, after the test had taken its baseline: trace `1-trace.network` lists 16 RPCs, the 16th `rpc/jc_push_status` at t=275190.1 vs `Fill "ginger"` at 275189.5. The app is right (one read per page view is the NTB2 design); the test's window counted a read the search can't cause.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | The race is real and is the bell's read: holding `push.js` until after the baseline makes the old assertion fail exactly as CI did, and the new one pass | Scratch spec (not committed) routes `**/assets/push.js` and releases it after the baseline; old `expect(calls.length).toBe(n)` → "Expected: 15 / Received: 16" on webkit and mobile; new `askedSince` assertions pass on both | |
| 2 | The test still fails when search asks the server | Mutations in `commons/admin/pets.js` / `views.js` (reverted): search calls `jc_admin_pets_list` → names lists it 5×, fail; search calls `jc_push_status` per keystroke → "Expected: <= 1, Received: 5", fail; households search calls `jc_admin_households_list` → fail. Both engines | |
| 3 | Same fix wherever a spec counts a window the bell can land in | `grep -rn "calls.length\|calls.slice(" tests/e2e/specs`: admin-pets, admin-households, community, shell use `askedSince`; pets.spec 1118 filters by `jc_pets_list` and is immune | |
| 4 | The four touched specs pass repeatedly on WebKit and Chromium | At least 5 repeats of the four specs on each engine, 0 failed, run where the load rule allows (CI; the Mac mini for WebKit only; nothing on the MacBook): full runs of the e2e workflow on one head, every job green each time (repeats that all must pass, not retries until one passes) | |
| 5 | CI green on the PR head | `gh pr checks <n>`: every check passes | |
