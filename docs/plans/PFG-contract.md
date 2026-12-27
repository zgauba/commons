# PFG — contract
Status: agreed 2026-12-27 (Claude; intent check)
Plan: /plan-change in session, 2026-12-27. From the PRL review (`docs/qa/prl-review-2026-12-27.md`, finding 5). App only, no database change.

Zeeshan's words, 2026-12-27: "yes fix the gap and start planning", and on doing this and the light mode plan together: "Can we do both in parallel?" The gap, as described to him: a new-password form left open in one tab while someone else signs in would change the newcomer's password; the form should refuse to save.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | Person A opens their reset link and leaves Choose a New Password open. Person B signs in to Commons in another tab of the same browser. Someone taps save in A's tab: no password is changed, for A or B, and B stays signed in | Two-tab test in `account.spec.js`, EN and AR: no save request reaches the server and B's session is still there. Fails on today's code. Ran 2026-12-27: `account.spec.js` "a new-password form left open never saves…" EN, AR. Failed on the old code | Pass |
| 2 | They land on Reset Your Password with "Someone else has signed in here since you opened your reset link, so no password was changed. Request a new link here and open it in this browser.", in English or Arabic | Same test. Ran: the same test checks the screen and the words | Pass |
| 3 | From that message, A requests a new link, opens it, and saves a new password | Same test, carried through to the saved password. Ran: the same test goes on to save with a new link | Pass |
| 4 | If the sign-in can't be confirmed when they tap save (signed out in another tab, or its renewal fails), nothing is saved and a message says so | Test over both cases, EN and AR: no save request, a message on screen. Ran: "a new-password form saves nothing when the sign-in can't be confirmed" EN, AR; also too many tries and no connection | Pass |
| 5 | A normal reset still saves, including when the same person has signed in again in another tab, or the language was switched with the form open | Existing test "recovery link (same browser)…", plus a test for both cases. Ran: "recovery link (same browser)…" and "a new-password form still saves after the same person signs in again and the language is switched" EN, AR | Pass |
| 6 | The message looks like the other reset-link messages | Side-by-side pictures, EN and AR, in `docs/qa/pfg/`. `pfg-en.png`, `pfg-ar.png`, looked at: same box, only the words differ | Pass |
| 7 | Help still agrees with what the screen says, EN and AR | Search of `commons/help/content*.js`, recorded in the review. Searched: "If you forget your password" in `content-start.js` is still true, EN and AR; no other line | Pass |
| 8 | Nothing else changes | GitHub's full `e2e` and `e2e-webkit` runs on the PR. Ran at `da39801` (run 52135826560): `e2e` 2,082 passed, `e2e-webkit` 2,014 passed | Pass |
| 9 | Someone else's reset link, opened in another tab, never turns an open Commons tab into that person's Choose a New Password, and never re-ties a form already open for A: A's save is still refused | Three-tab test in `account.spec.js`, EN and AR. Fails on the code before this row. Ran: "another person's reset link never re-ties an open password form…" EN, AR. Failed on the code before this row | Pass |

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Message above the Reset form | `showErr("LINK_EXPIRED")` / `"LINK_UNCHECKED"` in `commons/account/account.js` | REUSE, with one new text |
| Error codes from the sign-in library | `authCode()` in `commons/account/account.js` | REUSE |

Screens to match: Reset Your Password with the new message → the same screen with the expired-link message: MATCH.
Cost: none.

Decided (Claude): refuse when they tap save, rather than closing the form the moment someone signs in: the check at save works even if the tab was asleep and missed the sign-in.
Decided (Claude): the ROADMAP edits agreed on 2026-12-27 go in this PR: this gap marked built, and "See Location" on the parcel card marked decided no.
Main risk: refusing a genuine reset. The form compares the person, not the session, so a renewed or repeated sign-in by the same person still saves (row 5).
Re-agreed 2026-12-27 (self): #9: added after the security review. Opening B's reset link turned A's waiting tab into B's password form with no name on it (there before this change), so A could still change B's password.
