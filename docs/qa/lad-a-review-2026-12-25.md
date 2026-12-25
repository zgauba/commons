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
  `hlp-help.spec.js`: 223 passed, before and after the review fixes. After the rebase onto the main that has #211, with
  `fbr.spec.js` added: 251 passed.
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

## Code review, second pass (code-reviewer, at 3e65a77, after the fixes): 0 critical, 0 high, 0 medium, 1 low

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | Low | The two interaction fixes (both buttons locking together, the repeat tap) have no test of their own | **Accepted**: neither can lose or change data; the server's second word is what guards the deletion, and LAD-b's tests cover it |

## Code review, third pass (code-reviewer, at 451b3ef, after the rebase onto the main that has #211): no findings

`git range-diff` shows all seven commits unchanged by the rebase; the lines that meet #211's in `views.js` and
`content-organizers.js` are both present and separate, in both languages. Its last line is copied into "Merge evidence".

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

## Evaluator

### Round 1 (interim), at 3e65a77 (before the rebase), contract 70db5fe4

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | `LAST_ADMIN` answer → warning, "Open Admins", no-admin line, "Delete Anyway"; still signed in, on the Account tab | PASS | My run: "last community admin (en)…" and "…Open Admins lands on the Admins screen…" both ✓. I read both tests: they assert all four pieces inside the Delete panel, no `logout` call, the URL still `home/?tab=account` with the tab selected, then `admin/?open=admins` with h1 "Admins". The strings in `strings.js` match the contract text. |
| 2 | "Delete Anyway" sends `DELETE_LAST_ADMIN`, then signs out to the front page | PASS | Same test ✓. Recorded calls equal `[{p_confirm:"DELETE"},{p_confirm:"DELETE_LAST_ADMIN"}]`, the URL ends `/commons/`, and a `logout` call is present. |
| 3 | Nothing changes for anyone else; Leave panel never shows the last-admin text | PASS | "delete account needs DELETE typed…" ✓. Its diff against main is only the one added `Delete Anyway` count 0 line. That assertion runs before the DELETE tap, so I also read `home.js`: the warning is drawn only on code `LAST_ADMIN`, only in the Delete panel, and the Leave handler is untouched. The new test asserts `#delLastAdmin` appears once, inside the Delete panel, and that the Leave panel has no "Delete Anyway". |
| 4 | Same four pieces in Arabic, right to left | PASS | "last community admin (ar)…" ✓ (asserts `dir="rtl"` and each text from the dictionary). The dictionary values match the contract's Arabic. `strings-parity.spec.js` 8/8 ✓. |
| 5 | The changed panel looks like the Delete panel it grows from | PASS | I took all four pictures again and opened them; they are byte-identical to the committed ones. Same panel and grey help-text style, and "Delete Anyway" has the same red outline as "Delete My Account". "Open Admins" is a neutral outline. There are clear gaps and nothing is cut off at phone width; Arabic is right-aligned. |
| 6 | Organizer log tells the two cases apart, never the raw key | PASS | "admin log: actions in words…" ✓. It has two new `admin_account_delete` rows (`last_admin` true and false), with exact labels asserted in English and Arabic. The test diff only adds rows and assertions; the row count goes from 4 to 6 for the two new rows. |
| 7 | Help pages, English and Arabic | PASS | The diff of `content-start.js` (Your account) and `content-organizers.js` (How someone gets access, right after "Keep at least two community admins") says both things in both languages. `help.spec.js` 1, `hlf-help.spec.js` 38 and `hlp-help.spec.js` 95 tests, all ✓. |
| 8 | Whole suite green in both browsers | CI-LATER | Waits for the `e2e` and `e2e-webkit` checks on the PR. Not run here. The branch changes nothing under `.github/`. |

PASS 7 · FAIL 0 · DEFERRED 0 · HUMAN 0 · CI-LATER 1 → NOT READY (interim; ready for the final round)

### Round 2 (final), at 4ecc27e, contract 9cc36a15

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | `LAST_ADMIN` → warning, "Open Admins", no-admin line, "Delete Anyway"; still signed in on Account | PASS | My run: 223 passed, exit 0. `home.spec.js:376` (en) asserts the texts inside the Delete panel, href `admin/?open=admins`, URL still `home/?tab=account`, Account tab selected, no `logout` call. `home.spec.js:411` taps the link and sees h1 = `adm_ad_title` ("Admins"). |
| 2 | "Delete Anyway" sends `DELETE_LAST_ADMIN`, then signs out to the front page | PASS | Same test (en and ar): recorded calls equal `[{p_confirm:"DELETE"},{p_confirm:"DELETE_LAST_ADMIN"}]`, URL ends `/commons/`, `logout` called. |
| 3 | Nothing changes for anyone else; Leave panel never shows the text | PASS | `home.spec.js:351` passed; its diff is one added line (`Delete Anyway` count 0). The new test asserts `#delLastAdmin` appears once, in the Delete panel, and that the Leave panel has no "Delete Anyway". In `home.js` the warning is drawn only on code `LAST_ADMIN`. |
| 4 | Arabic, right to left | PASS | `home.spec.js:376` (ar) passed with `dir=rtl` and texts from the dictionary. I compared the four Arabic strings with the Check: they match. All 8 `strings-parity.spec.js` tests passed. |
| 5 | Panel looks like the Delete panel it grows from | PASS | I took all four pictures in my own run (byte-identical to the committed ones) and looked at before and after in en and ar. Same panel and help-text style; "Delete Anyway" has the same red outline as "Delete My Account"; nothing touching or cut off; Arabic mirrored. |
| 6 | Organizer log tells the two cases apart, en and ar | PASS | `admin-households.spec.js:228` passed. It asserts both exact labels in English and Arabic for `last_admin` true and false. The row count went 4 → 6 because two fixture rows were added; no assertion was loosened. |
| 7 | Help pages, en and ar | PASS | The diff adds the text in both languages under "Your account" (`content-start.js`) and "How someone gets access" (`content-organizers.js`), right after the "Keep at least two community admins" note. `help`, `hlf-help` and `hlp-help` specs passed (1, 38 and 95 tests). |
| 8 | Whole suite green in both browsers | PASS | CI run 51822828470, built from 451b3ef: `e2e` success (shards 937 + 937 passed), `e2e-webkit` success (611 + 610 + 610 passed). No failed, flaky or skipped lines in the shard logs. 451b3ef is an ancestor of HEAD; the diff to HEAD is only `docs/plans/LAD-a-contract.md` and `docs/qa/lad-a-review-2026-12-25.md`. |

PASS 8 · FAIL 0 · DEFERRED 0 · HUMAN 0 · CI-LATER 0 → READY

Possible flakes: none. Re-agreed rows: none. Disputes: none.

### Round 3 (final), at 76bf9e9 (after main was merged in: only `docs/plans/ROADMAP.md` differs), contract 9cc36a15

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | `LAST_ADMIN` answer → warning, Open Admins link, no-admin line, Delete Anyway; still signed in, on Account | PASS | Six-file run: exit 0, "223 passed (46.4s)". Tests `home.spec.js:376` (en) and `:411` are in the output. They assert the four pieces inside the Delete panel, the `admin/?open=admins` link, no `logout` call, the Account tab still selected, and the "Admins" heading after tapping the link. English strings in `commons/assets/strings.js` match the Check word for word |
| 2 | Delete Anyway sends `DELETE_LAST_ADMIN`, then signs out to the front page | PASS | Same test (en and ar): recorded calls equal `[{p_confirm:"DELETE"},{p_confirm:"DELETE_LAST_ADMIN"}]`, address ends `/commons/`, a `logout` call was made |
| 3 | Nothing changes for anyone else; Leave panel never shows the text | PASS | `home.spec.js:351` "delete account needs DELETE typed…" passed. The diff adds only the `Delete Anyway` count 0 assertion to it; nothing was removed or loosened. The new test asserts the warning appears once on the page, in the Delete panel, and that the Leave panel has no Delete Anyway |
| 4 | Arabic, right to left | PASS | `home.spec.js:376` (ar) passed, including `dir="rtl"`; all 8 `strings-parity.spec.js` tests passed. The four Arabic strings match the Check exactly and show in my own screenshot |
| 5 | Changed panel matches the Delete panel it grows from | PASS | I took fresh before/after pictures in en and ar and looked at all four. Same panel and help-text style, Delete Anyway has the same red outline as Delete My Account, clear gaps, nothing cut off, Arabic right-aligned. All four are byte-identical to the committed ones in `docs/qa/lad/` |
| 6 | Organizer log tells the two cases apart, never the raw key | PASS | `admin-households.spec.js:228` passed, extended with two `admin_account_delete` rows (`last_admin` true and false). Exact labels asserted in English and Arabic. The row count went from 4 to 6 because of the two added fixture rows, not a weakened test |
| 7 | Help pages, English and Arabic | PASS | Diff read: `content-start.js` (Your account) and `content-organizers.js` (right after the "Keep at least two community admins" note) both say it in both languages. `help`, `hlf-help` and `hlp-help` specs were in the 223 passed |
| 8 | Whole suite green in both browsers | PASS | `e2e` and `e2e-webkit` are `success` on HEAD (run 51824783088), but that run **inherited** its result and ran no tests. The tests ran in 51822828470 at 451b3ef: Chromium 937 + 937 passed, WebKit 611 + 610 + 610 passed, no failed, flaky or skipped lines, `retries: 0`. 451b3ef is an ancestor of HEAD, and the diff from it to HEAD lists only three files under `docs/`. Main's change since that run's base is only `docs/plans/ROADMAP.md`. No `.github/` change on the branch |

PASS 8 · FAIL 0 · DEFERRED 0 · HUMAN 0 · CI-LATER 0 → READY

Not covered by this verdict (the evaluator's note): every `LAST_ADMIN` answer here is stubbed; this half is not the fix
until LAD-b is live.

## Merge evidence
TIER: 2
EVALUATOR: READY head=76bf9e90e4b9f725d6b7ff0ab6f65b376f98e3f4 contract=9cc36a15
CODE-REVIEW: critical=0 high=0 head=451b3ef1baaa122fb52d62339ef587d640e616f7
