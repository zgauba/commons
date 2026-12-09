# Commons auto-merge policy: security review, 2026-12-09

Scope: `.claude/auto-merge.json` (new). Reviewer: `security-reviewer` agent, one round. Built from the harness template (`~/.claude/scripts/templates/project/.claude/auto-merge.json`, reviewed in D4-1).

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | High | Kill switch read via `moduleOn()` / `jcModuleOn()` / `m.enabled ===` without `enabled:` or `modules` | Fixed: data_lines `\benabled\b`, `jcModuleOn`, `moduleOn`, `MODULE_OFF`; `nav.js` and `landing.js` denied. `\bcfg\b` not added (on most app lines; would refuse everything) |
| 2 | High | RPC argument / privacy flips (`p_private: false`) on lines without `jc_` | Fixed: data_lines `\bp_[a-z_]+\s*:`, `\brpc\(`, `\bjcDb\b`, `\bstate\.me\b`, `home_label`, `\bprivate\b` |
| 3 | Medium | Meta CSP loosening, remote `<link>`, `<base>`, `<form>` | Fixed: active_lines for each, plus `https?://`, `wss?://`, `new Image` |
| 4 | Medium | Redirects, storage, token handling, DOM sinks | Fixed: active_lines `location.(href\|assign\|replace)`, `window.open`, storage, cookie, `postMessage`, `outerHTML`, `insertAdjacentHTML`, `.src =`, `setAttribute(`; `canonical.js` denied |
| 5 | Low/Med | Test gate weakened via e2e config or skips | Fixed: Playwright configs, `port.js`, `stub.js`, `backends.js` denied; active_lines `.skip(`/`.fixme(`/`.only(`, `test.describe.skip/fixme` |

Proof: `validatePolicy` → ok; each reviewer example line matched by the new patterns (STOP), a plain CSS line passes.
