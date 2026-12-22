# FBR-b — review (2026-12-22)

**Scope:** the app half of FBR (`docs/plans/FBR-contract.md` rows 1, 4, 5, app half of 7, 8, 9, 10): the one feedback
form (`commons/assets/feedback.js`, `strings/fbr.js`), its entry points, Organizer Tools → Requests, Help, Privacy
Policy. **Tier 3** (data / auth / PII: contact details). No SQL, no migration, no protected-file line changed
(changes proposed in `docs/plans/FBR-shared-changes.md` B1–B6).

Reviewers: `code-reviewer` (aa4eb41, re-review f0dd93e), `security-reviewer` (aa4eb41), `evaluator` (rounds below).
`database-reviewer` not run: no SQL touched.

## Findings and dispositions

| # | Reviewer | Severity | Finding | Disposition |
|---|---|---|---|---|
| CR-M1 | code | Medium | This review file, cited by contract row 8, was not on the branch | **Fixed**: this file |
| CR-L1 | code | Low | A no-results Help search showed two "Ask Us" buttons (`#helpAskNone` and the page-foot `#helpAsk`) | **Fixed** (00c9bb7): the foot row hides while the no-results one shows; `fbr.spec.js` entry loop asserts `#helpAsk` hidden |
| CR-L2 | code | Low | `jcFeedbackOpen` while the window is already open keeps the open form (no redraw) | **Accepted**: the window is modal, so no tap can reach it; the guard stops a double tap opening two |
| CR-L3 | code | Low | Volunteer Yes/No uses radios in `label.check`, the plan said `.opts` pills | **Fixed (recorded)**: DEPART row in `docs/plans/FBR-plan.md` Prior Art (a required yes/no with nothing picked; `design.md` radio rows) |
| SR-L1 | security | Low | An unsent contact choice / typed WhatsApp number stays in memory after the window closes (until send or reload) | **Accepted**: the contract asks the draft to survive close/reopen; the choice stays visible in the form and is opt-in |
| SR-L2 | security | Low | mailto check allowed `,` `;` (extra recipients) | **Fixed** (00c9bb7): regex also excludes `, ; < > "` (the address comes from `auth.users` anyway) |
| SR-I1 | security | Info | Owner alert email (Resend) not in this diff | Out of scope (FBR-a); the policy text matches FBR-a's `feedback_notify`, unchanged |

Both reviewers: **0 Critical, 0 High.** M2 holds in the app: contact renders only when the server sends a `contact`
object; `contact_hidden` shows "Contact hidden: only named admins see it" (`fbr.spec.js` "code holder (en/ar)").

## Tests

| Run | Where | Code | Result |
|---|---|---|---|
| Affected specs | local (Chromium + WebKit) | aa4eb41 pre-commit | fbr 25/25 ×2 projects; affected set 699 passed / 3 failed → fixed → re-run passed |
| Affected specs after review fixes | local | 00c9bb7 | `fbr` + `hlp-help` + `feedback` + `admin`: **392 passed**, 0 failed |
| Full suite #1 | Mac mini (`~/ci-trial/commons`) | aa4eb41 | _pending_ |
| Full suite #2 | CI (`e2e`) | PR head | _pending_ |
| SQL suite, live schema, rolled back | `supabase db query --linked` | live | part 1 `ALL_TESTS_PASSED (1651 checks)`, part 2 (s11 + s69) `ALL_TESTS_PASSED (2150 checks)` |

No sleeps, retries or skips added. TRIM: the Help "Ask Us" proof extends the `hlp-help` every-page sweep; entry
points are one loop in `fbr.spec.js`; `admin-admins` NAMED_ADMIN_REQUIRED joins the existing ALREADY_ADMIN loop.

## Screens to match (side by side, `docs/qa/fbr-screens/`, 375 px, EN and AR)

| New / changed screen | Reference (from `origin/main`) | Looked at | Result |
|---|---|---|---|
| Feedback window (`window-place-*`, `window-event-*`) | Events Share to WhatsApp window (`ref-sharewindow-*`) | EN + AR | Same sheet, heading at start, Close pill at end, mirrored in AR. The form sits in its own card inside the window (evaluator note; accepted: the same card as My Home) |
| My Home → App → Ideas & Feedback (`form-*`) | today's form (`ref-form-*`) | EN + AR | Same card, heading, text box, home line, Send; reason drop-down (planned DEPART) and contact choice added |
| WhatsApp number box (`form-*`) | Cats "Report a stray" number box (`ref-cats-numberbox-*`) | EN + AR | Same label, input, helper; number LTR in AR |
| Organizer Tools → Requests (`requests-bookings-*`, `requests-events-*`, `requests-codeholder-*`) | Feedback Inbox (`ref-owner-inbox-*`) | EN + AR | Same cards, kind label, home/time line, text, page, buttons |
| Owner inbox with new fields (`owner-inbox-en`) | `ref-owner-inbox-en` | EN | Kind / organize / contact lines in the existing small-line style |
| Entry buttons (`bookings-entry-*`, `community-info-empty-*`, `cats-volunteer-*`, `help-askus-*`, `signup-village-*`) | sibling `.btn.ghost` rows | EN + AR | Ghost buttons, Title Case, no chip look |
| Help pages (`help-privacy-*`, `help-cats-*`, `help-organizers-community-*`), Privacy Policy (`privacy-policy-*`) | existing Help / policy pages | EN + AR | Bullets with sub-bullets, no bold-studded paragraphs; RTL correct |

## Plan conformance

From the code review of aa4eb41 (re-confirmed at f0dd93e): every Prior Art, Screens to match and Done when row
**FOLLOWED**; volunteer radios now a recorded DEPART (CR-L3); row 8 was NOT FOLLOWED only for want of this file (CR-M1,
fixed). Contract check: Check cells byte-identical to the agreed commit 76fe11b; every other change carries a
`Re-agreed` line (2026-12-22 (self): #4 tighter; #5, #7, #8, #9 equivalent). No protected file in the diff.
