# DIG-c1 — contract: the digest's settings screen in My Home
Status: agreed 2026-12-31 (Claude; intent check)
First part of DIG-c (`DIG-plan.md` section 9). Next: c2 the box in "Stay in the loop", c3 App Health. Help, Privacy and Terms wait for launch (`LAUNCH-legal-help.md`).
App only: the database functions are live since DIG-a1, a4 and b3. **The digest stays off in every community, so residents see nothing new until it is switched on.** Nothing here sends an email or switches anything on.

Zeeshan's words:
- 2026-12-29: "maybe we give people the option of a daily digest or a weekly digest"; "shouldn't we randomly assign the day for the weekly to help spread things out?"; "as recommended" (all sections ticked, shown before anything is sent).
- 2026-12-26: "make sure we are clear in the notifications and digest section what we send out and when".
- 2026-12-19, agreed: the language is asked when the email is turned on, English or Arabic, preselected to the app's language, and can be changed there.

## Screens to match
| New | Must match | What is reused |
|---|---|---|
| Row "Email Digest" under the groups in My Home → App → Notifications | The App tab's rows | `jcSetRowHtml` |
| Its own screen, `#digest` | Notifications: heading, message line, panel | `head()`, `.panel`, `.help` |
| Daily or Weekly, and the language | Light or Dark's choice | the same pills |
| What's in it | The switches in a Notifications group | the same switch, no new style |
| Code box | The name box on the Account tab | the ordinary text field, and the screen's message line |

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | While the community's digest is off, nobody who has none sees the row, and `#digest` opens Notifications. Someone who still has one can always turn it off. If the settings can't be read, Notifications works as today | `digest-settings.spec.js`: off, off with a digest still on, server error | Pass, 2026-12-31: both browsers |
| 2 | Off: the screen says before anything is asked what can be in it, when it comes (Daily: every morning, Weekly: one morning a week on a day we give you, both between 09:00 and 12:00), that nothing to say means no email, and that urgent things, like a missing pet or a cancelled booking, come as phone notifications, not here | Same spec, English and Arabic, the exact sentences | Pass, 2026-12-31: both languages |
| 3 | Weekly is preselected, the language is the app's, and every section offered is ticked. The sections are the ones the server offers this person, named as in the email | Same spec: a resident and an organizer; the names compared with `digest.ts` | Pass, 2026-12-31: both languages, resident and organizer; follows the app's language until one is chosen |
| 4 | **Email Me a Code** saves the choice, then asks for a code. Every answer the server can give has its own sentence: on its way, sent, wait, limit, tomorrow morning or this morning, blocked, failed. The sentence for blocked is also true for someone whose address is fine but whose codes came back | Same spec: one case each, the list read from the code so a new answer without words fails | Pass, 2026-12-31: 7 answers, read from the newest definitions |
| 5 | The right code turns it on. A wrong one says how many tries are left; a used-up or old one offers a new code. Spaces and Arabic or Persian digits work | Same spec | Pass, 2026-12-31 |
| 6 | On: it says how often, the reader's weekday for Weekly, the hours, and the masked address; for Weekly also that on a morning when it can't be sent, it comes the next morning. Changing Daily or Weekly, language or a section saves at once and needs no new code. The last section can't be switched off: it says to turn the email off instead | Same spec, what is sent to the server compared | Pass, 2026-12-31 |
| 7 | Waiting for a place says it starts on the first morning there is room, also true for someone who gave a place up. Paused (came back, reported as spam, address changed) says why and the one thing to do | Same spec: each state | Pass, 2026-12-31: 4 states |
| 8 | **Turn Off** works in every state, at once, without a question, and the screen is back at Off | Same spec: each state | Pass, 2026-12-31: 6 states, and while switched off for the community |
| 9 | Coming back to the screen while a code is waiting shows the code box, not the start; a double tap asks once; a lost connection leaves the choice on the screen with a sentence | Same spec | Pass, 2026-12-31 |
| 10 | Small phones, Arabic, light and dark: nothing cut off, contrast right, every button on one line | Rows added to `theme-screens.js`, read by `a11y.spec.js` and `button-case.spec.js`; pictures at 390, 375 and 320 px | Pass, 2026-12-31: 5 rows in each sweep; 30 pictures looked at |
| 11 | **Zeeshan has seen the pictures and said yes before it goes live** | Sheets in `docs/qa/dig-c1/`; his word, quoted in the review (HUMAN) | Pass, 2027-01-01: Zeeshan said yes, quoted in the review |
| 12 | Notifications and the rest of the app are as before | GitHub's `e2e` and `e2e-webkit` green on the PR | **Pass**: run 53023097462 on `7802811e`, all 10 parts |

Decided (Claude): **the screen is called "Email Digest"**, not "Weekly Email" as in the plan, because it can be daily.
Decided (Claude): **"This week's comes on Wednesday" is replaced by a general sentence** (row 6): the server tries once more the next morning, but doesn't tell the app that it moved, and naming the day would need a database change.
Not here: the email's link "Choose What's In It" opens Notifications, one tap from this screen. Pointing it at `#digest` means deploying the sender; it goes with the next sender change.
Decided (Claude): **Turn Off asks nothing**: turning it on again takes a minute.
