# FBM — review (2026-12-25)

Contract: `docs/plans/FBM-contract.md`. Tier 3 (database). Nothing has been applied to the live project.

## What changes
Four function bodies, based on the live definitions read 2026-12-25 (md5 values in the migration header): the feedback email's sender,
wording, label cleaning and HTML; the author check in `jc_cat_log_hide`; `can_hide` in `jc_cat_log_json`; the poster check in
`jc_market_get`. No table, grant, policy or cron change.

## Reviews: 0 critical, 0 high
| Round | Reviewer | Critical / high / medium / low |
|---|---|---|
| 1 | security-reviewer | 0 / 0 / 1 / 3 |
| 1 | code-reviewer | 0 / 0 / 3 / 6 |
| 1 | database-reviewer | 0 / 0 / 3 / 6 |
| 2 | database-reviewer | 0 / 0 / 0 / 3, "safe to apply" |
| 2 | security-reviewer | 0 / 0 / 0 / 3, "safe to apply" |
| 3 | code-reviewer, on `61c3c3b` | 0 / 0 / 0 / 3 |

The intent check said FIX on the first contract and PASS on the revised one. The second-round reviewers read the code and did not run the suite.
Round 3 covered the small fixes made after round 2. The three made after round 3 touch only `s75`, `docs/brand.md` and this file, not the
migration; they have been rehearsed, not reviewed again.

### Round 1

| Reviewer | Severity | Finding | What was done |
|---|---|---|---|
| Security, database | Medium | `jc_market_get` should use the same null-safe check as the Cats functions | Fixed here; `s75` MG01–MG05 |
| Database (test gap: code, low) | Medium | An author could hide again an entry a coordinator had hidden, which after that coordinator's account was deleted put the author's name on the hide | Fixed: refused in both directions; `s75` HD05 |
| Code | Medium | The email's link opened Organizer Tools' first tab, not the one with Feedback Inbox | Fixed: `?tab=community`, and the full path in both parts; FM02e |
| Security, database | Low | Home labels: use `jc_clean_line`; a "; " inside one made a second line; a mail app could turn one into a link; the comment named the building only, but the home number is typed too | Fixed: cleaned, ";" becomes ",", an invisible break after each dot, slash and @ in the HTML part, `format-detection` meta, comment corrected; FM03 |
| Code | Low | Outlook for Windows ignores `max-width`, link padding and inherited fonts | Fixed: 520 px wrapper in conditional comments, `mso-padding-alt` on the button's cell, the font on every text cell, no padded `div`s |
| Database | Low | A rejected send is tried again every 10 minutes without end | **Accepted, older than FBM, unchanged here.** Nothing is lost and each failure is logged. Follow-up: `docs/plans/FBM-shared-changes.md` S5 |
| Code, database | Medium (contact detail), low (the rest) | Tests: no contact detail among the things that must stay out; the one-message subject unchecked; a wrong comment; counts that depended on live unsent feedback | Fixed: FM04, FM01f, comment, other communities' unsent feedback is marked sent first (rolled back) |
| Code | Medium | Dark mode would go live before anyone had seen it in a real mail app | Contract row 13: seen in Gmail and Apple Mail before the apply; the table below is still empty |
| Code | Low | Departures from the approved digest were not written down | Fixed: Decided lines in the contract |
| Database | Low | Merging before the apply would make `s11` and `s75` fail in other lanes' dry runs | Order changed: apply first, then merge |
| Security | Low | Check that open and click tracking is off in Resend and that `hello@commons.ae` receives mail | **Open:** neither has been checked |
| Intent check | FIX | The email had not been seen in real mail apps before going live; several choices were not written down; the line about linking to the inbox was wrong; the contract came after the work | Fixed: rows 5 and 13, Decided lines, a plain statement at the top, Pass/Fail cleared |

### Round 2
| Reviewer | Severity | Finding | What was done |
|---|---|---|---|
| Database | Low | Rollback note: the older file says `create function` for `feedback_notify`, so re-running it as it is would stop | Fixed: the migration header says to change it to `create or replace function` |
| Database | Low | `s75` MG05 passed if `jc_market_get` lost its `search_path` | Fixed: null-safe comparison, seen to fail without the `search_path`. The same null gap closed in FM01f, FM02b, FM07c, FM07e and MG02 |
| Database | Low | A borrower's own link to a deleted lender's ad says not found until the nightly job closes the ad | **Accepted.** Paused and hidden ads already do the same |
| Security | Low | Labels: the HTML break missed full-width and ideographic dots; the plain-text part shows labels as typed | Break fixed, FM03e extended; plain text **accepted** (in the contract) |
| Security | Low | Push after the live apply, or as close to it as possible | For the main session: apply first, then push and merge |
| Security | Low | The test phone number could be someone's | Fixed: `+971500000099` everywhere in `s75` |

### Round 3 (final code review)
| Severity | Finding | What was done |
|---|---|---|
| Low | `s75` FM01f let a missing HTML part through | Fixed: null-safe, seen to fail without the HTML part. The rest of `s75` was checked for the same gap: none left, because FM02a and FM02b stop first if either part is missing |
| Low | No test label held an "@", so losing it from the link break would go unnoticed | Fixed: "a@b" in the second label, FM03d and FM03e extended, seen to fail without "@" in the pattern |
| Low | `docs/brand.md` kept "Run by the people who live here." for the front door only and didn't mention the email's footer | Fixed: footer added to the Email section, emails named as the exception. The line is in all three digest pictures Zeeshan approved on 2026-12-24 |

The review's last line, as given:

`CODE-REVIEW: critical=0 high=0 head=61c3c3b616ac9920b89b22102702e7da91bc1b09`

Not confirmed by any round: that the Resend key in use may send from commons.ae. A key can be limited to one domain. The real-mail sample
proves it only if it is sent with that same key.

**Run `s75` only through `tests/sql/build_dryrun.sh`, like `s11`.** Both replace the two email entries in Vault with test ones, which is undone
only because that run is rolled back. Pasted alone into the SQL editor, either would replace the live email setup.

## Rehearsal (always rolled back)
| Run | Result |
|---|---|
| Full suite with the migration, part 1 / part 2 | `ALL_TESTS_PASSED (1869 checks)` / `ALL_TESTS_PASSED (2124 checks)`, sum 3993 (3850 before; `s75` adds 143); same counts after the round 2 and round 3 fixes |
| `s75` on the live bodies | `FAIL FM01a from: Commons <onboarding@resend.dev>` |
| Everything new except the two Cats functions | `FAIL HD01/HD02 …` for visit, sighting and incident: `can_hide` null, hidden and shown by another volunteer |
| Everything new except the "hide again" line | `FAIL HD05a …` for visit, sighting and incident, hidden again and shown |
| Everything new except `jc_market_get` | `FAIL MG01 …` in all ten states |
| Escaping removed / label cleaning removed / breaks removed | `FAIL FM03a` / `FAIL FM03d` / `FAIL FM03e` |
| After round 2: break for `. / @` only | `FAIL FM03e a label can become a link` |
| After round 2: `jc_market_get` without its `search_path` | `FAIL MG05 jc_market_get definition / grants` |
| After round 2: no plain-text part | `FAIL FM01f one message` |
| After round 3: "@" dropped from the break | `FAIL FM03e a label can become a link` |
| After round 3: no HTML part | `FAIL FM01f one message` |

Vet entries pass on the old functions too: they were already coordinators only.

Nothing persisted, queried after the runs: the four functions still have the md5 values they had before; 0 test communities,
0 test users, 0 test requests in the send queue, no `20261225100000` history row; both Vault entries still there (counted by name, values not read).

`s11_feedback`: one assertion (F07f) updated for the new first line of the text (wording, cleaned labels, "…" on a cut list).

## Pictures looked at (`docs/qa/fbm/`, placeholder homes)
Made in Chromium from the HTML the function put in the send queue, beside the three approved digest pictures (kept outside this
public repo). Header, type sizes, card, icon row, button, footer and both palettes match; retaken after the review fixes, same look, one more
line of text for the longer path. Pictures blocked: "Commons" shows as text in its place.
Outlook for Windows was not opened: its fixes follow the usual pattern and are unproven there.

Page width against window width (contract row 3), measured in Chromium on 2026-12-25 from the same HTML. A fresh render of each was
byte-identical to the saved picture:

| Picture | Window | Page |
|---|---|---|
| `email-phone-light.png` | 390 | 390 |
| `email-phone-dark.png` | 390 | 390 |
| `email-computer-light.png` | 700 | 700 |
| `email-computer-dark.png` | 700 | 700 |
| `email-images-blocked.png` | 390 | 390 |
| `email-images-blocked-dark.png` | 390 | 390 |
| `email-hostile-label-320.png` | 320 | 320 |

The email's three pictures (`commons/assets/email/`) go live with lane A's PR, which was not open yet when this was written. Contract
rows 13 and 15 wait for that.

## Seen in real mail apps (contract row 13)
| App | Light | Dark | Date, Zeeshan's words |
|---|---|---|---|
| Not named | Looks right | Not shown: the sending tool removed the dark styles | 2026-12-25: "Same email and share image look great!" |

The sample had this HTML's look with the logo files embedded, sent from Gmail, so it didn't prove Resend. The dark version and the sending key are
proved by the first real email (row 17). Zeeshan checked Resend by hand the same day (domain verified, tracking off, the key's domain) and got a test
mail sent to `hello@commons.ae`: "Yep -- got the hello@commons.ae email... All good, go".

## Resend (API reference and OpenAPI file, read 2026-12-25)
`from`, `to`, `subject`, `reply_to`, `html`, `text` are the field names; `html` and `text` can be sent together; at most 50 recipients.

## Help pages
Searched `commons/help/content*.js` for "feedback", for hiding Cats entries and for removed ads. One page describes Feedback Inbox and one says a poster sees
that their ad was hidden or removed; both stay true. No page mentions the email, or what happens to entries or ads of a deleted account. Nothing changes here.
Noticed, older than FBM: the organizers' page says Feedback Inbox holds "the ideas and problems residents send"; since FBR it also gets
requests and questions.

## Noticed, not changed
- `jc_pet_get`: `by_me` is null, not false, on a sighting whose reporter's account is gone. Display only.
- `ops/backup/commons-backup.sh` line 55 still sends from `onboarding@resend.dev`, plain text (ROADMAP, shared changes S2 and S3).

## Live apply (2026-12-25, about 17:50 Abu Dhabi)
- Just before: the four functions had the four base md5 values; no history row. Rehearsed again on top of TAP and SLA: 1951 + 2074 = **4025**
  checks, both parts `ALL_TESTS_PASSED`, nothing persisted.
- Apply: one transaction that stops if a base md5 or the history row is not as expected.
- After, md5(prosrc), each identical to the migration file's body, same grants: `feedback_notify` `146d3453…`, `jc_cat_log_hide` `efcbc7f8…`,
  `jc_cat_log_json` `fe913bb2…`, `jc_market_get` `c7b993c6…`. History row `20261225100000 fbm_feedback_email_hide_fix`, 89 in all. Its version is older
  than TAP's and SLA's, which were applied first; they touch other functions.
- Suite on live with no migration argument: 1951 + 2074 = **4025** checks.
- Security advisors: 271 findings before and after, identical.
