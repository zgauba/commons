# DIG-b2: lines for shared files

**Applied 2026-12-30, after the live steps** (Zeeshan, question box: "Yes, apply them (Recommended)"). Line numbers are those of `main` at `b4b2ebd7`. ⟨…⟩ is filled in from the live steps (`DIG-b2-go-live.md`). Every open change adds words or replaces the words shown; nothing else on those lines changes.

## Already done
| What | How |
|---|---|
| Rebase on Community Cats (#270) and the join-request fix (#271) | 2026-12-30. The two borrowed commits (`.btn.wide`, the `s88` clock) dropped out |
| `MIN_CHECKS` in `tests/sql/copy/run.sh`, line 23 | 8371 → 8435, from this branch's rehearsal: 61 checks in `s89`, 3 in `s85` |
| Path list of the GitHub job for `tests/email/` | On `main` since #268: `supabase/commons/functions/jc-email-*/**` covers b2's two functions |
| `docs/plans/PARALLEL-lanes.md`, line 139 | The migration's new number |

## 1. `docs/architecture.md` (after the live steps)

**Line 7, `LAST VERIFIED`.** Put in front of "**Closeout RJR, 2026-12-30":
> **Closeout DIG-b2, ⟨date⟩, only what its live apply re-read**: **⟨104⟩ migrations = ⟨104⟩ files**, live = the copy (⟨n⟩ items, ⟨n⟩ known differences, 0 unexplained), SQL suite **8435 checks** on the copy, service_role +2 callable `jc_` functions, anon and authenticated unchanged, 18 cron jobs. Before:

**Line 12, `COST-BEARING LAYERS`.**
- Before: `Resend (free tier: feedback and alert emails; the digest later)`
- After: `Resend (free tier: feedback and alert emails; the digest later; its one webhook goes to jc-email-hook)`

**Line 54, migrations.** Put in front of "**103 migrations applied = 103 files**", which becomes "**Before it, 103 = 103**":
> **⟨104⟩ migrations applied = ⟨104⟩ files** (⟨date⟩: + `20261230150000 digb2_stopping` (DIG-b2): `jc_digest_hook_secret()` and `jc_digest_hook_failed(timestamptz)`, server key only, and one more kind of alarm, `messages`, which holds nobody; undo in `tests/sql/rollback/`).

**After line 121 (`jc-photo-purge`), two new lines:**
> - [live] Edge Function `jc-email-link` (`verify_jwt=false`, version ⟨n⟩, ACTIVE, ⟨date⟩; source `supabase/commons/functions/jc-email-link/`): the buttons on `/email/`. Open to the internet, POST only; the reader's code comes in the body; stop, weekly, en or ar through `jc_digest_link`. Logs no code. Sends nothing.
> - [live] Edge Function `jc-email-hook` (`verify_jwt=false`, version ⟨n⟩, ACTIVE, ⟨date⟩; source `supabase/commons/functions/jc-email-hook/`): Resend's messages about the digest (contact updated, bounced, complained, suppressed). Open to the internet; date, size and signature are checked before anything is recorded through `jc_digest_mail`. One that can't be recorded gets an error, so Resend sends it again, and then an alarm. Sends nothing.

**After line 145 (Legal pages), one new line:**
> - [repo] **`/email/` (DIG-b2, ⟨date⟩):** what the links under a digest open: Stop These Emails, Get This Weekly Instead, the other language. Works signed out, loads no Supabase client, makes no call before a press, not counted in visits. Words in `commons/email/words.js`; test `email-page.spec.js`.

**Line 164, `email-tests.yml`.**
- Before: `a PR touching the digest's file, … runs the 30 digest email tests`
- After: `a PR touching the digest's files or the two functions for stopping it, … runs the 45 digest email tests`

**Line 178, Vault.**
- Before: `` `jc_push_vapid_private` (present; ``
- After: `` `jc_push_vapid_private`, `jc_resend_hook_secret` (since ⟨date⟩; the webhook's signing secret, read only by `jc-email-hook`) (present; ``

## 2. `docs/plans/ROADMAP.md`

**Line 869.**
- Before: `` ✓ b1 the look, with test emails to Zeeshan only (#267, `DIG-b1-contract.md`; its GitHub job is row 17) · next b2, stopping; then DIG-c ``
- After: `` ✓ b1 the look, with test emails to Zeeshan only (#267, its GitHub job #268; `DIG-b1-contract.md`) · ✓ b2 stopping: the page behind the email's links and Resend's messages (#⟨n⟩, `DIG-b2-contract.md`) · next b3, codes and telling the owner; then DIG-c ``

**After line 591, one new item in "Moved from backlog.md":**
> - **Pin `supabase-js` in the two older functions** (security review of DIG-b2, 2026-12-30, Low): `jc-push-send` and `jc-photo-purge` say `@2`, which takes whatever is newest at the next deploy. Name the exact version, as DIG-b2's two do (`2.121.0`).

**After it, one more:**
> - **Look at the number of calls to `jc-email-link` and `jc-email-hook`** a week after the webhook is on (DIG-b2, accepted: no limit on calls; both are open to the internet).

## 3. `docs/plans/LAUNCH-legal-help.md`

**Line 15, P3, at the end of the third column:**
> New with DIG-b2: Resend tells Commons when a reader unsubscribes, an email to them comes back, or they report one as spam. Commons uses the address in that message to find the reader and doesn't store it again; of a returned or reported email it keeps the id, 32 days.

**Line 33, H1, at the end of the third column:**
> The links under each email open a small page that works signed out: Stop These Emails, Get This Weekly Instead (daily readers), and the other language. Nothing changes until a button is pressed; after it the page shows only the result. The mail app's own Unsubscribe turns the digest off too.

**Both lines, last column:** add `, DIG-b2`.

## 4. `docs/plans/DIG-b-plan.md`, for b3 (this branch may add it itself)
**Line 43, b3, at the end of its last column:**
> **From b2:** code emails go from the digest's address, so their bounces count towards the hold for everyone: three within 30 days, when they are at least 3% of what was sent, which is always so while little is sent. b3 must make sure that three accounts made with dead addresses can't stop everybody's digest on purpose.
