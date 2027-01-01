# Pets "out on their own" line: review note (2027-01-01)

Tier 1, copy only. No reviewer agent.

| Where | Was | Now | Why |
|---|---|---|---|
| A pet's page, `pt_out_none` (EN, AR) | Only the household sees these reports | The household and the community's pet admins see them | `jc_pet_sight_from` also returns them to anyone with `jc_admin_has('pets')` |
| Help, Organizers: Community, Requests (AR) | "all of the above", with one more line below it | "all the other requests" | Matches the English |

Tests: `pets.spec` and `hlp-help`, Chromium, 204 passed. `pets.spec` holds the new English line.

## LGH row 11 (post-merge), zgauba/commons#311

Merge `0f32c834`: the 12 changed files on commons.ae are identical to `main`; `compare_live.sh` PASS, 2578 the same, 0 unexplained.

## Safari on the Mac mini, full run on `0f32c834`

26.7 min, 3,056 passed, 1 failed: `pin-row` row 4, Community Cats, Arabic. Cause: the test widens the tabs, then measured the bar
once, before the app's ResizeObserver redrew it. The failure's 0.4477 is exactly the old width's share minus the new one's.
The app redraws correctly; the test now waits for it. Row 4's four bar tests, 25 times each on the mini: 100 passed.

## Manifest (2027-01-02)

`docs/architecture.md`: #311's migration added. Live re-read: 121 migrations, newest `20270109100000`; 121 files in the repo.
