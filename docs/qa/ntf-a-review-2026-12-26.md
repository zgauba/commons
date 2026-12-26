# NTF-a review, 2026-12-26

Bookings and Pets notifications, with sections that open and close. Contract: `docs/plans/NTF-a-contract.md`. Database and security: `docs/qa/ntf-a-db-security-review-2026-12-26.md`.

## Code review (code-reviewer, at 5b37ac5)
0 critical, 0 high, 1 medium, 3 low. All fixed in 3a88ea2.

| Severity | Finding | Done |
|---|---|---|
| Medium | The last sign-up step only named events, but Turn On there also covers bookings and pets | It lists the sections that are on, by their own names (`ahs-signup.spec.js`, EN with three on, AR with Events only) |
| Low | A sender running late could still send after 22:00 | The night rule also holds when sending (s80 N78a, N78b) |
| Low | The reminder line didn't cover a booking at exactly 07:00 | "from 23:00 up to and including 07:00", screen and Help |
| Low | A booking cancelled minutes before its start was never announced | Cancellations are queued at once (s80 N02, N07, N07b) |

## Second code review (code-reviewer, at 3a88ea2)
All four resolved, nothing new. A booking already under way still gets no cancellation notice, on purpose.

## Pictures looked at
`docs/qa/ntf-a/`: Notifications before and after, closed and open, EN and AR, 320 and 375 px; Help; the last sign-up step. The Notifications and Help pictures were taken before the reminder line gained "up to and including 07:00"; only those words differ.

## A landing test that failed once on GitHub
"RBR row 5" measured Jubail's card before its section was shown (height 0). The app is unchanged and correct; the test now waits for the card to show.

## Third code review (code-reviewer, at 824c2a7)
0 critical, 0 high, 0 medium, 1 low: row 12 said all nine kinds were tested at night, but `event_starting` wasn't. Fixed: s80 N79.

## Evaluator — NTF-a, round 1 (interim), 2026-12-26, HEAD 824c2a7, contract c10aeaf3
Repo: (local path)

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Each of the five goes to exactly the right people | HUMAN | `weaker re-agreement: a third missing pet in a day from one home or one person now reaches nobody (agreed table: "Everyone with it on, except the pet's own home")`. It is tighter on flooding and on the added organizer-cancels-one-booking case, but looser on delivery. New proof: not run, because the SQL slice needs the live database (`supabase db query --linked`). I read `s80` N01–N19: it has a case per kind and the named exclusions |
| 2 | What stopped being true is never sent | HUMAN | Proof needs the live database. I read `s80` N20–N29 and N39b/f: they cover a found pet, a cancelled booking, a hidden sighting and a section switched off. Not run |
| 3 | Nobody is flooded | HUMAN | Proof needs the live database. I read `s80` N30–N39i and N70–N78. Not run |
| 4 | A queue failure never stops a save, and shows in App Health | HUMAN | Proof needs the live database. I read `s80` N40–N42: it forces `push_enqueue` to fail for all five kinds. Not run |
| 5 | Phone text matches the table, nothing private | PASS | `node --test` in `tests/push` (one test file) → "pass 13, fail 0". "payload: the five Courts and Pets kinds, exact text, address and tag, EN and AR" checks exact text and that planted home number, name, reason, notes and coordinates never appear in the output. That file feeds in the private fields itself, so it does not show what the claim sends. For that I read `jc_push_claim` in the migration: it returns only id, kind, ref, n, titles, species, local start |
| 6 | Tapping opens the right screen | PASS | Same Node run checks `/bookings/?tab=mine` and `/pets/?pet=<id>`. `push.spec.js` "the addresses a booking or pet notification opens…" passed in Chromium and WebKit: My Bookings shows the cancelled one, and Luna's page opens, not the list |
| 7 | Courts and Pets groups, switches, survives reload | PASS | `push-groups.spec.js` passed in Chromium and WebKit, including "a group shows only when its section is on" and "Bookings and Pets: all on, all off and one kind… survives a reload" (en, ar). The replaced "second module" test is now a stronger one on the real groups |
| 8 | Existing users gain the five, keep choices | HUMAN | Proof needs the live database (`ntfa_prefs_before/after.sql` around the migration). Not run |
| 9 | Events notifications and Send Me a Test as before | HUMAN | Local parts pass: `tests/push` 13/13, and the push specs in both browsers. s58, s59 and s60 need the live database. Their diffs weaken no assertion: s58 and s60 list the new function and triggers, s59 moves its communities to local noon because claims now hold at night |
| 10 | Help lists the five, same names as the switches | PASS | `hlp-help.spec.js` passed in both projects, including "NTF-a: Help lists every notification with the screen's own words, EN and AR" (Chromium only, tagged @nobrowser). I took and looked at Help pictures in EN and AR: all five are there under Bookings and Pets, named as the switches are |
| 11 | Notifications looks like today's, with more groups | PASS | I took my own pictures of origin/main and the branch, EN and AR, 320 and 375 px. Same panel, outlined heading rows, indented kind rows, switches and bottom buttons. Differences: the night sentence, a count instead of "Some on", chevrons, small "when" lines, two more groups. No sideways overflow in any |
| 12 | Screen says what is sent and when, and it is true | FAIL | `no evidence` for one contracted case. The Proof requires "for each of the nine kinds, one queued at night waits until 07:00". No SQL case does that for `event_starting`: `s80` N73 lists six kinds, N76 adds pet_found, N71 covers booking_soon, and N78a tests event_todo. `s60` E58 only shows a starting push that is out of date is not queued. This is a gap in the proof; I found no wrong behaviour. The screen half passes: `push.spec.js` "every kind says when it is sent…" (en, ar) and `ahs-signup.spec.js`, both browsers. The rest of the SQL half needs the live database. Also a weaker re-agreement, see below |
| 13 | Digest rule written in the roadmap | PASS | `docs/plans/ROADMAP.md` lines 831–833: settings list what is in the email, which day and about what time, and that no email is sent when there is nothing to say |
| 14 | Post-merge: arrives on Zeeshan's phone in e2e | DEFERRED | Zeeshan's check on a real phone after merge |
| 15 | Section headings open and close | PASS | `push-groups.spec.js` "groups start closed; a tap or a key opens and closes one…" and "an open group and the focus survive a save, a test, a language switch…" passed in both browsers; the Arabic row-line test opens the groups in Arabic. My closed and open pictures at 320 and 375 px, EN and AR, show "2 of 3 on" on closed headings |

PASS 7 · FAIL 1 · DEFERRED 1 · HUMAN 6 · CI-LATER 0 → NOT READY

**For row 12 to pass:** an SQL case must exist in which an `event_starting` notification queued at night, for an event starting after 07:00, is held until 07:00. The SQL half then still needs a database result.

**What Zeeshan must check**
- **Rows 1, 2, 3, 4, 8, 9 (and the SQL half of 12):** the SQL runs. My rules bar the live database, even in a transaction that rolls back, so I did not use the `supabase db query --linked` route in the brief. The builder's "4,192 checks" is not evidence I can use. He needs to see the actual output ending in `ALL_TESTS_PASSED` for the slices and for the before/after probe.
- **Row 1:** whether he accepts that a third missing pet in 24 hours from one home or one person alerts nobody.
- **Row 12:** whether he accepts the lines being hidden until a section is opened.

**Checks on the contract**
- **Intent check:** on record. PASS for hash 46687408, the contract as added in 82109a0, repo zgauba/commons.
- **Agreed rows:** Check cells 1–14 are word for word as agreed; no row was removed and no Proof kind was weakened. The changes are in the two tables those rows point to, plus the new row 15.
- **Workflows:** `.github/` is unchanged on the branch.

**Pictures:** (local path) (`base-closed-*`, `branch-closed-*`, `branch-open-*`, `branch-help-*`). app-check on main has no Notifications flow, so I took these with my own script against the repo's stubs, with origin/main exported outside the repo. The repo is unchanged and the Playwright lock is released.

Proofs run (each once): `node --test` in tests/push · `npx playwright test push-groups.spec.js push.spec.js ahs-signup.spec.js hlp-help.spec.js --project=mobile --project=webkit --workers=2` → 332 passed, 0 failed · own before/after picture script · `bash .claude/verify.sh` (rule checks only, green) · git comparisons · CI checks read: none
Possible flakes: none
Re-agreed rows: #1 weaker (HUMAN; self) · #3 tighter (self) · #8 equivalent (self; Check cell unchanged, "everything off" kept off) · #12 weaker (the self lines are tighter; the line naming Zeeshan puts the text behind a tap) · #15 tighter (new row; line names Zeeshan) · #7, #11 equivalent (named in the #15 line, bars unchanged)
Disputes: none
Evaluator line: NOT READY head=824c2a74462ce00e31e8c0a6ffc0f92c5c2229b1 contract=c10aeaf3

Row 12: N79 added. Rows 1, 2, 3, 4, 8, 9: the raw database output is saved in `docs/qa/ntf-a/sql-live-output.txt` for Zeeshan.

## Fourth code review (code-reviewer, at 1a6cb32, then 77d2533)
0 findings.

## Evaluator — NTF-a, round 2 (final), 2026-12-26, HEAD 77d2533, contract d9ceda40
Repo: (local path)

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Each of the five goes to exactly the right people | HUMAN | `weaker re-agreement: a third missing pet in a day from one home or one person reaches nobody (agreed table: "Everyone with it on, except the pet's own home")`; new proof: not run, it needs the live database. The migration's missing-pet trigger does stop at two other pets in 24 h |
| 2 | What stopped being true is never sent | HUMAN | Proof needs the live database; not run. Read only: `jc_push_claim` re-checks booking, pet, sighting and section before sending |
| 3 | Nobody is flooded | HUMAN | Proof needs the live database; not run |
| 4 | A queue failure never stops a save, and shows in App Health | HUMAN | Proof needs the live database; not run. Read only: each trigger has its own exception block that calls `push_fail` |
| 5 | Phone text matches the table, nothing private | PASS | `node --test` in `tests/push` → "pass 13, fail 0", including "the five Courts and Pets kinds, exact text, address and tag, EN and AR". I read `jc_push_claim`: per item it returns only id, kind, ref, n, titles, species and local start, plus the person's device records |
| 6 | Tapping opens the right screen | PASS | Same Node run for the addresses. `push.spec.js:529` "the addresses a booking or pet notification opens…" passed in Chromium and WebKit: My Bookings shows the cancelled booking, and Luna's page opens rather than the list |
| 7 | Bookings and Pets groups, switches, survives reload | PASS | `push-groups.spec.js` passed in both browsers, including "a group shows only when its section is on" and "…the choice survives a reload" (en, ar) |
| 8 | Existing users gain the five, keep choices | HUMAN | Proof needs the live database (before/after probe around the migration); not run |
| 9 | Events notifications and Send Me a Test as before | HUMAN | Local parts pass: `tests/push` 13/13 and `push.spec.js` in both browsers. s58, s59 and s60 need the live database; not run. Their diffs weaken no assertion |
| 10 | Help lists the five, same names as the switches | PASS | `hlp-help.spec.js` passed, including "NTF-a: Help lists every notification with the screen's own words, EN and AR" (Chromium only, tagged @nobrowser). My own Help pictures, EN and AR, show all five under Bookings and Pets |
| 11 | Notifications looks like today's, with more groups | PASS | I took new pictures of origin/main and this HEAD, EN and AR, at 320 and 375 px. Panel, outlined headings, indented rows, switches and bottom buttons are the same. New: the night sentence, a count instead of "Some on", chevrons, "when" lines and two groups. Sideways overflow is 0 in all |
| 12 | Screen says what is sent and when, and it is true | HUMAN | `weaker re-agreement: the "when" lines are hidden until a section is opened`; new proof: the screen half passes, the SQL half was not run (live database). `push.spec.js:483` (en, ar) checks all nine lines and the night sentence before and after Turn On, in both browsers; `ahs-signup.spec.js` passed. Round 1's FAIL is closed on paper: s80 N79 now asserts that `event_starting` queued before 07:00 waits until 07:00 |
| 13 | Digest rule written in the roadmap | PASS | The digest entry in `docs/plans/ROADMAP.md` says the settings list what is in the email, which day and about what time it comes, and that no email is sent when there is nothing to say |
| 14 | Post-merge: arrives on Zeeshan's phone in e2e | DEFERRED | Needs a real phone after merge |
| 15 | Section headings open and close | PASS | `push-groups.spec.js:163` (closed at start, two open at once, tap, Enter, Space, switch works while closed) and `:201` (open group survives a save) passed in both browsers. Arabic is covered by `:124` and `:233`. My closed and open pictures at 320 and 375 px, EN and AR, show "2 of 3 on" |

PASS 7 · FAIL 0 · DEFERRED 1 · HUMAN 7 · CI-LATER 0 → NOT READY

**Why it is not READY:** nothing failed. Seven rows are HUMAN, and HUMAN blocks READY whatever the contract's `Re-agreed` line says. My rules bar the live database, and only Zeeshan can accept a weaker contract.

**What Zeeshan must accept**
- **Rows 1, 2, 3, 4, 8, 9 and the SQL half of 12:** the live database results. The saved output shows two parts ending in `ALL_TESTS_PASSED` (2035 and 2158 checks). It was saved by the builder and I did not reproduce it. It covers the test slices only. The before/after probe for row 8 has no raw output there, only the builder's written result.
- **Row 1:** the limit of two missing pets a day.
- **Row 12:** the "when" lines sitting behind a tap.

**His answer in the session record (context for the merge decision, not evidence for a verdict)**
- At 06:49:48Z he was asked to accept the two-pet limit and the database results, and to merge once the remaining checks were clean. His "yes" is recorded at 06:59:21Z.
- **Small inaccuracy in the contract:** it says he was told about the hidden "when" lines "in the same question". That was in the earlier 06:46:24Z message, not in the 06:49 question it quotes.

**Contract checks**
- **Intent check:** PASS on record for hash 46687408, the contract as added in 82109a0, repo zgauba/commons.
- **Agreed rows:** Check cells 1–14 are unchanged, no row was removed and no kind of proof was weakened. The bar changes are in the tables those rows point to.
- **Since round 1:** only docs and `tests/sql/s80_ntfa_courts_pets_push.test.sql` changed. `.github/` is unchanged on the branch.
- **Test diffs:** I found no weakened assertion in the changed tests. The landing test now waits for the card to be visible, with its size checks kept.

**Pictures:** `(local path)` (`base-closed-*`, `branch-closed-*`, `branch-open-*`, `helpn-*`). app-check on main has no Notifications flow, so I used my own script with the repo's stubs. In the two Arabic open pictures the fixed bottom bar covers part of the last Pets row, an effect of capturing a tall element. The repo is unchanged and the Playwright lock is released.

Proofs run (each once): `node --test` in tests/push · `npx playwright test push-groups.spec.js push.spec.js ahs-signup.spec.js hlp-help.spec.js --project=mobile --project=webkit --workers=2` → 332 passed, exit 0 · own picture scripts (Notifications before/after, Help) · git comparisons · CI checks read: all 15 checks on PR 225 pass; run 51912505595 was built from 77d2533: e2e shards 971 + 970 passed, e2e-webkit shards 632 + 632 + 631 passed, no failed or flaky lines in the logs; push-tests 13 passed, 0 failed
Possible flakes: none
Re-agreed rows: #1 weaker (HUMAN; self, then Zeeshan named) · #2, #4, #9 equivalent (Zeeshan named; Check and proof unchanged) · #3 tighter (self, then Zeeshan named) · #8 equivalent (self, then Zeeshan named) · #12 weaker (HUMAN; self and Zeeshan named) · #7, #11 equivalent (named in the #15 line) · #15 tighter (new row, Zeeshan named)
Disputes: none

## What Zeeshan accepted
Nothing failed in round 2. Its seven HUMAN rows are the live database results, the two-pets-a-day limit and the "when" lines behind a tap. He answered "yes" to accepting the limit and the database results and merging once the remaining checks were clean, then typed "merge zgauba/commons#225".

Correction to the contract's last Re-agreed line: he was told about the "when" lines in the message just before the quoted question, not in the question itself. The contract is left as the evaluator judged it. Row 8's before/after probe has no raw output saved, only its written result; on live, the one account with notifications kept its four choices and gained the five.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=77d2533870a094cacac730a3c94182aadb07f247 contract=d9ceda40
CODE-REVIEW: critical=0 high=0 head=77d2533870a094cacac730a3c94182aadb07f247
