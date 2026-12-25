# TAP: what was run, 2026-12-25
Lane `feat/tap-typed-answers`; contract `docs/plans/TAP-contract.md`. Written by the builder before the reviews; those are at the end.

## Change
`supabase/commons/migrations/20261225110000_tap_typed_answers_private.sql` replaces the body of `jc_event_get(uuid)`.
In `entries[]`, `payload` keeps only keys whose question the event lists as `enum` or `bool`. The body was taken from the
live definition; a diff against it shows only the `payload` / `note` line replaced by the filter and two comment lines.

## Rehearsal (JubailCommons, each run one transaction that always rolls back)
| Run | Result |
|---|---|
| Part 2, no migration (live body) | `FAIL TA01 a neighbour receives the typed answer`: the new test catches the old behaviour |
| Part 1, with the migration | `ALL_TESTS_PASSED (1869 checks)` |
| Part 2, with the migration | `ALL_TESTS_PASSED (1997 checks)` |
| Total | **3866**; before 3850; `s76` adds 16 |
| Migration, then the header's rollback | md5 `4989ea28a1bc995ce5d982217f3ced70`, then `8c99c989f22389f17136e6b757833305` (the live one) with the same grants |

The old-body run stops at its first failure, TA01, so the later checks were not each seen to fail on the old body.

After the runs, read from live: `jc_event_get` md5 `8c99c989f22389f17136e6b757833305` (unchanged), grants unchanged, history
rows for `20261225110000`: 0, test communities: 0, `@s76.test` users: 0, test schema: absent.

## What the page needs from `entries` (`commons/events/events.js`, unchanged)
| Use | Reads | Still sent |
|---|---|---|
| Pin ring and icon (`pinField`, `ringClass`, `pinIcon`, `glyphHtml`) | the answer to a question of type `enum` only | yes |
| Popup and List (`answers()`) | every answer except type `text` | yes |
| Note, state, supply, reports, position, house label | their own keys | yes, unchanged |
| My Sign-Up and the form (`renderForm`) | `mine.payload` | complete, unchanged |

An older cached page runs the same reads: `payload` is still an object, and a missing key already means "not answered".

## Other functions that touch sign-ups (all 33 live definitions that mention answers, sign-ups or event stats)
- Return `jc_event_get`, so are covered: `jc_event_signup`, `jc_entry_live_set`, `jc_entry_withdraw`,
  `jc_entry_reports_clear`, `jc_entry_supply_clear`.
- `jc_event_snapshot` (live numbers and the stats of a closed event) counts `enum` / `bool` answers only.
- `jc_events_list`, `jc_my_history`, `jc_home_for_me` and the notification functions return no answers.
- `jc_admin_entries_list` returns everything, behind the event-organizer check: intended, unchanged.
- The tables have row security on and no grant to signed-in or anonymous users; nothing is published to Realtime.
- No other function sends a typed answer to a neighbour.

Live counts (no content read): 9 events, none has a "Short answer" question; no live entry holds a typed or unknown answer.

## Local checks
`.claude/verify.sh`: green (repo-rules, design-guard, port test). No browser spec was run: no app file changed.

**Privacy Policy line (contract row 14, added later the same day, after the reviews below):** `leg-pages`, `cns-consent`,
`rcn` and `strings-parity` specs, mobile Chromium + WebKit, 2 workers: 95 passed, 1 failed. The failure is `rcn.spec.js`
"row 10 (ar)" on WebKit: this Mac's WebKit writes the Arabic date as "1 يناير، 2099" and the test expects no comma. The same
test fails the same way on an unchanged copy of `origin/main` here. `.claude/verify.sh`: green.

## Reviews (2026-12-25, at 75417bb)
| Reviewer | Result |
|---|---|
| intent-check | PASS, contract 5a7a350f |
| database-reviewer | Safe to apply. 0 critical, 0 high, 0 medium, 2 low |
| security-reviewer | Safe to apply. 0 critical, 0 high; no path by which a typed answer still reaches a neighbour. One older, separate point, handled outside this change |
| code-reviewer | 0 critical, 0 high, 2 medium, 2 low |

| Severity | Finding | Disposition |
|---|---|---|
| Medium | The Privacy Policy's "with your answers and your note" is broader than what neighbours now get | Zeeshan's call: a legal page. It overstates, so nobody is exposed by it |
| Medium | The contract says the note is visible "as the form says", but the form says "everyone signed up" | The form's wording is corrected in the help-text change (HCR-01), approved by Zeeshan 2026-12-25 |
| Low | No test for a yes/no answered "No", or for an event with no questions | Fixed: TA16 and TA17 |
| Low | The apply instruction for Help line H2 is wrong; H3 is two sentences in one bullet | Fixed |
| Low | The contract's status line is out of date | Fixed |

CODE-REVIEW: critical=0 high=0 head=75417bba1fa3fd075c38daf906452fae6e80dacc

## Live apply (2026-12-25)
- Just before: `jc_event_get` md5 `8c99c989f22389f17136e6b757833305`, as rehearsed; no history row. The apply checked the md5 again inside its transaction.
- After: md5 `4989ea28a1bc995ce5d982217f3ced70`, as rehearsed; history row `20261225110000 tap_typed_answers_private`; signed-in users can run it, anonymous can't.
- Suite on live with no migration argument: 1869 + 1999 = **3868** checks, both parts `ALL_TESTS_PASSED` (TA16 and TA17 add 2 to the rehearsed 3866).
- Security advisors: the same five categories as before.
- Read again before the merge, 2026-12-25: `md5(pg_get_functiondef(...))` is still `4989ea28a1bc995ce5d982217f3ced70`, the live body is identical to the migration file's, both history rows are there (88 in all). The whole suite, `s76` included, passed on live once more after SLA: 3882 checks (1951 + 1931).

## Integration (2026-12-25)
On top of `docs/hcr-help-review` (`b30079c`, which contains `main` with OGP #205 and SLA #207). No file was changed by both sides.

**Help**, EN + AR, same shape in both. HCR said neighbours see "your answers", which is broader than the live rule:
| Place | Now |
|---|---|
| Events, Sign your home up | "Everyone in your community who opens the event can see what you pick from a list and your yes or no answers." + "An answer you type is seen only by your household and the organizers." |
| Who Sees What, Event sign-ups | "Signing your home up shows your home, what you pick from a list, your yes or no answers and your optional note to everyone in your community who opens that event." + the same second sentence |
| Organizers, Sign-up questions | H3 as proposed |
| Who Sees What, organizers | H4 as proposed (homes that withdrew) |

`hcr-rows.js` now refuses the broader words and asks for the exact ones, with a new entry for the organizers' page and "homes that
withdrew" added to HCR-22: 156 entries pass here, 8 fail on HCR's text. The form's note line (`ev_note_help`) is unchanged.
`HCR-contract.md` row 3 describes the rule before TAP (everyone sees the answers); it was left as judged.

**Docs:** `architecture.md` (TAP and SLA, 88 migrations, 3882 checks), `ROADMAP.md`, and the comment above `JC_CNS_VERSION`.

**Tests**, 2 workers: `hlp-help`, `hlf-help`, `strings-parity`, `leg-pages`, `cns-consent`, `rcn`.
| Where | Result |
|---|---|
| Chromium, laptop | 175 passed |
| WebKit, Mac mini | 159 passed, 1 failed: `rcn` "row 10 (ar)", the known date comma on these Macs |

These ran on a plain copy of the integrated files, before the commit.

`main` with HCR (#206) merged was then brought in, and the integrated files committed on top of it.

## Post-merge proofs of the link picture (OGP, zgauba/commons#205)
| Row | Result |
|---|---|
| 9 | Pass, 2026-12-25: the link picture and the three email pictures each answer 200 on commons.ae and are byte-identical to the repo |
| 10 | Picture: Zeeshan pasted the link on a phone, 2026-12-25: "share image look great!" (no screenshot kept). Whether a tapped preview keeps `?s=wa` was not reported: open |

## Code review of the whole pull request (code-reviewer, at 7c64160): 0 critical, 0 high, 0 medium, 2 low
Every contract row FOLLOWED; rows 1 to 13 have the same Check and Proof as the first committed contract; no unintended duplication. The
migration file is unchanged since 75417bb.

| Severity | Finding | Disposition |
|---|---|---|
| Low | Help › Events: "Everyone in your community who opens the event can see what you pick ..." is too broad for a one-place event if read alone (`content-sections.js:26`, `:105`) | **Accepted**: the exception is stated four lines below in the same steps, and the line errs on the side of telling people more is seen |
| Low | The contract's Scope still said "No app file changes" | **Fixed** |

## Intent check of the first committed contract
`f3a901a` (59a0a6e0) had no record of its own; the PASS was for 5a7a350f, the same text without its closing "Out of scope" line. Checked
again on 2026-12-25: **FIX**, only because the Privacy Policy line has no row there. Zeeshan approved that line at 13:38 Abu Dhabi, after
that version was committed at 13:04; against the instructions at that time the check found no gap. Row 14 was added for it. The first
version is left as it is in the history, so the current version gets its own intent check.

The current contract (4c76351e) has its own intent check: **PASS**, 2026-12-25.

## Evaluator
Round 1 (final), HEAD 882956b, contract 6e06f80a: **NOT READY**. Row 12 fixed after it: the exact final text is now in `TAP-shared-changes.md`.

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | A neighbour never receives a typed answer | HUMAN | `s76` TA01 and TA02 run only on the live JubailCommons database (no Postgres server or Docker here), so I did not run them. **To check:** part 2 of the live suite ends `ALL_TESTS_PASSED`. Read locally: TA01 and TA02 search the whole answer for the typed text, and the migration sends only `enum` / `bool` keys |
| 2 | Neighbours still get pick-one, yes/no, note, same keys | HUMAN | TA03–TA05, same live run. Read: exact payload, exact note and the exact 14-key list are asserted |
| 3 | Your own answers stay complete | HUMAN | TA06, TA07, same live run. Read: both compare all three answers; the migration leaves `mine` untouched |
| 4 | Unmarked questions not sent; `{}`, never null | HUMAN | TA08, TA09, same live run. Read: missing, untyped and unknown-type keys are all covered, plus `{}` |
| 5 | Organizers unchanged | HUMAN | TA10, TA14, same live run. Local part holds: `git diff origin/main -- commons/events commons/admin` is empty, and the download is built only in `commons/admin/events.js` (lines 313–343) |
| 6 | Closed events and other member screens carry no typed answer | HUMAN | TA11–TA13, same live run. Read: all four functions named in the Check are searched, and the closed-event counts are exact |
| 7 | Function otherwise the same | HUMAN | TA15 and the live definition need the live database. Local part holds: against the repo's base body (`20261111160000`), the only difference is the `payload` / `note` line plus two comment lines. **To check:** live md5 of `jc_event_get` is `4989ea28a1bc995ce5d982217f3ced70`, and TA15 passes |
| 8 | Older cached pages keep working | PASS | I read every `entries` / `payload` use in `commons/events/events.js`. Ring and icon read `enum` questions only (`pinField`); `answers()` skips `text` and unlisted keys; the form and My Sign-Up read `mine.payload`. The migration always returns an object (`coalesce(…, '{}')`). `commons/events` diff is empty. The uses are listed in the review |
| 9 | New tests catch the old behaviour | HUMAN | Needs dry runs on the live project, without and with the migration. **To check:** without it, part 2 stops at `FAIL TA01`. The base body sends `en.payload` whole, so that is what the code should do |
| 10 | Rehearsed, nothing persisted | HUMAN | Live runs and queries; only the builder's record exists (1869 + 1997 = 3866). **To check:** accept that record. The "unchanged before the apply" state can't be re-read now |
| 11 | Rollback works | HUMAN | Needs a rolled-back transaction on live. The header's `sed` command does print the base function from the repo. **To check:** the md5 returns to `8c99c989f22389f17136e6b757833305` |
| 12 | Help pages, EN + AR, exact text in `TAP-shared-changes.md` | FAIL | The Check says "Exact text in `docs/plans/TAP-shared-changes.md`", and H1 and H2 were not applied as written there. H1 gives "At an event held at homes, neighbours can see what you pick…"; Help has "Everyone in your community who opens the event can see what you pick…" (`content-sections.js`). H2 asks for the same two sentences; Help rewrote the existing sentence instead (`content-start.js`). AR differs the same way. No `Re-agreed` line covers #12. H3 and H4 match exactly. **This is a mismatch with the contract, not wrong Help:** the text does say correctly who sees which answers, EN + AR, with the one-place exception |
| 13 | Post-apply: live | HUMAN | Live state. **To check:** history row `20261225110000` exists, live md5 is `4989ea28…`, 3868 checks pass with no migration argument, and there is no new advisor warning |
| 14 | Privacy Policy line; nobody asked to agree again | PASS | `npx playwright test specs/leg-pages.spec.js specs/cns-consent.spec.js` → 50 passed, 0 failed, Chromium + WebKit; `--list` shows "privacy section 5" in both. It asserts the exact EN line on the page and in the draft, and the AR line using the editor's own labels. The date checks (25 December 2026, Version 1.1) were changed to what the Check asks, so not weakened. `cns-consent.spec.js` is unchanged. `api.js` diff is comment lines only; `JC_CNS_VERSION` is still `2026-12-23`. `supabase/` diff is only the TAP migration |
| — | intent check docs/plans/TAP-contract.md | FAIL | no intent check. The contract as first committed (`f3a901a`) has hash `59a0a6e0`, and no intent record has that hash. The TAP record I found is PASS on `5a7a350f`. The two texts differ only by a closing "Out of scope… `jc_state_log`" paragraph, but only an exact hash counts |

PASS 2 · FAIL 2 · DEFERRED 0 · HUMAN 11 · CI-LATER 0 → NOT READY

Round 2 (final), HEAD a4de6fe, contract 4c76351e: **NOT READY**. Left for Zeeshan: the live database results, which the evaluator can't
reach; the narrowed "diff is empty" proofs of rows 5, 7, 8 and 14; and the first version's intent record, explained above.

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | A neighbour never receives a typed answer | HUMAN | Not run: `s76` TA01, TA02 need the live database. Zeeshan must see part 2 of the suite end in `ALL_TESTS_PASSED`. By reading only: TA01 and TA02 search the whole answer for the typed text, and the migration keeps only `enum` / `bool` keys. |
| 2 | Neighbours still get pick-one, yes/no, note, same keys | HUMAN | Not run: TA03–TA05, same live run. By reading: they check exact equality and the exact key list. |
| 3 | Your own answers stay complete | HUMAN | Not run: TA06, TA07, same live run. By reading: `mine.payload` is unchanged in the body diff. |
| 4 | Unmarked questions not sent; `{}`, never null | HUMAN | Not run: TA08, TA09, same live run. By reading: the filter is wrapped in `coalesce(…, '{}')`. |
| 5 | Organizers unchanged | HUMAN | `weaker re-agreement: "commons/ diff is empty" lowered to "commons/events and commons/admin diff is empty"; new proof:` git part PASS (`git diff --stat origin/main -- commons/events commons/admin` is empty), TA10 and TA14 not run (live). The rest of the `commons/` diff is 3 Help files, the policy text and one comment in `api.js`. |
| 6 | Closed events and other member screens carry no typed answer | HUMAN | Not run: TA11–TA13, same live run. |
| 7 | Function otherwise the same | HUMAN | `weaker re-agreement: the app-diff bar was narrowed as in row 5; new proof:` local part PASS, TA15 and the comparison with the live definition not run (live). I diffed the body in `20261111160000_hh_remove_home_hiding.sql` against the TAP migration: only the `payload` / `note` line and two comment lines differ. The header (signature, STABLE, SECURITY DEFINER, search_path) is identical. |
| 8 | Older cached pages keep working | HUMAN | `weaker re-agreement: "empty app diff" lowered to "events and admin diff empty"; new proof: PASS`. The `commons/events` diff is empty. I read every `entries` / `payload` use in `commons/events/events.js`: `pinField` takes `enum` only, `answers()` skips `text`, and the List search uses only the home label and number. All reads guard a missing key. |
| 9 | New tests catch the old behaviour | HUMAN | Not run: needs part 2 on the live database without, then with, the migration. The old body is no longer live, so the "without" run now needs the rollback applied inside the rolled-back transaction. |
| 10 | Rehearsed, nothing persisted | HUMAN | Not run: live suite counts and live queries. The "live md5 unchanged, no history row" part describes the time before the apply and can't be observed again. |
| 11 | Rollback works | HUMAN | md5 not checked (live). Local part: the `sed` command in the migration header prints a complete 75-line function from the base migration. |
| 12 | Help says who sees which answers, EN + AR | PASS | Re-agreement is equivalent. All 8 final H1/H2 sentences (4 EN, 4 AR) are present exactly once in `commons/help/content-sections.js` and `commons/help/content-start.js`. H3 and H4 are in the branch diff in both languages. The one-place-event exception is in the same steps in both H1 and H2 places. |
| 13 | Post-apply: live | HUMAN | Live md5, history row, suite result and advisors need the live database. The row is not marked `Post-merge:`, so it is not DEFERRED. |
| 14 | Privacy Policy line; nobody asked to agree again | HUMAN | `weaker re-agreement: "api.js + supabase/ diff shows only the TAP migration" lowered to "the migration plus comment lines in api.js"; new proof: PASS`. `npx playwright test leg-pages.spec.js cns-consent.spec.js` gave "50 passed (11.0s)", Chromium + WebKit, with "privacy section 5" passing in both. That test now asserts the EN line on the page and in the draft, and the Arabic line using the editor's own labels. The `cns-consent.spec.js` diff is empty and it still expects `2026-12-23`. The `api.js` diff is comment-only; `JC_CNS_VERSION` is unchanged. |
| — | intent check docs/plans/TAP-contract.md | FAIL | `no intent check`. The adding commit is `f3a901a`, hash looked for: `59a0a6e0`. Its only intent record is FIX (2026-12-25T13:09:22Z). The PASS records are for later versions: `5a7a350f` (09:11:33Z) and `4c76351e` (13:10:17Z, the current contract). |

PASS 1 · FAIL 1 · DEFERRED 0 · HUMAN 13 · CI-LATER 0 → NOT READY

## GitHub, at 7c64160, and a flaky test fixed
Run 51789510573: Chromium 934 + 933 passed; WebKit 608 + 608 + 607 passed, **1 failed**: `photo-viewer.spec.js` "zoom: button and
double-tap ... (ar)", which this change doesn't touch.
- **Cause:** after Zoom Out the photo shrinks with a 0.2 s animation (`app.css:251`), and the test double-tapped while it was still
  moving, so on a slow machine the tap landed elsewhere on the photo.
- **Fix:** the test first waits for the photo's own animation to finish. No sleep, retry or skip; the assertions are unchanged.
- **Proof:** with the animation's start delayed by 0.12 s, 3 runs each in EN and AR, Chromium and WebKit: the old test fails 6 of 12
  (every Arabic run), the fixed one passes 12 of 12.
- **Left as is:** in the app, a double-tap within 0.2 s of zooming out can zoom slightly off the tapped point. Cosmetic.

The evaluator's round 2 and the code review read the branch before this test fix; nothing under `commons/` or `supabase/` changed since.

## Merge evidence
TIER: 3
EVALUATOR: NOT READY head=a4de6fee323a76e311ab5abf98117155d4befe20 contract=4c76351e
CODE-REVIEW: critical=0 high=0 head=7c64160c6d8279490cd097c186cf64811e8ec909
