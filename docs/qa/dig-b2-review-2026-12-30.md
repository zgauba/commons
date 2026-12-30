# DIG-b2 review: stopping the digest from the email itself

Contract: `docs/plans/DIG-b2-contract.md`. Tier: data. Both reviews read the code at `f464c92d`; nothing is live.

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

## Rehearsal, on the Mac mini's throwaway copy
| Run | Result |
|---|---|
| The change with the whole suite | `REHEARSAL PASS`, **8,414 checks**, 89 test files (8,350 before) |
| The change, a stored alarm, the undo, then the suite without `s89` | `REHEARSAL PASS`, **8,350 checks**, 88 test files. `s87` F06 shows that the alarm went |
| Structure before the change and after the undo | 2,342 lines, no difference |
| What the change alone does to the structure | Two constraints on `jc_digest_alarms` changed, three functions added, nothing else |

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
| Hook: any age, any sender, any bounce, any id, the contact's date | `hook.test.mjs`, one or more tests each |

## Browser, on this Mac, 2 workers, stubbed
| Run | Result |
|---|---|
| `email-page.spec.js`, Chromium and WebKit | 43 passed (22 and 21; one check needs no browser and runs once) |
| That spec and every spec whose page list or rules cover the new page, Chromium | 820 passed, 0 failed |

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

Zeeshan's word on the pictures: open.

After a press has worked there are no buttons left. To do a second thing, such as Stop after Weekly, the reader opens a link in the email again. The contract doesn't say either way.
