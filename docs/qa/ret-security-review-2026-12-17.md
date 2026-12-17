# RET — security review, 2026-12-17

Reviewer: `security-reviewer` agent (read-only; live SELECTs only). Scope: the RET migration, `tests/sql/s64_ret_retention.test.sql`,
`commons/cats/log.js`, `commons/assets/strings/ret.js` and the pages that load it. Verdict: no Critical or High; safe on privilege
and injection grounds.

Checked and clean: no new callable surface (`jc_private.records_retention()` and `jc_private.account_forget(uuid[])` revoked from
public, anon, authenticated and service_role; not in `public`); every SECURITY DEFINER body pins `search_path`; replaced functions keep
their live ACLs; the cron job runs as postgres; the `log.js` change renders only a constant string through the existing escaped meta
line (`it.former === true` strict check); no cross-community effect (per-row predicates; deleting an auth user is global already).

| ID | Severity | Finding | Disposition |
|---|---|---|---|
| R1 | Medium | Names on Cats rows whose author was deleted before this change can't be matched (live: 8 `jc_cat_sightings` with `logged_by` null and a name) | **Accepted, by contract decision** ("No backfill of Cats names"): the 8 rows are `e2e` sample sightings imported without an author, name "Sample data" (re-read 2026-12-17); a nightly "author gone, blank the name" sweep would also blank imported attributions. Contract row 5 checks they stay 8 = 8 at the live apply. No real volunteer has deleted an account (Cats is off in Jubail). |
| R2 | Medium | `former` = author gone and no name could mislabel a row anonymised for another reason; incidents use `logged_by is null` only | **Accepted.** Incidents store no name (joined at read), so author gone is the only signal there; no other path blanks `logged_name`. |
| R3 | Low | `sqlerrm` stored in `jc_maintenance_log` can quote a value in some error classes | **Accepted.** Same pattern as the live moderation-alert block; the table is RLS-on with no API grants and `jc_maintenance_status` is service_role only; `jc_health` returns booleans. |
| R4 | Low | Pet deletes unguarded inside `jc_pets_retention` | **Fixed** (database review F2; s64 RT54). |
| R5 | Low | `records_retention`'s own log insert is unguarded | Accepted: a failure there makes the job stale, which the canary reports after 36 h. |
| R6 | Low | Scrubbed rows keep other keys (e.g. `event_admin_revoke` keeps `link_id`) | Accepted: `jc_event_admin_links.used_by` is SET NULL, so a link can't re-identify the account. |

Added after this review (database review F1): `jc_admin_member_remove(…, true)` now forgets the account too and never logs a deleted id
(s64 RT51–RT53).
