# NTF-b review: Marketplace and Borrow notifications (2026-12-27)

## Carried over from PN (parcel alert, #227)
PN contract row 15 (post-merge, on Zeeshan's iPhone): **Pass**, 2026-12-27. A sample parcel alert in e2e was sent at 11:57 Dubai time.
Zeeshan: "When i clicked the parcel notification, it opened the homepage with the parcel For You card right at the top".
The "Mishmish found" notification (NTF-a, sent about 12:00) arrived too and opened the pet's page (Zeeshan, same day).

## Database review, round 1 (database-reviewer, at 6034703): 0 critical, 0 high, 1 medium, 4 low
| Severity | Finding | Done |
|---|---|---|
| Medium | After a sender outage, a leftover unsent row could repeat a return reminder up to four times | Fixed: leftover rows are closed first (job and request trigger). Test M49 |
| Low | A listing hidden for a while and shown again the same day was never asked | Fixed: a row closed without being sent isn't "told". Tests M54, M55 |
| Low | Withdrawing and asking again buzzes the lender each time | Fixed, see the security review |
| Low | The whole hour from 09:00 missed (an outage) = no return reminder | Accepted: the For You card still shows |
| Low | A probe's comment said the migration was live | Fixed |

## Security review, round 1 (security-reviewer, at 6034703): 0 critical, 0 high, 1 medium, 3 low
| Severity | Finding | Done |
|---|---|---|
| Medium | Ask, withdraw, ask again: up to 10 notifications a day for one lender | Fixed: once told of a person's request for an item, their withdrawing and asking again within 24 hours says nothing new. The switch's line and Help say so. Tests M56 to M59 |
| Low | A lender who moves the return date every day makes a reminder every day | Accepted: one per return date is what was agreed, and the borrower can switch it off |
| Low | A lender can rename the item before answering; the new title reaches the asker's phone | Accepted: the title is what the resident typed (contract row 5); a hidden listing is never named |
| Low | Someone removed from their home still got answers they can't open | Fixed for answers; whoever still holds an item keeps its return reminders |

## Round 2: database and security (both at `12d1f7d`), and the code review (at `12d1f7d`)

Database: 0 critical, 0 high, 0 medium, 1 low. Security: 0 critical, 0 high, 0 medium, 2 low. Code: 0 critical, 0 high, 2 medium, 3 low.
Round 1's findings are closed or accepted as recorded above.

| Finding | From | Disposition |
|---|---|---|
| A neighbour withdraws before the lender is told, someone else asks and the lender is told, the first asks again: no notification | database (low), security (low) | Fixed: only a notification sent while that person's earlier request was waiting counts. Test M60 |
| Asking for item after item of one lender still notifies once per item | security (low) | Accepted: each is about a different item; 10 requests a day is the cap |
| At 320 px in English the Marketplace switch dropped under its name | code (medium) | Fixed in `home.css` for phones under 360 px. New test at 320 px, EN and AR; it fails on the old layout |
| Help → Marketplace didn't name its two notifications | code (medium) | Fixed, EN and AR. The Help test now checks that both sections name theirs |
| "Return it tomorrow" said "if you borrowed it before then"; the date can also be set late | code (low) | Fixed: "if the date was set before then", on the screen and in Help, EN and AR |
| The statement that closes a leftover row is written twice | code (low) | Accepted: three lines, one for an item and one for a person and item |
| The plan said "one daily job at 09:00"; the job runs every 15 minutes | code (low, and conformance row 2) | A Decided line in the contract says why |

After the fixes: rehearsal on the separate copy PASS, 4,400 checks, probe included. Chromium `push`, `push-groups`, `hlp-help`: 157 passed.
Rule checks green. Pictures retaken in `docs/qa/ntf-b/`; EN and AR Notifications at 320 px and Help → Marketplace looked at.

## Round 3 rechecks (at `e112970`)
Database: the withdraw-and-ask gap is closed, nothing new; 0 critical, 0 high, 0 medium. Code: 0 critical, 0 high, 0 medium, 2 low:
the statement written twice (accepted above), and the retaken Notifications pictures had lost today's screen. Fixed: each picture in
`docs/qa/ntf-b/notifications-*` again shows today's screen (main) beside the new one.

### Plan conformance (code-reviewer)
| Plan row | FOLLOWED / NOT FOLLOWED | Evidence |
|---|---|---|
| Queue, sender, quiet hours, failure notice, list of kinds: reuse NTF-a | FOLLOWED | migration: eight rows in `jc_push_kinds`, `push_enqueue`, `push_fail` |
| Timed reminders: reuse the shape of `push_booking_scan` | FOLLOWED, as amended | the Decided line on the 15-minute job |
| Same rules as `jc_market_for_me` | FOLLOWED | `jc_private.push_market_ok` |
| Switches and groups: reuse `JC_PUSH_MODULES` | FOLLOWED | `commons/assets/push.js:92-93` |
| Screens to match: Notifications matches itself today | FOLLOWED | `docs/qa/ntf-b/notifications-*`, `push-groups.spec.js` at 320 px |
| Help: Notifications, Marketplace, Borrow, EN and AR | FOLLOWED | `content-start.js`, `content-sections.js`, `hlp-help.spec.js` |
| The Decided lines | FOLLOWED | migration and `push.ts` |
| No duplicated shared code | One small repeat, accepted | the statement that closes a leftover row |

## Live, 2026-12-27
| Step | Result |
|---|---|
| Combined with main (#228, #231): rehearsal | PASS, 4,400 checks, and the before and after probe |
| GitHub at `6cfe29b`: every check | Pass, both full browser suites included |
| Code review at `6cfe29b` | 0 critical, 0 high, 0 medium, 1 low (accepted above) |
| Comparison before | PASS: 2131 items the same, 26 known differences, 0 unexplained |
| Sender | Version 5, read back: the same files as this branch |
| Migration applied, 12:46 Dubai time | History row there, 95 migrations; job `jc-push-market` active; 19 kinds; the one person with notifications on now has 18 of the 19 (the count before wasn't read; the probe covers that nobody's choices change) |
| Comparison after | PASS: 2137 items the same, 26 known differences, 0 unexplained |
| Supabase's security advisors | Same categories; 5 and 201 callable functions, as before |

### NTAP2 (#228) and earlier rows, recorded here because their pull requests are merged
- NTAP2: merged 2026-12-27 on Zeeshan's word, which accepted its four iPhone rows; its Help text is live.
- NTAP contract row 8 (#226): **Fail** on the live app; NTAP2 replaced that approach.
- NTF-a contract row 14: a missing-pet notification (marked by Claude in the test community) arrived and opened that pet's page on Zeeshan's iPhone, 2026-12-27 (after NTAP2).

## Evaluator
### Evaluator — NTF-b, round 1 (final), 2026-12-27, HEAD 211b4c6, contract 9ffee950
Repo: (worktree ntfb)

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Each of the eight goes to exactly the right person | PASS | I ran `tests/sql/rehearse.sh --before … --after … 20261227120000_ntfb_market_borrow_push.sql` → "4400 checks passed: 82 test files", "REHEARSAL PASS". `s82` M01–M17 (read) assert the exact kind, person and ref for every trigger. Decline is M08, lent to someone else is M06. Exclusions covered: kind off, section off, another community, no device, household member |
| 2 | What stopped being true is never sent | PASS | Same run. `s82` M20–M23 queue the row, change the state, then claim. They cover confirmed, sold, closed, hidden, withdrawn, answered, 3 days old, returned, date moved or removed, and section off, each with a "still true" control |
| 3 | Nobody flooded, nobody forgotten | PASS | Same run. `s82` M40–M49 and M54–M60: job run twice, day 15 then day 30, 6 months then 12. M04 covers joined requests; M47 and M48 cover night. Note: withdrawing and asking again within 24 h of a sent notice sends nothing new. The table doesn't mention this, but the switch's line and Help do |
| 4 | A queue failure never stops a save, and shows in App Health | PASS | Same run. `s82` M50–M53 break `push_enqueue` for all eight kinds: the saves go through and the `push_failed` notice names the kind |
| 5 | Phone text matches the table; no name, home, number or price added | PASS | `node --test push.test.mjs` → pass 17, fail 0, including "the eight Marketplace and Borrow kinds, exact text…" (`deepEqual` on the whole payload; I compared the EN texts with the table). `s82` M60–M63 pin the fields the sender receives. CI `push-tests`: 17 pass, 0 fail |
| 6 | Tapping one opens that listing or item | **FAIL** | The named tests pass (push.test, `push.spec.js`, `sw.spec.js`), but they only open listings the stub always returns. On the throwaway database copy I ran the branch's own scan and claim, then `jc_market_get` as the borrower. (a) Item out on loan, lender silent 15 days after "Still lending this?": `borrow_due` and `borrow_overdue` are **sent**, and the tap is **refused NOT_FOUND**. (b) Borrower has left their home: `borrow_due` is **sent**, and the tap is **refused NO_HOME**. Control (item still listed): opens "Drill". In (a), `marketplace.js:177` returns to the list with "That listing isn't available any more." State (a) is reachable: loans run up to 90 days, and `jc_market_retention` deliberately leaves a lent item open. `s82` M21 asserts that (b) is sent |
| 7 | Marketplace and Borrow groups behave like today's; every line is true | PASS | I ran `push.spec`, `push-groups.spec`, `hlp-help.spec` and `sw.spec` in Chromium and WebKit → "340 passed". EN and AR group tests, the 320 px test and "every kind says when it is sent" are green in both engines, here and in CI. `s82` M70–M72 check 90 days, 6 months, 7 and 14 days, and 3 days |
| 8 | The eight switched on, earlier choices kept, all-off stays off | PASS | Same rehearsal: "probe: 1 checks passed". The probe compares four people's exact choices before and after the migration. `s82` M73 and M74 |
| 9 | Earlier notifications and Send Me a Test work as before | PASS | Whole SQL suite green (above). `s60`'s only change adds the two new triggers to its exact list. `tests/push` 17/17 and the push specs are green. CI e2e counts are below |
| 10 | Help lists the eight, named as the switches are, EN and AR | PASS | "Help lists every notification with the screen's own words, EN and AR" is green. My own pictures `(scratch)/pics/h-notifications-0.png`, `h-notifications-1.png`, `h-marketplace-0.png` and `h-marketplace-1.png` (same folder) show all eight in both languages |
| 11 | Notifications looks like today's, with two more groups | PASS | I took main and this branch side by side, EN and AR, 320 and 375 px: `(scratch)/pics/sheet-closed.png`, `sheet-closed375.png`, `sheet-open.png` and `sheet-open320.png` (same folder). Same cards, switches and order, plus Marketplace and Borrow. The only other difference is slightly tighter icon spacing at 320 px |
| 12 | Post-merge: a borrow request arrives on Zeeshan's phone and opens the item | DEFERRED | Needs the live e2e community and Zeeshan's phone; I can't run it |

**For row 6 to pass:** every `borrow_due` or `borrow_overdue` that is sent must open that item for the borrower. That includes when the lender hasn't answered "Still lending this?" for 14 days or more, and when the borrower no longer has a home. The proof must cover those states.

**Contract:** compared with `c14350a`, no Check cell changed and no row was removed. Only results and one "Decided" line (job every 15 minutes) were added.
**Intent check:** a PASS is on record for `b09cea15`, zgauba/commons.
**Not pushed:** HEAD 211b4c6 is local only; PR #232 is still at 6cfe29b. CI counts for this HEAD because 6cfe29b is an ancestor and only `docs/` files differ. `.github/` is unchanged.
**Already live, per the branch's own review note (I didn't check live):** the migration and sender. If so, the row 6 gap is live now, not only after merge.

PASS 10 · FAIL 1 · DEFERRED 1 · HUMAN 0 · CI-LATER 0 → NOT READY
Proofs run (each once): `rehearse.sh` with the NTF-b probe (on the Mac mini's throwaway copy); `node --test push.test.mjs`; Playwright on the four named specs, both engines. My own extras, from scratch folders: the row 6 experiment (its first start stopped before any test ran, because a suite part was empty; the second gave the result above) and the picture runs (Help retaken twice to reach the right page with the sections on). · CI checks read: run 52082026730 on 6cfe29b: `e2e` 1029 + 1029 passed, `e2e-webkit` 664 + 663 + 663 passed, none failed or flaky; run 52082026749: `push-tests` 17 passed, 0 failed
Possible flakes: none
Re-agreed rows: none
Disputes: none
Verdict line: EVALUATOR NOT READY head=211b4c64836ec8a0bbd600e7aa6e55571421a2b7 contract=9ffee950

**Fixed** with a second migration, `20261227150000_ntfb2_borrower_opens_item.sql` (the first was already live): whoever has the item can always
open it, and whoever was answered in the last 7 days can while they have a home. A hidden item stays closed, a neighbour gets nothing new, and no
number is shown off the board. Tests: s82 M64 to M69 (16 checks), three in `push.spec.js`.
The first draft started from an older body of `jc_market_get` and would have undone FBM's fix; the rehearsal stopped it (MG01). Rebuilt on the newest body.
Rehearsal: PASS, 4,416 checks. Chromium `push` and all `marketplace` specs: 136 passed.

### Reviews of the fix (at `e2f834b`)
Security: 0 critical, 0 high, 0 medium, 2 low. Database: 0 critical, 0 high, 0 medium, 3 low. Code: 0 critical, 0 high, 1 medium, 2 new low.

| Finding | From | Disposition |
|---|---|---|
| An item opened this way still offers Report and Ask to Borrow, which are refused, and reads "Available" | code (medium), database (low), security (note) | Fixed: the server says `off_board`; the page then shows "Not available" and one line, EN and AR, and no such button. Pictures `docs/qa/ntf-b/item-off-board-*.jpg` |
| Photo paths are returned but storage refuses the files | all three (low) | Fixed: no photo paths off the board, so the page shows the usual placeholder. The storage rule stays as strict as it was |
| The 7-day limit, no home, hidden after an answer, and "lent to someone else" weren't tested | security, database (low) | Fixed: M90 to M93, for both answers |
| Someone removed from their home can read the item for as long as they hold it | security (low) | Accepted: they hold the lender's property and need to know whose it is. No number, no names |
| The rollback left the history row | database (low) | Fixed |
| The browser stand-in showed "Available" for a lent item | code (low) | Fixed, and the status is checked |

After these: rehearsal PASS, 4,424 checks. Chromium `push` and `marketplace` specs: 140 passed. Rule checks green.

### Rechecks of the fix (at `c3ceb5f`)
Security: 0 critical, 0 high, 0 medium, 1 low (accepted above). Database: 0 critical, 0 high, 0 medium, 1 low. Code: 0 critical, 0 high, 0 medium, 1 new low.

| Finding | Disposition |
|---|---|
| Nothing in the database tests would notice the photo paths coming back (database, low) | Fixed: M66 now has a photo, returned on the board and not off it |
| Asked again after an answer, then the item left the board: Withdraw was gone (code, low) | Fixed, with a test in `push.spec.js` |

Rehearsal PASS, 4,424 checks. Chromium `push` and `marketplace` specs: 141 passed.

### The fix on live, 2026-12-27
Code review at `ab27704`: 0 critical, 0 high, 0 medium, 1 low (accepted). GitHub at `ab27704`: every check passes, both full browser suites included.
Applied 13:22 Dubai time. Comparison before and after: PASS, 2137 items the same, 26 known differences, 0 unexplained. Read back: history row there,
96 migrations, `jc_market_get` still for signed-in people only. `jc-push-market` ran at 13:00 and 13:15, both succeeded; nothing was due.

### Evaluator — NTF-b, round 2 (final), 2026-12-27, HEAD 3374b61, contract eda37327
Repo: (worktree ntfb)

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Each of the eight goes to exactly the right person | PASS | `tests/sql/rehearse.sh` with both migrations under test and the probe → "4424 checks passed: 82 test files", "REHEARSAL PASS". I read s82 M01–M17: every trigger is there, both "wasn't accepted" cases (M06, M08), and the exclusions for kind off, section off, no device, other community and household |
| 2 | What stopped being true is never sent | PASS | Same run. M20–M23 queue a row, change the state, then claim: confirmed, sold, closed, hidden, withdrawn, answered, 3 days old, returned, date moved or removed, section off |
| 3 | No flooding, nobody forgotten | PASS | Same run. M40–M49 and M54–M60: job run twice, asked again on day 30 and at 12 months, one reminder per date, M04 joined requests, M47–M48 night hours |
| 4 | A queue failure never stops a save and shows in App Health | PASS | Same run. M50–M53 break the queue for all eight kinds; the saves go through and the notice names the kind |
| 5 | Phone text exact in EN and AR, nothing personal added | PASS | `node --test push.test.mjs` → pass 17, fail 0. The eight texts match the contract table, and the whole payload is compared with planted home, name, number and price. s82 M60–M63 check what the sender receives |
| 6 | A tap opens that listing or item | PASS | Local run, both browsers: 356 passed. It covers "the address a Marketplace or Borrow notification opens", three return-reminder cases (lender hasn't answered, paused, borrower has no home) and `sw.spec.js` (no window, window open, page that doesn't answer). s82 M64–M69 and M90–M93 open the item as the person it was sent to, so round 1's two refusals are closed |
| 7 | Marketplace and Borrow groups; closed at first, "2 of 2 on"; true "when" lines | FAIL | The Check quotes "2 of 2 on", but with both kinds on the heading reads "All on" ((scratch)/shots/pair-closed-en.png; `home.js` uses `wp_count_all`; the branch's own test expects "All on"). Today's groups on main also say "All on", so the Check contradicts itself: "behave like today's" and "2 of 2 on" can't both hold. Everything else in the row is proved: closed at first, one switch each and one for all, shown only when the section is on, EN and AR, Chromium and WebKit, the 3-day sentence, s82 M70–M72 |
| 8 | Eight switched on, earlier choices kept, all-off stays off | PASS | The before/after probe ran around the migrations: "probe: 1 checks passed" (some on, all on, all off, no device). s82 M73–M74 passed |
| 9 | Earlier notifications and Send Me a Test unchanged | PASS | The full SQL suite above includes s58–s60, s80 and s81. CI on ab27704: `push-tests` 17 pass, 0 fail; `e2e` 1033 + 1033 passed; `e2e-webkit` 666 + 666 + 666 passed; no flaky or retried tests in the logs. The only change to an earlier push slice adds the two new trigger names to s60's list |
| 10 | Help lists the eight, named as the switches are | PASS | `hlp-help.spec.js` "Help lists every notification with the screen's own words, EN and AR" passed. I took and looked at Help → Notifications and Help → Marketplace and Borrow in EN and AR: all eight are there under the switch names (…/scratchpad/shots/help-*.png) |
| 11 | Notifications looks like today's with two more groups | PASS | I took main and the branch side by side, EN and AR, 320 and 375 px, closed and open (…/scratchpad/shots/pair-*.png). Same cards, switches and order, plus Marketplace and Borrow; no sideways overflow. The only other difference is at 320 px: tighter heading spacing, so the Arabic Pets name now fits on one line |
| 12 | Post-merge: a borrow request arrives on Zeeshan's phone and opens the item | DEFERRED | Needs the live e2e community and his iPhone |

PASS 10 · FAIL 1 · DEFERRED 1 · HUMAN 0 · CI-LATER 0 → NOT READY

**What would have to be true for row 7 to pass:** the screen shows what the Check quotes, or the Check is re-agreed with a `Re-agreed <date>: #7` line to what today's groups show ("All on" when all are on, "1 of 2 on" when some are). This is a wording conflict in the contract, not a behaviour I found broken. The saved review says round 1 passed this row; I judged it again from the text and disagree on this point.

**Other facts checked**
- **Contract:** compared with the adding commit c14350a, all 12 Check cells and the table of eight are identical. The Proof cells only gained "Ran:" notes, and one "Decided" line was added.
- **Intent check:** PASS is on record for b09cea15, the hash as added, in zgauba/commons.
- **CI and HEAD:** CI ran on ab27704, an ancestor of HEAD. Only three files under `docs/` differ. HEAD 3374b61 was not on the PR when I read it (the PR head was ab27704), so it still needs pushing.
- **Workflows:** no `.github/` or `.claude/` changes on the branch.
- **Tests:** none weakened. The minimum check count was raised from 4289 to 4424.

Proofs run (each once): `tests/sql/rehearse.sh --before … --after …` with both migrations, on the Mac mini's throwaway Postgres copy · `node --test push.test.mjs` · `npx playwright test push.spec.js push-groups.spec.js hlp-help.spec.js sw.spec.js --project=mobile --project=webkit` · my own stubbed screenshot script, for main and for the branch · CI checks read: run 52085544861 (`e2e` 2066 passed, `e2e-webkit` 1998 passed), run 52085544892 (`push-tests` 17 passed)
Possible flakes: none
Re-agreed rows: none
Disputes: none
Verdict line: EVALUATOR NOT READY head=3374b610a79252478a52d7551eba6e2d9f91c74f contract=eda37327

**Row 7** was the contract's wording, not the app: it quoted "2 of 2 on", while today's groups (and these) say "All on". Re-agreed in the contract
(self, 2026-12-27) with all three states named; `push-groups.spec.js` already checks "All on", "1 of 2 on" and "All off". No code changed.

### Evaluator — NTF-b, round 3 (final), 2026-12-27, HEAD 54d0d6b, contract 49481753
Repo: (worktree ntfb)

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Each of the eight goes to exactly the right person | PASS | `tests/sql/rehearse.sh` with both migrations and the probe → "4424 checks passed: 82 test files", "REHEARSAL PASS". I read s82 M01–M17: every trigger, decline (M08) and lent to someone else (M06). Exclusions: kind off, section off, another community, no device, household member |
| 2 | What stopped being true is never sent | PASS | Same run. s82 M20–M23 queue a row, change the state, then claim. They cover confirmed, sold, closed, hidden, withdrawn, answered, 3 days old, returned, date moved or removed, and section off, with "still true" controls |
| 3 | Nobody flooded, nobody forgotten | PASS | Same run. s82 M40–M49 and M54–M60: job run twice, asked again on day 30 and at 12 months, once per date. M04 covers joined requests, M47–M48 the night hours |
| 4 | A queue failure never stops a save, and shows in App Health | PASS | Same run. s82 M50–M53 break the queue for all eight kinds; the saves go through and the notice names the kind |
| 5 | Phone text exact in EN and AR, nothing personal added | PASS | `node --test push.test.mjs` → pass 17, fail 0. The EN texts match the contract table. The test compares the whole payload, with a planted home, name, number and price that must not appear. s82 M60–M63 check what the sender receives |
| 6 | A tap opens that listing or item | PASS | Playwright on the four named specs, both engines → 356 passed. This covers the address test, three return-reminder cases (lender silent, paused, borrower has no home), answers for items off the board, and `sw.spec.js` (no window open, window open, page that doesn't answer). s82 M64–M69 and M90–M93 open the item as the person it was sent to |
| 7 | Marketplace and Borrow groups; count under the name; true "when" lines | **HUMAN** | `weaker re-agreement: the quoted "2 of 2 on" is no longer required; "All on" is accepted instead; new proof: PASS`. The new wording names more states, but it also replaces the exact text the agreed row asked for with what the app shows. That is neither purely tighter nor the same outcome, so rule 3 makes it Zeeshan's call. In favour of accepting: my pictures show today's groups on main also say "All on". New proof: "All on", "1 of 2 on" and "All off", closed at first, one switch each and one for all, shown only when the section is on, and the "when" lines are green in EN and AR, Chromium and WebKit. s82 M70–M72 check the times and the 3-day ending |
| 8 | The eight switched on, earlier choices kept, all-off stays off | PASS | Same rehearsal: "probe: 1 checks passed", comparing four people's exact choices around the migrations. s82 M73–M74 |
| 9 | Earlier notifications and Send Me a Test work as before | PASS | The whole SQL suite above includes s60, s80 and s81. `tests/push` 17 of 17. CI on ab27704: `e2e` 1033 + 1033 passed, `e2e-webkit` 666 + 666 + 666 passed, none failed, skipped or flaky in the logs. s60 only gains the two new trigger names |
| 10 | Help lists the eight, named as the switches are | PASS | "Help lists every notification with the screen's own words, EN and AR" passed. I took and looked at both Help pages in EN and AR; all eight are there: `(scratch)/ev3/shots/help-notifications-kinds-en.png`, `(scratch)/ev3/shots/help-notifications-kinds-ar.png`, `(scratch)/ev3/shots/help-marketplace-borrow-en.png`, `(scratch)/ev3/shots/help-marketplace-borrow-ar.png` |
| 11 | Notifications looks like today's, with two more groups | PASS | My own main-beside-branch pictures, EN and AR, 320 and 375 px: `(scratch)/ev3/shots/pair-closed-en.png`, `(scratch)/ev3/shots/pair-closed-ar.png`, `(scratch)/ev3/shots/pair-open-en.png`, `(scratch)/ev3/shots/pair-open-ar.png`. Same cards, switches and order, plus the two groups; no sideways overflow. One other difference: tighter heading spacing at 320 px, so the Arabic Pets name fits on one line |
| 12 | Post-merge: a borrow request arrives on Zeeshan's phone and opens the item | DEFERRED | Needs the live e2e community and his phone |

PASS 10 · FAIL 0 · DEFERRED 1 · HUMAN 1 · CI-LATER 0 → NOT READY

**What Zeeshan must decide (row 7):** is "All on" right when every notification in a group is on, instead of the "2 of 2 on" the contract first quoted? I found nothing broken in the app here; only the contract's wording is open.

**Other facts checked**
- **Contract:** compared with the adding commit c14350a, only row 7's Check changed, and it has a `Re-agreed` line. No row was removed. The Proof cells only gained "Ran:" notes.
- **Intent check:** PASS is on record for b09cea15, the hash as added, in zgauba/commons.
- **CI and HEAD:** CI ran on ab27704, an ancestor of HEAD. Only three files under `docs/` differ.
- **Not pushed:** the branch on GitHub was still at ab27704 when I checked, so HEAD 54d0d6b is local only.
- **Workflows:** no `.github/` changes on the branch.
- **Tests:** none weakened. The minimum SQL check count went up from 4289 to 4424.

Proofs run (each once): `tests/sql/rehearse.sh --before tests/sql/probes/ntfb_prefs_before.sql --after tests/sql/probes/ntfb_prefs_after.sql` with both NTF-b migrations (on the Mac mini's throwaway copy) · `node --test push.test.mjs` · `npx playwright test push.spec.js push-groups.spec.js hlp-help.spec.js sw.spec.js --project=mobile --project=webkit` · stubbed screenshot scripts for main and the branch (scripts already in the scratch folder; I read them, then took new pictures) · CI checks read: run 52085544861 (`e2e` 2066 passed, `e2e-webkit` 1998 passed), run 52085544892 (`push-tests` 17 passed, 0 failed)
Possible flakes: none
Re-agreed rows: #7 weaker (HUMAN), (self)
Disputes: none
Verdict line: EVALUATOR NOT READY head=54d0d6b84c2d9dadc1e6663cb623beadd480fd59 contract=49481753

Row 7 is Zeeshan's to accept: "All on" when every notification in a group is on, as today's groups say.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=54d0d6b84c2d9dadc1e6663cb623beadd480fd59 contract=49481753
CODE-REVIEW: critical=0 high=0 head=ab277048c372f3629d3cb8a8019b9e25174244ea
