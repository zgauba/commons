# DIG-b4: lines for shared files

**Listed 2026-12-31. Sections 1 to 4 are applied on this branch, as far as they concern b4a. Open: what is marked b4b or b5, and section 5 (the coordinator's table).** b4a is merged (#283); its number is in `ROADMAP.md`, in a commit of its own on `feat/dig-b4b-run`. Line numbers are those of `main` at `e5a1bc34`; SMF has since moved some in `architecture.md` and `ROADMAP.md` by one; go by the words if they have moved. ⟨…⟩ is filled in from the build and the live steps. Everything adds words or replaces the words shown; nothing else on those lines changes. Function names are those built.

## 1. Applied with b4a's code, because the rehearsal needs them (agreed with the coordinator 2026-12-31)
| File | Before | After |
|---|---|---|
| `tests/sql/copy/run.sh`, line 23 | `MIN_CHECKS=9048` (SMF's) | `MIN_CHECKS=9303`, rehearsed on top of SMF |
| `tests/sql/s85_diga1_digest_settings.test.sql`, D03 | `… 'public.jc_digest_code_ask()') is not null then 26 else 0 end)` | The same, plus `case when to_regprocedure('public.jc_digest_work_take()') is not null then 12 else 0 end`, and "DIG-b4's twelve" in the message |
| The same file, D28 | `'jc_digest_code_take', 'jc_digest_code_done') then 'server'` | `'jc_digest_code_take', 'jc_digest_code_done', 'jc_digest_work_take', 'jc_digest_work_done', 'jc_digest_run_open', 'jc_digest_alarm', 'jc_digest_checked', 'jc_digest_unsubscribed', 'jc_digest_strangers') then 'server'` |
| `tests/sql/s87_diga3_digest_stops.test.sql`, F21 and the check of `late2` | A contact's columns, without `seen_at` | With `seen_at`, empty. Nothing else changes |
| `tests/sql/s92_digb3_codes_alarms.test.sql`, preparation, before the first count of web calls | (nothing) | One line that marks the daily check as just done, only if its column exists. Otherwise the check would be due in the test communities and add a call to J23 to J29, J78 and J80. No check changes its expected value |

`00_grants`, `s86` and `s88`: no change needed, the rehearsal passes.

## 2. `docs/architecture.md`, after b4a's live steps
**Line 7, `LAST VERIFIED`.** Put in front of "**Closeout SMF, 2026-12-31":
> **Closeout DIG-b4a, ⟨date⟩, only what its live apply re-read**: **⟨108⟩ migrations = ⟨108⟩ files**, live = the copy (⟨n⟩ items, ⟨n⟩ known differences, 0 unexplained), SQL suite **9303 checks** on the copy, service_role +⟨7⟩, signed in and anon unchanged, **20 cron jobs**. Before:

**Line 54, migrations.** Put in front of "**107 migrations applied = 107 files**", which becomes "**Before it, 107 = 107**":
> **⟨108⟩ migrations applied = ⟨108⟩ files** (⟨date⟩: + `20261231110000 digb4_sender` (DIG-b4a), server key only: `jc_digest_work_take()`, `jc_digest_work_done(uuid)`, `jc_digest_run_open(bigint)`, `jc_digest_alarm(text)`, `jc_digest_checked(timestamptz, text[], int)`, `jc_digest_unsubscribed(text[])`, `jc_digest_strangers(text[])`; new columns on `jc_digest_watch` (lease, daily check, last refusal) and `jc_digest_contacts.seen_at`; three more kinds of alarm, `check`, `twice` and `strangers`; new bodies for `jc_private.digest_wake`, `digest_minute`, `digest_let_in`, `jc_digest_contacts_seen`, `jc_digest_refused` and `jc_digest_get` ("queued" also at 950 places); undo in `tests/sql/rollback/`).

**Line 121, jobs.**
- Before: `(calls the function only when a code is waiting and the key is in Vault)`
- After: `(calls the function only when the key is in Vault and something waits: a code, a contact to delete, a morning's run, the daily check)`

**Line 122, `jc-push-send`.**
- Before: `version 8, ACTIVE, deployed and re-read 2026-12-30: + the owner's digest alarms (DIG-b3)`
- After: `version ⟨9⟩, ACTIVE, deployed and re-read ⟨date⟩: + three alarms, for the daily check, a double send and unknown contacts (DIG-b4a); before, + the owner's digest alarms (DIG-b3)`

**Line 126, `jc-email-send`.** The line from "emails the 6-digit" on:
- After b4a: `emails the 6-digit digest code (DIG-b3), deletes contacts at Resend and compares its list with ours once a day (DIG-b4a); the morning's run comes with DIG-b4b. One start at a time, by a lease of 3 minutes in the database. Same nonce gate as jc-push-send (job email_send). Reads Resend's key through jc_digest_key(); **until DIG-b5 there is no key in Vault, so nothing calls it and it can send nothing.** Logs no code, address or key.` Version ⟨2⟩, ⟨date⟩.
- After b4b: `and the morning's run comes with DIG-b4b` becomes `and does the morning's run (DIG-b4b): lists, hand-over, last check, one send per language, emptying`. Version ⟨3⟩, ⟨date⟩. Seven files, with `run.ts`. No migration and no new database function in b4b, so the SQL suite's number doesn't change with it.

**Lines 169 and 170, tests.** `runs the 24 push sender tests` → 26 (one is SMF's) · `runs the 57 digest email tests` → 70 · after b4b: 70 → 106

**Line 184, Vault.** Only once the key is there (b5): add `jc_resend_digest_key` (full access, read only by `jc-email-send`).

## 3. `docs/plans/ROADMAP.md`
**Line 880, DIG-b's slices.**
- Before: `· next b4, the sender; then b5, DIG-c`
- After: `· ✓ b4a deletions and the daily check (#⟨n⟩, DIG-b4-contract.md) · ✓ b4b the morning's run (#⟨n⟩), live but off and on hold · next b5, the first real digest, to Zeeshan only; then DIG-c`

**Straight after line 880, a new line (b4b):**
> - **Before the digest is switched on, two gaps of DIG-b4 row 19:** an email can still go to someone who deletes their account in the seconds between the last check and Send, and to a whole community switched off in those seconds while another in the same time zone stays on. **Closed with a test, or accepted by Zeeshan in their own words: the account deletion before the digest is switched on for residents, the community before the digest is switched on in a second community in the same time zone.** Recommended: one small migration for both. Also before residents: the alarm `count` gets words of its own (`DIG-b-plan.md`, b5)

**Line 1063, the sign-up step,** still says a daily email. Can go in at once, it doesn't depend on b4:
- Before (lines 1063 to 1065): `When the digest ships, the step adds "Also send me a daily email (only on days with news)", opt-in, default off, with the address confirmed at that moment (2026-11-17 answers). Daily stays the only choice at first; weekly later as a per-person option.`
- After: `When the digest ships (DIG-c), the step adds a box, not ticked. Ticking it offers Daily and Weekly, with Weekly already selected; the code is asked for there, and Later always works (Zeeshan 2026-12-31, DIG-plan.md section 9).`

## 4. `docs/plans/LAUNCH-legal-help.md`
**Line 15, P3, at the end of the third column (b4a):**
> . New with DIG-b4: once a day Commons compares Resend's list of readers with its own; whoever unsubscribed there is turned off here, and contacts we no longer need are deleted there. Without people: when that was last done

**The same place (b4b):**
> . On a morning with a digest, Resend holds that morning's email on the reader's entry, and Commons normally clears the text just after it has been sent. When something goes wrong it can stay longer: up to 5 hours, the longest when Resend doesn't confirm that a sending was stopped; until 36 hours after midnight UTC of that day when Resend can't tell when the run began either; and as long as that morning's run stays open, until a person has looked. The number of that run stays on the entry until the next run; the sent email stays there 30 days

**Last column:** add `, DIG-b4`. H1: nothing new for readers.

## 5. `docs/plans/PARALLEL-lanes.md`
A row in this batch's table (the coordinator makes the table with the other two lanes):
> | DIG-b4 | The digest's sender: b4a deletions, daily check, lease; b4b the morning's run (`docs/plans/DIG-b4-contract.md`) | `feat/dig-b4-sender` (merged, #283), `feat/dig-b4b-run` | `20261231110000` (SQL slice `s93`); b4b none, kept free: `20261231150000`, `s97` |
