# LAD-a — contract

Status: agreed 2026-12-25 (Claude; intent check)
Plan: `docs/plans/LAD-plan.md` (`/plan-change` in session, 2026-12-25)

The app half of "the last community admin deletes their account". Zeeshan, 2026-12-25: "Yes move the \"last admin can
delete their account\" fix move before launch", and, to the question of what Commons should do: "Warn, then allow
(Recommended)". The database half (LAD-b) follows with its own contract; until it is live the server never answers
`LAST_ADMIN`, so this half changes nothing for anyone yet.

Tier 2: screen logic. No database change in this half.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | On My Home → Account, a person types DELETE and taps Delete My Account; when the server answers `LAST_ADMIN`, the Delete panel shows "You're the last community admin. Add another one first.", a link "Open Admins" that opens the Admins screen itself (Organizer Tools → Admins, address `../admin/?open=admins`), the line "If you delete your account now, this community will have no admin." and a button "Delete Anyway". The person is still signed in and still on the Account tab | `tests/e2e/specs/home.spec.js`, a new test beside "delete account needs DELETE typed; then signs out to the public landing", with the stubbed `jc_account_delete` answering `LAST_ADMIN` to `DELETE`; the test also taps "Open Admins" and sees the Admins screen's heading "Admins" | |
| 2 | Tapping "Delete Anyway" sends `jc_account_delete` with `p_confirm` exactly `DELETE_LAST_ADMIN`, then signs the person out to the front page, as an ordinary deletion does | the same test: the recorded call's arguments equal `{ p_confirm: "DELETE_LAST_ADMIN" }`, the address ends `/commons/`, a `logout` call was made | |
| 3 | Nothing changes for anyone else: a person who is not the last admin deletes with one tap as today (`p_confirm` `DELETE`, no last-admin text, no "Delete Anyway" ever shown); DELETE not typed still says "Type DELETE to confirm." and sends nothing; the Leave panel never shows the last-admin text | the existing test "delete account needs DELETE typed; then signs out to the public landing" passes unchanged, plus one added assertion in it that `Delete Anyway` is not on the page | |
| 4 | Arabic: the same four pieces appear in Arabic, right to left: «أنت آخر مشرف للمجتمع. أضف مشرفاً آخر أولاً.», a link «افتح المشرفين», the line «إذا حذفت حسابك الآن فسيبقى هذا المجتمع بلا مشرف.» and a button «احذف على أي حال» | the new test runs in `en` and `ar` and asserts each text from the strings dictionary; `strings-parity.spec.js` passes | |
| 5 | The changed panel looks like the Delete panel it grows from: same panel, same help-text style, the same red outline button style for "Delete Anyway" as "Delete My Account", nothing touching, nothing cut off at phone width | side-by-side pictures, before and after, English and Arabic: `docs/qa/lad/account-delete-before-en.png`, `account-delete-last-admin-en.png`, `account-delete-before-ar.png`, `account-delete-last-admin-ar.png` | |
| 6 | The organizer log tells the two cases apart for the action LAD-b will write (`admin_account_delete`). When the row says the community was left with no admin (`last_admin` true) the log line reads "An admin deleted their account. The community has no admin." (Arabic «حذف مشرف حسابه. المجتمع بلا مشرف الآن.»). Otherwise it reads "An admin deleted their account" (Arabic «حذف مشرف حسابه»). Never the raw key | `tests/e2e/specs/admin-households.spec.js`, the existing organizer-log test (the one whose fixture has the `member_remove` row) extended with two `admin_account_delete` rows, one with `last_admin` true and one with it false; both labels are asserted in English and in Arabic | |
| 7 | Help pages, English and Arabic: Getting Started → Your account says that the last community admin is asked to add another admin first and can still delete; Help → Organizers → "How someone gets access" says the same beside "Keep at least two community admins" | the two Help files' diff; `help.spec.js`, `hlf-help.spec.js` and `hlp-help.spec.js` pass | |
| 8 | The whole suite is green in both browsers | `gh pr checks <n>`: `e2e` and `e2e-webkit` pass | |

Decided (Claude): the app half ships first, the database half second: with the database first, a last admin on today's app would see only "Something went wrong" until the app followed.
Decided (Claude): the second confirm word is `DELETE_LAST_ADMIN`, sent only by "Delete Anyway". The person does not type it: they already typed DELETE, and the button names what it does.
Decided (Claude): "Open Admins" opens the Admins screen through a new address, `?open=admins`, built the way `?open=requests` already opens Requests (`commons/admin/core.js`). It opens only for a community admin; anyone else lands on Organizer Tools as usual.
Decided (Claude): the last-admin sentence is the one Step Down already shows (`hub_role_err_LAST_ADMIN`), so the two say the same thing.
Decided (Claude): an admin who holds the role only by the community code counts as an admin here, as in Remove and Step Down. The "fewer than two admins added by name" warning on the Admins screen stays as the nudge.
Decided (Claude): Privacy Policy and Terms are not changed: "delete your account yourself at any time" stays true.
Decided (Claude): this half alone is not the fix. The change is reported done only when LAD-b is live, and LAD-b is before launch (Zeeshan, 2026-12-25).
