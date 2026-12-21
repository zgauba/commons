# Manifest closeout review: FBR-a + CMP-a (2026-12-21)

Docs-only. Read-only queries on Supabase project `qrpxfssdeeuzmsmlbtbu` (list_migrations, SELECT counts, get_advisors security). No writes.

| Re-queried | Result |
|---|---|
| Migrations live vs files | 84 live vs 83 files. Live-only: `20261221140000 hdr_a_place` (HDR-a applied before its PR merged) |
| `jc_` tables / RLS / policies | 67 / 67 / 0 (was 65) |
| `jc_` functions `public` / `jc_private` | 294 / 31 (was 276 / 25) |
| anon / authenticated callable `jc_` | 5 / 197 (was 5 / 185); SECURITY DEFINER 268 |
| User triggers in `public` | 5 (was 4) |
| Security advisors | same 5 categories, no new ones |
| SQL check count 3781 | taken from `docs/plans/FBR-contract.md`, not re-run live |

Not re-verified: all non-Supabase layers keep their 2026-12-20 dates. Delta attribution (inference from the FBR-a and CMP-a migration files, not isolated live): jc_private +6 and trigger +1 = FBR-a; tables +2 and ~14 new public functions = CMP-a; 3 new public functions = FBR-a; HDR-a ≈ 0 to 1 function, no tables or triggers. HDR-a's migration is applied live by another lane; its PR (file) is not merged, which is the whole 84 vs 83 gap.
