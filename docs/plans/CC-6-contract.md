# CC-6 — contract: the cat programme's records go into Jubail
Status: 2026-12-31. Built and rehearsed on `feat/cc6-import`. **Nothing is live, pushed or merged.** The records stay in Zeeshan's private folder; this repo is public and holds only the import, its tests with made-up records, and docs. File format: `CC-6-import-format.md`.

## Zeeshan's words
- 2026-12-09: the real records go into `jubail`, never `e2e`; Cats stays off there until R8.
- 2026-12-31, on the three stations without a map pin: "I am waiting for the three station pins... right now, just have them marked in the water (on purpose) and mark them private... so its obvious for the coordinator to fix".

## What it is
| File | What it does |
|---|---|
| `ops/cats-import/cats-import.mjs` | Reads the CSV files from the private folder; `rehearse`, `load`, `undo`, `status` |
| `ops/cats-import/import.sql` | The checks, the load and the undo, as temporary functions that are gone afterwards. Uses the app's own `jc_clean_line` / `jc_clean_text` |
| `ops/cats-import/prove.sql` | Only on the copy: load, read back as a resident and as the programme, refuse a second load, undo, compare with before |
| `tests/sql/probes/cats_import_after.sql`, `ops/cats-import/cats-import.test.mjs` | The tests, with made-up records |

A script and not a migration, because a migration file would be public. So there is no history row, and `compare_live.sh` sees no difference: only rows are added.

**Not loaded:** volunteers (no emails or roles yet) and photos (below).

## Done when
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | 4 areas, 20 stations, 46 cats, 46 first status rows and 10 vet visits with 10 cat links load, in one transaction | `rehearse` with the real files: "proved" line | Pass, 2026-12-31 (copy, real files) |
| 2 | Bad files load nothing, and every problem in every file is listed at once | Probe CI02 (30 planted problems, all named, nothing loaded); unit test "bad files" | Pass, 2026-12-31 (copy, made-up files) |
| 3 | A number that isn't the agreed one, or a row that gets lost on the way, takes everything back | Probe CI03 | Pass, 2026-12-31 (copy, made-up files) |
| 4 | It can't go to `e2e`, to an unnamed community, where Cats is on, or in twice | Probe CI01, CI03; unit test "a careless command" | Pass, 2026-12-31 (copy, made-up files) |
| 5 | No resident-level read returns a private station: not its pin, landmark, note or id. A cat tells a resident its area, never its station | `prove.sql` with the real files, through every read function a resident may call; existing suite `s33` CS05, `s34` CR05 | Pass, 2026-12-31 (copy, real files) |
| 6 | Cats is still off in Jubail, as a new switch that is off; while it is off a resident's reads are refused | `prove.sql` with the real files | Pass, 2026-12-31 (copy, real files) |
| 7 | `e2e` and every other community are unchanged | `prove.sql`: fingerprint of all their cat rows and switches before and after, with the real files (`e2e` has no cats on the copy) and with a made-up neighbour that has some | Pass, 2026-12-31 (copy, real files) |
| 8 | Rows without an author read normally: no "former volunteer", no error | `prove.sql`: register, programme and activity as a coordinator | Pass, 2026-12-31 (copy, real files) |
| 9 | The admin log gets one line with numbers only | `prove.sql` | Pass, 2026-12-31 (copy, real files) |
| 10 | The undo puts everything back as it was, and removes nothing once the records were used | `prove.sql` with the real files; probe CI05 (eight kinds of later work), CI06 | Pass, 2026-12-31 (copy, real files) |
| 11 | The three stations without a pin have one in open water, apart from each other and from every station, are private, and say so at the start of their note | OpenStreetMap shapes and a satellite picture (below) | Pass, 2026-12-31 |
| 12 | `load` sends only what was rehearsed, unchanged | Unit test "load refuses records that were not rehearsed" | Pass, 2026-12-31 |
| 13 | No private data in the diff | Every name, old ID, landmark, note, story and exact coordinate of the private files searched for in the diff | Pass, 2026-12-31 |
| 14 | Live, after the load: Jubail's numbers equal row 1, the private ones private, Cats off, `e2e`'s numbers as before | `status`, before and after | Not yet: waits for the live load |

## The three stand-in pins
In open water beside the island, clearly apart from each other and from every real station. More than 200 m from every shore, mangrove, road, bridge and pier in OpenStreetMap; the satellite picture shows open water at all three. The numbers are only in the private file; the file before the change is saved beside it (`stations.original-2026-12-31.csv`).

What else uses a station's pin:
| Where | What the stand-in does |
|---|---|
| Residents: `jc_cat_places`, the only resident read with stations | Nothing: private stations are left out |
| The programme's map | The three dots are in the water, that's the point. The map opens a little wider to show them |
| The programme's list, sorted by distance, with Directions | Distance and directions lead to the water until the pin is moved. The note says so |
| Sightings logged at the station without their own pin | Drawn on the water until the pin is moved, then at the right spot |
| "Earlier places" of a station | Keeps the water spot after the move; only the programme sees it |

## The live load (only after Zeeshan's word)
From a checkout with this branch, `D` is the private folder. Rehearse again on the day: `load` refuses anything that changed since.
```bash
node ops/cats-import/cats-import.mjs rehearse --community jubail --from "$D" --expect 4,20,46,10 --sample   # copy only; --sample prints 3 cats and 3 stations as residents and the programme see them
node ops/cats-import/cats-import.mjs load     --community jubail --from "$D" --expect 4,20,46,10 --live
```
- `rehearse` runs on the Mac mini: take its lock first. The data is in a temporary folder there while it runs, deleted with the copy.
- Before the load, `tests/sql/compare_live.sh` must end in `COMPARISON PASS`: then live has the functions this was rehearsed with.
- The load gives up after 5 seconds of waiting or 7 in all, like a migration. It prints `status` before and after, also when it fails. After a dropped connection, `status` says whether it is in.
- A refusal from live is printed and may quote the files, and `--sample` prints private stations: don't paste either into this repo.

**Undo**, as long as Cats is off in Jubail and nobody has changed the records:
```bash
node ops/cats-import/cats-import.mjs undo --community jubail --live
```
It refuses, and removes nothing, once anything was added or changed: a moved pin, a photo, a visit. From then on mistakes are put right in the app. What it leaves: two lines with numbers in the admin log, and the hourly counts in `jc_snapshots`.

## Photos (worked out, none uploaded)
56 files for 43 cats, at most 2 a cat (the app allows 4); every file name matches an `old_id`; all under the 2 MB limit; no camera data found inside.
- **Through the app:** closed while Cats is off, and 20 a day for each person. It needs a coordinator with a Jubail account.
- **By script, as `e2e`'s 49 photos went in (2026-11-20; script not kept):** works while Cats is off. For each photo: re-encode to JPEG of at most 1280 px, strip its metadata and check that none is left; upload to the private bucket `pet-photos` as `jubail/c/<cat id>/<24 random hex>.jpg`; then one row in `jc_pet_photos` (`state = 'current'`, no author, `created_at` a second apart so `_1` comes first), only if the file has arrived with the right type. It needs the service key: typed in hidden, never saved, and only after checking the project is JubailCommons.
- **Look at every picture first.** Residents see them. One that shows a villa, a house number, a face or a number plate can give away a private station that the import itself hides.
- **After the photos the undo refuses.** Taking them out: delete the files through Storage, then their rows, then undo. The photo script has to come with that step.
- Residents can't open them until Cats is on: `jc_private.pet_photo_can_read` asks for the switch.

## Premortem
| What could go wrong | Answer |
|---|---|
| Private records end up in the public repo | The script refuses a folder inside the repo; row 13; test records are made up |
| The app's rules change and the import still has the old ones | Rehearsed on the day against the current migrations, with the app's own read functions |
| A coordinator doesn't notice a water pin and sends a volunteer there | Private, in the water, and the note's first words say it. Fix all three before volunteers get access |
| Someone is told a cat is vaccinated because of the import | No rabies entry is in the files, so no cat shows it |
| A story or coat gives a private place away in its own words | Read by eye, all of them, 2026-12-31: none does. Again if the files change |
| The undo removes someone's work | It refuses after any change (probe CI05) |
