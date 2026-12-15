# MK-WA — shared changes (for Zeeshan's review)

Changes to protected files (docs/plans/PARALLEL-lanes.md) that MK-WA-b needs but does **not** apply, because lanes
are running. MK-WA-b works without them: Marketplace uses the new shared helpers in `commons/assets/blocks.js`
(not protected); Organizer Tools keeps its own copies until these are applied. None changes what anyone sees.

## S1 — Organizer Tools' settings row uses the shared one
- File: `commons/admin/admin.js` ~553–558.
- Before: `var CHEVRON = '<svg class="chev" …'` and `function setRow(id, title, desc, hot){ return '<li><button class="setrow' … CHEVRON … }`
- After: delete `CHEVRON`; `function setRow(id, title, desc, hot){ return jcSetRowHtml(id, title, desc, hot); }`.
- Why: one settings row (design.md "Settings rows"); MK-WA-b added `jcSetRowHtml` + `JC_CHEVRON` to blocks.js with the same markup.
- Proof: `admin*.spec.js` unchanged and green (ids, text and chevron identical).

## S2 — Organizer Tools → Pets group screen uses the shared group-link screen
- File: `commons/admin/admin.js` `petsgroup` view (~626–643) and `petsLinkSave` (~2070–2078).
- Before: the inline what / how / who + panel markup, the Test link attribute, the Save / Remove wiring, and the trim + NEED_LINK + confirm + BAD_LINK checks.
- After: `el("view").innerHTML = html + jcGroupLinkHtml(o); jcGroupLinkWire(o, petsLinkSave);` with
  `o = { id: "pa", link: pa.link, unreadKey: pa.linkErr === "MODULE_OFF" ? "pa_group_unknown" : "pa_group_unread", whatKey: "pa_wa_what", how1Key: "pa_wa_how_1", whoKey: "pa_wa_who" }`;
  `petsLinkSave` starts with `var c = jcGroupLinkCheck(v, btn === "paLinkSave", !!(pa && !pa.err && pa.link)); if (!c) return; if (c.err) return jcShowErrFor("pa_err_", c.err); v = c.v;`.
- Why: the same screen in two modules (design.md "WhatsApp group link screen": never a copy in a module).
- Proof: `admin-pets.spec.js` group tests unchanged and green (ids `paHow`, `paGroup`, `paLink`, `paLinkSave`, `paLinkClear`, `paLinkTest` kept).

## S3 — the share block's full-width buttons move to app.css
- Files: `commons/pets/pets.css` `.share .btn{flex:1 1 auto}` and `commons/marketplace/marketplace.css` `#mkShare .acts .btn{flex-basis:100%}` → one rule in `commons/assets/app.css` next to `.wamsg`, e.g. `.wamsg + .acts .btn{flex:1 1 100%}`.
- Why: the shared WhatsApp share block should look the same in every module without each module styling it.
- Proof: side-by-side screenshots of the Pets and Marketplace share blocks unchanged; design-guard green.
