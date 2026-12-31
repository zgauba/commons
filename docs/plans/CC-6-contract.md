# CC-6 — contract: the cat programme's records go into Jubail
Status: 2026-12-31. Built and rehearsed on `feat/cc6-import`, and **the records were loaded into live Jubail the same day** (rows 14 and 15). Cats is on there since, on Zeeshan's word. The records stay in Zeeshan's private folder; this repo is public and holds only the import, its tests with made-up records, and docs. File format: `CC-6-import-format.md`.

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

**Separate work, after the load:** the programme's own list of data requirements against today's app. Each gap is checked in the code first, and the real ones go into `docs/plans/ROADMAP.md` under Community Cats; nothing is built for it here. Tracked as a ROADMAP line in `CC-6-shared-changes.md`.

**Decided (Claude), for Zeeshan to overrule:** the author on imported vet visits is `the programme's records`. His prompt suggested "Imported from the programme's records", but the app puts "by" in front of the name, so that would read "by Imported from the programme's records". Now it reads "by the programme's records".

## Done when
Rows 1 to 10 are from the last run, 2026-12-31, on the SQL in the same commit as this table, after the author text changed: real files pass, made-up files pass (53 checks), the whole suite beside each (9669 checks).

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | 4 areas, 20 stations (4 of them private), 46 cats, 46 first status rows and 10 vet visits with 10 cat links load, in one transaction. Cat numbers follow the order of the file; station numbers are as given | `rehearse` with the real files: "proved" line; numbers: probe CI04; private stations: the first `sample` line, and `prove.sql` compares each with the file | Pass, 2026-12-31 (copy, real files) |
| 2 | Bad files load nothing, and every problem in every file is listed at once | Probe CI02 (30 planted problems, all named, nothing loaded); unit test "bad files" | Pass, 2026-12-31 (copy, made-up files) |
| 3 | A number that isn't the agreed one, or a row that gets lost on the way, takes everything back | Probe CI03 | Pass, 2026-12-31 (copy, made-up files) |
| 4 | It can't go to `e2e`, to an unnamed community, where Cats is on, or in twice | Probe CI01, CI03; unit test "a careless command" | Pass, 2026-12-31 (copy, made-up files) |
| 5 | No resident-level read returns a private station: not its pin, landmark, note or id. A cat tells a resident its area, never its station | `prove.sql` with the real files, through every read function a resident may call; existing suite `s33` CS05, `s34` CR05 | Pass, 2026-12-31 (copy, real files) |
| 6 | Cats is still off in Jubail, as a new switch that is off; while it is off a resident's reads are refused | `prove.sql` with the real files | Pass, 2026-12-31 (copy, real files) |
| 7 | `e2e` and every other community are unchanged | `prove.sql`: fingerprint of all their cat rows and switches before and after, with the real files (`e2e` has no cats on the copy) and with a made-up neighbour that has some | Pass, 2026-12-31 (copy, real files) |
| 8 | Rows without an account behind them read normally: no "former volunteer", no error. Every imported vet visit has the author text `the programme's records`, exactly | `prove.sql`: register, programme and activity as a coordinator | Pass, 2026-12-31 (copy, real files) |
| 9 | The admin log gets one line with numbers only | `prove.sql` | Pass, 2026-12-31 (copy, real files) |
| 10 | The undo puts everything back as it was, and removes nothing once the records were used | `prove.sql` with the real files; probe CI05 (eight kinds of later work), CI06 | Pass, 2026-12-31 (copy, real files) |
| 11 | The three stations without a pin have one in open water, apart from each other and from every station, are private, and say so at the start of their note | OpenStreetMap shapes and a satellite picture (below) | Pass, 2026-12-31 |
| 12 | `load` sends only what was rehearsed, unchanged | Unit test "load refuses records that were not rehearsed" | Pass, 2026-12-31 |
| 13 | No private data in the diff | Every name, old ID, landmark, note, story and exact coordinate of the private files searched for in the diff | Pass, 2026-12-31 |
| 14 | Live, after the load: Jubail has 4 areas, 20 stations, 46 cats and 10 vet visits, `private_stations` is 4 (as in the file), Cats is off, and `e2e`'s numbers are as before | `status`, before and after | Pass 2026-12-31, 10:06: all as listed, plus 46 status rows and 10 cat links; `e2e` the same before and after. Cats was switched on in Jubail straight afterwards, on Zeeshan's word, so the undo no longer runs |
| 15 | Before the load, Zeeshan has been shown the final rehearsal's numbers plus 3 cats and 3 stations (one of them private, with a stand-in pin), the same ones as the programme and as a resident sees them, and gave the word after that | One line under "Shown, then the word" below: date and time shown, date and time of the word, no private values | Pass 2026-12-31: see "Shown, then the word" |

Re-agreed 2026-12-31 (self): #1: names the 4 private stations and how cats and stations are numbered; asks for more than the first version.
Re-agreed 2026-12-31 (self): #8: also asks for the exact author text on imported vet visits.
Re-agreed 2026-12-31 (self): #14: the numbers are written out. "The private ones private" became `private_stations` is 4; which four was proved on the copy (row 5), and `load` sends only what was rehearsed (row 12).
These lines were written after the evaluator's round 1, which found the changes without them.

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

## The live load (only after Zeeshan has seen the sample and then gives the word)
**The condition:** nobody runs `load` until row 15 is met. Zeeshan sees the sample by running `rehearse … --sample` in their own terminal. A word given before that doesn't count. If the files or `import.sql` change afterwards, they are shown it again.

**Shown, then the word:** Shown 2026-12-31, about 09:56, in the private session chat (numbers and sample) instead of in their own terminal. Word 2026-12-31, before 10:06.

From a checkout with this branch, `D` is the private folder. Rehearse again on the day: `load` refuses anything that changed since.
```bash
node ops/cats-import/cats-import.mjs rehearse --community jubail --from "$D" --expect 4,20,46,10 --sample   # copy only; --sample prints 3 cats and 3 stations as residents and the programme see them
node ops/cats-import/cats-import.mjs load     --community jubail --from "$D" --expect 4,20,46,10 --live
```
- `rehearse` runs on the Mac mini: take its lock first. The data is in a temporary folder there while it runs, deleted with the copy.
- Before the load, `tests/sql/compare_live.sh` must end in `COMPARISON PASS`: then live has the functions this was rehearsed with.
- The load gives up after 5 seconds of waiting or 7 in all, like a migration. It prints `status` before and after, also when it fails. After a dropped connection, `status` says whether it is in.
- A refusal, from live or from a rehearsal, is printed and may quote the files, and `--sample` prints private stations: don't paste either into this repo.

**Still to be confirmed at that moment:**
- Row 15: Zeeshan has seen the numbers and the sample, with the stand-in pins in, and gave the word after that.
- `compare_live.sh` says `COMPARISON PASS`, and today's `rehearse` ends in `IMPORT REHEARSAL PASS`.
- `status` shows Jubail with 0 everywhere. Note `e2e`'s numbers.

**What `load` says when it worked:** `before:`, the numbers, `loaded. after:`, the numbers again, exit code 0. Jubail is then `areas 4, stations 20, private_stations 4, cats 46, status_log 46, vet_visits 10, vet_cats 10, cats_switch {"enabled": false}`; `e2e` is as before, unless a tester changed something.

**If it breaks off, or the answer gets lost:** don't run `load` again yet. It is one transaction, so either all of it is in or nothing is, and the database ends it after 7 seconds.
1. Wait a minute, then run `status`. If `status` can't connect, nothing is known yet: try again until it does.
2. Jubail shows the numbers above: **it is loaded**, whatever the error said. Done.
3. Jubail shows 0 everywhere and `cats_switch` as in the `before:` lines (null today): **it is not loaded.** Read the error, then run `load` again; after three tries stop and find the cause.
4. Anything else: stop, neither load nor undo. The import can't leave this, so something else changed it.

A second `load` by mistake is refused with `ALREADY_LOADED` and changes nothing; its `NOT done, or not sure` is then about the second try only.

**Undo** deletes live records, so it needs Zeeshan's word too, given for the undo itself. It works as long as Cats is off in Jubail and nobody has changed the records:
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

## Tests that could assume Jubail has no cats
None does. `build_dryrun.sh` refuses to build the suite if a test file names `jubail`. The rollback file that names it, `20261221140000_hdr_a_place.down.sql`, only takes `brand.place` off the community. The suite runs on the copy, never on live, and `compare_live.sh` compares structure, not rows. The browser tests use a stand-in backend; the one smoke test on live is run by hand and uses only `e2e`.

## Premortem
| What could go wrong | Answer |
|---|---|
| Private records end up in the public repo | The script refuses a folder inside the repo; row 13; test records are made up |
| The app's rules change and the import still has the old ones | Rehearsed on the day against the current migrations, with the app's own read functions |
| A coordinator doesn't notice a water pin and sends a volunteer there | Private, in the water, and the note's first words say it. Fix all three before volunteers get access |
| Someone is told a cat is vaccinated because of the import | No rabies entry is in the files, so no cat shows it |
| A story or coat gives a private place away in its own words | Read by eye, all of them, 2026-12-31: none does. Again if the files change |
| The undo removes someone's work | It refuses after any change (probe CI05) |
