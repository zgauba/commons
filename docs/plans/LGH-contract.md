# LGH: contract: the launch texts (Privacy Policy 1.2, Terms 1.1, Help, the "New to …?" cards)
Status: agreed 2027-01-01 (Claude; intent check)
Plan: `docs/plans/LAUNCH-legal-help.md`. Zeeshan: "Yes these are the right three for each module"; "agree on terms of use"; on "remove a member from Commons": "Yes"; on agreeing again: "There are no existing members anymore... but yes, that is how I would expect us to do it in the future..."; on the Help copy, read on a preview: "merge ... yes help copy is good!"

## Done when
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | The Privacy Policy says version 1.2 and the Terms 1.1, both "Last updated: 1 January 2027", in English and Arabic; neither page has a placeholder left. Every section heading of the drafts is there, in order | `leg-pages.spec.js`, which fails on any other date, in both languages. **Ran:** 17 of 17 tests in `leg-pages.spec.js` | Pass |
| 2 | The policy holds every fact listed under P1 to P8 and H22 of `LAUNCH-legal-help.md`, in English and Arabic: (P1) Mailtrap, US, sends account emails; (P2, P3) Resend sends the optional digest, its codes and alerts to the person who runs Commons, what the digest uses and how long that is kept; (P4) what a place report holds (home, choice, date, note, suggested pin), that neighbours and admins never see the home, and that it goes when an organizer acts on it, after 180 days at the latest; (P5) a notification tap adds to a daily total kept 90 days, without who, its random code is kept 8 days and the queued list 7 days, and how long the hosting and email companies keep logs; (P6) a Protocols page can show a contact's number, only with that person's agreement, and it stays until a coordinator changes or removes it; (P7) what goes when an admin removes someone, and what stays and for how long, the name on Cats entries included; (P8) the microchip number is seen only by coordinators and community admins, a chip can be registered to an owner elsewhere, and Commons keeps no owner; (H22) who marked a problem as solved, and the team's note | `leg-pages.spec.js` names a phrase for each of these, in both languages; the two pages read. **Ran:** `leg-pages.spec.js`, the `LGH:` tests (`NEW_IN`), both languages and the draft | Pass |
| 3 | The Terms say "One account per person in each community" and "remove a member from Commons", English and Arabic. The whole Terms are read once against the finished app (T1) and nothing in them is untrue | `leg-pages.spec.js`; the reading, section by section, in the review. **Ran:** same tests (T1, T2); the review, "The Terms, read against the app" | Pass |
| 4 | Each of the seven modules' first-visit card shows the three agreed lines, with the real names of its buttons and tabs, English and Arabic. Where a community doesn't show homes, The Community's card leaves out the two lines about homes | `frm-empty.spec.js`. **Ran:** `frm-empty.spec.js` passed locally; Events line 2 reworded in code review so it is true of an event in one place too, the feature it names unchanged | Pass |
| 5 | Every Help item H1 to H22 of `LAUNCH-legal-help.md` is done or marked "no change needed" with its reason. Done and present in English and Arabic: the digest (H1, H21), Places and homes switched off (H2), the full-home notification (H3), Bookings' buttons (H7), Open Modules on a section that is off (H14), removing a member (H15), deleting the account from the join screen (H16), "Waiting for approval" and Claim Another Home (H17), the microchip number and Security's reference (H19), a vet visit updating the record and the new problem notification (H21), solved problems, team note and TNVR history (H22), and that Commons isn't in the App Store or Google Play. Every button Help names exists and every link opens a section that exists | A list in the review: item, page, line; `hlp-help.spec.js`, `hlp-links.spec.js`, `hlf-help.spec.js`. **Ran:** the review, "Help, item by item"; the three spec files passed locally | Pass |
| 6 | Every Help page looked at in light and dark, English and Arabic, 390 px: nothing cut off, no raw key. Opened from the iPhone app, Help arrives in the app's look and language | Pictures of all pages, looked at, noted in the review; `hlf-help.spec.js`, the tests of Help handed to Safari by the iPhone app. **Ran:** 68 pictures, the review, "Pictures looked at"; `hlf-help.spec.js` | Pass |
| 7 | Someone who joins or claims a home from now on has their agreement recorded at version 2027-01-01. An account holding only 2026-12-23 still gets through until 4 January 2027, and is asked again from then | New SQL slice `s106`; `cns-consent.spec.js`, `rcn.spec.js`. **Ran:** `s106` LG01 to LG04 in the rehearsal; both spec files passed locally | Pass |
| 8 | No consent record is changed or deleted, and a rollback puts 2026-12-23 back in force: the page is told that version and no change to come | `s106` LG05; the migration only inserts two rows. **Ran:** `s106` LG05; the migration file | Pass |
| 9 | Everything else works as it did | `tests/sql/rehearse.sh` PASS with at least 10,331 checks; `e2e` and `e2e-webkit` green on the PR. **Ran:** REHEARSAL PASS, 10,331 checks; GitHub's `e2e` (4 groups) and `e2e-webkit` (6 groups) green on PR 311 at `f0fcee1f` | Pass |
| 10 | All 15 Help pages (the main page and the 14 under it), not only those with an H item, are read once in full against the finished app, and nothing in them is untrue: what each step does, who sees what, every number, time limit and name. A sentence found untrue is corrected in English and Arabic before the merge | A page-by-page note in the review: page, what it was checked against (file or function), what was found, what was changed. **Ran:** the review, "Every Help page read against the app": 15 pages, 24 corrections | Pass |
| 11 | Post-merge: live matches the repo, commons.ae serves the new texts | `compare_live.sh` PASS, the files fetched | |

Re-agreed 2027-01-01 (self): #4: the Events card's second line, agreed as "An event's map shows the homes that signed up. Some events also show which are done for the night.", now reads "When an event is held at homes, its map shows which signed up. Some also show which are done for the night." (AR: «عندما تُقام الفعالية في المنازل، تعرض خريطتها المنازل المسجلة. وتعرض بعض الفعاليات أيضاً المنازل التي انتهت تلك الليلة.»). The code review found the old one untrue for an event in one place, whose map shows only the place. Same feature, same place on the card; the other 20 lines as agreed. Shown to Zeeshan, before and after, in chat the same day.

Decided (Claude): the new version is enforced from 4 January 2027, three days after it is listed, as last time: no open page is refused before the new one is live. The Terms (section 17) promise members 14 days' notice; Zeeshan: "There are no existing members anymore", so nobody is owed it. The next change that matters, once residents are in, gets the 14 days.
Decided (Claude): one pull request: the cards, Help and the two pages describe the same features, and the version number must go with the pages.
Decided (Claude): no screen of its own for agreeing again: the one built for the last version does it.
Left for later: the mail app's own Unsubscribe in Help, once the digest trial has proved it; the programme's injured-cat page in Jubail (launch list).

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Legal pages, Help pages, cards | `legal/legal.js`, `help/help.js`, `jcIntroHtml` | REUSE, text only; one option added for communities without homes |
| Version bump | `20261223100000_b5_consent_1_1.sql`, `s72` | REUSE the same steps |

## Screens to match
Every page → itself today; only words change. The Community's card without homes → the same card with one line.

## Risks
| Risk | Answer |
|---|---|
| The app goes live before the version is listed, so joining fails | The database first, checked, then the app (row 7) |
| Help names a button that doesn't exist | The Help tests check every name and link (row 5) |
| The policy says something the app doesn't do | Each line was written from the code or the provider's own terms; listed with its source in `LAUNCH-legal-help.md` |
