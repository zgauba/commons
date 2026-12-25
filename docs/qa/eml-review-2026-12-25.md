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
`commons/help/` for wording about email links.

- **Changed, English and Arabic:** Help → Organizers → Requests said "Each contact the person chose is a link you can
  tap". That is no longer true for a refused address. It now says "Each contact the person chose is shown: their
  account email, their WhatsApp number, or both. Tap one to write to them.", with a new sub-bullet: "An email address
  with unusual characters, such as %, is shown as text to copy, not as a link."
  - First left as it was (a rare case; the code reviewer agreed). The evaluator's round 2 failed row 6 on it: the row
    says "still right", with no exception for rare cases. Fixed, not argued.
- The line about the Info row buttons is still right. No other Help page describes these links.
- The three Help specs pass after the change: `help.spec.js`, `hlf-help.spec.js`, `hlp-help.spec.js`, 134 passed.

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
| 2 | Low | Help line 471 is not quite true for a refused address | First accepted; **fixed** after the evaluator's round 2, see "Help pages" |
| 3 | Low | Nothing checked that `+` still links | **Fixed**: the owner-inbox test uses `a+b@example.com` and expects its link |

The reviewer also confirmed: the refusal set is complete for adding a recipient or a header; `rowButton` and
`fbExtrasHtml` have no caller that needs a link back; no other data-built `mailto:`, `tel:` or WhatsApp link has the
same weakness.

## Code review, second pass (code-reviewer, at 6a46dca): 0 critical, 0 high, 0 medium, 1 low

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | Low | Contract row 4's Pass cell said all three pictures show the wrap; the Info picture's addresses are short, and the tab bar covers the bottom of the Requests card | **Fixed**: the Pass cell and "Screens" above now say what each picture shows |
| note | none | The long test address uses `communitydomain.com`, which may be a real domain | **Accepted**: the backend is stubbed and nothing is sent |

## Code review, third pass (code-reviewer, at 4352799, after the Help fix): 0 critical, 0 high, 0 medium, 1 low

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | Low | The new Help sub-bullet about `%` sat between the parent bullet and "Only admins added by name see it", so "it" lost its referent | **Fixed** in 8aabb6c: the two sub-bullets swapped, English and Arabic |

## Code review, fourth pass (code-reviewer, at 8aabb6c): 0 critical, 0 high, 0 medium, 0 low

No findings. Its last line: `CODE-REVIEW: critical=0 high=0 head=8aabb6cd27bdbdab71a2fe6eb2d71da72f5ab992` (copied into
"Merge evidence" below).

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

### Round 2 (final), at 275b189, contract e1026e17

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Feedback Inbox: `%` address has no link and is still shown; ordinary and `+` addresses keep theirs | PASS | `npx playwright test --project=mobile specs/fbr.spec.js specs/community.spec.js` → 49 passed. My saved output was cut to its last lines, so this test's own tick isn't in it. `--list` confirms it is one of the 49, and the run wrote the picture that is the test's last step. The test asserts `mailto:a+b@example.com` on the ordinary address, the full text of the odd one, and 0 `mailto:` links there. Against origin/main's app files it fails: "Expected: 0, Received: 1" (fbr.spec.js:538) |
| 2 | Organizer Tools → Requests: the same | PASS | Same run: "✓ 49 … area requests: an email with % gets no mailto link…". It asserts r5 is text with 0 links and r6 keeps `mailto:c@example.com`. It also fails on origin/main's app files (line 552, received 1) |
| 3 | The Community → Info: `%` address has no link and is still shown | PASS | Same run. "escaping: a hostile home number or village…" is one of the 49 (`--list`), and its last-step picture was written. It asserts 0 links in `#cmRows` and the text `a%2Cb@example.com`. On origin/main's app files it fails: "Expected: 0, Received: 1" (community.spec.js:372). The spec diff only adds a row and an assertion; nothing is loosened |
| 4 | A long plain-text address wraps inside its card | PASS | Both fbr tests pass. With only the `.fbcontact` style line removed, both fail at the width check (expected <= 372, received 459.6875). I opened the three committed pictures; they are byte-identical to the ones my run produced. Both inbox pictures show the long address on two lines inside the card. The committed Info picture has only short addresses, so I ran that test with the long address in a copy outside the repo. It wraps inside the card with nothing cut off |
| 5 | Sign-up question answered, with its source | PASS | I read supabase/auth v2.200.0 `internal/api/mail.go:710`: `validateEmail` checks only empty, over 255 characters, and `checkmail.ValidateFormat`. Its `go.mod` pins checkmail d0a759655d62, whose `checkmail.go:34` name-part class includes `%`. `docs/qa/eml-review-2026-12-25.md` repeats the file and release |
| 6 | Help pages that describe these links are still right | FAIL | The review note now lists the Help sections read and says nothing changed, but its own text contradicts the Check. `commons/help/content-organizers.js:471` still says "Each contact the person chose is a link you can tap: their account email, their WhatsApp number, or both." After this change a `%` address is not a link, and before it was, so this change made the sentence untrue. The note says so ("It is untrue only for a refused address") and accepts it as rare. The Check says "still right", with no exception for rare cases. Line 456 (Info row buttons) and the other email mentions in `commons/help/` don't conflict |
| 7 | Whole suite green in both browsers | PASS | Read from GitHub, not run here. zgauba/commons#211, run 51818048840, built from ff82ce3. `e2e`: success, shards 936 + 935 passed. `e2e-webkit`: success, shards 610 + 609 + 609 passed. The logs show no failed, flaky, skipped or retried tests |

PASS 6 · FAIL 1 · DEFERRED 0 · HUMAN 0 · CI-LATER 0 → NOT READY

After round 2: the Help sentence fixed in English and Arabic (see "Help pages"); the three Help specs run; row 6's Pass
cell rewritten to say what changed; row 7 waits for the checks on the new head.

### Round 3 (final), at 521c6b7, contract 0fef929e

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Feedback Inbox: `%` address has no link and is still shown; ordinary and `+` addresses keep theirs | PASS | `npx playwright test --project=mobile specs/fbr.spec.js specs/community.spec.js` → 49 passed, with "✓ 48 … owner inbox: an email with % gets no mailto link…". It asserts the full odd address as text, 0 `mailto:` links there, and `mailto:a+b@example.com` on the ordinary one. With origin/main's four app files it fails: Expected 0, Received 1 (fbr.spec.js:538) |
| 2 | Organizer Tools → Requests: the same | PASS | Same run: "✓ 49 … area requests: an email with % gets no mailto link…". It asserts r5 is text with 0 links and r6 keeps `mailto:c@example.com`. It also fails on origin/main's app files (line 552, received 1) |
| 3 | The Community → Info: `%` address has no link and is still shown | PASS | Same run: "✓ 20 … escaping: a hostile home number or village…". It asserts 0 links in `#cmRows` and the text `a%2Cb@example.com`. On origin/main's app files it fails: Expected 0, Received 1 (community.spec.js:372). The spec diff only adds a row and an assertion; nothing is loosened |
| 4 | A long plain-text address wraps inside its card | PASS | Both fbr tests pass. With only origin/main's `admin.css` put back, both fail at the width check (expected <= 372, received 459.6875). I opened the three committed pictures; they are byte-identical to the ones my run made. Both inbox pictures show the long address on two lines inside the card; in the Requests picture the tab bar covers the bottom of the card, but the whole address is visible. The committed Info picture has only short addresses, so I ran that test with the long one in a scratch copy: it wraps inside its card, nothing cut off |
| 5 | Sign-up question answered, with its source | PASS | I read supabase/auth v2.200.0 `internal/api/mail.go:710`: `validateEmail` checks only empty, over 255 characters, and `checkmail.ValidateFormat`. Its `go.mod` pins checkmail d0a759655d62, whose `checkmail.go:34` name-part class includes `%`. `docs/qa/eml-review-2026-12-25.md` repeats the file and release |
| 6 | Help pages that describe these links are still right | PASS | The review note lists the sections read and the change made. `commons/help/content-organizers.js:471-473` now says each contact "is shown… Tap one to write to them", with a sub-bullet that an address with unusual characters, such as %, is text to copy, not a link. The Arabic (563-565) says the same. This clears the sentence that failed round 2. I searched `commons/help/` for email and contact wording in both languages: line 456 (Info row buttons) and the other mentions do not conflict |
| 7 | Whole suite green in both browsers | PASS | Read from GitHub, not run here. zgauba/commons#211, run 51820265506, built from 8aabb6c. That commit is an ancestor of HEAD, and only `docs/plans/EML-contract.md` differs since. `e2e`: success, shards 936 + 935 passed. `e2e-webkit`: success, shards 610 + 609 + 609 passed. The shards really ran (not inherited), and the logs show no failed, flaky or skipped tests. All 14 checks pass. The branch changes nothing under `.github/` |

PASS 7 · FAIL 0 · DEFERRED 0 · HUMAN 0 · CI-LATER 0 → READY

Possible flakes: none. Re-agreed rows: none. Disputes: none (no dispute or challenge was used in any round).

## Merge evidence
TIER: 2
EVALUATOR: READY head=521c6b7e6288d93d22728510cb56d9a546edac47 contract=0fef929e
CODE-REVIEW: critical=0 high=0 head=8aabb6cd27bdbdab71a2fe6eb2d71da72f5ab992
