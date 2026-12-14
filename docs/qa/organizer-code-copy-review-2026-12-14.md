# Organizer-code copy fix: review note (2026-12-14)

Tier: cosmetic (copy only, no logic). No reviewer agent, per the tiered-verification rule.

## What changed
The shared `events` organizer code was retired in RE-1/RE-2, so the remaining "organizer code" wording was out of date (the follow-up RE-1 left open).

| Key | Before (EN / AR) | After (EN / AR) |
|---|---|---|
| `adm_code` (lock field label) | Organizer code / رمز المنظم | Community admin code / رمز مشرف المجتمع (same as `adm_code_community` and the lock help text) |
| `adm_h_locked_here` | {a} after wrong organizer codes. / {a} بعد رموز منظمين خاطئة. | {a} after wrong admin codes. / {a} بعد رموز مشرفين خاطئة. |
| `adm_h_locked_text` | {a} here after wrong organizer codes · … / {a} هنا بعد رموز منظمين خاطئة · … | {a} here after wrong admin codes · … / {a} هنا بعد رموز مشرفين خاطئة · … |
| `adm_h_wrong_text` | {a} wrong organizer codes · … / {a} رمز منظمين خاطئ · … | {a} wrong admin codes · … / {a} رمز مشرفين خاطئ · … |

`tests/e2e/specs/admin-health.spec.js`: three assertions updated to the new wording.

## Checked
- `admin-health.spec.js` + `admin.spec.js` (mobile project): 86 passed.
- Screenshots of the lock screen, member persona, EN + AR (`/shot admin/`): the field label reads "Community admin code" / "رمز مشرف المجتمع" and matches the help text above it. No layout change.
- `grep -rn "wrong organizer\|Organizer code\"\|رمز المنظم\|منظمين خاطئ" commons tests` returns nothing.

Out of scope (still accurate): "Organizer Tools" (the area's name), `err_NOT_ORGANIZER`, "organizers" meaning people.
