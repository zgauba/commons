# DIG-c2 — contract: the digest's box in "Stay in the loop"
Status: agreed 2026-12-31 (Claude; intent check)
Second part of DIG-c (`DIG-plan.md` section 9), on top of c1 (`DIG-c1-contract.md`). Next: c3 App Health. Help, Privacy and Terms wait for launch (`LAUNCH-legal-help.md`).
App only, no database change. **The digest stays off in every community, so nobody signing up sees the box until it is switched on.** Nothing here sends an email or switches anything on.

Zeeshan's words:
- 2026-12-31, agreed: "Stay in the loop" (sign-up) gets a box, not ticked. Ticking it offers Daily and Weekly, with Weekly already selected. The code is asked for there, and Later always works. Replaces the weekly-only box of 2026-12-17.
- 2026-12-17: "an optional step during sign up"; no box for an email that can't arrive yet.
- 2026-12-29: "as recommended", to: all sections ticked, shown before anything is sent; someone turning it on "sees seven ticked boxes, unticks Marketplace, then confirms" (`DIG-plan.md`, decision 5).
- 2026-12-26: "make sure we are clear in the notifications and digest section what we send out and when".

## Screens to match
| New | Must match | What is reused |
|---|---|---|
| The box, in the panel of "Stay in the loop", above Later | The tick box on the sign-up's first step | the same tick box style |
| Daily or Weekly, the language, the sections, the code | Email Digest (c1) | the same pieces and sentences, not copies |

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | While the community's digest is off, or its settings can't be read, the step is exactly as today | `digest-settings.spec.js`: off and server error; the existing sign-up specs unchanged and green | Pass, 2026-12-31: both browsers |
| 2 | Digest on: a box, **not ticked**, and nothing is saved or asked until it is ticked and **Email Me a Code** is pressed | Same spec: no call to the server but the read | Pass, 2026-12-31 |
| 3 | Ticked: Daily and Weekly with Weekly selected, the language with the app's selected, **every section offered, ticked, each of which can be switched off before the code is asked for** (the last one can't), when it comes, that nothing to say means no email, and that it can be changed in My Home → App → Notifications | Same spec, English and Arabic | Pass, 2026-12-31: both languages |
| 4 | **Email Me a Code** and the code work as on the Email Digest screen: every answer the server can give has the same sentence as there: on its way, sent, wait, limit, tomorrow morning or this morning, blocked, failed. A section switched off is what reaches the server | Same spec: every answer, the list read from the code as in c1 row 4, so a new answer without words fails here too; wrong code, right code; what is sent to the server compared, with Marketplace off | Pass, 2026-12-31: 7 answers; Marketplace off reached the server |
| 5 | **Later works at every moment**: box ticked, code waiting, code refused, a call that fails or never answers. A code still waiting can be entered later on the Email Digest screen, and the step says so | Same spec: each moment | Pass, 2026-12-31: after every answer, a failed call and one that never answers; Turn Off is waited for, 4 seconds at most |
| 6 | Once the email is on, the step says so with day, hours and masked address, and the button reads Continue. Unticking the box after a code was asked for, or once it is on, turns the email off | Same spec | Pass, 2026-12-31 |
| 7 | Turning on notifications in the same step doesn't lose the box, the choice or a typed code, and the other way round | Same spec, both orders | Pass, 2026-12-31: both orders |
| 8 | Small phones, Arabic, light and dark: nothing cut off, contrast right, every button on one line | Rows added to `theme-screens.js`; pictures at 390, 375 and 320 px | Pass, 2026-12-31: 4 rows in each sweep, 62 of 62; 24 pictures looked at |
| 9 | **Zeeshan has seen the pictures and said yes before it goes live** | Sheets in `docs/qa/dig-c2/`; Zeeshan's word, quoted in the review (HUMAN) | Pass, 2027-01-01: Zeeshan said yes, quoted in the review |
| 10 | The rest of sign-up and the app are as before | GitHub's `e2e` and `e2e-webkit` green on the PR | **Pass**: run 53008603081 on `bedca7ef`, all 10 parts |

Decided (Claude): **the language is asked here too**, because it was agreed on 2026-12-19 that it is asked when the email is turned on.
