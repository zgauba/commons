# LSI review: a listing's notification opens the listing after sign-in (2027-01-01)

Scope: `git diff origin/main...c6472d60`. Tier 2, with a security review on top because it widens where sign-in may return to.
`code-reviewer`: approve, 0 critical, 0 high, 0 medium, 3 low. `security-reviewer`: no findings. Contract rows 1 to 3 and the Prior art line: FOLLOWED; row 4 is GitHub's.
Tests: on the old code, Chromium failed exactly the two changed tests and passed the rest. The local WebKit run is no evidence (the Mac was overloaded, many time-outs); the local run with the fix was stopped for the same reason. GitHub's runs are the proof.

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | Low | A listing's address with `&tab=borrow` still loses the listing when a name or consent is asked | **Accepted**: notifications carry no tab; as before |
| 2 | Low | No test drives someone from a listing through joining | **Accepted**: the contract's proof is the allowed list |
| 3 | Low | The id pattern is written out once more | **Accepted**: like the lines next to it; merging them changes lines in a protected file |

## Second review: the listing page without a home (`git diff origin/main...05356eac`)
Why: the evaluator's round 1 found that somebody who has just joined, so without a home, met "Claim your home first" with no button. Now: the shared sentence and Claim My Home, and back to the listing after claiming and pinning. Pictures looked at, 320 px: `lsi/lsi-en.png`, `lsi/lsi-ar.png`; the same piece as the Marketplace list without a home.
`code-reviewer`: approve, 0 critical, 0 high, 1 medium, 2 low. Every plan row FOLLOWED; row 4 is GitHub's.
Local tests: Marketplace and Borrow, 97 passed, 1 failed in WebKit ("a listing's page: who to message…", the Tab key to the Report button). It fails on plain `main` on this Mac too (2 of 2), so not from this change; probably macOS's keyboard setting (not proved). GitHub's WebKit run is the proof.

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 4 | Medium | The pull request's text still has the old row 2 and "No screen changes" | **Fixed** in the text |
| 5 | Low | A claim that waits for an admin's or a household's yes ends on My Home, not on the listing | **Accepted**: the Check says "after claiming and pinning"; the other sections do the same |
| 6 | Low | `marketplace.js` repeats the two lines of `jcNoHomeHtml` with another address | **Accepted**: an option there changes lines of a protected file; The Community does it the same way |

## NTK, after its merge (#304, `76df27af`), rows 17 and 18 of `NTK-contract.md`
- commons.ae serves the five changed files, identical to the merge.
- `jc-push-send` version 11, deployed 2027-01-01 06:31 UTC: read back, both files identical to the merge; a call without the nonce gets 403. Before the deploy, live was identical to the version being replaced.
- `compare_live.sh` after the merge, 2027-01-01: PASS, 2546 items the same, 0 unexplained.
- No job error since. **Still open:** the first run with something to send, and row 18 (the first finished day's count against a count by hand).

## Evaluator
**Round 1 (final), HEAD 14e18210, contract d80ac94d:** rows 1, 3, 4 PASS; row 2 FAIL: after joining, somebody without a home met "Claim your home first" with no button. Fixed in the code, see the second review. `EVALUATOR: NOT READY head=14e1821012cc7a3e7a9ff29c58a68f15d5d647bd contract=d80ac94d`

**Round 2 (final), HEAD b1eb282f, contract 3ca88db2:**

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Signed out, a tap on a listing notification asks to sign in, then opens the listing | PASS | 8 passed in Chromium and WebKit; the test now requires the listing |
| 2 | After joining, back to the listing's link; without a home, Claim My Home; after claiming and pinning, that listing opens | HUMAN | Weaker re-agreement: the new row lets them land on Claim My Home first. New proof: PASS, both browsers, pictures opened. `NO_HOME` is a real database rule |
| 3 | Nothing else gets in | PASS | Refused examples all end on the Commons home; the pattern is anchored at both ends |
| 4 | Everything else still works | PASS | CI run 53108036965 on `05356eac`: `e2e` 3084 passed, `e2e-webkit` 2991 passed; none failed, flaky or skipped |

PASS 3 · FAIL 0 · HUMAN 1. Row 2 is Zeeshan's: asked "is it right that someone without a home must claim one before seeing a listing?", answered "Yes" (2027-01-01).

## Merge evidence
TIER: 2
EVALUATOR: NOT READY head=b1eb282f3af36c9e08ab7b128cd9097a1251caff contract=3ca88db2
CODE-REVIEW: critical=0 high=0 head=05356eac537906257a2f60a04f30a1b82aee2ae5
