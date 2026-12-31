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
