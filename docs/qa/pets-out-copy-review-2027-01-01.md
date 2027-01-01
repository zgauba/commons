# Pets "out on their own" line: review note (2027-01-01)

Tier 1, copy only. No reviewer agent.

| Where | Was | Now | Why |
|---|---|---|---|
| A pet's page, `pt_out_none` (EN, AR) | Only the household sees these reports | The household and the community's pet admins see them | `jc_pet_sight_from` also returns them to anyone with `jc_admin_has('pets')` |
| Help, Organizers: Community, Requests (AR) | "all of the above", with one more line below it | "all the other requests" | Matches the English |

Tests: `pets.spec` and `hlp-help`, Chromium, 204 passed. `pets.spec` holds the new English line.

## LGH row 11 (post-merge), zgauba/commons#311

Merge `0f32c834`: the 12 changed files on commons.ae are identical to `main`; `compare_live.sh` PASS, 2578 the same, 0 unexplained.
