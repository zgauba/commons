# FBR-a — database + security review (2026-12-20)

Scope: `supabase/commons/migrations/20261221100000_fbr_feedback_requests.sql`, `tests/sql/s69_fbr_feedback.test.sql`, the FBR blocks in `tests/sql/00_grants.test.sql` and `tests/sql/s60_event_pushes.test.sql`. Contract `docs/plans/FBR-contract.md` (rows 2, 3, 6, 7, 11; both Re-agreed lines). Reviewers: `database-reviewer` and `security-reviewer` (static reading, nothing run against a database). PII: WhatsApp numbers and account emails reaching area admins.

**Not applied live.** Rehearsal only (rolled back); the apply happens at integration after Zeeshan reviews the replaced live bodies.

## Result
- **0 Critical, 0 High** from either reviewer.
- Mediums: all 4 fixed (security M2 by Zeeshan's decision 2026-12-21, below). Lows: fixed where cheap, the rest accepted or moved to FBR-b.

## Live bodies replaced (read-only `pg_get_functiondef`, 2026-12-20)
| Function | md5(prosrc) live | Signature |
|---|---|---|
| `jc_feedback_send(text, text, text)` | `56a25306dff2d0dae2028430d521b386` | unchanged; still only idea / problem / other (FB05a loops over all 5 new reasons) |
| `jc_feedback_list()` | `6e01fb942158c9923017d9f8ed81cab1` | unchanged |
| `jc_purge_feedback()` | `ab69515f0695c5dc2368b10d55483440` | unchanged |
| `jc_feedback_mark_read`, `jc_private.feedback_notify` | `1e252c4a…`, `973c5be8…` | not touched |

## Database review: findings and disposition
| # | Sev | Finding | Disposition |
|---|---|---|---|
| D1 | Medium | `jc_feedback_area_idx (community_id, kind, created_at)` can't serve `feedback_area(kind) = any(...)`; dead write overhead | **Fixed**: index dropped (and its rollback line). The existing `(community_id, created_at)` index serves the list. |
| D2 | Medium | Account deletion with a **WhatsApp** contact untested (both WhatsApp rows were already cleared by the purge before the delete); a trigger bug would block account deletion | **Fixed**: FB04l. A fresh WhatsApp request, then `jc_account_delete('DELETE')` as that user (the app's own path); asserts the delete succeeds, all contact columns are null and the message stays. |
| D3 | Medium | Row 6 test gaps: 89-day boundary, owner read must not delete an area message at 366 days, owner-only deletion at 12 months, 730-day backstop | **Fixed**: FB04g (89 days kept), FB04i (area request survives an owner read 366 days old), FB04j (help_question deleted 12 months after read), FB04k (message gone past 24 months). |
| D4 | Low | Missing: Mark Not Done, done-twice idempotence, more old-RPC refusals, volunteer on a non-event reason, phone > 40 chars, signed out | **Fixed**: FB03n (done twice keeps the first mark), FB03o (Not Done reopens, count back to 1), FB05a (old RPC refuses all 5 new reasons), FB02m, FB02n, FB02o. List order / 200 cap: accepted (same ordering pattern as the owner list, reviewed in T5.3). |
| D5 | Low | Contact on a never-handled request lives up to 24 months | **Fixed** together with security M1 (below). |
| D6 | Low | FK to `auth.users` takes SHARE ROW EXCLUSIVE until commit; `set local` needs a transaction | **Fixed (documented)**: header says apply as one transaction (`begin; file; history row; commit;`, the db-rehearse apply file), at a quiet hour; the 3 s lock timeout rolls back cleanly. Seen in the rehearsal: a concurrent dry run by another lane caused one deadlock and one lock timeout, both rolled back; re-run serialised. |
| D7 | Low | Rollback: make the md5 check explicit; mention repo test files; schema_migrations only on live | **Fixed** in the header. |
| D8 | Low | s60 E81 failure message still says "only the two WP-d ones" | **Shared change S1** in `docs/plans/FBR-shared-changes.md` (existing line; lane rule). |
| D9 | Info | Area admins still see handled requests after the module is switched off; per-event admins don't get event requests | Accepted: matches the contract (area = `jc_admin_has`). Noted for Zeeshan. |

## Security review: findings and disposition
| # | Sev | Finding | Disposition |
|---|---|---|---|
| S-M1 | Medium | `feedback_handled_at` is NULL until someone acts, so contact on an ignored request (or an owner-only reason never opened) stays readable up to 24 months; breaks "deleted once no longer needed" | **Fixed**: purge also clears contact **180 days after sending** if nobody handled it. Tightens contract row 6 (nothing lowered). Test FB04h. **FBR-b's Privacy Policy line must say it** ("…90 days after the request is handled, or 180 days after you sent it if nobody did, or when you delete your account"). |
| S-M2 | Medium | Anyone holding the shared community code (`jc_admin_grants`, 60-day window) passes `jc_admin_has` for every area and reads unmasked emails / numbers; no audit of who read contact | **Deferred to Zeeshan** (a policy call, not a bug): it is the existing admin model (code holders already have community-admin powers) and the contract's gate (`jc_admin_has`). Options for him: (1) contact only for per-person admins (`jc_module_admins`), code holders see "contact hidden"; (2) a separate "Show contact" RPC that writes a log row. Either is a small follow-up migration; neither changes this one's signatures. | | **Fixed 2026-12-21 (Zeeshan chose option 1)**: `jc_private.feedback_item` returns contact only to the platform owner or a named admin (`jc_module_admins`) of the item's area or `community`; shared-code holders get `contact: null` + `contact_hidden: true`. Tests FB03p (named community admin sees it), FB03q–FB03r (code holder: requests yes, contact no, no email anywhere in the reply). Negative control: the new tests on the 2026-12-20 body fail at FB03p, and with FB03p muted at FB03r (the leak). No signature change. Contract re-agreed line 2026-12-21. |
| S-L1 | Low | Contact survives a sender who left the community (`jc_accounts` gone, `auth.users` still there for up to 30 days) | **Fixed**: `jc_private.feedback_item` returns no contact unless the sender still has an account in that community. Test FB04m. `jc_home_leave` keeps the account, so contact stays (correct: still a member); `jc_admin_member_remove` not re-read here. |
| S-L2 | Low | Email read live, so an address change after sending shows the new address | Accepted: contract decision ("nothing new stored"); only ever the sender's own address (`contact_user` is always `jc_me().o_user`). |
| S-L3 | Low | A typed WhatsApp number isn't proof of ownership | Accepted: same as Cats "Report a stray"; capped by the 5/day bucket. FBR-b: say "number as typed" in Requests. |
| S-L4 | Low | Not Done then Done restarts the 90-day clock | Accepted: it's an area admin reopening real work; the new 180-day-from-sending ceiling (S-M1) bounds it for open items. |
| S-L5 | Low | body / page / topic / home label now render in an admin screen | **Moved to FBR-b**: its review must confirm `admin/views.js` escapes every field (`textContent`), with a Playwright `<img onerror>` case. |

Checked and holding (both reviewers): cross-community and cross-area reads (community from `jc_me()` and `jc_admin_has` both use the caller's own account); NOT_FOUND gives no oracle; grants (new RPCs authenticated only; `jc_private` helpers no grants); search_path pinned everywhere; FK SET NULL + BEFORE UPDATE trigger runs before the CHECK; phone normalisation anchored; validation before `jc_rate_take`; `feedback_notify` unchanged (no text, no contact in the email); v1 wrapper error order = live body.

## Rehearsal (always rolled back; `supabase db query --linked -f`, split in 2 parts)
| Run | Part 1 | Part 2 | Total |
|---|---|---|---|
| Baseline: `origin/main` tests on the live schema | 1609 | 2031 | 3640 |
| Round 1: migration + s69 as received (+ TOPIC_REQUIRED) | 1609 | 2069 | 3678 |
| Round 2: after review fixes | 1609 | 2081 | 3690 (s69 = 50 checks) |
| Round 3 (2026-12-21): M2 named-admins-only contact | 1609 | **2084** | **3693** (s69 = 53 checks) |

Persistence check after round 2: **nothing persisted**. Live re-queried read-only: 0 of the 7 new functions, 0 of the 6 new columns, no `jc_feedback_contact_gone` trigger, neither new constraint, `jc_feedback_kind_check` still idea / problem / other, the three replaced bodies still at their live md5s above, 0 `testville69*` communities, 0 `@s69.test` users, `jc_feedback` 0 rows, no `20261221100000` history row.

Persistence check after round 3 (2026-12-21, read-only): 0 of the new functions, 0 new `jc_feedback` columns, 0 `testville69*` communities, 0 `@s69.test` users, `jc_feedback` 0 rows, no `20261221100000` history row.
