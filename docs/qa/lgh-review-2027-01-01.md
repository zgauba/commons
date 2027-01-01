# LGH: review, 2027-01-01

Change: the launch texts (`docs/plans/LGH-contract.md`): Privacy Policy 1.2, Terms of Use 1.1, Help H1 to H22, the 21 card lines, the consent version 2027-01-01. Tier 3 (consent records, privacy text, a migration).

## Database review (`database-reviewer`)
| Finding | Severity | Disposition |
|---|---|---|
| The rollback parked the row at 9999-12-31, which would show everyone a "terms are changing" note for a date that never comes | High | Fixed: unreferenced rows are deleted, referenced ones dated back to 2026-12-25; `s106` LG05 checks the state a page is told |
| The forward change | none | Two inserted rows, nothing else |

## Security review (`security-reviewer`): 0 Critical, 0 High
| Finding | Severity | Disposition |
|---|---|---|
| The same rollback date | Medium | Fixed, as above |
| The policy said a removed member's name goes at once; the name on Cats entries stays until the sign-in has gone 30 days unused | Medium | Fixed in English, Arabic and the draft |
| Enforced 3 days after it is listed, while the Terms promise 14 | Medium | Accepted, in the contract: no members yet, so nobody is owed it |
| Agreeing again is asked by the page, not refused by every server function | Low | Accepted: as before this change |
| "A community admin acts on them" (place reports) covers only reports that need one | Low | Accepted: the 180-day limit covers the rest |

## Code review (`code-reviewer`), first round at `6958e86d`: 0 critical, 0 high
| Finding | Severity | Disposition |
|---|---|---|
| The Events card said an event's map shows the homes that signed up: untrue for an event in one place | Medium | Fixed, English and Arabic: "When an event is held at homes, its map shows which signed up" |
| The Arabic test skipped two facts the English one checks (P4b, P5a) | Low | Added |
| Two tests in `leg-pages.spec.js` checked the same thing | Low | One loop now, the draft included |
| "Also if you turn the digest off" could be read as "deleted then" | Low | Fixed in the page and the draft: "This applies even if…". Confirmed in `jc_digest_asks` and `jc_digest_mail_events`, whose clean-up goes by time only |

Second round at `16930778`: APPROVE, 0 critical, 0 high, 0 medium, 0 low, nothing open. Third, the one-line change at `f0fcee1f`: APPROVE, nothing open.

Fourth, the evaluator's points at `60a8868b`: APPROVE, nothing open. Deferred, older than this change: `pt_out_none` in Pets says only the household sees "out on its own" reports; the Pets admins do too, as `pt_out_privacy` and Help say. One line in each language, for the next small Pets change.

## Help, item by item
Line numbers: the English text in `commons/help/`. Arabic is in the same file, same section.

| Item | Page | Where |
|---|---|---|
| H1, H21 digest | Notifications → Email Digest; My Home → The app; Who sees what → Your choices | `content-start.js` 515, 243, 744. App Health's digest rows left out: only the person who runs Commons sees them |
| H2 Places, homes switched off | The Community → Map, Homes, Places; Organizers: Community → Places | `content-sections.js` 580, 591, 596; `content-organizers.js` 483 |
| H3 full home | Notifications; Organizers: Community → Households | `content-start.js` 450; `content-organizers.js` 424 |
| H4, H8 to H13 | the redrawn screens | No change needed: every step still names what is on screen |
| H5 Protocols | Community Cats → Protocols, For coordinators | `content-sections.js` 441, 460 |
| H6 | Events → The events list | `content-sections.js` 8 |
| H7 | Bookings → Book a time, Official bookings come first | `content-sections.js` 184, 209 |
| H14 | Organizers: Community → Modules | `content-organizers.js` 463 |
| H15 | Organizers: Community → Households; What to do when a member left | `content-organizers.js` 418, 75 |
| H16 | My Home → Leaving and deleting | `content-start.js` 278 |
| H17 | My Home → Your household and invites | `content-start.js` 227 |
| H18, H20 | none | No change needed: nothing a resident or an organizer sees |
| H19, H22 | Community Cats → For volunteers, For coordinators | `content-sections.js` 449, 460 |
| H21 flagged problem, vet visit | Notifications; Community Cats → For coordinators | `content-start.js` 444; `content-sections.js` 479, 482 |
| Not in the app stores | Getting started → Save Commons as an app | `content-start.js` 77 |

## Every Help page read against the app (row 10)
Two readers, all 15 pages in full, English and Arabic, against the client code and the newest SQL definition of each function. The main claims were checked again before the text was changed.

| Page | Checked against | Found and changed |
|---|---|---|
| Main page | `help/help.js`, `content.js` | nothing |
| Getting started | `landing.js`, `account.js`, `home.js`; `jc_home_claim`, the invite functions | nothing |
| Install | `install/page.js`, `assets/install.js` | nothing. The phone makers' own menu names can't be checked from the code |
| My Home | `home.js`, `nav.js`, `theme.js`, `feedback.js`; `jc_home_detach`, `jc_account_delete` | Claim Another Home only opens the form; the request ends when another home is claimed |
| Events | `events.js`; `jc_event_get`, `jc_event_signup`, `jc_entry_report` | the page refreshes only from 2 hours before the start until the end, never for an event in one place |
| Bookings | `bookings.js`, `admin/courts.js`; `jc_booking_book`, `jc_facility_grid` | nothing |
| Pets | `pets.js`; `jc_pet_sighting_add`, `jc_pets_alerts` | the two WhatsApp buttons' names; a sighting needs a note or a pin; the "out on its own" button is under Sightings and a Wanderer has none |
| Marketplace and Borrow | `marketplace.js`, `borrow.js`, `moderation.js`; `jc_admin_market_queue`, `jc_market_visible`, `jc_market_retention` | **admins never see who reported a listing**; a lent item hides after 14 days without an answer and closes 90 days later; the return date is optional and the lender's |
| Who sees what | `jc_directory_list`, `jc_admin_entries_list` | neighbours see village, type, building, number and pin; the organizers see their own note on a sign-up |
| Notifications | `push.js`, `nav.js`, `home/digest.js`; `jc_push_kinds`, `push_role_covers`, the digest functions | flagged problems: coordinators and community admins only; community admins get every Cats kind; the card looks at notifications on another device, not the Home Screen; the bell is on the main screens |
| Community Cats | `cats/*.js`; `jc_module_admin_link_create`, `cat_vet_dates`, the protocol functions | a community admin adds a volunteer; hidden pages are seen by community admins too; Vet Due leaves out cats that are gone; coordinators also see their own access |
| The Community | `community.js`, `report.js`; the place, parcel and info functions | "Not confirmed" also after two homes say it isn't open yet |
| Organizer levels | `admin/core.js`, `admins.js`; `jc_assert_event_admin` | after the event closes a per-event admin can only read and download, for 5 days |
| Organizers: run an event | `admin/events.js` | only a pick-one question sets a pin's colour or icon; no Move Pin for an event in one place; the organizers see their own note on a sign-up too (missed by the reader, found by the evaluator) |
| Organizers: Community | `admin/places.js`, `place-form.js`, `households.js`; the place functions | status and removal are under Edit, Set Status is for courts; Help keeps a section's usual name; a developer's place can't start as Open; the buttons for a place with no pin |

The same wrong claim stood in the Privacy Policy (section 5) and the app's report form (`mk_report_who`): both corrected. Two more lines of the app corrected with their Help sentence: `pin_privacy`, `adm_su_note_help`.
Proof of these: `leg-pages.spec.js` (`MK`, both languages) for the policy; the three app lines were read in both languages against the functions named in the table, and hold no other claim.

Left as they are: a household's own limit on digest codes (5 a day) on top of the 3 a person; walk-on courts have no Times button (the screen says so).

## The Terms, read against the app (row 3)
| Sections | Compared with | Result |
|---|---|---|
| 1, 14 to 20 | no claim about how the app works, or a promise about the future | nothing untrue |
| 2, 3 | the join code, one account per email and community, the address and pin neighbours see | T2 changed |
| 4, 9 | official bookings first, a home's booking limits, an organizer's cancellation with a reason | nothing untrue |
| 5, 6 | what a report, photo or listing keeps; the cat photo that stays | nothing untrue |
| 7 | who sees the WhatsApp number, the borrower's duties | nothing untrue |
| 8, 10, 11 | the Cats programme's private stations and names; what organizers see | nothing untrue |
| 12, 13 | Remove takes a person out of Commons; Delete My Account under My Home → Account | section 12 changed: "remove a member from Commons" |

## Pictures looked at (row 6)
17 pages (15 Help, 2 legal), English and Arabic, light and dark, 390 px: 68 pictures. Nothing cut off, no raw key, the right look and language. The main Help page was empty in three: taken before it had drawn (it waits up to 3 seconds for the community's settings, as today). Loaded 20 times after that, drawn 20 times. Sentences corrected after the pictures use the same lists and boxes.

## Tests
| Run | Result |
|---|---|
| `tests/sql/rehearse.sh`, the copy | REHEARSAL PASS, 10,331 checks, 106 files |
| `compare_live.sh --without` the migration | PASS: 2578 the same, 0 unexplained |
| 12 related spec files, Chromium, after the corrections | 538 passed, 1 failed: `hlp-help` NTF-a still held the old wording of who gets Cats notifications. Corrected |
| `leg-pages`, `hlp-help` after that | 116 passed |
| `.claude/verify.sh` | green |
| `leg-pages`, `frm-empty`, `hlp-help` after the code review | all passed |
| GitHub at `16930778` | Chromium 4 of 4 groups, Safari 5 of 6: The Community's one-line description on the main Help page took two lines in Safari. Shortened: "Homes, places and the Info pages." |
| `hlp-help`, `hlp-links` after that, Chromium and WebKit | 189 passed |
| GitHub at `f0fcee1f` | `e2e` 4 of 4 and `e2e-webkit` 6 of 6 groups green, every other check green |
| GitHub at `60a8868b` | `e2e` 4 of 4 and `e2e-webkit` 6 of 6 groups green, every other check green |
| Live apply of `20270109100000`, 2027-01-01 | `compare_live.sh` PASS before and after (2578 the same, 0 unexplained); both rows read back, published 2027-01-04, one history row. No advisor run: the migration adds two rows and changes no object |

## Plan conformance
| Plan row | Plan said | Result | Evidence |
|---|---|---|---|
| Legal pages, Help pages, cards | REUSE, text only, one option added | FOLLOWED | the option: `commons/assets/blocks.js:153`, used at `commons/community/community.js:720`. Three lines of the app corrected with their Help sentence: `pin_privacy`, `adm_su_note_help`, `mk_report_who` |
| Version bump | REUSE the same steps | FOLLOWED | `supabase/commons/migrations/20270109100000_lgh_consent_1_2.sql`, `commons/assets/api.js` `JC_CNS_VERSION`, `tests/sql/s106_lgh_consent_1_2.test.sql`, the rollback file |
| Screens to match | every page → itself, only words change | FOLLOWED | no CSS in the diff; the card without homes: `tests/e2e/specs/frm-empty.spec.js` |

## Evaluator
### Round 1 — LGH, round 1 (final), 2027-01-01, HEAD 4b406ebe, contract 4b3a8d7c

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Versions 1.2 and 1.1, dated 1 January 2027, EN and AR, no placeholders, headings in order | PASS | `leg-pages.spec.js`: 17 tests passed in each browser project. A grep of `commons/legal` for placeholder markers found only a code comment about table syntax |
| 2 | Policy holds every P1–P8 and H22 fact, EN and AR | PASS | `leg-pages` passes. I read both languages and found every fact. Retention periods match the SQL: 7, 8, 90 and 180 days, 12 and 24 months. The P and H lists have not changed since the contract was added |
| 3 | Terms: the two phrases, and nothing untrue | PASS | `leg-pages` passes. The review has the section-by-section reading. I read the English in full and the Arabic up to section 18, and found nothing untrue |
| 4 | Seven first-visit cards show the three agreed lines | FAIL | **An agreed line was changed with no re-agreement.** Agreed when the contract was added (`8df7c021`, `LAUNCH-legal-help.md`, Events 2): "An event's map shows the homes that signed up. Some events also show which are done for the night." Shown now: "When an event is held at homes, its map shows which signed up. Some also show which are done for the night." The Arabic changed too. Commit `16930778` changed the card and the agreed table together, and the contract has no `Re-agreed … #4` line. `frm-empty.spec.js` is green, but it can't show that the line is the agreed one. The other 20 lines match, button and tab names come from the app, and the homes-off card is correct |
| 5 | H1–H22 done, or "no change needed" with a reason; names and links exist | PASS | The review lists every item with page and line. I found the named items in EN and AR Help. `hlp-help`, `hlp-links` and `hlf-help` pass in both browsers |
| 6 | All Help pages in light and dark, EN and AR, at 390 px; handover from the iPhone app | PASS | I took 60 pictures (15 pages × 4) in WebKit and looked at all 30 contact sheets in `scratch: pics/`. Nothing is cut off, there are no raw keys and the direction is right. The Install page's tab row scrolls sideways with a fade. The review has its pictures note. The `hlf-help` handover tests pass |
| 7 | Consent versions | PASS | `cns-consent` and `rcn` pass in both browsers. The rehearsal passed with `s106` (LG01–LG04) among its files. `JC_CNS_VERSION` is "2027-01-01" and the rows are published 2027-01-04 |
| 8 | Migration and rollback touch only the consent versions | PASS | I read both files: one insert of two rows, and the rollback touches only `jc_legal_versions`. LG05 is in the passing rehearsal |
| 9 | Rehearsal and full suites | PASS | Rehearsal: exit 0, "10331 checks passed: 106 test files", "REHEARSAL PASS". CI run 53179303835 is a success: `e2e` 3,151 passed and `e2e-webkit` 3,057 passed, with no failed, flaky or retried tests in the logs |
| 10 | All 15 Help pages read against the app, nothing untrue, including who sees what | FAIL | **One sentence is untrue.** `commons/help/content-organizers.js:296` (Arabic at `:374`), on "Organizers: run an event": "Add a note only that household sees". The event's organizers see it too: `jc_admin_entries_list` returns `org_note`, and `commons/admin/events.js:146` shows it and `:335` puts it in the sign-ups download. This branch corrected the same claim in two other places (`adm_su_note_help`: "Only this household and the event's organizers see it", and the "Who sees what" page), so Help now contradicts itself. The review's entry for this page doesn't mention it. I found no other false statement |
| 11 | Post-merge: live matches the repo | DEFERRED | Needs the live site and database after the merge |

PASS 8 · FAIL 2 · DEFERRED 1 · HUMAN 0 · CI-LATER 0 → NOT READY

What would have to be true to pass:
- **Row 4:** the Events card shows the line that was agreed, or the new line is re-agreed on record for #4 with its wording in the contract.
- **Row 10:** the organizer-note sentence says, in English and Arabic, who really sees the note.

Notes that did not decide a verdict:
- **Name wording:** Help says in three places that your name is required "so organizers and neighbours know who you are", while "Who sees what" says neighbours never see your name on the map or homes list. It copies the app's own `mh_name_help`, and the lines after it say exactly who sees the name, so I did not count it as false. It can mislead.
- **Not pushed:** the PR head is still `f0fcee1f`; HEAD `4b406ebe` was not on GitHub when I checked. Only the contract and the review (both in `docs/`) differ between them, so the CI evidence counts for HEAD.
- **Contract history:** no Check cell changed, no row was removed and no proof was weakened. The intent check PASS is on record for the hash as added (`5fc728cf`).
- **Tests and CI setup:** no test was weakened, and the branch changes no workflow file.

Proofs run (each once): `bash tests/sql/rehearse.sh supabase/commons/migrations/20270109100000_lgh_consent_1_2.sql`; `npx --no-install playwright test` on leg-pages, frm-empty, hlp-help, hlp-links, hlf-help, cns-consent and rcn (575 passed, both browser projects); 60 Help pictures; reading and grep checks · CI checks read: run 53179303835 on `f0fcee1f`: `e2e` success (788+788+788+787), `e2e-webkit` success (510+510+510+509+509+509); all other PR checks pass
Possible flakes: none
Re-agreed rows: none
Disputes: none

**Answered:** row 10: the sentence says who sees the note, English and Arabic. The note on name wording too: "so your household and the organizers know who you are", in three Help lines and the app's `mh_name_help`. A test holds both (`hlp-help`, "LGH: Help never says…"). Row 4: re-agreed in the contract. `hlp-help`, `home`, `admin-signups`, `hcr`, `frm-empty` after that, Chromium and WebKit: 544 passed.

### Round 2 — LGH, round 2 (final), 2027-01-01, HEAD 96c78b58, contract ac623405

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Versions 1.2 and 1.1, dated 1 January 2027, EN and AR, no placeholders, headings in order | PASS | `leg-pages.spec.js` is green: 34 tests, 17 in each browser project. I read the version and date lines in both languages. A search of `commons/legal` for placeholder markers finds only a code comment. |
| 2 | Policy holds every P1–P8 and H22 fact, EN and AR | PASS | The `LGH: privacy says what this version adds` tests pass in EN and AR, and the EN run also checks the draft. I read the English policy in full against the P and H22 lists and found each fact in the Arabic too. The P, H and T lists have not changed since the contract was added. |
| 3 | Terms: the two phrases, and nothing untrue | PASS | The `LGH: terms says…` tests pass in EN and AR. The review has the section-by-section reading. I read the Terms and found no untrue statement about the app. |
| 4 | Seven first-visit cards show the three agreed lines; homes-off card | PASS | `frm-empty.spec.js` is green (194 tests), including "homes switched off: only the row about places" in EN and AR. I compared all 21 lines with the agreed table, EN and AR: 21 match. Only Events 2 differs from the table as first agreed, and it now has a `Re-agreed … #4` line with the exact wording. Label: **equivalent**. The Check cell, the proof and the two facts are unchanged. The new wording is true: `jc_event_get` sends homes only for events held at homes. |
| 5 | H1–H22 done, or "no change needed" with a reason; names and links exist | PASS | The review lists every item with page and line. I found the named items in EN and AR Help. `hlp-help` (188), `hlp-links` (2) and `hlf-help` (84) are green. |
| 6 | All Help pages in light and dark, EN and AR, at 390 px; handover from the iPhone app | PASS | I took 68 new pictures at this HEAD in WebKit (15 Help pages and 2 legal pages, × 4) and looked at all 60 Help ones, as sheets in `scratch: sheets-r2/` (light) and `scratch: sheets-dk/` (dark, at half size). Nothing is cut off, and there are no raw keys. Measured on all 68: no sideways overflow, right direction and theme. On the English Install page the tab row scrolls sideways with a fade. The review has its pictures note. The `hlf-help` tests "Help handed to Safari by the iPhone app opens light and in en / dark and in ar" pass. |
| 7 | Consent versions | PASS | `cns-consent` (28) and `rcn` (46) are green. `s106` (LG01–LG04) is in the passing rehearsal; I read what it asserts. `JC_CNS_VERSION` is "2027-01-01", and both rows are published 2027-01-04. |
| 8 | No consent record changed; rollback puts 2026-12-23 back | PASS | The migration is one insert of two rows. The rollback touches only `jc_legal_versions`. LG05 checks that the page is told 2026-12-23 with no change to come and that all records stay; it is in the passing rehearsal. |
| 9 | Rehearsal and full suites | PASS | Rehearsal: "10331 checks passed: 106 test files", "REHEARSAL PASS", exit 0. CI run 53182466515 on `60a8868b` is a success: `e2e` 3,152 passed and `e2e-webkit` 3,057 passed. The logs show no failed, flaky or retried tests. `60a8868b` is an ancestor of HEAD, and only two `docs/` files differ. |
| 10 | All 15 Help pages read against the app, nothing untrue | PASS | Round 1's false sentence is corrected in both languages: "Only they and the event's organizers see it" / «لا يراها إلا هم ومنظّمو الفعالية». That matches `jc_admin_entries_list` and `jc_event_get`. I read every guide page in English and the changed parts in Arabic. I checked the riskiest claims against the newest SQL or client code: listing reports, place reports (2 homes, 20 in 24 hours), lending times, sightings, the 5-day window for event admins, who gets Cats notifications, the full-home limit, developer listings and the 180-day contact limit. I found nothing untrue. The review has the page-by-page note. |
| 11 | Post-merge: live matches the repo | DEFERRED | Needs the live site and database after the merge. |

PASS 10 · FAIL 0 · DEFERRED 1 · HUMAN 0 · CI-LATER 0 → READY

Notes that did not decide a verdict:
- **Not pushed:** the PR head on GitHub is still `60a8868b`. HEAD `96c78b58` was not there when I checked, so it has to be pushed for this verdict to match the PR.
- **PR body out of date:** row 9 still says "Pending: GitHub's tests" and names `f0fcee1f`. Row 10 leaves out the two later corrections.
- **Re-agreement:** the contract says the new Events line was shown to Zeeshan in chat. I can't verify that, and the label does not rely on it.
- **Arabic wording, "Organizers: Community" → Requests:** community admins see "all of the above" («وكل ما سبق»), while the Cats line stands below it. English says "all of the others". It is not false, and "Who sees what" says admins see all four, but it is less clear.
- **Outside this contract:** the app line `pt_out_none` in Pets still says only the household sees "out on its own" reports, while Help correctly adds the pets admins. The review lists it as deferred.
- **Contract history:** no Check cell changed, no row was removed and no proof was weakened. The intent check PASS is on record for the hash as added (`5fc728cf`).
- **Tests and CI setup:** no test was weakened, and the branch changes nothing under `.github/`.

Proofs run (each once): `npx --no-install playwright test leg-pages frm-empty hlp-help hlp-links hlf-help cns-consent rcn.spec` (576 passed, both browser projects); `bash tests/sql/rehearse.sh supabase/commons/migrations/20270109100000_lgh_consent_1_2.sql`; my own picture run (68 passed; an earlier start ended before any page opened because my config had the wrong server folder); reading, card-line and SQL checks · CI checks read: run 53182466515 on `60a8868b`: `e2e` success (788 × 4), `e2e-webkit` success (510 × 3, 509 × 3); all other PR checks pass
Possible flakes: none
Re-agreed rows: #4 equivalent (self)
Disputes: none

## Merge evidence
TIER: 3
EVALUATOR: READY head=96c78b58b250cc382bb9bd1a623ae4b42e821f62 contract=ac623405
CODE-REVIEW: critical=0 high=0 head=60a8868bf5afcb8ef80442ca5397707939d46d22
