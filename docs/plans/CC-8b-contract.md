# CC-8b — contract: Info's reader and editor become shared
Status: proposed
Part b of three for the Protocols tab in Community Cats (plan: `docs/plans/CC-8-plan.md`, which arrives with CC-8a's pull request; this contract stands on its own). App only: no database, sign-in or permission change, **and nothing a resident or an organizer can see changes**.
Building starts once this contract has passed the check against Zeeshan's words. It needs nothing from CC-8a, and either may merge first. The rows are the plan's row 5, split so each can be checked, plus GitHub's full suite and the check after the merge.

Zeeshan's words:
- 2026-12-19 (`ROADMAP.md:468`): "yes i like that solution for protocols". The solution, in the roadmap's words: "a Protocols tab in Cats on the Info-page model, pages written by Cats coordinators (Claude can help draft), each page shown to everyone or programme only". And (`ROADMAP.md:471-473`): "reuse that page model inside Cats as a **Protocols** tab, written by Cats coordinators, not a new editor."
- 2026-12-30, question box: "Can I start building round 2 as soon as Community Cats is merged and each plan has passed its check against your words? […] Beside it, the Cats Protocols tab, which coordinators write and mark Everyone or Programme Only." His answer: "Yes, both (Recommended)".

Why this part exists: today The Community draws Info pages with its own code, and Organizer Tools edits them with its own. Cats needs both. This moves them, working exactly as now, to where Cats can use them (CC-8c), instead of copying them.

"The Info tests" are `tests/e2e/specs/community.spec.js` and `tests/e2e/specs/admin-info.spec.js`. Neither file changes in this pull request.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **The Community → Info, the list.** Pages in the community team's order, each with its name, line and "Updated" label; a long name ends in "…" and never hides the label; the Borrow row above them; with no pages, the empty line; Suggest Info and "Tell us" underneath; with The Community off, nothing is asked for | `community.spec.js`, unchanged: "info list, recent, page…", "a long Info title ends in …" (English and Arabic), "borrow card…", "info: no pages…", "module off…"; `fbr.spec.js`, unchanged | |
| 2 | **An Info page.** Its name, "Updated … by the community team", text with bold and lists, then its rows with their buttons: Call, Email, Directions, Open Link. Text in Arabic, with English where the Arabic is missing. Back returns to the Info tab | `community.spec.js`, unchanged: "info list, recent, page, buttons, escaping, AR fallback…"; `hlf-help.spec.js`, unchanged (Back and the `?` on an Info page) | |
| 3 | **Text stays text.** Hostile text in a page is shown as plain text, on the resident's page and in the editor. A `javascript:` link and an unknown kind of button are never drawn. Pasting a character the server refuses drops it | `community.spec.js` "info list…"; `admin-info.spec.js` "escaping…" and "R8F Info body…", all unchanged | |
| 4 | **Organizer Tools → Info Pages, the list.** Order, labels, Add a Page (off at 30 pages), Edit, Move Up, Move Down, Hide and Show with its question; the line when The Community is off; empty; a failed load with Retry. Each action sends exactly the call it sends today, once, also on a double tap. Only a community admin gets in, and someone who has lost the role is sent back | `admin-info.spec.js`, unchanged: the "list: …", "hide / show…", "move up / down…", "double tap…", "Pets admin…", "NOT_ADMIN…" and "direct open…" tests | |
| 5 | **The editor.** Adding and changing a page sends the whole page in one save, as today: names, lines, text with its buttons and preview, rows, both button slots, the Directions map, "mark as updated". Needed boxes are named before anything is sent. Switching language keeps what was typed. The line "Organisations only…" stands where it does now. The organizer log names each save and hide | `admin-info.spec.js`, unchanged: "add…", "edit…", "button slots stay put…", "language switch…", "editor: last-saved line…", "R8F toolbar names…", "admin log names…" | |
| 6 | **When a save fails, nothing typed is lost**: someone else saved first (with Reload), a field the server refuses is named, 30 pages already, no connection | `admin-info.spec.js`, unchanged: "second save is STALE…", "BAD_FIELDS…", "TOO_MANY and a network failure…" | |
| 7 | **What is drawn is the same, character for character.** The page's HTML is identical on main and on this branch, in English and Arabic, for: Info with pages, with none, failed to load, and with Borrow; both sample pages; the editor's list with pages, with none, with 30, failed to load, and with The Community off; a new page; a page being edited, a row open; the Directions map's screen; a hidden page's editor; a refused save. The Info list, an Info page and the Info editor look the same, pixel for pixel, in light and dark | One run of a comparison script kept outside the repo: every state listed, the number of states and 0 differences written in the review. Pictures: the rows `community-info` and `organizer-info` of `tests/e2e/shots/theme-pics.spec.js`, 390 px, English and Arabic, light and dark, main as `THEME_BASE`: 8 of 8 identical. Those rows open a page and the editor, so the comparison script also takes the Info list (The Community → Info, with pages) at the same width, languages and modes, on main and here: 4 of 4 identical | |
| 8 | **One copy, and only a move.** The list, page and buttons are in `commons/assets/info-pages.js` and the editor in `commons/assets/info-editor.js`; `community.js` and `admin/info.js` keep no copy of them. The Community loads only the first and Organizer Tools only the second; Cats loads neither yet. The app's words, stylesheets, server calls and database are untouched, and nothing meant only for Protocols is in it (no "Who can read this page?", no WhatsApp label) | The pull request's file list: no `.css`, no `assets/strings*`, no `supabase/`, nothing in `commons/cats/`; the moved function names found in one file each (`grep`, output in the review); code review | |
| 9 | **The rest keeps working.** The tests that open these screens pass on the Mac, and on GitHub the whole suite does in both browsers. No check is weakened: the only test lines that change are the two in `button-case.spec.js` that name the file a button is made in | The affected specs once on the Mac; GitHub's `e2e` and `e2e-webkit` green on the PR; `design-guard` and `repo-rules` green, no new baseline line | |
| 10 | Post-merge: commons.ae serves this change | The changed and new files on commons.ae match the merge, byte for byte: `community/index.html`, `community/community.js`, `admin/index.html`, `admin/info.js`, `assets/info-pages.js`, `assets/info-editor.js` | |

Decided (Claude): **the styles stay where they are until CC-8c.** The plan had this part also move three `.setrow b …` rules and `.ci-pages` to `app.css`. Nothing needs them there until Cats draws the list, and moving them could change other rows. So this part has no stylesheet change at all, and CC-8c brings them. `CC-8-shared-changes.md` lists them under CC-8b; that file is on CC-8a's branch and is corrected there or with CC-8c.
Decided (Claude): each page hands the shared code what is its own: for the editor, the four server calls, who may open it, the names of its screens, the privacy line, the "section is off" line and the map; for the reader, how the "Updated …" line is worded and where Back goes. Everything else, including the button and field names, stays written out in the shared file, because the button-label test reads them from the source.
Decided (Claude): only what Info uses today is built. The choice "Everyone / Programme Only", the WhatsApp label and the phone-number reminder come with CC-8c, which uses them.
Decided (Claude): the element ids stay (`cm…`, `ci…`), and so does the name `ci` for the open draft. The tests and `rich.js` (which looks for `ci_body_`) depend on them, and `admin/views.js` clears `ci` when Info Pages is opened.
Decided (Claude): the Community's arrow at the end of a row is drawn slightly differently from the shared one (`JC_CHEVRON`). It moves as it is; making them the same would be a visible change.
Decided (Claude): no new test in the repo. What must not change is already tested, and row 7 is a one-time comparison.
Decided (Claude): screen logic, so: affected tests once on the Mac, the full suite on GitHub, code review. No database or security review, because no permission, call or escaping rule changes. Zeeshan isn't asked to accept pictures, because there is nothing new to see.

## Staying clear of My Home (RB3-h1, `feat/rb3-h1-my-home`)
That branch deletes `a.setrow` from the top of `community.css` and puts it in `app.css`, right beside the rules the plan wanted this part to move.
- With the decision above, this part changes **neither file**, so there is nothing to collide with and either can merge first. The Borrow row, the one that uses `a.setrow`, keeps its markup.
- h1 also adds an optional fifth value to `jcSetRowHtml` in `blocks.js`. This part doesn't touch `blocks.js` and doesn't use that function.
- Both change `button-case.spec.js`: h1 around lines 93–112, this part lines 202 and 229. Different places, so git merges them; whichever is second runs that spec again.
- The pictures and the HTML of row 7 are compared with the `main` this branch then stands on, so h1's merge can't show up as a difference made here.
- CC-8c moves the `.setrow b …` rules after h1 is merged, from what `community.css` then holds.

## Files
No protected file (`docs/plans/PARALLEL-lanes.md`) changes, so there is no `CC-8b-shared-changes.md`. `admin/info.js` was split from the protected `admin.js` but isn't on the list itself.

| File | Change |
|---|---|
| `commons/assets/info-pages.js`, `commons/assets/info-editor.js` | New: the moved code |
| `commons/community/community.js` | `infoHtml`'s page rows, `rowButton`, `pageHtml`, `fillRows` move out. Borrow, Suggest Info, "Tell us", loading and the tabs stay |
| `commons/admin/info.js` | The list, editor and pin screens move out. What stays: Info's own calls and lines, the two log names, and the three functions `admin/views.js` opens (`ciListView`, `ciEditView`, `ciPinView`) |
| `commons/community/index.html` | Before `<script src="community.js"></script>`, add `<script src="../assets/info-pages.js"></script>` |
| `commons/admin/index.html` | Before `<script src="info.js"></script>`, add `<script src="../assets/info-editor.js"></script>` |
| `tests/e2e/specs/button-case.spec.js` line 202 | `"community/community.js:"` → `"assets/info-pages.js:"`, in the order the list is sorted |
| `tests/e2e/specs/button-case.spec.js` line 229 | `missing("community/community.js", 'jcT("cm_call")', '""')).toEqual(["community/community.js"])` → the same with `assets/info-pages.js` twice |
| `docs/design.md` | One entry: the shared Info list, page and editor, and who uses them |

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Page list, page, buttons | `infoHtml`, `pageHtml`, `rowButton`, `fillRows` in `community.js` | EXTRACT |
| Editor | `admin/info.js` | EXTRACT |
| Text and its toolbar, map for a spot, empty line, messages | `rich.js`, `jcPinPicker`, `jcEmptyHtml`, `jcMsgBox` | REUSE, unchanged |
| Splitting a file without changing behaviour | ADS (`docs/plans/ADS-contract.md`) | REUSE the idea; its byte-for-byte proof doesn't fit, because the moved code now takes a few values from its page |

## Screens to match
| Screen | Must look like | Match or depart |
|---|---|---|
| The Community → Info, an Info page | Itself, on main | MATCH, identical |
| Organizer Tools → Community → Info Pages, the editor, the pin map | Themselves, on main | MATCH, identical |

## What could go wrong
| Risk | Guard |
|---|---|
| A small change slips in with the move: a class, an id, the arrow | Row 7 |
| The editor loses typed text or sends a different call | Rows 4 to 6, tests unchanged |
| A name in a shared file clashes with one on the page that loads it | Rows 1 to 6 on both pages; code review looks for it, and for Cats' names too |
| A phone gets the old page with the new script in the minute it goes live; Info's editor or tab then doesn't open | A reload fixes it. True of any change that adds a file |

Not touched: `commons/cats/`, every stylesheet, every word, the database, notifications, Help, Privacy Policy.
Size (estimate): about 400 lines moved, 60 new or changed.
Cost: none.
Going back: revert the pull request, about a minute. No data is involved. Once CC-8c is live, that one goes back first.
