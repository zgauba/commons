# RCN-b review — 2026-12-23

Change: the re-consent screen (`account/?view=consent`), the upcoming-change note on the Commons home, the `jcState`
hop (S1) and the hub call (S2), the Help section "When the terms change". Contract `docs/plans/RCN-contract.md` rows 7–14.
Tier: data / auth / PII (consent) → code-reviewer + security-reviewer, both read-only on head `d5cf97b`.

## code-reviewer: 0 critical / 0 high / 1 medium / 2 low (APPROVE)

| # | Finding | Disposition |
|---|---|---|
| M1 | "Delete your account" dead-ends for a member with no home or an unpinned home: `home/?tab=account` drew the claim / pin step, which has no Delete Account | **Fixed.** `home.js` boot: owed terms + `?tab=account` → the My Home view on its Account tab, before the claim / pin routing; the view tolerates no home (`home() \|\| {}`). Tests: `rcn.spec.js` "row 8: delete your account works for a member with no home yet / home not pinned" |
| L1 | `home/?tab=account&invite=<token>` was exempt, so an invite could be accepted while owed | **Fixed.** `jcConsentExempt()` exempts My Home › Account only without `invite`. Test: "row 8: an invite link with tab=account is not a way round the screen" (no `jc_invite_accept*` call) |
| L2 | A malformed `consent` (`needed: "true"`) fails open (no hop) | **Accepted, deliberate.** The value is server-made; failing open matches row 11 (old server, no key → no prompt) |
| Test gap 1 | No test for M1 | Added (above) |
| Test gap 2 | `?view=consent` with nothing owed (agreed in another tab) untested | Added: "row 11: ?view=consent with nothing to agree to … goes on to where they were going" |

## security-reviewer: 0 critical / 0 high / 0 medium / 1 low

| # | Finding | Disposition |
|---|---|---|
| L1 | The My Home exemption needed the trailing slash (`/home` without it would hop back) | **Fixed.** Pattern is now `^home(\/(index\.html)?)?$` |
| Info | Client-side block only; RPCs callable directly | By design (contract: "the block is client-side routing"; server gate stays at join / claim / invite accept) |

Checked clean by security: XSS (every value `esc()`d; `consent.version` only builds a string key; `upcoming.published`
passes `jcIsDate` first), open redirect (`next` always through `jcSafeNext`), consent recorded only when ticked and only
for `JC_CNS_VERSION === consent.version`, Sign out clears memory + push before signing out, no inline script (CSP), no PII
(screens use `a@example.com`).

## Screenshots looked at (390 px, stubbed backend)
- `docs/qa/rcn/consent-vs-name-en.png`, `consent-vs-name-ar.png`: the consent screen beside the SN-2 name screen. Same
  header, title, "Signed in as", panel, filled full-width button, text links under the panel; AR right-to-left with the
  Arabic text and the box's links. The "What's new" line uses `p.help` (faint) inside the panel.
- `docs/qa/rcn/note-vs-rolenote-en.png`, `note-vs-rolenote-ar.png`: the upcoming note directly under an AG-1 role note
  on the Commons home: same card, bold line, filled `.go` button; date "1 January 2099" / "1 يناير 2099"; not in For You.

## Tests (local, Chromium mobile, 2 workers)
- `rcn.spec.js`: 19 passed.
- With the contract's regressions + Help/strings/landing specs (`account`, `cns-consent`, `cgt-gate`, `home-v2` (the
  contract's "hv2.spec.js"), `ahs-signup`, `a11y`, `strings-parity`, `role-notice`, `hlp-help`, `hlp-links`, `help`,
  `button-case`, `home`, `landing`): 354 passed, 0 failed.
- FRM-c interface: `rcn.spec.js` (15 tests at `d5cf97b`) also passed in a throwaway merge with `origin/feat/frm-c` (#196),
  where the stub no longer pre-marks intros seen (`intro: true`): no `.intro` drawn and no `jc_intro_*` key written
  under the prompt. Throwaway worktree removed.
- `bash .claude/verify.sh`: green (repo-rules, design-guard, port test).
- WebKit + full suite: CI on the PR.

## Final round (2026-12-24, head bdd6dc7, after origin/main with FRM-b #194 + FRM-c #196)
- Evaluator round 3: rows 7–14 PASS (row 14's smoke-account step accepted by Zeeshan 2026-12-24, contract line), row 15 DEFERRED (post-merge live check). 280 local passed; CI Chromium 1835 / WebKit 1797 passed, 0 failed.
- code-reviewer on the merged head: 0 findings at any severity (consent hop vs FRM-c intros, FRM-b empty states, merge integrity of api.js / landing.js / home.js / strings checked).

## Merge evidence
TIER: 3
EVALUATOR: READY head=bdd6dc78818a184535e1172c8a97df8a477c10ac contract=56e7799d
CODE-REVIEW: critical=0 high=0 head=bdd6dc78818a184535e1172c8a97df8a477c10ac
