# MK-WA — shared changes (for Zeeshan's review)

Changes to protected files (docs/plans/PARALLEL-lanes.md) that MK-WA-b needs but does **not** apply, because lanes
are running. MK-WA-b works without them: Marketplace uses the new shared helpers in `commons/assets/blocks.js`
(not protected); Organizer Tools keeps its own copies until these are applied. None changes what anyone sees.
Line numbers are `commons/admin/admin.js` on main at febe242.

## S1 — Organizer Tools' settings row uses the shared one
File `commons/admin/admin.js`, lines 553–558. Before:
```js
var CHEVRON = '<svg class="chev" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
  '<path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function setRow(id, title, desc, hot){
  return '<li><button class="setrow' + (hot ? ' hot' : '') + '" type="button" id="' + id + '"><span><b>' + esc(title) + '</b>' +
    '<small>' + esc(desc) + '</small></span>' + CHEVRON + '</button></li>';
}
```
After:
```js
function setRow(id, title, desc, hot){ return jcSetRowHtml(id, title, desc, hot); }
```
Why: one settings row (design.md "Settings rows"); `jcSetRowHtml` + `JC_CHEVRON` in blocks.js build the same markup.
Proof: `admin*.spec.js` unchanged and green.

## S2 — Organizer Tools → Pets group screen uses the shared group-link screen
### S2a: the screen
File `commons/admin/admin.js`, lines 625–643 (inside `petsgroup`). Before:
```js
    var link = typeof pa.link === "string" ? pa.link : "";
    el("view").innerHTML = html +
      '<h2 class="group">' + esc(jcT("pa_wa_what_h")) + '</h2><p class="desc">' + esc(jcT("pa_wa_what")) + '</p>' +
      '<h2 class="group">' + esc(jcT("pa_wa_how_h")) + '</h2><ol class="helplist" id="paHow">' +
        [1, 2, 3, 4, 5].map(function(i){ return '<li>' + esc(jcT("pa_wa_how_" + i)) + '</li>'; }).join("") + '</ol>' +
        '<p class="help">' + esc(jcT("pa_wa_how_admin")) + '</p>' +
      '<h2 class="group">' + esc(jcT("pa_wa_who_h")) + '</h2><p class="desc">' + esc(jcT("pa_wa_who")) + '</p>' +
      '<div class="panel" id="paGroup"><label class="field"><span>' + esc(jcT("pa_group_link")) + '</span>' +
        '<input type="text" id="paLink" inputmode="url" autocomplete="off" maxlength="200" dir="ltr" ' +
        'placeholder="https://chat.whatsapp.com/…" value="' + esc(link) + '"></label>' +
        (pa.link === undefined ? '<p class="help">' + esc(jcT(pa.linkErr === "MODULE_OFF" ? "pa_group_unknown" : "pa_group_unread")) + '</p>' : '') +
        '<div class="row"><button class="btn" type="button" id="paLinkSave">' + esc(jcT("pa_group_save")) + '</button>' +
        (link ? '<button class="btn ghost" type="button" id="paLinkClear">' + esc(jcT("pa_group_clear")) + '</button>' : '') + '</div>' +
        (jcWaGroupOk(link) ? '<a class="btn ghost" id="paLinkTest" target="_blank" rel="noopener noreferrer">' + esc(jcT("pa_wa_test")) + '</a>' : '') +
      '</div>';
    var t = el("paLinkTest");
    if (t) t.setAttribute("href", link);                  /* an attribute, never markup (as the residents' button) */
    on("paLinkSave", function(){ petsLinkSave(el("paLink").value, "paLinkSave"); });
    on("paLinkClear", function(){ if (window.confirm(jcT("pa_group_clear_q"))) petsLinkSave("", "paLinkClear"); });
```
After:
```js
    var o = { id: "pa", link: pa.link, unreadKey: pa.linkErr === "MODULE_OFF" ? "pa_group_unknown" : "pa_group_unread",
              whatKey: "pa_wa_what", how1Key: "pa_wa_how_1", whoKey: "pa_wa_who" };
    el("view").innerHTML = html + jcGroupLinkHtml(o);
    jcGroupLinkWire(o, petsLinkSave);
```
### S2b: the checks in `petsLinkSave`
File `commons/admin/admin.js`, lines 2071–2080. Before:
```js
  if (paBusy) return;
  v = String(v || "").trim();
  /* an empty Save never clears blind (both reviews M1): the link unreadable or none set → ask for one; a link set →
     the same question as Remove */
  if (!v && btn === "paLinkSave") {
    if (!pa || pa.err || !pa.link) return jcShowErrFor("pa_err_", "NEED_LINK");
    if (!window.confirm(jcT("pa_group_clear_q"))) return;
  }
  /* the server's rule, said before sending; BAD_LINK has its own words here (the shared one means an invite link) */
  if (v && !jcWaGroupOk(v)) return jcShowErrFor("pa_err_", "BAD_LINK");
```
After:
```js
  var c = jcGroupLinkCheck(v, btn === "paLinkSave", !!(pa && !pa.err && pa.link));
  if (!c) return;
  if (c.err) return jcShowErrFor("pa_err_", c.err);
  v = c.v;
```
Why: the same screen in two modules (design.md "WhatsApp group link screen": never a copy in a module). The ids
(`paHow`, `paGroup`, `paLink`, `paLinkSave`, `paLinkClear`, `paLinkTest`) and every text stay the same.
Proof: `admin-pets.spec.js` group tests unchanged and green.

## S3 — the share block's full-width buttons move to app.css
- `commons/pets/pets.css` line 7, before: `.share .btn{flex:1 1 auto}` → after: (line deleted)
- `commons/marketplace/marketplace.css`, before:
  ```css
  /* MK-WA-b: the share block's buttons each take the full width, as a missing pet's on Pets (pets.css .share; the shared
     rule moving to app.css is MK-WA-shared-changes S3) */
  #mkShare .acts .btn{flex-basis:100%}
  ```
  → after: (those 3 lines deleted)
- `commons/assets/app.css`, a new line after line 319 (the end of the `.wamsg` rule, lines 318–319): `.wamsg ~ .acts .btn{flex:1 1 100%}`

Why: the shared WhatsApp share block looks the same in every module without each module styling it.
Proof: side-by-side screenshots of the Pets and Marketplace share blocks unchanged; design-guard green.
