# DIG-b2 review: stopping the digest from the email itself

Contract: `docs/plans/DIG-b2-contract.md`. Tier: data. The security and database reviews read the code at `f464c92d`, the code review at `fd60970f`; nothing is live.

## Security review
0 critical, 0 high, 1 medium, 5 low.

| # | Finding | Severity | Outcome |
|---|---|---|---|
| M1 | On a phone that is signed in with an expired sign-in, opening `/email/` renewed it at Supabase before any press (contract row 1) | Medium | **Fixed.** The page no longer loads the Supabase client; `commons/email/no-client.js` stands in its place, so `api.js` is unchanged. New test with a sign-in that ran out an hour ago. With the real client put back, it fails |
| L1 | A missing or mangled secret was answered "refused", and nobody would hear of it | Low | **Fixed.** The secret is trimmed. Not usable: a fixed line in the log, an alarm at once, and an error, so Resend sends it again. Noted under the contract's table |
| L2 | The reader's code stayed in the address bar after use | Low | **Fixed.** Taken out once a press has worked or the link is dead; not on load, and not after "That didn't work", so a reload still works. Tested both ways |
| L3 | The whole message was read before its date was checked; the secret is read from the database for each message | Low | **Fixed** for the first: a missing, old or malformed date and a signature without `v1,` are refused before the text is read or the secret asked for. **Accepted** for the second: one small read for each message, at a few messages a day, and a changed secret works at once |
| L4 | No limit on how often the two functions are called | Low | **Accepted.** The code has 128 bits, so guessing is hopeless, and both cap what they read. The number of calls is looked at after going live (`DIG-b2-shared-changes.md`) |
| L5 | `supabase-js` was not pinned; `verify_jwt=false` stood in no deploy step | Low | **Fixed.** Both functions say `2.121.0`, npm's latest on 2026-12-30. The deploy step is in the contract. The older functions: a ROADMAP line in the shared changes |
| b3 | Three bounces of code emails hold the digest for everyone | For b3 | In the shared changes, for b3's plan |

## Database review
0 critical, 1 high, 0 medium, 3 low. Static reading; the rehearsal came after it.

| # | Finding | Severity | Outcome |
|---|---|---|---|
| 1 | `s85` counts every function with "digest" in its name and would fail | High | **Fixed.** D03 expects 47, and 3 more when b2 is there (it is absent after the undo). D04 leaves out exactly `jc_private.digest_hook_secret()`. D28 lists the two server functions |
| 2 | Nothing proved that two failures at once give one alarm | Low | **Fixed.** `s89` H29, H31b and H31c: not locked before, locked after, and locked before it looks. Without the lock, H31b fails |
| 3 | `s89` can't run after the undo | Low | Earlier slices have no pattern for it, so it is **left out of that one run** |
| 4 | `00_grants` needs no change | Low | Row 10's proof is `s89` H02 and `s85` D28; noted under the contract's table |

## Code review
Read at `fd60970f`. 0 critical, 0 high, 1 medium, 3 low.

| # | Finding | Severity | Outcome |
|---|---|---|---|
| 1 | A change to `digest.ts` alone doesn't start the browser suite, so a new link shape could break every link unnoticed | Medium | **Fixed.** `tests/email/digest.test.mjs` takes the `LINK` pattern out of `commons/email/email.js` and matches it against every coded link, in the HTML and the plain text, both languages, daily and weekly. The contract's risk table has a dated correction |
| 2 | No alarm when reading the webhook's secret itself fails | Low | **Fixed.** The alarm is tried there too; if that fails as well, the answer is still 500. Tested with an error and with an exception, for both calls |
| 3 | After a press that worked, a reload said "This link no longer works" | Low | **Fixed.** The tab's history entry keeps the action and the language, so a reload shows the same result. No code in it, nothing in storage or the address. A new visit still says the link no longer works, and another link in the same tab gets its own buttons. Same words, so no new pictures |
| 4 | Three run-together sentences in `DIG-b-plan.md` | Low | **Fixed** |

**Last round**, of what came after `54f32973`, read at `f0bf82ab`: 0 critical, 0 high, 2 medium, 4 low. Every file of this change under `commons/` and `supabase/` is unchanged since `54f32973`; the merge of main lost nothing.

| # | Finding | Severity | Outcome |
|---|---|---|---|
| M1 | The line for the later Help update gave the mail app's button as fact | Medium | **Fixed**, also in `DIG-b-plan.md` |
| M2 | Row 12 named a green GitHub run that wasn't written here | Medium | **Fixed**, under "Browser" |
| L1 | The Cats tests' new measuring took a hidden element for one at the top | Low | **Fixed**: it throws |
| L2 | The undo command could delete the history row without the undo | Low | **Fixed**: every step depends on the one before |
| L3 | The four events of the webhook weren't recorded | Low | **Closed**: Zeeshan named the last two, see "Going live", step 4 |
| L4 | The plan's status line said nothing was built | Low | **Fixed** |

## Rehearsal, on the Mac mini's throwaway copy
| Run | Result |
|---|---|
| The change with the whole suite | `REHEARSAL PASS`, **8,414 checks**, 89 test files (8,350 before) |
| The change, a stored alarm, the undo, then the suite without `s89` | `REHEARSAL PASS`, **8,350 checks**, 88 test files. `s87` F06 shows that the alarm went |
| Structure before the change and after the undo | 2,342 lines, no difference |
| What the change alone does to the structure | Two constraints on `jc_digest_alarms` changed, three functions added, nothing else |

**Again on the new base** (`main` at `b4b2ebd7`, with the join-request fix live), after the migration became `20261230150000`:

| Run | Result |
|---|---|
| The change with the whole suite | `REHEARSAL PASS`, **8,435 checks**, 90 test files (8,371 on `main`; `MIN_CHECKS` raised to 8,435) |
| The change, a stored alarm, the undo, then the suite without `s89` | `REHEARSAL PASS`, **8,371 checks**, 89 test files |
| Structure before the change and after the undo | 2,342 lines, no difference |

The first try failed on a mistake in the `s85` fix (a `case` without brackets); corrected and run again. No copy was left on the Mac mini.

## Faults planted on purpose
| Fault | Caught by |
|---|---|
| The lock taken out | `s89` H31b |
| Alarm after a minute instead of an hour | `s89` H30 |
| No limit of one a day | `s89` H32 |
| The new alarm may hold everyone | `s89` H39 |
| Members may write the alarm | `00_grants` G02, `s85` D28 |
| The real Supabase client on the page | Row 1, expired sign-in |
| The code never leaves the address, or leaves on load | Row 5 |
| A second press while waiting | Row 2, all four kinds of email |
| The page changes the app's language | Row 3. **Not caught at first:** the test pressed the button twice before looking. It now looks after the first press |
| The link's shape changed in `digest.ts`, or in the page | `digest.test.mjs` row 9; also when `digest.ts` and the older exact-link tests change together |
| No alarm when the secret can't be read | `hook.test.mjs` row 6 |
| The result not kept for a reload; kept in the phone's storage instead; kept with the code; shown instead of a new link's buttons | `email-page.spec.js`, "a reload after a press" |
| Hook: any age, any sender, any bounce, any id, the contact's date | `hook.test.mjs`, one or more tests each |

## Browser, on this Mac, 2 workers, stubbed
| Run | Result |
|---|---|
| `email-page.spec.js`, Chromium and WebKit | 43 passed (22 and 21; one check needs no browser and runs once) |
| The same, after the code review's fixes | 45 passed (23 and 22) |
| The same, on the new base | 45 passed (23 and 22) |
| The shared specs this branch touches, and those that use its page lists, Chromium, on the new base | 683 passed, 0 failed |
| That spec and every spec whose page list or rules cover the new page, Chromium | 820 passed, 0 failed (before the code review's fixes, not repeated) |

GitHub's first full run (52710811391, head 54f32973): one Chromium test failed, `cats.spec.js` "a coordinator edits, removes a photo…". Not this change: the test came with RB3-g and measured two items one after the other while the page redrew itself (the reports' count arriving). It and the one other Cats test written that way now measure in one step. A hidden element now fails the test as before (last code review, L1).

GitHub's full run with the live steps done and My Home merged in (52726099841, head `6e3c4b53`): all green, 2 Chromium and 3 WebKit shards; email tests 52726099921 green.

Not run here: the rest of the suite, and WebKit for the shared specs. GitHub runs both on the pull request.

## Pictures (row 11)
In `docs/qa/dig-b2/`: `390-` and `320-`, `dark-` and `light-`, `en` and `ar`, eight sheets. Each has the eleven states and, last, the screen it must match, a section that is off. The code in the links is 32 zeros. Claude looked at all eight: nothing cut off or touching, one-line buttons, Arabic right to left. Where a footer ends at a picture's edge, the picture ends there, not the page.

**Words the contract doesn't have**, for Zeeshan to accept with the pictures:

| Where | English | Arabic |
|---|---|---|
| Heading | Commons Emails | رسائل كومنز |
| Above the buttons, from Stop | Press the button to stop these emails. | اضغط الزر لإيقاف هذه الرسائل. |
| From Weekly | Press the button to get this once a week instead of every day. | اضغط الزر لتصلك مرة واحدة في الأسبوع بدلاً من كل يوم. |
| From Change Language, to English | Press the button to get these emails in English. | اضغط الزر لتصلك هذه الرسائل بالإنجليزية. |
| From Change Language, to Arabic | Press the button to get these emails in Arabic. | اضغط الزر لتصلك هذه الرسائل بالعربية. |
| After a change of language, if the page's own language is then switched (not in the pictures) | Your next one comes in Arabic. | ستصلك الرسالة القادمة بالإنجليزية. |

**Zeeshan's word, from the question box on 2026-12-30:**
- The page as in the pictures, with its new words: "Accept as shown (Recommended)".
- After a press that worked, only the result and no other buttons; for a second change the reader opens a link in the email again: "Yes, keep it simple (Recommended)".

## Going live, 2026-12-30 (steps of `docs/plans/DIG-b2-go-live.md`)
| Step | Result |
|---|---|
| 1. Before, 08:54 UTC | `COMPARISON PASS` without the migration: 2338 the same, 26 known, 0 unexplained. Held, 0 communities on, 0 readers, 0 contacts, 0 events, 0 runs, 1 alarm |
| 2. Migration, 08:58 UTC | Applied with its history row. `COMPARISON PASS`: 2341 the same, 26 known, 0 unexplained. The new functions can be called by the server only. Counts unchanged. Security advisors: the same five kinds as before |
| 3. Functions, 08:59 UTC | `jc-email-link` and `jc-email-hook` ACTIVE, `verify_jwt` false. Deployed with Supabase's CLI from the repo's files, not the connector, so nothing was retyped; downloaded again, all four files the same. A made-up code: `{"ok":false}` 200. Opened in a browser: 405. The browser's own check from commons.ae: 204. An unsigned message to the webhook: 401. Counts unchanged |
| 4. Webhook and secret, 09:03 UTC | Zeeshan made the webhook and put its secret in Vault. Zeeshan was asked to stop if a webhook was already there, and went on; no list from before was saved. Resend's page for the webhook, in Zeeshan's screenshot of 10:12 UTC: enabled, right address, listening for four kinds, `contact.updated`, `email.bounced` and "+2"; the names of the last two weren't on the picture. Zeeshan read them off the page: "yes the  "+2" are email.complained and email.suppressed". The secret has the right shape; its value was not read |
| 5. A made-up message | A good shape, today's time, a wrong signature: refused, 401. Counts unchanged |
| 6 and 7. A real message, 10:09 UTC | See the answers below. Counts unchanged, as nobody is a reader yet |
| 8. After, 10:13 UTC | `COMPARISON PASS`: 2341 the same, 26 known, 0 unexplained. Held, 0 communities on, 0 readers, 0 contacts, 0 events, 0 runs, 1 alarm: as in step 1 |

### Which message each kind of unsubscribe gives (rows 14 and 15)
| Tried | Message | Answer |
|---|---|---|
| Resend's Unsubscribe link in one of b1's test emails, then the button on Resend's page | `contact.updated`, `unsubscribed: true` | 200, "done", on the first try (Resend's page for the webhook, seen by Zeeshan, and Supabase's log) |
| By hand in Resend | Not tried | Replaced by the real one above |
| The mail app's own Unsubscribe | **Still unknown** | Not tried, by Zeeshan's choice: "we can forego this last test... it should work... no need to test gmail's functionality" |

- That contact had been deleted at Resend before the press, and the message still came. So an old email can still be used to stop.
- Because the mail app's button is unknown, b4's weekly pass runs daily until the trial shows it (`DIG-b-plan.md`).
- One of the two test addresses is now marked unsubscribed at Resend. Noted in the plan for the trial.
- No email was sent.

## Final independent check, 2026-12-30, head `806f0c8e`, contract `408dede3`
11 PASS, 0 FAIL, 1 after the merge (row 16), 4 for Zeeshan to accept (rows 12 to 15), so NOT READY until then. It ran the 45 email tests and the rehearsal itself (8435 checks; 8371 after the undo, structure as before) and read GitHub's full run 52729342863 on this head: Chromium 1312 + 1311, WebKit 844 + 844 + 843, none failed or skipped.

| Row | Why it needs Zeeshan |
|---|---|
| 12, 13 | They rest on the live results above, which the checker may not read |
| 14 | A real unsubscribe took the place of a test contact, and no list of webhooks from before or after was saved |
| 15 | The mail app's own button stays unknown until the trial |

The last code review, read at `f0bf82ab` and again at `806f0c8e`: 0 critical, 0 high. After the final check only this file changed.

## The live page (row 16), 2026-12-30, 11:40 to 11:43 UTC
Merged as #272 (`2ac7a8ce`) on Zeeshan's "Accept and merge (Recommended)", which also accepted rows 12 to 15. The four files under `commons/email/` on commons.ae are the same as in the merge. With a made-up code, in English and Arabic: no call before the press, one call after it (200), and "This link no longer works" (`dig-b2/live-en.jpg`, `dig-b2/live-ar.jpg`). Counts unchanged: held, 0 communities on, 0 readers.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=806f0c8e2d40b0f68c3c4598eedc74d4f50728db contract=408dede3
CODE-REVIEW: critical=0 high=0 head=806f0c8e2d40b0f68c3c4598eedc74d4f50728db
