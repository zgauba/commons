# LGL review, 2026-12-26

Launch-gate leftovers: one photo rule on every photo screen, the empty For You line, the backup failure email's sender. Contract: `docs/plans/LGL-contract.md`. Protected-file changes: `docs/plans/LGL-shared-changes.md`.

## Every photo picker in `commons/` (contract row 1)
| File | Picker | Covered |
|---|---|---|
| `pets/pets.js` | `#ptPhotoIn` | Yes |
| `cats/cats.js` | `#caPhotoIn` | Yes; a new cat gets its picker once it is saved |
| `cats/report.js` | `#rpPhotoIn` | Yes |
| `marketplace/marketplace.js` | `#mkPhotoIn`, shared by Marketplace and Borrow | Yes, both |

Cats road incidents have no photo picker.

## Pictures looked at (row 3)
`docs/qa/lgl/{pets,cat-editor,cat-report,marketplace,borrow}.jpg`, before and after, EN and AR, 320 and 375 px: the sentence is in the existing help style, nothing touches or overflows, Arabic is right-aligned.

## Help lines about photos (row 8)
- Marketplace "Post a listing": the only one with a rule; now the shared sentence, EN and AR.
- Pets "Add a pet", Cats "Report a stray cat": mention photos without a rule; unchanged.

## Code review (code-reviewer, at 59622a4)
0 critical, 0 high, 0 medium, 2 low.

| Severity | Finding | Disposition |
|---|---|---|
| Low | The old Marketplace rule, or the old Arabic Pets rule, could come back beside the new one with a green suite | Fixed (7ceecd2): the test checks the full text of both lines, EN and AR |
| Low | The file-picker source check missed `setAttribute("type", "file")` and unquoted `type=file` | Fixed (7ceecd2): the search covers both |

## Second code review (code-reviewer, at b4009b9, after merging main)
0 critical, 0 high, 0 medium, 2 low. Both earlier lows confirmed closed; the merge of main lost nothing.

| Severity | Finding | Disposition |
|---|---|---|
| Low | Contract row 6 still began "Before merge:" | Fixed: "Post-merge:", as re-agreed |
| Low | The roadmap line marked done still said the removed strings "promise" | Fixed: past tense |

## Tests
- `photo-rule.spec.js` after the fixes: 12 passed (Chromium).
- `ops/backup/test-local.sh`: 10 of 10, run again by the reviewer.
- Full suite and WebKit: in CI.

## Open
- Row 6: a real failure email from the Mac mini, after the merge (re-agreed 2026-12-26), with row 7.
- Approved by Zeeshan 2026-12-26: the photo wording and the For You lines (S1, S2).
