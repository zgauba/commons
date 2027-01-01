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
| Organizers: run an event | `admin/events.js` | only a pick-one question sets a pin's colour or icon; no Move Pin for an event in one place |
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
| Live apply of `20270109100000`, 2027-01-01 | `compare_live.sh` PASS before and after (2578 the same, 0 unexplained); both rows read back, published 2027-01-04, one history row. No advisor run: the migration adds two rows and changes no object |

## Plan conformance
| Plan row | Plan said | Result | Evidence |
|---|---|---|---|
| Legal pages, Help pages, cards | REUSE, text only, one option added | FOLLOWED | the option: `commons/assets/blocks.js:153`, used at `commons/community/community.js:720`. Three lines of the app corrected with their Help sentence: `pin_privacy`, `adm_su_note_help`, `mk_report_who` |
| Version bump | REUSE the same steps | FOLLOWED | `supabase/commons/migrations/20270109100000_lgh_consent_1_2.sql`, `commons/assets/api.js` `JC_CNS_VERSION`, `tests/sql/s106_lgh_consent_1_2.test.sql`, the rollback file |
| Screens to match | every page → itself, only words change | FOLLOWED | no CSS in the diff; the card without homes: `tests/e2e/specs/frm-empty.spec.js` |
