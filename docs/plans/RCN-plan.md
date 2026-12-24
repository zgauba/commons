# RCN: re-consent for existing members + in-app notice of a policy change (plan)

Asked: ROADMAP R8 "Legal pack" → "Re-consent prompt for existing members + an in-app notice when the policy changes
(B5 option A, Zeeshan 2026-12-23)". His words (B5 review, verbatim): "accept B5 rows 1, 2, 3 and 7 and option A". Option A
as recorded there: "ship as built. Members are asked again at join, home claim and invite accept only; testers who
already have a home see no prompt on their next visit. A re-consent prompt for existing members and the in-app change
notice the Policy's §12 promises go on the R8 list (before the first policy change after launch)." Planned 2026-12-23
in parallel with FRM-b / FRM-c / FRM-d (Zeeshan: "plan all four in parallel").

What the documents already promise (the bar this plan meets):
- Privacy Policy §12: "If a change matters to you … you will be told in the app before it takes effect."
- Terms §17: "For a change that matters, you will be told in the app at least 14 days before it takes effect and asked
  to accept the new version. If you do not accept it, you can delete your account, and the old version applies until
  you do or until the new one takes effect."

## Live state (read-only, 2026-12-23, JubailCommons `qrpxfssdeeuzmsmlbtbu`)
- `jc_legal_versions(kind, version, published)`: join 2026-12-18 (published 2026-12-18), join 2026-12-23 (published
  2026-12-26); the same two rows for `home_location`. Last migration `20261223100000` (B5).
- `jc_consents(user_id, kind, version, agreed_at)`: 1 row per kind, both `2026-12-18`.
- 12 members, all in `e2e`; 11 hold no `join` record (joined before CNS), 1 holds `2026-12-18`, none `2026-12-23`.
- `jc_me_get()` returns jsonb (plpgsql, security definer); called by every page through `jcState()` (`api.js`).
- `jc_consent_record(kind, version)` and `jc_private.consent_current(user, kind)` are the only consent functions.

## Split (Decided (Claude): data-shape change + app + protected files = more than 2 layers → split)
| Part | What | Migration | SQL slice |
|---|---|---|---|
| RCN-a | DB: `jc_private.consent_state(user)` + one `consent` key in `jc_me_get()` (body only, same signature) | `20261224100000` (reserved) | `s73` |
| RCN-b | App: the "Updated terms" screen on the account page (blocking once in force), the Commons home notice while a change is upcoming, routing in `jcState`, Help | none | none |
RCN-a ships first (old pages ignore the new key); RCN-b after it is live. Either order is safe: no key → no prompt.

## Prior art
| Building block | Existing version | Decision |
|---|---|---|
| A screen every page sends a member to until they act | SN-2 name screen: `jcState` → `jcGoNameScreen()` → `account/?view=name&next=` (`api.js`, `account.js` `views.name`) | REUSE the pattern (same hop, same `next` allow-list via `jcSafeNext`); new view `consent` beside `name` |
| The agreement box | `jcConsentBoxHtml("join", root)` + `jcConsentRecord("join")` (`api.js`, CNS) | REUSE as-is |
| Stale page answer | `window.jcAppOutdated` → `#jcUpdate` banner (`update.js`, CGT) | REUSE |
| A notice on the Commons home that stays until acted on | AG-1 role note `.card.rolenote` in `#roleNotes` (`landing.js` `roleNotesHtml`) | REUSE the markup/classes; own container `#rcnNote` |
| "Is my consent current" | `jc_private.consent_current(user, kind)` | REUSE inside the new helper; no copy of its rule |
| Strings | `strings/cns.js` (the consent pack, loaded on every page with `api.js`; not protected) | REUSE: RCN keys go in this pack |
| Delete account | My Home › Account (`home/?tab=account`, `jc_account_delete`) | REUSE: linked, never rebuilt |
| For You cards | FRM-d "Start here" cards | NOT used (boundary: FRM-d owns For You) |

## Screens to match
| New / changed screen | Reference | |
|---|---|---|
| Account page, "Updated terms" view (EN + AR) | SN-2 name screen (`account/?view=name`), `docs/qa/sn-2/name-screen-vs-account-step-{en,ar}.jpg` | MATCH |
| Commons home, upcoming-change notice | AG-1 role note on the Commons home (`#roleNotes .card.rolenote`) | MATCH |

## Protected files (lane rules, `docs/plans/PARALLEL-lanes.md`)
- `commons/assets/api.js`: block `/* === RCN (re-consent) additions === */` for `jcConsentNeeded(me)`, `jcGoConsentScreen()`,
  `jcConsentExempt()`; plus one changed line in `jcState()` (the hop), written up in `RCN-shared-changes.md` S1.
- `commons/assets/landing.js`: block `/* === RCN (re-consent) additions === */` for `renderConsentNote()`; plus one added
  call in the hub render beside `renderRoleNotes()` (inside an existing function, so S2 in the shared-changes file).
- Not touched: `strings.js`, `nav.js`, `app.css`, `stub.js`, `backends.js` (RCN's spec overrides `jc_me_get` per test, as
  `shots/shot.spec.js` does), `strings/frm.js` (FRM's pack). FRM-d also edits `landing.js`: separate blocks; the two
  lanes integrate one at a time.

## Premortem (main risks)
| Mode | Risk | Mitigation |
|---|---|---|
| #1 silent data / #6 auth | The screen loops: the page records its own constant, the server wants a newer one → still "needed" | Record only when `me.consent.version === JC_CNS_VERSION`; otherwise the update banner (row 9) |
| #2 contract drift | `jc_me_get` is replaced by many lanes; a stale body in the migration drops another lane's key | Re-read the live body just before writing and again before apply; SQL check that every pre-existing key is still returned with the same value (row 4) |
| #2b config drift | A version row is listed for a typo fix or listed too late, giving members <14 days of notice | Migration header checklist (Decided below); the notice shows from the day the row is listed |
| #3 lock-out | The blocking screen hides the way out (delete account), or blocks the legal pages it asks them to read | Exempt the account page, `home/?tab=account`, `legal/`, `help/` from the hop (row 8) |
| #5 smoke / real testers | Every current tester (12, all `e2e`) and the real-backend smoke account hit the screen once 1.1 is in force | Intended (B5's yes); the smoke account records 2026-12-23 before the smoke run (row 14) |
| #8 visual drift | A new-looking screen or card | Side-by-side with SN-2 and the AG-1 note (row 12) |
| users notice | "Why am I asked again?" | The screen says what changed in this version, with links to both documents |
