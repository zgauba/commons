# HLP — shared changes awaiting Zeeshan's review

Lane HLP (Help site) touched **no protected file** on its branch. These edits to protected or shared lines are needed
to link the app to the Help site. They are written as one patch, `docs/plans/HLP-shared-changes.patch`, which
`git apply --check` accepts on this branch. Apply at integration (`git apply docs/plans/HLP-shared-changes.patch`),
one lane at a time, then run `tests/e2e/specs/hlp-links.spec.js` (it is inside the patch).

| # | File | Before → after | Why | Proving test |
|---|---|---|---|---|
| S1 | `commons/assets/api.js`, `jcFooter` | the legal links line ends `…<a id="ftTerms" …>Terms of Use</a></div>` → the same line continues ` · <a id="ftHelp" href="<root>help/">Help</a></div>` | ROADMAP: the Help site is reachable from the app; one tap from every page | `hlp-links.spec.js` "footer" (module page EN, module page AR, a Help page) |
| S2 | `commons/assets/nav.js`, `jcHelpOpen` | adds the map `JC_HELP_PAGE` (13 keys → Help page and section) and, under each "?" panel's list, a ghost button **More Help** linking to it; nothing else in the function changes | ROADMAP: "In-app '?' panels link to the matching page" | `hlp-links.spec.js` "each of the 13 panels" (EN + AR, page loads, section id exists) |
| S3 | `commons/assets/strings/hlp.js` (new file) + one `<script>` line after `strings/cns.js` in each of the 28 pages that load the packs | adds `hlp_help` "Help" and `hlp_more` "More Help", EN + AR | the two labels S1 and S2 show on every page | `strings-parity.spec.js` (every EN key has an AR twin), `button-case.spec.js`, `hlp-links.spec.js` |
| S4 | `docs/plans/ROADMAP.md`, R7 "Help site" entry (after merge) | mark ✅ DONE with the PR number; list the 14 pages | the plan of record | none (doc) |
| S5 | `docs/architecture.md` (after merge) | one line in the Commons app section: `/help/` (static, EN + AR, text in `commons/help/content*.js`, hides pages of modules that are off via anonymous `jc_config_get`, fails open) | the Stack Manifest lists every page | none (doc) |

Checked 2026-12-19 on a throwaway copy of this branch with the patch applied: `hlp-links.spec.js`, `hlp-help.spec.js`, `strings-parity.spec.js`, `button-case.spec.js`, `leg-pages.spec.js` all pass (81 tests), `repo-rules` and `design-guard` OK.
