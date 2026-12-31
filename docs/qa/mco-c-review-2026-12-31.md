# MCO-c review: the digest's links name their community (2026-12-31)

Contract: `docs/plans/MCO-c-contract.md`. Migration: `20270103110000_mcoc_digest_links.sql`. Sender: `jc-email-send`.
Two reviewer agents read the change. The security reviewer also ran `tests/email` (122 of 122). Neither touched a database or sent anything.

**Database review: 0 critical, 1 high (in a browser test, not in the SQL), 1 medium, 2 low. Security review: 0 critical and 0 high in security; the same broken browser test, 1 medium, 2 low.**

| # | From | Severity | Finding | What was done |
|---|---|---|---|---|
| 1 | Both | High | `email-page.spec.js` builds a digest without a community, so it would fail to load; this PR's GitHub run would not have shown it, because no app file changed | Fixed: it builds and reads the new links. The PR now changes an app file and browser tests, so GitHub runs them all |
| 2 | Security | Medium | A resident who first has to give a name or accept new terms lost what the link was about (a pet, a queue): the list of allowed ways back doesn't know the added name | Fixed in `api.js` (`jcHereSearch`): the name is left out of the way back; it is remembered by then. Tested for both prompts |
| 3 | Database, Security | Medium, Low | Row 2's browser test didn't exist yet | Written: every page a digest links to, for the super admin and for a resident |
| 4 | Database | Low | The contract names the wrong check for "two communities in one morning" | The check is now labelled G74, as the contract says |
| 5 | Database | Low | The undo note understated what the new sender does without the field | Said in the migration's header |
| 6 | Security | Low | Opening a footer link now remembers the community on that phone; before, the page stored nothing | Accepted: any link with a community does this, "Back to Commons" needs it, and the server still decides who is a member. The browser test checks that the reader's code is not kept |

Found beside the change, not part of it: `jc_digest_save` keeps one settings row per person, with the community it was first saved in. Each sign-in is its own person here, so the super admin's two sign-ins have a row each.

Known and unchanged: `admin/?tab=events` isn't an allowed way back after a prompt, with or without the name; it returns to Organizer Tools' first tab.

## Applied live, 2026-12-31
- Before anything: the digest on in 0 communities, 0 runs ever. The same after.
- The database first: `compare_live.sh` 2,494 the same, 26 known differences, 0 unexplained, before, after and with the undo.
- Then `jc-email-send`, version 5, 16:43 UTC, `verify_jwt` off: downloaded again, the same as the repository, 7 files. A call without the number gets 403.
- Tests: `REHEARSAL PASS` 9,986 checks; `tests/email` 122 of 122; the MCO-c browser tests 8 of 8 (both browsers).
- The app half (`api.js`) goes live with this PR. Until then the only effect would be a lost target after a prompt, and no digest is sent.

## Code review
0 critical, 0 high, 0 medium, 2 low, on `a0cd1d28`. The reviewer ran `digest.test.mjs` (17 of 17), not the browser or database suites.

| # | Severity | Finding | What was done |
|---|---|---|---|
| 7 | Low | Two checks in `s88` are both labelled G74, so a failure named G74 is ambiguous | Fixed: the new one is G74b |
| 8 | Low | The email size check measures the text without the community name, slightly less than what is sent | Fixed: the check now reads the email as it is sent, with a 31-character name |

**Found by GitHub's full run on `a0cd1d28`** (2 of 10 parts red, the same one test in both browsers): `email-page.spec.js`, "row 5", still expected the community in the page's address after a button was used. The page clears its whole address then, on purpose, and remembers the community on the phone. The test was wrong, not the page: corrected, and it now also checks that the community is remembered. Missed earlier because only part of that file was run locally; the whole file now passes, 45 of 45 in both browsers.

**Proof still owed by #294 (its row 5): done.** This PR's first run restored the packages saved on main and says "Need to get 0 B/21.9 MB of archives".

**After the first final check:** the test that opened every digest link in one go ran out of its 30 seconds in WebKit on GitHub (seen on zgauba/commons#298). It is now one test per four links. Reviewed on `77046d67`: 0 critical, 0 high, 0 medium, 1 low (the last page of three of the parts isn't checked for leaving the community used last alone; that check is added in zgauba/commons#300).

## Plan conformance
| Plan row | FOLLOWED / NOT FOLLOWED | Evidence |
|---|---|---|
| 1. Every link names the reader's community | FOLLOWED | `digest.ts`; `digest.test.mjs`, every kind, both languages, daily and weekly |
| 2. The super admin lands in the named community, a resident on the same page | FOLLOWED | `mco.spec.js`, "MCO-c" |
| 3. Emails otherwise word for word the same | FOLLOWED | `digest.test.mjs`; the expected texts are unchanged |
| 4. The sender gets the community from Commons; missing or malformed means no email | FOLLOWED | the migration; `digest.ts`; `run.ts`; `s88`; the malformed cases are in the "row 1" email test |
| 5. Nothing else changes in the database | FOLLOWED (results as recorded, not re-run by the reviewer) | one function replaced; the undo matches the earlier body |
| 6. The live sender is the repository's, the digest still off | FOLLOWED (as recorded) | the review, "Applied live" |
| 7. Database and security reviews before live | FOLLOWED (as recorded) | the review |
| Decided: Stop, Weekly and Language links name it too | FOLLOWED | `digest.ts`; `email-page.spec.js` |
| Decided: one database function also gives the community, live first | FOLLOWED | the migration; the review |

Beyond the contract: `jcHereSearch` in `commons/assets/api.js`, from security finding 2 (the way back after a name or terms prompt).

**Accepted, rows 5 and 6 (the live results):** Zeeshan, 2027-01-01: "Yes to all six" and "Merge", in answer to the list of the six pull requests that asked for it.

## Evaluator
### Evaluator — MCO-c, round 2 (final), 2026-12-31, HEAD 77046d67, contract 3acdfb98
Repo: (this branch's worktree)

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Every digest link, html and text, names the reader's community | PASS | `node --test tests/email/*.test.mjs` → tests 122, pass 122, fail 0, skipped 0. "MCO-c: every link names the reader's own community, once, and is otherwise the link it was" is in the output. I read the test: every entry in `KINDS`, en/ar, daily/weekly, two communities, html links equal to text links. My own script over the sample emails: 360 links, 0 without the name. |
| 2 | Super admin lands in the named community; a resident gets the same page | PASS | `npx playwright test specs/mco.spec.js -g "MCO-c" --workers=2` → 16 passed (Chromium and WebKit). GitHub run 53022352668, on this exact HEAD, shows the same 8 tests passing in both browsers. The last commit only splits one test into parts of four links: every link is still covered and no assertion is loosened. The named tests leave out the footer's `/email/` links. I checked those with a throwaway spec outside the repo: super admin with two sign-ins, the other community used last. Language, Weekly and Stop, and then "back to Commons", all opened in Jubail (2 passed, both browsers). |
| 3 | Emails otherwise word for word the same | PASS | Same 122/122 run, including "readers A, B and D, word for word" and the exact words of every kind in both languages. `tests/email/expected.mjs` is unchanged against main. The only loosening is the `unnamed()` helper, which removes just `community=testville` and its separator, as the contract allows. |
| 4 | Sender gets the community from Commons; missing or malformed means no email | PASS | `tests/sql/rehearse.sh` at this HEAD, on the throwaway copy → `REHEARSAL PASS`, 9986 checks, 99 test files. That includes `s88`. I read its assertions: G74 expects the `community` field, and G74b expects two readers from two communities in one morning, each with their own. In `tests/email`, a community that is undefined, "", "Jubail", "a b" or "x&id=1" is refused; `run.ts` then sends that reader nothing. |
| 5 | Nothing else changes in the database; live matches the repo; the undo is exact | HUMAN | **Proved:** `REHEARSAL PASS`, 9986 checks. By diff, `jc_digest_run_give` differs from its version in 20261229230000 only by `or replace` and `'community', r.community_id`. The undo's body is identical to the earlier one. Neither file has a grant, revoke, drop or alter. **Not run by me:** `compare_live.sh`, because it reads the live database. **Zeeshan must check:** its output shows 0 unexplained differences before the apply, after it, and with the undo. |
| 6 | The live sender is the repo's; the digest is off everywhere | HUMAN | Needs the live project. **Zeeshan must check:** the downloaded `jc-email-send` is the same as `supabase/commons/functions/`, and a read-only query shows the digest on in 0 communities. |
| 7 | Database and security reviews: nothing critical or high before live | PASS | I compared `docs/qa/mco-c-review-2026-12-31.md` with both reviewers' original reports. Database: "The migration and its undo have no Critical or High finding". Security: "Security Critical: none. Security High: none". Both raised one High in a browser test (`email-page.spec.js` would not load). It is fixed, and GitHub's full browser run is green on this HEAD. Session times: reviews finished 16:35 UTC, the live step started 16:42 UTC. Every other finding is fixed or has a written reason. |

PASS 5 · FAIL 0 · DEFERRED 0 · HUMAN 2 · CI-LATER 0 → NOT READY
Proofs run (each once): `node --test tests/email/*.test.mjs`; `npx playwright test specs/mco.spec.js -g "MCO-c" --workers=2`; `tests/sql/rehearse.sh` (on the Mac mini's temporary copy, never live); git diffs of the contract, tests, migration and undo. Extra checks of my own: the 360-link script, and the footer spec (its first start failed on my own config path before any test ran; I corrected that and ran it once).
CI checks read: run 53022352668, head sha = this HEAD, success. e2e, 4 shards: 734 + 734 + 734 + 733 passed. e2e-webkit, 6 shards: 474 + 474 + 474 + 474 + 473 + 473 passed. No failed, flaky or skipped counts in the logs. email-tests, run 53022352638, success on this HEAD. All other PR checks pass. No `.github/` change on the branch.
Contract history: added in 9bd73eed (75f233b5). Since then only Pass/Fail cells changed; no Check, Proof or row changed.
Intent check on record: PASS for 75f233b5 (MCO-c) and for c0835eda (CC-9a, also added by this branch).
Possible flakes: none
Re-agreed rows: none

What clears the two HUMAN rows: Zeeshan accepts rows 5 and 6 on output he has seen. The builder's recorded results are not evidence here. Row 4, HUMAN in round 1, is now proved.

Worth knowing: this branch still contains CC-9a (zgauba/commons#295, open), including its migration, so merging #296 merges that too. I did not judge CC-9a's contract. The latest evaluator verdict I found recorded for the CC-9 worktree is NOT READY, on a different contract hash (774292c5) and commit (8062de0e) from this branch.

The working tree was clean before and after. My scratch files are in (a temporary folder), and the rehearsal output is (a temporary folder)

Disputes: none
EVALUATOR: NOT READY head=77046d67cb89422c2986c5e7e5bf1b603dad2cb7 contract=3acdfb98

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=77046d67cb89422c2986c5e7e5bf1b603dad2cb7 contract=3acdfb98
CODE-REVIEW: critical=0 high=0 head=77046d67cb89422c2986c5e7e5bf1b603dad2cb7
