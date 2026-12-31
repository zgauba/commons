# WFA — contract: My Home says you're waiting for approval
Status: agreed, 2026-12-31. **Zeeshan has accepted all nine pictures (2026-12-31); see row 5.** The database part and the app part are built, rehearsed and reviewed (0 critical, 0 high), on `feat/rmv-wfa-app`, one pull request with RMV's. **Live and merged 2026-12-31 (#284).** Both rounds of the independent check and the live numbers: `docs/qa/rmv-wfa-app-review-2026-12-31.md`. Reserved: migration `20261231140000`, SQL slice `s96`.

## Zeeshan's words
- 2026-12-31, asked "Should My Home keep showing someone that they're waiting for approval?" (a small feature of its own, picture first). **Answer: "Yes".**
- 2026-12-31, on whether the pictures are right, two homes and the long name included: "yes to 1–4".
- 2026-12-31, on the app pull request: "make sure the pull request has enough for a full suite. If the pull request has minor stuff, then wait till there's more stuff added to the pull request."

## Today, and after
Someone accepts an invite to a home that already has 4 members. They are told once that an admin has to approve them. When they open My Home later, they get the empty Your Home form, as if they had never asked: the app isn't told that they are waiting.

After this, My Home shows the home they asked for, "Waiting for approval", and one button to claim another home instead.

| Picture (made-up home) | |
|---|---|
| `docs/qa/wfa/today-en-light.jpg` | Today |
| `docs/qa/wfa/waiting-en-light.jpg`, `waiting-en-dark.jpg` | After, in English |
| `docs/qa/wfa/waiting-ar-light.jpg`, `waiting-small-ar-dark.jpg` | After, in Arabic; the second on a small phone |
| `docs/qa/wfa/two-homes-en.jpg`, `two-homes-ar.jpg` | Waiting for two homes: a card each, one button under them |
| `docs/qa/wfa/long-name-small-en.jpg`, `long-name-small-ar.jpg` | A long apartment and building name on a small phone (320 px): the label moves under the name |

The pictures sent are accepted as drawn (row 5). They were made from the real page with the new card put in by hand; no app code was changed.

| Words | English | Arabic (draft) |
|---|---|---|
| Label | Waiting for approval | بانتظار الموافقة |
| Text | This home was full when you asked, so a community admin has to approve you. You'll get in once they do. | كان هذا المنزل مكتملاً عند طلبك، لذا يلزم أن يوافق مشرف المجتمع على انضمامك. ستدخل فور موافقته. |
| Under it | If you claim another home, this request ends. | إذا سجّلت منزلاً آخر ينتهي هذا الطلب. |
| Under two or more | If you claim another home, your requests end. | إذا سجّلت منزلاً آخر تنتهي طلباتك الحالية. |
| Button | Claim Another Home | سجّل منزلاً آخر |

"Was full when you asked", not "already has 4 members": someone may have moved out since, and the request still waits.

## Done when
### Database (in one pull request with the app part, see "Re-agreed")
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | A new function, `jc_home_waiting()`, gives the signed-in person the homes they are waiting for: village, type, building and number. Nobody else's requests, no names, no link. Nothing for someone who has a home or never asked; `NOT_MEMBER` for someone who isn't a member | `s96`, through the app's role; `00_grants`: signed-in people only | Pass (rehearsal, 2026-12-31) |
| 2 | It is empty as soon as the request ends: approved, declined, another home claimed, the home emptied | `s96`: the four ways | Pass (rehearsal, 2026-12-31) |
| 3 | No existing function changes, so phones with an older page work as before. Rehearsed, undone; database and security review 0 critical, 0 high | `rehearse.sh`; reviews saved | Pass (2026-12-31): rehearsed, undone and compared; database and security review 0 critical, 0 high (`docs/qa/wfa-db-review-2026-12-31.md`) |
| 4 | Live, before the merge: compared before and after, history row there | `compare_live.sh`; in the review | Pass (2026-12-31): applied 04:39:23 UTC; compared before (2464 the same) and after (2473), 26 known, 0 unexplained; 110 migrations = 110 files |

### App (one pull request together with RMV's app part)
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 5 | Zeeshan has seen the pictures and said yes | Their answer, quoted here | Pass, 2026-12-31: "yes to 1–4". Seen before the answer, seven files: `today-en-light`, `waiting-en-light`, `waiting-small-ar-dark`, `two-homes-en`, `two-homes-ar`, `long-name-small-en`, `long-name-small-ar`. The other two, `waiting-en-dark` and `waiting-ar-light`, were sent afterwards: "Pics look good" (2026-12-31). So all nine are accepted |
| 6 | Someone who is waiting and opens My Home sees the card as in the pictures, in English and Arabic, instead of the form. Waiting for two homes: two cards, one button | `home.spec.js`, "invite outcomes: over the cap → pending" extended: open My Home again | Pass (Chromium, 2026-12-31). The built screens and the accepted pictures: no visible pixel differs |
| 7 | Claim Another Home opens today's form; Back returns to the card. After claiming, My Home is the claimed home | The same test | Pass (Chromium, 2026-12-31) |
| 8 | Once approved, My Home shows the home the next time it is opened, reloaded or brought to the front. Once declined, it shows today's form | The same test | Pass (Chromium, 2026-12-31) |
| 9 | If the new function can't be read, My Home shows today's form, not an error. Someone with a home, or who never asked, sees no change; for someone with a home nothing extra is asked of the server | `home.spec.js`: the call fails; the existing tests unchanged | Pass (Chromium, 2026-12-31) |
| 10 | Claiming a home when an admin approved the request a moment earlier opens that home, and doesn't say "Leave it first" (from SMF's code review, `ROADMAP.md`). If the account can't be read again, a plain "couldn't load" message, never that advice, and what was typed stays | `home.spec.js`, the claim test extended: both cases, English and Arabic | Pass (Chromium, 2026-12-31) |
| 11 | Post-merge: commons.ae serves the changed files | Files compared | Pass (2026-12-31, 04:40 UTC): the 6 changed app files on commons.ae equal `main` |

Locally the affected specs run once, no repeats and no extra sweeps; the full suite runs once, on GitHub, on the shared app pull request.

## Decided (Claude)
- **A new function, not a new field in `jc_me_get`:** every page calls that one, and only My Home, only without a home, needs this.
- The card reuses the look of My Home's own home card and the amber label. No shared CSS.
- No date on the card: the database keeps when the link was made, not when they asked.
- Row 10 is a small extra: same file, same moment, and it was going to need a change of its own.
- **Addition by the coordinator, 2026-12-31:** "The claim form gives the same wrong advice" in `ROADMAP.md`. It is row 10 itself, so nothing was added beyond it.

## Re-agreed
Re-agreed 2026-12-31 (coordinator's decision, not put to Zeeshan): the database part no longer has a pull request of its own. It shares one with the app part, with RMV's two parts, so that the database change and the screens that describe it go live together, with one full GitHub run. No Check or Proof cell changes.

## Premortem
| What could go wrong | Answer |
|---|---|
| It shows "waiting" to someone who has a home | SMF ends such requests; the function also answers nothing to someone with a home |
| Someone waits for ever because no admin looks | Not solved here. Admins get a notification and the list; the card at least says whom it depends on |
| Someone holding a link learns which home sent it | They were invited there, and every member sees house numbers on the map |
| Someone wants to give up but not claim another home | They can leave it: nothing else is blocked while they wait |

## Not included
- Telling someone they were declined. Opening the old link says it already.
- A "cancel my request" button; reminders to admins; the same line on other pages that ask for a home.

## Files
- Database: a migration and its undo; `s96`; `00_grants.test.sql`; `MIN_CHECKS`.
- App: `commons/home/home.js`. Protected, written up for review first: `commons/assets/strings.js`. Test: `home.spec.js`.
- `LAUNCH-legal-help.md`: one line for Help, "Joining a home".

## Answered by Zeeshan, 2026-12-31
**Are the pictures right?** Yes: seven with "yes to 1–4", the last two with "Pics look good"; see row 5. The button stays "Claim Another Home".
