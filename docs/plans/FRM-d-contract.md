# FRM-d — contract
Status: agreed 2026-12-23 (Claude; intent check)
Plan: `docs/plans/FRM-plan.md` ("FRM-d plan"), /plan-change in session, 2026-12-23

Scope tier: **screen logic** (Commons home For You only; client data already read; no schema, no RPC, no migration,
no cost). Reserved migration version `20261224110000` and SQL slice `s74` stay unused.

Asked: Zeeshan 2026-12-23, question box, hand-off answer "'Start here' cards (Recommended)": "No extra sign-up step.
The Commons home shows 'Start here' To-do cards in For You (pin your home, see this week's events) that leave once
done or dismissed. Less friction; reuses the For You card."

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | A member whose account joined 14 days ago or less, in a community with Events on, opens the Commons home and sees in For You one "Start Here" card: kicker "Start Here", title "See What's On", one line "Events coming up, and how your home signs up.", linking to the Events page (`events/`); a Dismiss button sits beside the link, never inside it. In Arabic the same card shows the AR strings, mirrored | new cases in `tests/e2e/specs/fym.spec.js` (stubbed `jc_me_get` with `account.joined_at` = 3 days ago), EN and AR: kicker, title, line, `href`, the button outside the `a.fy` | |
| 2 | A member whose home has no pin (`home.pin_set_at` empty) sees a "Start Here" card "Put Your Home on the Map" linking to My Home's pin screen with a return to the Commons home (`home/?view=pin&next=..%2F`); after saving the pin they land on the Commons home and the card is gone. A pinned home never shows this card, at any account age | `fym.spec.js` with `MEMBER_NO_PIN` (card + `href`; follow it, save the stubbed pin, back on `#hub`, card count 0) and with `MEMBER` (count 0) | |
| 3 | Done or dismissed, a card leaves and stays gone on this phone: tapping "See What's On" and coming back to the Commons home (Back, or a reload) shows no events Start Here card; tapping Dismiss removes that card at once with no network request, moves focus to the next card's link (or the For You heading when none is left, never the page top), and a reload keeps it gone. If the browser refuses storage, the card stays gone until the page is closed | `fym.spec.js`: tap → `page.goBack()` and reload → count 0; Dismiss → count 0, no request recorded by the stub after the tap, `document.activeElement` checked, reload → count 0; a storage-throwing init script for the last case | |
| 4 | No "See What's On" card when: the account joined more than 14 days ago; `account.joined_at` is missing or not a date; Events is off for the community. Every existing For You card keeps its text, link and order, and the existing For You specs pass unchanged (their stub member has no `joined_at` and a pinned home, so no Start Here card appears in them) | `fym.spec.js` cases (joined 15 days ago, no `joined_at`, Events off → count 0); `ahs-foryou.spec.js`, `fym.spec.js` (existing cases), `inb.spec.js`, `home-v2.spec.js`, `ntb-card.spec.js` pass with no edits to their existing cases | |
| 5 | Place in the list: Start Here cards come right after the to-do cards and right before the notifications card (pin card first, then See What's On); they count toward the first 4 cards shown, and the rest still fold behind "Show N More" | `fym.spec.js`: `HUB_FULL` + a new member → the order of `#fyList a.fy` titles and the "Show N More" count | |
| 6 | Help › Start here › "For You and notifications" gains bullets on the Start Here cards (what they are, that they show in your first two weeks, that Dismiss hides one on this phone, that the pin card goes once the home is pinned), EN and AR, with no string or link missing in either language | the Help site's existing EN/AR content check in `tests/e2e/specs/hlp-help.spec.js` (it reads `content-start.js`), extended with the new bullets' `{{key}}` names resolving in both languages, + a `/shot` of the section EN and AR saved to `docs/qa/frm-d/` | |
| 7 | Side by side at 390 px wide, EN and AR: the Commons home with the See What's On card next to the same home with the notifications card (NTB3 short card, `docs/qa/ntb/card-off-en.png` / `card-off-ar.png`): same card height rhythm, badge, kicker, chevron, and Dismiss button placement | `docs/qa/frm-d/start-{en,ar}-side-by-side.png` (screens from `fym.spec.js` with `SHOT_DIR`, joined with the reference) | |
| 8 | No regressions: `fym.spec.js`, `ahs-foryou.spec.js`, `inb.spec.js`, `home-v2.spec.js`, `ntb-card.spec.js`, `ntb2.spec.js`, `home.spec.js`, `hlp-help.spec.js`, `strings-parity.spec.js`, `a11y.spec.js` pass locally (Chromium mobile, 2 workers); design-guard passes with no new baseline line; CI (`e2e`, `e2e-webkit`) is green on the PR head | local run counts + CI | |
| 9 | No extra sign-up step: sign-up has the same steps, in the same order, and ends on the same screen (My Home) as before FRM-d; the existing sign-up specs `ahs-signup.spec.js` and `sgn-signup.spec.js` pass with no edits to their existing cases, and the PR diff touches no sign-up step code (`commons/home/home.js` onboarding, `commons/account/`) | local run of `ahs-signup.spec.js` + `sgn-signup.spec.js` + CI; `git diff origin/main --stat -- commons/home/home.js commons/account/` empty | |

Decided (Claude): two cards only, the two named in the answer (pin your home, this week's events); no third card. The
notifications card (AHS/NTB3) already covers "turn on notifications", so it is not repeated as a Start Here card.
Decided (Claude): "this week's events" becomes the title "See What's On" linking to the Events list, with no new read.
The home has no list of this week's events (its read returns only events open for sign-up), and a title promising
"this week" would be wrong in a week with none; the Events page's FRM-a empty state already offers Request an Event.
Decided (Claude): "new member" = `account.joined_at` (already returned by `jc_me_get`) within the last 14 days, read
on the phone's clock. Missing or bad date → no events Start Here card (fail closed: an existing member is never shown
onboarding cards). The pin card ignores the window: the pin is required (T5.2), so an unpinned home is unfinished at
any age.
Decided (Claude): "done" and "dismissed" are kept **on this phone only** (one `localStorage` key, as NTB's Dismiss and
FRM-c's intro "seen"), no server state and no migration. `jc_prefs_set` could store it per account, but it replaces
the whole prefs object (a race with the bar settings written from My Home) and the 14-day window already bounds how
long a second phone would show it. Pin "done" comes from the server (`home.pin_set_at`), never from storage.
Decided (Claude): tapping "See What's On" counts as done (the card was followed). Opening Events another way (tile,
bottom bar) does not; the card still leaves after 14 days or on Dismiss. This keeps FRM-d out of the Events page,
which FRM-c changes in parallel.
Decided (Claude): Dismiss needs no warning window (unlike NTB's, which warns that notifications won't work): hiding a
pointer loses nothing. Both cards carry Dismiss, as the answer says ("leave once done or dismissed").
Decided (Claude): sign-up keeps ending on My Home (today's behaviour); the cards wait on the Commons home. See open
question Q1.
Decided (Claude): the re-consent prompt (RCN lane) is not a For You card; For You "Start Here" cards belong to FRM-d.
Decided (Claude): `landing.js` is protected: FRM-d's code goes in its own marked block; the two one-line hooks into
`forYouCards` and `fyCardHtml` are written up in `docs/plans/FRM-d-shared-changes.md` (S1, S2) for Zeeshan's review.
Strings go in an `FRM-d` marked block inside `commons/assets/strings/frm.js` (EN and AR objects), shared with the
FRM-b and FRM-c blocks.

Open question for Zeeshan (not blocking the plan):
- Q1: After "Stay in the loop", sign-up ends on My Home today, so a new member meets the Start Here cards only when
  they tap Commons. Should the last sign-up step go to the Commons home instead? Recommendation: yes (no extra step,
  the cards are seen at once); it changes `home.js` `obDone` and `ahs-signup.spec.js`'s end screen, so it would be a
  re-agreed row, not part of this contract unless approved.

| # | Amendment (Zeeshan 2026-12-23, question box: "Land on Commons home (Recommended)", answering open question Q1) | Proof | Pass/Fail |
|---|---|---|---|
| 10 | Sign-up ends on the Commons home: after the pin, every way out of the last sign-up step ("Stay in the loop": Later, after Turn On, no push key on the server, this device already on) lands the new member on the Commons home (`commons/` root, `#hub` showing) instead of My Home, where the Start Here card(s) of rows 1–2 show at once, EN + AR; the steps before it (account → home → pin → Stay in the loop) and their order are unchanged; a reload on the My Home page after sign-up still shows My Home (as today, the step never shows again) | `ahs-signup.spec.js`: the cases that assert "→ My Home" after the last step are changed to assert the Commons home + a Start Here card (same test count in the file, no case deleted), the reload case unchanged; `sgn-signup.spec.js` passes; EN + AR on one route | |

Re-agreed 2026-12-23: #9 — Zeeshan chose in the question box that sign-up should end on the Commons home (open question Q1, "Land on Commons home (Recommended)"). Row 9's "ends on the same screen (My Home)" and "the PR diff touches no sign-up step code" are replaced by row 10: the end destination of the last step (`commons/home/home.js` `obDone`, which today falls back to `show("myhome")`) and the `ahs-signup.spec.js` end-screen assertions change; nothing else in sign-up changes (same steps, same order, no new step). The Decided line "sign-up keeps ending on My Home" and Q1 are superseded by this line.
Accepted 2026-12-24 (Zeeshan, "Merge" in answer to: accept row 9 as replaced by row 10, including the end-screen edits in `home.spec.js` and `sgn-signup.spec.js`): #9 HUMAN → accepted.
