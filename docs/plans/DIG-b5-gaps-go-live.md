# DIG-b5, part 1: going live, and one check for the day of the key
Contract: `DIG-b5-gaps-contract.md`, rows 8 and 10. **Every step is the coordinator's, one lane at a time. The digest stays off and on hold and there is no key, so nothing can send.** `live` and `counts` are the two shell functions at the top of `DIG-b4-go-live.md`.

## Order: database, then the two functions
The program that is live (version 3) works with the new database: it doesn't know the new function and ignores the new answer. The new program with the old database sends nothing. So the migration goes first.

1. **Before.** `M=$PWD/supabase/commons/migrations/20261231150000_digb5_gaps.sql`; `tests/sql/compare_live.sh --without $M` ends in `COMPARISON PASS`; `counts`, keep the line. 0 communities on, held `by_hand`, 0 readers, 0 contacts, key 0, 0 untold alarms, 20 jobs. Any of them different: stop. Then one more, it only reads: `select has_table_privilege('postgres', 'auth.users', 'UPDATE')`. It must say `t`: the new function belongs to `postgres` and locks rows of `auth.users`, and without that right every last look would fail and no digest would ever go. Anything else: stop.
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

## The day of the key: does somebody taken off a list still get the email?
**Before the first real digest, after K4. A stop condition.** None of Resend's four pages read on 2026-12-31 says when it fixes who a Broadcast goes to. The program doesn't depend on it: once somebody is taken off, it deletes the draft and makes a new one. This shows it on the real thing, with **two test addresses of Zeeshan's own and nobody else's**, with their yes to it on that day, while the digest is on hold and no run is open. It sends one email, or two.

`R METHOD path [body]` is one call: `R() { curl -sS -X "$1" "https://api.resend.com$2" -H @<(printf 'authorization: Bearer %s' "$RESEND_KEY") -H 'content-type: application/json' ${3:+-d "$3"}; echo; }`. Keep to one call a second. The ids and addresses stay out of the repo.

1. **A list and two people on it.** `R POST /segments '{"name":"Test of leaving"}'` gives ⟨list⟩. For each address `R POST /contacts '{"email":"⟨address⟩","segments":[{"id":"⟨list⟩"}]}'` gives ⟨stays⟩ and ⟨leaves⟩. `R GET '/segments/⟨list⟩/contacts?limit=100'` shows both.
2. **A draft, then one leaves.** `R POST /broadcasts '{"name":"Test of leaving","segment_id":"⟨list⟩","from":"⟨FROM in digest.ts⟩","subject":"Test 1","text":"Test 1. {{{RESEND_UNSUBSCRIBE_URL}}}"}'` gives ⟨draft⟩. `R DELETE /contacts/⟨leaves⟩/segments/⟨list⟩`, then read the list again: only ⟨stays⟩.
3. **Can a list be deleted while a draft uses it?** `R POST /segments '{"name":"Test of a list in use"}'`, a second draft with that list, never sent, then `R DELETE /segments/⟨second list⟩`. Write down what it answers. Either answer is fine: the program deletes the draft first. Delete the second draft, and the second list if it is still there.
4. **Send the first draft:** `R POST /broadcasts/⟨draft⟩/send '{}'`. Wait until `R GET /broadcasts/⟨draft⟩` says `sent`, then ten minutes more, and look in both mailboxes, spam too.
   - **Pass:** ⟨stays⟩ has "Test 1", ⟨leaves⟩ has nothing.
   - **⟨stays⟩ has nothing either:** nothing is shown. Find out why, and do it again.
   - **⟨leaves⟩ has it: stop, no real digest.** Then Resend fixes it when the draft is made, and everything hangs on the new draft. Do 2 and 4 once more as the program does it: a draft, one leaves, **delete the draft, make a new one ("Test 2")**, send that. ⟨leaves⟩ must have nothing. Write both results in the review and ask Zeeshan before going on. If ⟨leaves⟩ has "Test 2" too, the gap is open and no resident gets a digest.
5. **Clear up:** both contacts, the list, whatever drafts are left; `R GET '/segments?limit=100'` shows Resend's own list only.
