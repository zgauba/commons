# FBR — shared changes (for Zeeshan's review; applied at integration)

Lane rule (parallel build lanes, 2026-12-14): in protected files FBR only **adds** lines inside its own marked block. Any change to an existing line is listed here instead.

## FBR-a (database)

Added in marked blocks (no existing line changed):
- `tests/sql/00_grants.test.sql`: `/* === FBR (feedback requests) additions === */` block adds `jc_feedback_send_v2`, `jc_feedback_area_list`, `jc_feedback_area_done` to the authenticated list.
- `tests/sql/s60_event_pushes.test.sql`: one `/* === FBR === */` line in the E81 trigger array adds `'jc_feedback.jc_feedback_contact_gone'` (alphabetical position, between `jc_events.*` and `jc_pets.*`).

Proposed changes to existing lines (not made):

| # | File | Line today | Proposed | Why |
|---|---|---|---|---|
| S1 | `tests/sql/s60_event_pushes.test.sql` (E81 failure message, ~line 109) | `raise exception 'FAIL E81 user triggers in public (only the two WP-d ones, none on jc_event_entries): %',` | `raise exception 'FAIL E81 user triggers in public (the listed ones only, none on jc_event_entries): %',` | The list now has 5 entries (WP-d, INB, FBR); "only the two WP-d ones" is stale (database review #8). Cosmetic. |
| S2 | `docs/architecture.md` (Supabase layer) | 81 migrations, 4 user triggers in `public`, authenticated 185 | at integration, after apply: +1 migration (`20261221100000`), +1 trigger (`jc_feedback.jc_feedback_contact_gone`), authenticated +3, `jc_private` +5 functions (incl. `admin_named_community`), suite count | `/manifest` closeout after the live apply; only true once applied. |

Not protected files, listed for visibility (M2 / S2-H1 fix, 2026-12-21): in 16 slices (s18, s19, s32–s35, s37–s45, s48) the actor that makes admin links or gives roles gets a named community role, by an added `pg_temp.jc_test_role(..., 'community')` line. Existing lines changed: s19 UA02c excludes that setup role from its expected list; s19's code-holder invites go through `pg_temp.s19_invite_by_code_holder` (named only until the invitee accepts, so UA09 still tests code-only admins) and UA13e through `pg_temp.s19_link_by_code_holder`; s19 UA06d drops `c1`'s setup role and takes its link from the named admin `ca`; s44 AG31 drops the setup role first (both test a code-ONLY admin).

## FBR-b (app)
FBR-b changed no protected file (no line in `strings.js`, the module packs, `admin.js`, `admin.css`, `nav.js`, `landing.js`,
`api.js`, `app.css`, `tokens.css`, `backends.js`, `stub.js`, `architecture.md`, `ROADMAP.md`). Its strings are its own pack
`commons/assets/strings/fbr.js`, loaded by every page after `ntb.js`; its stubs live in `tests/e2e/specs/fbr.spec.js`.

Proposed changes to existing lines (not made; for Zeeshan's review, applied at integration):

| # | File | Line today | Proposed | Why |
|---|---|---|---|---|
| B1 | `commons/assets/strings.js` (EN ~line 149–152, AR ~460–463) | `fb_kind: "What kind?"`, `fb_placeholder: "What would make Commons better?"`, `fb_disclosure: "Sent with your home ({h}) so we can follow up. Only the person who runs Commons reads it."` and their AR twins | delete the three keys (EN + AR) | Unused since FBR-b: the form uses `fbr_reason`, `fbr_ph_<reason>`, `fbr_disc_home` + `fbr_who_*`. `fb_kind_idea/problem/other` stay (the inbox falls back to them). `strings-parity.spec.js` passes either way |
| B2 | `commons/assets/strings/admin.js` `adm_ad_can_cats` (EN line 41, AR line 448) | "… visits and the vet log. No Organizer Tools." / "… دون أدوات المنظمين." | "… visits and the vet log. In Organizer Tools, only Requests (offers to volunteer)." / "… وفي أدوات المنظّمين الطلبات فقط (عروض التطوع)." | Cats coordinators now enter Organizer Tools for Requests (contract #4 re-agreement 2026-12-22). Shown on Admins and on Help → Organizers → Programme roles |
| B3 | `docs/plans/ROADMAP.md`, FBR entry (line ~805) | "FBR-b app (after APP) … open for Zeeshan: whether holders of the shared community admin code may see requesters' contact details (FBR-a security review M2)" | "FBR-b app ✓ (PR #<n>) … M2 decided 2026-12-21 / re-confirmed 2026-12-22: contact only to named admins"; add the follow-up "For You to-do card for area admins with new requests (not in FBR)" (FBR-plan §7) | status + a decided item still listed as open |
| B4 | `docs/plans/ROADMAP.md`, EVL entry (line ~844) | "uses FBR's form (`jcFeedbackOpen`, \"Request an Event\") … builds after FBR-b" | add: "FBR-b shipped the interface: `jcFeedbackOpen({reason:'event_request', page:'events', topics:[{key,label}], topic})`; the kind picker is a drop-down (7 choices: kinds + Something Else, \"Pick a kind\" first); the organizer question is two radio buttons (`input[name=fbVol]`); Requests rows read the kind name from `tpl_<key>`" | EVL's build needs the shipped markup (its row 2/3 selectors) |
| B5 | `commons/legal/content-privacy.js` line 9 (+ AR twin) and `docs/legal/privacy-policy-draft.md` header | "Version 1.0 · Last updated: 18 December 2026" | Version 1.1 and the publish date, **your call**; and whether `JC_CNS_VERSION` (`api.js`, protected) moves so members are asked again | FBR-b adds feedback contact, request audiences and contact retention to §3, §5, §6 and §8. Pre-launch, so no member has agreed to 1.0 in production yet |
| B6 | `docs/architecture.md` (front end) | no `assets/feedback.js` / `strings/fbr.js` | add both (the shared feedback form; FBR pack) at the `/manifest` closeout | manifest drift |


## Integration status (2026-12-23, PR zgauba/commons#184, branch `integ/fbr-ntb3`; Zeeshan approved all items 2026-12-23)

| # | Status |
|---|---|
| S1 | Applied (#184): E81 failure message reworded. |
| S2 | Done earlier (the manifest already carries FBR-a); no edit. |
| B1 | Applied (#184): `fb_kind`, `fb_placeholder`, `fb_disclosure` deleted, EN + AR. Grep: nothing reads them. |
| B2 | Applied (#184): `adm_ad_can_cats` EN + AR. The AR uses «المنظمين» without a shadda, the file's own spelling (10 uses, 0 with a shadda). Help → Organizers → Programme roles renders the same key (`["say", "adm_ad_can_cats"]`), so it follows. No test asserted the old text. |
| B3 | Applied (#184): FBR entry marked ✓ done 2026-12-22 (#181); follow-up added. |
| B4 | **Not applied here.** Moves to the EVL lane's closeout (the EVL ROADMAP entry belongs to that lane). |
| B5 | **Not applied (stopped).** Moving `JC_CNS_VERSION` needs a database change: `jc_consent_record` rejects any version not in `jc_legal_versions` (`BAD_VERSION`), and the server-side gate (`jc_private.consent_current`, `jc_join_v2` and friends) requires the newest row with `published <= today`. Needed: a migration inserting `('join', '2026-12-23')` and `('home_location', '2026-12-23')`, shipped together with the `api.js` constant (never the constant alone: every sign-up would fail; a row dated today before the app ships locks members out with CONSENT_REQUIRED). Policy 1.1 and its date were left alone too so the pages and the constant stay in step. |
| B6 | Applied (#184): `feedback.js` + `strings/fbr.js` added to the FRONTEND layer; LAST VERIFIED unchanged. |
