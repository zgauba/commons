# MET-b integration review, 2026-12-18

Scope: `feat/met-b-integrate` (supersedes `feat/met-b-app`), rebased on main `dcfd4a6`; A1-A5 folded into the real lines
(Zeeshan's approval, 2026-12-18); MET marker blocks in api.js, admin.js, stub.js deleted. INB's blocks untouched.
Reviewer: careful self-review of the diff against `origin/main` (no reviewer agent spawned); the earlier MET-b review is
`met-b-review-2026-12-18.md`.

| # | Finding | Severity | Disposition |
|---|---|---|---|
| 1 | Rebase onto main was clean, but the new `admin/metrics/index.html` lacked `strings/leg.js` (added to every page by #115 after MET-b was cut); strings-parity failed | medium | Fixed: leg.js added after inb.js; parity test green |
| 2 | `jcActiveMark()` now runs right after `JC_ME = me`, before the name-needed redirect. The wrapper ran after it. A member sent to the name screen is marked active (they are a member; account page re-reads state, the per-page `jcActiveAsked` guard and the per-day localStorage key keep it to one call) | low | Accepted, same data, no extra calls |
| 3 | `jcActiveMark` in the `me` success branch fires only after `jc_me_get` succeeds; NOT_MEMBER / signed-out paths never mark (same as wrapper: only `status === "member"`) | none | Verified in code |
| 4 | `jcActiveMark` / SIGNED_OUT handler sit below `jcDb` creation (api.js), `var jcActiveAsked` hoists, assigned at load before any call | none | Verified |
| 5 | A4: row only `if (owner)`; handler `on("metOpen")` wired where `fbOpen` is; the old document-level click listener, markup `replace` and ADM_TABS reassignment are gone, so no silent failure if the Access button markup changes | none | Covered by metrics.spec rows 11 (owner sees row, community admin does not, page says no) |
| 6 | A5: three quiet defaults beside `jc_hit`; spec-own handlers still win (defaults sit in the same `Object.assign` base as `jc_hit`) | none | Full suite green |
| 7 | Public repo: no secrets, codes or resident data in the diff | none | Checked |

Verification: full Chromium suite 1335 passed; design-guard OK (baseline unchanged), guard tests 15/15.
Screens looked at: Organizer Tools (Platform Metrics row between Feedback Inbox and Your Access; the committed
`docs/qa/met/organizer-tools-en.png`) and the community-admin view of `metrics/` (no row; "Only the person who runs
Commons can see platform metrics").
