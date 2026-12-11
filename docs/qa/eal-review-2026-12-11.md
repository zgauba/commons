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

HCL row 3 post-merge proof: commons.ae/admin/ still sends frame-ancestors 'none' + X-Frame-Options DENY
— checked 2026-12-11T12:09:57Z with `curl -sI https://commons.ae/admin/`:
```
HTTP/2 200
x-frame-options: DENY
content-security-policy: frame-ancestors 'none'
```
