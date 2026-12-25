# RBR stage 1 — contract

Status: agreed 2026-12-25 (Claude; intent check)
Plan: /plan-change in session, 2026-12-25, from Zeeshan's rebrand brief of 2026-12-23 (kept outside this public repo)

Stage 1 is the words, the wordmark and the front door, in today's dark colours. Stage 2 (light and dark) and stage 3 (the other
screens) are not part of it; each needs its own go.

Zeeshan's words:
- 2026-12-22: "Can we go with the large stacked logo with the sub-line underneath it all center justified below the help and language ? I want the first impression to be better."
- 2026-12-23: "On the Front Door, I want people to know what the software is about"
- 2026-12-23: "Can't use By Neighbors, For Neighbors"
- 2026-12-23: "Love it!" (English tagline: "Everything your community has in common.")
- 2026-12-23: "that line after the tagline makes it too busy... plus it clashes with the What You Can Do section... i'd take it out"
- 2026-12-23: "i agree with your arabic reco" (Arabic tagline: «كل ما يجمع مجتمعنا»)
- 2026-12-23: "love that line in the footer" ("Run by the people who live here.")
- 2026-12-23: "Go with centered"
- 2026-12-25: "1" (English wordmark: Rubik, weight 800, over Alexandria and Fraunces)
- 2026-12-25: "maybe we use that for the text and Baloo for the logo?" (Arabic wordmark: Baloo Bhaijaan 2, weight 800; Noto for text: dropped, see below)
- 2026-12-25: "3" (Arabic footer line: «يديره أهل المكان»)
- 2026-12-25: "forget Noto -- if each phone render's its own arabic, then its a moot point..." (text font stays each phone's own)

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | The signed-out front door shows "Everything your community has in common." in English and «كل ما يجمع مجتمعنا» in Arabic, centred under the stacked logo, 21 px, weight 800, main text colour, at most 300 px wide, with Sign Up / Sign In directly after it (no second line). In English it breaks as "Everything your community / has in common." at 320, 375 and 430 px. The ring stays 88 px; under it the drawn name is 32 px tall and about 217 px wide in English (the size of 44 px lettering, as today) and 52 px tall and about 137 px wide in Arabic (as in the picture he chose from), each within 2 px, centred, in `#6FCF8F` | `hds-landing.spec.js` "HDS rows 1–3 …", EN + AR at 320 / 375 / 430, measuring the drawing itself, not a font size | Pass |
| 2 | None of the retired phrases is left in the app, the link preview or the install text: "by neighbo(u)rs, for neighbo(u)rs", "Neighbourhood software, run by neighbours", «من الجيران، للجيران», «برمجيات الحي، يديرها الجيران». The page description, the link-preview description and the install description each read "Everything your community has in common. Events, bookings, pets, buying and borrowing." | `app-manifest.spec.js` "RBR row 2 …", a check that searches every file under `commons/` and reads `index.html` and the manifest | Pass |
| 3 | On all 28 pages, EN + AR, the header shows the drawn wordmark (Rubik "Commons", Baloo Bhaijaan «كومنز»), never cut and touching nothing at 320, 375 and 393 px, no taller with its place line than the 36 px ring; a screen reader reads "Commons" / «كومنز» once; the Commons home keeps its `h1`; no font file is loaded | `hdr-lockup.spec.js` "row 3 the lockup on all 28 pages …" (6 tests), extended to measure the drawing and its accessible name | Pass |
| 4 | "What You Can Do" lists all seven sections in two columns, each with its icon, name and one short line, in the order Events, Bookings, Marketplace, Borrow, Pets, Cats, The Community; tapping one still goes to Join Your Community. Sign Up is fully on the first screen at 375 × 667 and 320 × 568, EN + AR | `hds-landing.spec.js` rows 4 and 10; `landing.spec.js` | Pass |
| 5 | The Jubail card shows its picture 84 px tall across the full card, with empty alt text and a reserved height so nothing jumps; a community with no picture shows no picture and no empty strip; a closed community still shows "Opens Soon" and its note; when that can't be read, Join stays. No "Second community" or "Sample" card; the "Commons is starting small" note stays | `landing.spec.js` "RBR row 5 …" (Jubail beside the test community), its "JWC opens soon …" tests and "signed out: platform entry …" (no sample card, the note) | Pass |
| 6 | "Run by the people who live here." / «يديره أهل المكان» is in the footer of the signed-out front door only: not on the signed-in home, a module page, Help or the legal pages. The "Made by Zeeshan" credit stays everywhere | `landing.spec.js` "RBR row 6 …", EN + AR | Pass |
| 7 | The front door looks right at 320, 375 and 430 px, EN + AR, set beside the approved mockup; the signed-in home and one module page beside their look before the change | Screenshots in `docs/qa/rbr/` (`front-en.png`, `front-ar.png`, `signed-in-before-after.png`), looked at beside the mockup, which stays outside the repo (row 11); findings in the saved review, `docs/qa/rbr-review-2026-12-25.md` | Pass |
| 8 | Help is checked for any mention of the old front door, and corrected if there is one | Search and result noted in the saved review | Pass |
| 9 | A signed-in member with no home sees the new tagline (EN and AR as in row 1) where the old one was, in the same small muted style under the icons. Unchanged: the signed-in home's header layout (only the name's lettering and green change), its tiles, their wording and its home line; no flash of the small header on first load; an event page with its own look still colours "Commons" in that look's colour | `landing.spec.js`, `hdr-lockup.spec.js`, `hds2-flash.spec.js`; the "no claimed home" test in `hdr-lockup.spec.js` moved to the new tagline, EN + AR; plus one event-look check in `hdr-lockup.spec.js` ("RBR row 9 …", a Halloween event) | Pass |
| 10 | The brand record matches: `docs/brand.md` no longer has "by neighbors, for neighbors"; it has the new taglines, both wordmarks with their licence, and the Arabic name «كومنز الجبيل» instead of «ساحة الجبيل», without the old rule "Never transliterate Commons"; `docs/design.md` "Header lockup" describes the drawn wordmark; the ROADMAP has RBR, and the shared-link picture as its own follow-up | The files in the PR's diff | Pass |
| 11 | Nothing from the handoff folder is in the PR except the one picture stage 1 ships (`jubail-dark.webp`), and no `og:image` tag is added | The PR's file list, and a search for `og:image` under `commons/`, noted in the saved review | Pass |
| 12 | Post-merge: commons.ae shows the new front door in EN and AR | Screenshot of the live page | |

Decided (Claude): wordmark colour: the mockup's lighter green (`#6FCF8F`, the ring's centre dot) instead of today's `#3E9B76`, through a new token with the light theme's deep green ready for stage 2: Zeeshan's brief calls `Main.png` "the final version", and it draws the name in this green.
Decided (Claude): the card reads "Jubail Island" / "Abu Dhabi" as in the mockup, instead of "Jubail Commons" and its Arabic name: the page already says "Commons" in large letters. The name comes from the community's place setting, else its own name; the picture and city are keyed by community id.
Decided (Claude): the seven short lines are front-door-only wording taken from the mockup, with a new one for The Community ("Find a home on the map"); the signed-in tiles keep theirs.
Decided (Claude): the footer line is added above today's credit; the credit's own wording is not shortened.
Decided (Zeeshan 2026-12-25): text keeps each phone's own font; no Noto Sans Arabic, now or on the ROADMAP.
Decided (Claude): wordmarks ship as SVG outlines, no web font. Rubik and Baloo Bhaijaan 2 are under the SIL Open Font License 1.1; recorded in `docs/brand.md`.
Re-agreed 2026-12-25: #1: the English two-line break holds wherever the device's own font lets "Everything your community" fit the line at 21 px (an iPhone's does); an unusually wide font takes three centred lines, nothing cut. Weaker than first agreed; Zeeshan accepted it ("Accept + merge") after the final contract check failed the row.
