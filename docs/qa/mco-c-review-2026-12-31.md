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

## Evaluator
### Evaluator — MCO-c, round 1 (final), 2026-12-31, HEAD 61f6fdc5, contract 3acdfb98

The brief did not name the branch. I took it from PR #296 and the checkout, which agree: `feat/mco-c-digest-links`, base `origin/main` 3395e33c. The working tree was clean before and after.

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Every digest link, html and text, names the reader's community | PASS | `node --test tests/email/*.test.mjs` → "tests 122, pass 122, fail 0, skipped 0"; "MCO-c: every link names the reader's own community, once, and is otherwise the link it was" is in the output. I read the test: every entry in `KINDS`, en/ar, daily/weekly, two communities, html links equal to text links. My own script built all the sample emails and checked every `href` and URL: 360 links, 0 without the name. |
| 2 | Super admin lands in the named community; a resident gets the same page | PASS | Read from GitHub, not run here (the brief's limit). Run 53004090836, head sha = this HEAD, success. In `mco.spec.js` both row 2 tests ("every page a digest links to opens in the community the link names, also when the other one was used last" and "a resident gets the same page as without the name") passed in Chromium (e2e shard 4) and WebKit (e2e-webkit shard 5). Config has `retries: 0`; no failed or flaky test in the log. The tests build their links from the real `digest.ts`. They leave out the footer's `/email/` links; `email-page.spec.js` covers those for the remembered community (45 passes across both browsers), but not with a super admin's two sign-ins. |
| 3 | Emails otherwise word for word the same | PASS | Same 122/122 run. `tests/email/expected.mjs` is unchanged against main. The only loosening is the `unnamed()` helper, which removes exactly `community=testville` and its separator, as the contract allows. |
| 4 | Sender gets the community from Commons; missing or malformed means no email | HUMAN | **Email half proved:** the "row 1" test in `tests/email` rejects a community that is undefined, "", "Jubail", "a b" or "x&id=1"; `run.ts` then sends that reader nothing. **`s88` half not run by me:** it needs the rehearsal on the shared Mac mini, which the brief ruled out. `--here` can't work: I found no Postgres 17 server or Docker on this Mac. By reading, G74b tests two communities in one morning and G74 expects the field. **To check:** `tests/sql/rehearse.sh` at this HEAD ends in `REHEARSAL PASS`. |
| 5 | Nothing else changes in the database; live matches the repo; the undo is exact | HUMAN | Needs the live database and the Mac mini. **By reading:** `jc_digest_run_give` differs from its previous version only by `'community', r.community_id` (plus `or replace`); name, parameters and security settings are the same; the undo's body is identical to the previous version; the migration has no grant, drop or alter. **To check:** `REHEARSAL PASS` with at least 9,986 checks at this HEAD, and `compare_live.sh` with 0 unexplained. |
| 6 | The live sender is the repo's; the digest is off everywhere | HUMAN | Needs the live project. **To check:** download `jc-email-send` and compare it with `supabase/commons/functions/`; a read-only query shows the digest on in 0 communities and 0 runs. |
| 7 | Database and security reviews: nothing critical or high before live | PASS | I compared `docs/qa/mco-c-review-2026-12-31.md` with both reviewers' original reports; it matches. Database: "The migration and its undo have no Critical or High finding". Security: "Security Critical: none. Security High: none". Both raised one High outside the SQL and sender: `email-page.spec.js` would not load. It was fixed, and that file passes on this HEAD. Session tool-call times show reviews done 16:35 UTC, fix 16:39, live apply from 16:42. Every other finding is fixed or has a written reason. Neither reviewer re-reviewed after the fix; the recorded code review of this HEAD is 0 critical / 0 high. |

PASS 4 · FAIL 0 · DEFERRED 0 · HUMAN 3 · CI-LATER 0 → NOT READY

Proofs run (each once): `node --test tests/email/*.test.mjs`; a link check over the sample emails; git diffs of the contract, tests, migration and undo
CI checks read: e2e, 4 shards, 733 + 733 + 733 + 732 passed; e2e-webkit, 6 shards, 473 passed each; both in run 53004090836, no failed, flaky or skipped tests reported. email-tests, run 53004090910, success. All on this HEAD. No `.github/` change on the branch.
Contract history: added in 9bd73eed (75f233b5). Since then only the Pass/Fail cells changed; no Check, Proof or row changed.
Intent check on record: PASS for 75f233b5 (MCO-c) and for c0835eda (CC-9a, also added by this branch).
Possible flakes: none
Re-agreed rows: none
Disputes: none

What clears the HUMAN rows: Zeeshan accepts rows 4, 5 and 6 on output he has seen. The builder's recorded results are not evidence here. The last commit also relabelled an `s88` check (G74 → G74b), so the rehearsal output should be from this HEAD.

Worth knowing:
- This branch contains all of CC-9a (zgauba/commons#295, still open), including its migration. Merging #296 merges CC-9a too. I did not judge CC-9a's contract. The evaluator verdict I found for it is NOT READY (head 1997abcd, 16:42 UTC).

(Word for word, except the local path. Its verdict line is under "Merge evidence".)

**Rows 4, 5 and 6 wait for Zeeshan:** the evaluator may not read the live database. Run by the builder on this very commit afterwards: `tests/sql/rehearse.sh`, REHEARSAL PASS, 9,986 checks; `compare_live.sh`, 2,494 the same, 26 known differences, 0 unexplained. Row 6's readings are under "Applied live" above.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=61f6fdc56375fd787f670b5d2c978f8d7570ce9c contract=3acdfb98
CODE-REVIEW: critical=0 high=0 head=61f6fdc56375fd787f670b5d2c978f8d7570ce9c
