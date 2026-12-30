# CC-8: shared changes (rule: `docs/plans/PARALLEL-lanes.md`)
Status: the documents part is applied with CC-8a, 2026-12-30 (Zeeshan, question box: "Yes, apply them (Recommended)"). The code for CC-8c isn't, and the line on `architecture.md` after CC-8c isn't either.

## Code, applied with CC-8b
| File | Change | Proof |
|---|---|---|
| `commons/admin/info.js` (split from the protected `admin.js`) | The editor moves to `assets/info-editor.js`; what stays starts it with Info's own functions and words. No visible change | `admin-info.spec.js`, unchanged |
| `commons/admin/index.html`, `commons/community/index.html` | Load the shared file or files | Same, and `community.spec.js`, unchanged |

## Code, applied with CC-8c
| File | Before | After | Proof |
|---|---|---|---|
| `commons/assets/api.js`, `jcSafeNext` | `tab=(reports\|cats\|log(&kind=incident)?)` | `tab=(reports\|cats\|protocols\|log(&kind=incident)?)`, so a link to the tab survives signing in | `home.spec.js` "jcSafeNext admits exactly the Cats links…", one more admitted |
| `commons/assets/app.css` | The three `.setrow b …` rules move here from `community.css` (a long name ends in "…" and its label stays in view) and are deleted there. They are narrowed to rows with a `.nm` name, so no other settings row changes; `.ci-pages` moves from `admin.css`. Moved here from CC-8b on 2026-12-30: nothing needs it before Cats draws the list. Done after RB3-h1, from what `community.css` then holds | `community.spec.js` "a long Info title ends in …" |
| `commons/assets/strings/cats.js` | — | A marked `CC-8` block at the end of the English and of the Arabic object: tab name, labels, "Who can read this page?", the reminder about phone numbers (exact words in the plan, row 8), the forms' line, errors, two log names (`adm_log_cat_protocol_save`, `_hide`). No existing line changes | `strings-parity.spec.js` |
| `commons/assets/strings/frm.js` | — | Two empty lines (resident, coordinator), both languages | `frm-empty.spec.js` |
| `commons/admin/modules.js`, `LOG_KEYS` | `cat_area_save: "y", cat_station_save: "y",` | the same, then `cat_protocol_save: "y", cat_protocol_hide: "y",` | One line in `admin-info.spec.js`'s log test |
| `tests/e2e/specs/backends.js` | — | A marked `CC-8` block: made-up pages and the five functions | The Cats tests |

If CC-8c runs beside other lanes, its words go in a pack of its own instead (`strings/cc8.js`, loaded by every page).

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
