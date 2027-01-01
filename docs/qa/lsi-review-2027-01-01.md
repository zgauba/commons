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
