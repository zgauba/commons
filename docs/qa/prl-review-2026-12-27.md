# PRL — review, 2026-12-27

What changed: a password-reset link the server couldn't check no longer reads as expired, and a failed link never opens
Choose a New Password for whoever is signed in. `commons/account/account.js`, `commons/assets/strings.js`, tests in `account.spec.js`.

## Checks run
| Check | Result |
|---|---|
| New tests on the old code | Failed, as they should (both failure tests, and the signed-in test, EN and AR) |
| `account.spec.js` + `blk-wait.spec.js`, Chromium, at `81a498f` | 121 passed |
| Reset tests, Chromium, at `871b15f` | 15 passed |
| Full suites, GitHub run 52102377388 at `871b15f` | Chromium 2,074 passed, WebKit 2,006 passed, none failed |

## Pictures (row 5)
`docs/qa/prl/prl-en.png`, `prl-ar.png`: today's expired message beside the new one. Looked at: same box and layout, only the words differ.

## Help pages (row 6)
Searched `commons/help/content*.js`, EN and AR, for reset links and expiry. `content-start.js`, "If you forget your password": "Links expire
after a while. Ask for a new one if yours has." It still agrees. No Help line quotes either message. No change.

## Findings
| # | From | Severity | Finding | Disposition |
|---|---|---|---|---|
| 1 | Security, code | Medium (there before) | A failed link with someone signed in opened the password form for that person | Fixed: only an accepted link opens it; contract row 8; both reviewers rechecked |
| 2 | Code | Low | The "refused" test could pass without reaching the server | Fixed: it counts the exchanges |
| 3 | Code | Low | The zero count for a link never asked for can't fail | Accepted: the screen check in the same step covers it |
| 4 | Security | Low | A made-up address can choose which of two fixed messages shows | Accepted: built-in text only, no session changes |
| 5 | Security | Low (there before) | A new-password form left open isn't tied to the person it opened for | Deferred: ROADMAP, under PRL |
| 6 | Security | Low (there before, not verified) | The "too many tries" answer on Reset might differ for addresses with an account | Deferred: to be checked against Supabase |

Totals at `871b15f`: security 0 critical, 0 high, 0 medium, 3 low; code 0 critical, 0 high, 0 medium, 1 low.

## Plan conformance
| Plan row | Plan said | Verdict | Evidence |
|---|---|---|---|
| 1 | Server failure, offline, 429: "couldn't check" | FOLLOWED | `account.js:492-510`; test `:435` |
| 2 | The same when it comes back in the address | FOLLOWED | `account.js:13-14,519`; test `:495` |
| 3 | A new link works | FOLLOWED | test `:435` |
| 4 | Really expired links still say so | FOLLOWED | tests `:366`, `:400`, `:460` |
| 5 | Looks like the expired message | FOLLOWED | the two pictures |
| 6 | Help agrees | FOLLOWED | above |
| 7 | Nothing else changes | FOLLOWED | GitHub run 52102377388 |
| 8 | A failed link leaves a signed-in person alone | FOLLOWED | `account.js:500-504`; test `:474` |
| Prior art | REUSE `showErr`, `jcUnreachable`, `authCode` | FOLLOWED | `account.js:492-495,510,519` |
| Screens to match | The expired-link screen | FOLLOWED | same view |

No duplicates of shared code. Contract changes since the first commit: additions only.

## Also recorded here
NTF-b row 12 (zgauba/commons#232, a borrow request on Zeeshan's phone): waived by Zeeshan 2026-12-27, because notifications using the same
method were already checked on his phone. Automated tests cover its text and link.

## Evaluator
### Round 1 (final), HEAD a911adf, contract 69da8e61
| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Server failure, offline or 429: "couldn't check", never "expired" | PASS | Reset tests, Chromium + WebKit: 24 passed. Fails on `origin/main`'s app code, EN and AR |
| 2 | The same when Supabase returns the failure in the address | PASS | Four cases as `?` and `#`, both engines. Fails on `origin/main`'s app code |
| 3 | A new link works from there | PASS | Same test: new link, password saved, lands on `/commons/` |
| 4 | Expired, used or other-browser links still say so | PASS | `:460`, `:400`, `:366`, both engines |
| 5 | Looks like the expired-link message | PASS | The committed pictures and four of its own; the Arabic text is one line shorter |
| 6 | Help still agrees | PASS | Its own search, EN and AR |
| 7 | Nothing else changes | PASS | Run 52102377388 at `871b15f`: 2,074 + 2,006 passed, none failed, flaky or skipped; only `docs/` changed since |
| 8 | A failed link leaves a signed-in person alone | PASS | `:474`, both engines. Fails on `origin/main`'s app code at the 500 step; the later steps were not separately shown failing there |

PASS 8 · FAIL 0 · DEFERRED 0 · HUMAN 0 · CI-LATER 0 → READY
Re-agreed rows: #8 tighter (self). Disputes: none.

## Merge evidence
TIER: 3
EVALUATOR: READY head=a911adf363b586736980d7c5fa94cfaf42594931 contract=69da8e61
CODE-REVIEW: critical=0 high=0 head=871b15f531a3a51c01a967c0b515278cb535e0b7
