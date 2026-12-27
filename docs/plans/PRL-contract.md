# PRL — contract
Status: agreed 2026-12-27 (Claude; intent check)
Plan: /plan-change in session, 2026-12-27. From the BLK review (`docs/qa/blk-review-2026-12-27.md`, finding 5). App only, no database change.

Zeeshan's words, 2026-12-27: "Yes", to "start the password-reset fix", described to him as: "If the server fails while someone opens a reset link, Commons tells them the link has expired, which isn't true."

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | Someone opens a good reset link and the server fails (any 500 to 599 answer), there's no connection, or it answers "too many tries" (429). They land on Reset Your Password with "We couldn't check your reset link just now. Wait a few minutes, then request a new one here and open it in this browser." It never says the link expired or was used | Test over 500, 502, 503, 504, 520, 599, no connection and 429, EN and AR; fails on today's code. Ran 2026-12-27: `account.spec.js` "a reset link the server can't check…" EN, AR (also a 599 that isn't JSON). Failed on the old code | Pass |
| 2 | The same message when Supabase itself sends them back with a server failure, a timeout or "too many tries" in the address, before the page is reached | Test over `server_error`, `temporarily_unavailable`, `request_timeout` and `over_request_rate_limit`, in the address's query and fragment; fails on today's code. Ran: "a failure Supabase sends back in the address…" EN, AR. Failed on the old code | Pass |
| 3 | From that message, requesting a new link works, and the new link opens Choose a New Password | Same test as row 1, carried through to the new password. Ran: the same test goes on to save the new password | Pass |
| 4 | A link that really has expired, was already used, or was opened in another browser still says so | Existing tests (`otp_expired` in the address, another browser), plus a server refusal (400, 403, 404). Ran: "a reset link the server refuses…" EN, AR; "expired reset link…"; "reset code opened in a browser that didn't request it…" | Pass |
| 5 | The message looks like today's expired-link message | Side-by-side pictures, EN and AR, in `docs/qa/prl/`. `prl-en.png`, `prl-ar.png`, looked at: same box, only the words differ | Pass |
| 6 | Help still agrees with what the screen says, EN and AR | Search of `commons/help/content*.js`, recorded in the review. Searched: `content-start.js` "Links expire after a while. Ask for a new one if yours has." still true, EN and AR; no other line | Pass |
| 7 | Nothing else changes | GitHub's full `e2e` and `e2e-webkit` runs on the PR. Ran at `871b15f` (run 52102377388): `e2e` 2,074 passed, `e2e-webkit` 2,006 passed | Pass |
| 8 | Someone already signed in opens a reset link that fails (server failure, refused, or not asked for in this browser): the message from rows 1 and 4, never Choose a New Password for the account that is signed in, and they stay signed in | Test over 500, 400 and a link this browser never asked for, with another person signed in, EN and AR; fails on today's code. Ran: "a failed reset link never opens the password form of whoever is signed in" EN, AR. Failed on the old code | Pass |

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Message above the Reset form | `showErr("LINK_EXPIRED")` in `commons/account/account.js` | REUSE, with one new text |
| Telling a server failure from a refusal | `jcUnreachable()` in `commons/assets/wait.js`; `authCode()` for 429 | REUSE |

Screens to match: Reset Your Password with the new message → the same screen with the expired-link message: MATCH.
Cost: none.

Decided (Claude): no Try Again button: the sign-in library discards its key to the link after any failure, so retrying the same link would always fail.
Checked in Supabase Auth's source (`internal/api/verify.go`, `external.go`), 2026-12-27: a failure while opening the link returns to the page as `error=` and `error_code=` in the query and the fragment.
Decided (Claude): a link that waits a long time keeps today's "Working…" line; the shared wait stays out of this fix.
Decided (Claude): "too many tries" gets the same message: that link can't be reused either, and today it also wrongly says expired.
Re-agreed 2026-12-27 (self): #8: added after both reviews. A failed link with someone signed in opened the password form for that person (there before this change); row 1 didn't hold for them either.
Correction 2026-12-27: the line kept while a link is checked reads "One moment…", not "Working…".
Main risk: calling a dead link "couldn't check". Only the failures in rows 1 and 2 get the new message; row 4 guards the rest.
