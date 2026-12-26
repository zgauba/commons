# SMK — contract

Status: agreed 2026-12-25 (Claude; intent check)
Plan: lane D of the session's four lanes: "Smoke test can't join; old Community intro screenshots; roadmap fixes". No app or database change.

This contract was tightened after a first draft failed the intent check (row 4 named no entries; the live run was first unmarked, then wrongly marked post-merge). The work was drafted before this version was agreed.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | The real-backend smoke script gets through today's whole path: wrong code, name, terms box, right code, claim with the map box, required pin, Stay in the loop, Commons home, sign out and in, delete. A later change to a required sign-up step fails in CI, not only in a run by hand | `sgn-signup.spec.js` "SMK: …" drives the script's own steps (`tests/e2e/smoke/steps.js`) on the stubbed backend, Chromium and WebKit; it fails with the old steps, and with any one of the name, terms box, map box or Later step removed. Ran: 2026-12-26, on current main: `sgn-signup.spec.js` 27 passed (Chromium); WebKit in CI | Pass |
| 2 | The script joins, claims and deletes on the live `e2e` community, before merge | One run by hand (command at the top of `real-backend.smoke.js`) with the private join code and a real mailbox: `1 passed`; output, without the code or address, quoted in the review. Ran: 2026-12-26: `1 passed (7.7s)`, clean-up "no account left" | Pass |
| 3 | The Community intro pictures show today's row 2 wording, EN + AR, made the way the others were, and no other picture changes | `SHOT_DIR=… npx playwright test --project=mobile specs/frm-empty.spec.js -g "intro community"`; both looked at beside the old ones; the PR's file list. Ran: both pictures looked at, see the review; PR file list | Pass |
| 4 | None of these ROADMAP entries still reads as open or planned: the server-side consent gate, in both places (R8 "CNS follow-ups" and the R7 launch-path list); backup script fixes R1–R4 (zgauba/commons#114); the re-consent prompt (RCN-b, #200); FRM-b, FRM-c and FRM-d (#194, #196, #199); the map tile fallback and Vantor credit; the `rich.js` label and U+061C; the Pets chip wrap; RBR stage 1 (#204). The leftovers line says what this PR did | For each entry, its new line in `docs/plans/ROADMAP.md` and the code, migration or merged PR behind it, in a table in the review; a search of the ROADMAP for each entry finds no line still calling it open. Ran: evidence table in the review, searched again after merging main 2026-12-26 | Pass |
| 5 | Every ROADMAP status changed is true; nothing is reordered, removed or decided; the feedback email, Cats hide check and shared-link picture entries are untouched. Light mode's after-launch entry only gains a pointer to RBR stage 2 | `git diff origin/main -- docs/plans/ROADMAP.md`, read line by line against the evidence table. Ran: diff against main read 2026-12-26: only the order line's RBR stage 1 and leftovers statuses remain, main had the rest | Pass |
| 6 | Help pages: nothing to change, because no screen changes | The PR's file list has nothing under `commons/`. Ran: no file under `commons/` in the diff | Pass |
| 7 | No protected file is edited except ROADMAP.md; the rule checks are green | `git diff --name-only origin/main`; `bash .claude/verify.sh`; the one other need is in `docs/plans/SMK-shared-changes.md`. Ran: `verify.sh` green 2026-12-26; S1 in SMK-shared-changes | Pass |

Decided (Claude): the clicks moved into `smoke/steps.js` so CI runs them on every PR. The script broke unnoticed because nothing ran it.
Decided (Claude): the documented command runs one browser (`--project=mobile`). Without it the script runs twice and makes two accounts, against its own note.
