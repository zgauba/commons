# HCL — Halloween leftovers cleanup — contract
Status: proposed
Plan: /plan-change in session, 2026-12-11 (Zeeshan chose "Accept 404s, clean up": zgauba.github.io is private, so the
old Halloween site, /jubail/ and zgauba.github.io/commons/ links stay dead; remove what only served them).

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | No Commons page loads the github.io redirect script any more (`assets/canonical.js` is deleted and no page names it), and every page still opens: the full e2e suite passes in CI | `grep -rn 'canonical.js\|jcCanonicalUrl\|github.io' commons/` finds nothing; CI e2e + e2e-webkit green | |
| 1b | The dead-link comment in `commons/admin/admin.js` is gone: the Halloween questions comment (line 136) no longer points at the old site's path `jubail-halloween/` | `grep -n 'jubail-halloween' commons/admin/admin.js` finds nothing | |
| 2 | Live: Jubail's community settings no longer carry the unused `halloween_archive` link, and every other link and setting of every community is unchanged | SQL slice s46 (no community has the key after the migration); live query of `links` and `modules` for every community before and after the apply, compared | |
| 3 | The landing footer still shows no Halloween link, and the clickjacking headers on every page are unchanged | landing.spec "footer has no Halloween 2026 link" passes; `commons/_headers` rules unchanged (only its comment) and `curl -sI https://commons.ae/admin/` still sends `frame-ancestors 'none'` after deploy (Post-merge) | |
| 4 | The roadmap shows AM-1 done and the R7 Halloween item rewritten to Zeeshan's decision (old links stay dead; what's left is deleting the `jh_` rows in SignalPost) | docs/plans/ROADMAP.md diff | |
