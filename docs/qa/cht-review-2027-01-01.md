# CHT review: "Commons How To" in Community Cats (2027-01-01)

Tier 3 (migration). Scope: `git diff origin/main...HEAD`, contract `docs/plans/CHT-contract.md`.
Reviewers: `database-reviewer`, `security-reviewer` and `code-reviewer`. All: safe to apply / approve. Critical 0, High 0.

## Tests
- SQL on the copy: 10123 checks, `REHEARSAL PASS`. Undo, then the earlier suite: `REHEARSAL PASS`.
- Six faults planted in the migration, each caught: defaults added over existing pages (H21), hidden pages not counted (H22), only new communities (H08), residents told (H17), own pages not counted (H23), runs on any section's switch (H25).
- Browser, local, both projects: the Protocols tests pass. Full suite: GitHub.
- Pictures, looked at: `docs/qa/cht/`, list, page and Edit Pages, EN and AR.

## Findings
| # | By | Severity | Finding | Disposition |
|---|---|---|---|---|
| 1 | database | Medium | No test for a programme with only its own pages | **Fixed**: H23, fault planted |
| 2 | database | Low | The defaults had no limit of 30 | **Fixed**: `sort` 1 to 30, H24 |
| 3 | database | Low | The defaults accept text the editor would refuse | **Fixed** in the private load script: every text goes through `jc_info_text` |
| 4 | database, security | Low | The trigger ran on every section's switch, the Bookings off switch included | **Fixed**: only when Cats goes on, H25 |
| 5 | security | Low | Not tested through the app's own switch | **Fixed**: H26, H27 |
| 6 | security | Low | CC-8a's undo must come after this one's | **Fixed**: said in the undo file |
| 7 | code | Low | An attribute nothing reads | **Fixed**: removed |
| 8 | code | Low | The migration's header was out of date | **Fixed** |
| 9 | code | Low | An untouched default page says "Updated … by the Cats coordinators" | **Deferred**: ROADMAP, Cats playbook |

## Live (2027-01-01)
Before the apply: 2506 items the same, 0 unexplained. After: 2526, 0 unexplained. The texts: a trial that undid itself, then the load. Read back: defaults, `jubail` and `e2e`, six each, word for word the private file.
Supabase's security advice: the same 5 kinds as before. The new table is listed as "RLS enabled, no policy", which is meant: no client may read it.
