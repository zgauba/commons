# MH3 — contract
Status: agreed 2026-12-22 (Claude; intent check)
Plan: /plan-change in session, 2026-12-22. Zeeshan: "swap positions of Acount and App in the sub menu... Also, I think we
can merge Home and Household into 1 called Household"; then "go with App, write the plan".
Scope: `commons/home/home.js`, `commons/help/content-start.js`, tests under `tests/e2e/specs/`, docs. No protected file,
no database change.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **Three tabs: Household · App · Account.** My Home's tab row reads **Household · App · Account** (AR: أهل المنزل · التطبيق · الحساب, right to left), fits with no sideways scroll at 320 and 375 px in EN and AR, and Household is selected when the address has no `?tab=`. Arrow keys move Household → App → Account and wrap; Home/End go to Household/Account. | `app-tab.spec.js` row 1 (updated to three tabs) and `a11y.spec.js` "My Home tabs" keys test, Chromium + WebKit | |
| 2 | **Household holds both of today's tabs, in order.** The Household tab shows: the home card (home name, village, pin status, Move pin / Add pin, Fix home when the home has one member, My Pets when Pets is on), then the members list with "You" and the Invite button, then Your history (when the home has any). With Pets off: no My Pets, everything else the same. EN and AR. | `home.spec.js` My Home tests (extended: card, members and Invite on one tab, in that DOM order; Pets-off case) | |
| 3 | **Old and new links land on Household.** `home/`, `home/?tab=household` and `home/?tab=home` (today's Home tab) all open Household selected; after `?tab=home` the address no longer contains `tab=home`. `home/?tab=app`, `home/?tab=account`, and the old `#bar`, `#notifications`, `#feedback` links still open App or Account as today. | `app-tab.spec.js` row 5 loop (extended with `home/`, `?tab=household`, `?tab=home`) | |
| 4 | **Joining a home still ends on Household.** An invitee who accepts lands on Household with the "joined" message and `?tab=household`; the sign-up steps (claim → pin → Stay in the loop → My Home) end on My Home with Household selected. | `home.spec.js` invite tests; `sgn-signup.spec.js` | |
| 5 | **Everything on Household still works.** Move pin opens the pin screen and Cancel comes back to Household; Fix home opens the home form; Invite makes a link with Copy and Share; My Pets goes to Pets → Mine. | `home.spec.js` (existing tests, re-pointed to Household) | |
| 6 | **Help says three tabs.** Help → Home and My Home says three tabs, **Household** (your home, its pin and details, the people in it, Invite), **App**, **Account**; "To move the pin later: My Home → Household → Move pin" (EN + AR); "Open Household and tap Invite" unchanged. No `{{mh_tab_home}}` is left under `commons/`. The ? and footer Help on Household open `help/home/#my-home`. | `grep -rn "mh_tab_home" commons/help` returns nothing; `app-tab.spec.js` row 7 (updated); `hlf-help.spec.js`; screenshot of the Help section EN + AR | |
| 7 | **Looks like today's two tabs stacked (visual).** The Household tab is today's Home tab panel followed by today's Household panel and today's history section: same panels, buttons, spacing and icons, no new heading repeating "Household". EN and AR. | Side-by-side screenshots at 375 px: main's Home tab and Household tab next to the branch's Household tab, EN + AR, in `docs/qa/mh3/` | |
| 8 | **Nothing else breaks.** `home`, `account`, `app-tab`, `sgn-signup`, `sgn-screens`, `ahs-signup`, `a11y`, `shell`, `hlf-help`, `hlp-help`, `strings-parity`, `section-names` pass on Chromium; the whole suite passes in CI on Chromium and WebKit. The `rpc("…")` list in `home.js` is identical to main; no file under `supabase/` or in the protected list changes. | Local Chromium run of those specs; `gh pr checks`; `git diff origin/main -- supabase/ commons/assets/` empty | |
| 9 | **Help pages** (standing rule): covered by row 6; no other Help page names Home as a My Home tab. | `grep -rn "My Home → Home\|منزلي ← المنزل" commons/` returns nothing | |

Decided (Claude): the merged tab keeps the key `household` and becomes the default tab, so `?tab=household` links (the
invitee's) keep working unchanged and `?tab=home` falls back to it like any unknown tab.
Decided (Claude): `mh_tab_home` stays in `strings.js`, unused. Removing it would change a protected file (a
shared-changes entry and Zeeshan's review) for one dead key; it can go in a later strings clean-up.
Decided (Claude): no new heading above the members list. The tab is already called Household, and APP's rule was no
heading repeating the tab's name; today's Household tab has none either.
