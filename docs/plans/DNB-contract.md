# DNB — contract
Status: agreed 2026-12-28 (go-means-done; intent check)
Plan: none, two small fixes that light mode's step 3 (`docs/plans/LGT-light-mode-plan.md`, slice c) found and can't pass without. App and tests, no database change.

Zeeshan's words, 2026-12-28: "Go" and "keep going with step 3". Step 3 requires no serious accessibility finding on any scanned screen in light, and every icon to be readable in light, but may not change today's dark screens itself. So both faults are fixed here first: the day buttons, wrong in today's app too, and the icon, which is clear in dark and nearly invisible on a light card.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | On a court's page, each day button is announced starting with exactly what it shows ("Mon 28 December" for "Mon 28"), so someone using voice control can say what they see. English and Arabic; what the button looks like doesn't change | The court-day test in `courts.spec.js`, extended to every day button in both languages; the English half fails on today's code. The accessibility scan of the court page has no `label-content-name-mismatch` finding | Pass: both languages; scan clean |
| 2 | In Organizer Tools → App Health, the "Couldn't check" icon can be read in dark and in light: a question mark in the text colour, at least 4.5:1 on its card in both. It is still announced as "Couldn't check", and the other icons don't change | The "missing or odd values" test in `admin-health.spec.js`, extended to measure the contrast in both modes; it fails on today's code. Pictures of the screen, before and after, looked at | Pass: both modes; pictures in `docs/qa/dnb/` |
| 3 | No emoji the app uses is hard to see on the light or the dark colours it sits on: at least a fifth of each one differs from the card by 15 or more (Lab distance, the bar LGT-b used for telling colours apart), and each looks clear by eye. One that fails is fixed here, never just listed | Every emoji in the app's code and database text drawn at App Health's size on white, sand, the dark card and the Holiday Lights night, measured and looked at; the lowest scores in the review. Before the fix only "❔" fails (6 to 8% on white and sand); the next lowest is 24% | Pass: lowest is 21%; "🎶" replaced too |
| 4 | Nothing else changes | GitHub's full `e2e` and `e2e-webkit` runs on the PR | Pass: run 52217920048 on 75f4acfa, all shards, 0 failed |

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Day text | `jcDayText` in `commons/assets/api.js` | REUSE, with the short weekday the button already shows |
| Health icons | `HEALTH_ICON` in `commons/admin/core.js`, `.hrow .hic` in `admin.css` | REUSE; one icon changes |

Screens to match: the court page looks the same; App Health is the same apart from that one icon.
Cost: none. Help pages: searched for the icon and the day buttons; neither is described.
Decided (Claude): a plain question mark, not the red "❓", which would read as a fault when the check simply couldn't run.
