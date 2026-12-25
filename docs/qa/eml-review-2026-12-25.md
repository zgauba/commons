# EML: email links refuse an address that could add a recipient (2026-12-25)

Contract: `docs/plans/EML-contract.md`. Tier 2 (screen logic). Reviewer: `code-reviewer`, two passes. No migration.

## What changed

- `commons/assets/api.js`: new `jcMailHref(a)`, beside `esc`. It gives a `mailto:` link, or nothing when the address
  has `%`, a comma, `;`, `?`, `&`, `#`, `<`, `>`, `"`, a space or a second `@`. Added lines only.
- `commons/admin/views.js`, `fbExtrasHtml`: the owner's Feedback Inbox and Organizer Tools → Requests use the helper.
  A refused address is shown as plain text. Before, an address the old pattern refused was dropped, and the card could
  then say no contact was given.
- `commons/community/community.js`, `rowButton`: The Community → Info uses the helper. A refused address is shown as
  text where the Email button would be.
- `commons/admin/admin.css`: one added line, `.fbcontact{overflow-wrap:anywhere; max-width:100%}`, so a long address
  wraps inside its card.
- Tests: `tests/e2e/specs/fbr.spec.js` (two new tests, and an optional `emails` override on the `rqBackend` helper),
  `tests/e2e/specs/community.spec.js` (one more row in the existing escaping test).

## Sign-up: does it accept an address with `%`? (contract row 5)

Yes. Read on 2026-12-25 from the public source, not tried with a live sign-up:

- supabase/auth, release v2.200.0, `internal/api/mail.go`, `validateEmail`: refuses an empty address, one longer than
  255 characters, and one that fails `checkmail.ValidateFormat`. Nothing else.
- badoux/checkmail at the commit supabase/auth's `go.mod` pins (`d0a759655d62`), `checkmail.go` line 34: the pattern's
  name part is the class ``[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]``, which lists `%`. (The library's newest version has a
  different pattern that also allows it.)
- This repo adds no check of its own: `commons/account/account.js` passes the typed address straight to `signUp`.
- The Community → Info: `supabase/commons/migrations/20261214170000_r6a_community.sql:144` allows `%` in a row's
  email address.

So such an address can be stored, and the link has to refuse it. Refusing it when it is saved needs a migration and is
not in this change.

## Help pages (contract row 6)

Read: `commons/help/content-organizers.js`, the Requests, Feedback Inbox and Community Info sections, and a search of
`commons/help/` for wording about email links. Nothing changed.

- Line 471, "Each contact the person chose is a link you can tap", stays. It is untrue only for a refused address,
  which an ordinary account will not have, and the address is still there to read and copy. The code reviewer agreed.
- Line 456 (the Info row buttons) is still right.

## Screens

No new screen and no new wording. Pictures looked at, phone width, stubbed backend, English:

- `docs/qa/eml/owner-inbox-odd-email-en.png`: Feedback Inbox card, the long address wraps onto a second line inside
  the card.
- `docs/qa/eml/requests-odd-email-en.png`: Requests card, the same. The tab bar covers the bottom edge of the card in
  this picture; the whole address is above it.
- `docs/qa/eml/info-row-odd-email-en.png`: Info rows, the two refused addresses as text. Both are short, so this
  picture shows no wrapping; a long one wraps through `.bklist > li` (`commons/assets/app.css:286`), by reading.

Arabic: no wording changed and the address is drawn `dir="ltr"` as the links already were. No Arabic picture taken.
No UI Design Review pass: the fallback reuses the existing `small.fbpage` and `.meta` text styles and appears only for
an address ordinary accounts do not have.

## Tests (local, Chromium phone, 2 workers, one run at a time)

- `fbr.spec.js` + `community.spec.js`: 49 passed at 292ba5d.
- Before the fix (app files put back, the two tests only): 2 failed, each finding 1 `mailto:` link where 0 were expected.
- Without the style line: the two `fbr.spec.js` tests failed at the width check (2 failed).
- `bash .claude/verify.sh`: green (repo-rules, design-guard, port test).
- The full suite, both browsers: GitHub's `e2e` and `e2e-webkit` on the pull request (contract row 7).

## Code review, first pass (code-reviewer, at cd9dff1, an earlier local head): 0 critical, 0 high, 1 medium, 2 low

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | Medium | A long address with nowhere to break overflowed its Feedback Inbox card; the first picture wrapped only because its address had a hyphen | **Fixed**: the style line above; the test address has no break point and both tests measure the width |
| 2 | Low | Help line 471 is not quite true for a refused address | **Accepted**: see "Help pages" |
| 3 | Low | Nothing checked that `+` still links | **Fixed**: the owner-inbox test uses `a+b@example.com` and expects its link |

The reviewer also confirmed: the refusal set is complete for adding a recipient or a header; `rowButton` and
`fbExtrasHtml` have no caller that needs a link back; no other data-built `mailto:`, `tel:` or WhatsApp link has the
same weakness.

## Code review, second pass (code-reviewer, at 6a46dca): 0 critical, 0 high, 0 medium, 1 low

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | Low | Contract row 4's Pass cell said all three pictures show the wrap; the Info picture's addresses are short, and the tab bar covers the bottom of the Requests card | **Fixed**: the Pass cell and "Screens" above now say what each picture shows |
| note | none | The long test address uses `communitydomain.com`, which may be a real domain | **Accepted**: the backend is stubbed and nothing is sent |

## Intent check

- Round 1 (contract bc7d4742): FIX. No answer to the ROADMAP entry's "Check first whether sign-up accepts such an
  address", and row 1 named only the Feedback Inbox although the same function draws Requests.
- Round 2 (contract 0f9c8914): PASS. The contract was first committed in that form (749c5df); the earlier local
  commits were rebuilt, before any push, so that the checked contract comes first.

## Plan conformance

No plan document with a Prior Art or Screens to match table; the contract is the plan. From the second code review:

| Plan row | Plan said | FOLLOWED / NOT FOLLOWED | Evidence |
|---|---|---|---|
| 1 | Feedback Inbox: `%` gives no link, address shown; ordinary and `+` keep the link | FOLLOWED | `commons/admin/views.js:813-817`, `commons/assets/api.js:166-168`; owner-inbox test in `fbr.spec.js` |
| 2 | Requests: the same | FOLLOWED | same code path; "area requests" test in `fbr.spec.js` |
| 3 | The Community → Info: the same | FOLLOWED | `commons/community/community.js:246-249`; `community.spec.js:359-375` |
| 4 | The plain-text address fits a phone screen | FOLLOWED | `commons/admin/admin.css:91`; width checks in both `fbr.spec.js` tests; pictures |
| 5 | The sign-up question is answered, with its source | FOLLOWED | contract paragraph; "Sign-up" above |
| 6 | Help pages still right | FOLLOWED | "Help pages" above |

Duplication: none found. `jcMailHref` is the only data-built `mailto:` helper; the text fallbacks reuse existing styles.

## Evaluator

### Round 1 (interim), at 6a46dca, contract 1038fd94

Run before this note existed in the branch, which is what rows 5 and 6 failed on.

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Feedback Inbox: `%` address has no link and is still shown; ordinary address and `+` keep theirs | PASS | `npx playwright test --project=mobile specs/fbr.spec.js specs/community.spec.js` → 49 passed, "owner inbox: an email with % gets no mailto link…" in the output. It asserts `mailto:a+b@example.com` on the ordinary one, the full text on the odd one, and 0 `mailto:` links there. The same test against origin/main's app files fails: "Expected: 0, Received: 1" (fbr.spec.js:538) |
| 2 | Organizer Tools → Requests: the same | PASS | Same run, "area requests: an email with % gets no mailto link…" passed. It asserts r5 is text with 0 links and r6 keeps `mailto:c@example.com`. It also fails on origin/main's app files (line 552, received 1) |
| 3 | The Community → Info: `%` address has no link and is still shown | PASS | Same run, "escaping: a hostile home number or village…" passed with the `%2C` row: 0 links in `#cmRows`, text `a%2Cb@example.com` shown. On origin/main's app files it fails: "Expected: 0, Received: 1" (community.spec.js:372) |
| 4 | A long plain-text address wraps inside its card | PASS | Both fbr tests pass. With only the `.fbcontact` style line removed, both fail at the width check (expected <= 372, received 459.6875). I opened all three committed pictures and my own three. Both inbox pictures show the long address on two lines inside the card. The committed `info-row-odd-email-en.png` shows only the short `a%2Cb@example.com`, so it does not show wrapping, and the builder's "the three pictures show the address wrapped" is wrong for that one. I ran the Info test with the long address from a copy outside the repo: it wraps inside the card, nothing cut off |
| 5 | Sign-up question answered, with its source | FAIL | `no evidence`: the proof requires the review note to repeat the file and release. `docs/qa/eml-review-2026-12-25.md` is not in the branch, the working tree or any local ref. The answer itself holds: I read supabase/auth v2.200.0 `internal/api/mail.go`, where `validateEmail` checks only empty, length and `checkmail.ValidateFormat`, and checkmail's name-part class `!#-'` includes `%` (checkmail read at its default branch, not the pinned 2017 commit) |
| 6 | Help pages that describe these links are still right | FAIL | `no evidence`: the proof is that same missing review note. Also, `commons/help/content-organizers.js:471` says "Each contact the person chose is a link you can tap: their account email, …", which this change makes untrue for a refused address. The note has to deal with that sentence |
| 7 | Whole suite green in both browsers | CI-LATER | Waits for the `e2e` and `e2e-webkit` checks. No PR exists for this branch yet. Not run here (rule 9). The branch changes nothing under `.github/` |

PASS 4 · FAIL 2 · DEFERRED 0 · HUMAN 0 · CI-LATER 1 → NOT READY

After round 1: this note committed (rows 5 and 6); the row 4 Pass cell corrected to say what each picture shows; the
pinned checkmail commit read as well.
