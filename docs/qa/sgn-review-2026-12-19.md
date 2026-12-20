# SGN — code review, 2026-12-19

Tier: **screen logic** (sign-up order + copy; no RPC, schema or `jc_legal_versions` change). Reviewer: `code-reviewer`
agent on `origin/main...HEAD` at `e9e9101`. Verdict: **APPROVE**, `critical=0 high=0`.
Intent check before code: **PASS** (contract 1edb035a, session d66c4df4).

## Findings and disposition

| # | Severity | Finding | Disposition |
|---|---|---|---|
| M1 | MEDIUM | `home.js` boot waits on `jc_push_status` before the first onboarding screen; a stalled request (no timeout) would hold "Working…" | **Fixed**: `obPlan` races the read against a 4 s timer; a read that never answers counts as unreadable (step 4 shown without Turn On, counter "of 4"). Test: `sgn-signup.spec.js` "a status read that never answers does not hold Your Home" |
| L1 | LOW | A long-standing member with a home but no pin also sees "Step 3 of 4" and step 4 on their first pin | Accepted, intended: their first pin is the end of their claim (contract Decided line) |
| L2 | LOW | After step 4 → Turn On, leave and re-claim in the same page visit reuses the old skip decision | **Fixed**: leave resets `onboard.planned`, so the status is read again before the claim |
| L3 | LOW | `.req` has no style on the account page (only admin.css / events.css define one) | Accepted: the star is plain label-coloured text, which matches the "Email*" in Zeeshan's answer; screenshots looked at. No app.css change (protected) |
| L4 | LOW | Step 1 says "of 4" before the server can be asked; later screens say "of 3" if step 4 is skipped | Accepted, documented in the contract (only possible when the server has no push key; a new account can't already be on) |
| L5 | LOW | If `obPlan` ever rejected, step 4 would be skipped under an "of 4" counter | Accepted: `obPlan` can't reject (both reads are caught); never strands a screen |
| — | note | Reviewer asked whether "My home will show on the community map" matches the pick | It does: Zeeshan's pick "My home shows on the map (Recommended)" is the label of the option whose text is exactly this sentence (contract, his answers) |

## Screens looked at (iPhone 13 size, `docs/qa/sgn/`)

`step1-account-{en,ar}`, `step1-error-{en,ar}`, `step2-home-{en,ar}`, `step3-pin-{en,ar}`, `step4-loop-{en,ar}` (iPhone
Safari), `step4-loop-{en,ar}-android`. First shots showed the `*` on its own line (label is a flex column); fixed by
wrapping label text + star in one span, reshot and looked at: stars inline in EN and AR (RTL star on the left end),
"*Required" under the button, the error under the box, nothing touching. The fixed tab bar overlaps the footer only
in full-page captures (same as every My Home screen today).

## Tests

Chromium mobile, affected specs (`sgn-signup`, `account`, `home`, `ahs-signup`, `ahs-foryou`, `cns-consent`,
`cgt-gate`, `metrics`, `push`, `strings-parity`, `button-case`, `a11y`): 240 passed after the fixes (16 SGN tests).
Full suite before the rebase: 1448 passed. One run of the affected set after the rebase had a 30 s timeout in
`account.spec.js` "JWC remembered community" (not an SGN test); it passed alone and in three further runs of
`account` + `home` + `sgn-signup` (101/101 each). Full suite after the review fixes: one run had 1 failure
(`toBeDisabled`, test name lost to an output filter); the next full run, with the whole log kept: **1451 passed, 0
failed**. The JWC timeout is not in an SGN-written test; which spec the `toBeDisabled` failure came from is unknown
(no SGN test asserts `toBeDisabled`). Neither reproduced.

## Integration (main session, 2026-12-20)
- Merged main after #132 (Help bullets); one selector fixed (`ol.ahssteps > li`: steps now carry sub-bullets); step 4 screens retaken. Full mobile suite 1466/1466.
- Code review at 8f91317: 0 / 0; M1 (row 9 Check changed without a Re-agreed line) **fixed** (Re-agreed #9 added); L (step-4 code partly mirrors My Home) **accepted**, both use the shared push/install helpers.
- Evaluator round 1 (final) on 5d81222: NOT READY (PASS 6 · FAIL 2 · HUMAN 1).
  - Row 2 FAIL: no-link not asserted in 3 contexts; no Later → next test. **Fixed** in 8f3f373.
  - Row 8 FAIL: the evaluator could not re-take the screens itself. **Fixed**: `sgn-screens.spec.js` re-takes all five, EN + AR, and fails on sideways scroll (Re-agreed #8).
  - Row 9 HUMAN: dropping `ahs_see_steps` from the keys to remove is a weaker re-agreement (it is still used by `install.js:85`). **Waits for Zeeshan.**
- Code review at 8f3f373: 0 / 0 (two LOWs: a one-line style nit, accepted; a "12 vs 10 screenshots" note that is wrong, `docs/qa/sgn/` holds 12). CI 14/14.

## Integration (2026-12-20, after HLF #136 merged)
- Brought up to date with main (HLF #136, NBR #138) as a merge commit. One conflict in `account.spec.js`: SGN's account-step test also checked the old ? pop-up, which HLF removed; the pop-up checks are dropped, the * / *Required checks kept.
- **Found by the full suite:** Stay in the loop now lives on My Home, whose ? still went to the My Home section. Fixed in `home.js` helpKey (`loop` → `notifications/#turn-on`); the HLF test now walks the new path (account → home → pin → step 4) and fails without the fix (checked). Contract row 11.
- **Help files (standing rule):** Getting started said Stay in the loop comes after the account and quoted the old map box. Fixed EN + AR; new test "SGN: Help → Getting started follows the new order" fails on main's Help text (checked). Contract row 10.
- **Neighbour wording (Zeeshan 2026-12-20):** the pin counter "— so neighbors can find you" → "— your home on the map" (AR «منزلك على الخريطة»); rows 1 and 8 re-agreed with his words.
- **S1 applied** (approved by Zeeshan 2026-12-20): `claim_step`, `pin_step`, `join_name_help` removed, EN + AR; no reader left. SGN lane markers dropped.
- Screenshots re-taken with `sgn-screens.spec.js` (10) and looked at: counters, asterisks, *Required, short box copy, compact header, step 4 in AR.
- Full mobile suite 1533 passed; sign-up specs in Chromium + WebKit pass; design-guard clean.
- Open for Zeeshan: S2 (step 4 shows "Step 4 of 4" above install steps labelled "Step 1 / 2 / 3").
- Code review on a1f492b: APPROVE, 0 critical / 0 high / 0 medium. Its note "row 9 says commons/help untouched" → row 9 re-agreed for integration with Zeeshan's words (S1 approval, Help rule); install.js / ahs.js still untouched by diff.

### Evaluator round 2 (final) on afc269c: NOT READY (PASS 8 · FAIL 2 · HUMAN 1), fixed
- Row 7: the Arabic invite box was unproven. Added "SGN row 7: Arabic invite question: the map box text" (`cns-consent.spec.js`).
- Row 10: Help listed "To move the pin later" after Stay in the loop. Reordered EN + AR so Stay in the loop is the last item of Pin your home; the test now asserts it is the last top-level item and called optional (fails on the old order, checked).
- Row 9: HUMAN, the integration re-agreement (S1 removals + Help edits replacing the lane's additions-only rule) is weaker than the lane rule: for Zeeshan. Stale "only + lines inside SGN markers" clause removed from its proof.
- Full mobile suite 1534 passed.

### Evaluator round 3 (final) on 5120dbe: PASS 10 · FAIL 0 · HUMAN 1
- Rows 7 and 10 now PASS (labelled tighter). Row 9 HUMAN only: the integration re-agreement (S1 removals, Help edits, `ahs_see_steps` kept) is weaker than the lane's additions-only rule; nothing in the code needs to change. Merging needs Zeeshan's typed "merge", which accepts row 9.
- Step 4 full-page screenshots draw the fixed tab bar over "Later"; the evaluator's viewport capture shows Later clear of the tab bar (capture artifact, not layout).
- Code review on a1f492b: 0 critical / 0 high; commits since are tests, Help copy order and docs.
