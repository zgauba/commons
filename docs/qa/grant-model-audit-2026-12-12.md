# Grant-model structural audit — 2026-12-12

R7 item "structural audit of the grant model" (ROADMAP Build order, R7 items on the launch path; synthesis S4, KG 14).
Read-only: no app code, migration or live data changed. Target project JubailCommons (`qrpxfssdeeuzmsmlbtbu`) only.

## Method and evidence labels

- **Verified (live)**: function body read with `pg_get_functiondef` / `prosrc`, or a SELECT-only query run on
  2026-12-12 against `pg_proc`, `pg_constraint`, `pg_attrdef`, `has_function_privilege` and grant-table counts.
- **Verified (repo)**: read in `commons/` or `tests/`.
- **Inferred**: reasoned from verified facts, not executed.
- The repo migrations were not diffed function-by-function against live. The manifest (LAST VERIFIED 2026-12-11)
  records 59 migrations = 59 files, so the live bodies are taken as the current migration state. Inferred.
- No codes, tokens, emails or user ids appear here. Counts only.

## Structural facts every finding depends on

| # | Fact | Evidence |
|---|---|---|
| S1 | `jc_accounts` PK is `user_id`: one community per account. | Verified (live) `jc_accounts_pkey` |
| S2 | `jc_admin_grants`, `jc_module_admins` and `jc_event_admins` all have FK `(user_id, community_id) → jc_accounts(user_id, community_id) ON DELETE CASCADE`. So a grant's community is always the holder's account community, and account deletion removes every grant row. No ON UPDATE CASCADE, so moving an account's community would fail while it holds grants. | Verified (live) `pg_constraint` |
| S3 | No function writes `jc_accounts.community_id` (only `display_name` / `prefs` / name-clear updates). | Verified (live) prosrc search for `update jc_accounts`; Inferred that none of the three sets `community_id` (read `jc_admin_member_name_clear` gate only) |
| S4 | PKs `jc_admin_grants (user_id, scope)` and `jc_module_admins (user_id, scope)`: one row per person per scope, whatever the community. | Verified (live) |
| S5 | Live grant state (counts only): codes `e2e` join / community / events, `jubail` community. Code grants: 1 (`e2e` community, fresh). Module roles: `e2e` cats 2, events 1, pets 2. Event admins: 0. Open event-admin links: 0. Open module-admin links: 0. `jc_community_admin_count`: `e2e` 1 (the code grant above), `jubail` 0. | Verified (live) |
| S6 | Event-admin links default to 72 h (`now() + '72:00:00'`). | Verified (live) `pg_attrdef` |

**Consequence:** every "no community filter" finding is latent today (S1 + S2 + S3). It turns live the day an account
can move community, hold two communities, or a super-admin exists. That matches the AAC security review.

## Privilege hygiene — PASS

| Check | Result | Evidence |
|---|---|---|
| Every grant-related `jc_` function is `SECURITY DEFINER` with `search_path=public, pg_temp` | Yes. 0 SECURITY DEFINER functions in `public` or `jc_private` without a `search_path` setting. | Verified (live) |
| EXECUTE to PUBLIC on any `jc_` function | None | Verified (live) `aclexplode` |
| anon EXECUTE | Only `jc_config_get`, `jc_health`, `jc_hit` (manifest says 3) | Verified (live) |
| Internal gates (`jc_assert_admin`, `jc_assert_event_admin`, `jc_admin_has`, `jc_events_organizer`, `jc_me`, `jc_code_*`, `jc_admins_payload`, `jc_admin_log_add`, `jc_admin_links_cancel_by`, `jc_community_admin_count/_is`, `jc_module_on`) callable by authenticated or anon | No. Not callable by either. | Verified (live) `has_function_privilege` |
| Every authenticated `jc_admin_*` / `jc_cat_*` / `jc_event*` / `jc_module_*` RPC has a gate | Yes, except self-scoped ones by design: `jc_admin_exit`, `jc_admin_step_down`, `jc_admin_roles_seen`, `jc_admin_unlock`, the two `*_accept`, and the resident readers (`jc_cats_public`, `jc_cat_places`, `jc_cat_incidents_public`, `jc_event_get`, `jc_events_list`, …). These are module-flag gated via `jc_module_on`. | Verified (live) regex over prosrc |

## Severity summary

| Severity | Count | IDs |
|---|---|---|
| Critical | 0 | — |
| High | 0 | — |
| Medium | 5 | G1, G4, G5, G6, G7 |
| Low | 8 | G2, G3, G8, G9, G10, G11, G12, G13 |
| Info | 3 | G14, G15, G16 |

Live vs latent: G4, G5, G6, G8–G16 are live mechanisms. G1, G2, G3 and G7's community half are latent (S1–S3).
No finding is exploitable today with live data: there are 0 open event links (S5) and one community per account.

## Findings

### G1 — `jc_admin_has`: no community filter on either branch (gates every Cats write)

| Field | Value |
|---|---|
| Function | `jc_admin_has(p_scope)` (used by `jc_cat_reader`, `jc_cat_programme`, `jc_cat_visit_add`, `jc_cat_sighting_add`, `jc_cat_register`, `jc_cat_incident_*`, `jc_cat_log_hide`, `jc_cat_activity`, `jc_pet_sight_from`) |
| Issue | The code-grant branch matches `g.user_id = auth.uid()` + scope with no `g.community_id = caller's community`. The `jc_module_admins` branch has no `community_id` filter either. Callers then act on the caller's `jc_me()` community. |
| Failure scenario | User U is a `cats` coordinator in community X (module row `(U, X, 'cats')`). A future account-move puts U's account in Y without clearing roles. `jc_cat_reader()` returns Y, and `jc_admin_has('cats')` is true from the X row, so U can edit Y's cats. |
| Severity | Medium (it is the only gate on Cats writes; jc_assert_admin was fixed for the same pattern) |
| Live / latent | Latent (S1–S3) |
| Evidence | Verified (live) body |
| Fix | Read `o_community` from `jc_me()` and add `and g.community_id = v_comm` / `and m.community_id = v_comm`. The function must stay STABLE, read-only and SQL-callable. |
| Lane-A PR | retire-organizer-code (one hardening migration redefines the whole code-grant lookup family: G1–G3, G6, G7) |

### G2 — `jc_events_organizer`: no community filter on either branch

| Field | Value |
|---|---|
| Function | `jc_events_organizer()` (used by `jc_assert_event_admin`, `jc_admin_events_list`, `jc_admin_broadcast_set`, `jc_admin_home_pin_set`) |
| Issue | Both UPDATEs match `user_id = auth.uid()` + scope in (`events`, `community`) with no community filter, so `last_used_at` is touched on any community's row. |
| Failure scenario | Same as G1: U holds an `events` role recorded in X, account now in Y. `jc_assert_event_admin` short-circuits on `jc_events_organizer()` and returns Y. U can then save, close or moderate every Y event. Callers do re-scope by community (verified below), so the reach is the caller's own community, never X's data. |
| Callers re-scope? | Yes. `jc_admin_event_save`, `jc_admin_event_signups`, `jc_event_close`, `jc_admin_entries_list`, `jc_admin_entry_moderate`, `jc_admin_events_list`, `jc_admin_home_pin_set` all filter on the returned `v_comm`. Verified (live). |
| Severity | Low (latent, and callers bound it to the caller's community) |
| Live / latent | Latent |
| Evidence | Verified (live) |
| Fix | Same as AAC: `select o_community into v_comm from jc_me()`, then `and g.community_id = v_comm` / `and m.community_id = v_comm`. |
| Lane-A PR | retire-organizer-code (it rewrites this function anyway, see the checklist below) |

### G3 — `jc_me_get.admin_scopes`: code-grant branch has no community filter

| Field | Value |
|---|---|
| Function | `jc_me_get()` |
| Issue | The `jc_admin_grants` half of `admin_scopes` has no `g.community_id = v_comm`. The `jc_module_admins` half and `new_roles` / `admin_events` do filter. |
| Failure scenario | Display-only. With a cross-community grant the UI would show tools whose RPCs then refuse (after AAC). |
| Severity | Low |
| Live / latent | Latent |
| Evidence | Verified (live) |
| Fix | Add `and g.community_id = v_comm`. |
| Lane-A PR | retire-organizer-code |

### G4 — `jc_event_admin_accept` never re-checks that the link's creator still holds authority

| Field | Value |
|---|---|
| Function | `jc_event_admin_accept(p_token)` |
| Issue | `jc_module_admin_accept` refuses a link whose creator is no longer a community admin (`jc_community_admin_is(l.created_by, l.community_id)`, R4a-3 security H1). The event-link path has no such check. Revocation of open links happens only in `jc_admin_links_cancel_by`, called from `jc_module_admin_revoke`, `jc_admin_step_down` and `jc_admin_member_remove`. |
| Failure scenario | (a) Community admin A creates an event-admin link (72 h), then deletes their own account with `jc_account_delete`. `created_by` goes NULL (FK SET NULL) and the link stays open, so anyone holding it becomes an admin of that event. (b) A holds community only through a code grant. Another admin rotates the community code, or A's grant idles past 60 days. A is no longer an admin, but A's open event links still work. |
| Severity | Medium. Bounded: one event, 72 h, the link's own community, and an event admin can't publish or create. But it is the exact pattern H1 fixed for module links, and per-event links become the main organizer path once the shared code is retired. |
| Live / latent | Live mechanism. 0 open event links today (S5). |
| Evidence | Verified (live) bodies of both accept functions and `jc_admin_links_cancel_by`. Scenario (a) also verified by FK `jc_event_admin_links_created_by_fkey ON DELETE SET NULL`. |
| Fix | In `jc_event_admin_accept`: `or not jc_community_admin_is(l.created_by, l.community_id)` → `BAD_LINK`, as in the module path. Add a test per scenario (creator deleted, creator's code grant stale). |
| Lane-A PR | retire-organizer-code |

### G5 — `jc_account_delete`: no last-admin guard, no link cancellation, no log line

| Field | Value |
|---|---|
| Function | `jc_account_delete(p_confirm)` |
| Issue | It deletes `auth.users` directly. Unlike `jc_admin_member_remove` and `jc_admin_step_down`, it does not (1) refuse when the caller is the last community admin (`LAST_ADMIN`), (2) call `jc_admin_links_cancel_by`, or (3) write an admin-log line about roles leaving. |
| Failure scenario | (1) The only invite-made community admin of `jubail` deletes their account and the community has 0 admins. Recovery is someone entering the community code (one exists for `jubail`, S5) or a service-role bootstrap. (2) Feeds G4(a). |
| Severity | Medium (launch-relevant: Jubail will start with one community admin) |
| Live / latent | Live mechanism |
| Evidence | Verified (live) body |
| Fix | Before the delete: take the `jc_community_admins` advisory lock, check `jc_community_admin_is(v_user, v_comm)` and `jc_community_admin_count(v_comm) = 1` → raise `LAST_ADMIN` (the screen tells them to hand over first), then `jc_admin_links_cancel_by(v_user, v_comm)` and a log line with no PII. |
| Lane-A PR | separate. Fold into the "two account-deletion DB fixes" already on the ROADMAP (Cats pre-launch), or a small pre-R8 PR. Its UI copy needs a plan. |

### G6 — `jc_admin_code_rotate` mints any code scope, including retired ones; grant refresh has no community filter

| Field | Value |
|---|---|
| Function | `jc_admin_code_rotate(p_scope)` → `jc_code_set` (INSERT … ON CONFLICT DO UPDATE) |
| Issue | (a) The allowlist is `join, community, events, bookings, pets`, and `jc_code_set` upserts. Rotating a scope that has no code row **creates** one. Today a community admin can mint a `bookings` or `pets` code (the UI shows only join / community / events), and after retirement, an `events` code. (b) `update jc_admin_grants … where user_id = auth.uid() and scope = p_scope` has no `community_id` filter (latent). |
| Failure scenario | After the `events` code is retired, a community admin on a cached page (or calling the RPC) taps Rotate on "Event organizer code". A fresh `events` code is created and `jc_admin_unlock` honours it again. |
| Severity | Medium (it silently reverses the retirement) |
| Live / latent | (a) live, (b) latent |
| Evidence | Verified (live) bodies of `jc_admin_code_rotate` and `jc_code_set`; UI list verified (repo) `commons/admin/admin.js` `admCodesHtml` |
| Fix | Allowlist `join, community` only (`BAD_SCOPE` otherwise). Add `and community_id = v_comm` to the grant refresh. The ROADMAP already asks for "make `jc_admin_code_rotate` refuse retired scopes". |
| Lane-A PR | retire-organizer-code |

### G7 — `jc_admin_unlock` still loops over `events` (and `bookings`, `pets`); upsert keeps a stale community

| Field | Value |
|---|---|
| Function | `jc_admin_unlock(p_code)` |
| Issue | (a) It loops `community, events, bookings, pets`, so any code row for those scopes unlocks a grant. (b) `on conflict (user_id, scope) do update` updates `code_version`, `granted_at` and `last_used_at` but not `community_id` (latent, S2 makes a mismatch impossible today). |
| Failure scenario | (a) An `events` code row left behind (or re-minted per G6) keeps working after "retirement". |
| Severity | Medium for (a) during retirement. Low for (b). |
| Live / latent | (a) live, (b) latent |
| Evidence | Verified (live) |
| Fix | Loop over `community` only, once `events` is retired; `bookings` / `pets` have no code rows (S5), so drop them too. Add `community_id = excluded.community_id` to the conflict update (or raise). |
| Lane-A PR | retire-organizer-code |

### G8 — CHECK constraints still admit the retired scope

| Field | Value |
|---|---|
| Tables | `jc_codes_scope_check` (`join, community, events, bookings, pets`), `jc_admin_grants_scope_check` (`community, events, bookings, pets`) |
| Issue | After retirement the schema still accepts `events` (and the never-used `bookings` / `pets`) code rows and grants, so only function code stops them. |
| Severity | Low (defence in depth) |
| Live / latent | Live |
| Evidence | Verified (live) |
| Fix | In the retirement migration, after deleting the `events` code rows and grants: `jc_codes` → `join, community`; `jc_admin_grants` → `community`. |
| Lane-A PR | retire-organizer-code |

### G9 — `jc_code_bootstrap` has no scope allowlist

| Field | Value |
|---|---|
| Function | `jc_code_bootstrap(p_community, p_scope)` (service role only; not executable by anon or authenticated) |
| Issue | It accepts any scope the CHECK allows. An operator running it for `events` would recreate the retired code. |
| Severity | Low (operator-only) |
| Live / latent | Live |
| Evidence | Verified (live) body + privileges |
| Fix | Covered by G8's tighter CHECK; optionally an explicit allowlist. |
| Lane-A PR | retire-organizer-code |

### G10 — Cats coordinator gates are split between two helpers

| Field | Value |
|---|---|
| Functions | `jc_assert_admin('cats')` (community-filtered since AAC, touches `last_used_at`): `jc_cat_save`, `jc_cat_merge`, `jc_cat_unmerge`, `jc_cat_area_save`, `jc_cat_station_save`, `jc_cat_photo_*`, `jc_cat_report_*`, `jc_cat_vet_add`, `jc_cat_sighting_link`. `jc_admin_has('cats')` (no community filter, no touch): `jc_cat_programme`'s `can_edit`, the coordinator-only branches of `jc_cat_visit_add` / `_sighting_add` / `_incident_*` / `jc_cat_log_hide` / `jc_cat_activity` / `jc_cat_register`. |
| Issue | Two meanings of "coordinator". A community code grant used only through `jc_admin_has` paths never refreshes `last_used_at`, so it idles out at 60 days while in use. |
| Severity | Low |
| Live / latent | Live (idle drift); community half latent (G1) |
| Evidence | Verified (live) regex over prosrc |
| Fix | G1 removes the community gap. For idle drift, either have `jc_admin_has` callers that write also call `jc_assert_admin`, or accept it (module roles never idle). Decide when codes are retired. |
| Lane-A PR | separate (Cats pre-launch) |

### G11 — Station-person rows outlive the volunteer role

| Field | Value |
|---|---|
| Table / functions | `jc_cat_station_people`; `jc_module_admin_revoke`, `jc_admin_step_down`, `jc_admin_member_remove` |
| Issue | Removing a `cats` / `cats_vol` role (or removing the member without deleting the account) leaves their station rows (lead / feeder / backup). `jc_cat_programme` hides them on read (`ma.granted_at <= p.assigned_at`), and they grant no authority. Rows are deleted only when the auth user is deleted (FK CASCADE). |
| Failure scenario | No privilege gain: a station keeps a hidden assignment, and the person's name stays attached to the station in the table. Mild PII-retention drift against "deleted once no longer needed". |
| Severity | Low |
| Live / latent | Live (0 rows affected today, S5 query) |
| Evidence | Verified (live) bodies + count query |
| Fix | Delete the person's `jc_cat_station_people` rows in the community when their last Cats role goes (revoke, step-down, member remove). |
| Lane-A PR | separate (Cats pre-launch) |

### G12 — Idle policy differs between code grants and role grants

| Field | Value |
|---|---|
| Functions | `jc_assert_admin`, `jc_admin_has`, `jc_events_organizer`, `jc_community_admin_count` / `_is`, `jc_admins_payload` |
| Issue | Code grants lapse after 60 days idle. `jc_module_admins` rows never lapse; the Admins list only flags `idle` at 90 days. `jc_community_admin_count` counts only fresh code grants, so a community can reach 0 admins by time alone, with no `LAST_ADMIN` event. `e2e`'s only community admin today is a code grant (S5). |
| Severity | Low (recovery: re-enter the code) |
| Live / latent | Live |
| Evidence | Verified (live) |
| Fix | None needed before launch. Record that the "≥ 2 invite-made community admins in different homes" precondition (ROADMAP "Codes section after code retirement") must be met before the **community** code is retired. |
| Lane-A PR | none (note for R8 / codes-retirement) |

### G13 — Module switch vs role scopes: `marketplace` role with no switchable module; admin RPCs ignore the module flag

| Field | Value |
|---|---|
| Functions | `jc_admin_module_set` (allowlist `events, bookings, pets, cats`); `jc_admin_roles_give`, `jc_module_admin_link_create`, `jc_module_admin_revoke`, `jc_admin_step_down` (allow `marketplace`); events / bookings admin RPCs |
| Issue | (a) A `marketplace` role can be given today, but no module or RPC uses it. Harmless until MK ships, but MK must add `marketplace` to `jc_admin_module_set` and a `jc_module_on(...,'marketplace')` gate. (b) `jc_module_on` gates resident RPCs (events 10, bookings 7, pets 12, cats 18 functions), but events and bookings admin RPCs do not check it, so an organizer can still create or publish events while Events is switched off. Inferred to be by design (prepare before switching on), but no decision record was found. |
| Severity | Low |
| Live / latent | Live |
| Evidence | Verified (live) prosrc counts of `jc_module_on` per module |
| Fix | (a) In the MK plan. (b) Write the decision down in the organizer guide: switching a module off hides it from residents, while admins keep their tools. |
| Lane-A PR | separate (MK / organizer guide) |

### G14 — Attribution columns go NULL on account deletion (info)

`jc_admin_log.actor`, `jc_event_admins.granted_by`, `jc_module_admins.granted_by`, `jc_*_links.created_by/used_by`
and every Cats `logged_by` / `hidden_by` / `edited_by` are `ON DELETE SET NULL`. None is NOT NULL, so deletion never
fails (Verified (live): 0 SET-NULL FKs on NOT NULL columns). Effects: the audit trail loses who did it (by design, PII),
and G4(a). The Cats `logged_by` NULL hide-check bug is already on the ROADMAP ("Hide check on entries whose author
deleted their account"). It is not re-reported here.

### G15 — Masked email is missing on two role lists (info, input to lane-A PR 1)

`jc_admins_payload` returns `email_masked` (AG-1a). Two role lists do not:
- `jc_event_admins_list`: `name = coalesce(display_name, jc_mask_email(email))`, no `email_masked` field.
- `jc_cat_programme`: `people` (the coordinator's picker) and the station `people` rows return only `name`. The station
  rows mask the email for coordinators only (`case when v_coord`).
Since SN-2 makes names required, lookalike names are the risk AG-1a solved. Add `email_masked` to both, **coordinator /
community-admin-facing only**. In `jc_cat_programme` it must stay behind `v_coord`, because volunteers read the same
payload. Verified (live).
**Lane-A PR:** masked-email.

### G16 — Events-scope organizers can move any home's pin (info, for the retirement decision)

`jc_admin_home_pin_set` lets anyone who passes `jc_events_organizer()` (an `events` code grant, an `events` role, or
community) move **any** home's pin in the community. An event admin can move only homes signed up to their open event.
If the retirement keeps an `events` role (AG-1) as the organizer tier, this stays. If the intent is "per-event admins
only" with no events-wide tier, it moves to community admins. Verified (live).

## What retiring the shared `events` organizer code must handle

Live starting point (S5): one `events` code row (`e2e`), none in `jubail`, 0 `events` code grants. The organizer tier
also comes from `jc_module_admins` `events` (1 in `e2e`) and from `community` (code or role).

**Decide first (fork in meaning):** the ROADMAP says both "per-event admins only" and "(AG-1 replaces it)". AG-1 gives
an `events` **role** by email. Two readings:
1. Retire only the shared **code**. Organizers = `events` role (AG-1) + community admins. Per-event admins stay as they
   are. *(Recommended. It matches "AG-1 replaces it" and keeps publish / create, which per-event admins can't do.)*
2. Retire the whole events-wide tier. That would also remove the `events` role and move `publish` / `announce` /
   create / `broadcast_set_event` / home pins to community admins. This is a much bigger change.

Checklist for reading 1 (one migration via `/db-rehearse`, plus the app):

| # | Item | Where | Finding |
|---|---|---|---|
| 1 | Delete `jc_codes` rows `scope='events'` and `jc_admin_grants` rows `scope='events'` (log the counts, never the hashes) | migration | — |
| 2 | Tighten CHECKs: `jc_codes` → `join, community`; `jc_admin_grants` → `community` (after step 1) | migration | G8 |
| 3 | `jc_admin_code_rotate`: allowlist `join, community`; add `community_id = v_comm` to its grant refresh | migration | G6 |
| 4 | `jc_admin_unlock`: loop `community` only; set or verify `community_id` on conflict. **Signature unchanged** (CLAUDE.md: never change a signup-class RPC signature; cached pages still call it) | migration | G7 |
| 5 | `jc_events_organizer`, `jc_admin_has`, `jc_me_get`: add the community filter while redefining (the AAC pattern) | migration | G1–G3 |
| 6 | `jc_event_admin_accept`: refuse a link whose creator is no longer a community admin. Per-event links become the main way to hand out event power. | migration | G4 |
| 7 | `jc_code_bootstrap`: covered by step 2; optionally an explicit allowlist | migration | G9 |
| 8 | Leave untouched but re-test: `jc_assert_admin('events')` callers (`jc_admin_event_publish`, `_announce`, `_broadcast_set_event`, create in `_event_save`) must still pass for the `events` role and `community`. `jc_module_admin_revoke` / `jc_admin_step_down` / `jc_admin_member_remove` delete `events` grants harmlessly. `jc_admins_payload` `via: code` disappears for `events`. | SQL suite | — |
| 9 | App: drop `"events"` from `admCodesHtml` (`commons/admin/admin.js` `["join","community","events"]`); the lock screen copy that mentions an organizer code; `adm_code_events` strings (EN + AR, `commons/assets/strings.js:641`, `:2352`) once nothing reads them; Organizer guide text | `commons/` | — |
| 10 | Old cached pages: rotate `events` → `BAD_SCOPE`, and entering an old events code → `BAD_ADMIN`. Make sure both show a sensible message (no new RPC, no signature change). | app + e2e | — |
| 11 | Tests that create or use an `events` code: SQL `s1`, `s2`, `s3`, `s8`, `s9`, `s17`, `s19`, `s44`, `s47`; e2e `admin.spec.js`, `admin-health.spec.js`, `feedback.spec.js` (and stubs in `backends.js`). Move organizer fixtures to an `events` role. Add tests that would fail on the bug: rotate `events` refused, the tightened CHECK refuses an `events` code row or grant, event-link accept after creator deletion refused. | `tests/` | — |
| 12 | Manifest closeout: function list unchanged (no new or removed RPCs), CHECKs changed, live counts | `docs/architecture.md` | — |
| 13 | Not in scope here: retiring the **community** code (needs ≥ 2 invite-made community admins in different homes; `jubail` has 0 admins today, S5) | — | G12 |

## Disposition

| ID | Severity | Live/latent | PR |
|---|---|---|---|
| G1 | Medium | Latent | retire-organizer-code |
| G2 | Low | Latent | retire-organizer-code |
| G3 | Low | Latent | retire-organizer-code |
| G4 | Medium | Live (0 open links) | retire-organizer-code |
| G5 | Medium | Live | separate (account-deletion fixes) |
| G6 | Medium | Live / latent | retire-organizer-code |
| G7 | Medium | Live / latent | retire-organizer-code |
| G8 | Low | Live | retire-organizer-code |
| G9 | Low | Live | retire-organizer-code |
| G10 | Low | Live / latent | separate (Cats pre-launch) |
| G11 | Low | Live | separate (Cats pre-launch) |
| G12 | Low | Live | none (R8 note) |
| G13 | Low | Live | separate (MK / organizer guide) |
| G14 | Info | Live | none (existing ROADMAP item covers the Cats part) |
| G15 | Info | Live | masked-email |
| G16 | Info | Live | retire-organizer-code (decision) |
