# RHC — contract
Status: agreed 2026-12-27 (Claude; intent check)
Plan: /plan-change in session, 2026-12-27. ROADMAP "Must be done before launch, found on Zeeshan's phone 2026-12-26". No change to the live database or the app.

Zeeshan's words: 2026-12-26 "yes on both fixes"; "yes start round A in the new session"; 2026-12-27 "start round A".

Tried first (2026-12-27): a temporary Postgres 17 on the Mac mini, built from this repo's 94 migrations plus stand-ins for Supabase's own parts, passed the whole suite: 2,035 + 2,254 = 4,289 checks, the same as live.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | One command builds a separate copy of the database, applies the migrations being tested, runs the whole SQL suite on it and says pass or fail. With nothing new to test it passes at least 4,289 checks, the live count on 2026-12-27 | Run it; its output saved in `docs/qa/rhc/` | |
| 2 | A rehearsal never touches the live database: it opens no connection to it and can run while residents use Commons | The command run with the Supabase login and network address made unavailable to it still passes; a check that the script names no live address | |
| 3 | The copy holds no resident data: it is built from the repo's own files and the test suite's made-up people, never from a backup or a live read of rows | Accounts, homes and pets in the copy are counted before the suite: 0 | |
| 4 | It fails when it should: a migration with an error, a function left open to signed-out visitors, and a wrong test result each end in a clear failure naming the problem, never a pass. A part that stops early or reports nothing is also a failure | A self-test that plants each one | |
| 5 | The copy behaves like live: a read-only comparison of every Commons table, column, constraint, index, trigger, access rule, function (body, settings and who may call it) and scheduled job finds no difference, or lists each one with its reason. Reading live this way holds up nobody's sign-in | The comparison run against live; its output saved in `docs/qa/rhc/`; a planted difference is caught | |
| 6 | The old way is shut: a rehearsal file sent to the live database stops at its first line, before it changes or locks anything, and says which command to use | Run once against live: the refusal, with the same counts before and after | |
| 7 | After a migration goes live, it is checked with row 5's comparison instead of running the suite on live again. The written steps say so, and say that a live apply gives up after 5 seconds of waiting for a lock rather than holding up sign-ins | The steps in `docs/rehearsals.md`; the comparison run as they say | |
| 8 | The whole rehearsal takes about a minute, with the suite split into independent parts that run side by side, each in its own database. Every check still runs: the parts add up to the full count, and each test file is in exactly one part | Timed run on the Mac mini; a check that the parts cover every test file once | |
| 9 | It leaves nothing behind on the Mac mini and doesn't disturb the nightly backup: only a temporary folder is used, no network port is opened, and it is removed after a pass, a failure or an interruption | Folder and process lists before and after each of the three; the backup's files and schedule unchanged | |

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Temporary Postgres 17, socket only, deleted afterwards | `ops/backup/restore-rehearsal.sh` | REUSE the approach; its stand-ins only load data, so the tests need fuller ones: NEW |
| Building the suite | `tests/sql/build_dryrun.sh --part 1\|2` | REUSE, extended to more parts |
| Before and after probes, `--residents` | `tests/sql/probes/` | REUSE: they run on the copy too |

No screen changes. Help pages: none, residents see nothing of this.
Cost: none. No third Supabase project (the free plan allows two, both used).

Decided (Claude): the Mac mini, because Postgres 17 is already there and it keeps the load off the laptop. The same command runs on any Mac that has Postgres 17.
Decided (Claude): built from the repo's migrations, not a backup: no resident data leaves the live database, and it proves the migrations can rebuild it.
Decided (Claude): changes to `docs/architecture.md` and `docs/plans/ROADMAP.md` are written up in `docs/plans/RHC-shared-changes.md`, as the lane rule asks.

## Main risks
| Risk | Answer |
|---|---|
| The copy passes something live would refuse, because the stand-ins differ | Same Postgres major version, the tests run as an ordinary role like live's rather than an all-powerful one, and row 5 compares the two. What stays different (real scheduled runs, real web calls, encrypted secrets) is listed in `docs/rehearsals.md` |
| Live is changed by hand and the copy no longer matches | Row 5, run before and after every live apply |
| Residents' real rows break a migration that passes on an empty copy | The probes run with made-up residents; a migration that changes existing rows still needs its own before and after probe, which the steps say |
