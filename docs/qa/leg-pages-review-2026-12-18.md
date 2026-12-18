# LEG pages review, 2026-12-18
Tier: screen logic plus legal text (static pages, no data, no auth). Reviewer: `code-reviewer` (verdict APPROVE, critical 0, high 0).

## Findings and disposition
| Severity | Finding | Disposition |
|---|---|---|
| Medium | Terms intro and Privacy section 7 describe a tick box on the join screen; this PR adds only the "By joining, you agree to…" line (tick box = the legal-pack DB lane) | Text left as Zeeshan's drafts say. Open decision in the PR: merge with or after the tick-box lane, or reword both |
| Medium | Arabic "مشفّرة" (encrypted) for passwords in section 11, English says scrambled | Fixed: "مجزّأة (هاش) لا يمكن عكسها" |
| Low | Join-screen links left the form, losing typed input | Fixed: `target="_blank" rel="noopener"`; spec waits for the popup |
| Low | Section 5 rows with an empty first cell rendered as detached cards | Fixed: they join the card above; spec added |
| Low | Spec checks headings (EN vs draft) plus substrings, not every paragraph | Accepted: the English text was diffed against the drafts by the reviewer (word for word except the intended changes). A heading drift guard stays in the spec |
| Low | Stale comment (backups) and contract placeholder wording | Fixed |
| Low | Drafts edited in this PR (header, Seen marks, Healthchecks, Mac mini backups) | Noted in the PR body |
| Info | Two-column tables render without their column headings | Accepted: the cards read as key / value |

## Screens looked at
`docs/qa/leg/`: privacy and terms, EN and AR, top of page and a mid-page table section, iPhone 13 size (the Chromium mobile project). Side-by-side with the install page frame: same top bar, `h1`, panel cards, ghost buttons.

## Tests
`leg-pages.spec.js` 8/8; with `account`, `strings-parity`, `a11y`, `button-case` 96/96 (Chromium mobile); reviewer also ran leg-pages + strings-parity on WebKit (25 passed, 5 skipped). `design-guard.mjs` OK. Protected files untouched.

## Addendum: Zeeshan's approved fixes (2026-12-18)
- **Tick box:** Terms intro and Privacy section 7 now say "By joining, you agree to…" (EN, AR, both drafts); no "tick" or "asked to confirm" left. The contract records that the wording goes back to the tick-box version when that lane ships.
- **INB gate removed:** `[[GATE: INB]]` markers gone from the privacy draft; the Seen marks are named before INB ships (accepted); the policy merges first.
- **Shared changes L1–L5 applied** (marked approved in `LEG-shared-changes.md`): footer links in `jcFooter` (`api.js`), spacing in `tabbar.css`, ROADMAP launch-checklist row + "built" mark, `architecture.md` pages entry. Footer links proven in `leg-pages.spec.js` on `account/` (EN) and `pets/` (AR).
- **Date:** "Last updated: 18 December 2026" (AR: "آخر تحديث: 18 ديسمبر 2026", Western digits like the rest of the AR text) in both pages and both drafts.
- **Tests (Chromium mobile):** `leg-pages`, `account`, `strings-parity`, `a11y`, `button-case` 99/99; footer specs `feedback`, `landing`, `shell`, `home-v2` 85/85; `design-guard.mjs` OK.
