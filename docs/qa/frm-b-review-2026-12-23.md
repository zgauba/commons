# FRM-b review, 2026-12-23

`code-reviewer` on 51e190f: **0 Critical, 0 High, 0 Medium, 3 Low. APPROVE.**

| Finding | Disposition |
|---|---|
| Low: two padding assertions in the organizer loop (`not.toMatch(/^(No\|Nothing)/)` is vacuous in Arabic; "differs from old key" only catches a reused key) | Kept: contract row 2 asks for the differs-from-old check; harmless. |
| Low: no negative coverage for a non-All Cats Log chip | Fixed: new case in `frm-empty.spec.js` (Visits chip keeps `ca_l_none` in `[data-lognone]`, no `#caLogNone`). Closed/Hidden/Missing/Archived stay covered by the existing specs of row 4 (all pass). |
| Low: "add the first one" still shows when only retired courts / archived stations exist; Admins sections still say "Tap Make Invite Link" while a just-made link box is open | Accepted, cosmetic; same family as FRM-a's edge cases. |

## Row 5: test counts (`grep -c 'test('`) before / after
cats-reports 33/33 · admin-admins 35/35 · marketplace-moderation 16/16 · admin-info 29/29 · admin 65/65 · admin-pets 34/34.

## Row 2: ai-tells-check on the 18 new EN lines
Clean: 0 em dashes, 0 contrast constructions, 0 fragments; "show(s) up here" repeats by design (FRM-a pattern).

## Row 6: screenshots
`docs/qa/frm-b/frm-b-NN-<name>-{en,ar}.png` (32) and `frm-00-reference-{en,ar}.png`, from the extended loop (SHOT_DIR), 390 px.

## Row 7: Help
`grep -rniE` of `commons/help/` for every old English text and key: no match; help / hlp / hlf specs pass.

## Runs (local, 2 workers, one at a time)
frm-empty 67/67 · 21-spec affected batch 748/748 (frm-empty, admin*, organizer-acts, cats*, marketplace-moderation, strings-parity, a11y, metrics, fbr, help, hlp-help, hlf-help). `bash .claude/verify.sh` green.
