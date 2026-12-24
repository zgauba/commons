# RCN follow-up: general "what's new" line on the consent screen (review note, 2026-12-24)

Tier: cosmetic (copy only). Asked by Zeeshan after seeing the live prompt: the per-version "What's new in this version: …"
detail is replaced by one general sentence; the documents are behind the tick box's links.

## What changed
- `commons/assets/strings/cns.js`: `rcn_new_2026_12_23` (EN + AR) → `rcn_new`, one general sentence.
- `commons/account/account.js` (`consent` view): always shows `rcn_new`; the per-version key lookup is gone.
- `tests/e2e/specs/rcn.spec.js`: rows 7 and 9 assert the general line (row 9 previously asserted no line for an unknown version); a `SHOT_DIR` screenshot hook in `expectScreen`, as in other specs.
- `docs/plans/RCN-contract.md`: a Re-agreed line with Zeeshan's words.

## Screenshots looked at (390 px, stubbed backend)
- `docs/qa/rcn/consent-generic-en.png`, `consent-generic-ar.png`: the line sits in the panel above the tick box, faint
  help text, two lines in AR right-to-left; nothing else on the screen moved.

## Tests (local, Chromium mobile, 2 workers)
- `rcn`, `cns-consent`, `strings-parity`, `account`: 93 passed, 0 failed.
- Help pages: `help/getting-started/#terms-change` never quoted the per-version text; no change needed.

## Final round (head bc180e9)
- Evaluator: RCN rows 8–13 + PR Done when 2–4 PASS; row 7 / DW1 HUMAN (weaker re-agreement: general line instead of the per-version detail; every new proof green). CI: Chromium 924 + 923, WebKit 603 + 603 + 602 passed, 0 failed.
- code-reviewer: 0 findings at any severity.

## Merge evidence
TIER: 2
EVALUATOR: NOT READY head=bc180e98d0bee649db295cb95b2f20d1cd7be9f2 contract=ccd97895
CODE-REVIEW: critical=0 high=0 head=bc180e98d0bee649db295cb95b2f20d1cd7be9f2
