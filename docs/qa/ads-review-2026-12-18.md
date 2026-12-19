# ADS review: admin.js split (2026-12-18)

Reviewer: code-reviewer agent on the working tree of `chore/ads-admin-split`. Tier: screen logic (no behaviour change intended).

| Severity | Finding | Disposition |
|---|---|---|
| Critical / High | none | n/a |
| Medium | Spec selection: `hDate` (was in `health.js`) is called by admins, households, info and pets code; the pin-map helpers and `loadHome` in `events.js` are used by `info.js` and `admins.js`, so a change there could select too few specs in the local fast check (`affected-specs.mjs`; CI always runs everything). | `health.js` no longer exists: after the page-load failure below, state, App health and the home panels became one unmapped file `core.js` (a change there runs every admin spec). The `events.js` case stays: mapping a spec to two sections is refused by the existing unit test (`a spec is mapped to two sections`), so widening the map needs a decision from Zeeshan; recorded as a follow-up, local fast check only. |
| Low | `commons/home/home.js:106` comment says "admin.js canEnter" (now in `core.js`). | Left: comment only, outside this lane. |

## Found by the first test run (not by the reviewer)

The review (done on the first layout) reported no load-time problem; the specs did. `ADM_TABS` holds the panel builders
by value at load time, and a function declaration is hoisted only within its own file. Fix: `core.js` holds state, App
health and the home panels in one file; the two builders that sit in later files (`admCourtsHtml`, `admPetsHtml`) are
looked up when drawn (two lines, the only code change, applied by `tests/ci/admin-split-proof.mjs`). Lesson recorded in
`docs/plans/ADS-contract.md`.

Evidence: proof IDENTICAL (sha256 76f6078e... after the two lines); admin specs 312 passed (mobile); CI unit tests 80/80.
