# CC-8: shared changes (rule: `docs/plans/PARALLEL-lanes.md`)
Status: the documents part is applied with CC-8a, 2026-12-30 (Zeeshan, question box: "Yes, apply them (Recommended)"). The code for CC-8c and its lines in `ROADMAP.md` and `architecture.md` are applied with zgauba/commons#279.

## Code, applied with CC-8b
| File | Change | Proof |
|---|---|---|
| `commons/admin/info.js` (split from the protected `admin.js`) | The editor moves to `assets/info-editor.js`; what stays starts it with Info's own functions and words. No visible change | `admin-info.spec.js`, unchanged |
| `commons/admin/index.html`, `commons/community/index.html` | Load the shared file or files | Same, and `community.spec.js`, unchanged |

## Code, applied with CC-8c
CC-8c ran beside other lanes, so its words are in a pack of its own (`strings/cc8.js`) and its made-up pages in a test file of their own (`protocols-backend.js`). Nothing is added to `strings/cats.js`, `strings/frm.js` or `backends.js`.

| File | Before | After | Proof | When |
|---|---|---|---|---|
| `commons/assets/api.js`, `jcSafeNext` | `tab=(reports\|cats\|log(&kind=incident)?)` | `tab=(reports\|cats\|protocols\|log(&kind=incident)?)`, so a link to the tab survives signing in | `home.spec.js` "jcSafeNext admits exactly the Cats links…" | Applied |
| 27 `index.html` pages, all but Organizer Tools' two | — | One line after `strings/blk.js`: `strings/cc8.js` | `strings-parity.spec.js` | Applied |
| `commons/admin/index.html`, `commons/admin/metrics/index.html` (**Organizer Tools**) | — | The same line | Same | Applied, after RB3-i (#278) |
| `commons/assets/app.css` (**shared CSS**), `commons/admin/admin.css` | `admin.css` has `.ci-pages{margin-top:12px}` with a comment | **No change after all.** Moved to `app.css`, a later rule there (`.bklist`, margin 0) beat it, and Info Pages lost the gap under Add a Page (security review of ffbe141e). Cats doesn't need it: its page layout gives 12 px. The three `.setrow b …` rules of `community.css` stay there too: Protocols shows names whole, with one rule in `cats.css` | The gap, measured in `admin-info.spec.js` and `cats.spec.js` | Not applied |
| `commons/admin/modules.js`, `LOG_KEYS` (**Organizer Tools**) | `cat_area_save: "y", cat_station_save: "y",` | the same, then `cat_protocol_save: "y", cat_protocol_hide: "y",` | `admin-info.spec.js`, the log test, two entries more | Applied, after RB3-i (#278) |

## Documents, applied with CC-8c
- `docs/plans/ROADMAP.md`: CC-8b and CC-8c in the "Planned" bullet of "Cats: Protocols section"; two low-priority issues (the open Cats page, the phone number in Arabic).
- `docs/architecture.md`: one [repo] line for the tab and the shared files. LAST VERIFIED stays: nothing live was re-read.

## `docs/plans/ROADMAP.md`, "Cats: Protocols section", new last bullet
> - **Planned 2026-12-30:** `docs/plans/CC-8-plan.md`: CC-8a database → CC-8b the Info reader and editor shared → CC-8c the tab. A coordinator's own number may be shown "if that person agreed" (Zeeshan 2026-12-30). c waits for zgauba/commons#270.

## `docs/plans/ROADMAP.md`, low-priority issues, new bullet
> - **Someone removed as a member, but whose account isn't deleted, can still read what every member reads** (found in CC-8a's security review, 2026-12-30; existing behaviour, not caused by it): the account stays a member account. Once Protocols is in use, this also covers phone numbers on the pages for everyone.

## `docs/plans/ROADMAP.md`, R8, new bullet
> - **Protocols in Jubail** (CC-8): after Cats is switched on and before residents are invited, enter the programme's pages, then open the "injured cat" page as a resident and try its button.

## `docs/plans/PARALLEL-lanes.md`, the batch that builds it
> | CC-8 | Protocols tab in Community Cats (`docs/plans/CC-8-plan.md`): a DB → b shared Info pieces → c the tab | `feat/cc8-*` | CC-8a: `20261230160000` (SQL slice `s91`); b and c: none (app only) |

## `docs/plans/LAUNCH-legal-help.md`
Replace H5's text, and add one Privacy Policy line with the next free number:
> | H5 | Cats | The Protocols tab: where it is, who reads which pages (everyone, or the programme only), the link on the report, sighting and incident forms; for coordinators, writing a page, who can read it, hiding it | CC-8c |

> | P<next> | Pages in Community Cats → Protocols can show a contact number the programme chose; a coordinator's own number is shown only with that person's agreement, and stays until the page is changed | CC-8 |

## `docs/architecture.md`, after CC-8a is live
- One line for the table `jc_cat_protocols` and its five functions, tagged [live], with the numbers read at the apply (migrations, checks, callable functions).
- After CC-8c: Cats' tabs gain Protocols; `assets/info-pages.js` and `assets/info-editor.js` are shared by The Community, Organizer Tools and Cats.

Not protected, changed by the slices themselves: `docs/design.md` (an entry for the shared Info list, page and editor, with CC-8b).
