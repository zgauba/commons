# CC-8 — plan: the Protocols tab in Community Cats
Status: part a (the database) is live since 2026-12-30; part b is built (#274); part c, the tab, is not started. Zeeshan said yes to building it on 2026-12-30, once Community Cats (zgauba/commons#270) is merged and the check against his words passes.
Each pull request has its own contract, holding only its rows, with the row numbers used here: `CC-8a-contract.md` now; b and c on their own branches later. Once a contract exists, it is the one that counts.
Three pull requests, in this order: **CC-8a** database · **CC-8b** the Info page's reader and editor become shared, nothing visible changes · **CC-8c** the tab.

## What was asked, as recorded
Only the words in quotation marks in the source are quotes. The rest is the roadmap's summary.

| Source | Text |
|---|---|
| `docs/plans/ROADMAP.md:463` | "**Shape approved (Zeeshan 2026-12-19: "yes i like that solution for protocols"):** a Protocols tab in Cats on the Info-page model, pages written by Cats coordinators (Claude can help draft), each page shown to everyone or programme only." |
| `ROADMAP.md:464-465` (programme coordinator, via Zeeshan) | "a section for some sort of protocols like 'what to do when an injured cat is spotted', 'what to do when a cat dies'" |
| `ROADMAP.md:466-468` | "Recommended: reuse that page model inside Cats as a **Protocols** tab, written by Cats coordinators, not a new editor." |
| `ROADMAP.md:469-471` | "a page-level "everyone / programme only" choice; who can edit (Cats coordinators); a link from the incident and sighting screens." |
| `ROADMAP.md:472` | "Content is the programme's to write; Claude can draft from their existing guidance for review." |
| `ROADMAP.md:499-501`, decision Q2, 2026-11-30 | "**Urgent cases go by WhatsApp:** residents with an injured cat WhatsApp the coordinator […] no resident "report an injured cat" form for now." |

It is due before Cats is switched on (`ROADMAP.md:462`).

Zeeshan, question box, 2026-12-30:
- May a page show a coordinator's own phone number to every neighbour? **"Yes, if that person agreed (Recommended)"**. The option added: better still, a number that belongs to the programme; the editor reminds coordinators to ask first.
- Building round 2, with the Protocols tab beside My Home and sign-up: **"Yes, both (Recommended)"**.

## In plain words
- Community Cats gets a **Protocols** tab: a list of short pages, each saying what to do in one situation. It looks and works like The Community → Info.
- **Residents** read the pages for everyone. **Volunteers** also read the programme's own. **Coordinators and community admins** also write them, on the Cats page.
- Each page can have steps, contacts and buttons (Call, Email, Directions, Link, WhatsApp), in English and Arabic.
- **A database change is needed.** Without one, the pages would be part of the app's files. Then coordinators couldn't write them, every change would be a release, and programme-only pages could be read by anyone, because this repository is public. That fails what was approved. Today's Info pages can't hold them either: only community admins can write those, they have no "programme only", and they switch off with The Community.
- Cost: none. No paid service is touched.

## Done when, all three parts

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **(a) Who reads what.** With Cats on, a resident gets only the pages for everyone that aren't hidden, and nothing shows that others exist. A volunteer also gets programme-only pages, but no hidden ones. A coordinator and a community admin get all of them. A Pets, Events, Bookings or Marketplace admin counts as a resident. Nobody gets another community's pages. Signed out: refused. A page a coordinator saves comes back complete and unchanged to everyone allowed to read it: name, line and text in English and in Arabic, its rows in order, and their buttons, among them a Call number, a `wa.me` link, an email address and a Directions spot | New SQL slice `tests/sql/s91_cat_protocols.test.sql`, built like `s52_community`: one check per role, one per kind of page, a second community; and one full page for everyone and one for the programme, saved through `jc_cat_protocol_save` as a coordinator, then read back through both read functions as a resident, a volunteer and a coordinator, every field compared with what was saved. `00_grants` extended with the five functions | |
| 2 | **(a) Who writes, and what is refused.** Only coordinators and community admins can add, change, hide, show or move a page; a volunteer and a resident get `NOT_ADMIN`. A page without the choice "everyone" or "programme" is refused. So are a missing English name, text over 4,000 characters, a 31st page, a 41st row, a third button in a row and a link that isn't `https`. Saving over someone else's newer version is refused (`STALE`). With Cats off, the functions answer `MODULE_OFF` to anyone who may call them; someone who isn't a coordinator or community admin still gets `NOT_ADMIN` from save, hide and move | Same slice | |
| 3 | **(a) Safe to apply and to undo.** The migration only adds: one table, five functions callable by signed-in people, and at most internal helpers. It replaces no existing function and touches no existing row. No signed-in or signed-out role can read the table directly. The whole SQL suite passes on the copy with more checks than `MIN_CHECKS` on `main` at that moment (8371 today, higher once the digest's stopping lane is in), and `MIN_CHECKS` is raised to the new count. The rollback file removes everything it added | `tests/sql/rehearse.sh` with `20261230160000_cc8a_cat_protocols.sql` ends in `REHEARSAL PASS`; the rollback run on the copy, then compared with the schema before; database and security reviews saved in `docs/qa/` | |
| 4 | **(a) The live apply, from the branch, before the merge.** Just before it: live is exactly the repo without this migration. Straight after it: live is exactly the repo with it, the history row for `20261230160000` is there, and no protocol page exists in any community | Before: `tests/sql/compare_live.sh --without <migration>` ends in `COMPARISON PASS`. After: `tests/sql/compare_live.sh` ends in `COMPARISON PASS`; read-only queries for the history row and for the page count (0). All saved in the review, with times | |
| 5 | **(b) Nothing changes for The Community → Info or its editor.** The list, a page, its buttons, the "Updated" label, Arabic with English where Arabic is missing, hostile text shown as plain text; and in Organizer Tools every step of adding, changing, hiding and moving a page | `community.spec.js` and `admin-info.spec.js` pass with no expectation changed; before and after pictures of Info, an Info page and the Info editor are identical (English and Arabic, dark and light, 390 px) | |
| 6 | **(c) Residents read.** The tabs read Cats · Map · Protocols. The tab lists the pages by name and line, in the coordinators' order. A tap opens the page: its text with real bullets or numbers, then its rows with their buttons and the date it was last changed; Back returns to the list. A resident never sees a "Programme Only" label or an Edit button, and the app never asks the server for the programme's pages | `cats.spec.js`: "Cats on, a resident: the page…" extended (tabs, and which functions are called); one new test, "Protocols: a resident reads a page", because no Cats test opens a list of pages | |
| 7 | **(c) The programme reads.** Volunteers: Cats · Activity · Reports · Map · Protocols. Coordinators and community admins: the same, then Areas. Programme-only pages carry the label "Programme Only", hidden ones "Hidden" (coordinators only). A volunteer has no Edit button. At 320 px the chosen tab is in view and the page never scrolls sideways | `cats.spec.js`: "a Cats coordinator / volunteer sees their role and never Organizer Tools" extended (tabs, labels, buttons per role) | |
| 8 | **(c) Coordinators write, on the Cats page.** Edit Pages → Add a Page: "Who can read this page?" has two choices, Everyone and Programme Only, with neither chosen; saving without one says so and sends nothing. The saved page is in the list at once. Changing a programme-only page to Everyone asks first, naming the page. Hide, Show, Move Up and Move Down work as in Info Pages. If saving fails or someone else saved first, all typed text stays. After an add that failed because no answer came, the editor reloads the list before another try, so a page that did get saved is seen and not added twice. Above the fields, on a new page and on every later edit, stands this reminder: "No gate codes, home numbers or residents' names. Before you add someone's phone number, ask them first: on a page for everyone, every neighbour sees it. A number that belongs to the programme is better." In Arabic: «لا تكتب رموز البوابات أو أرقام المنازل أو أسماء السكان. قبل إضافة رقم هاتف أي شخص، استأذنه أولاً: ففي الصفحة المتاحة للجميع يراه كل الجيران. والأفضل رقم خاص بالبرنامج.» The Info editor keeps its own line, "Organisations only." | One new test in `cats.spec.js`, "Protocols: a coordinator writes a page" (exact call sent, no choice, programme → everyone, `STALE`, lost connection, an add whose answer is lost and the list asked for again before the next save, the reminder's exact words in both languages on a new page and on an edit). The rest of the editor is covered by row 5 | |
| 9 | **(c) From the forms.** Report a Stray Cat, the sighting form and the road-incident form carry one line, "Not sure what to do? Open Protocols", only when there is a page this person can read: the form asks for the pages when it opens, and shows the line once they arrive with at least one. While they load, or if they can't be loaded, there is no line and the form works as before. After reading, Back returns to the form with everything typed, the pin and the photo still there; nothing is sent | `cats-reports.spec.js` "a resident reports a stray cat…" and `cats.spec.js` "IM-4 incident form: the Road Incident pill per role…" and "a sighting from the cat's page…", each extended with the trip there and back; one line each for "no page, no link" and "pages can't be loaded, no link" | |
| 10 | **(c) Empty, failed, offline, off.** No pages: one plain line; a coordinator's names the Edit Pages button. The pages can't be loaded: the tab says so with Try Again, and every other Cats tab still works. Opening Cats doesn't ask for the pages; the tab or a form does, once. Connection lost after that: the pages can still be read until the app is closed or reloaded. Cats off: the page says so and asks for no pages | `frm-empty.spec.js`: two entries in its list (resident, coordinator); the row 6 test, extended (no request before the tab is opened, failed load and retry, then offline); `cats.spec.js` "Cats off…" (already refuses any call) | |
| 11 | **(c) Buttons on a page.** A `wa.me` link shows as "WhatsApp", any other link as "Open Link", in Protocols and in Info alike. The screen checks a link's scheme itself: one the server's rule would refuse is never made a link. All page text (names, lines, text, rows) is escaped, so hostile text shows as plain text | `community.spec.js` "info list, recent, page, buttons, escaping…", one line; the row 6 test | |
| 12 | **(c) Arabic, sizes, light and dark.** The tab, a page and the editor work in Arabic, right to left; a page without Arabic shows its English. At 320, 360 and 390 px no button breaks or is cut off. Both languages have every word | Three rows added to `theme-screens.js` (`cats-protocols`, `cats-protocol`, `cats-protocols-edit`), opened by `button-case` and `a11y` in both languages and looks; `strings-parity.spec.js` | |
| 13 | **(c) The rest of Cats is as RB3-g left it**: Missing Now, Vet Due, the cat's head where a photo is missing, the wide Report a Stray Cat button, Activity, Reports, Map, Areas, private stations never shown to residents. The `?` opens a Help section that exists on every new screen | `cats`, `cats-reports` and `home` specs, no check weakened (only the lists of tabs change); "HLF: every app screen has the ? (EN + AR): Cats" extended; GitHub's `e2e` and `e2e-webkit` green | |
| 14 | **(c) No real programme text in this repository**: test pages are made up and marked "(sample)", with no real phone number, clinic, person or place | Read through the diff, recorded in the review; `secret-scan` green | |
| 15 | **(c) Zeeshan has seen the pictures and accepted them before it goes live**: beside The Community → Info, 390 and 320 px, English and Arabic, dark and light: the tab as a resident and as a coordinator, a page, the editor, the empty tab | Sheets in `docs/qa/cc-8/`; his typed word or pick, quoted in the review (HUMAN) | |
| 16 | Post-merge: **(c)** commons.ae shows the new screens | The changed files on commons.ae match the merge | |

## Decisions
Decided (Claude): **a table of its own, `jc_cat_protocols`, not two more columns on `jc_info_pages`.** It has the same fields plus `audience` (`everyone` / `programme`, required, no default). Sharing the table would mean replacing the five live Info functions, and one missed filter would show programme pages on The Community. The checks that already exist (`jc_info_text`, `jc_info_rows_check`) are reused, not copied. Cost: five more functions.
Decided (Claude): **five functions**: `jc_cat_protocols_public()` for members; `jc_cat_protocols_programme()` for the programme; `jc_cat_protocol_save(p_id, p_page, p_seen, p_mark)`, `_hide(p_id, p_hidden)` and `_move(p_id, p_up)` for coordinators. Residents and the programme have separate read functions, as everywhere in Cats (`CC-community-cats.md`, premortem 6). Signatures are fixed once live.
Decided (Claude): **community admins can also write**, because they can do everything a coordinator can in Cats. Volunteers read only.
Decided (Claude): **writing happens on the Cats page, not in Organizer Tools.** That is the standing rule for Cats roles (`commons/assets/nav.js:42-43`). The editor is the Info editor, made shared.
Decided (Claude): **no saved copy for offline.** Commons keeps none by rule (`commons/sw.js`), and a copy on the phone would leave programme-only pages with someone who is no longer in the programme. What that costs: opening Cats with no connection at all shows the usual message, not the pages.
Decided (Claude, changed 2026-12-30 after CC-8a's database review): the pages are loaded **when they are first needed**: on opening the Protocols tab, or one of the three forms that link to it. Then they are kept until the app is closed or reloaded; a save returns the changed page. Before, they were to load with Cats itself. A page may be 60,000 bytes and a community may have 30, so the worst case is about 1.8 MB, which most visits to Cats would load for nothing. What that costs: if the signal drops before the tab or a form was opened, the pages aren't there. The forms' line must not move a field someone is typing in when it appears.
Decided (Claude): the tab is always there, also when empty, as Info is. A tab that appears later would move the others.
Decided (Claude): the tab is named **Protocols**, the word that was approved; in Arabic «الإرشادات» ("guidelines").
Decided (Claude): the forms link to the list, not to one page. The pages are the programme's to name, so the app can't know which one fits.
Decided (Claude): steps are bullets or a numbered list. The editor's list buttons exist; its help line asks for one step per line. The text tool has one level of bullets; sub-bullets are not added.
Decided (Claude): no "delete a page", as in Info: hide it, or replace its text. Saving overwrites; no old version is kept in the app, so a phone number removed from a page is gone from it. Backups keep it until they expire.
Decided (Claude): the table doesn't store who wrote a page. The organizer log records each save, with who the page is for, and each hide; never the text.
Decided (Claude): no notification, digest line or counter for new or changed pages. Not asked for.
Decided (Claude): split into three because the change crosses database, shared code and screen, and the Info editor has two users once shared.
Decided (Claude, 2026-12-30): the shared styles (three `.setrow b …` rules and `.ci-pages`, to `app.css`) move with c, not b: nothing needs them before Cats draws the list. So b changes no stylesheet and stays clear of My Home (RB3-h1), and c checks that Info still looks the same after the move.
Decided (Claude): full rigor for a (rehearsal, database and security review). b and c are screen logic: affected tests once on the Mac, the full suite on GitHub, code review; c also gets a security review of who sees what, because it shows programme-only text.

## Staying clear of the cat import (CC-6)
- No shared table and no link between them: the import fills areas, stations, cats, volunteers' roles and vet visits (`CC-6-import-format.md`). A protocol page points to none of these. Either can go first.
- The one connection is roles: the import gives volunteers and coordinators theirs, and the role decides who reads programme-only pages.
- **When the real pages get written:** Cats is off for Jubail until R8, and while it is off nobody can open the tab there. So the pages are drafted outside the app now, and entered in Jubail **after Cats is switched on and before residents are invited**. The test community gets "(sample)" pages only.

## Needed from the programme, through Zeeshan
The build doesn't wait for these; switching on Cats does. Private text comes to him outside this repository.
1. The list of situations. Two are known: an injured cat is spotted; a cat dies.
2. For each one: the steps, in order, and whether it is for everyone or the programme only.
3. For an injured cat: which number to WhatsApp or call (a person's own only with their agreement), at what hours, and what to do when nobody answers.
4. Which clinic or clinics to name: phone, address, opening hours, and whether a resident may take a cat there without asking first.
5. For a cat that died: who is told, who collects it, and what the volunteer records in Commons.
6. The Arabic text, or a yes to Claude drafting it for the programme to check.
7. Who checks the pages, and how often. An old number on an "injured cat" page does harm.

No programme guidance text was found in this repository.

## Answered: phone numbers on a page
A coordinator's own number may be shown to every neighbour if that person agreed (Zeeshan, 2026-12-30, quoted above). A number that belongs to the programme is better.
- In the app: the editor's reminder, row 8. The app can't check that someone agreed; the coordinator who writes the page asks.
- CC-8a is the same either way: a page's buttons already hold a phone number or a `wa.me` link.
- It departs from the line in Info Pages ("Organisations only.") and in the cat editor ("No residents' names, phone numbers or villa numbers here."). Those two stay as they are.

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Page list and page | `infoHtml`, `pageHtml`, `rowButton`, `fillRows` in `commons/community/community.js` | EXTRACT to `commons/assets/info-pages.js` (CC-8b) |
| Editor (list, form, rows, pin) | `commons/admin/info.js` | EXTRACT to `commons/assets/info-editor.js` (CC-8b). It is given its functions, its privacy line and the optional "Who can read" choice. Its `ci…` ids stay, so today's tests prove the move, and so does the character filter in `rich.js`, which looks for `ci_body_` |
| Text with bullets | `jcRich`, `jcRichToolbar` (`assets/rich.js`) | REUSE; the Cats page starts loading it |
| Pin for Directions | `jcPinPicker` (`assets/map.js`) | REUSE |
| Text and button rules in the database | `jc_info_text`, `jc_info_rows_check` | REUSE |
| Who is in the programme | `jc_cat_reader()`, `jc_assert_admin('cats')` | REUSE |
| Everyone / programme choice | Station editor: Public / Private, none chosen (`cats.js`, `#caPriv`) | REUSE the pattern |
| Tabs, rows, empty line, messages | `jcTabsHtml`, `.setrows`, `jcEmptyHtml`, `jcMsgBox` | REUSE |
| WhatsApp button | `jcWaChatHref` builds chats; Info has only "Open Link" | EXTEND the shared button's label for `wa.me` |

## Screens to match
| Screen | Must look like | Match or depart |
|---|---|---|
| Protocols tab | The Community → Info | MATCH; plus labels for programme-only and hidden, and Edit Pages for coordinators |
| A protocol page | An Info page | MATCH; "Updated … by the Cats coordinators" |
| Edit Pages, the form, the pin | Organizer Tools → Community → Info Pages | MATCH; plus "Who can read this page?" |
| Cats tabs | Cats after RB3-g | MATCH; one more tab |

## Layers
| Layer | Touched | Check that ran |
|---|---|---|
| Database | One table, five functions (a) | Read `20261214170000_r6a_community.sql`, `20261118140000_cc2_cat_areas_stations.sql`; live not queried in this planning session |
| Cats page | `cats.js`, `report.js`, `log.js`, `incident.js`, `index.html` (c) | Read on main and on `origin/feat/rb3-g-cats` |
| The Community, Organizer Tools | Same behaviour, code moved (b); two log names (c) | `grep jc_info`, `grep ci[A-Z]` |
| Shared and protected files | See `CC-8-shared-changes.md` | `PARALLEL-lanes.md` |
| Sign-in, roles | Not touched: existing role checks are reused | Read `jc_cat_reader`, `jc_assert_admin` |
| Backup | Not touched: new tables are covered by default | `20261218100000_bkp_a_backup_reader.sql` |
| Account deletion | Not touched: the table names no account | `jc_account_delete` in `20261217150000_ret_retention.sql` |
| Notifications, digest, scheduled jobs, storage, edge functions | Not touched: no trigger, job or file is added | `grep jc_info supabase/commons` finds only migrations |
| Help, Privacy Policy | Listed for launch, not edited | `LAUNCH-legal-help.md` |

## For CC-8c, from CC-8b's code review (2026-12-30)
Some words in the shared editor are about The Community → Info. Cats needs its own, so the editor must be told which to use:

- `frm_ci`: the empty list.
- `adm_ci_mark`: says "Updated" shows on the Info tab.
- `adm_ci_last`: "shown to every member", wrong for a Programme Only page.
- `adm_ci_hide_q`, `adm_ci_now_hidden`, `adm_ci_dz`: "from residents".

The Cats page must also load `rich.js`, and needs the `.ci-pages` and `.setrow b` styles (`CC-8-shared-changes.md`).

## What could go wrong
| Risk (catalogue number) | Guard |
|---|---|
| A programme-only page reaches residents (6) | Separate read functions; the choice is required on the server too; a question before a page becomes public. Rows 1, 2, 8 |
| The move breaks Info or its editor (1, 7) | It ships alone, with those tests unchanged. Row 5 |
| The pages fail to load and nobody notices; the tab looks empty (2) | A failure says so and offers Try Again, never the "empty" line. Row 10 |
| The app goes live before the database (2b) | a is applied before c merges; until then Cats would still open. Rows 4, 10 |
| A page goes out of date: number, clinic, hours (2b) | The date of the last change is on every page, and item 7 above. Not solved by code |
| Two coordinators edit at once (5) | The second save is refused and keeps its text. Rows 2, 8 |
| A resident expects help from the app itself | The page says whom to contact; the app sends nothing. The programme's text decides |
| The tab looks unlike the rest (8) | Shared pieces, pictures beside Info. Row 15 |

## Size, order, undo
| | Size (estimate) | Needs first | Undo |
|---|---|---|---|
| a | ~170 lines of SQL, ~220 of tests, a rollback file | Migration `20261230160000` and SQL slice `s91`, both reserved for it; the digest's stopping lane (`s89`) merges first; one rehearsal and one live apply at a time | Rollback file. It deletes any pages written, so save them first |
| b | ~450 lines moved, few new | Nothing: touches no Cats file | Revert the PR, about a minute |
| c | ~220 lines, ~60 of wording, ~200 of tests | RB3-g merged; a live; b merged | Revert the PR; the pages stay in the database |

Above the 200-line guide because of tests and moved code; the split keeps each part to one purpose.
a and b can run at the same time. b must not run beside other work on `community.js` or `admin/info.js` (CMP-b and CMP-d will touch them).
