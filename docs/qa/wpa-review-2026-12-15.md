# WP-a review — web push subscriptions + preferences (database) — 2026-12-15

Scope: `supabase/commons/migrations/20261216090000_wpa_push_subs.sql`, `tests/sql/s58_push_subs.test.sql`,
`tests/sql/00_grants.test.sql`. Contract `docs/plans/WP-a-contract.md`. Reviewers: database-reviewer, security-reviewer
(both read d08c845). Tier 3 (`/db-rehearse`).

## Rehearsal

| Run | Result |
|---|---|
| Dry run part 1 / part 2 with the migration (after review fixes) | `ALL_TESTS_PASSED` 1,355 + 1,870 = 3,225 checks (previous 3,141 + 84 new) |
| Same parts without the migration (fail-before) | part 1 `FAIL G02` (the 4 functions missing from the callable list); part 2 `relation "public.jc_push_subs" does not exist` |
| Persistence check (read-only, live) | tables 0 · functions 0 · Vault `jc_push_vapid_*` 0 · testville58 communities 0 · s58 users 0 · bucket rule unchanged · history row 0 |

## Database review — `DB-REVIEW: critical=0 high=0`

| # | Sev | Finding | Disposition |
|---|---|---|---|
| 1 | Medium | `community_id` had no `on delete cascade`: removing a community with a push row would fail | **Fixed**: `on delete cascade`; test P107 |
| 2 | Low | 5-device cap is race-safe only through `jc_rate_take`'s try-lock; a double tap gets `RATE_LIMITED` | **Accepted**; WP-b treats `RATE_LIMITED` on subscribe as retry-later |
| 3 | Low | An endpoint can move between accounts without proof of key ownership (DoS of that device only; endpoints are unguessable) | **Accepted** as designed (shared devices) |
| 4 | Low | `event_todo` checked only when saved | **Deferred to WP-c/WP-d**: the sender re-checks admin scope at send time (contract row there) |
| 5 | Low | `last_error` unbounded | **Fixed**: `check (char_length(last_error) <= 500)`; test P108. WP-c writes a status code / fixed text only |
| 6 | Low | Community index only serves the FK at this size | **Accepted**; revisit with WP-c's fan-out query |
| 7 | Low | Rollback didn't name the history row | **Fixed** in the header |

## Security review — `SEC-REVIEW: critical=0 high=0`

Parser probes (userinfo, ports, IDN, uppercase, trailing dot, backslash, percent-encoding, IP literals, whitespace,
lookalike suffixes) all refused; no cross-account read / write path; Vault helper not callable by anon / authenticated;
no secrets in the tree.

| Sev | Finding | Disposition |
|---|---|---|
| Medium | `event_todo` survives a lost admin grant | **Deferred to WP-c/WP-d** (same as DB #4): re-check at enqueue / send, drop the kind for non-admins, SQL test |
| Low | Host case / `?` / `#` give distinct rows for one push target (duplicate sends, not an allow-list bypass) | **Deferred to WP-c**: the sender de-duplicates by canonical URL |
| Low | Any path accepted on allowed hosts | **Deferred to WP-b/WP-c**: path prefixes checked against real browsers at WP-b's device check (a `Re-agreed` line if tightened); WP-c fetches with `redirect: "manual"`, short timeout, size cap |
| Low | `*.notify.windows.com` label allows leading / trailing hyphen | **Accepted** (Microsoft-controlled zone) |
| Low | Endpoint move = silent DoS of the old device | **Accepted**; WP-b re-subscribes on `this_device = false` at app open |
| Low | Endpoint is a stable device id; `last_error` free text | **Deferred**: WP-b discloses what is stored on the Notifications screen; WP-c writes no response bodies |

## Gate (`/db-rehearse` step 5)

Rehearsal passed · persistence clean · both reviews 0 critical / 0 high, the one Medium fixed (the other Medium is a
WP-c/WP-d sender rule, not a WP-a defect) → apply.
