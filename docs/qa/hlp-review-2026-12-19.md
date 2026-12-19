# HLP (Help site) review, 2026-12-19

Reviewer: code-reviewer agent, head 1a59e4f. Verdict: APPROVE, 0 critical / 0 high.

| Sev | Finding | Disposition |
|---|---|---|
| Medium | `aria-busy` stayed set if the config read hung past the 3 s fail-open (`help.js`) | Fixed: attribute removed inside `go()` |
| Medium | No test for the 3 s timeout fail-open, hash scroll, or escaping | Accepted as follow-up; the HTTP 500 fail-open path is tested and the logic is guarded by `done` |
| Low | Language toggle before the config answers renders the unfiltered list once | Accepted: harmless, re-rendered by `go()` |
| Low | Hash scroll runs once | Accepted: browser handles same-page hash links natively |
| Low | AR picture text not asserted inside its highlight rect | Accepted: screenshots checked by eye in `docs/qa/hlp/` |
| Low | "Admin code lasts 60 days" is a sliding window since last use | Accepted: matches the app's own string `adm_lock_help` |

Checked clean: escaping in `rich()` and the search box; RTL `text-anchor="start"` logic; 12 of 12 spot-checked factual claims match the app's strings or migrations (household 4, 60 days, 3-day / 24-hour links, 280-char note, 30-minute pause, 90-day listings, and others).
