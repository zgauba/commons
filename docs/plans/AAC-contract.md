# AAC — `jc_assert_admin` community check + `s11_feedback` test scope — contract
Status: agreed 2026-12-11 (Claude; intent check)
Plan: /plan-change in session, 2026-12-11 (lane C of three; database + SQL tests only, no app change). Source: ROADMAP
"Moved from backlog.md 2026-12-09" — RM-a security review L1 (`jc_assert_admin` code-grant lookup has no community
check) and SQLFIX database review M3 (`s11_feedback` wipes and counts globally).

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | A code-unlock grant recorded for community X no longer makes its holder an admin of community Y: with an `events` grant whose community is `testville47` (current code version, used today) held by an account of `testville47b`, `jc_assert_admin('events')` raises `NOT_ADMIN`. The same slice FAILS against today's live function (before the migration) and passes with it | New SQL slice `tests/sql/s47_assert_admin_community.test.sql` check A01: a rehearsal paste without the migration fails at A01; the dry run with the migration passes it | |
| 2 | A correctly scoped grant behaves exactly as before: an `events` code unlock passes `jc_assert_admin('events')` and returns the holder's community id; a `community` code unlock passes `events`, `bookings` and `pets`; a grant made under an older code version (code rotated) raises `NOT_ADMIN`; a grant not used for over 60 days raises `NOT_ADMIN`; a per-person role (`jc_module_admins`) still passes; a successful check still stamps the grant's `last_used_at`; and every other slice that calls an admin RPC still passes | s47 checks A02–A07 (both before and after the migration); whole SQL suite in the dry run (two rolled-back parts, each ending in `ALL_TESTS_PASSED`) | |
| 3 | The function's outside shape is unchanged, so none of its callers change: same name, argument list `p_scope text`, return type `text`, SECURITY DEFINER, `search_path` `public, pg_temp`, and execute rights only for `postgres` and `service_role`; and on live every existing grant row's community equals its holder's account community (so no current admin loses access) | Live query after the apply: `pg_get_function_identity_arguments`, `prorettype`, `prosecdef`, `proconfig`, `proacl` equal the values read before; `select count(*) from jc_admin_grants g join jc_accounts a using (user_id) where g.community_id <> a.community_id` = 0 | |
| 4 | `s11_feedback` no longer empties `jc_feedback` and no longer asserts exact global feedback counts: it passes when another community already holds feedback (3 unread and unsent rows plus 1 read 400 days ago, in a community that is not `testville11`), every one of those other rows is still there unchanged after s11's own steps that don't send or purge, and its list / unread / email-batch / purge numbers are counted relative to what existed before. The Resend vault secrets and the feedback email-throttle log rows stay neutralised for the run (global email set-up, no community owns them; rolled back) | `grep -n 'delete from jc_feedback;' tests/sql/s11_feedback.test.sql` finds nothing; a rehearsal of 01_fixtures + s11 with a prelude probe `tests/sql/probes/foreign_feedback.sql` (inserts the 4 other-community rows) passes with the new s11 and fails with today's s11 | |
| 5 | Nothing persists from any rehearsal, and the live apply records its history row: after the dry runs the live migration count is still 58 and no `testville47` / `testville11` community exists; after the apply `supabase_migrations.schema_migrations` holds `20261211140000` (59 rows = 59 migration files) and the live suite passes in two parts | Live queries before / after; the live suite run after the apply | |
| 6 | docs record it: Stack Manifest LAST VERIFIED names the AAC apply (59 = 59, function counts, live suite check count); ROADMAP marks the `jc_assert_admin` item and the `s11_feedback` follow-up done with the PR number; database-reviewer and security-reviewer reports saved in `docs/qa/` | `docs/architecture.md`, `docs/plans/ROADMAP.md` diff; `docs/qa/AAC-database-review-2026-12-11.md`, `docs/qa/AAC-security-review-2026-12-11.md` | |

Decided (Claude): the cross-community grant in check #1 can't be made through any RPC today: `jc_admin_grants` has a
foreign key (user, community) → `jc_accounts`, and an account has one community. So the hole is latent (as ROADMAP
says) and the test drops that foreign key inside a sub-block, inserts the grant, runs the check and rolls the sub-block
back, which restores the key and releases its lock straight away (the lock lasts milliseconds, not the whole run).
Decided (Claude): `jc_admin_has`, `jc_events_organizer` and `jc_me_get` read code grants with the same user + scope
lookup (no community check). Out of scope here (the ask names `jc_assert_admin`); recorded in ROADMAP for the
grant-model structural audit. Same foreign key keeps them latent.
Decided (Claude): `s11_feedback` keeps its own small community `testville11` (the first pattern in
`tests/sql/01_fixtures.sql`); the island shape adds nothing for feedback. The vault secrets and throttle log are global
email set-up with no community, so they stay neutralised (rolled back) — the alternative is not testing the
"not set up" and "one email an hour" paths at all.
Decided (Claude): the probe in check #4 is committed under `tests/sql/probes/` so the evaluator can re-run it; it
creates its own community (`probefb`), never a real one.

Re-agreed 2026-12-11 (self): #4: the "fails with today's s11" half needed a second probe. Today's s11 still passes
its own checks with the other community's rows present, because its first step deletes them; so a follow-on probe
`tests/sql/probes/foreign_feedback_after.sql` (run right after s11) asserts the other community's 3 unread rows are
still there with their text. It fails after today's s11 (0 left) and passes after the new one. Adds a proof, drops
none (tighter).
