# INTEG fbr-ntb3 — contract
Status: agreed 2026-12-23 (Zeeshan approved every item of `docs/plans/FBR-shared-changes.md` and `docs/plans/NTB3-shared-changes.md`, 2026-12-23: "go with 1.1 and move the consent version but be mindful of the sequencing risk").
Scope: the approved edits to existing lines of protected files, applied in one integration PR. No new behaviour. No database change, no migration.
Stopped by rule: B5 (privacy 1.1 + `JC_CNS_VERSION`) — moving the constant needs a `jc_legal_versions` row (a migration), so by the brief none of B5 is applied; the PR reports what is needed.
Not here: B4 (EVL ROADMAP entry) moves to the EVL lane's closeout.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **FBR S1**: the E81 failure message reads "(the listed ones only, none on jc_event_entries)". Wording only. | `git diff origin/main -- tests/sql/s60_event_pushes.test.sql` shows one changed line, the message string | |
| 2 | **FBR B1**: `fb_kind`, `fb_placeholder`, `fb_disclosure` are gone from `strings.js` (EN + AR); `fb_kind_idea/problem/other` stay; nothing reads the three. | `grep -rnE "\bfb_(kind\|placeholder\|disclosure)\b" commons tests` returns nothing; `strings-parity.spec.js` passes | |
| 3 | **FBR B2**: Admins and Help → Organizers → Programme roles say a Cats coordinator has, in Organizer Tools, only Requests (offers to volunteer), EN + AR (AR spelling «المنظمين» as the file uses). | `grep -n "adm_ad_can_cats:" commons/assets/strings/admin.js`; the Help page reads the same key (`content-organizers.js` lines 44, 154); `cats`, `admin-admins`, `hlf-help`, `hlp-help`, `help` specs pass | |
| 4 | **FBR B3**: the ROADMAP FBR entry says FBR-b ✓ done 2026-12-22 (zgauba/commons#181), no "in progress", and lists the For You to-do card follow-up. | `git diff origin/main -- docs/plans/ROADMAP.md` shows one changed line, the FBR entry | |
| 5 | **FBR B6**: `docs/architecture.md` FRONTEND layer names `assets/feedback.js` and `strings/fbr.js`; LAST VERIFIED unchanged. | `git diff origin/main -- docs/architecture.md` shows one added line and no change to line 7 | |
| 6 | **NTB3 S1**: one `ahsCard` and one `fyCardHtml`; `ntbDismissHtml` and the Dismiss handler kept; NTB3 block gone. | `grep -c "^function ahsCard\|^function fyCardHtml" commons/assets/landing.js` = 2; `grep -n "NTB3 (short" commons/assets/landing.js` empty; `node --check` passes | |
| 7 | **NTB3 strings**: `ahs_fy_s1/s2/s3`, `ahs_fy_open_m`, `ahs_fy_on_m` deleted (EN + AR); `ahs_already`, `ahs_wa_ios` kept. | `grep -rn "ahs_fy_s[123]\|ahs_fy_open_m\|ahs_fy_on_m" commons tests` returns nothing; `grep -c "ahs_already\|ahs_wa_ios" commons/assets/strings/ahs.js` ≥ 2 | |
| 8 | **No regressions**: `ntb-card`, `ntb2`, `ahs-foryou`, `home-v2` pass unchanged; the consent / account / admin / help specs and `strings-parity` pass; the full suite passes in CI. | local `playwright test --project=mobile` run of those specs (test files untouched: `git diff origin/main --stat -- tests/e2e` empty); CI green | |
| 9 | **B5 stop is reported, nothing half-applied**: no change to `JC_CNS_VERSION`, `content-privacy.js` or `privacy-policy-draft.md`; the shared-changes files say why and what is needed. | `git diff origin/main --stat` lists none of the three; `docs/plans/FBR-shared-changes.md` B5 row | |
| 10 | **Shared-changes files** mark each item and name this PR. | `grep -n "Integration status" docs/plans/FBR-shared-changes.md docs/plans/NTB3-shared-changes.md` | |
| 11 | **Help pages** (standing rule): the Cats role text reaches Help via the same key (row 3); Help does not quote the privacy version (no B5). | `grep -rn "Version 1\|18 December" commons/help` returns nothing | |
