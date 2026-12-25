# FCB: what was run, 2026-12-25
Lane `feat/fcb-feedback-both`; contract `docs/plans/FCB-contract.md`. Written by the builder before any review; later results are at the
end. The database and security reviews, rehearsal and live apply are in `docs/qa/fcb-db-security-review-2026-12-25.md`.

## Browser tests (stubbed backend, 2 workers, no retries)
Specs: `fbr`, `feedback`, `leg-pages`, `cns-consent`, `hlp-help`, `strings-parity`, `a11y`, plus `evl` and `app-tab`, which open the same form.

| Browser | Where | Result |
|---|---|---|
| Chromium (iPhone 13) | MacBook | 232 passed |
| WebKit (iPhone 13) | Mac mini | 216 passed (the `@nobrowser` checks run in Chromium only) |

`feedback.spec.js`, `cns-consent.spec.js`, `s11` and `s69` have no edits. `.claude/verify.sh`: green.

**The new assertions fail on the old app.** The new `fbr` and `leg-pages` specs against `origin/main`'s app files (`34d8e44`): 9 failed, 29 passed.
Each test stops at its first failure, so later assertions in it were not each seen to fail.

| Failing test | First failure |
|---|---|
| contact permission (en, ar) | the line under the buttons doesn't exist |
| both refused by an older database | the old form can't send both |
| event request (en, ar) | `p_contact` is not `both` |
| area requests, Events organizer (en, ar); owner inbox fields | one link instead of two |
| privacy section 3 | the old sentence |

The "code holder" test passes on the old app too, as it should: who sees contact doesn't change.

## A page cached before the update (row 8)
`origin/main`'s app, unchanged, given a `both` item as the new database sends it: 3 passed (Requests en + ar, the owner's inbox). It shows one
link, `mailto:c@example.com`, and no "No contact given". This was a one-off spec, not committed. Picture: the left side of
`docs/qa/fcb-screens/requests-before-after-{en,ar}.png`.

## SQL, on a throwaway local Postgres (not the rehearsal)
Nothing touched the live project. An in-memory Postgres (PGlite 0.6.4) with small stand-ins for Supabase's `auth`, `storage`, `vault`, `cron`
and `net` took all 88 migrations of `main` in order, then:

| Run | Result |
|---|---|
| `s78` without the migration | `FAIL FC01 both is refused: BAD_CONTACT` |
| `s78` with it | 20 checks passed |
| `s69`, `s11`, with and without it | 59 and 45 checks passed |
| Functions named `*feedback*` whose body changed | only `jc_feedback_send_v2` and `jc_private.feedback_item`; grants the same |
| Migration, a `both` row, then the header's rollback | all bodies, grants and both CHECKs as before; the row is `email` with no number |

Every other slice and `00_grants` were run one by one as well. Eleven slices fail there with and without the migration, because the stand-ins
are incomplete: `s4`, `s18`, `s23`, `s39`, `s49`, `s59`, `s66`, `s67`, `s68`, `s71`, `s73`. `s52` failed at CI11 in the run without the
migration and passed in the run with it; not looked into. The real rehearsal has to show all of them green.

## To compare on live before the rehearsal, and again just before the apply
`md5(prosrc)`, computed from `20261221100000_fbr_feedback_requests.sql`:

| Function | Base | After FCB |
|---|---|---|
| `public.jc_feedback_send_v2` | `0aa17c2e006b0d41eeb49454269f0791` | `d6ba151a33562995f383a613dd2def87` |
| `jc_private.feedback_item` | `7396d4fbf9c2ca86c92b2e30e334d27c` | `823a051d5fb06a032f14dd6aac14d164` |
| `public.jc_feedback_send` | `aa6a826096ff5916cfb815748ba3b2c3` | same |
| `public.jc_feedback_list` | `6fcd06ab0d638a31d239e884272b2c11` | same |
| `public.jc_feedback_area_list` | `960285394b169416901e11c782e7c5bd` | same |
| `public.jc_feedback_area_done` | `c760a468115aff59d05ae6e03b21048a` | same |
| `public.jc_purge_feedback` | `9f75b81db7f0febf73270e1ce762b9d0` | same |
| `jc_private.feedback_contact_gone_trg` | `14c58030e2235b4276cf1c19c2f46a92` | same |

CHECKs on `public.jc_feedback` that the migration drops by name and adds again:
- `jc_feedback_contact_via_check`: `contact_via` is null, `email` or `whatsapp`. The base file doesn't name it; this is the name Postgres gave it locally.
- `jc_feedback_contact_check`: the all-or-nothing rule over the three contact columns.

## Help pages (row 14)
Changed, EN + AR: Bookings › The places; Home and My Home › My Home (the feedback lines); Organizers › Requests.
Read and still true: Who sees what › What community admins see ("The contact you chose goes only to admins added by name …") and Your choices
("No is picked unless you change it", the 90 / 180 days, account deletion); Events ("If you say yes, choose how the organizers can reach
you"); Organizers › the contact-details note; Cats and The Community, which name the button but not the contact choice.

## Privacy Policy (row 13)
One sentence in section 3, EN + AR, and the draft. "Last updated" stays 25 December 2026, already on `main` from TAP; change it, with the
date checks in `leg-pages.spec.js`, if this merges on another day. `JC_CNS_VERSION` and `jc_legal_versions` are not touched.

## Pictures (row 15), each looked at: `docs/qa/fcb-screens/`
Made-up homes, `example.com` addresses and test numbers only. Left is `main`, right is FCB.
- `form-before-after-{en,ar}.png`: same form; the shorter labels fit on one row in English too.
- `window-before-after-{en,ar}.png`: same window. The two sides are at different steps of the test.
- `requests-before-after-{en,ar}.png`: same data; the second link has the same gap as the other buttons.
- `owner-inbox-before-after-en.png`: same. The right side has one more item, with both contacts.

## Code review (`code-reviewer`, head `d3f86727037dce99d138a125eb2ad38665e034da`): critical 0, high 0, medium 0, low 3
| # | Finding | Disposition |
|---|---|---|
| 1 | No test turned Email off while WhatsApp was on, or reached "No" by turning Email off last | **Fixed** in `51652dd`: both added to "contact permission" (en, ar) |
| 2 | A screen reader doesn't hear "Tap Email, WhatsApp or both." at the buttons | **Fixed** in `51652dd`: `aria-describedby`, with a test |
| 3 | The contact CHECK's NULL gap | **Fixed** in `51652dd`, see `fcb-db-security-review-2026-12-25.md` |

After the fixes: `fbr.spec.js` + `feedback.spec.js`, Chromium: 36 passed. `.claude/verify.sh` green.

## Final code review (`code-reviewer`, on `eed7a81e`): critical 0, high 0, medium 0, low 3
| # | Finding | Disposition |
|---|---|---|
| 1 | The recorded WebKit run is older than the newest assertions of row 1 | Closed by GitHub's `e2e-webkit` on this PR, below |
| 2 | The ticked roadmap entry still said "Today" about the old form | **Fixed** |
| 3 | The form builds the button markup itself; `jcPillsHtml` (`blocks.js`) draws pick-one only. Older than FCB | **Accepted**: the contract reuses the markup, as before |

It confirmed that the tighter CHECK refuses nothing the send, the purge or account deletion writes, and that no Check or Proof cell changed
since the contract was agreed.

## GitHub, first run (51802706079, on `eed7a81e`)
Chromium 934 + 934 passed and **1 failed**; WebKit 609 + 609 + 608 passed. The failure was real and repeatable, not a flake: `button-case.spec.js`
reads every one-word `fbr_contact_…` string as a button label, and the new help line was called `fbr_contact_help`. The app showed it
correctly. Fixed by renaming the string to `fbr_ask_contact_help`, not by an exemption. The builder's local selection had left that spec out.
After the rename, locally: all 43 `@nobrowser` checks and 44 tests in `fbr`, `feedback` and `strings-parity` pass.

## GitHub, on the fix (run 51804418412, `a385baa0`)
All checks green: Chromium 935 + 934 passed, WebKit 609 + 609 + 608 passed, 3,695 in all, none failed.

## Code review of the fix (`code-reviewer`, on `a385baa0`): critical 0, high 0, medium 0, low 0 open
No use of the old key is left, and no other prefix lookup picks up the new one.

## Evaluator
Round 1 (final), as handed back (local paths shortened).

### Evaluator — FCB, round 1 (final), 2026-12-25, HEAD b207372, contract d49d5c3a
Repo: (local worktree)

"Local Chromium run" below is my one run of `fbr`, `leg-pages`, `cns-consent`, `hlp-help`, `strings-parity` and `feedback` specs: "165 passed (28.0s)", 0 failed. "Throwaway Postgres" is my own runner on in-memory PGlite with stand-ins for Supabase's schemas. All 89 base migrations applied there with 0 errors. It is not the live database.

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Form takes No, Email, WhatsApp or both | PASS | Local Chromium run: "contact permission (en)" and "(ar)" green. I read the assertions: each toggle on its own, last one off returns to No, number kept, help line. My own form pictures (en, ar) show Email and WhatsApp both on, the email line and the number box |
| 2 | What is sent | PASS | Same tests: exact arguments asserted for both, email only and null; missing number and "0501234567" give the country-code message and send nothing; the form resets after a send |
| 3 | Volunteering still needs a contact | PASS | "event request (en)" and "(ar)" green. Throwaway Postgres with the migration: `s78` 21 checks and `s69` 59 checks passed; `s69` is unedited |
| 4 | What is stored | PASS | `s78` on throwaway Postgres: 21 checks passed, including FC01–FC08 and FC21 |
| 5 | Admins see both, each tappable | PASS | "area requests" (en, ar) and "owner inbox fields" green, with a gap of at least 6 px asserted. My own run gave `mailto:c@example.com` plus `https://wa.me/971501234567` in Requests (en, ar) and the owner's inbox (en). Items with one contact or none had the same links as on main. `s78` FC09–FC12 passed |
| 6 | Who sees it is unchanged | PASS | "code holder (en)" and "(ar)" green; `s78` FC09–FC13 and FC17 passed |
| 7 | When it is deleted is unchanged | PASS | `s78` FC14–FC16 passed; `s69` unedited, 59 checks passed |
| 8 | A cached inbox still reads | PASS | I served `origin/main`'s `views.js`, `feedback.js` and `fbr.js` with a `both` item. Requests (en, ar) and the owner's inbox showed one link, `mailto:c@example.com`, and not "No contact given" (picture opened: (scratch)/eval-fcb/shots/requests-old-en.png). `s78` FC09–FC11 cover the shapes |
| 9 | A cached form still sends | PASS | With the migration: `s69` 59 and `s11` 45 checks passed; neither file is in the branch diff |
| 10 | New form on the old database | PASS | "contact permission: both refused by an older database…" green; text, both choices and number kept, then Email alone sends |
| 11 | Only what is named changes in the database | PASS | Throwaway Postgres: 326 functions before and after, and only `jc_feedback_send_v2` (`0aa17c2e…` → `d6ba151a…`) and `feedback_item` (`7396d4fb…` → `823a051d…`) differ. Language, volatility, definer, `search_path` and grants are identical. `00_grants` 22 checks passed. The md5s match the review |
| 12 | Rehearsed, nothing persisted | HUMAN | The proof is a rehearsal on the live database, which I may not reach. **Zeeshan to accept or check:** the recorded 2003 + 2043 = 4046 `ALL_TESTS_PASSED`, that nothing persisted, and the reviews at 0 critical / 0 high (the review file says so). What I could confirm off live: `s78` fails without the migration (`FAIL FC01 both is refused: BAD_CONTACT`) and passes with it; the header's rollback, run with a `both` row present, restores all functions and CHECKs |
| 13 | Privacy Policy line, no new consent | PASS | `leg-pages.spec.js` (section 3 in en, ar and the draft; date) and `cns-consent.spec.js` (unedited) green. `JC_CNS_VERSION` is still `2026-12-23`; no code or SQL change to it or to `jc_legal_versions`. The page says Version 1.1, 25 December 2026, which is right **only if it merges today** |
| 14 | Help pages, EN + AR | PASS | The diff has the three places in both languages; `hlp-help` and `strings-parity` green. I searched the other English Help lines about contact and found none now untrue; the review lists the lines read |
| 15 | Looks like its references | PASS | I opened all 7 pictures in `docs/qa/fcb-screens/`, plus my own old and new form (ar) and new form (en). Same layout, pills and link style; the new parts are the help line and the second link. No CSS file in the diff |
| 16 | Nothing else breaks | PASS | "entry point" tests green; `feedback.spec.js` unedited and green; `design-guard: OK`, baseline unchanged. CI run 51804418412 on `a385baa0`: `e2e` and `e2e-webkit` both success. Chromium 935 + 934 passed; WebKit 609 + 609 + 608 passed; 0 failed, 0 flaky, retries off. `a385baa0` is an ancestor of HEAD and only two `docs/` files changed since. No `.github/` changes on the branch |
| 17 | Post-apply: the database live before the page | HUMAN | Needs the live database. **Zeeshan to accept or check:** history row `20261226100000`, live md5s `d6ba151a…` and `823a051d…`, both CHECKs, the 4046 live checks and identical advisors, as recorded in `docs/qa/fcb-db-security-review-2026-12-25.md`. I only confirmed that the migration file produces those two md5s |
| 18 | Post-merge: the page, live | DEFERRED | commons.ae can only serve this after the merge |

PASS 15 · FAIL 0 · DEFERRED 1 · HUMAN 2 · CI-LATER 0 → NOT READY

The two HUMAN rows are the only thing between this and READY. Neither is a defect I found; both are live-database facts that only the builder has recorded.

Proofs run:
- The local Chromium run above, once.
- `node tests/ci/design-guard.mjs` and `node tests/ci/repo-rules.mjs`: both OK.
- My SQL runner. Its first start stopped on a typing error in my own query, before any slice ran; each slice then ran once with and once without the migration.
- My old-versus-new page script, kept outside the repo, in two runs. The first took the form pictures but its persona never opened the inbox; the second opened the inboxes. An even earlier start failed on my own server config, before any test.

CI checks read: `e2e` and `e2e-webkit` (run 51804418412, counts in row 16). The PR's other checks are also green.

Possible flakes: none
Re-agreed rows: none. Only the Pass/Fail cells changed since the contract was added in `12b3ba2`.
Intent check on record: PASS for contract hash `23d13061`, repo zgauba/commons.

**HEAD is not pushed.** `b207372` exists only in this worktree; PR #210 on GitHub is still at `a385baa0`. The difference is two docs files (`docs/plans/FCB-contract.md`, `docs/qa/fcb-review-2026-12-25.md`). Merging the PR now would leave them out.

The repo is unchanged (`git status` clean).

Disputes: none

Rows 12 and 17 need the live database, which the evaluator may not reach. The main session's live runs are in
`fcb-db-security-review-2026-12-25.md`; Zeeshan's word on the merge covers them. Row 18 is checked after the merge. The two docs files it
found unpushed went out with this file.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=b207372d632e4034c99b727f8b941fc708335505 contract=d49d5c3a
CODE-REVIEW: critical=0 high=0 head=a385baa0af8fe81e3f479fa1ad8ccec016bd3785
