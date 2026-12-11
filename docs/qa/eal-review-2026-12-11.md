# EAL review — per-event admin link token into the fragment (2026-12-11)

Scope: `commons/admin/admin.js` (grant link read / kept / forgotten, link builder, sign-in way back),
`commons/assets/api.js` (`jcSafeNext` loses the `?eventadmin=` entry; sign-out also clears `jc_event_grant`),
`tests/e2e/specs/admin.spec.js`. Contract: `docs/plans/EAL-contract.md`. Tier 3 (token / auth handling).
Reviewers: `code-reviewer` and `security-reviewer`, both on head `b74a20109f5bd91c0660ff87b6c3b5cbd84af92b`.

## Tests

- Local, mobile Chromium: `admin.spec.js` + `admin-admins.spec.js` + `account.spec.js` → **129 passed**.
- The 5 new / changed grant-link tests run against origin/main's `admin.js` + `api.js` → **5 failed** (link form,
  fragment ignored, token in `next` for both forms, `jcSafeNext` still allowing it). They test the change itself.
- Full suite (mobile + WebKit): CI on the PR.

## Findings and disposition

| # | Reviewer | Severity | Finding | Disposition |
|---|---|---|---|---|
| C-L1 / S-n/a | code | Low | Same-document hash change (already on `admin/`, open `admin/#eventadmin=…`) isn't re-read; no `hashchange` listener | **Accepted**: identical to the live `#admininvite=` pattern; a grant link is opened fresh from WhatsApp. The test opens it via `about:blank` for that reason |
| C-L2 | code | Low | No test that other query params survive an old `?…&eventadmin=` link | **Accepted**: `acceptView` already clears the whole query (`jcSetUrl(null)`, unchanged, pre-existing), so no other param is observable on the question screen; the IIFE keeps them only until then |
| C-L3 | code | Low | A malformed token is ignored silently; a stored valid one from this tab is shown instead | **Accepted**: same as before ("invalid → null") and as `#admininvite=`; the stored token is this tab's own |
| S-L1 | security | Low | Shared phone, no sign-out: a second person signing in on the same tab within 1 h is asked about the first person's grant | **Accepted (parity)**: identical in the reviewed `#admininvite=` pattern; asked first, server checks same-community membership, single use. Not widened here (Zee: small, own PR) |
| S-L2 | security | Low | A `SIGNED_OUT` from a stale session at start-up could clear a just-stored grant | **Accepted**: availability only, re-open the link; same as `#admininvite=` |
| S-L3 | security | Low | Old `?eventadmin=` links already sent are in logs / chat previews | **Accepted**: unavoidable for old links; tokens are single use and expire in 72 h |
| S-L4 | security | Low | Some apps strip fragments | **Accepted**: availability only; the admin makes another link. Same as `#admininvite=` |

No Critical, High or Medium findings from either reviewer.

### code-reviewer summary
APPROVE. GRANT IIFE, call sites (language switch, No Thanks, accept, BAD_LINK), SN-2 name-screen hop, `#admininvite`
interaction, sign-out and test strength all checked correct. `jc_event_admin_accept` only raises `BAD_LINK`.
Last line: `CODE-REVIEW: critical=0 high=0 head=b74a20109f5bd91c0660ff87b6c3b5cbd84af92b`

### security-reviewer summary
0 Critical / 0 High / 0 Medium / 4 Low. Token out of `next` (constant `../admin/`, allow-list entry gone); fragment
never in Referer and `admin/index.html` sets `no-referrer` before any load; only same-origin scripts load before the
URL is cleaned; no logging of `location`; both forms regex-checked; `jcSafeNext` only narrowed (no open redirect);
never auto-accepted; storage cleared on `BAD_LINK` and sign-out. "At least as strong as `#admininvite=` on every point."

## Plan conformance

| Plan row | Plan said | FOLLOWED / NOT FOLLOWED | Evidence |
|---|---|---|---|
| Prior art | Copy the `#admininvite=` pattern as-is (fragment, dropped at once, per-tab ≤ 1 h, sign-out cleanup), own key | FOLLOWED | `admin.js` GRANT IIFE mirrors the INVITE IIFE below it; key `jc_event_grant`; `api.js` SIGNED_OUT clears both keys |
| Old links | `?eventadmin=` keeps working | FOLLOWED | same IIFE reads the query form; existing test unchanged and green |
| Allow-list | Remove the `?eventadmin=` `next` entry | FOLLOWED | `api.js` `jcSafeNext`; test asserts `"../"` |
| Screens | No screen changes | FOLLOWED | no strings / CSS / markup changed |
| Done when | Rows 1–7 | see contract | rows 1–5 proved locally; 6 CI; 7 post-merge |
| Duplication | no copied shared code beyond the stated DEPART-free copy of the invite IIFE shape | FOLLOWED | the plan chose a copy over a shared helper (Decided line 2); nothing else duplicated |

## Test fix found by the evaluator (round 1)

`admin-admins.spec.js` "Add an Admin: find by email …" (not touched by EAL) failed once in the evaluator's run:
`lastCall(calls, "jc_admin_member_find")` was read straight after the click, before the stubbed RPC was logged
(2 / 30 in repeats; the same race at the `jc_admin_roles_give` read). **Fixed** (78e57f3): both reads now follow the
web-first assertion on what the answer draws (`#adFound` contains "Rana"; `#msg` "Access given to Rana."). Same
expected values, nothing removed; 40 / 40 repeats green. The EAL grant tests: 135 / 135 over 15 repeats.
Re-review of the delta b74a201..78e57f3 (code-reviewer): no findings, nothing under `commons/` changed.
Last line: `CODE-REVIEW: critical=0 high=0 head=78e57f33d466fac1992b461ae283d5c8d52de0ff`

## Evaluator

### Round 1 (interim), HEAD 3376d48, contract 97277445

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Admins panel link is `<site>/admin/#eventadmin=<token>`, no `?eventadmin=` | PASS | admin.spec.js:464 passed in a 129-test mobile run; expectation changed to `#eventadmin=` as agreed |
| 2 | Signed in, `admin/#eventadmin=` asks first, URL keeps no fragment / token, Yes accepts once | PASS | admin.spec.js:552 passed (hash "", no token in URL, no accept before tap, exactly `[{ p_token: GRANT }]` after) |
| 3 | Old `?eventadmin=` links still ask, drop the token, accept once | PASS | admin.spec.js:503 passed; untouched by the diff |
| 4 | Signed out, both forms: no token in sign-in URL, `next` = `../admin/`, back to question, accept with token | PASS | both admin.spec.js:534 loop tests passed |
| 5 | Kept grant forgotten after No Thanks / accept / used link / sign-out; `jcSafeNext` → `"../"` | PASS | admin.spec.js:569 passed; accept case at the end of :552 |
| 6 | Regression: invites, sign-in / join, Organizer Tools as before | FAIL | admin-admins.spec.js:507 → `TypeError … reading 'args'` at :519 (128 / 129); CI part not judged |
| 7 | Post-merge: commons.ae serves the new code | DEFERRED | post-merge row |

PASS 5 · FAIL 1 · DEFERRED 1 · HUMAN 0 · CI-LATER 0 → NOT READY
`EVALUATOR: NOT READY head=3376d481bb77328393633a1845692093f139fc1e contract=97277445`
(Row 6: the evaluator flagged a likely race in the test, not the EAL diff; fixed above rather than disputed.)

### Round 2 (final), HEAD cbe50b6, contract 77519a24

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Admins panel grant link is `<site>/admin/#eventadmin=<token>`, no `?eventadmin=` | PASS | mobile run "129 passed"; admin.spec.js:464 exact `#eventadmin=` match |
| 2 | Signed-in `admin/#eventadmin=` asks first, URL keeps neither fragment nor token, Yes accepts once | PASS | admin.spec.js:552 |
| 3 | Old `?eventadmin=` link: same question, token dropped, accepts once | PASS | admin.spec.js:503, unchanged by the branch |
| 4 | Signed out, both forms: no token in sign-in URL, `next` = `../admin/`, back to question, accept sends token | PASS | admin.spec.js:534 (both forms) |
| 5 | Kept grant forgotten after No Thanks / accept / used link / sign-out; `jcSafeNext` → `"../"` | PASS | admin.spec.js:569 + end of :552 |
| 6 | Regression: invites, account, Organizer Tools as before | PASS | local 129 passed; CI run 48780603342 on 78e57f33 success, all PR checks green; only docs changed since |
| 7 | Post-merge: commons.ae serves the new code | DEFERRED | post-merge row |

PASS 6 · FAIL 0 · DEFERRED 1 · HUMAN 0 · CI-LATER 0 → READY

## Evaluator disputes

None.

HCL row 3 post-merge proof: commons.ae/admin/ still sends frame-ancestors 'none' + X-Frame-Options DENY
— checked 2026-12-11T12:09:57Z with `curl -sI https://commons.ae/admin/`:
```
HTTP/2 200
x-frame-options: DENY
content-security-policy: frame-ancestors 'none'
```

## Merge evidence
TIER: 3
EVALUATOR: READY head=cbe50b6aa45efe907e607065b5b98c01c45d9e20 contract=77519a24
CODE-REVIEW: critical=0 high=0 head=78e57f33d466fac1992b461ae283d5c8d52de0ff
