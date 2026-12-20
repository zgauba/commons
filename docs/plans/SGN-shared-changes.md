# SGN — shared changes for Zeeshan's review

Lane SGN (docs/plans/SGN-contract.md) only **added** lines in protected files, inside `/* SGN lane */ … /* /SGN lane */`
blocks (the four `sgn_*` keys at the end of the EN and AR objects in `commons/assets/strings.js`). The changes below
touch existing lines or other lanes' files, so they are written here instead of made.

## S1 — drop three strings the app no longer reads (`commons/assets/strings.js`, protected)

**Approved by Zeeshan 2026-12-20:** "yes you may remove claim_step, pin_step and join_name_help". Apply at integration.

| Key (EN + AR) | Why it is unused now |
|---|---|
| `claim_step` ("Step 2 of 3 — village, type, number") | Your Home now shows `sgn_step_claim` ("Step 2 of 4 — …", total from the skip rule) |
| `pin_step` ("Step 3 of 3 — so neighbors can find you") | Pin Your Home now shows `sgn_step_pin` |
| `join_name_help` ("Required, so admins and neighbours know who you are…") | Removed from Create Your Account and the name screen (Zeeshan 2026-12-19) |

Patch: `docs/plans/SGN-shared-changes.patch` (6 removed lines, EN + AR). `git apply --check docs/plans/SGN-shared-changes.patch`
passes on the SGN branch. `mh_name_help` (My Home → Account) is kept: it was not part of the feedback.
At integration the SGN markers can be dropped (the keys stay), as earlier lanes did.

## S2 — HLB lane proposal (not changed here): numbering inside step 4

`commons/assets/install.js` + `commons/assets/strings/ahs.js` (`ahs_step1..3` = "Step 1 / Step 2 / Step 3") label the
iPhone install list. On step 4 that list now sits under "Step 4 of 4", so a reader sees "Step 4 of 4" then "Step 1 …
Step 3". Proposal: label the list items "1 / 2 / 3" (or plain numbered list) wherever `jcInstallStepsHtml("iphone")` is
used. Owner: HLB lane (it is editing those files now). No patch: HLB's files are in flux.

## S3 — notes for docs at integration

- `docs/plans/ROADMAP.md` (protected): AHS's "Optional Stay in the loop step at sign-up … before the home claim" is
  superseded by SGN: it is the last sign-up step, after the pin (Zeeshan 2026-12-19).
- `docs/plans/AHS-contract.md` row 4's ordering ("lands on Stay in the loop before the home claim") is superseded by
  SGN rows 1-3; nothing else in row 4 changes except the removed "See the steps" link in that step.
- `docs/architecture.md`: no change needed (no RPC, schema or config change).
