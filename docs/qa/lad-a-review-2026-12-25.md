# LAD-a review, 2026-12-25

Scope: the app half of "the last community admin deletes their account" (Zeeshan, 2026-12-25: fix before launch; "Warn,
then allow"). Tier 2, screen logic. Plan `docs/plans/LAD-plan.md`, contract `docs/plans/LAD-a-contract.md`. The database
half (LAD-b) is a separate change with its own contract and rehearsal.

## What changed

- **My Home → Account** (`commons/home/home.js`): when the server answers `LAST_ADMIN` to the ordinary delete, the Delete
  panel shows "You're the last community admin. Add another one first.", an "Open Admins" link, "If you delete your
  account now, this community will have no admin." and "Delete Anyway", which sends the second word
  `DELETE_LAST_ADMIN`. Both delete buttons lock while either request is in flight.
- **Organizer Tools** (`commons/admin/core.js`, `events.js`): `?open=admins` opens Admins once, for a community admin
  only, the same way `?open=requests` opens Requests.
- **Admin Log** (`commons/admin/views.js`, `modules.js`): the action `admin_account_delete` reads "An admin deleted
  their account", or "An admin deleted their account. The community has no admin." when the row says so. It names no
  one: the account is gone, and it must not read "Automatic".
- **Strings**, English and Arabic: five new strings, added lines only.
- **Help**, English and Arabic: Getting Started → Your account, and Organizers → How someone gets access.

## Known order gap

Until LAD-b is live the server never answers `LAST_ADMIN`, so the warning cannot appear, while the Help pages already
describe it. LAD-b is built straight after this change. No residents use the app yet.

## Screens

Looked at, phone width, 2026-12-25: `docs/qa/lad/account-delete-before-en.png`, `account-delete-last-admin-en.png`,
`account-delete-before-ar.png`, `account-delete-last-admin-ar.png`. The warning grows inside the same Delete panel with
the same help-text style; "Delete Anyway" has the same red outline as "Delete My Account"; "Open Admins" is a neutral
outline button; nothing touches or is cut off; Arabic runs right to left.

## Tests (local, phone-size Chromium, 2 workers, one run at a time)

- `home.spec.js`, `admin-households.spec.js`, `strings-parity.spec.js`, `help.spec.js`, `hlf-help.spec.js`,
  `hlp-help.spec.js`: 223 passed, before and after the review fixes.
- Before the change (the build agent's run on a scratch copy with `home.js` and `views.js` from the base): 4 failed.
- `.claude/verify.sh`: green.

## Code review, first pass (code-reviewer, at ba98ae1): 0 critical, 0 high, 2 medium, 5 low

| # | Severity | Finding | Disposition |
|---|---|---|---|
| M1 | Medium | The new log line would show "Automatic" as who did it, because a deleted account has no name left | **Fixed**: no name is shown for this action; the test asserts the empty line |
| M2 | Medium | The Help sentences are true only once LAD-b is live | **Accepted**: see "Known order gap"; the contract asks for Help in this half and LAD-b follows directly |
| L1 | Low | Switching language drops the warning until the next tap | **Accepted**: one tap on Delete My Account brings it back; the typed DELETE is kept |
| L2 | Low | Only the tapped button was busy | **Fixed**: both buttons lock together |
| L3 | Low | A repeat tap on Delete My Account did nothing visible | **Fixed**: it clears the message line and scrolls to "Delete Anyway" |
| L4 | Low | `role="alert"` covers only the first sentence | **Deferred** to LAD-b's app touch-up: the second sentence sits beside its button and is read in order |
| L5 | Low | The "no Delete Anyway" assertion ran before any tap | **Fixed**: moved after the "Type DELETE" assertion |

## Plan conformance (code-reviewer, first pass)

| Plan row | Plan said | Result | Evidence |
|---|---|---|---|
| Prior art: destructive panel | REUSE | FOLLOWED | `home.js`, `.btn.ghost.danger` inside the existing `.danger-zone` |
| Prior art: last-admin wording | REUSE same string | FOLLOWED | `hub_role_err_LAST_ADMIN` |
| Prior art: help text in panel | REUSE `.help` | FOLLOWED | `home.js` |
| Prior art: open one screen by link | REUSE `?open=` pattern | FOLLOWED | `core.js`, `events.js` |
| Prior art: details-dependent log line | REUSE `module_set` pattern | FOLLOWED | `views.js` |
| Prior art: error display | `showErr`; `LAST_ADMIN` drawn in panel | FOLLOWED | `home.js` |
| Prior art: log label | REUSE `LOG_KEYS` + `adm_log_` | FOLLOWED | `modules.js`, `strings/admin.js` |
| Prior art: second confirm word | NEW | FOLLOWED | `home.js` |
| Screens to match: Delete panel | MATCH | FOLLOWED | the four pictures |
| Contract rows 1 to 7 | as stated | FOLLOWED | see the contract's Pass cells |

Duplication with `commons/assets/` or another module: none found.
