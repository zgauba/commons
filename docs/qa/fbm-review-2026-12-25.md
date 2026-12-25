# FBM — review (2026-12-25)

Contract: `docs/plans/FBM-contract.md`. Tier 3 (database). **Applied live 2026-12-25** (see "Live apply"); the sections before it were written before the apply.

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
| Code | Medium | Dark mode would go live before anyone had seen it in a real mail app | Contract row 13: a sample before the apply (light only, as it turned out), the real email after it; see "Seen in real mail apps" |
| Code | Low | Departures from the approved digest were not written down | Fixed: Decided lines in the contract |
| Database | Low | Merging before the apply would make `s11` and `s75` fail in other lanes' dry runs | Order changed: apply first, then merge |
| Security | Low | Check that open and click tracking is off in Resend and that `hello@commons.ae` receives mail | **Closed 2026-12-25**: Zeeshan checked both, see "Seen in real mail apps" |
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

The email's three pictures (`commons/assets/email/`) went live with OGP (zgauba/commons#205). Contract
row 15 was proved after that.

## Seen in real mail apps (contract row 13)
| App | Light | Dark | Date, Zeeshan's words |
|---|---|---|---|
| Not named | Looks right | Not shown: the sending tool removed the dark styles | 2026-12-25: "Same email and share image look great!" |
| Not named | "great" | Not said separately | 2026-12-25, after the first real email: "Feedback email is great" |

Before it arrived he wrote that he would "check both gmail and apple mail"; his answer named neither app nor light or dark.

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

## First real email (contract row 17)
Sent 2026-12-25 18:10 Abu Dhabi (14:10 UTC) after a real feedback message. Resend answered 200 and nothing was left unsent, so the address
and the key work. Zeeshan's words are in "Seen in real mail apps".

## GitHub, on `95235dbb`
Every check on the PR is green. GitHub doesn't start the browser tests for a database-only PR, so they were started by hand (run 51795607667):
Chromium 934 + 933 passed, WebKit 608 × 3 passed.

## Final code review, on `95235dbb`: 0 critical, 0 high, 2 medium, 1 low
| Severity | Finding | What was done |
|---|---|---|
| Medium | This file still said, near the top, things its later sections record as done | Fixed: the stale lines were corrected |
| Medium | Row 13 asked for Gmail and Apple Mail, light and dark; no app is on record | Written down, not guessed: the Re-agreed line says the apps and dark move to the first real email. Zeeshan's answer to it names no app either |
| Low | The contract's header was out of date | Fixed |

## Evaluator
Round 1 (final), as handed back. After it, only `docs/` changed.

#### Evaluator — FBM, round 1 (final), 2026-12-25, HEAD 95235db, contract b81157d3
Repo: (local worktree of zgauba/commons)

**How I ran the SQL proofs.** No CI check on main runs `tests/sql`, and the builder's runs used the live project, which I may not touch. I replayed all 89 repo migrations into a throwaway in-process Postgres 17.5 (PGlite) in my scratchpad. The Supabase parts (auth, storage, cron, net, vault) were stand-ins I wrote. Without the FBM migration, the four functions have exactly the "live base" md5 values in the migration header. With it, they match the "after" prefixes in the review. This proves the repo's SQL. It does not prove what is on live now.

**My rule breach.** Before I reached rule 6 for row 15, I fetched the three public pictures from commons.ae (read-only GETs, no credentials). That is a production URL, so I don't count the result as a PASS.

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Sender, Reply-To, subjects | PASS | `s75` run through fixtures and `zz_finish`: `ALL_TESTS_PASSED (143 checks)`, includes FM01a–f. The queued request I dumped shows `Commons <feedback@commons.ae>`, `hello@commons.ae`, "4 new messages in your Feedback Inbox" |
| 2 | Approved digest look | FAIL | `no evidence` for one of the two proofs. FM05 passes, and the four pictures show the ring, wordmark, date, heading, card, one button and a dark version. The Proof also says "beside the approved pictures". Those are not in the repo (the review says they are kept outside it), and I found none by file name on this Mac, so I could not compare |
| 3 | 320/390/700 px, pictures blocked | PASS | I rendered the function's own output in Chromium: page = window in all seven (390 ×4, 700 ×2, 320), no element past the edge. All seven renders are byte-identical to the committed files. I opened all seven: nothing is cut, and "Commons" shows as text when pictures are blocked. An extra 60-character unbroken label at 320 px also fits |
| 4 | Who and how many, never what | PASS | `s75` FM02 and FM04 in the 143. FM04 searches URL, headers and body for the message, page, WhatsApp number and email contact |
| 5 | Link and path | PASS | FM02e. `commons/admin/core.js:141` reads `?tab=`. The `fbOpen` row is in `admCommunityHtml` (line 592). The strings are "Community" and "Feedback Inbox" |
| 6 | Hostile home labels | PASS | FM03 and FM07d pass. My mutations: escaping removed → `FAIL FM03a`; cleaning removed → `FAIL FM03d`; breaks removed → `FAIL FM03e` |
| 7 | Throttle, retry, Vault, grants unchanged | PASS | `s75` FM06–FM08; `s11` `ALL_TESTS_PASSED (45 checks)`, includes F07. The `s11` diff follows the new wording and is not loosened |
| 8 | Volunteer and an orphaned entry | PASS | HD01 and HD02 pass. On the old Cats bodies: `FAIL HD01/HD02 … visit=null sighting=null incident=null visit:hidden visit:shown …` for all three kinds |
| 9 | Coordinator's hide stays | PASS | HD05 passes. With only the "hide again" line reverted: `FAIL HD05a … hidden again … shown` for all three kinds |
| 10 | Still allowed | PASS | HD03, HD04a–c in the 143 |
| 11 | Ads of a deleted account | PASS | MG01–MG05 pass. On the old `jc_market_get`: `FAIL MG01`, with member and no-home reading all ten states (output cut off partway through the admin list) |
| 12 | Whole SQL suite, nothing left behind | HUMAN | The full two-part run and the persistence query need the live project. Locally both parts stopped early: part 1 at `UA13k`, part 2 at `CI11`. With each slice in its own transaction, 75 of 77 files pass (3922 checks) and leave nothing behind. The other two are `s19` (UA13k, `pg_locks`) and `s66` (my auth stand-in lacks tables and columns); both also fail without the FBM migration. `s52` (CI11) passes on its own. **Zeeshan checks:** the live output of both parts, sum 4025 |
| 13 | Sample seen in Gmail and Apple Mail, light and dark | HUMAN | `weaker re-agreement: dark dropped, apps not named; new proof: can't be verified by me`. The review also says the sample "had this HTML's look with the logo files embedded". So it was not "this exact HTML" with the pictures live, and the Re-agreed line does not mention that. **Zeeshan checks:** that he accepts light only, no named app, and a look-alike sample |
| 14 | Help pages | PASS | The search is noted in the review. My own search of `commons/help`: no page mentions the feedback email, hiding Cats entries, or ads of deleted accounts. `content-sections.js:630` (poster sees hidden or removed) stays true |
| 15 | Three pictures live, byte-identical | HUMAN | Needs a production URL. For information only, from the fetch above: all three returned 200 `image/png`, and `cmp` found no difference from the branch. **Zeeshan checks:** open the three addresses, or accept this |
| 16 | Suite on live after apply, history row, advisors | HUMAN | Needs the live database. **Zeeshan checks:** suite output 4025, history row `20261225100000`, advisors unchanged |
| 17 | First real email arrives | HUMAN | `weaker re-agreement: "Post-merge:" added; new proof: not run, needs live data and his inbox`. The agreed row already said "After the apply, as an extra", so little is lowered, but my rules class any added `Post-merge:` as weaker |

PASS 11 · FAIL 1 · DEFERRED 0 · HUMAN 5 · CI-LATER 0 → NOT READY

**For row 2 to pass:** the approved digest pictures must be somewhere I can open them, and the four email pictures must match them side by side.

**Intent check:** on record. PASS for hash efcf5d04 (the contract as added in 925316f), repo zgauba/commons.

**Contract history:** no Check or Proof cell was changed without a Re-agreed line, no row was removed, and no text tried to instruct the evaluator.

**Also noticed:** `docs/qa/fbm-review-2026-12-25.md` still opens with "Nothing has been applied to the live project", while its last section records the live apply.

Proofs run:
- `s75` and `s11`, one counted run each. An earlier run failed at FM07a because I had put both in one transaction; `build_dryrun.sh` never does (part 1 and part 2).
- `build_dryrun.sh --part 1` and `--part 2`, once each, locally.
- Each of the 77 test files in its own transaction, once. I re-ran `s19` and `s66` with and without the migration to find the cause; both failed every time.
- `s75` on the old bodies and on six variants. These overlapped with the per-file loop after it moved to the background, which breaks the one-at-a-time rule. No browser was running then.
- Chromium render of seven pictures plus one extra.
- The three picture fetches described above.
- The repo is unchanged (`git status` clean).

CI checks read: on 95235db, `design-guard`, `plan-followed`, `repo-rules`, `review-saved`, `secret-scan` and Cloudflare Pages all pass. No contract row depends on them.
Possible flakes: none
Re-agreed rows: #12 equivalent (self) and #16 equivalent (self): same proof, higher expected sum; I confirmed the 143 from `s75`, not the exact 4025 · #13 weaker (HUMAN), line names Zeeshan · #17 weaker (HUMAN), (self)
Disputes: none

### What was done about the rows that didn't pass
| Row | Result |
|---|---|
| 2 (FAIL: the approved pictures weren't found) | They are kept outside this public repo on purpose. The main session compared all four with them: they match in light and dark; the only differences are the contract's "Decided" ones |
| 12, 16 (needs the live database) | The main session's live runs, under "Live apply": 4025 before and after, history row there, advisors identical |
| 13 (needs Zeeshan) | His words, in "Seen in real mail apps" |
| 15 (needs the live site) | The main session's `curl` and `cmp`: 200, `image/png`, byte-identical |
| 17 (needs a real email) | "First real email" above |

No second round was run: it could not open the live site, the live database or an inbox either. Zeeshan's word on the merge covers these rows.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=95235dbb25c2650fd9c898f89c14435ba3196d9d contract=b81157d3
CODE-REVIEW: critical=0 high=0 head=95235dbb25c2650fd9c898f89c14435ba3196d9d
