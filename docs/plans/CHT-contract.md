# CHT: "Commons How To" pages in Community Cats: contract
Status: written 2027-01-01, before any code. Tier 3 (a migration). Plan: none apart from this file; extends CC-8 (`CC-8-plan.md`).

## Zeeshan's words, 2027-01-01
- "Yes draft the 6 pages and add them to the app -- I can always tell the coordinator to edit as needed"
- "Instead of Programme Only ... can we have "Commons How To" as the pill label? It'll act as the default for any new community cat Programme"
- "And coordinators can edit, rename the title, and change the order of the protocol pages?"

Today: the six pages are live in `jubail` (added 2027-01-01), each with the pill "Programme Only". Another community would start with none.

## Done when
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **The pill:** on the six pages, in the Protocols list, on the page and in Edit Pages, the pill says "Commons How To" (Arabic: «دليل كومنز») instead of "Programme Only" | `cats.spec.js`, EN and AR; pictures EN and AR, phone size, in `docs/qa/cht/` → **`cats.spec.js` "Commons' own pages are marked", EN and AR; `docs/qa/cht/`, six pictures, looked at** | Pass |
| 2 | **Only those pages:** a programme page the coordinators write themselves still says "Programme Only". A how-to page a coordinator opens to everyone has no pill, as any page for everyone today | `cats.spec.js`; SQL test → **same test; `s102` H09, H10, H17** | Pass |
| 3 | **The default for a new programme:** when a community gets Cats for the first time (a new community with Cats on, or Cats switched on later) and has no Protocols pages, it gets the six pages, EN and AR, in order, programme only | SQL test → **`s102` H02 to H08, H27 (through the app's own switch)** | Pass |
| 4 | **Nothing is overwritten or doubled:** switching Cats off and on, or any other change to the community, adds nothing when pages exist, hidden ones included | SQL test → **`s102` H21 to H25** | Pass |
| 5 | **Coordinators can edit, rename and move them:** after a coordinator changes a how-to page's text, its title in both languages and its place in the order, a volunteer reads the new text, title and order, and the pill is still "Commons How To" | SQL test (the three functions); `cats.spec.js` (rename and move in Edit Pages) → **`s102` H11 to H13; the browser test renames and moves one** | Pass |
| 6 | **Who can read doesn't change:** residents never get these pages, or a sign that they exist; only coordinators and community admins can change them; nobody signed in or out can read or change the stored defaults | SQL test; `00_grants`; security review → **`s102` H14 to H20; `00_grants`; security review: safe** | Pass |
| 6a | **The texts fit any community, and stay out of this public repository:** the six defaults name no community, island, village, station, person, phone number or gate code. The repository holds only made-up "(sample)" texts. The defaults are put into the live table from Zeeshan's private folder | A script over the six texts, EN and AR, for those words; a search of the branch's diff for lines of the texts: none → **330 sentences of the texts searched in the branch: none found; no place word in the six, EN and AR; security review searched every commit: none** | Pass |
| 6b | `jubail`'s six pages say the same as the defaults (two lines named "the island"; changed only where a page is still as it was added) and carry the mark. `e2e` (Cats on, no pages) gets the six | Live query after the apply, compared with the private file → **read back 2027-01-01: defaults, `jubail` and `e2e`, 6 each, word for word the private file, all marked, programme only** | Pass |
| 7 | Rehearsal passes, its undo too. Live after the apply equals the copy | `rehearse.sh`, `compare_live.sh`, live query → **10123 checks, `REHEARSAL PASS`; undo then the earlier suite, `REHEARSAL PASS`; live = copy after the apply: 2526 items, 0 unexplained** | Pass |
| 8 | Reviews: 0 critical, 0 high. Help: none, Help doesn't name this pill | `docs/qa/cht-review-2027-01-01.md` → **`docs/qa/cht-review-2027-01-01.md`: database, security and code review, 0 critical, 0 high** | Pass |

Re-agreed 2027-01-01 (self): reworded before any code, written down here only after the evaluator asked for it; after the intent check said FIX on the first version (`ca5833b5`) and PASS on this one (`c5b83f6d`): #4, #6, #6a, #6b, #7.
- #4: its last clause (a changed page stays as the coordinators left it, and keeps its pill) moved to the new #5, which asks for more. `s102` H21 still covers it.
- #6 (was #5): the texts are no longer in a function, so the clause is about the table that holds them.
- #6a, #6b (were #6): the texts moved out of this public repository, as Zeeshan had been told; the comparison with live stayed.
- #7: "`jubail` still has six pages, each marked" moved to #6b.

## How
- `jc_cat_protocols.howto boolean not null default false`. The programme's answer (`jc_cat_protocol_json`) carries it; a resident's doesn't.
- `jc_cat_howto_defaults`, a table no client can reach, holds the default pages; the migration leaves it empty. A trigger on `jc_communities` copies them (rows 3, 4). With nothing in it, nothing is added and Cats still switches on.
- The texts go in by a one-time data script kept in the private folder, after the migration is live.
- `protocols.js` `prLabels`: one word differs. `strings/cc8.js`: one new word, EN and AR.

## Decided (Claude)
- Decided (Claude): the pill replaces "Programme Only" on Commons' own pages only, not everywhere: a coordinator's page about their own clinic isn't a Commons how-to, and the pill is the only sign of who can read a page. On the six pages that sign goes; "Who can read this page?" in the editor still says it.
- Decided (Claude): in the editor, "Who can read this page?" keeps the choice "Programme Only": it asks who, not where the page came from.
- Decided (Claude): an edited page keeps the pill: it is still the how-to, made to fit the programme.
- Decided (Claude): later changes to the defaults don't reach communities that already have them: their coordinators may have changed them.
- Decided (Claude): the texts stay out of this public repository, as Zeeshan was told when they said yes to the pages. The nightly backup holds them.
- Decided (Claude): Arabic «دليل كومنز», because «الإرشادات» is already the tab's name.

## Prior art
`jc_info_text` and the CC-8a table: REUSE. `prLabels`: EXTEND. Screens to match: Protocols list and page, as they are today.

## Undo
The undo file drops the trigger, its function, the defaults table and the column. The pages stay, as ordinary programme pages. The app shows "Programme Only" when the mark is missing.
