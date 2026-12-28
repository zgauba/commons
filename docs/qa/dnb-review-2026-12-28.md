# DNB — review, 2026-12-28

Small fixes light mode's step 3 found. Tier 2. No data, sign-in or permission is touched.
- **Court day buttons:** the name read out now starts with what the button shows, "Mon 28 December" for "Mon 28" (was "Monday 28 December"), in Arabic too (was "الثلاثاء، 10 نوفمبر", with a comma the button doesn't show). The look is unchanged.
- **App Health, "Couldn't check":** a question mark in the text colour, in place of the white "❔" that all but vanishes on a light card.
- **Holiday Lights, "Lights and music":** new events start with "🎸" instead of "🎶", which is only a thin outline on dark cards. An event already made keeps its own symbol. Organizers can change it until the first home joins.

## Checks run (Chromium, local)
| Check | Result |
|---|---|
| The four extended tests, on `main`'s app | All 4 fail, as they should |
| `courts`, `admin-courtday` and `admin-health` specs, after | 127 passed |
| Accessibility scan of the court page, now including the rule that finds this fault | No findings, English and Arabic |
| `safety-lights`, `theme-looks` and `looks-pins` specs, after | 70 passed |
| Court page pictures, before and after | Identical, English and Arabic |
| App Health, before and after, dark and light | Looked at (`docs/qa/dnb/app-health.jpg`): dark all but the same, light readable, every other icon unchanged |

## Row 3: every emoji
All 52 emoji and symbols in the app's code and database text, drawn at App Health's 18px on each card and surface colour, night events included. Map pins: the code reviewer measured the three Lights symbols on the pin colours, lowest 87%. The score is the share of the symbol's own pixels that differ from the card by 15 or more (Lab distance); the bar is a fifth.

| Background | Lowest | Next |
|---|---|---|
| White `#ffffff` | 💬 42% | 🧭 60% |
| Sand `#fbf7ef` | 💬 24% | 🧭 54% |
| Light inner surface `#f4eee2` | 💬 21% | 💡 48% |
| Dark card `#1f1c17` | 🦋 78% | ✨ 85% |
| Dark inner surface `#2a2620` | 🦋 77% | ✨ 84% |
| Holiday Lights `#0b1411`, `#13201b`, `#1b2b24` | 🦋 77% | ✨ 84% |
| Halloween and Haq al Laila inner surfaces `#2b2338`, `#252148` | 🦋 85% | ✨ 86% |

Replaced: "❔" (8% on white, 6% on sand) and "🎶" (over the bar at 42% on the dark inner surface, but not clear by eye). Looked at in `docs/qa/dnb/emoji.jpg`: all clear; 💬 is pale but has its outline and dots.
Emoji are drawn by the phone, so these are Apple's; Android's differ.

## Help pages
None: neither the icon nor the day buttons' names are described there.

## Code review (code-reviewer, on 75f4acfa): 0 critical, 0 high, 0 medium, 2 low
| # | Finding | Disposition |
|---|---|---|
| LOW | "Organizers can change either" is too broad: the questions lock at the first entry | Fixed above |
| LOW | The table leaves out map pins | Fixed above, with the reviewer's own measurement |

Its note: a screen reader may say "Tue" or "Sat" as a plain word. Voice control needs the name to start with what's shown, so it stays.

## Evaluator
### Round 1 (final), HEAD 50249412, contract 3c68f55c
| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Day buttons announced as shown, look unchanged | PASS | Tests pass here and fail on `main`'s app; its own scan: 7 findings before, 0 after; court pictures byte-identical |
| 2 | App Health icon readable in both modes | PASS | Test passes here, fails on `main`'s app; its own pictures |
| 3 | No emoji hard to see | PASS | Its own measurement on 11 backgrounds: lowest is 💬, 20.9% on the light inner surface |
| 4 | Nothing else changes | PASS | CI run 52217920048: Chromium 2,119 and WebKit 2,042 passed, 0 failed |

Measured with Apple's emoji; Android draws its own.

## Code review, round 2 (code-reviewer, on 9b7a0067): 0 critical, 0 high, 0 medium, 0 low
Only documents changed since round 1; both wording points confirmed fixed.

## Merge evidence
TIER: 2
EVALUATOR: READY head=50249412f75a18820ca191d3a6904e15324f8945 contract=3c68f55c
CODE-REVIEW: critical=0 high=0 head=9b7a00679ce280d4fc4bcdbf615546742498cded
