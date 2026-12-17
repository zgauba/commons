# AHS — shared changes (lane rule: `docs/plans/PARALLEL-lanes.md`)
Status: proposed 2026-12-17, for Zeeshan to review; applied at integration. Nothing below is applied on the branch: the
branch works through additions inside the `AHS (Add to Home Screen first)` blocks, and each entry folds a block into
the existing code (same pattern as `JWC-shared-changes.md` L1).

## L1 — `commons/assets/landing.js`: the notifications card joins the For You to-do tier
On the branch, the AHS block (after `setMode`) defines `ahsCard(card)` and wraps `forYouCards` (a later assignment of
the same name) so the card is inserted after the Marketplace to-do cards. At integration, fold it in:

| Where (by text) | Before | After |
|---|---|---|
| `forYouCards`, between the end of the Marketplace to-do block (`if (still.length) card({ … hv2_mk_still_n … });` and its closing `}`) and the comment `/* deadline tier: overdue returns, …` | (nothing: the comment follows the closing brace) | one new line: `  ahsCard(card);                                       /* AHS: Add to Home Screen / Turn on notifications (to-do tier) */` |
| AHS block | the `forYouCards` wrapper | the wrapper is deleted; `ahsCard` and its status read stay in the block until the markers are removed after the batch |

Why: the card belongs in the to-do tier, ahead of deadlines and bookings, and must be subject to the same 4-card cut;
a wrapper can only add it before or after the whole list.
Proof: `tests/e2e/specs/ahs-foryou.spec.js` "order: after the Marketplace to-do, before the event card" passes both
before the fold (wrapper) and after it (one line); `home-v2.spec.js` unchanged and green.

## R1 — `docs/plans/ROADMAP.md`: the illustrations follow-up and the AHS status
At integration, in R7, under the entry "**\"Add to Home Screen first\" as step 1 of notifications**":

| Where (by text) | Before | After |
|---|---|---|
| The entry's first line | `- **"Add to Home Screen first" as step 1 of notifications**  ·  app  ·  with …` | `- ✅ **"Add to Home Screen first" as step 1 of notifications: DONE <date>** (#<PR>, docs/plans/AHS-contract.md). Original entry: **"Add to Home Screen first" …` (rest unchanged) |
| After the entry's last sub-bullet ("Email in the same step only once the daily digest exists …") | (nothing) | `  - **Install page illustrations** (Zeeshan 2026-12-17: "None for now, later I would ask you to research latest browser screens and create the screenshots as I do not have any android devices..."): Claude researches the current iPhone Safari, Android Chrome and Samsung Internet screens and makes the step illustrations for /help/install/, in a later PR.` |

Why: ROADMAP is the plan of record and is protected (no AHS block there). Proof: `grep -n "Install page illustrations" docs/plans/ROADMAP.md` after integration.

No other protected file needs a changed or deleted line. `commons/index.html` (adds `assets/push.js`),
`commons/home/home.js`, `commons/account/account.js`, `commons/assets/push.js`, the new `commons/assets/install.js` and
`commons/help/install/index.html` are not protected and are edited on the branch directly.
