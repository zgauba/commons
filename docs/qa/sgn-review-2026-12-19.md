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
