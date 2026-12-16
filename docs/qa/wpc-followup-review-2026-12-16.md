# WP-c follow-up review — App Health Notifications row + Send Me a Test — 2026-12-16

Tier 2 (screen logic). Shared changes from `docs/plans/WP-c-shared-changes.md`, approved by Zeeshan 2026-12-16.

## What changed
- Organizer Tools → App Health: a **Notifications** row (green / amber / red; any odd or missing field = "couldn't check", never green; error text for the platform owner only).
- My Home → Account → Notifications: **Send Me a Test** next to Turn Off (EN + AR), with messages for sent / too many tries / not on here / other failure.
- Strings (EN + AR) in `strings/admin.js` and `strings/wp.js`; test stubs in `backends.js` and `push-backend.js`.
- Docs: stack manifest WP-c closeout, WP-b contract `update.js` path, WP-c contract integration record.
- Kept on purpose: the "Notifications start soon" line stays until WP-d (event notifications) ships (recorded in the WP-c contract).

## Tests (Chromium, `--workers=2`, affected specs; WebKit + full suite in CI)
- push, admin-health, strings-parity, button-case, home, shell, a11y: **151 passed**.

## Visual check
EN and AR screenshots of the Notifications section (on, with Send Me a Test) and App Health (Notifications row) looked at: layout, spacing, RTL and button style match the neighbouring rows and buttons.

## Code review — code-reviewer
Round 1 (e3cbde8): 0 critical, 0 high, 1 medium, 3 low.

| Finding | Disposition |
|---|---|
| M1 `last_run_failed` not type-checked (could show green on an odd report) | Fixed: must be a boolean, else "couldn't check" |
| L1 a non-number inside `sent_24h` silently counted as 0 | Fixed: any non-number = "couldn't check" |
| L2 Send Me a Test: NO_DEVICE and generic failure untested; focus not asserted | Fixed: one test per failure, each checks message, error style, button enabled + focused |
| L3 odd-shape and non-owner tests weak | Fixed: 6 odd-shape cases, and a non-owner never sees error text |
| Note: "will be emailed" wording | No change: the health check already emails the platform owner when the queue is stuck |
| Note: last run status is platform-wide, not per community | No change: intended (one sender for all communities) |

Round 2 (704423a): all fixed correctly, nothing new. APPROVE.

## Evaluator
Not run: this PR is outside auto-merge (it touches `commons/admin/**`), so it merges on Zeeshan's typed word. The real-phone and Vault-key rows of the WP-b / WP-c contracts stay HUMAN.

## Merge evidence
TIER: 2
EVALUATOR: not run (typed merge; admin path deny-listed)
CODE-REVIEW: critical=0 high=0 head=704423afee47ac99798c7e88986b4150a3a18d66
