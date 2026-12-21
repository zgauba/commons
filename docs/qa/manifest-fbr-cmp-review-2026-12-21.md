# Manifest closeout review: FBR-a + CMP-a (2026-12-21)

Docs-only. Read-only queries on Supabase project `qrpxfssdeeuzmsmlbtbu` (list_migrations, SELECT counts, get_advisors security). No writes.

| Re-queried | Result |
|---|---|
| Migrations live vs files | 84 live = 84 files once HDR-a (#163) merged; `20261221140000 hdr_a_place` was live-only until then |
| `jc_` tables / RLS / policies | 67 / 67 / 0 (was 65) |
| `jc_` functions `public` / `jc_private` | 294 / 31 (was 276 / 25) |
| anon / authenticated callable `jc_` | 5 / 197 (was 5 / 185); SECURITY DEFINER 268 |
| User triggers in `public` | 5 (was 4) |
| Security advisors | same 5 categories, no new ones |
| SQL check count | 3801 (1651 + 2150), live re-run after HDR-a apply 2026-12-21 as reported by the coordinator; 3781 was FBR-a's figure. Not re-run here |

Not re-verified: all non-Supabase layers keep their 2026-12-20 dates. Delta attribution (inference from the FBR-a and CMP-a migration files, not isolated live): jc_private +6 and trigger +1 = FBR-a; tables +2 and 15 new public functions = CMP-a; 3 new public functions = FBR-a; HDR-a 0 functions (public 3+15=18, authenticated 3+9=12, both exact), no tables or triggers. HDR-a's migration is applied live by another lane; its PR (file, zgauba/commons#163: constraint `jc_communities_brand_place_check`, no function/grant/policy changes) is not merged, which is the whole 84 vs 83 gap.

## Merge evidence
TIER: 2
EVALUATOR: NOT READY head=03adcf8e914ba8810602cd298008e222a1b48e65 contract=none
CODE-REVIEW: critical=0 high=0 head=03adcf8e914ba8810602cd298008e222a1b48e65

Notes: evaluator said NOT READY because there is no contract file and it does not query the live DB (rows 1-3 HUMAN; the builder's live queries are above); code review had two LOW wording findings, fixed after it ran. Declared tier 1; merge-check computes tier 2 for this diff.
