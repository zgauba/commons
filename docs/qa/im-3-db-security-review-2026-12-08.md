# IM-3 — database + security review (2026-12-08)

Change: `supabase/commons/migrations/20261208190000_im3_cat_incidents.sql` (road incidents, DB only) + test slice
`tests/sql/s42_cat_incidents.test.sql` + down section `tests/sql/rollback/20261208190000_im3_cat_incidents.down.sql`
and its rehearsal `tests/sql/rollback/im3_rehearse.sh`. Contract: `docs/plans/IM-3-contract.md`.
Reviewers: `database-reviewer` and `security-reviewer` (static reads, foreground before apply). Tier: data / PII.

## Findings and disposition

### Security review (no Critical, no High)

| ID | Sev | Finding | Disposition |
|---|---|---|---|
| S-M1 | Medium | The resident read cut the period at `now() − N days`, so a resident polling it could see when a pin drops out and learn its time of day (contract row 5: no time) | **Fixed**: both reads start the period at community-local midnight. Tests IN05n (resident) and IN05o (map): a pin at 00:00:30 local 30 days back is in, 23:59:30 31 days back is out. Mutation run (old cut restored) fails IN05n |
| S-M1b | Info | A pin appears when it is logged, so a resident polling every few minutes learns the *logging* time | **Accepted**: logging time is not the incident's time (back-dating is normal), and nothing else stops a resident from noticing a new pin. Same for any list in the app |
| S-M2 | Medium | The two map reads have no rate limit | **Accepted**: no read RPC in the app is rate-limited (IM-1's `jc_cat_map_points`, `jc_cat_places`, `jc_cats_public`), the reads are `stable` (a rate counter is a write), and output is capped at 2,000 rows |
| S-L1 | Low | `mark_deceased` worked on a hidden incident | **Fixed**: hidden → `NOT_FOUND`; `can_mark_deceased` false on a hidden entry. Tests IN02n–IN02p |
| S-L2 | Low | Incidents share the `cat_log` bucket (60 an hour) with visits and sightings | **Accepted**: the approved IM plan's prior-art table chose REUSE of that bucket. Test IN01i/j proves an incident is refused at the 61st entry |
| S-L3 | Low | Naive or special date strings (`now`, `today`, a bare date) are read in the session zone | **Fixed** with DB-M4 below |
| S-L4 | Info | `cat.status` shown to all programme readers | No action (consistent with visits and sightings) |

### Database review (1 High, no Critical)

| ID | Sev | Finding | Disposition |
|---|---|---|---|
| DB-H1 | High | Two coordinators logging "killed" for the same cat at once could deadlock: the insert's FK check holds a share lock on the cat, then each asks for `FOR UPDATE` | **Fixed**: `jc_cat_incident_add` locks the cat row `FOR UPDATE` *before* the insert when the deceased step will run. **Not provable in the dry run** (one session, one transaction); the fix is reasoned from Postgres's lock rules, not run with two sessions |
| DB-M1 | Medium | `jc_cat_save` builds and returns the whole register; the add discards it | **Accepted**: only on a coordinator's "killed" with a register cat or a "mark deceased", rare events. `jc_cat_save`'s signature is not touched |
| DB-M2 | Medium | Down section: no transaction, silent data loss, never rehearsed with rows, frozen bodies | **Fixed**: header gives the one-transaction run command; a guard refuses while incidents exist unless `im3.allow_data_loss = 'yes'`; rehearsal inserts an incident and runs the file's own guard (RB05) before the confirmed run; header says what is not undone (Deceased statuses, admin-log rows) and that the restored bodies are valid only while IM-3 is the latest change to them |
| DB-M3 | Medium | No duplicate protection on add (double taps) | **Deferred to IM-4**: the form disables Save while a save is in flight, as the sighting form does; sightings have no server dedupe either. Added to the IM-4 checklist below |
| DB-M4 | Medium | `::timestamptz` accepts `yesterday`, `now` and bare dates (read as UTC) | **Fixed**: `happened_at` must be an ISO date-time with an explicit offset (`Z`, `+04`, `+0400` or `+04:00`). Tests IN01e (yesterday, now, a bare date, no offset, +6 min) and IN01k (Z, +0400, 13 d 23 h back, +4 min allowed) |
| DB-M5 | Medium | Index without the `id` tie-break; resident truncation rule unexplained | **Fixed**: index `(community_id, happened_at desc, id desc)`; comment on which row is left out past 2,000 |
| DB-L1 | Low | A merge between resolve and lock makes the add fail with `MERGED` | **Accepted**: rare, fails whole and retries cleanly. Commented |
| DB-L2 | Low | `mark_deceased` silent no-op if the cat isn't found | **Accepted**: an incident's cat is validated in-community on add, and cats never change community |
| DB-L3 | Low | A back-dated "killed" can mark a cat with later sightings | **IM-4**: the confirm step shows the incident date. Added below |
| DB-L4 | Low | An empty edit `{}` stamped `edited_at` and logged | **Fixed**: `{}` → `BAD_FIELDS` (IN03e) |
| DB-L5 | Low | Editing a processed "killed" entry doesn't move the status date | **Accepted**: by design (the button covers it); commented |
| DB-L6 | Low | Composite-type parameter ties the checker to the table | **Accepted**: the down drops the function before the table |
| DB-L7 | Low | `logged_by` / `edited_by` / `hidden_by` unindexed | **Accepted**: account deletion scans a small table |

### Code review (`code-reviewer`, head 630aa3a; no Critical, no High)

| ID | Sev | Finding | Disposition |
|---|---|---|---|
| CR-M1 | Medium | `jc_cat_log_hide`'s author rule is `v_by = auth.uid()`: when the reporter's account is deleted (`logged_by` null) within 24 h, the check is NULL and doesn't refuse, so any volunteer can hide that entry; `can_hide` is JSON null | **Deferred** (ROADMAP backlog "Hide check on entries whose author deleted their account"): the same line is live, unchanged, for visits and sightings since CC-4, so the fix (`coalesce(v_by = auth.uid(), false)`) belongs in one follow-up migration for all three kinds. Impact: a reversible hide by a programme volunteer; no incident can be created before IM-4 |
| CR-M2 | Medium | Cross-community isolation untested for edit / mark deceased / hide | **Fixed** (test only): IN05t (edit, mark deceased, hide on another community's incident → NOT_FOUND), IN05u (not in Activity or on the map). s42 on live after apply, rolled back: **134** checks |
| CR-L3 | Low | The incident map's period starts at local midnight; IM-1/IM-2's sightings map uses `now() − N days`; point keys differ (`happened_at`, no `placed`/`unplaced`) | **IM-4**: listed below |
| CR-L4 | Low | `jc_cat_incident_check` repeats the sighting validator's shape | **Accepted**: different keys and rules (pin required, outcome, strict date, edit semantics); a shared validator would change `jc_cat_sighting_add`, out of scope |
| CR-L5 | Low | Editing away from / to "killed" doesn't undo or redo Deceased | **Accepted** (DB-L5); IM-4 edit screen note below |
| CR-L6 | Low | Manifest "191 `jc_` functions in `public`" stale | **Fixed**: 198 (live count) |

Plan conformance (code-reviewer): every IM-3 Prior Art row and Decisions 1–5 FOLLOWED; Decision 6 N/A (app);
map read FOLLOWED with the CR-L3 deviations. Table in the PR body.

### Test gaps raised by the database review

| Gap | Disposition |
|---|---|
| 1 resident order not asserted | **Fixed**: IN05p (two same-day incidents whose time order is the reverse of lat order come out in lat order), IN05q (days newest first). Mutation (order by time) fails IN05p |
| 2 cap boundary | **Fixed**: exactly 2,000 → not truncated (IN04q, IN05s); 2,001 → truncated and the oldest incident (2024-01-01 00:00) left out of the map (IN04r) |
| 3 90 / 365 never positive | **Fixed**: IN05r / IN04p with incidents 60 and 200 days back across 30 · 90 · 365 |
| 4 edit after a merge, lone lat | **Fixed**: IN03p (note edit on an incident whose cat was merged since; entry shows the cat it became), IN03e (`{"lat": …}` alone → BAD_FIELDS) |
| 5 `can_hide` not asserted | **Fixed**: IN01a |
| 6 status date via mark deceased; no `cat_save` from a volunteer | **Fixed**: IN02j (status date = the back-dated incident's local day; status entry's source and `logged_by`), IN02e (no `cat_save` log row after a volunteer's add) |
| 7 rollback with rows; 00_grants after down | **Fixed**: RB05 with an incident present. RB04 compares both executable-function lists with the snapshot taken before the migration, which is what 00_grants asserts |
| 8 concurrency | Not testable in the single-transaction suite (see DB-H1) |
| 9 date edges | **Fixed**: IN01e / IN01k |
| 10 deleted coordinator in `hidden_by` | Accepted: the rule compares `hidden_by` with the caller; null is never the caller, so a volunteer still can't undo it |

## Tests

- Dry run, rolled back (two halves in builder order; the full paste exceeds the API's ~100 s limit):
  half A **936**, half B **1,139** = **2,075** checks (s42: **130**). Before IM-3: 1,945.
- Mutation runs against s42 (each must fail): resident read with an extra key → **IN05a**; a volunteer's "killed"
  marking the cat → refused (`jc_cat_save`'s own coordinator check, a second guard); the old `now() − N days` period →
  **IN05n**; resident order by time → **IN05p**.
- Rollback rehearsal (`tests/sql/rollback/im3_rehearse.sh`, rolled back): **ROLLBACK_OK (5 checks)** — RB01 no incident
  function left, RB02 no table, RB03 the three replaced functions' `md5(pg_get_functiondef)` equal their pre-IM-3 values,
  RB04 anon / authenticated executable lists equal the pre-migration snapshot, RB05 the down file's guard refuses while
  an incident exists. Mutation (down without `jc_cat_activity`'s restore) fails **RB03**.
- Nothing persisted (live query after every run): no `jc_cat_incidents`, no `jc_cat_incident%` function,
  `jc_cat_activity` without "incident", no `testville4%` community, no `@s42.test` user, authenticated functions 126,
  last migration `20261208150000`.
- Browser: `cats.spec.js` "IM-3: today's Activity list ignores an incident entry …" passes; mutation (log.js filter lets
  `incident` through) fails it (4 entries, expected 3). `cats.spec.js` + `cats-reports.spec.js` mobile: **102 passed**.

## Applied (Zee: "apply", 2026-12-08)

- One transaction: migration + history row `20261208190000 im3_cat_incidents`. Live after apply: last migration
  `20261208190000`, `jc_cat_incidents` exists, 7 `jc_cat_incident%` functions, `jc_cat_activity` knows `incident`,
  authenticated functions **131**, no test community or user left.
- Full suite against the live schema (no migration argument): half A **936**, half B **1,139** — same as the dry run.
- Security advisors: the same 5 categories as before the change; the new table and functions appear only under the two
  by-design ones (RLS on with no policies = RPC-only; SECURITY DEFINER callable by `authenticated`).

## For IM-4 (carried, not IM-3 scope)

- Disable Save while an incident save is in flight (DB-M3).
- The "Mark ⟨cat⟩ deceased" confirm shows the incident's date (DB-L3).
- Always send `happened_at` as ISO with the device's offset (DB-M4 refuses anything else).
- Render `note`, `description` and `by` as text (`esc()`), as for sightings.
- The Incidents layer's period starts at local midnight, the Sightings / Colonies layers' at `now() − N days`; incident
  points carry `happened_at` (not `seen_at`) and no `placed` / `unplaced` (CR-L3).
- Edit screen: changing an entry away from "killed" leaves the cat Deceased; say so (CR-L5).

## Intent check

| Contract version | Hash | Verdict | Note |
|---|---|---|---|
| as first committed (bb492d3) | fc5aaca2 | ASK, then FIX | FIX = its own gaps: no rollback row, row 7 proved by a grep. Both fixed in the next commit, before any code |
| revised (9f2646c) | ec30ad07 | ASK, then **PASS** | cleared by Zee's "approved, go ahead" (11:54:32Z), after the ASK |

## Evaluator

### Round 1 (final), head 630aa3a, contract b5b62601: NOT READY

Rows 1–8 HUMAN (SQL proofs run only against the live project; the evaluator cannot run live SQL). Row 7's local part
re-run and PASS (102 passed; the log.js mutation fails the IM-3 test, 4 vs 3). Intent check: FAIL (no PASS for fc5aaca2).
Re-agreed: #5 tighter, #7 tighter, #8 tighter, #8 proof equivalent. No flakes.

### Round 2 (final), head 4e66372, contract b5b62601: NOT READY

| # | Verdict | Evidence (short) |
|---|---|---|
| 1–6 | HUMAN | `s42` IN01–IN06 exist; dry run and live runs need the live project |
| 7 | HUMAN | local part PASS (102 passed; mutation fails the IM-3 test); SQL slices on live + the post-merge commons.ae check for Zee |
| 8 | HUMAN | `im3_rehearse.sh` targets the live project; Zee checks `ROLLBACK_OK (5 checks)` |
| intent check | FAIL | no PASS recorded for fc5aaca2 (ASK 11:32:48Z, FIX 12:44:17Z); ec30ad07 has a PASS (12:44:57Z) |

Re-agreed: #5, #7, #8 tighter. No rows removed or weakened; test diffs are additions only. No flakes.

## Evaluator disputes

| Row | Claim | Evaluator's second verdict | Outcome |
|---|---|---|---|
| intent check | The first-committed version (fc5aaca2) can never PASS: its FIX items were fixed in the next commit (ec30ad07, PASS) before any code, and rewriting the first commit is forbidden | Upheld: the facts are true, but the rule needs a PASS for the hash as added; accepting ec30ad07's PASS instead is Zee's call | **Stop: Zee decides** |

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=4e66372c2622a0733a43dcb854a69b26bc037fc1 contract=b5b62601
CODE-REVIEW: critical=0 high=0 head=630aa3a6250df0743b5dc996460be24a259066f7
