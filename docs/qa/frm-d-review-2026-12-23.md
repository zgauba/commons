# FRM-d review — 2026-12-23

Change: "Start Here" For You cards on the Commons home, and sign-up ends on the Commons home
(`docs/plans/FRM-d-contract.md` rows 1–10). Tier: screen logic (no schema, no RPC, no migration; reserved
`20261224110000` / `s74` unused).

## What changed
- `commons/assets/landing.js`: added lines only, inside the FRM-d marker block. `frmdCards` adds "Put Your Home on the
  Map" (home has no `pin_set_at`) and "See What's On" (`account.joined_at` ≤ 14 days, Events on). Hooked in by wrapping
  `ahsCard` (cards go after the to-dos, before the notifications card) and `fyCardHtml` (adds `li.fynews`, `data-frmd`
  and a Dismiss button beside the link). Done / dismissed: one `localStorage` key `jc_frmd_gone`, in-memory fallback.
  Shared changes S1/S2 withdrawn (see `docs/plans/FRM-d-shared-changes.md`).
- `commons/home/home.js`: a first pin's end of sign-up goes to `NEXT || "../"` (Commons home) instead of My Home (row 10).
- `commons/assets/strings/frm.js`: FRM-d keys in the EN and AR blocks.
- `commons/help/content-start.js`: Notifications › For You and notifications (Start Here bullets), Getting started ›
  Pin your home (ends on the Commons home), Home › The Commons home (pointer), EN + AR.
- Specs: `fym.spec.js` (12 new FRM-d cases), `hlp-help.spec.js` (1 new check); end-screen assertions changed for row 10
  in `ahs-signup.spec.js`, `sgn-signup.spec.js`, `home.spec.js` (2 first-pin cases); `sgn-flow.js` gives a new account a
  `joined_at`, as the server does. No case deleted.

## Screenshots looked at
- `docs/qa/frm-d/start-en.png`, `start-ar.png` (the card at 390 px, from `fym.spec.js` with `SHOT_DIR`)
- `docs/qa/frm-d/start-en-side-by-side.png`, `start-ar-side-by-side.png` (next to NTB3 `docs/qa/ntb/card-off-*.png`):
  same badge, kicker colour, title weight, chevron at the bottom end, Dismiss top end; mirrored in Arabic.
- `docs/qa/frm-d/help-for-you-en.png`, `help-for-you-ar.png` (the new Help bullets).

## Local test counts (Chromium mobile, 2 workers)
| Spec | Passed |
|---|---|
| fym.spec.js | 16 (12 FRM-d) |
| ahs-signup.spec.js | 15 |
| sgn-signup.spec.js | 19 |
| home.spec.js | 41 |
| hlp-help.spec.js | 93 |
| ahs-foryou / inb / home-v2 / ntb-card / ntb2 / strings-parity / a11y | 11 / 17 / 39 / 17 / 9 / 8 / 28 |

Total 313 passed, 0 failed. WebKit and the full suite: CI.

## Code review (code-reviewer agent, diff at 737951d + working tree)
Critical 0, High 0.

| # | Sev | Finding | Disposition |
|---|---|---|---|
| 1 | MEDIUM | `home.js`: `NEXT \|\| "../"` applies to every first pin, including a legacy member with an unpinned home who taps Pin My Home | Kept: such a member already gets the same sign-up step 4 (SGN treats any first pin as the end of onboarding), and an unpinned home always opens on the pin screen, so it is the same path. Noted in the PR for Zeeshan |
| 2 | LOW | `fyCardHtml` wrapper used a string replacement (`$` patterns) | Fixed: function replacer |
| 3 | LOW | After a bfcache Back, `hubHome` is not re-read, so a pin card could linger if the home was pinned via My Home and the member came back with Back | Accepted: rare; the card's own pin flow ends with a full load of the Commons home (row 2 test) |
| 4 | LOW | The FRM-d opening marker line had text appended | Fixed: marker line restored, the comment is a new line |
| 5 | LOW | No test for the exact 14-day boundary, a future `joined_at`, or the legacy Pin My Home path | Accepted: 3 days / 15 days / missing / bad date cover the rule |

## Final round (2026-12-24, head dca89e9, after origin/main with FRM-b, FRM-c, RCN-b)
- Evaluator round 1: rows 1–7 and 10 PASS; row 8 FAIL only for "CI still running" (CI then 14/14 green on dca89e9); row 9 HUMAN, accepted by Zeeshan 2026-12-24 (contract line). 317 local passed, 0 failed; RCN coexistence: `rcn` + `cns-consent` 33 passed.
- code-reviewer on the merged head: 0 critical / 0 high / 0 medium / 1 low.
  - L1 `jc_frmd_gone` is one flag per phone, so a dismiss on a shared phone hides the card for the next member too: **accepted**, the plan keeps done/dismissed "on this phone only" (NTB pattern); a pin card only shows while that member's home has no pin.
- Merged on Zeeshan's typed "merge" (evaluator verdict NOT READY only for CI timing + the HUMAN row he accepted).

## Merge evidence
TIER: 2
EVALUATOR: NOT READY head=dca89e936b760f41ab5f05c20eef1783b0f627a2 contract=955077ac
CODE-REVIEW: critical=0 high=0 head=dca89e936b760f41ab5f05c20eef1783b0f627a2
