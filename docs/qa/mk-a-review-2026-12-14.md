# MK-a review — Marketplace, Buy & Sell (database) — 2026-12-14

Scope: `supabase/commons/migrations/20261214200000_mk_a_marketplace.sql` (not applied live: the integrator applies it), `tests/sql/s53_marketplace.test.sql` (new), `tests/sql/00_grants.test.sql` (+17 expected functions), `tests/sql/s45_module_switch.test.sql` (MS11: `marketplace` switchable; `borrow`, `Marketplace` refused), `tests/sql/s13_hardening.test.sql` (H07a allow-list + `jc_market_report`, `jc_market_get`: caller's own rows only), `docs/plans/MK-*`.
Tier 3 (data / PII / migration). Reviewers: database-reviewer, security-reviewer, code-reviewer (af7a3e9), code-reviewer re-review (9d3b015).

## Test runs (`/db-rehearse` rolled-back dry run against JubailCommons `qrpxfssdeeuzmsmlbtbu`, migration included)

| Run | Head | Part 1 | Part 2 |
|---|---|---|---|
| 1 (before reviews) | af7a3e9 | `ALL_TESTS_PASSED (1154 checks)` | `ALL_TESTS_PASSED (1478 checks)` |
| 2 (after fixes) | 9d3b015 | `ALL_TESTS_PASSED (1154 checks)` | `ALL_TESTS_PASSED (1487 checks)` |

Nothing persisted after either run: live counts of `jc_market_*` tables 0, functions 0, `jc_pet_photos.listing_id` 0, cron `jc-market-purge` 0, `testville%` communities 0, `@s53.test` users 0.
Mutations (each made the slice fail, so the checks bite): drop the 22-day lapse from `jc_market_visible` → MK41; auto-hide at 2 homes → MK68 path; members read any listing photo → MK27c; contact returned always → MK41d; drop the member-home photo clause → MK101d; drop the relist double-tap branch → MK46e.

## Findings and dispositions

| # | Reviewer | Sev | Finding | Disposition |
|---|---|---|---|---|
| 1 | code / db / security | MEDIUM | Double submit of one new `p_id` → raw 23505 (lookup before the account lock) | **Fixed**: account lock before the lookup in save; relist double tap returns the listing (MK46e). Concurrency itself can't be exercised in one session; sequential repeat MK06 |
| 2 | code | MEDIUM | Relist ran caps before its state check; MK47 accepted two answers | **Fixed**: lookup + state first, caps after; MK47 → `NOT_FOUND` only |
| 3 | code | MEDIUM | "Relist keeps its photos" unproved | **Fixed**: l3 gets a photo before expiry; MK46b asserts it after relist |
| 4 | db | MEDIUM | Past day 90 before the job: `ended` card shown but dismiss / relist / `can_relist` refused | **Fixed**: all three accept `open and expires_at <= now()` (MK44c) |
| 5 | security | MEDIUM | A removed member (account kept, home detached) still reads numbers and photos | **Fixed**: list (non-mine), get (non-owner), report → `NO_HOME`; photo read needs a home in the community (MK101d–f); contract "Decided (Claude)" line |
| 6 | security | MEDIUM | Bulk number harvest via get (no reveal throttle) | **Accepted**: the poster publishes the number to their community for WhatsApp contact (plan D-decisions); list never carries it; now home holders only (#5); a reveal throttle would need a per-view log of who looked at whose number, i.e. new personal data. Flagged to the coordinator for Zeeshan |
| 7 | code | LOW | Row 2 wording vs poster seeing own number on hidden / lapsed | **Fixed**: number only while visible, poster included (MK41d); contract Decided line |
| 8 | code | LOW | MK23c passed for the wrong reason (borrow kind already refused) | **Fixed**: removed; the Borrow category CHECK is proved in MK-d's slice |
| 9 | db / security | LOW | Per-home cap not serialized | **Fixed**: home advisory lock (user → home → community) |
| 10 | db | LOW | Board sort not index-backed | **Fixed**: `jc_market_listings_board` = `(community_id, coalesce(relisted_at, created_at) desc, id) where state = 'open'` |
| 11 | db | LOW | Expired listing can't be withdrawn early | **Accepted**: invisible to everyone but the poster; photos retired at 30 days |
| 12 | db | LOW | Relist after 30 days of expiry | **Fixed**: refused (MK49g) |
| 13 | db | LOW | `+971 (0)50…` normalised to a wrong number | **Fixed**: `+9710…` refused (MK07) |
| 14 | db | LOW | Rollback header gaps (CHECK restore order, module keys) | **Fixed**: header steps (6)–(7) |
| 15 | db | LOW | Same-home neighbour may report; FK-side indexes; null-home reporters | **Accepted**: harmless at this size; null-home reporters now refused (#5) |
| 16 | security | LOW | Signed photo URLs outlive hide / removal | **Deferred** to MK-b: client signed-URL TTL ≤ 5 min |
| 17 | security | LOW | Poster's own photo read ignores the switch | **Accepted**: owner's own photo; close works with the switch off by design |
| 18 | security | LOW | Number lingers in the DB if the nightly job keeps failing | **Accepted**: reads hide it by time; `jc_maintenance_status` lists `market_purge` (stale after 36 h) |
| 19 | security | LOW | Auto-hide counts any reason; unhide / dismiss unthrottled | **Accepted**: 3 homes is Zeeshan's decided threshold; admins clear it |
| 20 | security | INFO | Free text must be escaped on render; reporters told not to sign notes | **Deferred** to MK-b (`textContent`; note hint copy) |
| 21 | security | INFO | No per-poster block after a removal | **Accepted** for v1 |
| 22 | code (re-review) | LOW | A lapsed-but-open listing at the exact open cap is refused relist until the job runs | **Accepted**: window under a day; the job flips it to expired |

## Evaluator

### Round 1 (final), head 9d3b015, contract 9f7000d4

| # | Verdict | Evidence (short) |
|---|---|---|
| 1 | HUMAN | proof runs only on live JubailCommons (evaluator barred); s53 MK01–MK14 present; pastes build |
| 2 | HUMAN | same; MK20–MK27 |
| 3 | HUMAN | same; MK40–MK52 |
| 4 | HUMAN | same; MK60–MK69 |
| 5 | HUMAN | same; MK80–MK89 |
| 6 | HUMAN | same; s30 / s34 / s38 unchanged (empty diff); MK100–MK108 |
| 7 | HUMAN | same; 00_grants only adds the 17 names; s45 tighter; s13 H07a widened like CC-7a (caller-only rows) |
| 8 | DEFERRED | Post-merge: needs the integrator's live apply |

PASS 0 · FAIL 0 · DEFERRED 1 · HUMAN 7 · CI-LATER 0 → NOT READY (HUMAN rows: Zeeshan accepts the dry-run output above, as for SN-2a / AAC / RE-2).

Code reviewer's last line (re-review of 9d3b015):
CODE-REVIEW quoted: critical=0 high=0 head=9d3b01580d220cb8c822b141153aa6d9cd89e1e8

## Rebase onto R6a (live) — round 2

Brought up to `origin/feat/r6a-db` after R6a (20261214170000) and PV2a (20261214160000) went live. The work was rebased locally (head f8fc34f, reviewed and evaluated below). A force push is blocked by the local git guard, so the branch carries a merge commit (39a4975) whose tree is byte-identical to f8fc34f (`git diff f8fc34f 39a4975` is empty).
Conflicts: `00_grants` (R6a's 5 info functions + MK's 17, both kept) and `s45` MS11 (`community` and `marketplace` both switchable; `borrow`, `''`, `Events`, `directory`, `Community`, `Marketplace` refused).
The 5 replaced bodies were regenerated from live `pg_get_functiondef` (read-only) plus MK-marked lines only. Live vs migration:
- `jc_admin_module_set`: + `'marketplace'` in the list (R6a's `'community'` kept).
- `jc_admin_module_label_set`: + `'marketplace'` in the list and the built-in `"marketplace": ["Marketplace", "Market", "السوق"]`.
- `jc_maintenance_status`: + `('market_purge')`.
- `pet_photo_can_read` / `_can_write`: + the MK `or exists (...)` listing branch; live branches unchanged.

Version 20261214200000 is unique (live has …100000, …160000, …170000).

Dry run (tree f8fc34f): part 1 `ALL_TESTS_PASSED (1190 checks)`, part 2 `ALL_TESTS_PASSED (1561 checks)`; nothing persisted (live counts 0).

Re-reviews of the change (f8fc34f):
- database-reviewer: 0 findings. It diffed the live definitions itself; the CHECK lists start from live.
- security-reviewer: 0 findings. All pets / stray / cats branches are text-identical; the MK branch keeps its protections.
- code-reviewer: 0 findings.

### Round 2 (final), head f8fc34f, contract b8a2cd09

| # | Verdict | Evidence (short) |
|---|---|---|
| 1–7 | HUMAN | proofs run only on live JubailCommons (evaluator barred); s53 cases present; Check / Proof cells unchanged since e9bad0a; changed tests not weakened |
| 8 | DEFERRED | Post-merge: the integrator's live apply |

PASS 0 · FAIL 0 · DEFERRED 1 · HUMAN 7 · CI-LATER 0 → NOT READY (Zeeshan accepts the dry-run output).

Code reviewer's last line (re-review of f8fc34f):
CODE-REVIEW quoted: critical=0 high=0 head=f8fc34f8c84898f6cd35fafde29a4e179467c646

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=f8fc34f8c84898f6cd35fafde29a4e179467c646 contract=b8a2cd09
CODE-REVIEW: critical=0 high=0 head=f8fc34f8c84898f6cd35fafde29a4e179467c646

## Integration record (live apply, 2026-12-14, by the coordinator)

- **Rehearsal** from the tree of `origin/feat/mk-a-db` (9e9430f, R6a merged in): part 1 `ALL_TESTS_PASSED (1190 checks)`, part 2 `ALL_TESTS_PASSED (1561 checks)` = 2,751.
- **Persistence check before apply**: 0 `jc_market%` tables, 0 `jc_market%` functions, 0 `listing_id` column on `jc_pet_photos`, 0 `jc-market-purge` job, 0 history row `20261214200000`.
- **Apply**: `begin;` + the migration + `insert into supabase_migrations.schema_migrations (version, name, statements) values ('20261214200000','mk_a_marketplace',array[]::text[]);` + `commit;`, via `supabase db query --linked -f`.
- **Row 8 (live)**:
  - Function bodies: all 29 functions created or replaced by the migration have `md5(prosrc)` equal to the file's body (29 / 29), including the regenerated shared `jc_admin_module_set` and `jc_admin_module_label_set`. `jc_admin_module_set` accepts both `community` and `marketplace`.
  - History row `20261214200000 / mk_a_marketplace` present.
  - `jc_communities.modules` after = before: no `marketplace` key on `jubail` or `e2e` (off everywhere); `community` still on for `e2e` only.
  - `cron.job` `jc-market-purge` active, schedule `40 3 * * *`.
  - 2 tables (`jc_market_listings`, `jc_market_reports`), 0 listing rows.
- **Live suite after apply** (no migration argument, rolled back): 1,190 + 1,561 = **2,751 checks**.
- **Security advisors**: the same 5 categories. `rls_enabled_no_policy` 52 (the two new tables, by design: RPC-only); `authenticated_security_definer_function_executable` 159 (+17 MK RPCs); anon-callable stays 3 (no market function open to signed-out users); `extension_in_public` 1; leaked-password 1.

Row 8: PASS (integrator, live). Rows 1–7: the dry-run output above is the proof (evaluator barred from live).
