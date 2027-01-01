# CHT: "Commons How To" pages in Community Cats: contract
Status: written 2027-01-01, before any code. Tier 3 (a migration). Plan: none apart from this file; extends CC-8 (`CC-8-plan.md`).

## Zeeshan's words, 2027-01-01
- "Yes draft the 6 pages and add them to the app -- I can always tell the coordinator to edit as needed"
- "Instead of Programme Only ... can we have "Commons How To" as the pill label? It'll act as the default for any new community cat Programme"

Today: the six pages are live in `jubail` (added 2027-01-01), each with the pill "Programme Only". Another community would start with none.

## Done when
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **The pill:** on the six pages, in the Protocols list, on the page and in Edit Pages, the pill says "Commons How To" (Arabic: «دليل كومنز») instead of "Programme Only" | `cats.spec.js`, EN and AR; pictures EN and AR, phone size, in `docs/qa/cht/` | |
| 2 | **Only those pages:** a programme page the coordinators write themselves still says "Programme Only". A how-to page a coordinator opens to everyone has no pill, as any page for everyone today | `cats.spec.js`; SQL test | |
| 3 | **The default for a new programme:** when a community gets Cats for the first time (a new community with Cats on, or Cats switched on later) and has no Protocols pages, it gets the six pages, EN and AR, in order, programme only | SQL test | |
| 4 | **Nothing is overwritten or doubled:** switching Cats off and on, or any other change to the community, adds nothing when pages exist, hidden ones included; a page a coordinator changed stays as they left it, and keeps its pill | SQL test | |
| 5 | **Who can read doesn't change:** residents never get these pages, or a sign that they exist; only coordinators and community admins can change them; the function that holds the six texts can't be called by anyone signed in or out | SQL test; `00_grants`; security review | |
| 6 | The texts in the migration are the six pages live in `jubail`, word for word. They hold no name, phone number, station, place or gate code. `e2e` (Cats on, no pages) gets them too | Compared by script with live; live query after the apply | |
| 7 | Rehearsal passes, its undo too. Live after the apply equals the copy, and `jubail` still has six pages, each marked | `rehearse.sh`, `compare_live.sh`, live query | |
| 8 | Reviews: 0 critical, 0 high. Help: none, Help doesn't name this pill | `docs/qa/cht-review-2027-01-01.md` | |

## How
- `jc_cat_protocols.howto boolean not null default false`. The programme's answer (`jc_cat_protocol_json`) carries it; a resident's doesn't.
- `jc_private.cat_howto_pages()` holds the six pages; a trigger on `jc_communities` adds them (rows 3, 4).
- `protocols.js` `prLabels`: one word differs. `strings/cc8.js`: one new word, EN and AR.

## Decided (Claude)
- Decided (Claude): the pill replaces "Programme Only" on Commons' own pages only, not everywhere: a coordinator's page about their own clinic isn't a Commons how-to, and the pill is the only sign of who can read a page.
- Decided (Claude): in the editor, "Who can read this page?" keeps the choice "Programme Only": it asks who, not where the page came from.
- Decided (Claude): an edited page keeps the pill: it is still the how-to, made to fit the programme.
- Decided (Claude): later changes to the defaults don't reach communities that already have them: their coordinators may have changed them.
- Decided (Claude): the six texts are in this public repository. They are general instructions for the app, like Help, with nothing about Jubail in them.
- Decided (Claude): Arabic «دليل كومنز», because «الإرشادات» is already the tab's name.

## Prior art
`jc_info_text` and the CC-8a table: REUSE. `prLabels`: EXTEND. Screens to match: Protocols list and page, as they are today.

## Undo
The undo file drops the trigger, the function and the column. The pages stay, as ordinary programme pages. The app shows "Programme Only" when the mark is missing.
