# EAL — contract
Status: agreed 2026-12-11 (Claude; intent check)
Plan: /plan-change in session, 2026-12-11 — ROADMAP build order step 4 ("Per-event admin link: token into the fragment", Zee 2026-11-08, R4b-1 plan Q2)

The per-event admin grant link moves its token from the query (`admin/?eventadmin=<token>`) to the fragment
(`admin/#eventadmin=<token>`), copying the R4b-1a admin-invite pattern (`#admininvite=`): read on load, dropped from the
URL at once, kept for this tab only (sessionStorage, at most 1 hour, forgotten on accept / No Thanks / a dead link /
sign-out) so it survives sign-in and joining without ever riding in the sign-in `next`. The `?eventadmin=` entry in the
sign-in `next` allow-list is removed. Old `?eventadmin=` links keep working through the same path.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | A community admin who makes a grant link in an event's Admins panel sees `<site>/admin/#eventadmin=<token>`; the link contains no `?eventadmin=` | `admin.spec.js` "community admin: Admins panel — make a link …" expects exactly `baseURL + "admin/#eventadmin=TOKEN_eventadmin_1abcdef"` (fails on the old `?eventadmin=` link) | |
| 2 | A signed-in member who opens `admin/#eventadmin=<token>` is asked first (nothing accepted on load); the address bar keeps neither the fragment nor the token; tapping Yes accepts once with that token | new `admin.spec.js` test "grant link in the fragment: …": `new URL(page.url()).hash === ""` and URL does not contain the token before the tap; no `jc_event_admin_accept` call before the tap; exactly one call `{ p_token: GRANT }` after | |
| 3 | Old links keep working: a signed-in member who opens `admin/?eventadmin=<token>` gets the same question, the token is dropped from the address bar, and accepting sends that token once | existing `admin.spec.js` "grant link: asks first …" (old `?eventadmin=` form) stays green unchanged | |
| 4 | Signed out, for BOTH link forms (`#eventadmin=` and old `?eventadmin=`): the sign-in page URL contains no token anywhere and its `next` is exactly `../admin/`; after signing in the member lands on the question, and accepting sends the token | `admin.spec.js` "grant link while signed out …" rewritten to loop over both forms: `page.url()` does not contain the token, `searchParams.get("next") === "../admin/"`, then `#accYes` → one `jc_event_admin_accept` `{ p_token: GRANT }` (fails today: `next` is `../admin/?eventadmin=<token>`) | |
| 5 | The kept grant is forgotten, so a reload of `admin/` no longer asks: after No Thanks, after accepting, after a used / expired link answer, and after signing out; and the sign-in `next` check no longer lets `../admin/?eventadmin=<token>` through (it becomes `../`) | new `admin.spec.js` test(s): each of the four cases followed by `page.goto("admin/")` → `h1` is not "Help Run an Event"; `page.evaluate(() => jcSafeNext("../admin/?eventadmin=" + T))` → `"../"` | |
| 6 | Regression: admin invites (`#admininvite=`), sign-in / join (`account`), and the rest of Organizer Tools behave as before | `admin.spec.js`, `admin-admins.spec.js`, `account.spec.js` green locally (mobile Chromium); full suite green in CI on the PR head | |
| 7 | Post-merge: commons.ae serves the new code: `admin/admin.js` builds `#eventadmin=` and `assets/api.js` no longer allows `?eventadmin=` in `next` | `curl -s https://commons.ae/admin/admin.js \| grep -c '#eventadmin='` ≥ 1 and `curl -s https://commons.ae/assets/api.js \| grep -c 'eventadmin='` = 0 (the sign-out cleanup names the storage key, not the parameter) | |

Decided (Claude): no screen changes — the question, buttons and copy are untouched; only where the token is carried changes. So no side-by-side screenshot row.
Decided (Claude): copy the `#admininvite=` pattern as-is (same 1-hour per-tab sessionStorage, same sign-out cleanup in api.js) under its own key `jc_event_grant`, rather than a shared helper: two small call sites, and the invite code is live and reviewed — extracting it would widen this PR beyond Zee's "small, own PR".
Decided (Claude): remove the `?eventadmin=` allow-list entry outright. Cost: someone halfway through signing in at the moment of deploy, from a page loaded before it, lands on the home page instead of the question; the link is not used up, so opening it again works. Keeping the entry would keep the token able to ride in `next`, which is what this change removes.
Decided (Claude): tier = token / auth handling → full rigor: code-reviewer AND security-reviewer, reports saved in `docs/qa/`.
