# LAD: the last community admin deletes their account: plan

`/plan-change` in session, 2026-12-25. Audit finding G5 (`docs/qa/grant-model-audit-2026-12-12.md`, "G5").

## Zeeshan's words

- 2026-12-25: "Yes move the \"last admin can delete their account\" fix move before launch".
- 2026-12-25, question box, to "When the last community admin tries to delete their own account (My Home → Account →
  type DELETE), what should Commons do?": **"Warn, then allow (Recommended)"**. The option read: first tap is stopped
  with "You're the last community admin. Add another one first." and a link to the Admins screen; a second, clearly
  labelled button, "Delete Anyway", still deletes; the policy stays true, nobody is stranded, and the organizer log
  records that the community has no admin. Its picture showed "Open Admins" and "If you delete your account now, this
  community will have no admin."

## Why not a plain refusal

The Privacy Policy and Terms say "You can delete your account yourself at any time". A refusal would make that untrue,
and it would strand the only member of a new community and an admin who holds the role by the community code (they
cannot add admins). Removing an admin, stepping down and removing a member already refuse to leave zero admins
(`LAST_ADMIN`); account deletion was left open on purpose in November (R4a-3) and is the one path this changes.

## Split

Decided (Claude): two parts, the app first.
- **LAD-a, app** (this contract: `docs/plans/LAD-a-contract.md`): the Account screen understands the server's
  `LAST_ADMIN` answer and offers "Delete Anyway", which sends the second confirm word `DELETE_LAST_ADMIN`; the
  organizer log gets a label for the new action; Help says what the last admin sees. Until LAD-b is live the server
  never answers `LAST_ADMIN`, so nothing changes for anyone.
- **LAD-b, database** (its own contract, `/db-rehearse`): `jc_account_delete(text)` keeps its signature and grants.
  For a community admin it takes the same lock as Remove and Step Down, answers `LAST_ADMIN` to `'DELETE'` when they
  are the last one, deletes on `'DELETE_LAST_ADMIN'`, cancels their open admin links and writes one organizer-log
  line (`admin_account_delete`, with `last_admin` and `links_cancelled`, no person in it).
- Why this order: with the database first, a last admin on the app as it is today would see only "Something went
  wrong" until the app followed. With the app first there is no such gap.

## Inventory (LAD-a)

| Layer | Touched? |
|---|---|
| App, My Home → Account (`commons/home/home.js`, delete panel and handler) | Yes |
| Strings EN + AR (`commons/assets/strings.js`, `commons/assets/strings/admin.js`) | Yes, added lines |
| Organizer log labels (`LOG_KEYS`, `commons/admin/modules.js`) | Yes, one key |
| Help (`commons/help/content-start.js`, `commons/help/content-organizers.js`) | Yes |
| Database, RPCs, policies | Not touched: no file under `supabase/` changes (LAD-b) |
| Scheduled jobs, email, push, storage, Cloudflare, legal pages | Not touched: `git diff --stat` shows none of `supabase/`, `ops/`, `commons/legal/`, `commons/sw.js` |

## Prior art

| Building block | Existing version | Decision |
|---|---|---|
| Destructive action panel | `.panel.danger-zone` + `.btn.ghost.danger`, `docs/design.md` "Panel + Save + danger zone"; the Delete panel itself, `commons/home/home.js:176-180` | REUSE |
| Last-admin wording | `hub_role_err_LAST_ADMIN`, `commons/assets/strings.js:246` (EN), `:558` (AR), used by Step Down | REUSE the same string |
| Help text inside a panel | `.help` paragraph, same panel | REUSE |
| Link that opens one Organizer Tools screen | `?open=requests` → Requests, `commons/admin/core.js:28`, `commons/admin/events.js:738` | REUSE the pattern: `?open=admins` → Admins |
| Log line that depends on the row's details | `module_set` → on / off labels, `commons/admin/views.js:756` | REUSE the pattern for `last_admin` |
| Error display | `showErr(code)` → `err_<CODE>`, `commons/assets/api.js` | REUSE for every other code; `LAST_ADMIN` is drawn in the panel because it needs two actions |
| Organizer log label | `LOG_KEYS` + `adm_log_<action>`, `commons/admin/modules.js:27`, `commons/admin/views.js:758` | REUSE |
| Second confirm word | none: grep `DELETE_` in `commons/` finds no other | NEW |

## Screens to match

| Changed screen | Must look like | MATCH / DEPART |
|---|---|---|
| My Home → Account, Delete panel after the server says `LAST_ADMIN` | The same panel before it (My Home → Account, `commons/home/home.js`): same panel, same text style, same button style | MATCH |

## Regression surface

- A member who is not an admin deletes their account exactly as today: type DELETE, tap, signed out to the front page.
- DELETE not typed: "Type DELETE to confirm." and nothing is sent.
- Leave My Home, in the panel above, is untouched and never shows the last-admin text.
- The organizer log still shows every existing action with its label.

## Premortem

| Mode | Exposed? | Mitigation |
|---|---|---|
| 1 Silent data corruption | No: LAD-a writes nothing new | n/a |
| 2 Silent zero-output | Yes: "Delete Anyway" could send the wrong word and the server would answer `CONFIRM_REQUIRED` | The test asserts the exact argument sent; LAD-b's SQL checks accept exactly that word |
| 2b Config drift | Yes: the word `DELETE_LAST_ADMIN` lives in the app and in the function | LAD-b's contract carries a row that greps both for the one spelling |
| 5 Race | No in LAD-a (LAD-b takes the shared advisory lock) | n/a |
| 6 Auth | No: no grant or policy changes; the second word only matters to the caller's own account | n/a |
| 7 Rollback | `git revert` of the merge; nothing stored | n/a |
| 8 Visual drift | Yes: new text and a second button in a danger panel | "Screens to match" + side-by-side pictures, EN and AR |
| The community is left with no admin anyway (Delete Anyway, Exit admin, a lapsed code holder) | Yes, by design | LAD-b's log line records it; the break-glass step in `docs/architecture.md` recovers it; the "fewer than two admins added by name" warning stays |
