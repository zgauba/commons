# WP-c — web push sender (server half) — review 2026-12-16

Scope: migration `20261216120000_wpc_push_send.sql` (queue, claim / done, Vault key reader, `jc_push_test`, enqueue
helper, retention, App Health data, `jc_health.push_ok`, two cron jobs), Edge Function
`supabase/commons/functions/jc-push-send/` (`index.ts` + `push.ts`), SQL slice `tests/sql/s59_push_send.test.sql`
(+ `00_grants` WP-c block, s58 P63 and s6 N09c widened), node tests `tests/push/`. Contract `docs/plans/WP-c-contract.md`.
Tier 3 (data / auth / cron / Vault). **Not applied live, function not deployed, cron not created, Vault untouched**:
lane rule; integration steps are in the contract.

Reviewers: `database-reviewer`, `security-reviewer`, `code-reviewer` (foreground, before any live step).

## Test runs

| Run | Result |
|---|---|
| SQL dry run 1 (before review fixes), with the migration | part 1 `ALL_TESTS_PASSED (1355)`, part 2 `(1940)` |
| SQL dry run 2 (after review fixes), with the migration | part 1 `ALL_TESTS_PASSED (1355)`, part 2 `(1951)` (baseline 1355 + 1870) |
| Fail-before (part 2, no migration) | `FAIL P63 authenticated push functions are not exactly WP-a's four + WP-c's jc_push_test` |
| Persistence check (read-only, after each run) | WP-c tables 0, functions 0, cron jobs 0, newest migration `20261216090000`, test communities / users 0, Vault `jc_push_vapid%` 0, `jc_health` md5 `21c1002…` unchanged |
| `cd tests/push && npm ci && node --test` | 11 pass, 0 fail (twice: before and after the fixes, 10 → 11 tests) |
| `node tests/push/bench.mjs` | 100 people × 2 devices: 82.7 / 70.6 / 68.3 ms CPU (limit 2 s) |
| Deno 2.9.9 (`deno run` of the RFC 8291 §5 vector with `npm:@block65/webcrypto-web-push@2.0.0`) | `RFC 8291 vector under Deno: MATCH`; `push.ts buildRequest under Deno: 4096 bytes, authorization,ttl,urgency,content-encoding,content-type` |
| Deno: `deno check --no-lock supabase/commons/functions/jc-push-send/index.ts` | clean (after `body as BodyInit`; TS 6 rejected `Uint8Array<ArrayBufferLike>` as a fetch body) |
| Deno: `deliver()` against a local 302 | `{"status":302,"error":null} target hits: 0` (manual redirect returns the real status, never followed) |

Library choice verified: `@block65/webcrypto-web-push@2.0.0` (MIT, Web Crypto only, ~2.2 M downloads / month on npm,
published 2026-09-15). Its only dependency `uint8array-extras` resolved to 1.6.0 in both Node and Deno.

## Findings and dispositions

### Database review (`database-reviewer`)

| # | Sev | Finding | Disposition |
|---|---|---|---|
| H1 | High | A WP-d upsert on a row being sent is swallowed when done marks it sent | **Fixed**: `jc_private.push_enqueue(...)` (WP-d's one way in) un-claims on conflict; `jc_push_test` too. s59 W100–W103, W109 |
| M1 | Medium | `n` check 1–999 would fail an organizer's save on a naive `n + 1` | **Fixed**: `least(n + 1, 999)` in the helper (W102) |
| M2 | Medium | A systemic 4xx (bad VAPID pair) strikes every device; 5 runs wipe all | **Fixed**: strikes only in a run that delivered somewhere (W104); contract row 3 re-agreed |
| L1 | Low | Missing / fractional row id slips past validation | **Fixed** (W107) |
| L2 | Low | No claim token; a very late done could touch a re-claimed row | **Accepted**: 150 s wall clock vs a 10-minute re-claim window |
| L3 | Low | Expiry close hits in-flight rows | **Fixed** (W108) |
| L4 | Low | No FK-supporting indexes for cascades | **Fixed**: `jc_push_queue_user`, `jc_push_queue_comm` |
| L5 | Low | `id::text = ref` casts are not sargable | **Fixed**: `nullif(ref, '')::uuid` |
| L6 | Low | Overlapping runs can pick locked people and return `[]` | **Accepted**: self-heals next minute; only above 100 due people |
| L7 | Low | Constraint swaps without `lock_timeout`; lane lists may drift | **Fixed**: `set local lock_timeout = '5s'`; list re-check is integration step 2 |
| L8 | Low | Missing VAPID key → function called every minute, canary red | **Fixed**: `jc_push_due()` false without the private key (W96b); keys-before-test note in integration step 4 |

Re-check of the fixes (same reviewer): H1, M1, L1, L3, L4, L5, L7, L8 fixed; L2, L6 accepted; no new Critical / High.

| # | Sev | Finding | Disposition |
|---|---|---|---|
| N1 | Medium | `bad_key` always struck: a library / runtime fault on our side would make every key look bad and wipe all devices | **Fixed**: `bad_key` strikes only in a run that delivered (like `fail`); `bad_endpoint` always (s59 W105, W105b) |
| N2 | Low | `push_enqueue` raises on a null expiry / bad kind or ref inside a WP-d trigger | **Deferred to WP-d**: its contract must call it inside `begin … exception when others` (WP-plan already requires exception-safe trigger bodies) |
| N3 | Low | A retried `jc_push_done` whose first call committed double-strikes `fail` devices | **Accepted**: needs a lost response after commit; worst case one extra strike of 5 |

### Security review (`security-reviewer`)

| # | Sev | Finding | Disposition |
|---|---|---|---|
| M1 | Medium | A garbage `p256dh` (passes WP-a's regex) makes every run fail, never removed | **Fixed** in the sender: encryption failure = `bad_device` / `bad_key`, not a run error, struck in any run that delivered somewhere (node test with the real library on the s58 fixture key; s59 W105, W105b). **Deferred**: point validation in `jc_push_subscribe` (WP-a's RPC; follow-up with WP-b, which owns the subscribe call) |
| M2 | Medium | Misconfigured VAPID → 401 / 403 everywhere → all devices deleted | **Fixed** (same as DB M2) |
| M3 | Medium | `uint8array-extras ^1.5.0` not pinned inside the function holding keys | **Accepted for this PR, deferred to integration**: Supabase bundles npm dependencies at deploy time (the version is fixed per deploy, not per request); integration records the resolved version after deploy (`get_edge_function`) and the next change vendors or pins via `deno.json` + lock if the bundle shows anything but 1.6.0. I can't confirm Supabase's resolution rule beyond that. |
| L1 | Low | Raw exception text into the log and response | **Fixed**: class name only (`errName`), DB messages capped at 200 |
| L2 | Low | Sender trusts stored endpoints | **Fixed**: `allowedEndpoint` re-check before any fetch → `bad_device` / `bad_endpoint` (node test incl. `169.254.169.254`) |
| L3 | Low | 90-day retention deletes working devices | **Fixed**: delivery refreshes `last_seen_at` (W106) |
| L4 | Low | Replaced bodies from repo, not live | **Fixed in process**: bodies were pulled live with `pg_get_functiondef` before writing (md5 `21c1002…` for `jc_health`); integration step 2 diffs again |
| L5 | Low | `jc_health` (anon) exposes a global `push_ok` | **Accepted**: a yes / no flag, by design (contract row 7) |
| L6 | Low | `NO_DEVICE` check before the rate limit | **Accepted**: one indexed count per call |
| L7 | Low | Any 48-hex header costs one RPC | **Accepted**: same as `jc-photo-purge` |

### Code review (`code-reviewer`)

| # | Sev | Finding | Disposition |
|---|---|---|---|
| M1 | Medium | A throwing worker skips the release of unreached people | **Fixed**: `Promise.allSettled`, release fill outside the `try` (node test: `devices: null` person) |
| M2 | Medium | Out-of-range status → `fail` → done refuses the batch; one done failure re-sends 100 people | **Fixed**: `classify` maps < 100 / > 599 / non-integers to `transient`; done retried once |
| L1 | Low | Unknown kind gets the test text | **Fixed**: generic "There's an update on Commons." (node test) |
| L2 | Low | Test gaps (pool, budget, mixed results) | **Fixed**: 25-person pool test (peak 10), budget release, malformed person |
| L3 | Low | `slice(0, 80)` can split an emoji; error text in logs | **Fixed**: code-point truncation (node test); class names only |

### Code re-review at `cee3f78` and `5a4d48e` (`code-reviewer`)

| # | Sev | Finding | Disposition |
|---|---|---|---|
| R-M1 | Medium | `sendOne` duplicated `buildRequest`, so tests and the bench exercised a second request path, not production's | **Fixed** in `5a4d48e`: `sendOne` builds through `buildRequest` (`BuildError` stage `sign` → transient + note, `encrypt` → `bad_device` / `bad_key`). Re-check at `5a4d48e`: closed, no new findings, 11/11 node tests |
| R-L1..L3 | Low | At-least-once resend after a throw; a failed `jc_push_done`; 500 body text | Accepted (notes, no action) |

## Evaluator

| Round | Head | Contract | Result |
|---|---|---|---|
| 1 (final) | `cee3f78` | `9030e8f2` | NOT READY: rows 4-6 FAIL (`node --test tests/push/` runs no tests on Node 26 with a directory argument) → Proof spelling re-agreed to `cd tests/push && npm ci && node --test` |
| 2 (final) | `5a4d48e` | `2dda96a4` | NOT READY: PASS 2 (rows 4, 5) · FAIL 0 · DEFERRED 2 (11, 12) · HUMAN 9 |

Round 2 HUMAN rows and why:
- Rows 1, 2, 6 (SQL part), 7, 8, 9: the proof is a dry run against the linked live database (always rolls back), which the evaluator may not reach. This lane ran them: part 1 `ALL_TESTS_PASSED (1355)`, part 2 `ALL_TESTS_PASSED (1951)`; persistence check clean (see Test runs).
- Row 3: **weaker re-agreement (self)**: a redirect / other 4xx / `bad_key` strikes a device only in a run that delivered to at least one device (guards against a misconfigured VAPID key wiping every device). Needs Zeeshan's accept.
- Row 2 re-agreement labelled tighter; rows 4-6 equivalent.
- Row 10: bench PASS (62.9-82.9 ms CPU for 100 people x 2 devices, about 4% of 2 s); the live figure needs the deploy.
- Row 13: live devices after deploy.

## Plan conformance

| Plan item (`docs/plans/WP-plan.md`, WP-c) | Result |
|---|---|
| `jc_push_queue` outbox, claim / done service_role only | FOLLOWED |
| Vault reader `jc_push_vapid` service_role only | FOLLOWED |
| `jc_push_test` 5 / hour, caller only, no quiet hours | FOLLOWED |
| Retention, App Health line (shared-changes), `jc_health` 30-min backlog flag | FOLLOWED (App Health UI line in `WP-c-shared-changes.md`, applied at integration) |
| Cron every minute, calls only when due | FOLLOWED |
| Edge Function: nonce gate, RFC 8291 / 8292, explicit status handling, TTL ≤ 12 h, Urgency normal, ends in `jc_push_done` with first error, ≤ 100 people | FOLLOWED |
| WP-a deferrals: organizer re-check, endpoint de-dupe, manual redirects + timeout + size cap, status-only `last_error` | FOLLOWED |
| Premortem rows | FOLLOWED (code re-review) |
| Send Me a Test button | DEFERRED (contract row 12, after WP-b zgauba/commons#80 merges) |

## Merge evidence

TIER: 3 (data / auth: migration, Vault reader, service_role RPCs, Edge Function)
EVALUATOR: NOT READY head=5a4d48e954902a461d480816a23477c3707891e3 contract=2dda96a4
CODE-REVIEW: critical=0 high=0 head=5a4d48e954902a461d480816a23477c3707891e3

Not merge-eligible: touches `supabase/`, needs the live apply at integration, and has HUMAN rows for Zeeshan.
