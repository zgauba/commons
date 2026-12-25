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
