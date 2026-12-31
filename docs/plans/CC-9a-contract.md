# CC-9a — contract: microchip and Security's reference, the database part
Status: agreed 2026-12-31 (Claude; intent check)
Plan: `/plan-change` in session, 2026-12-31. Part a of two: a the database (this file), b the screens (`CC-9b-contract.md`, live only after Zeeshan has seen pictures).

Zeeshan's words:
- 2026-12-31, on the cat team's ID proposal (`ROADMAP.md`, "CC-9"): "Yes".

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | Every cat already on file reads "Not scanned", with no number, and nothing else about any cat or station changes | `s99` H01, H02; live, a hash of every column the two tables had before (all cats, all stations, every community) is the same right before and right after the apply; after it, every cat is Not scanned with no number and no station has a reference | Pass, 2026-12-31: 88 cats and 40 stations, both hashes the same before and after; 0 cats not at the default, 0 references |
| 2 | A coordinator or community admin can set a cat to Not scanned, No chip found or Chipped. A number can be added only to a Chipped cat, and Chipped works without one. Spaces, dashes, dots and small letters are tidied, Arabic digits become ordinary ones. Changing away from Chipped removes the number. A page opened before the change saves a cat as before and leaves its chip alone | `s99` H03, H04 | Pass |
| 3 | Anything else is refused and nothing is saved: another status, a number on a cat that isn't Chipped, fewer than 9 or more than 15 characters, anything but letters and digits, dashes alone | `s99` H05 to H07 | Pass |
| 4 | Residents never receive the status, the number or Security's reference. Volunteers receive the status, and the number is not in anything the server sends them. Coordinators and community admins receive both. Only coordinators and community admins can write | `s99` H08 to H12d: every Cats function that gives a resident or a volunteer data is called as each of them; of all functions in the database only the four in this change name the new columns, none returns, selects or turns into JSON a whole cat or station row, and nobody can read the two tables directly | Pass |
| 5 | A station can hold Security's reference, up to 40 characters, optional. The whole cat team reads it, only coordinators and community admins write it, and residents still see the public station without it | `s99` H13 to H16 | Pass |
| 6 | The organizer log says which field was changed, never the number or the reference. Merging two records and undoing it changes neither record's chip | `s99` H17 to H20 | Pass |
| 7 | Nothing that works today breaks: no function's name, parameters or permissions change, all earlier checks still pass, and live is the same as the repository before and after | `tests/sql/rehearse.sh` ends in `REHEARSAL PASS` with at least 9860 checks plus `s99`'s; `00_grants` unchanged; `tests/sql/compare_live.sh` passes before and after the apply | Pass, 2026-12-31: REHEARSAL PASS, 9,984 checks; live comparison 2,487 the same before and 2,494 after, 0 unexplained both times |
| 8 | The undo works: after it, the database is exactly as it was | The migration then its undo on the copy, compared with a copy without either | Pass, 2026-12-31: 2,487 the same, 0 unexplained |
| 9 | A database review and a security review of this migration find nothing critical and nothing high, before it is applied live; every other finding is fixed or has a written reason | `docs/qa/cc-9a-review-2026-12-31.md` holds both reports and what was done with each finding | Pass, 2026-12-31: 0 critical, 0 high in both; 10 findings, each fixed or accepted with a reason |

Decided (Claude): **volunteers see the status, not the number.** The 2026-11-17 decision kept chip numbers to coordinators, and showing more later is easy while taking it back isn't. Asked in the briefing of 2026-12-31 with this recommendation, not answered yet.
Decided (Claude): **nobody is stopped from giving two cats the same number.** It usually means one cat is on file twice, and the coordinator has to be able to save it before merging the two.
Decided (Claude): **9 to 15 letters and digits.** Today's chips have 15 digits, older ones 9 or 10 characters.
Decided (Claude): **a merge doesn't copy the chip.** The merged record keeps it and a coordinator can still open it, as with the other fields.
Decided (Claude): `jc_cat_json`, which residents' lists use too, isn't changed: the new fields are added only in the cat team's list.

**What could go wrong:** a chip number reaching residents or volunteers (row 4 looks at every function that hands out cat data) · an old page wiping the new fields (row 2) · a slow change holding up the app (two small tables, 5-second limit).
**Privacy:** a chip number belongs to a cat, not a person, but a registered chip can lead to an owner, so it stays with coordinators. Line for the Privacy Policy: `LAUNCH-legal-help.md`.
