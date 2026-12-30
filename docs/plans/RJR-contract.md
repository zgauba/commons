# RJR — contract: asking twice to join the same full home adds one request
Status: proposed
Plan: `/plan-change` in session, 2026-12-30 (lane RJR, `fix/rjr-repeat-join-requests`). Database only: one function body on JubailCommons (`qrpxfssdeeuzmsmlbtbu`), through `/db-rehearse`. No screen, sender or Help change.

Zeeshan's words, 2026-12-30: "start round 1, with the digest, the Cats redesign and the join-request fix each in its own worktree". The roadmap line behind it (security review of NTF-d, 2026-12-29, Low): "one person can accept invite after invite to a full home, and each adds a row to Waiting for You. Its own small change: a second request for the same home, while the first waits, adds nothing."

"Full" = 4 people already live there. "Waiting" = accepted, not yet approved or declined: the same rule as the Waiting for you list in Organizer Tools → Households.

## Why it happens
`jc_private.jc_invite_accept_core` (first written as `jc_invite_accept`, `20261103120000_s1_identity_homes.sql:633`, moved unchanged by `20261219210000_cgt_b_old_rpcs_refuse.sql:37`) only asks "was **this link** already used to ask?" (line 654). It never asks "is **this person** already waiting for this home?". So every new link writes one more request (655) and one more admin notice (656). The limit of 10 open links per home doesn't help: a link that was used to ask no longer counts as open.

## Done when
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | Someone waiting for a full home who accepts a second and a third invite to that home still has one request on Waiting for you and one admin notice, and gets the same answer as the first time (`pending_approval`, shown as "This home already has 4 members, so a community admin has to approve you. You'll get in once they do.") | New SQL slice `s90`, through the app's own `jc_invite_accept_v2` and the list `jc_admin_homes_list`; it must fail on today's function. The message: `home.spec.js` "invite outcomes" (unchanged). **Ran 2026-12-30:** `s90` J01, J03 to J05; J04 failed on today's function with three rows for one person. The message is unchanged; `home.spec.js` passed on GitHub, run 52696858172, Chromium and WebKit | Pass |
| 2 | The second link is not used up: it stays unasked and unused with its own expiry date, and another person can still ask with it | `s90`: read the row; a second person accepts it and gets their own request. **Ran 2026-12-30:** `s90` J08, J09 | Pass |
| 3 | Opening the first link again also adds nothing, as today | `s90`. **Ran 2026-12-30:** `s90` J07 | Pass |
| 4 | Only the same person and the same home are held back. Two people asking for one full home make two requests; one person asking for two full homes makes two, one for each | `s90`. **Ran 2026-12-30:** `s90` J09, J11 | Pass |
| 5 | After a decline, the declined link still answers `INVITE_DECLINED`, and a new link from the household makes one new request with one new notice | `s90`. **Ran 2026-12-30:** `s90` J15, J16, J20 | Pass |
| 6 | If a place has come free while they wait, a second link lets them join, as today | `s90`. **Ran 2026-12-30:** `s90` J18 | Pass |
| 7 | Two accepts at the same moment, by one person with two links to one full home, leave one request and one notice. If the request is approved at the moment they accept a second link, they end up a member with no new request | Two real database sessions on a throwaway copy, the second held waiting while the first finishes, for both cases; output saved in the review. `s90` also reads the function: the home is locked before the check. **Ran 2026-12-30:** both cases, and case 2 the other way round, on a throwaway copy, with today's function beside it; `s90` J17 | Pass |
| 8 | Admins are told as agreed in NTF-d: the first request queues one notification, due in 5 minutes; a repeat queues nothing and doesn't raise the number in it; a request by another person still counts. The first request's notification still goes out after a repeat | `s90`; NTF-d's own slice `s84` unchanged and passing. **Ran 2026-12-30:** `s90` J02, J06, J10, J13; `s84` unchanged, passed | Pass |
| 9 | Approve and Decline work on the one request: approve makes the person a member, decline ends it, and in both cases nothing of theirs for that home is left on the list | `s90`, after a repeat. **Ran 2026-12-30:** `s90` J14, both ways | Pass |
| 10 | Everything else about invites is as before: same function names, parameters and permissions; bad, expired and used links, a link whose sender has left, and someone who already has a home get the same answers; a home with room is joined at once | The whole SQL suite, with `s1`, `s68` and `s84` unchanged; `00_grants` with no new line. **Ran 2026-12-30:** 8,371 checks; `s1`, `s68`, `s84` and `00_grants` unchanged; `s90` J12 | Pass |
| 11 | The migration passes a rehearsal on the copy, and its rollback puts back exactly today's function | `tests/sql/rehearse.sh` ends in `REHEARSAL PASS` with at least 8,350 checks plus the new ones; after the rollback on the copy the body's fingerprint is `9b7f5a41f4db17e635d62de5a3aab0c8` (live, read 2026-12-30). **Ran 2026-12-30:** `REHEARSAL PASS`, 8,371 checks (8,350 + 21); after the undo the fingerprint is `9b7f5a41f4db17e635d62de5a3aab0c8` and all 2,342 lines of structure are as before | Pass |
| 12 | Just before the apply, live has no doubled requests and the function is still the one read today | Read-only counts on live: 0 doubles; the fingerprint in row 11. On 2026-12-30: 0 waiting, 0 doubles, 0 full homes. **Ran 2026-12-30 07:03 UTC, just before the apply:** fingerprint as in row 11, 0 waiting, 0 doubles, 0 full homes; live = the repo without this migration | Pass |
| 13 | Straight after the live apply and before the merge: live matches the repo, with the history row for `20261230140000` | `compare_live.sh` PASS; the history row; both saved in the review. **Ran 2026-12-30, straight after the apply:** `COMPARISON PASS`, 0 unexplained; the history row is there | Pass |

Decided (Claude): the second link is left unused, not cancelled: "adds nothing" is then literally true, and the household can still give it to someone else. It expires after 72 hours as usual.
Decided (Claude): the person sees today's message again, not a new "you already asked": it is still true and says what happens next, and it needs no app change.
Decided (Claude): a new link after a decline may ask again. The household has to make that link, and a decline can be a mistake. Only a request that still waits blocks a second one.
Decided (Claude): one request for each home, not one for each person: someone may be invited to two homes. Approving one leaves the other waiting, as today.
Decided (Claude): after locking the home, the function also checks again that the person has no home yet. Otherwise an approval at the same moment could leave a request from someone who already lives there (row 7). The answer is the existing `ALREADY_HAS_HOME`.
Decided (Claude): no clean-up of stored doubles and no data probe: live has none (row 12). If one appears before the apply, stop and add a clean-up with its probe first.
Decided (Claude): no unique index: this function is the only place that writes a request, and it holds the home's lock. An index would turn a missed case into an unreadable error for the resident.
Corrected 2026-12-30 (reviews): the household doesn't have to make a new link after a decline; an earlier link that is still unused and unexpired also works. Bounded by 72 hours and 10 open links, and no worse than before.

Help pages: none: Help says a home holds up to 4 members and doesn't describe repeat requests. Privacy Policy: nothing new is kept. Cost: none. Size: about 45 lines of SQL plus tests.

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| What counts as waiting | `jc_admin_homes_list` (`20261209120000_sn2a_name_required.sql:185`) | REUSE the same rule |
| One at a time for each home | The home row lock already in the accept function (line 652) and in Approve | REUSE; the new check goes after it |
| The answer and its message | `pending_approval`, `invite_pending` in `strings.js` | REUSE |
| Admin notice and notification | `jc_notice`, NTF-d's trigger | REUSE, untouched: no notice, no notification |

Screens to match: no screen changes.
Not touched: `api.js`, `home.js`, `households.js` (read: the same call, answer and list shape); Edge Functions (no new kind); scheduled jobs (the retention job doesn't handle requests); digest and hourly numbers (they count requests and links as stored, so repeats no longer inflate them).

## Main risks
| Risk | Answer |
|---|---|
| Two taps at once slip past the check | It runs after the home's lock (row 7, two real sessions) |
| Approve and a second accept block each other | The new check only reads and takes no new lock, so the lock order stays invite, then home, as in Approve (row 7) |
| A real new request is swallowed: another person, another home, or after a decline | Rows 4 and 5 |
| Admins stop hearing about requests | Row 8, and `s84` unchanged |
| The replaced function loses an existing check | It starts from the live body, whose fingerprint was compared; row 10; rollback in row 11 |
| Another change replaces the same function first | Row 12 reads the fingerprint again just before the apply |

Left as it is: a decline landing in the same instant as a second accept can still answer "waiting for approval". Nothing is stored wrongly, and the second link still works.
Found, not in this change: someone who asked for a full home and then joins it by another link, or gets another home, stays on Waiting for you until an admin declines. Live has none today.
