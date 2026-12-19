# CGT — shared changes for Zeeshan's review (applied at integration, one lane at a time)

CGT changes no protected file: `git diff origin/main --stat -- <protected files>` is empty. The app changes are in
`account/account.js`, `home/home.js` and `assets/update.js` (not protected); no new strings (the existing
`update_ready` key is reused). The two edits below are the docs that integration updates.

| # | File, location | Before → after | Why | Proof |
|---|---|---|---|---|
| S1 | `docs/plans/ROADMAP.md` line 1031 (R8 "CNS follow-ups, decided") | "**Server-side consent gate: pre-launch, approved.** Follow-up join / claim / invite-accept RPCs … Needs `/plan-change` + `/db-rehearse`." → the same line ending "**Built (CGT, PR #&lt;n&gt;; `docs/plans/CGT-contract.md`): `jc_join_v2` / `jc_home_claim_v2` / `jc_invite_accept_v2`; old RPCs answer `APP_OUTDATED` after CGT-b.**" | Plan of record shows it done | The merged PR |
| S2 | `docs/plans/ROADMAP.md` line 41 (pre-launch list) | "· **CNS server-side consent gate** (Zeeshan 2026-12-19; R8 "Legal pack")." → remove that item once CGT-b is live | Done | Row 11 of the contract (live probe) |
| S3 | `docs/architecture.md` header (LAST VERIFIED) + the Supabase RPC / migrations layer | Add: `20261219200000 cgt_a_gated_rpcs` and `20261219210000 cgt_b_old_rpcs_refuse` with their apply dates; the join / claim / invite-accept RPCs the app calls are now the `_v2` names (consent-gated: `CONSENT_REQUIRED`); `jc_join`, `jc_home_claim`, `jc_invite_accept` keep their signatures and answer `APP_OUTDATED`; bodies live in `jc_private.*_core`; the SQL suite's `tests/sql/00_cgt_shim.sql` routes the old names to the `_v2` RPCs for the slices; new check counts | Live infra wins over docs | The live re-run after each apply |
| S4 | `docs/plans/PARALLEL-lanes.md` (not protected; listed so the lanes table stays complete) | Add a row: `CGT \| Server-side consent gate (ROADMAP R8 CNS follow-ups) \| feat/cgt-* \| 20261219200000 + 20261219210000` | Migration versions are reserved in that table | — |

## Apply order at integration (contract row 9; also in both migration headers)
1. Apply `20261219200000_cgt_a_gated_rpcs.sql` (+ history row). Safe on its own: the old RPCs are untouched.
2. Merge the PR: commons.ae now calls the `_v2` RPCs.
3. Wait **at least 10 minutes** after the deploy (update.js: two 2-minute polls + margin).
4. Apply `20261219210000_cgt_b_old_rpcs_refuse.sql` (+ history row). Re-run the full SQL suite on live (no migration
   arguments): s68 then runs its stage-b checks (CG10–CG11).
5. Live probe (contract row 11): a signed-in `jc_join` answers `APP_OUTDATED`; one join on commons.ae with the box ticked works.
