# H26 — contract
Status: agreed 2026-12-17 (Claude; intent check)
Plan: /plan-change in session, 2026-12-17 (lane H26, batch 2, `docs/plans/PARALLEL-lanes.md`; source ROADMAP R7
"Halloween 2026 as a past event in Jubail", Zeeshan 2026-12-16: "I want them to [show] in the Jubail community in Commons")

## What is already live (read-only queries, 2026-12-17)
The S2 migration (`20261103180000_s2_events.sql`, section 6) already seeded the event and its totals: `jubail` /
`halloween-2026`, `status = archived`, `kind = homes`, 0 `jc_event_entries`, and a `jc_event_stats` row
(`source = manual`) holding every total from `halloween-2026-final.md`. What is wrong with it today:

| Gap | Live value | Effect on the numbers screen |
|---|---|---|
| look | `plain` | no 🎃 on the Past card, no Halloween colours, "done by the end" instead of "out of treats by the end" |
| `title_ar` | null | English title in Arabic |
| `payload_schema` | values only, no labels | headings "Treats" / "Handout" / "Entrance" and answers "Non food", "Self serve" in both languages |
| traffic totals | stored in `snapshot.legacy.traffic`, never rendered | 355 visitors, 4,947 map loads, peak 175 not shown anywhere |

Who sees it today: nobody. Jubail's Events module is off (`jc_events_list` / `jc_event_get` raise `MODULE_OFF`) and
Jubail has 0 accounts. Residents see the Past card once Events is switched on for Jubail at launch. The e2e stubs show
it through an H26 fixture that copies the live row's shape.

## The change
1. Migration `20261217120000_h26_halloween_past.sql` (data only, JubailCommons): on the one row `jubail` /
   `halloween-2026`, set `look = 'halloween'`, `title_ar = 'الهالوين 2026'`, and `payload_schema` = the same three
   questions and values with the Halloween template's EN + AR labels (as `admin.js` `HALLOWEEN`). Raises if it does
   not update exactly one row. The event's `jc_event_stats` snapshot gains three totals from the record and loses
   nothing: `by_village` + `bada-al-jubail: 0`, `by_type` + `apartment: 0`, `legacy` + `non_food_offered: 22` (the
   teal-pumpkin count). Every existing key and value stays as it is. No function, grant or table change.
2. `commons/events/events.js` stats view: the "villages" big number counts villages with at least one home (a 0 bar
   no longer counts as a village); a teal-pumpkin line under the treats answers when `legacy.non_food_offered`
   exists; when `stats.legacy.traffic` exists, an "On the Night" section with three big numbers (visitors, map loads,
   visitors in the busiest hour + the hour); when `legacy.entries_total` exists, a "Sign-ups" section with three big
   numbers (sign-ups, removed, most homes on the map at once) and the sign-up window line from
   `legacy.signup_window`. New keys only in `commons/assets/strings/h26.js` (EN + AR).
3. Tests: SQL slice `tests/sql/s61_h26_halloween_past.test.sql`; e2e `tests/e2e/specs/h26.spec.js` using an H26
   fixture added inside the H26 block of `tests/e2e/specs/backends.js`.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | After the live apply, the `jubail` event `halloween-2026` has `look = halloween`, `title_ar = الهالوين 2026`, `status = archived`, `kind = homes`, and EN + AR labels on all three questions (treats, handout, entrance) with values unchanged; its `jc_event_stats` snapshot equals the snapshot before the apply plus exactly three keys (`by_village.bada-al-jubail = 0`, `by_type.apartment = 0`, `legacy.non_food_offered = 22`) and nothing else changed (homes 124, done 33, villages Souk 44 / Nad Al Dhabi 31 / Seef 26 / Ain Al Maha 21 / Marfaa 2 / Bada 0, villa 96 / townhouse 28 / apartment 0, candy 102 / both 19 / non-food 3, door 86 / self-serve 38, front 111 / garden 8 / both 5, entries 127 / removed 3 / peak snapshot 128, sign-up window 2026-10-04 to 2026-10-31, traffic 355 visitors / 4,947 map loads / 175 at 17:00, source `manual`); every other `jc_events` row and every community's `modules` are unchanged; the live migration history count equals the number of files in `supabase/commons/migrations/` and includes `20261217120000` | Live SELECTs before and after apply: the row; the snapshot after, with the three new keys removed (`#-` on each path), equals the snapshot before; `md5` of all other `jc_events` rows and of every community's `modules` before vs after; migration count vs file count, recorded in the PR; same assertions in SQL slice s61 under `tests/sql/build_dryrun.sh` || Pending integration (live apply by the main session). Rehearsal: probe H26P01–P06 PASS in the rolled-back paste (1436 + 1955 checks); without the migration H26P01 FAILS |
| 2 | An event with no Commons sign-ups renders: for a Jubail member with Events switched on (inside a rolled-back transaction), `jc_events_list` returns `halloween-2026` as archived with `homes_in = 124` and `look = halloween`, and `jc_event_get` returns `stats.homes = 124`, `mine = null`, `entries = null`, without error | SQL slice s61 (dry run, rolls back; builds its own test account) || PASS (rehearsal): probe H26P07 (real community, Events on in the paste) + s61 H01–H03 (own community) |
| 3 | Events → Past shows the card "🎃 Halloween 2026" with "31 Oct · 124 homes in" and "See the numbers ›", in Halloween colours, and no "you took part" (no home signed up) | e2e `h26.spec.js` against the H26 fixture || PASS: h26.spec.js "H26 row 3" (local, mobile) |
| 4 | Tapping the card opens The Numbers in English, with every total from the season record: big numbers 124 homes · 5 villages · 33 out of treats by the end; Participation by Village with six villages by name (Souk Al Jubail 44, Nad Al Dhabi 31, Seef Al Jubail 26, Ain Al Maha 21, Marfaa Al Jubail 2, Bada Al Jubail 0); By Home Type Villa 96 / Townhouse 28 / Apartment 0; "What will you hand out?" Candy only 102 / Both — candy and non-food 19 / Non-food treats only (allergy-friendly) 3, and the line "22 homes offered non-food treats (teal pumpkin)"; "On the night, treats are…" Handed out in person 86 / Self-serve — left out for visitors 38; "Kids should come to…" Front gate 111 / Garden gate (park side) 8 / Both gates 5; an "On the Night" section with 355 visitors, 4,947 map loads and 175 in the busiest hour (17:00); a "Sign-ups" section with 127 sign-ups, 3 removed and 128 most homes on the map at once, and the line "Sign-ups 4 Oct – 31 Oct"; and the "Hand-recorded from the original Halloween site." note | e2e `h26.spec.js` (EN) || PASS: h26.spec.js "H26 row 4" |
| 5 | The same screen in Arabic (RTL) shows the Arabic title, Arabic question and answer labels, Arabic village names (including Bada Al Jubail 0), Apartment 0 in Arabic, the Arabic teal-pumpkin line and the Arabic On the Night and Sign-ups words, with the same numbers, and none of the English question or answer words | e2e `h26.spec.js` (AR) || PASS: h26.spec.js "H26 row 5" |
| 6 | Unchanged elsewhere: an archived event without `legacy.traffic` (the existing stub's numbers screen) shows no On the Night section, no Sign-ups section, no teal-pumpkin line and no sign-up window line, and its villages big number still equals its number of villages (3); the existing Events, looks/pins, events audit and admin events specs pass unchanged | e2e `h26.spec.js` (negative case) + `events.spec.js`, `looks-pins.spec.js`, `events-audit.spec.js`, `admin-events-chips.spec.js`, `admin.spec.js` run locally; full suite in CI || PASS: h26.spec.js "H26 row 6"; events, looks-pins, events-audit, admin-events-chips, admin, strings-parity 221/221 locally; full suite: CI |
| 7 | The new numbers screen looks like the existing numbers screen (same big-number row, bar lists, headings and spacing; On the Night uses the same big-number row), EN and AR side by side | `/shot` screenshots: H26 numbers screen next to the existing archived-event numbers screen from `events.spec.js`, EN + AR || PASS: docs/qa/h26/h26-numbers-{new,reference}-{en,ar}.png, compared in docs/qa/h26-review-2026-12-17.md |
| 8 | Totals only: the migration writes no `jc_event_entries`, `jc_homes`, account or log rows, and the event's snapshot holds only aggregate keys (`homes`, `done`, `by_village`, `by_type`, `supply`, `payload`, `legacy`; `legacy` only `entries_total`, `removed`, `peak_snapshot_homes`, `signup_window`, `traffic`, `non_food_offered`, `source`) — no unit number, pin, name or token | SQL slice s61 (key allow-list + row counts of those tables before vs after the migration) + database review of the migration || PASS (rehearsal): probe H26P05 (allow-list + row counts) + s61 H05; security review 0 C / 0 H |
| 9 | The migration goes live only through `/db-rehearse`: the whole SQL suite plus s61 runs in a transaction that always rolls back and passes; straight after the rehearsal a live SELECT shows nothing persisted (`halloween-2026` still `look = plain`, `title_ar` null, its snapshot `md5` unchanged, no history row `20261217120000`); a database review and a security review of the migration are saved under `docs/qa/` (`h26-database-review-<date>.md`, `h26-security-review-<date>.md`) with 0 critical / 0 high open, before the live apply at integration | `tests/sql/build_dryrun.sh` output (check count, rolled back) + the post-rehearsal live SELECT recorded in the PR + the two review files on the branch, dated before the apply || PASS up to the apply: rehearsal ALL_TESTS_PASSED 1436 + 1955; nothing persisted (live SELECT after, in h26-database-review); database + security reviews saved, 0 C / 0 H. The apply itself: at integration |

Decided (Claude): no new import: the totals were already imported by S2 from `halloween-2026-final.md`, and the live
snapshot matches that file number for number (re-read 2026-12-17). The migration only adds the three totals the
seed left out (Bada 0, apartment 0, teal pumpkin 22); re-writing the rest would only risk drift.
Decided (Claude): every total in `halloween-2026-final.md` appears on the numbers screen (intent check FIX, round 1):
the zero rows (Bada Al Jubail 0, Apartment 0) as bars, the teal-pumpkin 22 as its own line, and 127 / 3 / 128 in a
Sign-ups section labelled so they do not read as a rival to "124 homes". The hourly series stays out: it is a series,
not a total.
Decided (Claude): the busiest hour shows as "17:00" (stored value), not "5 PM": `en-GB` time style as the rest of the app.
Decided (Claude): Events stays off for Jubail; turning it on is the launch step, not this lane. Until then the proof of
what residents will see is the SQL slice (Events switched on inside a rolled-back transaction) plus the e2e fixture.
Decided (Claude): the On the Night section is generic (`legacy.traffic` present → shown) rather than keyed to this slug,
so a future hand-recorded baseline gets it for free and nothing slug-specific lands in the app.
Decided (Claude): the ROADMAP line "Commons never read them" is wrong (S2 seeded them); the correction is a shared
change (`H26-shared-changes.md`), not edited in this lane.

Agreed 2026-12-17 (Claude; intent check PASS, contract 769eed74, session cdbb2242-f3a2-4a46-ae48-8e42684ed294, round 3 of 3).
Re-agreed 2026-12-17 (self): #1, #2, #8: the suite's rule (`tests/sql/01_fixtures.sql`: a slice never reads or writes a
real community, and `build_dryrun.sh` refuses files that name one) means the real row is checked by two probes run
around the migration in the same rolled-back paste (`tests/sql/probes/h26_before.sql` + `h26_after.sql`, named community
nowhere), and s61 checks the same read paths and the key allow-list on its own community. Same assertions, nothing
dropped; the database review asked for this split (M2). Equivalent or tighter.
Re-agreed 2026-12-17 (self): #1: Pass/Fail is "pending integration": live applies happen at integration, one lane at a
time, by the main session (`docs/plans/PARALLEL-lanes.md`). The live SELECTs named in the Proof run then.
