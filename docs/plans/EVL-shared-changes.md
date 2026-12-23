# EVL — shared changes (protected files), for Zeeshan's review
Lane EVL (planning: `plan/evl`; build: `feat/evl`, 2026-12-23). None of the rows below is applied on the branch.

Added on the build branch without changing an existing line: an EVL marked block at the end of `commons/assets/app.css`
(the explainer CSS moved from `home.css`, plus the tappable row). No other protected file is touched; the test stubs
live in `evl.spec.js` / `fbr.spec.js`.

| # | File | Location | Before → after | Why | Proving test |
|---|---|---|---|---|---|
| S1 | `docs/plans/ROADMAP.md` | R7 "EVL" entry, first line and "Proposed" bullet | "· pre-launch (proposed), with FBR's "Suggest an Event" · needs `/plan-change`" → "· pre-launch · planned (`docs/plans/EVL-contract.md`), builds after FBR's DB part"; "Suggest an Event" → "Request an Event" in the Proposed bullet; add under "Decided 2026-12-20": "Past Events opens closed on every visit; kind rows are mockup B's rows via the promoted "What You Can Do Here" box; Yes to organizing needs a contact way (EVL contract, Decided (Claude))" | Plan of record in step with the contract | none (docs) |
| S2 | `commons/assets/strings/events.js` | EN `ev_past: "Past",` (line 7) and AR `ev_past: "السابقة",` (line 259) | delete both lines | Unused once the list uses `evl_past` ("Past Events ({n})"); only caller was `events.js:270` | `strings-parity.spec.js` (also checks every key the app asks for exists) |
| S3 | `docs/architecture.md` | FRONTEND layer, "Events (T5.1; tabs T5.2)" line | "list (live + Past)" → "list (live · Kinds of Events + Request an Event (EVL) · Past Events fold)" | Manifest describes the screen | none (docs) |
| S4 | `commons/assets/landing.js` | `explainHtml(keys)` (lines 183–188) | body → `return jcExplainHtml(keys.map(function(k){ return { icon: k, b: jcT("hv2_x_" + k + "_b"), t: jcT("hv2_x_" + k), attr: { "data-x": k } }; }), { foot: … same foot line … });` (exact form, 2026-12-23: `return jcExplainHtml(keys.map(function(k){ return { icon: k, b: jcT("hv2_x_" + k + "_b"), t: jcT("hv2_x_" + k), attr: { "data-x": k } }; }), { foot: '<p class="foot">' + esc(jcT("hv2_x_foot")) + ' <a href="home/?tab=app#bar">' + esc(jcT("hv2_x_foot_link")) + '</a></p>' });`; output HTML identical to today's; plus `<script src="assets/blocks.js"></script>` before `landing.js` in `commons/index.html`, which does not load it today) | The explainer is promoted to a shared piece (2nd use, EVL); the home page must call the shared one, not keep a copy | `home-v2.spec.js`; before / after screenshot (EVL row 7) |
| S5 | `commons/assets/app.css` | the EVL marker lines (`/* === EVL (events list: kinds of events) additions === … */`, `/* === end EVL === */`) | delete the two marker lines once every batch-5 lane has merged (the rules stay) | PARALLEL-lanes integration step 5 | `design-guard.mjs` |

## Integration status (2026-12-23)
S1, S2, S4, S5 applied in the integration PR (branch `integ/evl-frma-shared`, contract `docs/plans/INTEG-evl-frma-contract.md`). S3 applied in the manifest closeout PR zgauba/commons#188. Approved by Zeeshan 2026-12-23 ("approve all"); zgauba/commons#189.
