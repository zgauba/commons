# RET — code review, 2026-12-17

Reviewer: `code-reviewer` agent on the app diff (`origin/main...HEAD`: `commons/cats/log.js`, `commons/assets/strings/ret.js`, the 10 pages
loading it, the new RET test in `tests/e2e/specs/cats.spec.js`) and the `former` field in `jc_cat_log_json`. Verdict: APPROVE
(critical 0, high 0, medium 0, low 2).

| ID | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | Low | The font-size / colour comparison of the two meta lines shares one CSS rule, so it is close to tautological | Kept: cheap, and it fails if the former line is ever rendered outside the meta element (contract row 6's "same place and style"). |
| 2 | Low | The Arabic string is a draft | No action here. |

Verified by the reviewer: a name takes precedence, then `former === true`, else nothing (the test's three cases); the pack follows the
lane pattern and is loaded after `strings/h26.js` on every page; no sleeps, retries or skips; the server sends `former` for all four kinds.

Tests run locally (mobile Chromium, affected specs only): `cats.spec.js -g "RET:|Activity tab"`: 5 passed (RET en + ar, Activity tab,
two resident Activity checks). Screenshots: `docs/qa/ret/ret-former-volunteer-en.png`, `docs/qa/ret/ret-former-volunteer-ar.png`.
Database and security reviews: `ret-database-review-2026-12-17.md`, `ret-security-review-2026-12-17.md`.

## Integration (2026-12-17)
- Zeeshan approved shared changes 1–4 and the live apply ("approve both, apply RET live and merge").
- Pre-apply live: history 75, cron 13, no RET job or functions, `jc_event_stats` md5 82409442….
- Applied `20261217150000 ret_retention` with its history row: history 76 = 76 files; cron 14 (`jc-records-purge` `20 3 * * *` active); `jc_private.records_retention` + `account_forget` present; `jc_maintenance_status` keys include `metrics` and `records_purge`; `jc_event_stats` md5 unchanged (82409442…).
- Live SQL suite: part 1 1520, part 2 1965 ALL_TESTS_PASSED.
- Advisors: unchanged from after MET-a (rls_no_policy 62, anon 5, authenticated 180).
- Shared changes 1 (lanes row), 3 (ROADMAP item done), 4 (manifest) applied; 2 was already on the branch.
- Row 8 first scheduled run (03:20 UTC = 07:20 Dubai, 2026-12-18): to be checked. Row 9 (legal drafts): NOT done: the drafts still contain 12 + 1 `[[` markers, so they stay uncommitted.
