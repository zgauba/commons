# INB-a reviews — 2026-12-18

Change: `supabase/commons/migrations/20261218120000_inb_inbox.sql` (JubailCommons) + `tests/sql/s65_inb_inbox.test.sql`
(+ `00_grants`, `s55` HF01/HF10/HF11, `s60` E81). Contract `docs/plans/INB-contract.md` rows 1–5. Dry run only (lane);
the live apply happens at integration.

Reviewers: `database-reviewer` (agent a8cff8f9b01163948) and `security-reviewer` (agent ae06213f9085f057d), both
read-only, on commit d763fd6. **Both verdicts: 0 Critical, 0 High.**

## Database review

Checked and found sound: G20 (jc_home_for_me stays read-only, only calls the STABLE `push_is_events_admin`); ON CONFLICT
targets match the partial unique indexes; anti-join / `back` probes use the indexes; v1 keys unchanged; retention step
d isolated in its own block and consistent with the found-card rule; triggers vs existing writers (archive paths keep
`found_at` null; `jc_events_inb_time` writes a column outside `jc_events_push`'s list, no refire); instant ADD COLUMN,
brief trigger locks under `lock_timeout`; no `to_jsonb(row)` exposure of the new columns; rollback complete.

| # | Sev | Finding | Disposition |
|---|---|---|---|
| 1 | Medium | Stamps carry microseconds; a JS `Date` round trip keeps ms, so Seen ✕ could silently do nothing (or BAD_FIELDS) | **Fixed**: every `news` stamp and every stored / compared stamp is `date_trunc('milliseconds', …)`; `jc_inbox_dismiss` truncates the input and its cap. Test IN38 (a microsecond stamp hides the ms item; news stamps have no sub-ms part) |
| 2 | Medium | No FK to `jc_accounts`: marks outlive leaving the community by up to 24 h | **Fixed**: `foreign key (user_id, community_id) references jc_accounts(user_id, community_id) on delete cascade` (replaces the separate auth.users / communities FKs; jc_accounts cascades from auth.users). Tests IN22 (leaving deletes at once), IN22b (no mark for a community the person is not in), IN24b (account delete) |
| 3 | Medium | `set local lock_timeout` needs a transaction | **Accepted**: the apply file is `begin;` + migration + history row + `commit;` (/db-rehearse step 6), as the header says |
| 4 | Low | `pet_found` gate is "any earlier pet_missing dismissal", so a person who dismissed an earlier episode only also gets "found" | **Accepted**, documented: the gate is still "dismissed it before it was found" (ROADMAP wording); the earlier mark is deleted 7 days after that earlier find, so the window is narrow |
| 5 | Low | Loose caps let a member write marks for items not in that state | **Fixed with security M1** (showable items only); remaining marks are bounded by pets + events and cleaned nightly |
| 6 | Low | Existence check on draft events; batch upsert order could deadlock across two devices | **Fixed**: items must be showable (live event / active pet) or NOT_FOUND; the loop runs in `kind, ref` order |
| 7 | Low | `event_changed` uses the entry's `created_at`, so a home that withdrew and rejoined after the change still gets "New time" | **Accepted**: rare, and the card is accurate (the time did change) |
| 8 | Low | A cached v1 page shows the "couldn't load" banner when a new section (`news_*`, `org_todo`) fails | **Accepted**: only on failure, and the cached page is replaced on the next load; a separate key would make the new client read two failure lists |
| 9 | Low | Trigger functions SECURITY DEFINER without need | **Accepted (required)**: 00_grants G13 requires every `jc_private` function to be SECURITY DEFINER with a pinned search_path |

## Security review

Checked and found sound: tenant isolation in `jc_inbox_dismiss` (user and community from `jc_me()` only; foreign and
missing ids give the same NOT_FOUND; unique keys per user, so nobody can hide items for others); jsonb validation;
SECURITY DEFINER + pinned search_path on all four functions; table RLS on with no grants, cascades; `news` exposes
only what the Pets board / v1 `missing` already show (no other person's name, home or number; seen-out only for the
caller's home, no sighter); `org_todo` is a count behind the event_todo push's own admin rule; cached clients unaffected;
trigger functions revoked from every API role.

| # | Sev | Finding | Disposition |
|---|---|---|---|
| M1 | Medium | Dismiss accepts draft events, archived / non-owned pets: an existence check on a leaked draft id, and marks for items For You never shows | **Fixed**: pets must be active (and owned for missing / found), events live, else NOT_FOUND. Tests IN06d (draft), IN34b (archived pet). The app sends one item per tap, so an item that just ended fails only its own tap |
| L1 | Low | service_role keeps EXECUTE on `jc_inbox_dismiss` (Supabase default) | **Fixed**: revoked from service_role; IN36 asserts it |
| L2 | Low | An owner toggling missing, or an organizer moving times, re-surfaces items ("back") | **Accepted**: intended behaviour (Zeeshan: "comes back once with the update"); no cross-user exposure |
| L3 | Low | No rate limit on dismiss | **Accepted**: rows bounded by visible items × 6 kinds, 50 per call, upserts, nightly cleanup |
| L4 | Info | SECURITY DEFINER triggers; found rule; `now()` caps | **Accepted**: G13 requires definer in `jc_private` |

## Re-run after the fixes
Rolled-back dry run of the whole suite with the migration, twice (part 1 / part 2, `build_dryrun.sh --part`):
part 1 **1520**, part 2 **2043** checks, `ALL_TESTS_PASSED` both times; s65 alone 78 checks; s65 against the live schema
(no migration) fails at once (`jc_inbox_dismiss(jsonb) does not exist`). Persistence check after the runs: history 76,
cron 14, no `jc_inbox_seen`, no new columns / functions / triggers, `jc_home_for_me` and `records_retention` md5
unchanged, no testville65 fixtures, authenticated functions 180.
