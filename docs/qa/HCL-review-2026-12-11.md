# HCL — Halloween leftovers cleanup — review 2026-12-11

Scope: delete `commons/assets/canonical.js` (only forwarded the github.io copy; zgauba.github.io went private 2026-12-11)
and its `<script>` in 8 pages; `_headers` comment; admin.js comment; stub/landing.spec; docs; migration
`20261211130000_hcl_drop_halloween_archive_link.sql` + `tests/sql/s46_halloween_link.test.sql`.
Tier 3 (live data change). Contract `docs/plans/HCL-contract.md` (intent PASS e90b458a after Zeeshan's Approve).

## Rehearsal
- Dry run (full suite + migration, two parts, rolled back): 1,067 + 1,208 = **2,275 checks** (2,274 before + HL01).
- s46 alone against live before the migration: `FAIL HL01 1 communities still carry halloween_archive` (the test bites).
- Nothing persisted: jubail still carries the key, 0 `test%` communities.
- Before: jubail links = `{"halloween_archive": …}` only; e2e links `{}`. Expected after: both `{}`
  (md5 99914b932bd37a50b983c5e7c90ae93b); modules md5 e2e 6226cc15…, jubail f08d037d… must not change.

## Database review (database-reviewer)
CRITICAL / HIGH / MEDIUM: none. LOW (all accepted, no action): `links` is `not null` + object-checked, so `-`/`?`
are safe; `{}` breaks no reader (events.js reads only `links.whatsapp`; `jc_config_get` passes links through);
idempotent; no triggers on `jc_communities`; not logged in `jc_admin_log` (migration + contract are the audit trail);
replay order fine; test is a real check. **Verdict: SAFE TO APPLY.**

## Security review
Not run: no function, grant, policy, auth or PII change; the migration removes one public URL from config data.

## Local tests
landing + account + home specs: 170 passed (all browser projects).

## Code review (code-reviewer, head 9ecc8bb)
0 CRITICAL / 0 HIGH. Nothing else references canonical.js (no service worker; update.js has no asset list; no spec
counts scripts; CSP unaffected). LOW, all accepted: (1) `.claude/auto-merge.json` still lists the deleted file in its
deny paths: harmless, and a gate file, so left as is (it also blocks re-adding the file without review);
(2) a double blank line in landing.spec.js where the removed test was: cosmetic, left; (3) review file missing: fixed
(this file).

## Live apply (Zeeshan "apply", 2026-12-11)
One transaction: migration + history row `20261211130000`. After: jubail and e2e `links` = `{}` (md5 99914b93…, as
expected); `modules` md5 unchanged for both (e2e 6226cc15…, jubail f08d037d…); history row present; live suite
1,067 + 1,208 = **2,275 checks** passed (includes HL01).
