# MK-WA-b review: classifieds WhatsApp group (app)
Date: 2026-12-15 · Branch `feat/mk-wa-b-app` · Contract `docs/plans/MK-WA-b-contract.md` (intent check PASS 6c56c184)
Tier: 2 (screen logic; no schema, RPC, auth or PII change: it calls the two RPCs MK-WA-a made live)

## What changed
- Marketplace → Reports: a "Classifieds WhatsApp group" settings row (only while Buy & Sell is on) opens its own screen:
  what it does, how to get the link, who sees it, the link field, Save / Remove / Test It.
- The poster's own open For Sale / Free listing: a "Share on WhatsApp" section with the message (title, price, the
  listing's Commons link, never the number), "Tell the Classifieds Group" (with a link set) and "Send to Someone Else".
- Shared helpers in `commons/assets/blocks.js`: `jcSetRowHtml`, `jcGroupLinkHtml` / `jcGroupLinkWire` / `jcGroupLinkCheck`
  (design.md updated). Organizer Tools moving onto them: `docs/plans/MK-WA-shared-changes.md` S1–S3 (protected files, not applied).

## Tests
| Run | Result |
|---|---|
| `marketplace-group` (new, 20 tests), mobile | 20 passed |
| Same, without the app change (`git checkout -- commons/`) | 10 failed, 10 passed (the passing ones are the "not shown" checks) |
| `marketplace admin-pets pets.spec strings`, mobile, workers 2 (first run) | 3 failed: the posting tests' "… is listed." message was wiped when the group link landed (full redraw). Fixed: only the share block / Reports row redraw (`wgRedraw`, `drawShare`) |
| Same, after the fix, mobile | 190 passed |
| Same, webkit | 185 passed, 5 skipped (strings-parity is Chromium-only) |

## Screens to match (side by side, iPhone 13, sweep pictures)
| New screen | Reference | Result |
|---|---|---|
| Marketplace → Reports → Classifieds WhatsApp group (EN) | Organizer Tools → Pets → Pets WhatsApp group (EN) | Same sections, order, field, Save Link button and help line. The Marketplace page's normal 12px column gap sits above the "Only the group's WhatsApp admins…" line (Organizer Tools' is tighter): accepted, page spacing |
| Same, Arabic | Pets group screen, Arabic | Right to left, same structure |
| My own For Sale listing: share block (EN) | Pets → Luna (missing) → Sightings → Share on WhatsApp | Same heading, dashed message box, green group button, ghost "Send to Someone Else", help line. First picture had content-width buttons: fixed to full width (`#mkShare .acts .btn{flex-basis:100%}`; moving the rule to app.css is S3) |
| My own Free listing: share block (AR) | Pets share block | Right to left, message مجاناً: …, full-width buttons |

How to take the pictures again (from `tests/e2e/`; the stubs as the specs use them; each picture is where the named test ends):
```bash
SWEEP_OUT=<abs dir>/wg SWEEP_FULL=1 npx playwright test -c playwright.sweep.config.js marketplace-group --grep "Remove Link|Arabic|For Sale listing: the message"
SWEEP_OUT=<abs dir>/pa SWEEP_FULL=1 npx playwright test -c playwright.sweep.config.js admin-pets pets.spec --grep "group|Tell the Pets|arabic|Arabic"
node shots/sweep-index.js <abs dir>/wg; node shots/sweep-index.js <abs dir>/pa
```
| Pair | New (wg/) | Reference (pa/) |
|---|---|---|
| Group screen EN | `…-remove-link-asks-first-then-sends-an-empty-link.png` | `…-admin-pets-group-link-shown-a-non-whatsapp-link-is-refused-before-sendi.png` |
| Group screen AR | `…-arabic-the-admin-group-screen.png` | `…-admin-pets-the-group-screen-in-arabic.png` |
| Share block EN | `…-my-own-open-for-sale-listing-the-message-tell-the-classified.png` | `…-pets-a-sighting-missing-pet-note-location-sent-exactly-privacy-sa.png` |
| Share block AR | `…-arabic-the-share-block-and-its-two-messages-read-right-to-le.png` | Pets share block (the same pa/ sweep; Arabic pet page `…-pets-ds-3b-the-pet-page-uses-the-shared-hero-facts-entries-arabic.png` for the RTL page frame) |

## Protected files (lane rule, contract row 7)
`git diff origin/main --stat -- commons/assets/strings.js commons/assets/strings/{events,bookings,pets,cats,admin}.js commons/admin/admin.js commons/admin/admin.css commons/assets/nav.js commons/assets/landing.js commons/assets/api.js commons/assets/app.css commons/assets/tokens.css tests/e2e/specs/backends.js tests/e2e/specs/stub.js docs/architecture.md docs/plans/ROADMAP.md` → empty (0 lines).

## Code review (`code-reviewer`, 2 rounds)
| Finding | Severity | Disposition |
|---|---|---|
| No test for the redraw race (a late group read wiping "… is listed."), the unreadable-link path or NOT_ADMIN on Save | Medium | **Fixed**: 3 tests added (`the link can't be read: …` ×2, `an admin whose role was taken away …`); the race is covered by `marketplace.spec.js`'s posting tests, which failed (3) when `wgRedraw` was a bare `draw()`. Re-review closed it |
| The listing view re-reads the link on each redraw while the read keeps failing (cannot loop: `drawShare` never calls `draw()`) | Low | Accepted: one extra read per redraw, only on the poster's own shareable listing, only while the read fails |
| Duplicates: settings row + chevron, group-link screen, share-button width vs `admin.js` / `pets.css` | — | DEPART per the contract's Decided line: protected files while lanes run; S1–S3 in `docs/plans/MK-WA-shared-changes.md` |

Plan conformance: every Prior art, Screens to match and Done-when row FOLLOWED (row 5 needed this file, now saved; row 6 is CI). Contract unchanged since its first commit (`git diff 8c0317f..HEAD` on the Check / Proof cells: none).

Round 1 (head 48b4ed9): `CODE-REVIEW: critical=0 high=0 head=48b4ed979333ba35bf941a45fa1a1a58c4f3b917`
Round 2 (head 6f28f45): `CODE-REVIEW: critical=0 high=0 head=6f28f450bf93f5f2953da19a0d00c503c80e63ed`
Round 3 (head 4945f61; one test + docs; S1–S2 "Before" blocks checked character for character against origin/main admin.js): `CODE-REVIEW: critical=0 high=0 head=4945f61f9a593bdcb9dd9053103333b9c3e5bb28`

## Evaluator
Round 1 (interim, head 6f28f45): NOT READY: PASS 1, 2, 4 · FAIL 3 (no Free + no-link test), 5 (review file not committed; pictures not reproducible), 6 (2 webkit ENOENT trace errors: my own Playwright run overlapped in the same worktree), 7 (shared changes not exact before → after). Fixed: Free no-link test; review file committed with the sweep commands; row 6 re-run alone (324 passed); S1–S3 rewritten with the exact lines.
`EVALUATOR: NOT READY head=6f28f450bf93f5f2953da19a0d00c503c80e63ed contract=d77c8265`

Round 2 (final, head 29c4f43; CI on 4945f61, all 13 checks green): PASS 7 · FAIL 0 · DEFERRED 0 · HUMAN 0 → READY. Rows 1–4 by `marketplace-group` + `strings-parity` (59 passed, 5 skipped, mobile + webkit); row 5 by its own sweep pictures + app-check Luna AR; row 6 by 324 passed + CI runs 49501387669 / 49501387673; row 7 by the protected-file diff (0 lines) and the S1–S2 "Before" blocks matching main exactly. Note taken: S3's app.css line is "after line 319" (fixed in the shared-changes file).

Round 3 (final, head 91000ac; after the round-2 READY a Cats test flaked in CI run 49503391895 (`CC-5 vet entries`: `sink.hide` read on the line after the click, before the stub ran) and was fixed with `expect.poll` (10/10 with --repeat-each=5; code review: real fix, no other race in the test); CI run 49504934601 + design guard 49504927939 green on 91000ac): PASS 7 · FAIL 0 → READY.
`EVALUATOR: READY head=91000ac04ca01d4c723370c39e3da331053c076f contract=a8856b88`

Code review round 4 (head 91000ac, the Cats test fix): `CODE-REVIEW: critical=0 high=0 head=91000ac04ca01d4c723370c39e3da331053c076f`

## Evaluator disputes
None.

## Merge evidence
TIER: 2
EVALUATOR: READY head=91000ac04ca01d4c723370c39e3da331053c076f contract=a8856b88
CODE-REVIEW: critical=0 high=0 head=91000ac04ca01d4c723370c39e3da331053c076f
