# DIG-b2: going live, in this order

Contract: `docs/plans/DIG-b2-contract.md`, rows 12 to 16. Resend's steps were checked against its documentation on 2026-12-30.
**Nothing here sends an email. The digest stays off in every community and on hold for everyone.** No key or secret is in this file, and none goes into chat, a log or a screenshot.

| # | Step | Who | Closes |
|---|---|---|---|
| 1 | Check that live is as expected | Claude | row 12, before |
| 2 | Migration | Claude, after Zeeshan's go | |
| 3 | The two functions, `verify_jwt` off | Claude | row 13, the page's function |
| 4 | Webhook at Resend, its secret into Supabase Vault | Zeeshan, Claude beside | |
| 5 | A made-up message is refused | Claude | row 13, the webhook's function |
| 6 | A real message arrives | Zeeshan, Claude reads | row 14 |
| 7 | Two real unsubscribes on old test emails | Zeeshan, Claude reads | row 15 |
| 8 | Live compared again | Claude | row 12, after |
| 9 | Merge | Zeeshan's word, or merge-check | |
| 10 | The live page | Claude | row 16 |

All commands run from the checkout of this branch, rebased on `main`. No other live apply at the same time.

```bash
M=$PWD/supabase/commons/migrations/20261230150000_digb2_stopping.sql
F=https://qrpxfssdeeuzmsmlbtbu.supabase.co/functions/v1
live() { (cd /Users/zeegauba/code/commons && grep -qx qrpxfssdeeuzmsmlbtbu supabase/.temp/project-ref \
  && env -u SUPABASE_PROJECT_ID -u SUPABASE_WORKDIR supabase db query --linked "$1"); }
counts() { live "select jc_private.digest_held() held, (select count(*) from jc_communities where digest_on) communities_on,
  (select count(*) from jc_digest_prefs) readers, (select count(*) from jc_digest_contacts) contacts, (select count(*) from jc_digest_mail_events) events,
  (select count(*) from jc_digest_runs) runs, (select count(*) from jc_digest_alarms) alarms"; }
```

## 1. Before
```bash
tests/sql/compare_live.sh --without $M     # must end in COMPARISON PASS
counts                                     # held true, 0 communities on, 0 readers; keep the line for steps 5 and 8
```

## 2. Migration
`docs/rehearsals.md`, step 3. It adds two functions for the server and one kind of alarm.
```bash
F2=$(mktemp) && tests/sql/build_apply.sh "$M" > "$F2" && (cd /Users/zeegauba/code/commons \
  && grep -qx qrpxfssdeeuzmsmlbtbu supabase/.temp/project-ref \
  && env -u SUPABASE_PROJECT_ID -u SUPABASE_WORKDIR supabase db query --linked -f "$F2")
tests/sql/compare_live.sh                  # COMPARISON PASS
live "select version, name from supabase_migrations.schema_migrations where version = '20261230150000'"
```
Then Supabase's advisors: no new kind of warning.

## 3. The two functions
With the Supabase connector, `deploy_edge_function`, project `qrpxfssdeeuzmsmlbtbu`, `entrypoint_path: index.ts`, **`verify_jwt: false`**:

| Name | Files, from `supabase/commons/functions/<name>/` |
|---|---|
| `jc-email-link` | `index.ts`, `link.ts` |
| `jc-email-hook` | `index.ts`, `hook.ts` |

Read both back with `list_edge_functions` (ACTIVE, `verify_jwt` false) and `get_edge_function` (same text as the repo). With `verify_jwt` on, Supabase answers 401 before our code runs: every button fails, and every message from Resend is lost.

```bash
# the page's function: a made-up code. Expected: {"ok":false} 200
curl -sS -w ' %{http_code}\n' -X POST $F/jc-email-link -H 'content-type: application/json' -d '{"code":"00000000000000000000000000000000","action":"stop"}'
curl -sS -w ' %{http_code}\n' $F/jc-email-link            # opening it: 405
curl -sS -w ' %{http_code}\n' -X POST $F/jc-email-hook -d '{}'   # no signature: refused 401
counts                                                   # as in step 1
```
**Don't send the webhook's function a signature that looks right yet.** Without its secret it answers 500 and writes an alarm, as it should. That test is step 5.

## 4. The webhook and its secret
Zeeshan's part A below. The secret exists only once the webhook does. So it goes into Vault straight away, and no contact is touched in between. If a message comes in those minutes, Resend gets a 500 and sends it again after 5 seconds, 5 minutes and 30 minutes; one alarm of the kind `messages` may then be there, which is expected and goes into the review.

Claude checks that it arrived, without reading it:
```bash
live "select name, decrypted_secret ~ '^\s*whsec_[A-Za-z0-9+/=]+\s*$' as looks_right from vault.decrypted_secrets where name = 'jc_resend_hook_secret'"
```

## 5. A made-up message
```bash
# a good shape, today's time, a wrong signature. Expected: refused 401
curl -sS -w ' %{http_code}\n' -X POST $F/jc-email-hook -H 'svix-id: msg_made_up' -H "svix-timestamp: $(date +%s)" \
  -H 'svix-signature: v1,AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=' -d '{"type":"contact.updated"}'
counts                                                   # as in step 1, apart from an alarm explained in step 4
```
A 500 here means the secret isn't in Vault or isn't usable: go back to step 4.

## 6 and 7. Real messages
Zeeshan's parts B and C below. After each: the message's type and our answer from Resend's Webhooks page, and `counts`. Nobody is a reader yet, so nothing changes in Commons; what counts is the answer **200**.

| In the review | Fill in |
|---|---|
| Unsubscribed by hand in Resend (row 14) | message type, answer |
| The mail app's own Unsubscribe (row 15) | message type, answer, or "none" after 10 minutes |
| The button on Resend's page (row 15) | the same |

If one of the two gives no message: the weekly pass in b4 becomes daily, and `DIG-b-plan.md` says so.

## 8. After
```bash
tests/sql/compare_live.sh                  # COMPARISON PASS
counts                                     # held true, 0 on, 0 readers
```
Rows 12 to 15 are marked in the contract, with the proof in `docs/qa/dig-b2-review-2026-12-30.md`. The shared changes are applied once Zeeshan has reviewed them.

## 9. Merge
Not before rows 12 to 15 are Pass. The page then goes live by itself in about a minute.

## 10. The live page (row 16)
- `https://commons.ae/email/#00000000000000000000000000000000-stop-en-daily`, and the same with `-ar-`: press the top button; "This link no longer works", in both languages. Pictures saved.
- The files under `commons/email/` on commons.ae are the same as in the merge.
- A week later: how often the two functions were called.

## Zeeshan's part, click by click
About ten minutes, in two browser tabs, signed in to Resend and to Supabase. If a button has another name than here, stop and say what you see.

**A. The webhook (step 4)**
1. Open [resend.com/webhooks](https://resend.com/webhooks). **The list must be empty:** the free plan has one webhook. If one is there, stop and tell Claude; don't delete it.
2. Press **Add Webhook**.
3. As the address, paste `https://qrpxfssdeeuzmsmlbtbu.supabase.co/functions/v1/jc-email-hook`
4. Choose exactly these four events, and no others:
   - `contact.updated`
   - `email.bounced`
   - `email.complained`
   - `email.suppressed`
5. Save it. On the webhook's own page, find **Signing Secret** and copy it. It starts with `whsec_`. Don't paste it into the chat.
6. In the other tab, open [Vault in Supabase](https://supabase.com/dashboard/project/qrpxfssdeeuzmsmlbtbu/integrations/vault/secrets) and add a new secret:
   - Name: `jc_resend_hook_secret`
   - Secret: paste what you copied
   - Save
7. Tell Claude "saved", and wait for "go on".

**B. A test contact (step 6)**
1. Open [resend.com/audience](https://resend.com/audience), press **Add contacts**, then **Add Manually**.
2. Type `delivered+b2@resend.dev` (Resend's own test address) and add it. No list (segment) is needed.
3. Beside the new contact: **More options** → **Edit contact** → set it to unsubscribed → **Save**.
4. Open [resend.com/webhooks](https://resend.com/webhooks) and the webhook. There should be one `contact.updated` with the answer 200. Tell Claude what you see.
5. Delete that contact.

**C. Two real unsubscribes (step 7).** No new email is sent. It uses the test emails of 2026-12-30 that are already in your inbox. For these few minutes your own address is a contact at Resend again.
1. In **Add contacts** → **Add Manually**, add the address those test emails came to.
2. In your mail app, open any of those emails and press the app's own **Unsubscribe**, beside the sender. Not a link in the email.
3. Look at the webhook's page again: which message came, and which answer? Wait up to 10 minutes. Tell Claude.
4. Delete the contact and add the same address again. That makes it subscribed again.
5. Open one of the later test emails, which have a small **Unsubscribe** link at the very bottom, under "Stop These Emails". Press it, then the button on the page that opens.
6. Look at the webhook's page again and tell Claude.
7. Delete the contact. The contact list is empty at the end.

This doesn't stop your feedback and alert emails: Resend's unsubscribe only covers Broadcasts, and Commons' own digest setting is still off.

## Going back
1. Resend → Webhooks: delete the webhook.
2. Delete the functions: `supabase functions delete jc-email-hook --project-ref qrpxfssdeeuzmsmlbtbu`, then the same with `jc-email-link`.
3. Run the undo, in one transaction with its history row, as its header says:
   ```bash
   U=$(mktemp) && { echo "begin;" && cat tests/sql/rollback/20261230150000_digb2_stopping.down.sql \
     && echo "delete from supabase_migrations.schema_migrations where version = '20261230150000';" && echo "commit;"; } > "$U" &&
   (cd /Users/zeegauba/code/commons && grep -qx qrpxfssdeeuzmsmlbtbu supabase/.temp/project-ref \
     && env -u SUPABASE_PROJECT_ID -u SUPABASE_WORKDIR supabase db query --linked -f "$U")
   ```
4. If merged: revert the pull request.
