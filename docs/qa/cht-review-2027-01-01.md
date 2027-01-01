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

## Evaluator
Round 1 (interim), HEAD `cd0a6edc`, contract `0e169bd3`: NOT READY. Every local proof it ran passed: `cats.spec.js` 310 passed in both browsers, its own rehearsal with its own undo probe 10123 checks, its own search for the texts (none of 381 sentences in the branch). "I found no fault in the code."

| Row | Verdict | Why | Since |
|---|---|---|---|
| 1, 2, 3, 5, 8 | PASS | | |
| 4, 6, 6a, 7 | FAIL | The wording changed between the contract's first commit and its second, 80 seconds later and before any code, without a `Re-agreed` line | The line is now in the contract. The proofs themselves passed |
| 6b (and the live half of 7) | HUMAN | Needs a read of the live database | Read back by the builder, see "Live" |
| Intent check | FAIL | The recorded PASS is for the second version; the first was told FIX | Can't be changed afterwards: for Zeeshan to accept |

No final round: what is left is Zeeshan's to accept, not a proof the evaluator can run.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=cd0a6edc3f906e804ea5fd6bf7616d5378a1c959 contract=0e169bd3
CODE-REVIEW: critical=0 high=0 head=d70184f5c0300deb38237f64f358f06b78ed7e8a
