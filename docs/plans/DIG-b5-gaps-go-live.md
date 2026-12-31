# DIG-b5, part 1: going live, and one check for the day of the key
Contract: `DIG-b5-gaps-contract.md`, rows 8 and 10. **Every step is the coordinator's, one lane at a time. The digest stays off and on hold and there is no key, so nothing can send.** `live` and `counts` are the two shell functions at the top of `DIG-b4-go-live.md`.

## Order: database, then the two functions
The program that is live (version 3) works with the new database: it doesn't know the new function and ignores the new answer. The new program with the old database sends nothing. So the migration goes first.

1. **Before.** `M=$PWD/supabase/commons/migrations/20261231150000_digb5_gaps.sql`; `tests/sql/compare_live.sh --without $M` ends in `COMPARISON PASS`; `counts`, keep the line. 0 communities on, held `by_hand`, 0 readers, 0 contacts, key 0, 0 untold alarms, 20 jobs. Any of them different: stop.
2. **Migration:** `docs/rehearsals.md`, step 3, with this `M`.
3. **`jc-push-send`,** version 10, `verify_jwt` off, two files. Only the words of the alarm `count` are new.
4. **`jc-email-send`,** version 4, `verify_jwt` off, seven files; only `run.ts` differs from version 3.
5. **Both refuse a call without the number:** `curl -sS -w ' %{http_code}\n' -X POST $F/jc-email-send`, the same for `jc-push-send`: `{"error":"forbidden"}` 403. Read each back, file by file.
6. **Ten quiet minutes:** the query in step 6 of `DIG-b4-go-live.md`: 0 failed, `called_last` empty, which means 0 web calls.
7. **After.** `tests/sql/compare_live.sh` passes; `counts` as before, one migration more; Supabase's advisors: nothing new. Then `DIG-b5-gaps-shared-changes.md`, then the merge.

**Going back,** in this order: `jc-email-send` from `main` at `347f3149` (the new one can send nothing without the new function), the undo file `tests/sql/rollback/20261231150000_digb5_gaps.down.sql` with its history row, `jc-push-send` from the same commit. From the day of the key on: hold first, and let an open run empty.

## The day of the key: does Resend's list of segments carry `created_at`?
**After K0, before any email.** It only reads. Resend's own segment is always there, so there is something to see. `RESEND_KEY` is the key, typed in without showing it and not saved: `read -rs RESEND_KEY`.
```bash
curl -sS 'https://api.resend.com/segments?limit=100' -H @<(printf 'authorization: Bearer %s' "$RESEND_KEY") | python3 -c '
import json, re, sys
rows = json.load(sys.stdin)["data"]
print(len(rows), "segments;", sum(bool(re.fullmatch(r"\d{4}-\d\d-\d\d[ T]\d\d:\d\d:\d\d(\.\d+)?(Z|[+-]\d\d(:?\d\d)?)", str(r.get("created_at")))) for r in rows), "with a date we can read")'
```
- **Pass:** at least 1 segment, and both numbers the same.
- **No segment at all:** nothing is shown yet. Look again on the day of the first real digest, with K6, while the run's own two lists are there.
- **Fewer dates than segments: stop, no real digest.** Without the date the one-hour limit of a hand-over never applies, and a cancel that Resend doesn't confirm is waited for until 36 hours after midnight UTC instead of 5 hours. Then `when()` in `resend.ts` learns the new shape, with a test, or the run's own start in the database is used instead.

Resend's page shows `2026-10-06 22:59:55.977+00` (read 2026-12-31), and `failures.test.mjs` reads exactly that.
