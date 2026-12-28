# DNB — review, 2026-12-28

Two small fixes light mode's step 3 found. Tier 2. No data, sign-in or permission is touched.
- **Court day buttons:** the name read out now starts with what the button shows, "Mon 28 December" for "Mon 28" (was "Monday 28 December"), in Arabic too (was "الثلاثاء، 10 نوفمبر", with a comma the button doesn't show). The look is unchanged.
- **App Health, "Couldn't check":** a question mark in the text colour, in place of the white "❔" that all but vanishes on a light card.

## Checks run (Chromium, local)
| Check | Result |
|---|---|
| The four extended tests, on `main`'s app | All 4 fail, as they should |
| `courts`, `admin-courtday` and `admin-health` specs, after | 127 passed |
| Accessibility scan of the court page, now including the rule that finds this fault | No findings, English and Arabic |
| Court page pictures, before and after | Identical, English and Arabic |
| App Health, before and after, dark and light | Looked at (`docs/qa/dnb/app-health.jpg`): dark all but the same, light readable, every other icon unchanged |

## Row 3: every emoji
All 52 emoji and symbols in the app's code and database text, drawn at App Health's 18px on each colour they sit on, night events included. The score is the share of the symbol's own pixels that differ from the card by 15 or more (Lab distance); the bar is a fifth.

| Background | Lowest | Next |
|---|---|---|
| White `#ffffff` | 💬 42% | 🧭 60% |
| Sand `#fbf7ef` | 💬 24% | 🧭 54% |
| Light inner surface `#f4eee2` | 💬 21% | 💡 48% |
| Dark card `#1f1c17` | 🎶 54% | 🦋 78% |
| Dark inner surface `#2a2620` | 🎶 42% | 🦋 77% |
| Holiday Lights page `#0e1a14` (sample) and inner surface `#1b2b24` | 🎶 43% | 🦋 78% to 80% |
| Halloween and Haq al Laila inner surfaces `#2b2338`, `#252148` | 🎶 53% | 🦋 85% |

The old "❔" scored 8% on white and 6% on sand. Looked at in `docs/qa/dnb/emoji.jpg`: all clear; 💬 is pale but has its outline and dots.
Emoji are drawn by the phone, so these are Apple's; Android's differ.

## Help pages
None: neither the icon nor the day buttons' names are described there.
