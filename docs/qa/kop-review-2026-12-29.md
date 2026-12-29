# KOP review: Kinds of Events starts open (2026-12-29)

Tier 2 (screen behaviour). Contract: `docs/plans/KOP-contract.md`. Reviewer: `code-reviewer`.

- **What changed:** on the Events list, the Kinds of Events accordion starts open on every visit while an event is planned; it can still be folded. One option on the shared fold line (`jcFoldHtml`), no new fold code.
- **Pictures looked at:** `docs/qa/kop/1-before-after.jpg` (before and after; English Light, Arabic Dark). The bar across the middle comes from the full-page screenshot.
- **Tests on the Mac:** `evl` + `fbr` 81 passed; `theme-looks` + `theme-colours` 81 passed; both engines. The changed kinds list test fails 4 of 4 on the old code.

## Findings
| Severity | Finding | Disposition |
|---|---|---|
| Low | Entry H6 of `docs/plans/LAUNCH-legal-help.md` still described the folded start | Fixed: H6 says it starts open |

## Plan conformance
| Plan row | Result | Evidence |
|---|---|---|
| Rows 1 to 4 and 6 | FOLLOWED | `events.js:229`; `evl.spec.js:42-76`; `fbr.spec.js:185`; the picture sheet; `docs/design.md:259`, `:434` |
| Row 5 | GitHub's run on the PR | See the evaluator's table |
| Prior art: reuse `jcFoldHtml` and its `open` option | FOLLOWED | `events.js:229`; `blocks.js` not in the diff |

## Recorded for zgauba/commons#258 (RB3-d, Bookings), after its merge
- Row 16: Zeeshan accepted the pictures with "merge zgauba/commons#258 and zgauba/commons#259", 2026-12-29.
- Row 17: Pass. commons.ae served all 7 changed files of `13e5f8ce`. Live pictures of the list (English Light, Arabic Dark) and a court today (Light and Dark), with invented data, were looked at and sent to Zeeshan. No page errors.

## Recorded for zgauba/commons#259 (DIG-a3, digest stops), merged as `141d06b7`
- Row 6: accepted by Zeeshan in the same message.
- Row 22: Pass. Migration `20261229200000` applied live; the comparison with the repo passed before (2,228 same) and after (2,272 same), nothing unexplained. Read back on live: digest on in 0 communities, one open `by_hand` hold, 0 contacts, 0 message ids, 18 jobs active; the server key can't lift the hold and members can't call `jc_digest_mail`. Security advisor: the new tables appear only as "RLS on, no policies", as intended.
