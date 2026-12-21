# HDR plan — review note (2026-12-21)

Plan-only PR (`docs/plans/HDR-plan.md`, `docs/plans/HDR-contract.md`, `docs/plans/ROADMAP.md`); no code, no `commons/` or `supabase/` changes.

- **Intent check** (`intent-check` agent, fresh context, against Zeeshan's ROADMAP words on the HDR line and his 2026-12-21 "1. yes... 2. yes"): two rounds.
  1. FIX (0eea6521): row 2's live re-run and row 1's live `jc_config_get` query were labelled post-merge; `/db-rehearse` runs them before ship, so they are now pre-merge proofs.
  2. **PASS (2df6fb5f)**, committed alone in 624b612.
- **ROADMAP:** NTB3 (short card, tap opens the fix page) and HDR's "Organizer in an organizer's default bar until they customise it" now read as confirmed by Zeeshan 2026-12-21. The latter is a `Decided (Zeeshan)` line in the contract, not an open question.
- **DB change:** planned in HDR-a (`jc_communities.brand.place` + a check constraint; no function, grant or policy change). Not drafted or rehearsed here; HDR-a runs `/db-rehearse`. Its version must follow `20261221130000` (CMP-a, applied live, PR #155 open).
- **Live read-only check (2026-12-21):** both communities have `brand = {}`; 83 migrations live vs 82 files on main (CMP-a and FBR-a applied, their PRs open).
- Code review: not applicable (no code). Review at build time per `/ship-pr`.
