/* Shared page pieces (DS-3b, docs/design.md §3–4): markup for the photo card, the hero header, the facts list and the
   dated-entry list. Styles live in app.css. Each returns a string for innerHTML; the page wires its own clicks.
   Text arguments are escaped here; arguments named *Html / attrs are trusted markup the caller has escaped.
   Needs api.js (esc). */

/* A text line under a card or hero name. cls: extra class; auto: typed text (dir="auto"). */
function jcMetaHtml(text, cls, auto){
  return '<span class="meta' + (cls ? " " + cls : "") + '"' + (auto ? ' dir="auto"' : '') + '>' + esc(text) + '</span>';
}

/* Photo card for a .ptgrid list: the whole card is one button.
   o: { liAttrs, btnAttrs — trusted attribute strings ('data-pet="…"'); missing — red border; photoHtml; name;
        nameChipHtml — a label beside the name (it goes under a name too long to share the line); none: the name alone;
        linesHtml — array of lines under the name (jcMetaHtml / a .head chip row), falsy entries skipped } */
function jcCardHtml(o){
  var name = '<b dir="auto">' + esc(o.name) + '</b>';
  return '<li' + (o.missing ? ' class="missing"' : '') + (o.liAttrs ? ' ' + o.liAttrs : '') + '>' +
    '<button class="ptcard" type="button"' + (o.btnAttrs ? ' ' + o.btnAttrs : '') + '>' + (o.photoHtml || '') +
    '<span class="ptbody">' + (o.nameChipHtml ? '<span class="ptname">' + name + o.nameChipHtml + '</span>' : name) + (o.linesHtml || []).filter(Boolean).join("") +
    '</span></button></li>';
}

/* Date tile (design.md "Date tile"): month over day, for a community date "YYYY-MM-DD" (jcDateOf). For the eye only: the
   screen always writes the full date beside it too, so a screen reader skips the tile. */
function jcDateTileHtml(d){
  return '<span class="jctile datetile" aria-hidden="true"><span class="mon">' + esc(jcDayText(d, { weekday: undefined, day: undefined })) +
    '</span><span class="day">' + Number(d.slice(8)) + '</span></span>';
}

/* Hero header on a thing's own page: photo beside the name.
   o: { photoHtml; name; afterNameHtml — e.g. an Admin button; meta — the "Kind · Status" line; chipsHtml } */
function jcHeroHtml(o){
  return '<div class="pthero">' + (o.photoHtml || '') + '<div class="ptwho"><div class="evtitle"><h1 dir="auto">' + esc(o.name) + '</h1>' +
    (o.afterNameHtml || '') + '</div>' + (o.meta ? '<p class="meta">' + esc(o.meta) + '</p>' : '') +
    (o.chipsHtml ? '<div class="head">' + o.chipsHtml + '</div>' : '') + '</div></div>';
}

/* The red "missing" box above a thing's tabs (design.md §4 state boxes): bold text, then optional trusted markup
   (a note line, an .acts row). id: on the box */
function jcAlarmHtml(id, text, bodyHtml){
  return '<div class="alarm" id="' + esc(id) + '"><b>' + esc(text) + '</b>' + (bodyHtml || '') + '</div>';
}

/* Choice pills (design.md §5): fieldset > legend + .opts > button[aria-pressed]. Text arguments are escaped here.
   o: { id — on the fieldset; legend; items — [{ value, text }]; pressed — the pressed value;
        attr — the attribute that carries each value, trusted (it may start with fixed attributes: 'data-pill="sex" data-v');
        idPrefix — each button gets id="<idPrefix><value>"; off — ' disabled' or '';
        afterHtml — trusted markup inside the fieldset after the pills (a dependent field) } */
function jcPillsHtml(o){
  return '<fieldset' + (o.id ? ' id="' + esc(o.id) + '"' : '') + '><legend>' + esc(o.legend) + '</legend><div class="opts">' +
    o.items.map(function(it){
      return '<button type="button"' + (o.idPrefix ? ' id="' + esc(o.idPrefix + it.value) + '"' : '') + ' ' + o.attr + '="' + esc(it.value) + '"' +
        ' aria-pressed="' + (it.value === o.pressed) + '"' + (o.off || '') + '>' + esc(it.text) + '</button>';
    }).join("") + '</div>' + (o.afterHtml || '') + '</fieldset>';
}

/* Facts: label → value pairs ([[label, value], …], both text) as dl.facts; id optional */
function jcFactsHtml(pairs, id){
  return '<dl class="facts"' + (id ? ' id="' + esc(id) + '"' : '') + '>' + pairs.map(function(f){
    return '<dt>' + esc(f[0]) + '</dt><dd dir="auto">' + esc(f[1]) + '</dd>';
  }).join("") + '</dl>';
}

/* Dated-entry list (sightings, care log, activity): a group label, then one card per entry, newest first as given.
   o: { heading — none: no label (a tab whose name it would repeat, D1); id — on the list, or on the empty line;
        items — [{ meta: "when · by me" text, bodyHtml, liAttrs — trusted attributes on the li }];
        empty — text shown instead of the list (omit: nothing at all when empty, not even the heading);
        emptyAttrs — trusted attributes on the empty line; afterHtml — under the list (e.g. how long entries are kept) } */
function jcEntriesHtml(o){
  var h = o.heading ? '<h2 class="group">' + esc(o.heading) + '</h2>' : '', id = o.id ? ' id="' + esc(o.id) + '"' : '';
  if (!o.items.length) return o.empty == null ? '' : h + '<p class="help"' + id + (o.emptyAttrs ? ' ' + o.emptyAttrs : '') + '>' + esc(o.empty) + '</p>';
  return h + '<ul class="bklist"' + id + '>' + o.items.map(function(it){
    return '<li' + (it.liAttrs ? ' ' + it.liAttrs : '') + '><div class="meta">' + esc(it.meta) + '</div>' + (it.bodyHtml || '') + '</li>';
  }).join("") + '</ul>' + (o.afterHtml || '');
}

/* The WhatsApp share block (design.md §5; Pets, Cats reports, Events Share — promoted on its 3rd use, WSH): the message
   in a dashed box, "Tell the … Group" (copy the message, then the group opens — WhatsApp group links can't carry a
   message; only with a group invite link, jcWaGroupOk) and "Send …" (WhatsApp's own chat list, wa.me).
   o: { id — prefix: <id>WaText / <id>WaGroup / <id>WaAny; text; group — a checked invite link or null;
        groupKey, anyKey, groupHelpKey — string keys }. Links are set as attributes by jcWaShareWire, never markup. */
function jcWaShareHtml(o){
  return '<p class="wamsg" id="' + esc(o.id) + 'WaText" dir="auto">' + esc(o.text) + '</p>' +
    '<div class="acts">' + (o.group ? '<a class="btn" id="' + esc(o.id) + 'WaGroup" target="_blank" rel="noopener noreferrer">' + esc(jcT(o.groupKey)) + '</a>' : '') +
    '<a class="btn ghost" id="' + esc(o.id) + 'WaAny" target="_blank" rel="noopener noreferrer">' + esc(jcT(o.anyKey)) + '</a></div>' +
    (o.group && o.groupHelpKey ? '<p class="help">' + esc(jcT(o.groupHelpKey)) + '</p>' : '');
}
/* done / fail: what the page says after the copy (Pets: "Message copied. Paste it into the group.") */
function jcWaShareWire(o, done, fail){
  document.getElementById(o.id + "WaAny").setAttribute("href", "https://wa.me/?text=" + encodeURIComponent(o.text));
  var g = o.group && document.getElementById(o.id + "WaGroup");
  if (!g) return;
  g.setAttribute("href", o.group);
  g.addEventListener("click", function(){
    try { navigator.clipboard.writeText(o.text).then(done, fail); } catch(e){ fail(); }
  });
}

/* The line that folds a list (design.md "Tap-to-open line"): Events' kinds and past events, a court's Earlier today.
   html: trusted markup. opts: { cls, open, lineId } */
function jcFoldHtml(id, label, html, opts){
  opts = opts || {};
  return '<details class="more fold' + (opts.cls ? ' ' + opts.cls : '') + '" id="' + id + '"' + (opts.open ? ' open' : '') + '><summary' +
    (opts.lineId ? ' id="' + opts.lineId + '" tabindex="0"' : '') + '>' + esc(label) + JC_CHEVRON + '</summary>' + html + '</details>';
}
/* A settings row that opens its own screen (design.md "Settings rows": ul.setrows > li > button.setrow; Organizer
   Tools' setRow, shared on its 2nd use, MK-WA-b). hot: the line in accent (something needs attention). href: the row is
   a link instead, and its title is something a person typed (My Home's Our Year, RB3-h1). No desc: no second line. */
var JC_CHEVRON = '<svg class="chev" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
  '<path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function jcSetRowHtml(id, title, desc, hot, href){
  var small = desc ? '<small>' + esc(desc) + '</small>' : '';
  if (href) return '<li><a class="setrow" href="' + esc(href) + '"><span><b dir="auto">' + esc(title) + '</b>' + small + '</span>' + JC_CHEVRON + '</a></li>';
  return '<li><button class="setrow' + (hot ? ' hot' : '') + '" type="button" id="' + esc(id) + '"><span><b>' + esc(title) + '</b>' +
    small + '</span>' + JC_CHEVRON + '</button></li>';
}

/* The explainer box's rows (design.md "Explainer box": the Commons home's "What You Can Do Here", shared on its 2nd use
   by the Events list's Kinds of Events, EVL). Goes inside div.explain. rows: [{ icon, b (bold lead), t (the rest),
   attr: { name: value }, chipHtml: a label after the text, already escaped, optional }]. opts: { tap — each row is a button.xrow with an end-side chevron (div.explain.tap);
   foot — markup for the line under the rows, already escaped }. */
function jcExplainHtml(rows, opts){
  opts = opts || {};
  return '<ul>' + rows.map(function(r){
    var attrs = Object.keys(r.attr || {}).map(function(k){ return ' ' + k + '="' + esc(r.attr[k]) + '"'; }).join("");
    var inner = jcIcon(r.icon, 20) + '<div><b>' + esc(r.b) + '</b> <span>' + esc(r.t) + '</span>' +
      (r.chipHtml ? ' ' + r.chipHtml : '') + '</div>';
    return opts.tap ? '<li><button type="button" class="xrow"' + attrs + '>' + inner + JC_CHEVRON + '</button></li>'
                    : '<li' + attrs + '>' + inner + '</li>';
  }).join("") + '</ul>' + (opts.foot || "");
}

/* docs/plans/FRM-c-contract.md
   The one-time intro under a module's heading: heading, three rows, a Help link, Got It. Seen = Got It tapped, kept
   on this phone as jc_intro_<key> (in memory too when storage is refused). Nothing goes to the server. Draws nothing
   (and marks nothing) when signed out / no community, while a re-consent prompt is open (<html data-jc-prompt>, RCN),
   or when its strings are missing. rows: the {b} / {t} of each row's line, string keys;
   homes: true = a row about finding homes, left out where the community doesn't show them (jcIntroHtml's noHomes). */
var JC_INTRO = {
  events:      { help: "events",      rows: [{ t: "ev_tab_signup" }, {}, { b: "fbr_reason_event_request" }] },
  bookings:    { help: "courts",      rows: [{}, { b: "bk_times" }, { t: "bk_tab_mine" }] },
  marketplace: { help: "marketplace", rows: [{}, { b: "mk_wa" }, { b: "mk_post" }] },
  borrow:      { help: "borrow",      rows: [{ b: "mk_b_ask" }, { b: "mk_b_post" }, {}] },
  pets:        { help: "pets",        rows: [{ b: "pt_miss" }, {}, { t: "pt_tab_mine", b: "pt_add" }] },
  cats:        { help: "catpub",      rows: [{ b: "ca_rp_cta" }, { t: "ca_tab_protocols" }, {}] },
  community:   { help: "community",   rows: [{ b: "cm_parcel", homes: true }, { t: "cm_tab_homes", b: "cm_tab_map", homes: true }, { t: "cm_tab_places" }] }
};
var JC_INTRO_MEM = {};
function jcIntroSeen(k){
  if (JC_INTRO_MEM[k]) return true;
  try { return localStorage.getItem("jc_intro_" + k) === "1"; } catch (e) { return false; }
}
function jcIntroHtml(k, noHomes){
  var c = JC_INTRO[k];
  if (!c || !JC_ME || !JC_ME.community || document.documentElement.hasAttribute("data-jc-prompt") || jcIntroSeen(k)) return "";
  if (jcT("frm_in_h") === "frm_in_h" || jcT("frm_in_" + k + "_1b") === "frm_in_" + k + "_1b") return "";
  var m = jcModTitle(k), id = "jcIntro_" + k;
  var rows = c.rows.map(function(r, i){
    var v = { b: r.b ? jcT(r.b) : "", t: r.t ? jcT(r.t) : "" }, n = "frm_in_" + k + "_" + (i + 1);
    return { icon: k, b: jcT(n + "b"), t: jcFmt(n + "t", v), off: noHomes && r.homes };
  }).filter(function(r){ return !r.off; });
  return '<section class="explain intro" id="' + id + '" data-intro="' + esc(k) + '" aria-labelledby="' + id + 'H">' +
    '<h2 id="' + id + 'H" dir="auto">' + esc(jcFmt("frm_in_h", { m: m })) + '</h2>' + jcExplainHtml(rows, { foot:
      '<p class="foot"><a data-intro-help href="' + esc(jcHelpUrl(c.help)) + '">' + esc(jcFmt("frm_in_help", { m: m })) + '</a></p>' }) +
    '<div class="row"><button class="btn ghost" type="button" data-intro-done="' + esc(k) + '">' + esc(jcT("frm_in_ok")) + '</button></div></section>';
}
document.addEventListener("click", function(e){
  var b = e.target && e.target.closest && e.target.closest("[data-intro-done]");
  if (!b || document.documentElement.hasAttribute("data-jc-prompt")) return;   /* a prompt opened after the draw: nothing is written (code review M1) */
  var k = b.getAttribute("data-intro-done"), box = b.closest(".intro"), h = document.querySelector("#view h1.modh");
  JC_INTRO_MEM[k] = true;
  try { localStorage.setItem("jc_intro_" + k, "1"); } catch (err) {}
  if (box) box.parentNode.removeChild(box);
  if (h) { h.setAttribute("tabindex", "-1"); h.focus(); }
});

/* A module's WhatsApp group link screen, in plain words (Organizer Tools → Pets OT-3; Marketplace → Reports MK-WA-b,
   extracted on its 2nd use): what it does, how to get the link, who sees it, then the link field with Save / Remove /
   Test It. o: { id — prefix: <id>How / <id>Group / <id>Link / <id>LinkSave / <id>LinkClear / <id>LinkTest;
   link — the saved link, "" or null = none, undefined = couldn't be read; unreadKey (said when undefined);
   whatKey, how1Key, whoKey — the module's own words }. The generic words are Pets' pa_ keys. The Test link is set as an
   attribute by jcGroupLinkWire, and only for a link that passes jcWaGroupOk. */
function jcGroupLinkHtml(o){
  var link = typeof o.link === "string" ? o.link : "", p = esc(o.id);
  return '<h2 class="group">' + esc(jcT("pa_wa_what_h")) + '</h2><p class="desc">' + esc(jcT(o.whatKey)) + '</p>' +
    '<h2 class="group">' + esc(jcT("pa_wa_how_h")) + '</h2><ol class="helplist" id="' + p + 'How">' +
      [o.how1Key, "pa_wa_how_2", "pa_wa_how_3", "pa_wa_how_4", "pa_wa_how_5"].map(function(k){ return '<li>' + esc(jcT(k)) + '</li>'; }).join("") + '</ol>' +
    '<p class="help">' + esc(jcT("pa_wa_how_admin")) + '</p>' +
    '<h2 class="group">' + esc(jcT("pa_wa_who_h")) + '</h2><p class="desc">' + esc(jcT(o.whoKey)) + '</p>' +
    '<div class="panel" id="' + p + 'Group"><label class="field"><span>' + esc(jcT("pa_group_link")) + '</span>' +
      '<input type="text" id="' + p + 'Link" inputmode="url" autocomplete="off" maxlength="200" dir="ltr" ' +
      'placeholder="https://chat.whatsapp.com/…" value="' + esc(link) + '"></label>' +
      (o.link === undefined ? '<p class="help">' + esc(jcT(o.unreadKey)) + '</p>' : '') +
      '<div class="row"><button class="btn" type="button" id="' + p + 'LinkSave">' + esc(jcT("pa_group_save")) + '</button>' +
      (link ? '<button class="btn ghost" type="button" id="' + p + 'LinkClear">' + esc(jcT("pa_group_clear")) + '</button>' : '') + '</div>' +
      (jcWaGroupOk(link) ? '<a class="btn ghost" id="' + p + 'LinkTest" target="_blank" rel="noopener noreferrer">' + esc(jcT("pa_wa_test")) + '</a>' : '') +
    '</div>';
}
/* save(value, buttonId): Save sends what was typed, Remove (after its question) sends "" */
function jcGroupLinkWire(o, save){
  var t = document.getElementById(o.id + "LinkTest");
  if (t) t.setAttribute("href", o.link);
  jcOn(o.id + "LinkSave", function(){ save(document.getElementById(o.id + "Link").value, o.id + "LinkSave"); });
  jcOn(o.id + "LinkClear", function(){ if (window.confirm(jcT("pa_group_clear_q"))) save("", o.id + "LinkClear"); });
}
/* the typed link checked as the server does, before sending (OT-3 reviews M1: an empty Save never clears blind):
   { v } to send ("" = remove), { err: "NEED_LINK" | "BAD_LINK" } to say (pa_err_ words), or null = the admin said no.
   fromSave: the Save button (not Remove); had: a link is set and was read. */
function jcGroupLinkCheck(v, fromSave, had){
  v = String(v || "").trim();
  if (!v && fromSave) {
    if (!had) return { err: "NEED_LINK" };
    if (!window.confirm(jcT("pa_group_clear_q"))) return null;
  }
  if (v && !jcWaGroupOk(v)) return { err: "BAD_LINK" };
  return { v: v };
}

/* A WhatsApp number as typed → "+<digits>", or null (extracted from Cats "Report a stray", MK on its 2nd use).
   International only (+971 50 …, or 00971 …); spaces, dashes, dots and brackets dropped. */
function jcWaPhone(v){
  var d = String(v || "").replace(/[\s().-]/g, "");
  if (/^00/.test(d)) d = "+" + d.slice(2);
  return /^\+[0-9]{8,15}$/.test(d) ? d : null;
}
/* A WhatsApp chat with one number (Cats Reports, Marketplace): "https://wa.me/<digits>", plus "?text=" and the
   encoded message when one is given; "" when the number isn't 8–15 digits. Set it as an attribute, never markup. */
function jcWaChatHref(num, text){
  var d = typeof num === "string" ? num.replace(/[^0-9]/g, "").replace(/^00/, "") : "";
  if (d.length < 8 || d.length > 15) return "";
  return "https://wa.me/" + d + (text ? "?text=" + encodeURIComponent(text) : "");
}

/* === RB3-j: a screen that is only a message (docs/plans/RB3-j-contract.md) === */
/* An icon in a circle, a heading, one line and what to do next. o: { iconHtml; headHtml — the h1; lineHtml — the line's p;
   bodyHtml — optional }, all trusted markup. Also on /email/, which loads no icons */
function jcPlaceHtml(o){
  return '<div class="jcplace"><span class="placeico" aria-hidden="true">' + o.iconHtml + '</span>' + o.headHtml + o.lineHtml + (o.bodyHtml || '') + '</div>';
}
/* A section that is switched off. key: the section; id: on the line. The rows are what the bottom bar could show, in its
   standard order. Needs icons.js and nav.js */
function jcSectionOffHtml(key, id, cfg, me){
  var scopes = (me && me.admin_scopes) || [];
  var rows = JC_DEST.filter(function(d){ return d.page && d.key !== key && jcDestOk(d.key, me, cfg); }).map(function(d){
    return jcSetRowHtml("", jcModTitle(d.key), jcT("hv2_tile_" + d.key), false, "../" + d.path);
  });
  return jcPlaceHtml({ iconHtml: jcIcon(key, 40),
    headHtml: '<h1 class="modh" dir="auto">' + esc(jcModTitle(key)) + '</h1>',
    lineHtml: '<p id="' + esc(id) + '">' + esc(jcT("off_line")) + '</p>',
    bodyHtml: (rows.length ? '<p class="placeopen">' + esc(jcT("off_open")) + '</p><ul class="setrows">' + rows.join("") + '</ul>' : '') +
      /* who may switch sections: community admins (jc_admin_module_set); the server checks again */
      (Array.isArray(scopes) && scopes.indexOf("community") >= 0
        ? '<p id="offAdmin">' + esc(jcFmt("off_admin", { t: jcT("adm_title"), m: jcT("adm_md_title") })) + '</p>' +
          '<a class="btn wide" id="offModules" href="../admin/?open=modules">' + esc(jcT("off_admin_btn")) + '</a>' : '') +
      '<a class="btn ghost wide" id="offHome" href="../">' + esc(jcT("ahs_back_home")) + '</a>' });
}
/* Draws it. When the server refused a section the page's settings still call on, they are corrected first and the page
   repainted, so neither the rows nor the bottom bar lead back into it */
function jcSectionOff(key, id, cfg, me, paint){
  if (jcModuleOn(cfg, key)) { cfg.modules[key].enabled = false; paint(); }
  el("view").innerHTML = jcSectionOffHtml(key, id, cfg, me);
}
/* === end RB3-j === */
