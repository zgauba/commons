# NTAP2 review, 2026-12-27
Change: every notification to an iPhone carries its own link in Apple's Declarative Web Push format (`docs/plans/NTAP2-contract.md`, zgauba/commons#228).

## Code review, round 1 (code-reviewer, at 8a9f049): 0 critical, 0 high, 1 medium, 1 low
| Severity | Finding | Done |
|---|---|---|
| Medium | The tests stayed green with the sender put back to the old format | Fixed: a test decrypts what is really sent to an iPhone and to Android. It fails when the change is removed |
| Low | `sw.spec.js` was named as proof but never saw the new format | Fixed: a case with the new message, shown the same as the plain one |

The reviewer also noted that Safari on Mac and iPad use the same Apple push service, so they get the new format too. Harmless.

## Code review, round 2 (code-reviewer, at 45ebe19): 0 critical, 0 high, 0 medium, 0 low
Both fixed, nothing new.

## Live
Sender version 4, 2026-12-27, together with the parcel text (PN): read back, the same as the tested files; 403 without the key.

## Tests on this Mac
`tests/push` 15 of 15. Chromium: `sw` 34 passed; at 8a9f049 `sw` and the three help specs, 168 passed. Full suite in both browsers: GitHub, on the PR.

## iPhone checks (Zeeshan)
Send Me a Test, Commons open in the background: sent 22:34:03 on 2026-12-26, My Home loaded 22:34:13. Second test, sent 04:05:05 on 2026-12-27, My Home loaded 04:05:12; feedback typed before it was lost, which he accepted. Third, fully closed: sent 04:17:03, My Home loaded 04:17:08, "Test successful".
Missing-pet notification (sample cat Mishmish in e2e), Commons open in the background: sent 11:52:04 on 2026-12-27, "it opened Mishmish's page".

## Code review, round 3 (code-reviewer, at 49147ca, `main` merged in): 0 critical, 0 high, 0 medium, 0 low
The parcel text and the iPhone format are both kept. `tests/push` 16 of 16.

## Plan conformance
| Plan row | Plan said | FOLLOWED / NOT FOLLOWED | Evidence |
|---|---|---|---|
| 1 | Test notification first, on his iPhone | FOLLOWED | 71105fe; times in the contract |
| 2 | Every kind carries its own link to iPhones, EN and AR | FOLLOWED | `wirePayload` in `push.ts`; all-kinds test |
| 3 | Others get what they got | FOLLOWED | Plain fields unchanged; host check; `sw.spec.js` |
| 4 | Nothing new about residents | FOLLOWED | `declarative()` copies existing fields only |
| 5 | A missing-pet notification opens that pet | FOLLOWED | His check, above |
| 6 | Lost text only with his yes, Help changed | FOLLOWED | "accepting the catch"; Help EN and AR |
| 7 | A tap loads the page again | FOLLOWED | Times in the contract |
| Decided lines | Replaces NTAP's fallback; step 1 from the branch; Apple only | FOLLOWED | The diff |

## Evaluator — NTAP2, round 1 (final), 2026-12-27, HEAD 6aa310f, contract 34f35274

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Test notification opens My Home on Zeeshan's iPhone, with Commons in the background and fully closed | HUMAN | The proof is Zeeshan's own iPhone check plus live logs, which I must not reach. Zeeshan must confirm: tapped within 2 minutes, My Home opened, both with Commons left open on the homepage and with it fully closed. The times in the contract are the builder's words. |
| 2 | Every kind carries its own link to iPhones, EN and AR, same words and link | PASS | `node --test push.test.mjs` → "tests 16, pass 16, fail 0, skipped 0". The new test "every kind to an iPhone carries its own link…" does an exact deepEqual over 14 cases in EN and AR. They cover all 8 kinds in `EVENT_KINDS`, `BOOKING_KINDS` and `PET_KINDS`, plus event_todo, parcel, test, two bundles and an unknown kind. The diff leaves `buildPayload` untouched, so words and links are as before. "handler: what is really sent to an iPhone has the link…" decrypts the bytes sent and finds `navigate` = `https://commons.ae/pets/?pet=…`. |
| 3 | Older iPhone, Android and computers get what they get today; only Apple's service gets the new part | PASS | Same push run: for FCM and Mozilla endpoints `wirePayload` equals the plain payload, and the decrypted FCM body has only the four fields. The Apple body minus the new part equals the plain four fields. `npx playwright test specs/sw.spec.js` → "34 passed", exit 0. The new test "a push in Apple's format shows the same on a device that leaves it to the worker" asserts an identical shown notification and the same URL. All 34 ran in Chromium; the spec is excluded from WebKit by its `@nobrowser` tag. `commons/sw.js` is not in the diff. |
| 4 | Nothing new about residents: same title, text and link | PASS | Same push run: the exact deepEqual allows only title, body, link and tag copied from the plain payload, plus a fixed icon, `lang` and `dir`. `declarative()` takes only the built payload and the language, so no other resident data reaches it. |
| 5 | Missing-pet notification opens that pet's page on Zeeshan's iPhone | HUMAN | The proof is Zeeshan's check with the live sender. He must confirm it was a **missing**-pet notification, tapped within 2 minutes, with Commons left open in the background on the homepage. The background text passed to me quotes a "mishmish **found**" notification opening her page and doesn't say what state Commons was in. That does not prove this row. |
| 6 | Half-typed text kept, or Zeeshan's informed yes and Help changed | HUMAN | The proof is Zeeshan's check and his yes. He must confirm he was told that tapping a notification on his iPhone can lose half-typed text without asking, and said yes before step 2. The part I can check holds: `commons/help/content-start.js` now says to save or send before tapping, in EN and AR. A grep of `commons/help` finds no remaining "asks first" promise. |
| 7 | Already on My Home: tapping loads it again | HUMAN | The proof is Zeeshan's check plus live logs. He must confirm that, with My Home left open in the background, tapping the test notification loaded My Home again. |

PASS 3 · FAIL 0 · DEFERRED 0 · HUMAN 4 · CI-LATER 0 → NOT READY
Proofs run (each once): `node --test push.test.mjs` (in `tests/push`); `npx playwright test specs/sw.spec.js` (in `tests/e2e`) · CI checks read: no row needs a CI proof. For information, every check on zgauba/commons#228 is `success` at 49147ca, including push-tests, e2e and e2e-webkit; I did not read their logs or counts. HEAD differs from 49147ca only in two files under `docs/`.
Possible flakes: none
Re-agreed rows: none. Against the agreed version (b942918, hash 76625f38), every Check cell is unchanged, no row was removed and no proof was weakened. Only "ran" notes and Pass marks were added.
Disputes: none

Other checks:
- **Intent check:** PASS on record for contract 76625f38, repo zgauba/commons.
- **Tests:** both test files only gained lines. No assertion was loosened, skipped or removed. `.github/` is unchanged.
- **Repo state:** the working tree is still clean after my runs.

Before the merge:
- **Unpushed commit:** GitHub's PR head is 49147ca, but the HEAD I judged is 6aa310f.
- **Stale PR body:** its "Done when" table has empty Pass/Fail cells for rows 1, 3, 5 and 7, and says "14 of 14" where the run is now 16 of 16.

What clears the four HUMAN rows: Zeeshan's own confirmation of rows 1, 5, 6 and 7 as worded above. No row failed.

## Merge evidence
TIER: 2
EVALUATOR: NOT READY head=6aa310faf775997885b0ad5b5fca58775ff8e9d7 contract=34f35274
CODE-REVIEW: critical=0 high=0 head=49147ca97663d03ec336a499c9dc415dee828889
