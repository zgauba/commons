# CC-8c — contract: the Protocols tab in Community Cats
Status: done. Merged as #279, 2026-12-31, `dfd60ea6`; pictures accepted (row 15), check after the merge passed (row 16).
Part c of three (plan: `docs/plans/CC-8-plan.md`). App only: the database is live (CC-8a, `20261230160000`) and the shared reader and editor are merged (CC-8b, #274). **No database change is needed**: the five functions already return and accept everything below.
Building starts once this contract has passed the check against Zeeshan's words. It goes live only after he has accepted the pictures (row 15).

Zeeshan's words:
- 2026-12-30: "So let's start with the 2 test fixes, then open round 1 in 3 separate work trees." Round 1 is the digest's part b3, this tab, and the Organizer Tools redesign.
- 2026-12-19 (`ROADMAP.md`, "Cats: Protocols section"): "yes i like that solution for protocols". The solution, in the roadmap's words: "a Protocols tab in Cats on the Info-page model, pages written by Cats coordinators (Claude can help draft), each page shown to everyone or programme only".
- 2026-12-30, question box, may a page show a coordinator's own phone number to every neighbour: "Yes, if that person agreed (Recommended)". The option added: better still, a number that belongs to the programme; the editor reminds coordinators to ask first.

Rows 6 to 16 are the plan's rows, with its numbers. Text after "Added:" is new here. Rows 17 to 20 are new: 17 to 19 come from the plan's decisions and CC-8b's code review, 20 from reading `update.js` for this contract.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 6 | **Residents read.** The tabs read Cats · Map · Protocols. The tab lists the pages by name and line, in the coordinators' order. A tap opens the page: its text with real bullets or numbers, then its rows with their buttons and the date it was last changed; Back returns to the list. A resident never sees a "Programme Only" label or an Edit button, and the app never asks the server for the programme's pages. Added: `cats/?tab=protocols` opens the tab for everyone, also after signing in | `cats.spec.js`: "Cats on, a resident: the page…" extended (tabs, and which functions are called); one new test, "Protocols: a resident reads a page", because no Cats test opens a list of pages. `home.spec.js` "jcSafeNext admits exactly the Cats links…": one link more admitted, near misses still refused |  Pass |
| 7 | **The programme reads.** Volunteers: Cats · Activity · Reports · Map · Protocols. Coordinators and community admins: the same, then Areas. Programme-only pages carry the label "Programme Only", hidden ones "Hidden" (coordinators only). A volunteer has no Edit button. At 320 px the chosen tab is in view and the page never scrolls sideways. Added: if the server says someone is no longer in the programme, the programme's pages are dropped from the screen and the residents' ones asked for. Re-agreed 2026-12-30 (self), tighter: a coordinator refused while writing may still be a volunteer. Everything is dropped first, then the account is asked: a volunteer gets a volunteer's pages; no volunteer, or no answer, means the residents'. With a form open, the same, and the form stays as it is | `cats.spec.js`: "a Cats coordinator / volunteer sees their role and never Organizer Tools" extended (tabs, labels, buttons per role, a community admin too, 320 px, the role just removed); "Protocols: a coordinator refused while writing…" and "…refused with a form open…" |  Pass |
| 8 | **Coordinators write, on the Cats page.** Edit Pages → Add a Page: "Who can read this page?" has two choices, Everyone and Programme Only, with neither chosen; saving without one says so and sends nothing. The saved page is in the list at once. Changing a programme-only page to Everyone asks first, naming the page. Hide, Show, Move Up and Move Down work as in Info Pages. If saving fails or someone else saved first, all typed text stays. After an add that failed because no answer came, the editor reloads the list before another try, so a page that did get saved is seen and not added twice. Re-agreed 2026-12-30 (self), tighter: after any save without an answer, Cancel and Back ask for the list again too, and a page changed after the lost answer is saved as that page (see Decided). Above the fields, on a new page and on every later edit, stands this reminder: "No gate codes, home numbers or residents' names. Before you add someone's phone number, ask them first: on a page for everyone, every neighbour sees it. A number that belongs to the programme is better." In Arabic: «لا تكتب رموز البوابات أو أرقام المنازل أو أسماء السكان. قبل إضافة رقم هاتف أي شخص، استأذنه أولاً: ففي الصفحة المتاحة للجميع يراه كل الجيران. والأفضل رقم خاص بالبرنامج.» The Info editor keeps its own line, "Organisations only." | One new test in `cats.spec.js`, "Protocols: a coordinator writes a page" (exact call sent, no choice, programme → everyone with Cancel and OK, hide, show and move, `STALE`, lost connection, an add whose answer is lost and the list asked for again before the next save, the reminder's exact words in both languages on a new page and on an edit); the lost answers in tests of their own, "Protocols: an add whose answer is lost…". The rest of the editor is covered by row 17 |  Pass |
| 9 | **From the forms.** Report a Stray Cat, the sighting form and the road-incident form carry one line, "Not sure what to do? Open Protocols", only when there is a page this person can read: the form asks for the pages when it opens, and shows the line once they arrive with at least one. While they load, or if they can't be loaded, there is no line and the form works as before. After reading, Back returns to the form with everything typed, the pin and the photo still there; nothing is sent. Added: the line's arrival moves no field, and a new version of the app doesn't reload the page while someone reads Protocols with a form waiting | `cats-reports.spec.js` "a resident reports a stray cat…" and `cats.spec.js` "IM-4 incident form: the Road Incident pill per role…" and "a sighting from the cat's page…", each extended with the trip there and back; one line each for "no page, no link" and "pages can't be loaded, no link". In the first, also: the first field's position before and after the line arrives, and the `data-no-autoreload` mark `update.js` obeys |  Pass |
| 10 | **Empty, failed, offline, off.** No pages: one plain line; a coordinator's names the Edit Pages button. The pages can't be loaded: the tab says so with Try Again, and every other Cats tab still works. Opening Cats doesn't ask for the pages; the tab or a form does, once. Connection lost after that: the pages can still be read until the app is closed or reloaded. Cats off: the page says so and asks for no pages | `frm-empty.spec.js`: two entries in its list (resident, coordinator), English and Arabic; the row 6 test, extended (no request before the tab is opened, failed load and retry, then offline); `cats.spec.js` "Cats off…", with a line that no protocol function is called |  Pass |
| 11 | **Buttons on a page.** A `wa.me` link shows as "WhatsApp", any other link as "Open Link", in Protocols and in Info alike. The screen checks a link's scheme itself: one the server's rule would refuse is never made a link. All page text (names, lines, text, rows) is escaped, so hostile text shows as plain text | `community.spec.js` "info list, recent, page, buttons, escaping…", one line; the row 6 test (a look-alike address such as `https://wa.me.example.com` says "Open Link"; `javascript:`, `http:` and `https://name@…` links aren't drawn; hostile text in each kind of field) |  Pass |
| 12 | **Arabic, sizes, light and dark.** The tab, a page and the editor work in Arabic, right to left; a page without Arabic shows its English. At 320, 360 and 390 px no button breaks or is cut off. Re-agreed 2026-12-30 (self), weaker for "no button breaks", stricter for "cut off": a page's name in the Protocols list is never cut off, but a long one takes more lines, although a row is a button and this row says no button breaks. Every other button still stays on one line, and `button-case.spec.js` exempts only these names (`#caPro b`). Zeeshan is told with the pictures (row 15). Both languages have every word | Three rows added to `theme-screens.js` (`cats-protocols`, `cats-protocol`, `cats-protocols-edit`), opened by `button-case` and `a11y` in both languages and looks; `strings-parity.spec.js` |  Pass |
| 13 | **The rest of Cats is as RB3-g left it**: Missing Now, Vet Due, the cat's head where a photo is missing, the wide Report a Stray Cat button, Activity, Reports, Map, Areas, private stations never shown to residents. The `?` opens a Help section that exists on every new screen | `cats`, `cats-reports` and `home` specs, no check weakened (only the lists of tabs change); "HLF: every app screen has the ? (EN + AR): Cats" extended; GitHub's `e2e` and `e2e-webkit` green |  Pass: GitHub run 52791435561 on `967526c9`: `e2e` 1,350 + 1,350 passed, `e2e-webkit` 4 × 652 = 2,608 passed, 0 failed |
| 14 | **No real programme text in this repository**: test pages are made up and marked "(sample)", with no real phone number, clinic, person or place | Read through the diff, recorded in the review; `secret-scan` green |  Pass: read-through in the review; `secret-scan` green on #279 |
| 15 | **Zeeshan has seen the pictures and accepted them before it goes live**: beside The Community → Info, 390 and 320 px, English and Arabic, dark and light: the tab as a resident and as a coordinator, a page, the editor, the empty tab. Added: long names, and a form with its new line. He is told that long names wrap here and end in "…" in Info (row 12) | Sheets in `docs/qa/cc-8/`; his typed word or pick, quoted in the review (HUMAN) |  All ten sheets sent to Zeeshan on 2026-12-30, with the note on wrapping names; their answer is quoted in the review |
| 16 | Post-merge: commons.ae shows the new screens | The changed files on commons.ae match the merge |  Pass, 2026-12-31: 40 of 40 changed files on commons.ae are the same as the merge `dfd60ea6` |
| 17 | **The Community → Info and its editor stay as they are**, apart from the word "WhatsApp" on a `wa.me` button and the protection in row 20. The list and a page look the same after the shared styles move; the editor keeps its words, has no "Who can read this page?" and sends the same calls | `community.spec.js` and `admin-info.spec.js` pass, nothing removed or loosened, among them "a long Info title ends in …"; `theme-pics.spec.js` rows `community-info` and `organizer-info` identical to `main` (English and Arabic, light and dark), and the Info list, compared the same way |  Pass: 16 of 16 pictures identical to `main` at ce70d8e1, Organizer Tools' list among them. The first claim, 12 of 12, left that list out |
| 18 | **The editor's words fit Protocols.** No text there mentions the Info tab, the community team, bus times, or says a Programme Only page is shown to or hidden from residents: the empty list, "Mark as updated", "Last saved…", the hide question, its answers, the hide panel and the map's help line | The row 8 test reads each of them, for a page for everyone and for a Programme Only one, in English and Arabic. Re-agreed 2026-12-30 (self), tighter: the hide question, both answers, the hide panel and the map's help line are compared word for word in a test of their own, "Protocols: the words on hiding and on the map…" |  Pass |
| 19 | **The organizer log names** each saved and each hidden protocol page, in English and Arabic | One line in `admin-info.spec.js` "admin log names info_save / info_hide" |  Pass |
| 20 | Added: **an app update never reloads over a page being written**, in the Protocols editor and in Info's. Once something on the page has been changed, a new version shows the usual banner instead, also after a row is added or closed, after a failed save, and on the Directions map. An untouched editor still updates by itself. A tapped notification then shows its banner too | One test in `admin-info.spec.js`, built like `update.spec.js` "mid-form: no reload…": type a name, add a row and tap Done, then a new version arrives: banner, no reload, text still there; the same from the Directions map; untouched: it reloads. It must fail on `main` first (output in the review). The row 8 test repeats the typed case in Cats. Re-agreed 2026-12-30 (self), equivalent: it is a test of its own there, "Protocols: a new version of the app…", in which a new version really arrives |  Pass; 4 of 6 fail on `main`'s code without the change |

The runs behind the last column are in `docs/qa/cc-8c-review-2026-12-30.md`, under Proofs.

## Decided (Claude)
The plan's decisions stand: always a tab, named Protocols, «الإرشادات»; written on the Cats page; no saved copy for offline; no deleting; no notification; the forms link to the list, not to one page.
- **From a form, the list opens as its own screen**, without the Cats tabs and without Edit Pages. With the tabs there, one tap would lose the way back. A page's Back goes to the list, and the list's Back to the form.
- **The forms' line stands under the title**, where someone with an injured cat sees it. Its space is kept from the moment the form opens, so nothing jumps; with no page to show, that space stays empty.
- **"Programme Only" and "Hidden" stand on their own line under the name** in the reading list. Beside it, as "Updated" is, three labels would leave no room for a name at 320 px.
- **The reminder is three bullets**, one per sentence, in exactly the plan's words: instructions in the app are bullets (Zeeshan's rule).
- **After an add without an answer**, the next Save first asks for the list. If the list can't be loaded, nothing is sent. Re-agreed 2026-12-30 (self), tighter, after both reviews; before, the English name alone decided, so a change made after the lost answer (Everyone to Programme Only, a number taken out) was never saved, and a changed name made a second page. Now the pages that are new in the list are compared with what was sent, in full:
  - It is there, and nothing was changed since: "already saved", nothing is sent.
  - It is there, and the draft was changed since, its name too: that page is updated. Programme Only to Everyone is asked about first.
  - It isn't there, but another new page has the name: nothing is sent, and the screen says so, and to check who can read it. That page is never written over. After another name is typed, it is a new page.
  - Nothing like it is there: it is added.
  Only for Protocols; Info's editor works as today.
- **Row 20's cause:** `update.js` counts a box as edited when its text differs from the text it was drawn with. The editor redraws its boxes with what was typed (`info-editor.js`, `ciInput`), so after a redraw nothing counts as edited; the map screen has no boxes at all. The fix is the existing `data-no-autoreload` mark, set by the shared editor once the draft has changed. `update.js` stays as it is.
  Re-agreed 2026-12-30 (self), after running row 20's test on the code before the change: the row stands as written, its cause was half right. The Directions map did reload over the draft. The form didn't, but by accident: its "Mark as updated" box has no value of its own, which `update.js` reads as an edit, so the editor always showed the banner, untouched too. The box now has a value, and the mark does the job on purpose. So on `main` two of the three cases fail (the map, and the untouched editor), and the typed case passes there.
- **WhatsApp needs no new kind of button**: a coordinator chooses Link and types the `https://wa.me/` address. The help line above the rows says so, in Cats only.
- **The editor gets optional settings** (its words, the "Who can read" choice, the check before another add). Organizer Tools passes none, so `admin/info.js` doesn't change.
- **Words go in `strings/cc8.js`**, not in `strings/cats.js` and `frm.js` as `CC-8-shared-changes.md` first said, because other lanes run beside this one. For the same reason the made-up pages go in their own test file, not in `backends.js`.
- **Help isn't edited.** The `?` uses sections that exist: Cats for the tab, "What it is" for a resident on a page, Volunteers for the programme, Coordinators for the editor. `LAUNCH-legal-help.md` already lists the Help text (H5) and the Privacy Policy line (P6).
- **Checks:** screen logic, so affected tests once on the Mac, the full suite on GitHub, code review. Also a security review: who sees programme-only pages, text and links written by others, what stays on screen when a role ends.

## New words
| Where | English | Arabic |
|---|---|---|
| Tab, title | Protocols | الإرشادات |
| Labels | Programme Only · Hidden | للبرنامج فقط · مخفية |
| Coordinators' button | Edit Pages | تعديل الصفحات |
| Choice | Who can read this page? Everyone · Programme Only | من يمكنه قراءة هذه الصفحة؟ الجميع · للبرنامج فقط |
| Nothing chosen | Choose who can read this page. | اختر من يمكنه قراءة هذه الصفحة. |
| Programme → everyone | Show "{t}" to everyone? Every neighbour will be able to read it. | إظهار "{t}" للجميع؟ سيتمكن كل الجيران من قراءتها. |
| On a page | Updated {d} by the Cats coordinators | حدّثها منسّقو القطط في {d} |
| Forms | Not sure what to do? Open Protocols | لا تعرف ماذا تفعل؟ افتح الإرشادات |
| Empty, reading | What to do in different situations with community cats shows up here. | يظهر هنا ما يمكن فعله في المواقف المختلفة مع قطط المجتمع. |
| Empty, coordinator | The same, then: Tap {b} to write the first page. | الجملة نفسها، ثم: اضغط «{b}» لتكتب أول صفحة. |

The rest (row 18, Back, the log's two names) follows Info's wording.

## Screens to match
| Screen | Must look like | Match or depart |
|---|---|---|
| Protocols tab | The Community → Info | MATCH; plus the two labels, and Edit Pages for coordinators. DEPART: a long name wraps and is shown whole, where Info ends it in "…", because these pages are opened in an emergency |
| A protocol page | An Info page | MATCH; "Updated … by the Cats coordinators" |
| Edit Pages, the form, the pin | Organizer Tools → Community → Info Pages | MATCH; plus "Who can read this page?" and the reminder |
| Cats tabs | Cats after RB3-g | MATCH; one more tab |
| The three forms | Themselves | MATCH; plus one help line with a link |

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| List, page, buttons | `assets/info-pages.js` (CC-8b) | EXTEND: labels, the WhatsApp word, the server's link rule |
| Editor and its map screen | `assets/info-editor.js` (CC-8b) | EXTEND with optional settings |
| Text with bullets, spot on a map | `rich.js`, `jcPinPicker` | REUSE; Cats starts loading `rich.js` |
| Everyone / programme choice | Station editor, `#caPriv`, none chosen (`cats.js`) | REUSE the pattern |
| Tabs, rows, empty line, Try Again, messages | `jcTabsHtml`, `.setrows`, `jcEmptyHtml`, `jcMsgBox` | REUSE |
| "WhatsApp" as a word | `fbr_contact_whatsapp` | REUSE |
| A form's draft kept while another screen is open | `rep`, `sd`, `nd` in Cats | REUSE: they already outlive a redraw |

## Files
| File | Change |
|---|---|
| `commons/cats/protocols.js` | New: loading, the tab, the list from a form, a page, the editor's settings |
| `commons/cats/cats.js`, `report.js`, `log.js`, `incident.js`, `cats.css`, `index.html` | The tab, the new screens, the forms' line; loads `rich.js`, the two shared files and `protocols.js` |
| `commons/assets/info-pages.js`, `commons/assets/info-editor.js` | The optional parts above; row 20's mark |
| `commons/assets/strings/cc8.js` | New: this lane's words |
| The other pages that load the words (27 with Cats, without Organizer Tools; Help pages included) | One line each: the new word file. No Help text changes |
| `commons/assets/api.js`, `jcSafeNext` (protected) | `protocols` added to the Cats tabs a link may open, as `CC-8-shared-changes.md` lists it |
| Tests | `cats`, `cats-reports`, `frm-empty`, `home`, `community` specs, `theme-screens.js`; `button-case` or `button-labels.js` only if a new button has to be named there; new `protocols-backend.js` with made-up pages |
| `docs/design.md`, `docs/plans/CC-8-shared-changes.md` | Who uses the shared pieces; the changes above |
| `docs/plans/ROADMAP.md`, `docs/architecture.md` (protected) | One line each, at integration |


Re-agreed 2026-12-30 (self), equivalent: the three `.setrow b …` rules stay in `community.css`. They cut a long name with "…", and Protocols shows names whole (row 12), with one rule in `cats.css`. So row 17's shared styles that move are only `.ci-pages`.
Re-agreed 2026-12-30 (self), tighter, after the last review: `.ci-pages` stays in `admin.css` too, so no shared style moves. The reason given for moving it was wrong, and in `app.css` a later rule beat it: Info Pages lost the gap under Add a Page. Both lists now have a test that measures it, and row 17's pictures include Organizer Tools' list.
Re-agreed 2026-12-30 (self), #15, tighter: the row gained "He is told that long names wrap here and end in "…" in Info (row 12)". Nothing was taken out of it.

**Files that belong to the Organizer Tools lane (RB3-i) while it runs.** They go in one last commit, made after RB3-i is merged:

| File | Change | Without it |
|---|---|---|
| `commons/assets/app.css`, `commons/admin/admin.css` | None in the end. The plan moved `.ci-pages` to `app.css` | Nothing: Cats' page layout already gives the 12 px under Add a Page |
| `commons/admin/index.html`, `commons/admin/metrics/index.html` | One line each: the new word file | `strings-parity` fails: every page must load every word file |
| `commons/admin/modules.js`, `LOG_KEYS` | `cat_protocol_save`, `cat_protocol_hide` | The log doesn't name them |
| `tests/e2e/specs/admin-info.spec.js` | The log line of row 19 (row 20's test is in the same file, but can come earlier) | — |

So the order is: **RB3-i merges, this branch takes the new `main`, the last commit, the final pictures, GitHub's full run, Zeeshan's yes, merge.** The rest can be built and tested before that. RB3-i also changes `theme-screens.js` and `docs/design.md`; this lane combines them when it takes the new `main`.

## What could go wrong
| Risk | Guard |
|---|---|
| A programme-only page reaches a resident | Residents' screens call only the residents' function; the choice is required; a question before a page becomes public. Rows 6, 7, 8 |
| Someone reads Protocols and loses a half-filled report | Row 9: the draft stays, no reload meanwhile |
| A failed load looks like "no pages" | It says so, with Try Again. Row 10 |
| Info or its editor changes by accident | Row 17 |
| A link that only looks like WhatsApp | The whole host name is checked. Row 11 |
| A page is saved but looks unsaved, and stays public or is added twice | After a lost answer the list is asked for again, and a change goes to that page. Row 8 |
| A coordinator publishes a number without asking | The reminder; the app can't check it. Row 8 |
| The word files are loaded on a page in the wrong order, or not at all | `strings-parity`. Row 12 |

Not touched: the database, notifications, the digest, Help text, Privacy Policy, the cat import (CC-6). No page is written in any community.
Size (estimate): about 250 lines of app code, 60 of words, 220 of tests.
Cost: none.
Going back: revert the pull request, about a minute. Pages already written stay in the database.
