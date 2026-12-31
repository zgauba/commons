# CC-9b — contract: microchip and Security's reference on the Cats screens
Status: agreed 2026-12-31 (Claude; intent check)
Part b of CC-9. The database half is live (`CC-9a-contract.md`). **Goes live only after Zeeshan has seen the pictures.**

Zeeshan's words: 2026-12-31, on the cat team's ID proposal (`ROADMAP.md`, "CC-9"): "Yes".

## Screens to match
| New or changed | Must match | What is reused |
|---|---|---|
| Cat page, "Health": one more line, Microchip | The lines around it (Ear tip, Sterilised) | `jcFactsHtml` |
| Cat editor, "Health": Not Scanned / No Chip Found / Chipped, and a number box only for Chipped | Ear tip and its "Which ear" in the same form | `pillsHtml`, `txtHtml` |
| Station card: "Security's reference" line | The card's other grey lines | `.meta` |
| Station form: Security's reference, with a help line | Access notes in the same form | the form's own label and help line |

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | The cat team sees a cat's chip status on its page, coordinators and community admins also the number; residents see neither. The same for Security's reference on a station: the cat team sees it, residents don't | `cats.spec.js`, "CC-9: what a coordinator / volunteer / resident sees", English and Arabic | Pass, 2026-12-31: 6 of 6 in each browser; the resident case also with a server that would send the reference |
| 2 | In the editor a coordinator picks one of the three; the number box shows only for Chipped and may stay empty; changing away from Chipped drops the number | `cats.spec.js`, "CC-9: the editor" | Pass, 2026-12-31: both browsers |
| 3 | A number that is too short, too long or has other characters is refused on the phone with a sentence that says what is right, and nothing is sent. Spaces, dots, dashes, Arabic and Persian digits are accepted | Same test | Pass, 2026-12-31: too short, too long, another character; spaces, dots, dashes, invisible marks, Arabic and Persian digits |
| 4 | A coordinator finds a cat by its chip number in the search box | Same test | Pass, 2026-12-31: also typed with dashes or Arabic digits |
| 5 | A coordinator saves Security's reference with a station, up to 40 characters, optional | `cats.spec.js`, "a coordinator adds a station" | Pass, 2026-12-31: added, and kept when something else is edited |
| 6 | Small phones, Arabic, light and dark: nothing is cut off, contrast is right, no button breaks over two lines, with the longest number and reference | Four rows added to `theme-screens.js`, read by `a11y.spec.js` and `button-case.spec.js`; pictures at 390 and 320 px | Pass, 2026-12-31: both sweeps 80 of 80 on the Cats screens; 24 pictures looked at |
| 7 | **Zeeshan has seen the pictures and said yes before it goes live** | The sheets in `docs/qa/cc-9b/`; his word, quoted in the review (HUMAN) | Pass, 2027-01-01: Zeeshan said yes, quoted in the review |
| 8 | The rest of Cats is as before | GitHub's `e2e` and `e2e-webkit` green on the PR | **Pass**: run 53026372614 on `8872c367`, all 10 parts |
| 9 | Every cat starts at Not Scanned and nobody has to fill it in: a cat nobody scanned says so to the cat team, and saving it, or adding a new cat, without touching Microchip keeps it Not Scanned | `cats.spec.js`, "CC-9: a cat nobody scanned" | Pass, 2026-12-31: both browsers |

Decided (Claude): **volunteers see the status, not the number**, as in part a. Zeeshan can change it: one line in the database, one on the screen.
Decided (Claude): **every cat's page shows "Not Scanned" to the cat team today**, so a gap is visible; residents see nothing about chips.
Help, Privacy and Terms: no page edited; the lines are in `LAUNCH-legal-help.md`.
