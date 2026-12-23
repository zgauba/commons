# account.spec.js flake — review note (2026-12-22)

Tier: tests only (no `commons/` change, no app code). No reviewer agent.

Test: `account.spec.js:620` "JWC remembered community: new tab + saved app keep ?community=e2e; a later link switches it".
Seen once in CI (#102, run 50039418309): `context.newPage()` right after `app.close()` hung to the 30 s timeout
("Protocol error (Target.createTarget): browserContextId"). Recorded in `docs/plans/backlog.md` on 2026-12-17.

## Reproduced (Mac mini, Chromium "mobile" project, 10 workers, `--repeat-each`)
| Code | Result |
|---|---|
| main c008b1c | 2/300, 2/600, 1/600, 3/600 failed. Always `browserContext.newPage: Target page, context or browser has been closed` at the `other = await context.newPage()` line after `app.close()`; the test sits there until the 30 s timeout and the context is reported closed |
| Attempt 1: wait for the post-sign-up navigation (`waitForURL` away from `/account/`) before `app.close()` | **worse**: 17/600, 24/600, 41/600 (same error). Hypothesis (closed mid-navigation) disproved |
| Fix: leave `app` and `other` open (no `close()` before the next `newPage()`) | 0/600 Chromium (10 workers); 0/100 WebKit (6 workers) |

## Root cause
Verified: the failure is `context.newPage()` hanging after a sibling page in the same context was closed, under load.
It fails at that call only, in the old code and in attempt 1. Closing a page and then opening one in the same
context is what the test did twice. Removing both closes removes the failure (0/600 against 3/600 on the same
machine and load).
Inferred, not proven: a Chromium `Target.createTarget` / page-close race in the browser, not an app bug. Nothing in
`commons/` is involved (the page being closed is a stubbed one, and the failure is in the browser protocol). Why
waiting for the page to settle made it worse was not investigated.

## Fix
`tests/e2e/specs/account.spec.js`: drop `app.close()` and `other.close()`. The pages share the context's storage,
which is what the test asserts, and the fixture closes the context at the end. No assertion changed or removed; no
sleep, retry or skip added.

## Not covered
Local Playwright was not run (another lane owned it); all runs were on the Mac mini.
