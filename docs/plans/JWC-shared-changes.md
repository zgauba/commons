# JWC — shared changes (lane rule: `docs/plans/PARALLEL-lanes.md`)
Status: proposed 2026-12-15, for Zeeshan to review; applied at integration. Nothing below is applied on the branch: the
branch works through additions inside `JWC lane` blocks, and each entry folds a block into the existing code.

## A1 — `commons/assets/api.js`: `jcCommunity()` remembers the community in localStorage
The branch adds a second `function jcCommunity()` in a `/* JWC lane start */ … /* JWC lane end */` block right after
the original (the later declaration wins). At integration, replace the original and delete the block.

Before (the comment above it and the function):
```js
/* ?community=<slug> selects another community for this tab (the e2e smoke-test
   community). Harmless by design: …
function jcCommunity(){
  var q = new URLSearchParams(location.search).get("community");
  try {
    if (q && /^[a-z][a-z0-9-]{1,30}$/.test(q)) sessionStorage.setItem("jc_community", q);
    return sessionStorage.getItem("jc_community") || "jubail";
  } catch(e){ return (q && /^[a-z][a-z0-9-]{1,30}$/.test(q)) ? q : "jubail"; }
}
```
After: the first comment line reads "selects another community for this browser (localStorage, JWC: new tabs and the
saved app keep it)"; the function body is the block's body (`localStorage` first, then a pre-change tab's
`sessionStorage`, then `"jubail"`); the JWC block is removed.
Why: incident 2026-11-17 (a new tab / the saved app fell back to Jubail). Proof: `account.spec.js` "JWC remembered
community".

## L1 — `commons/assets/landing.js`: "Opens Soon" inside `renderPicker`
The branch wraps `renderPicker` in a JWC block at the end of the file (post-draw DOM swap). At integration fold it in:

| Where (by text) | Before | After |
|---|---|---|
| top-level vars after `var configFailed = false;` | — | `var joinOpen = {}, joinAsked = false;` + the `jwcReadOpen` function (renamed `loadJoinOpen`) |
| `renderPicker()` `'<a class="go ghost" href="account/' + q + '&amp;view=join">' + esc(jcT("community_join")) + '</a>' +` | the Join link always | `(joinOpen[id] === false ? '<span class="chip jwcsoon">' + esc(jcT("jwc_opens_soon")) + '</span>' : '<a class="go ghost" …Join…</a>') +` |
| `renderPicker()` card end `'</div></div>';` | — | `(joinOpen[id] === false ? '<p class="help jwcnote">' + esc(jcT("jwc_opens_soon_note")) + '</p>' : '') + '</div>';` |
| `renderPicker()` first line | — | `if (!joinAsked) loadJoinOpen();` |
| boot, right after `if (!hasStoredSession()) setMode("picker");` | — | nothing extra: with the logic inside `renderPicker`, the first paint asks (code review C1; the branch's block asks at its end when the picker already drew) |
| end of file | the JWC block | removed |

Why: R7 "While Jubail has no join code, its Join button says the community opens soon". Proof: `landing.spec.js`
"JWC opens soon" (en, ar, failed read); `home-v2.spec.js` HV2c reads test (a member's hub makes no `jc_join_open` call).

## T1 — `tests/e2e/specs/stub.js` and `tests/sql/00_grants.test.sql`
Additions only, in JWC blocks: the default `jc_join_open: () => ok(true)` handler, and `jc_join_open` appended to the
anon and authenticated expected lists at the top of the `do` body. At integration: move `'jc_join_open'` into
`v_anon_expected` (`array['jc_config_get', 'jc_health', 'jc_hit', 'jc_join_open']`) and into `v_auth_expected` under a
`-- JWC` line, move the stub line out of its markers, and delete the blocks.

## Not shared, for the record
- `commons/assets/strings/jwc.js` is a new JWC-owned pack, loaded by every page after `strings/hv2.js` (one new
  `<script>` line in each of the 10 `index.html` files; none is protected).
- `commons/assets/home.css`: two new rules at the end (`.community .acts .jwcsoon`, `.community .jwcnote`).
- Migration version `20261215210000` and slice `s57` were picked by this lane: check them against the other lanes'
  at integration (versions must be unique across lanes).
