# EML: email links refuse an address that could add a recipient: contract

Agreed 2026-12-25. ROADMAP entry "Email links in the inboxes: refuse `%` in an address" (from FCB's security review,
2026-12-25). Zeeshan, 2026-12-25, to the list of small launch-gate fixes that named "`%` in email links":
"Yes start lanes 1 to 3".

**Root cause (found before this contract):** two pieces of code build a `mailto:` link from stored data and check the
address with a pattern that lets `%` through. A mail app reads `%2C` as a comma, so one tap could address a second person.
- `fbExtrasHtml` in `commons/admin/views.js`. It draws the contact on both inboxes: the owner's Feedback Inbox and
  Organizer Tools → Requests.
- The Community → Info, the email button on a row, `rowButton` in `commons/community/community.js` (this one also let
  `,` and `;` through).

**"Check first whether sign-up accepts such an address" (the ROADMAP entry's own first step): it does.** Sign-up is
Supabase Auth, and its public source accepts `%` in the name part of an address: `validateEmail` in
`internal/api/mail.go` (supabase/auth, release v2.200.0) checks only length and `checkmail.ValidateFormat`, whose
pattern allows `%`. Nothing in this repo checks the address at sign-up (`commons/account/account.js`). This was read
from the source, not tried with a live sign-up. So the link has to refuse it.

**Change:** one shared helper, `jcMailHref` in `commons/assets/api.js` (added lines only), gives a `mailto:` link or
nothing. An address with `%`, a comma, `;`, `?`, `&`, `#`, a space or a second `@` gets no link and is shown as plain
text, so it can still be read and copied. One added line in `commons/admin/admin.css` lets a long address wrap inside
its card. No database change: the server still stores such an address.

Tier 2: screen logic. No new screen, no new wording.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | Feedback Inbox: an address with `%` has no email link and is still shown; an ordinary address, one with `+` included, keeps its link | `tests/e2e/specs/fbr.spec.js`, test "owner inbox: an email with % gets no mailto link and stays readable; a normal one keeps its link" passes, and fails on the code before the fix | **Pass**: 2026-12-25, passes at 292ba5d (49 passed: `fbr.spec.js` + `community.spec.js`, Chromium phone). Before the fix, with the app files put back: failed, 1 `mailto:` link found where 0 expected |
| 2 | Organizer Tools → Requests: the same, an address with `%` has no email link and is still shown; an ordinary address keeps its link | `tests/e2e/specs/fbr.spec.js`, test "area requests: an email with % gets no mailto link and stays readable; a normal one keeps its link" passes | **Pass**: 2026-12-25, passes at 292ba5d (same run) |
| 3 | The Community → Info: a row's address with `%` has no email link and is still shown | `tests/e2e/specs/community.spec.js`, test "escaping: a hostile home number or village never becomes markup (map, popup, homes)" passes with its `%2C` row, and fails on the code before the fix | **Pass**: 2026-12-25, passes at 292ba5d (same run). Before the fix: failed, 1 `mailto:` link found where 0 expected |
| 4 | The plain-text address fits a phone screen: a long one with nowhere to break wraps inside its card, nothing is cut off | the two `fbr.spec.js` tests above measure that the text ends inside the card (they fail without the added style line); pictures `docs/qa/eml/owner-inbox-odd-email-en.png`, `docs/qa/eml/requests-odd-email-en.png` and `docs/qa/eml/info-row-odd-email-en.png` | **Pass**: 2026-12-25, both tests pass at 292ba5d; without the style line both failed at the width check (2 failed). The two inbox pictures show the long address wrapped inside its card; the Info picture's addresses are short (a long one wraps there through `.bklist > li`, `commons/assets/app.css:286`) |
| 5 | The sign-up question is answered, with its source | the paragraph above; the review note repeats the file and release read | **Pass**: read 2026-12-25 from supabase/auth v2.200.0, `internal/api/mail.go` `validateEmail` and badoux/checkmail `checkmail.go` (the pattern's name part includes `%`); repeated in `docs/qa/eml-review-2026-12-25.md` |
| 6 | Help pages: the pages that describe these links are still right | review note lists the Help pages read and what, if anything, changed | **Pass**: `docs/qa/eml-review-2026-12-25.md`, "Help pages": Help → Organizers read (Requests, Feedback Inbox, Community Info). One line changed, in English and Arabic: Requests no longer says every contact is a link, and a new sub-bullet says an address with unusual characters is shown as text to copy |
| 7 | The whole suite is green in both browsers | `gh pr checks <n>`: `e2e` and `e2e-webkit` pass | **Pass**: 2026-12-25, zgauba/commons#211 at 8aabb6c: `e2e` and `e2e-webkit` pass (all 14 checks pass, run 51820265506) |

Not in this change: refusing such an address when it is saved (a migration; `jc_info` allows `%` today, and account
emails are checked by Supabase Auth, which accepts it).
