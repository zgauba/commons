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
| S-M2 | Medium | Anyone holding the shared community code (`jc_admin_grants`, 60-day window) passes `jc_admin_has` for every area and reads unmasked emails / numbers; no audit of who read contact | **Fixed 2026-12-21 (Zeeshan chose option 1)**: `jc_private.feedback_item` returns contact only to the platform owner or a named admin (`jc_module_admins`) of the item's area or `community`; shared-code holders get `contact: null` + `contact_hidden: true`. Tests FB03p (named community admin sees it), FB03q–FB03r (code holder: requests yes, contact no, no email anywhere in the reply). Negative control: the new tests on the 2026-12-20 body fail at FB03p, and with FB03p muted at FB03r (the leak). No signature change. Contract re-agreed line 2026-12-21. Follow-up review 2026-12-21 found a self-promotion path (S2-H1, below). |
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

## Re-review of the M2 fix (2026-12-21)
Reviewers: `database-reviewer` and `security-reviewer`, on commit fd7cd30 (static reading).

| # | Sev | Finding | Disposition |
|---|---|---|---|
| S2-H1 | **High** | A shared-code holder passes `jc_assert_admin('community')` in `jc_admin_roles_give` and `jc_module_admin_link_create`, so they can name themselves (or anyone) and then read contact; M2 held only against code holders who don't try. | **Fixed (Zeeshan, option A)**: section 9 of the migration. Adding named admins needs the platform owner or a named community admin (`jc_private.admin_named_community`), checked after the existing input checks; open links made by code-only holders are revoked at apply. Live bodies read first (md5 in the header, = AG-1a). Tests FB03t–FB03w. 16 older slices had a code holder make links / give roles: their actor is now also named (`pg_temp.jc_test_role`, lines added only); where a step must test a code-ONLY admin (s19 UA06d, UA09 via `pg_temp.s19_link_by_code_holder`; s44 AG31) the named role is taken back first, so those steps still prove what they did. |
| S2-L | Low | Tests: missing-key `contact` passed silently; WhatsApp not checked absent; no mixed named-area + code case; header silent on the rule; broken S-M2 row | **Fixed**: `jsonb_typeof`, WhatsApp grep, `contact_hidden` checked against every item's real contact, FB03s, header items 5 and 9, row repaired. |
| S2-L8 | Low | FBR-a without FBR-b: a code holder sees `contact: null` with no "Contact hidden" text; Add / Invite admin shows a raw error | Accepted for pre-launch (testers only); both are FBR-b rows (contract line 2026-12-21). |
| D-Info | Info | SQL three-valued logic, per-row cost (3 index lookups), scope mapping all sound | None. |

Rehearsal round 4 (2026-12-21): **1609 + 2089 = 3698** checks (s69 = 59), rolled back. Persistence check after: nothing persisted; `jc_admin_roles_give`, `jc_module_admin_link_create`, `jc_module_admin_accept` live md5 unchanged.

## Second re-review (security, commit 7a951d1, 2026-12-21): 0 Critical, 0 High
| # | Sev | Finding | Disposition |
|---|---|---|---|
| S3-1 | Medium | A link made while its maker was named stays usable after the maker loses the named role but keeps the code (up to 24 h / 72 h); `jc_module_admin_accept` only asked `jc_community_admin_is`, which a code grant passes | **Fixed** (inside Zeeshan's option A, no new policy): `jc_module_admin_accept` also needs the maker to still be named (`jc_private.admin_named`), else `BAD_LINK`. Live body read first (md5 7ea514c0… = R4a-3), + that one condition. Test FB03x. s19: code-only invites go through `pg_temp.s19_invite_by_code_holder` (named only until the invitee accepts); UA06d's link is now made by the named admin `ca`; UA13e's "maker stopped being an admin" link fails as before (now for two reasons). |
| S3-4 | Info | "the platform owner or a named community admin" overstates: the owner must also be an admin of that community (`jc_assert_admin` runs first) | **Fixed**: migration comment and contract wording. |
| S3-6 | Low | In the 14 cat / admin slices the setup actor is now named + code, so code-only coverage there is narrower | Accepted: those slices test cats / modules, not the admin model; s19 and s44 keep the code-only cases (helpers above). |
| S3-7 | Low | `jc_admin_roles_give` takes the rate bucket before the new check | Accepted: per-caller bucket; keeps the AG-1a error order. |
| — | Info | Section 9 = AG-1a + one line each (diffed); link revoke correct; no other route to `jc_module_admins` (`jc_event_admin_accept` writes the separate per-event table); FB03s–w sound | None. |

Rehearsal round 5 (2026-12-21): **1609 + 2090 = 3699** checks (s69 = 60), rolled back. Persistence check after: nothing persisted; live md5 of `jc_admin_roles_give`, `jc_module_admin_accept`, `jc_module_admin_link_create` unchanged.


## Pre-apply review of 1f71e4e (2026-12-21): database 0 Critical / 0 High, security 0 Critical / 0 High
Accept body = R4a-3 + one condition (both diffed); helpers created before use, revoked from every API role; NULL `created_by` fails closed twice; PK-backed lookups; rollback header complete. Low (both): FB03x lacked a positive control → **fixed** (asserts the maker still passes the old `jc_community_admin_is` gate, so only the new term refuses). Low: s19 helpers delete the actor's named row unconditionally → accepted (callers are code-only). Info: UA13e now fails for two reasons; demotion race is milliseconds; links of a demoted maker stay listed until expiry (they fail on accept) → parked.
Part 2 re-run after the control: 2090 ✓ (part 1 unchanged since round 5: 1609 ✓).
