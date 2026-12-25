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
