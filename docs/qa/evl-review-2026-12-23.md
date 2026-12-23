# EVL review — 2026-12-23

PR zgauba/commons#183 (`feat/evl`). Contract `docs/plans/EVL-contract.md`. Tier: **screen logic** (Events list, Help →
Events; the shared explainer box). App only: no migration; one test-only SQL slice (`tests/sql/s70_evl_requests.test.sql`).

## What changed
- Events list (`commons/events/events.js`): Kinds of Events (`h2.group` + `div.explain.tap`, six rows = the organizer
  templates minus Blank), a `.btn.ghost` Request an Event under it, past events in `details#evPast` ("Past Events (n)",
  closed on every visit). Rows and the button call FBR-b's `jcFeedbackOpen({reason:"event_request", page:"events",
  topics, topic, cfg})`. Drawn only after `jc_events_list` answers, so Events-off shows no kinds or button.
- Shared explainer box: CSS moved from `assets/home.css` to an EVL block at the end of `assets/app.css` (+ `.xrow`
  tappable rows); `jcExplainHtml(rows, opts)` in `assets/blocks.js`; `docs/design.md` "Explainer box" entry (Shared).
  `landing.js` moves onto it at integration (shared change S4).
- Strings pack `assets/strings/evl.js` (EN + AR), loaded by every page after `fbr.js`.
- Help → Events → The events list (EN + AR): bullets for the kinds, Request an Event, organizing, Past Events.
- Tests: `evl.spec.js` (new: kinds = templates, kinds list, request opens the form, past folded, help, ?, module off,
  EN + AR); `fbr.spec.js` event-request loop now opened from the Events list's own row and button, with reopen-after-send
  and trim checks; organizer loop gains a gathering / Yes / email request; `events`, `events-audit`, `h26` specs open
  the Past line first; `events.spec.js` module off asserts no kinds / button.

## Reviews

### Evaluator, round 1 (HEAD 0ab28c3, contract 0a3fc0dc): NOT READY — PASS 2 · FAIL 4 · HUMAN 2
| Finding | Disposition |
|---|---|
| Rows 1, 2, 5, 6: no test titled as the Proof names it ("kinds list", "request opens the form", "past folded", `evl.spec.js` "module off"); substance passed under other titles | **Fixed** (320d0d4): `evl.spec.js` split into those tests; "module off" added there |
| Row 3 HUMAN: the move to `fbr.spec.js` dropped "reopen → empty" and the trimmed text | **Fixed**: the loop reopens from Request an Event after the send (empty text, kind, answer, contact No) and sends "  A Diwali market  " as "A Diwali market" |
| Row 3/4: SQL part 2 failed once (s64 RT06) and passed on re-run = retry | **Root-caused, not EVL**: RT06 reads the newest `records_purge` log row; the live 03:20 UTC cron committed one mid-run (live log 2026-12-23 03:20:00.07). Evidence is now one clean run of both parts at 03:36–03:39 UTC (1785 + 2021 checks). Follow-up for Zeeshan: make RT06 read its own run's row |
| Row 4 HUMAN: the 2026-12-20 re-agreement changed "another community's organizer gets an error" to "sees none" (s69 FB03f: empty list) | **Left for Zeeshan** (pre-existing re-agreement, from the planning lane; the requests stay unreadable either way) |
| Row 6: CI still running | CI on the final head |
| Not a row: `review-saved` failed (no review file) | **Fixed**: this file |

### Evaluator, round 2 (HEAD 89b567f, contract 6d6d3681): NOT READY — PASS 4 · FAIL 3 · HUMAN 2
| Finding | Disposition |
|---|---|
| Rows 1, 5, 7, 8 | PASS |
| Row 3 FAIL / row 4: Proof cells still named `evl.spec.js` tests that live in `fbr.spec.js` | **Fixed**: Proof cells re-agreed to name the `fbr.spec.js` tests (all their assertions there, plus more) |
| Row 9 FAIL: one blank `+` line before the EVL marker in `app.css` | **Fixed**: removed |
| Row 6 FAIL: CI e2e still running | CI on the final head |
| Row 2 HUMAN: the 2026-12-20 re-agreement replaced "text survives a language switch while the form is open" with "the window is modal, so no switch can happen while it's open" + close / switch / reopen | **For Zeeshan to accept** (planning-lane re-agreement; the build proves the modal part: a tap at the language button leaves the language and the text) |
| Row 4 HUMAN: 2026-12-20 "another community's organizer gets an error" → "sees none" | **For Zeeshan to accept** |
| Row 3/4 SQL half: needs the live project | **For Zeeshan**: builder's clean rolled-back run 03:36–03:39 UTC (1785 + 2021 checks); RT06 explanation judged sound |

### Code review, round 2 (HEAD 89b567f): critical=0 high=0 — split tests independent, reopen / trim checks fail on the bug; LOW: the saved draft keeps untrimmed text (intended: trim on send)

### Evaluator, round 3 (HEAD 8306d54, contract ff868f32): NOT READY — PASS 6 · FAIL 0 · HUMAN 3
Rows 1, 5, 6 (CI on 8306d54 all green: e2e 859 + 858 passed, WebKit green), 7, 8, 9 PASS. Left for Zeeshan:
- Row 2 HUMAN: accept the 2026-12-20 re-agreement (the window is modal, so text only has to survive close → switch →
  reopen; the tap at the language button with the window open is proved).
- Row 3 HUMAN: confirm the live SQL suite (the builder's one clean rolled-back run: part 1 1785, part 2 2021 checks).
- Row 4 HUMAN: accept "another community's organizer sees none" (2026-12-20) and the same SQL run. Note: the Proof cell
  pairs Market with email and gathering with WhatsApp; the test pairs them the other way (both links are checked).

### Code review, round 3 (HEAD 8306d54): critical=0 high=0 medium=0 low=0 — APPROVE

### Code review (`code-reviewer`, HEAD 0ab28c3): critical=0 high=0 medium=1 low=2 — APPROVE
| Finding | Disposition |
|---|---|
| MEDIUM: no `docs/qa/*review*.md` in the PR, `review-saved` fails | **Fixed**: this file |
| LOW: Past Events closes on any redraw (language switch) | Accepted: the contract says closed on every visit |
| LOW: `if (await win.isVisible())` in the modal-tap step passes either way | **Fixed**: the step now asserts the window stays open with the text (it covers the language button), then closes it |

## Tests run
- Mac mini (`~/ci-trial/commons`, Chromium `mobile`), 2026-12-23: 17 affected specs at 0ab28c3: 432 passed; after the
  fixes, `evl`, `fbr`, `events`, `events-audit`, `h26`, `strings-parity`: 152 passed, 0 failed. No sleeps, retries or skips.
- `node tests/ci/design-guard.mjs`: OK. SQL suite (live schema, rolled back): part 1 1785, part 2 2021 checks.
- Screens: `docs/qa/evl/` (list EN / AR, Past opened, home before / after, mockup B) and `docs/qa/evl/compare.md`:
  no row difference from B except the asked-for button; the home is pixel-identical.

## Open for Zeeshan
- Shared changes S1–S5 (`docs/plans/EVL-shared-changes.md`), applied at integration.
- Row 4: accept "another community's organizer sees none of them" (s69 FB03f) for "cannot read them".
- Not EVL: s64 RT06 collides with the live 03:20 UTC records-purge cron.

## Zeeshan's acceptance (2026-12-23)

Zeeshan, in session, verbatim: "accept EVL rows 2, 3 and 4; merge zgauba/commons#183".
- Row 2: the 2026-12-20 re-agreement (modal window instead of text surviving an open-window language switch) accepted.
- Row 4: the 2026-12-20 change ("sees none" instead of an error for another community's organizer) accepted.
- Rows 3 and 4, SQL half: the rolled-back live-schema suite runs (part 1 1785 checks, part 2 2021 checks, ALL_TESTS_PASSED) accepted.
The evaluator's round-3 NOT READY stands as recorded; the merge is on Zeeshan's typed word.

## Merge evidence
TIER: 2
EVALUATOR: NOT READY head=8306d54d0d143c9fed378311431a25dd6be7a570 contract=ff868f32
CODE-REVIEW: critical=0 high=0 head=8306d54d0d143c9fed378311431a25dd6be7a570
