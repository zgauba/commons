# CC-6: shared changes (lane rule: `docs/plans/PARALLEL-lanes.md`)
Status: all applied 2026-12-31: the app words went out with #288, the two documents change with this pull request. The same commit also brings other lines up to date that the day's live work changed (modules, codes and accounts, MCO, CMP-b). Contract: `docs/plans/CC-6-contract.md`.

## App: the admin log's words for the import (protected files)
Without this the log shows `cat_import` as it is. Only admins see it, so it isn't needed for the load. A small app change, to go with the next app pull request.

| File | Before | After |
|---|---|---|
| `commons/admin/modules.js`, `LOG_KEYS`, the CC-2 line | `cat_protocol_hide: "y",` | `cat_protocol_hide: "y", cat_import: "y", cat_import_undo: "y",` |
| `commons/assets/strings/admin.js`, English, after `adm_log_cat_station_save` | | `adm_log_cat_import: "Loaded the cat programme's records", adm_log_cat_import_undo: "Took the loaded cat records out again",` |
| The same, Arabic (draft) | | `adm_log_cat_import: "حمّل سجلات برنامج القطط", adm_log_cat_import_undo: "أزال سجلات القطط المحمّلة",` |

Proof: the admin log test, extended by one row.

## `docs/plans/ROADMAP.md`
- With the pull request: CC-6's import is built and rehearsed; the live load waits for Zeeshan's word.
- After the live load: ✓ CC-6 (areas, stations, cats, vet visits). New lines under Community Cats: photos of the 43 cats (`CC-6-contract.md`, "Photos"); volunteers, once there are emails and roles; **three stations have stand-in pins in the water: move them before volunteers get access.**
- With the pull request, new line under Community Cats: **the programme's data requirements against today's app.** After the CC-6 load: check each point of the draft list (kept with the private files) in the code, and file each real gap here. No building.
- R8, "Switch Cats on in Jubail": first check that no station's note still starts with "PLACEHOLDER PIN".

## `docs/architecture.md`
- With the pull request: `ops/cats-import/` in the list of tools: a one-time import by script, no migration.
- After the live load, `[live]`: Jubail's module `cats` exists, off; its numbers of areas, stations, cats and vet visits.
