# PFG — review, 2026-12-27

What changed: Choose a New Password saves only for the person whose reset link opened it, and one person's reset link no longer opens that
form in other tabs. `commons/account/account.js`, `commons/assets/strings.js`, tests in `account.spec.js`.

## Checks run
| Check | Result |
|---|---|
| New refusal tests on the old code | Failed, as they should, EN and AR |
| The three-tab test (row 9) on the code before that fix | Failed, as it should, EN and AR |
| `account.spec.js`, Chromium, on the final code | 68 passed |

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
