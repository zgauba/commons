# DIG-b5 part 2: one real digest to the owner alone, review, 2027-01-01

Contract: `docs/plans/DIG-b5-owner-contract.md`. Tier 3 (database, email).

## Left open by the day of the key, answered since

| Question | Answer |
|---|---|
| Taken off a list, still gets it? With Zeeshan's yes, two addresses of their own | **Pass.** A list of two, a draft, one taken off, then sent (07:55 UTC). Resend's own list shows one email, to the address that stayed. Zeeshan: "i got the test commons email in" the one that stayed, "but nothing in" the one that left. No "Test 2" needed. A list can be deleted while a draft uses it (200). Cleared up: 0 contacts, only Resend's own list, no unsent draft |

## Tests

| What | Result |
|---|---|
| Rehearsal on the copy | PASS, 10247 checks (43 new), 103 test files |
| Undo, then the migration again | PASS, in the same rehearsal |
| Planted faults: no owner check, no hold check, no open-run check, no settings check, switch not undone | 5 of 5 caught |
| The `revoke` line taken out | Not caught, and nothing was open: new functions are closed by default (`20261103120000`, line 31; the same on live). The line is a second lock |
| Email tests | 141 of 141, 17 new |
| The live sender read back with the command `send` uses | 7 files, all equal to this branch. Once more right before the send |

## Live, 2027-01-01

| Check | Before | After |
|---|---|---|
| `compare_live.sh` | 2546 the same, 0 unexplained | 2547 the same, 0 unexplained |
| Digest on in / on hold / readers / contacts / runs / alarms | 0 / by hand / 0 / 0 / 0 / 1 | the same |
| Who may call `digest_owner` | | only `postgres`; not anon, authenticated or service_role |

## The day, 2027-01-01 (times UTC)

Zeeshan's yes, each asked for by itself: the settings ("Yes -- but why not daily?", then "Ok"), this one email ("yes"), the second code email and the sender's clean-up, asked together as two numbered questions ("sure").

| Row | What | Result |
|---|---|---|
| 5 | The deployed program right before `send`, 09:52 | 7 files, all equal |
| 4, 5 | `send` | Sent once, to the masked address `look` showed. Weekly, English: Marketplace 2, Cats 1, Organizer Tools 3. Left at Resend: no text, list or draft |
| 9 | It arrives | "got the weekly email"; "in apple mail it landed in Updates" |
| 9 | Every line true, nothing that shouldn't be there | "yes all lines you mention are there... all looks good" |
| 9 | Each link opens the right page | Zeeshan's "all looks good" came after being asked to tap one in each section; links weren't named in the answer. Checked besides: all 10 links read back from the sent email go to commons.ae and answer 200: two listings, Cats, three in Organizer Tools, Home, "Choose What's In It", the language and Stop |
| 9 | Stop | Zeeshan: "I pressed stop the emails". The page they got: "You won't get these emails any more." (picture). The settings row was gone in the database |
| 10 | Resend's unsubscribe page, opened from the email's `List-Unsubscribe` address, button not pressed | No name, no "run 0", no address (picture). Opening it unsubscribed nobody: the contact still read `unsubscribed: false`. `MARKS` stays |
| 11 | K6 | See below |
| 12 | `clean`, by the deployed sender | It deleted the contact within a minute and made its first daily check: done, 0 strangers, 0 unsubscribed. Then 0 settings rows, 0 contacts on both sides, 0 runs, off everywhere, on hold by hand, the one alarm from 2026-12-29 and no other |

![Resend's unsubscribe page](dig-b5/resend-unsubscribe-page.png)
![After Stop](dig-b5/stopped-page.png)

**K6: Resend's daily count doesn't include Broadcasts.** Calls that only read, and the calls of a Broadcast, carry no count, so `send` read none. A code email's answer does, and leaves that email itself out:

| Code email | Sent before it that day | Count |
|---|---|---|
| 07:45 | nothing | 0 |
| 07:51 | 1 code | 1 |
| 13:14 | 2 codes, 2 Broadcasts ("Test 1" 07:55, the digest 09:52) | 2 |

The emails of the day are from Resend's own list, read just before the third code: these four and no other. The reading before the digest is the one of 07:51, not one taken right before it: nothing that `send` calls carries the count. With Broadcasts in it, the last would read 4. So digests don't take from the 100 a day that codes need. Shown for Broadcasts to one reader each; the count is looked at again in DIG-d.

## Reviews

Database: 0 critical, 0 high, 0 medium, 3 low. Security: 0, 0, 0, 3. Code: 0, 0, 0, 5; again on the fixes: 0, 0, 0, 1.

| Finding (all low) | Disposition |
|---|---|
| A content error's words reach the database log | Fixed: `FAILED` and the code only |
| Daily's "since the last one", its empty weekday and failing content had no check | Fixed: O27, O38, O39 |
| A resumed `send` could clear another run's drafts and lists | Fixed: it asks first whether all is on hold and no run is open; `clean` too |
| The contact guard missed an address with a slash | Fixed: the path as sent, every other contact refused |
| Account and contact ids in a command's arguments on the owner's Mac | Accepted: neither opens anything |
| With `MARKS` off, a contact whose answer got lost can't be found | Fixed: a first `send` refuses |
| The daily count "after" could be an old one | Fixed, apart from a reading while the email is still queued: accepted, the time and kind of call are printed, and it is judged by hand |
| No way out if the contact can't be emptied | Fixed: `DIGEST_OWNER_CLEAN=unfinished` |
| "Nothing sent" after a crash, when it may have gone | Fixed: it names the saved result |
| The key read past `digest_key()` | Fixed |

## Evaluator

Round 1 (interim), HEAD 451cbcb9, contract f4cb97c0. Shortened here; the verdicts are its own.

| # | Verdict | Why |
|---|---|---|
| 1, 2, 3, 4, 6 | PASS | It ran the rehearsal (10247 checks) and `owner.test.mjs` (17 of 17) itself |
| 5, 8, 10, 11, 12 | HUMAN | Live Commons, the deployed program and Resend are out of its reach |
| 7 | CI-LATER | GitHub's `email-tests`: green since |
| 9 | FAIL | No words of Zeeshan's on the links, and none on Stop |

PASS 5, FAIL 1, DEFERRED 0, HUMAN 5, CI-LATER 1: NOT READY. No second round: what was left was Zeeshan's to answer.

**What happened with the open rows**
- **Row 9, Stop:** the words were there and had been left out: "I pressed stop the emails". Added above.
- **Row 9, links:** Zeeshan was asked whether each link opened the right thing, and told not to merge if one didn't. The answer was "merge". The links were not named, so that is all that is recorded; besides it, all 10 links open live pages.
- **Rows 5, 8, 10, 11, 12:** put to Zeeshan as a list, with the recommendation to accept. The answer was "merge". Rows 8 and 12 were read again just before: `compare_live.sh` 2547 the same, 0 unexplained; 0 settings rows, 0 contacts on both sides, 0 runs, off everywhere, on hold, the one alarm from 2026-12-29.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=451cbcb954da551e41b82f1d82623ee07585efa3 contract=f4cb97c0
CODE-REVIEW: critical=0 high=0 head=cd786bdc491f1ffff691c6f5511f84bc3753851c
