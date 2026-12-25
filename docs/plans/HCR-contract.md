# HCR — contract: applying the help-copy review

Status: built 2026-12-25; intent check PASS on the first version, before any edit.
Plan: the findings, evidence and EN + AR replacements in `docs/qa/hcr-help-review-2026-12-25.md` (46 findings, HCR-01 to HCR-46)

This PR makes Help and the in-screen help say what the app does today, for Events and the shared screens. Words only, with
one exception, HCR-44: which Help section the "?" opens on five screens. No other screen, button, rule or database change.

Source:
- ROADMAP R7, "Re-review all help copy" (Zee 2026-11-16), and the build order's "help-copy review for Events + the shared
  screens (Commons home, My Home, Organizer Tools)". The coordinator set this PR's scope; no later words from Zeeshan
  about these 46 findings are on record here.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | Every finding marked "Help" or "pack" in the map below is fixed in English and in Arabic: the "gone" meaning is no longer there and the "now says" meaning is, in the section named by the finding. AR-only findings (19, 20) change only the Arabic. HCR-44 is proved by row 6 instead | New `@nobrowser` test in `hlp-help.spec.js`, "HCR row 1 …", beside the `{{key}}` sweep: one table with an entry per finding and language (page + section or string key, text that must be gone, text that must be there). It fails naming the finding ID. Its list of IDs must equal the IDs marked Help or pack in this contract | Pass |
| 2 | The table really catches each finding, in protected files too: against the text at `49455d4`, every entry fails, both the Help and pack entries of row 1 and the shared entries of row 10. A finding with two halves has an entry for each half, and each fails on its own | The whole table, shared entries included, run once against the `49455d4` files before any fix; the output, listing every ID and half as failing, saved in the PR's review note. An entry that passes there is wrong and is rewritten | Pass |
| 3 | Who sees a sign-up is stated as it is today: Help › Events and Who Sees What say everyone in the community who opens the event can see the note **and the answers**, and that a one-place event shows neighbours only how many households are coming. No text says only signed-up homes see it, and none says typed answers are hidden | Row 1's HCR-01 entries; a search for "everyone signed up" and «كل المسجّلين» in `commons/`, result in the review note | Pass |
| 4 | Steps are in the order the app has them: sign-up (home button → questions → note → Save), claim (tick box before Continue, none on the pin step), adding an admin (email → Find → roles → Give Access), joining from an invite (community code for a new member, tick box, Join) | Row 1's entries for HCR-03, 04, 06, 21 check the order of the `{{keys}}`, not only that they are present; each order compared with the screen's code (file:line) in the review note | Pass |
| 5 | Buttons, tabs and screens are quoted exactly as the app has them, EN and AR. In Help, every one that has an app string is written as its `{{key}}`, not typed by hand. In a string pack, where `{{key}}` can't be used, the quoted label equals the app's string character for character (for example «قريباً», «السابقة», «تشغيل الأقسام», «أدوات المنظمين»). "Commons" in the phone-settings step equals the installed app's name in the manifest | Existing `hlp-help.spec.js` "every {{key}} in the guide is a real app string …"; row 1's table names the string key for each label quoted in a pack or in the shared changes and compares the two; a hand check of every changed line for typed labels, in the review note | Pass |
| 6 | On every screen in the "Screen → Help section" list below, the "?" (and the footer Help link) opens the section named there, EN and AR, and that section exists. Today five are wrong and must be fixed: Create Your Account, Your Name, Already in Another Community, Household Invite, and the result after answering an invite. Every `{{key}}`, `[[page#section]]` link and `JC_HELP_PAGE` target still resolves, and no section id is added, removed or renamed | `hlf-help.spec.js`, extended: "every app screen has the ?" and "every account step has the ?" get an entry for each listed screen they don't reach yet, with its exact target. Run against the `49455d4` app files, the extended tests fail on exactly these five screens, each named in the output, and pass on every other: Create Your Account, Your Name, Already in Another Community, Household Invite, the invite result (both waiting for approval and an error). Each screen is checked even when an earlier one fails, so one failure can't hide another (output in the review note). Kept: "every map entry reaches a real page and section (EN + AR)" with the two new keys in its list; `hlp-help.spec.js` "every {{key}} …" and "every link on every Help page resolves …" | Pass |
| 7 | EN and AR keep the same shape: same sections, same number of bullets and sub-bullets, same `{{keys}}` in each section; string packs keep the same keys and placeholders in both languages | Existing `hlp-help.spec.js` "`<page>`: EN has its topics …" and `strings-parity.spec.js`; the same-`{{keys}}` comparison is added to the existing "every {{key}} …" test | Pass |
| 8 | House style holds: new instructions are bullets with sub-bullets, no long paragraph with bold names, no privacy promise ("no third parties", "no ads") | Existing `hlp-help.spec.js` "HLB: instructions are bullets …", "HLB: no Help page has a long paragraph …", "HLB review 10 …"; a search for the promises in the changed lines, in the review note | Pass |
| 9 | `docs/plans/HCR-shared-changes.md` has the exact before and after, EN and AR, the reason and the test for all 13 findings marked "shared" below, the ROADMAP text of row 14, and each existing test that asserts the old words. Each "before" matches the file on the branch character for character | Every "before" found exactly once by a plain search; finding IDs in the file equal the "shared" IDs below, plus HCR-08 and HCR-42 in the ROADMAP entry | Pass |
| 10 | Help and the app never contradict each other on `main`: the shared changes Zeeshan approves are applied in this PR before it merges, and the 13 shared findings then pass (12 in the same table as row 1, HCR-44 in row 6). If he turns one down, its finding is re-agreed here by ID, and its unprotected half (if any) is checked against the wording he kept | The table's shared entries, already shown failing in row 2, pass once applied; his answer recorded below | Pass |
| 11 | Nothing outside the scope changes: the PR's app files are only `commons/help/content-*.js`, the string packs `hv2`, `frm`, `fbr`, `ntb`, `r6` and `evl`, `account/account.js` and `home/home.js` (HCR-44 only) and, once approved, `strings.js`, `strings/events.js`, `strings/admin.js` and `api.js` (HCR-44 only). The code edit is exactly: in `account.js`, the `account`, `name` and `elsewhere` entries of the `HELP` map and the comment above it; in `home.js`, one key in `helpKey()` for the invite screen and its result screen, and the one call that sets it when the invite opens; in `api.js`, two new entries in `JC_HELP_PAGE` (`account`, `invite`). No migration. HCR-08 and HCR-42, and the files only they need (`landing.js`), change only if row 14 applies them | The PR's file list; the diff of the three code files read line by line in the review note; `git diff` on the lines named by HCR-08 and HCR-42 is empty unless row 14 records Zeeshan's answer | Pass |
| 12 | The changed Help pages read well on a phone, EN and AR: Events, Home, Getting Started, Notifications, Who Sees What, Organizers and its two sub-pages | Existing `hlp-help.spec.js` "no page scrolls sideways at phone width …" and axe tests in CI; screenshots looked at once the browser is free, listed in the review note | Pass |
| 13 | The full browser suite is green | GitHub's `e2e` and `e2e-webkit` on the PR. No local Playwright run until the coordinator frees the browser | Pass |
| 14 | HCR-08 and HCR-42 are closed before merge, each one of two ways: applied in this PR exactly as Zeeshan answered D1, D2 and D3 (his words quoted below, the finding moved to "yes" in the map with its own table entry), or listed by ID as open pre-launch work in `docs/plans/ROADMAP.md`, R7, with the decision it waits for. HCR-08 waits for two answers: if only one comes, that part is applied and the rest is listed | For each ID, one of: its table entry passes and his answer is quoted here; or `grep -n "HCR-08" docs/plans/ROADMAP.md` (and `HCR-42`) finds an open, unticked entry naming its decision. Neither, or both for the same part = Fail. The exact ROADMAP text is in `HCR-shared-changes.md` | Pass |

## Every finding, in or out

"Help" = `commons/help/*`. "Pack" = an unprotected string pack. "Shared" = a protected file, through
`HCR-shared-changes.md`. Exact replacements are in the review; the last section lists the corrections to them.

| Finding | In this PR | Where | Gone | Now says |
|---|---|---|---|---|
| HCR-01 | yes | Help + shared (`ev_note_help`) | only signed-up homes see the note | everyone in the community who opens the event sees the answers and the note; one-place events show a household count |
| HCR-02 | yes | Help + shared (`adm_close_help`) | nothing is deleted at close | answers and notes are cleared after 30 days |
| HCR-03 | yes | Help | the map tick box on the pin step | the tick box on the claim step |
| HCR-04 | yes | Help | the home button as the last step | home button first, Save last |
| HCR-05 | yes | Help | every event needs a pin and has a List | one-place events: no pin needed, place and count only, no List |
| HCR-06 | yes | Help | tap "Add an Admin" | email, Find, roles, Give Access |
| HCR-07 | yes | Help | Fix House Details for anyone | only while you are the home's one member |
| HCR-08 | yes (D1, D2 answered) | Help (`home` › Commons home) + code: `landing.js`, `blocks.js`, `home.css` | "What You Can Do Here" lists off sections with nothing saying they are off | every row stays; a row whose section is off has the tiles' Coming Soon badge. Front page: no change (D2) |
| HCR-09 | yes | Help + pack (`hv2_fy_empty_m`) | bookings and missing pets promised in an empty For You | news from the sections that are on |
| HCR-10 | yes | Help + shared (`adm_md_sub`, `adm_md_off_q`) | off sections are not seen | some off sections show as Coming Soon |
| HCR-11 | yes | shared (`acct_no_home`) | the claim screen comes with the next update | claim your home |
| HCR-12 | yes | Help | community admins read the Feedback Inbox | only the person who runs Commons sees it |
| HCR-13 | yes | Help | "Settings" | My Home → App → its section name |
| HCR-14 | yes | Help | "Hidden" as the button | Hide, and Show to bring it back |
| HCR-15 | yes | Help | the card stays until Seen | or until it no longer applies |
| HCR-16 | yes | Help | sign up again until the event ends | while sign-ups are open |
| HCR-17 | yes | Help + shared (`adm_h_n_departure`) | a household left | someone left a home |
| HCR-18 | yes | pack (`frm_adm_ev_ro`) + shared (`adm_publish_note`) | only a community admin | an event organizer or a community admin |
| HCR-19 | yes (AR) | Help + pack (`fbr_ca_requests`, `frm_log`) + shared (`adm_h_n_autoclose_failed`) | «أدوات المنظّم» | «أدوات المنظمين» |
| HCR-20 | yes (AR) | Help + pack (`ntb_denied_1_ios`, `adm_ci_off`) | four labels the app doesn't use | the app's own labels |
| HCR-21 | yes | Help | invite steps without the code and the tick box | both steps |
| HCR-22 | yes | Help + shared (`adm_csv_help`) | the file has only units, answers, notes | also map locations, sign-up times, withdrawn homes |
| HCR-23 | yes | Help | Move Pin is always for one event | the two choices, and Set Pin for a home with none |
| HCR-24 | yes | Help | They're Done with no conditions | only if turned on, 2 hours before until the end |
| HCR-25 | yes | Help | open / done with no conditions | the switch, the times, the treats labels |
| HCR-26 | yes | Help | nothing on the event's options | On the Day, Safety, limit and spots |
| HCR-27 | yes | Help | any organizer can add a helper | only a community admin |
| HCR-28 | yes | Help | choices without turning notifications on | turn on first |
| HCR-29 | yes | Help | no limit on buttons | up to 4 |
| HCR-30 | yes | Help | requests for every section | only for sections that are on |
| HCR-31 | yes | Help | nothing on what a new admin sees | the note, OK and Leave |
| HCR-32 | yes | Help | only 90 days after handling | or 180 days after sending |
| HCR-33 | yes (AR) | shared (`invite_pending`) | the missing last sentence | "You'll get in once they do" in Arabic |
| HCR-34 | yes | Help | closes by itself after it ends | a day after; never without a start date |
| HCR-35 | yes | Help | the pin at your door | on your roof, as the pin screen says |
| HCR-36 | yes | Help + shared (`mh_leave_confirm`) | an invite is always needed to come back | only if someone still lives there; the button is on the Account tab |
| HCR-37 | yes | Help | 60 days flat; "enter it under Unlock" | 60 days without use, or a changed code; the real field and button |
| HCR-38 | yes | Help | take it down yourself when the event closes | tie it to an event; it has its own tab |
| HCR-39 | yes | Help | always your village first | only when sorted by Nearest Home |
| HCR-40 | yes | pack (`evl_kind_halloween`) | "the giant switch" | a switch for when you run out |
| HCR-41 | yes | shared (`adm_ad_warn_two`, `adm_rotate_confirm`) | admins "added by invite" only | by email too |
| HCR-42 | yes (D3 answered) | Help (`privacy` › What neighbours see; `organizers/community` › Related) | nothing says some of it is about sections that may be off; a related link to The Community's page | the text stays, with a first bullet that says so; the link is gone |
| HCR-43 | yes | Help (`organizers/community` › Admins) + shared (`adm_ad_sub`) | remove anyone "with one tap" / «بلمسة» | removing someone asks you to confirm first |
| HCR-44 | yes | code: `account.js`, `home.js` + shared (`api.js`) | the "?" on Create Your Account and Your Name opens `#code`, on Already in Another Community `#sign-in`, on Household Invite and its result `home/#my-home` | the first three open `getting-started/#account`, the last two `home/#household` |
| HCR-45 | yes | Help (`home` › My Home) | nothing on "Our Year" | what `{{mh_history}}` lists, that a tap opens the event, and that it shows only while Events is on |
| HCR-46 | yes | pack (`fbr_ca_requests`, the same edit as HCR-19) | Organizer Tools → Requests | Organizer Tools → Community → Requests, EN and AR |

Count: 46 findings, all in: 44 from the start, and HCR-08 and HCR-42 since Zeeshan's answers (row 14). Of the first 44: 31 need no protected file; 13 need one (01, 02, 10, 11,
17, 18, 19, 22, 33, 36, 41, 43, 44). Of those 13, ten have a half in each kind of file and three are only in a protected
file (11, 33, 41).

## Screen → Help section (row 6)

"Fix" = wrong today, fixed by HCR-44. "Same" = today's target, kept. Where one
target covers a whole page with tabs or sub-screens, that is the HLF contract's own map (2026-12-20).

| Screen | Opens | |
|---|---|---|
| Commons, signed out | `getting-started/` (top) | Same |
| Commons home, signed in | `home/#commons-home` | Same |
| Sign In; already signed in | `getting-started/#sign-in` | Same |
| Forgot password; new password | `getting-started/#forgot-password` | Same |
| Join: community code | `getting-started/#code` | Same |
| **Join: Create Your Account** | **`getting-started/#account`** (today `#code`) | **Fix** |
| **Your Name** (a member asked for a missing name) | **`getting-started/#account`** (today `#code`) | **Fix** |
| **Already in Another Community** | **`getting-started/#account`** (today `#sign-in`) | **Fix** |
| Terms changed: agree again | `getting-started/#terms-change` | Same |
| Claim Your Home; Fix House Details | `getting-started/#claim-home` | Same |
| Pin Your Home | `getting-started/#pin-home` | Same |
| Stay in the Loop | `notifications/#turn-on` | Same |
| **Household Invite** (the link's Join question) | **`home/#household`** (today `#my-home`) | **Fix** |
| **The result after answering an invite** (waiting for approval, or an error) | **`home/#household`** (today `#my-home`) | **Fix** |
| My Home: Household and Account tabs | `home/#my-home` (describes the three tabs) | Same |
| My Home: App tab | `home/#app` | Same |
| Events list | `events/` (top; its first section is the list) | Same |
| An event: Map, List and Sign Up tabs | `events/#map` | Same |
| Organizer Tools: locked | `organizers/#get-access` | Same |
| Organizer Tools: every other screen | `organizers/` (top) | Same |

Household Invite: `home/#household` ("Your household and invites") exists and already has the invited person's steps, which
HCR-21 completes, so no closest match was needed.

## Zeeshan's answers, 2026-12-25 (rows 10 and 14)

- **The 15 shared text fixes (row 10):** "Agree with all". All applied, none turned down.

- **D1, answered:** whether "What You Can Do Here" lists only the sections that are on. His words: "The coming soon on the boxes is fine. I like that there's explanation in the what you can do section because it tells the user what eventually will be available. Maybe have a coming soon badge next to those?" So every
  row stays, and a row whose section is off gets the badge (HCR-08).
- **D2, answered:** how the signed-out front page shows sections that are off. His words: "No because that page exists for other communities in the future too. So list all without coming soon."
  So no change there; this part of HCR-08 closes as decided.
- **D3, answered:** whether shared Help pages keep describing sections that are off. The question recommended keeping the
  text, adding one line that says so, and dropping the related link to The Community's page. His word: "Agree" (HCR-42).

## Not in this PR

- **D4, answered "Agree":** typed answers are no longer sent to neighbours' phones. A separate database change (TAP), live
  since 2026-12-25. Its Help lines, which say which answers neighbours see, land in TAP's PR right after this one.
- **The Arabic Organizer Tools label on module pages** (`content-sections.js:257, 478, 479, 543`: Bookings, Cats, The
  Community): goes with each page's own review.
- **The same Requests path on the Cats Help page** (`content-sections.js:478`): goes with the Cats page's review.

## Existing tests that assert the old words

They change with the shared changes, not before: `modules.spec.js:66` (HCR-10), `admin-health.spec.js:38` (HCR-17),
`admin.spec.js:524` (HCR-18), `admin-admins.spec.js:88` and `:272` (HCR-41). Each is updated to the new words, never
loosened or removed. With HCR-44: `hlf-help.spec.js:174`, `:244` and `:246` (Create Your Account at `#code`) and the key
list at `:52`. No existing test asserts the target of the other four screens; row 6 adds them. `hlp-help.spec.js` "household invite section …" must stay green as it is ("works once", "expires",
"4 members", "60 days").

## Corrections to the review's replacements

Both are also made in the review file.

- HCR-10, Arabic: the review quotes «قريبًا»; the app's label is «قريباً» (`coming_soon`). Use the app's.
- HCR-37, Arabic: "Organizer Tools" is written as `{{adm_title}}`, not typed.

Decided (Claude): the approved shared changes are applied in this PR rather than later, because ten findings have one
half in an unprotected file and one in a protected file, and shipping one half would leave the two disagreeing.
Decided (Claude): one table test beside the existing `{{key}}` sweep, not a test per finding (CLAUDE.md, TRIM rule).
Decided (coordinator, 2026-12-25): HCR-44 covers five screens, not two, because row 6 asks for the section that describes
each screen. Three of the five replace a choice the HLF contract made on purpose (`docs/plans/HLF-contract.md`, "The map"):
- Line 70, "Join (code, account, name steps) | `join` | `help/getting-started/#code`", for Create Your Account and Your
  Name. Better for the resident: they are past the code by then, and `#account` says what to enter and why a name is
  required.
- Line 81, "Account: other steps (already a member, signed in elsewhere) (new ?) | `signin` |
  `help/getting-started/#sign-in`", for Already in Another Community. Better for the resident: they are signed in already,
  and `#account` has the note that one email belongs to one community and names the way out. "Already a member" stays at
  `#sign-in`.
The two invite screens were not in HLF's map; they fell back to My Home. `#household` has the invite steps and says that a
full home needs an admin's approval.
Re-agreed 2026-12-25: #11: the allowed files also include `assets/landing.js`, `assets/blocks.js` and `assets/home.css`, for
HCR-08 only. Zeeshan: "Maybe have a coming soon badge next to those?" The rows are drawn by `jcExplainHtml` in `blocks.js`,
which gets one optional label; `landing.js` passes it for a section that is off; `home.css` dims those rows with the tiles'
own rule. So the opening line's "Words only, with one exception, HCR-44" has a second exception, HCR-08.
Re-agreed 2026-12-25 by Zeeshan: #11. Asked whether they accept that the badge also changed the shared file that draws the box and the one that styles it, they answered: "Yes on the badge but it needs to be in line with the latest branding". So both Coming Soon badges on the signed-in home, tiles and rows, take the rebrand's label style (12 px, bold, roomier), in the same three files.
