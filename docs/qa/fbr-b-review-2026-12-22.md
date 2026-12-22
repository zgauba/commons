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
| Full suite #1 | Mac mini (`~/ci-trial/commons`) | aa4eb41 | **3373 passed, 2 failed** (28.3 min): WebKit `hlf-help.spec.js:114` and `ntb-bell.spec.js:70`, both all-pages sweeps; both pass when re-run alone on the Mac mini at 812e964 (2 passed, 18.7 s) and on CI. Error text was lost (the re-run cleared `test-results/`). See run #3 |
| Full suite #2 | CI (`e2e` 2 shards + `e2e-webkit` 3 shards) | 812e964 | **all green** (PR #181) |
| Full suite #3 | Mac mini | 812e964 | **3374 passed, 1 failed** (23.6 min): WebKit `hlf-help.spec.js:114` again, `Test timeout of 30000ms exceeded` waiting for `#signOut` on the Account page (page drew without its scripts). Alone on the mini it takes **5.7 s** (2 of 2 runs) |

**Finding (Mac mini WebKit under full load, not on CI):** `hlf-help.spec.js:114` (one 30 s test that loads ~30 pages
EN + AR) timed out in both mini full runs; `ntb-bell.spec.js:70` (same shape) once. Both pass alone (5.7 s) and in
CI's WebKit shards. Same shape as the known multi-page WebKit load flake (`docs/qa/webkit-pageload-flake-2026-12-22.md`;
`docs/qa/hds2-review-2026-12-22.md` saw this exact test fail on the mini before WKF/#168). The WKF server fix
(`serve.py`, queue 1024) is on this branch, so this is the mini's load, not the dropped-connection bug. Second-order
effect of this change worth knowing: every page now loads one more script (`strings/fbr.js`; Help pages three more),
which adds to each page's burst. **Not fixed here** (test not touched by FBR-b; no sleep/retry/timeout bump added);
left for Zeeshan / a WKF follow-up: give the two all-pages sweeps a per-page budget (split per language) rather than one
30 s budget.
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

## Evaluator

### Round 1 (interim), HEAD 00c9bb7, contract 4c3316cb: NOT READY (interim)
PASS 1, 4, 5, 8, 9, 10 · HUMAN 2, 3, 6, 7, 11 (live-database proofs the evaluator may not run) · FAIL 0.
Evaluator's own note: its first Help/Privacy screenshot pass ran unstubbed, so it very likely made one anonymous,
read-only `jc_config_get` call per page load to live Supabase; nothing written, no credentials. It redid those screens stubbed.
Action: row 2/3/6/7/11 evidence cells rewritten to cite a fresh live rolled-back suite run by this lane (the earlier
cells pointed at the FBR-a review, which records rehearsals, not the live run); row 8 cell's review file added.

### Round 2 (final), HEAD 812e964, contract 66f2fcb1: NOT READY

| # | Check (short) | Verdict |
|---|---|---|
| 1 | Contact permission on the one form, EN and AR | PASS |
| 2 | What is stored for contact (s69 FB01/FB02) | HUMAN |
| 3 | Who sees which feedback (s69 FB03) | HUMAN |
| 4 | Organizer Tools → Requests | PASS |
| 5 | Every entry point opens the same form with its reason | PASS |
| 6 | Contact removed when no longer needed (s69 FB04) | HUMAN |
| 7 | Regression (app half passes; SQL half + live md5 need the live project) | HUMAN |
| 8 | Looks like the rest of the app, EN and AR | PASS |
| 9 | Help pages EN and AR | PASS |
| 10 | Privacy Policy | PASS |
| 11 | Post-merge: Live (history row, suite, advisors) | HUMAN |

PASS 6 · FAIL 0 · DEFERRED 0 · HUMAN 5 → NOT READY. Re-agreed rows: 2026-12-22 (self) #4 tighter; #5, #7, #8, #9
equivalent; none weaker. Test diffs: nothing weakened. Possible flakes: none.
"What would make each HUMAN row pass": Zeeshan accepts (or re-runs) the live rolled-back `build_dryrun.sh --part 1`
and `--part 2` on today's schema ending `ALL_TESTS_PASSED` with s69 (rows 2, 3, 6), plus the live `md5(prosrc)` of
`jc_private.feedback_notify` unchanged (row 7), plus the history row and advisors (row 11).
Lane's run of those (2026-12-22, recorded in the contract cells): part 1 `ALL_TESTS_PASSED (1651 checks)`, part 2
`ALL_TESTS_PASSED (2150 checks)` (s11 + s69 in part 2); `list_migrations` has `20261221100000 fbr_feedback_requests`;
`get_advisors` security: only pre-existing categories. Live `md5(prosrc)` re-queried read-only 2026-12-22: `jc_private.feedback_notify` = `973c5be88c356beb2146472d186e5b4d`, the same as recorded before apply (FBR-a review + migration header line 34); `jc_feedback_mark_read` `1e252c4a…` also unchanged.

## Evaluator disputes
None. The HUMAN rows are a method limit (the evaluator may not reach the live project), not a disputable reading.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=812e964704b705c0e6d6ed8719662286f98770b6 contract=66f2fcb1
CODE-REVIEW: critical=0 high=0 head=f0dd93e4d90cce939c7f6cc580e4aa8d78688cf5
