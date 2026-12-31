# DIG-b3: lines for shared files

Applied on this branch on 2026-12-30, after the live steps, in a commit of their own, so that Zeeshan can review them in zgauba/commons#280 before the merge. Line numbers are those of `main` at `2ac8f902`; go by the words if they have moved. ⟨…⟩ is filled in from the live steps (`DIG-b3-go-live.md`). Every change adds words or replaces the words shown; nothing else on those lines changes.

## Already done on this branch
`MIN_CHECKS` in `tests/sql/copy/run.sh`, line 23: 8614 → 8987, from this branch's rehearsal (347 checks in `s92`, the rest in the lists of `s85` to `s88`). If another lane has raised it too: take the number of the rehearsal after the merge.

## 1. `docs/architecture.md` (after the live steps)

**Line 7, `LAST VERIFIED`.** Put in front of "**Closeout CC-8a, 2026-12-30":
> **Closeout DIG-b3, ⟨date⟩, only what its live apply re-read**: **⟨106⟩ migrations = ⟨106⟩ files**, live = the copy (⟨n⟩ items, ⟨n⟩ known differences, 0 unexplained), SQL suite **8987 checks** on the copy, `jc_` functions callable signed in **⟨211⟩**, service_role +4, anon unchanged, **20 cron jobs**. Before:

**Line 54, migrations.** Put in front of "**105 migrations applied = 105 files**", which becomes "**Before it, 105 = 105**":
> **⟨106⟩ migrations applied = ⟨106⟩ files** (⟨date⟩: + `20261231100000 digb3_codes_alarms` (DIG-b3): members ask for a digest code with `jc_digest_code_ask()`; server key only: `jc_digest_code_take()`, `jc_digest_code_done(uuid, text, int)`, `jc_digest_key()`, `jc_digest_refused(text)`; tables `jc_digest_watch` and `jc_digest_mornings` (RLS on, no grants); kind `digest_alarm`, platform owners only, can't be chosen or switched off; new bodies for `jc_private.digest_code_new`, `jc_push_claim`, `jc_digest_mail`, `jc_digest_get`, `jc_health`; undo in `tests/sql/rollback/`).

**Line 120, jobs.**
- Before: `` added `jc-push-cats` `*/15 * * * *`: **18 jobs, all active, re-read 2026-12-29.** ``
- After: `` added `jc-push-cats` `*/15 * * * *`; DIG-b3 (live ⟨date⟩) added `jc-email-send` `* * * * *` → `jc_private.digest_minute()` (calls the function only when a code is waiting and the key is in Vault) and `jc-digest-watch` `*/10 * * * *` → `jc_private.digest_watch()` (no web call: alarms to the owner's phone, a morning with readers due and no run, missed codes): **20 jobs, all active, re-read ⟨date⟩.** ``

**Line 121, `jc-push-send`.**
- Before: `version 7, ACTIVE, deployed and re-read 2026-12-29: + the Cats`
- After: `version ⟨8⟩, ACTIVE, deployed and re-read ⟨date⟩: + the owner's digest alarms (DIG-b3), supabase-js pinned to 2.121.0; before, + the Cats`

**After line 124 (`jc-email-hook`), one new line:**
> - [live] Edge Function `jc-email-send` (`verify_jwt=false`, version ⟨1⟩, ACTIVE, ⟨date⟩; source `supabase/commons/functions/jc-email-send/`): emails the 6-digit digest code (DIG-b3); DIG-b4 adds the morning's run. Same nonce gate as `jc-push-send` (job `email_send`). Reads Resend's key through `jc_digest_key()`; **until DIG-b4 there is no key in Vault, so nothing calls it and it can send nothing.** Logs no code, address or key.

**Line 124, `jc-email-hook`.** After "is recorded through `jc_digest_mail`": add ` (since DIG-b3, a code email that came back or was reported as spam is told apart by its tag and counted apart: it can stop codes, never the digest)`, and its version ⟨2⟩, ⟨date⟩.

**Line 131, `jc_health`.**
- Before: `` `{ok, cron_active, maintenance_ok, snapshot_age_minutes}` only. ``
- After: `` `{ok, cron_active, maintenance_ok, snapshot_age_minutes}`, `push_ok`, and since DIG-b3 `digest_ok` (false = an alarm the owner wasn't told for 24 hours, or `jc-digest-watch` off or silent for an hour; counts towards `ok`; green again with `select jc_private.digest_alarms_read();`). ``

**Line 167, `push-tests.yml`.** `runs the 17 push sender tests` → `runs the 24 push sender tests`
**Line 168, `email-tests.yml`.** `runs the 45 digest email tests` → `runs the 57 digest email tests`, and `the two functions for stopping it` → `the functions for its codes and for stopping it`

## 2. `docs/plans/ROADMAP.md`

**Line 878.**
- Before: `` (#272, `DIG-b2-contract.md`) · next b3, codes and telling the owner; then DIG-c ``
- After: `` (#272, `DIG-b2-contract.md`) · ✓ b3 codes and telling the owner (#⟨n⟩, `DIG-b3-contract.md`) · next b4, the sender; then b5, DIG-c ``

**Line 599.**
- Before: `` **Pin `supabase-js` in the two older functions** (security review of DIG-b2, 2026-12-30, Low): `jc-push-send` and `jc-photo-purge` say `@2`, which takes ``
- After: `` **Pin `supabase-js` in `jc-photo-purge`** (security review of DIG-b2, 2026-12-30, Low; `jc-push-send` done with DIG-b3): it says `@2`, which takes ``

## 3. `docs/plans/LAUNCH-legal-help.md`

**Line 14, P2, at the end of the third column:**
> . New with DIG-b3: the email with the digest's code also goes through Resend. Asking for a code sends the account's address and the code to Resend, also for someone who never finishes turning the digest on, and Commons first looks up at Resend whether that address is blocked. Resend keeps the address, the email and a tag that says only "code": the email 30 days; an address it has blocked stays blocked until it is unblocked by hand

**Line 15, P3, at the end of the third column:**
> . New with DIG-b3: when someone asks for a code, Commons keeps in their digest settings when they asked, how it went and a random number, never the code or the address: until 24 hours after it is over, or, for a code that comes the next morning, until it is sent; at once when the digest is turned off, the account is deleted or the code is confirmed. To keep to 3 codes a day for an account and an address and 5 for a home (10 for all accounts without a home): a fingerprint (SHA-256) of each, never the thing itself, with the times, until the last is 24 hours old. The one for the address also notes which account asked last, as a fingerprint. Of a code email that came back: its id at Resend, the word "code", the date and a fingerprint of the account that asked, 32 days: different accounts are counted, and one with two gets no more codes for 30 days. Of one reported as spam: the same; the reader's digest is paused, as after any report, and that account gets no code for 30 days. These fingerprints are kept for their time even if the digest is turned off or the account deleted, and Commons can match them to an account. Without people: how many code emails went out today (one number, overwritten each day), when the sender was last called, when codes were last allowed again by hand, when the digest's own check last ran, and per time zone "readers were due this morning", 2 days. Notes for the owner of Commons now also cover codes, runs that didn't start and why Resend refused, kept as the other notes. The phone notification to the owner is kept 7 days like every notification, without its text

**Line 34, H1, at the end of the third column:**
> . The code comes by email, usually within a minute, and works for 24 hours. Wait a minute before asking again; 3 codes in 24 hours, 5 for a home; someone who hasn't claimed a home shares 10 a day with all others who haven't. On a busy day it comes the next morning. It didn't arrive: look in spam, check the address, or write to hello@commons.ae, because a blocked address is unblocked by hand. After two codes that came back, or one reported as spam, no more codes go to that account for 30 days: write to hello@commons.ae

**All three lines, last column:** add `, DIG-b3`.
