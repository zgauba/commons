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
        linesHtml — array of lines under the name (jcMetaHtml / a .head chip row), falsy entries skipped } */
function jcCardHtml(o){
  return '<li' + (o.missing ? ' class="missing"' : '') + (o.liAttrs ? ' ' + o.liAttrs : '') + '>' +
    '<button class="ptcard" type="button"' + (o.btnAttrs ? ' ' + o.btnAttrs : '') + '>' + (o.photoHtml || '') +
    '<span class="ptbody"><b dir="auto">' + esc(o.name) + '</b>' + (o.linesHtml || []).filter(Boolean).join("") +
    '</span></button></li>';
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
