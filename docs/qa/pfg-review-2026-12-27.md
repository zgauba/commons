# PFG — review, 2026-12-27

What changed: Choose a New Password saves only for the person whose reset link opened it, and one person's reset link no longer opens that
form in other tabs. `commons/account/account.js`, `commons/assets/strings.js`, tests in `account.spec.js`.

## Checks run
| Check | Result |
|---|---|
| New refusal tests on the old code | Failed, as they should, EN and AR |
| The three-tab test (row 9) on the code before that fix | Failed, as it should, EN and AR |
| `account.spec.js`, Chromium, on the final code | 68 passed |
| Full suites, GitHub run 52135826560 at `da39801` | Chromium 2,082 passed, WebKit 2,014 passed, none failed |

## Pictures (row 6)
`docs/qa/pfg/pfg-en.png`, `pfg-ar.png`: today's expired message beside the new one. Looked at: same box and layout, only the words differ.

## Help pages (row 7)
Searched `commons/help/content*.js`, EN and AR, for reset links and passwords. `content-start.js`, "If you forget your password": open the
link in the same browser, ask for a new one if it has expired, choose a new password. Still true. No Help line quotes the new message. No change.

## Findings
Security and code review, first round, at `743b314`: 0 critical, 0 high.

| # | From | Severity | Finding | Disposition |
|---|---|---|---|---|
| 1 | Code | Medium | No test for "too many tries" or no connection when saving | Fixed: both added to the row 4 test |
| 2 | Security | Low (there before) | A reset link opened in one tab turned other open account tabs into that person's password form, unnamed | Fixed: the listener is removed; contract row 9 |
| 3 | Security | Low | No test for another person's reset link reaching an open form | Fixed: row 9's test |
| 4 | Security | Low | The expired message says "request a new one here" on a screen with no email box | Fixed: it now shows on Reset Your Password |
| 5 | Security, code | Low (there before) | Someone signing in during the save request itself is replaced by the person saving | Accepted: one network round trip on a shared browser; no password goes to the wrong person, and closing it means replacing the library's save |
| 6 | Code | Low | A garbled renewal answer reads as "expired" | Accepted: nothing is saved and a new link works |
| 7 | Code | Low | The signed-out step also passes on the old code | Accepted: it guards the new check |
| 8 | Code, second round | Low (same end result before) | After "too many tries" on an expired sign-in, a second tap says the link expired | Accepted: nothing is saved and a new link works |

Second round, both reviewers, at `da39801`: security 0 critical, 0 high, 0 medium, 1 low (#5, accepted); code 0 critical, 0 high, 0 medium,
1 low (#8, accepted). Findings 1 to 4 confirmed closed.

## Plan conformance
| Plan row | Plan said | Verdict | Evidence |
|---|---|---|---|
| 1 | No password changed, B stays signed in | FOLLOWED | `account.js:413-421`; two-tab test |
| 2 | Reset Your Password with the new message | FOLLOWED | `account.js:418-419`; `strings.js:324`, `:638` |
| 3 | A new link works | FOLLOWED | same test |
| 4 | Unconfirmed sign-in saves nothing and says so | FOLLOWED | `account.js:416-420`; four cases, EN and AR |
| 5 | A normal reset still saves | FOLLOWED | `account.js:505-509`; two tests |
| 6 | Looks like the other messages | FOLLOWED | the two pictures |
| 7 | Help agrees | FOLLOWED | above |
| 8 | Nothing else changes | FOLLOWED | GitHub run 52135826560 |
| 9 | Another person's link never opens or re-ties a form | FOLLOWED | `account.js:506-508`; three-tab test |
| Prior art | REUSE `showErr`, `authCode` | FOLLOWED | `account.js:415-423` |
| Screens to match | The expired-link screen | FOLLOWED | same view |

No duplicates of shared code. Contract changes since the first commit: proofs filled, and row 9 added with its `Re-agreed` line.

## Evaluator
### Round 1 (final), HEAD 11ebbd1, contract 8a5e91f3
| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | A's open form, B signs in in another tab, save: nothing changed, B stays signed in | PASS | Named tests, EN and AR; zero saves from both tabs. Fails on `origin/main`'s app, EN and AR |
| 2 | Lands on Reset Your Password with the agreed words | PASS | Same test, plus its own pictures: EN word for word |
| 3 | A requests a new link, opens it, saves | PASS | Same test: exactly one save |
| 4 | Sign-in can't be confirmed: nothing saved, a message says so | PASS | Signed out, 400, 429 and offline, EN and AR. Offline replaces the library's answer rather than cutting the network |
| 5 | A normal reset still saves | PASS | Both named tests |
| 6 | Looks like the other reset-link messages | PASS | Its own four pictures: same box, colour, position and button |
| 7 | Help agrees, EN and AR | PASS | Its own search; `content-start.js` lines 59 and 139 |
| 8 | Nothing else changes | PASS | Run 52135826560 at `da39801`: 2,082 and 2,014 passed; only two `docs/` files differ since |
| 9 | Someone else's link never opens or re-ties a form | PASS | Three-tab test, EN and AR. Fails on the app at `743b314`, at the waiting-tab check; that run stops there, so it doesn't separately show the re-tie half failing |

PASS 9 · FAIL 0 · DEFERRED 0 · HUMAN 0 · CI-LATER 0 → READY
Re-agreed rows: #9 tighter (self). Disputes: none. Possible flakes: none.

## Merge evidence
TIER: 3
EVALUATOR: READY head=11ebbd169408c01652aa9a19db9f762e7db20334 contract=8a5e91f3
CODE-REVIEW: critical=0 high=0 head=da39801aa6248d78ba55b11865d93877de6c75cc
