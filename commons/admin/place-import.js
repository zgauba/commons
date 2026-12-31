/* admin/place-import.js: Organizer Tools → Community → Places → Import a File (CMP-d). A .csv or .geojson is read here, on the
   device; the preview shows what would be saved, what is refused and why; Import sends the ready rows to jc_admin_places_import
   (all of them or none) and nothing else. After place-form.js.
   Nothing in a file is trusted: a value is text, drawn through esc() or textContent, never HTML, a formula or a key looked up in
   a plain object; only the server's own columns are read, and each value is checked against its list or its length.
   pl.imp = { name, rows: [{ n: its row in the spreadsheet (the heading is 1) or its feature, v: { column: text }, bad }],
     extra: columns that aren't used, replace, busy, done | undefined } | { err: a word's key, vals } */
var PL_IMP_ROWS = 500, PL_IMP_COLS = 50, PL_IMP_BYTES = 2e6;
var PL_COLS = ["ref", "name_en", "name_ar", "note_en", "note_ar", "group", "kind", "lat", "lng", "status", "source", "evidence", "checked_on"];
var PL_WORDS = ["group", "kind", "status", "source"];

/* text → rows of cells: quotes, "" inside them, commas and line breaks inside them, CRLF. null: a quote is never closed */
function plCsv(text){
  var rows = [[]], cell = "", quoted = false, i = 0, c;
  var head = text.replace(/"[^"]*"/g, "").split(/\r?\n|\r/)[0], sep = [",", ";", "\t"].sort(function(a, b){ return head.split(b).length - head.split(a).length; })[0];
  function end(){ rows[rows.length - 1].push(cell); cell = ""; }
  for (; i < text.length; i++) {
    c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += c; i++; }
      else quoted = false;
    } else if (c === '"' && !cell.trim()) { cell = ""; quoted = true; }
    else if (c === sep) end();
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; end(); rows.push([]); }
    else cell += c;
  }
  if (quoted) return null;
  end();
  return rows;
}
/* also out: NUL and half a character (an unpaired surrogate), which the database refuses */
function plClean(v){
  return String(v).replace(/\r\n?/g, "\n").replace(JC_INFO_REFUSED, "").replace(/\0/g, "")
    .replace(/[\ud800-\udbff][\udc00-\udfff]|[\ud800-\udfff]/g, function(m){ return m.length === 2 ? m : ""; }).trim();
}
/* asked before any row is read: a small file can hold thousands of blank rows and columns */
function plTooMany(rows, cols){
  return rows > PL_IMP_ROWS ? { err: "adm_pl_imp_many", vals: { n: rows, m: PL_IMP_ROWS } } : cols > PL_IMP_COLS ? { err: "adm_pl_imp_wide", vals: { m: PL_IMP_COLS } } : null;
}
/* one record → { n, v, bad }: blank cells are left out, so "not said" never overwrites */
function plRecord(n, pairs){
  var v = Object.create(null);
  pairs.forEach(function(x){
    var t = plClean(x[1]);
    if (t) v[x[0]] = PL_WORDS.indexOf(x[0]) >= 0 ? t.toLowerCase().replace(/[\s-]+/g, "_") : /^note_/.test(x[0]) ? t : t.replace(/\s+/g, " ");
  });
  return { n: n, v: v };
}
function plReadCsv(text){
  var rows = plCsv(text);
  if (!rows) return { err: "adm_pl_imp_quote" };
  var head = rows[0].map(function(h){ return plClean(h).toLowerCase(); }), twice = head.filter(function(h, i){ return PL_COLS.indexOf(h) >= 0 && head.indexOf(h) !== i; })[0];
  if (twice) return { err: "adm_pl_imp_col_twice", vals: { c: twice } };
  if (head.indexOf("name_en") < 0 && head.indexOf("ref") < 0) return { err: "adm_pl_imp_no_head" };
  function filled(r){ return r.some(function(c){ return c.trim(); }); }
  var many = plTooMany(rows.slice(1).filter(filled).length, head.filter(Boolean).length);
  if (many) return many;
  var out = [], cols = [];   /* only the columns we know: blank names aren't counted above */
  head.forEach(function(h, j){ if (PL_COLS.indexOf(h) >= 0) cols.push([h, j]); });
  rows.slice(1).forEach(function(r, i){
    if (!filled(r)) return;
    var x = plRecord(i + 2, cols.map(function(c){ return [c[0], r[c[1]] || ""]; }));
    if (r.slice(head.length).some(function(c){ return c.trim(); })) x.bad = "cells";
    out.push(x);
  });
  return { rows: out, extra: head.filter(function(h){ return h && PL_COLS.indexOf(h) < 0; }) };
}
function plReadGeo(text){
  var d;
  try { d = JSON.parse(text); } catch(e){ return { err: "adm_pl_imp_json" }; }
  if (!hObj(d) || d.type !== "FeatureCollection" || !Array.isArray(d.features)) return { err: "adm_pl_imp_json" };
  var extra = [], many = plTooMany(d.features.length, 0);
  if (many) return many;
  var rows = d.features.map(function(f, i){
    var g = hObj(f) && f.geometry, bad, pairs = [];
    var props = hObj(f) && hObj(f.properties) || {};
    Object.keys(props).forEach(function(k){
      var h = k.trim().toLowerCase(), x = props[k];
      if (PL_COLS.indexOf(h) < 0 || h === "lat" || h === "lng") { if (extra.length <= PL_IMP_COLS && extra.indexOf(k) < 0) extra.push(k); return; }
      if (x === null) return;
      if (typeof x === "object") bad = "cells"; else pairs.push([h, x]);
    });
    if (hObj(g) && g.type === "Point" && Array.isArray(g.coordinates) && jcFinite(g.coordinates[0]) && jcFinite(g.coordinates[1])) pairs.push(["lng", g.coordinates[0]], ["lat", g.coordinates[1]]);
    else if (g) bad = "shape";
    var r = plRecord(i + 1, pairs);
    r.bad = hObj(f) ? bad : "shape";
    return r;
  });
  return plTooMany(0, extra.length) || { rows: rows, extra: extra };
}
function plReadFile(name, text){
  text = text.replace(/^\ufeff/, "");
  if (text.indexOf("\ufffd") >= 0) return { err: "adm_pl_imp_utf8" };
  if (!text.trim()) return { err: "adm_pl_imp_empty" };
  var o = /^\s*[{[]/.test(text) ? plReadGeo(text) : plReadCsv(text);
  if (o.err) return o;
  if (!o.rows.length) return { err: "adm_pl_imp_empty" };
  o.name = name;
  return o;
}

/* ---------- what each row would do ---------- */
function plNum(s){ return /^[+-]?\d{1,3}(\.\d+)?$/.test(s || "") ? Number(s) : null; }
/* why a row can't be sent: [the word's key, its values], or null */
function plRowErr(v, bad, old){
  var need = old ? [] : ["name_en", "group", "kind"], miss = need.filter(function(k){ return !v[k]; })[0], long, c = (cfg && cfg.map) || {};
  if (bad) return ["adm_pl_no_" + bad];
  if (miss) return ["adm_pl_no_blank", { f: miss }];
  if (v.group && !jcPlaceGroup(v.group)) return ["adm_pl_no_word", { f: "group", v: v.group }];
  if (v.kind && jcPlaceGroup(v.group || old && old.group).kinds.indexOf(v.kind) < 0) return ["adm_pl_no_kind", { v: v.kind, g: jcPlaceGroupText(v.group || old.group) }];
  if (v.status && JC_PLACE_STATUSES.indexOf(v.status) < 0) return ["adm_pl_no_word", { f: "status", v: v.status }];
  if (v.source && PL_SOURCES.indexOf(v.source) < 0) return ["adm_pl_no_word", { f: "source", v: v.source }];
  if (v.checked_on && (!jcIsDate(v.checked_on) || v.checked_on > jcTzToday(cfg))) return ["adm_pl_no_date", { v: v.checked_on }];
  long = Object.keys(PL_MAX).filter(function(k){ return v[k] && Array.from(v[k]).length > PL_MAX[k]; })[0];
  if (long) return ["adm_pl_no_long", { f: long, n: PL_MAX[long] }];
  if (v.lat || v.lng) {
    var at = { lat: plNum(v.lat), lng: plNum(v.lng) }, home = { lat: c.lat || JC_MAP_HOME.lat, lng: c.lng || JC_MAP_HOME.lng };
    if (at.lat === null || at.lng === null) return ["adm_pl_no_num"];
    if (jcDist(home, at) > 15000) return [jcDist(home, { lat: at.lng, lng: at.lat }) <= 15000 ? "adm_pl_no_swap" : "adm_pl_no_far"];
  }
  return null;
}
/* the rows against the places as they are now → [{ n, name, err } | { n, name, old, send, status, note, p: what the map draws }] */
function plPlan(imp){
  var byRef = Object.create(null), seen = Object.create(null);
  plList().forEach(function(p){ if (p.ref) byRef[p.ref] = p; });
  return imp.rows.map(function(r){
    var v = r.v, old = v.ref && byRef[v.ref] || null, o = { n: r.n, name: (ar() && v.name_ar) || v.name_en || v.name_ar || (old && jcSpotName(old)) || v.ref || "", old: old, send: {} };
    o.err = plRowErr(v, r.bad, old) || (v.ref && seen[v.ref] ? ["adm_pl_no_twice", { r: v.ref, n: seen[v.ref] }] : null);
    if (v.ref && !seen[v.ref]) seen[v.ref] = r.n;
    if (o.err) return o;
    /* the server goes by the source a place already has; a developer's file can't open one either, so its status isn't sent */
    var dev = (v.source === "developer" || !!old && old.source === "developer") && v.status === "open";
    var keys = !old ? PL_COLS : ["ref", "name_en", "name_ar", "note_en", "note_ar"].concat(imp.replace ? ["lat", "lng"].concat(dev ? [] : "status") : []);
    keys.forEach(function(k){ if (v[k]) o.send[k] = k === "lat" || k === "lng" ? plNum(v[k]) : v[k]; });
    if (!old && dev) o.send.status = "unconfirmed";
    o.status = old ? o.send.status || jcPlaceStatus(old.status) : o.send.status || "unconfirmed";
    if (dev && (!old || imp.replace)) o.note = old ? "adm_pl_imp_dev_old" : "adm_pl_imp_dev_new";
    o.p = { group: old ? old.group : v.group, kind: old ? old.kind : v.kind, status: o.status, name_en: o.name };
    return o;
  });
}

/* ---------- the screen ---------- */
function plImpCount(one, many, n){ return n === 1 ? jcT(one) : jcFmt(many, { n: n }); }
function plImpHelpHtml(){
  function words(list, text){ return list.map(function(k){ return '<li><bdi dir="ltr">' + k + '</bdi> · ' + esc(text(k)) + '</li>'; }).join(""); }
  return '<ul class="helplist" id="plImpHelp">' + ["adm_pl_imp_h1", "adm_pl_imp_h2", "adm_pl_imp_h3", "adm_pl_imp_h4"].map(function(k){ return '<li>' + esc(jcT(k)) + '</li>'; }).join("") +
      '<li id="plNoGoogle">' + esc(jcT("adm_pl_no_google")) + '</li></ul>' +
    jcFoldHtml("plImpWords", jcT("adm_pl_imp_words"),
      '<p class="help">' + esc(jcT("adm_pl_imp_cols")) + '</p><p class="help plcols" dir="ltr">' + PL_COLS.join(", ") + '</p>' +
      '<h2 class="group">group · kind</h2><ul class="helplist">' + JC_PLACE_GROUPS.map(function(g){
        return '<li><bdi dir="ltr">' + g.key + '</bdi> · ' + esc(jcPlaceGroupText(g.key)) + '<br><bdi class="meta" dir="ltr">' + g.kinds.join(", ") + '</bdi></li>'; }).join("") + '</ul>' +
      '<h2 class="group">status</h2><ul class="helplist">' + words(JC_PLACE_STATUSES, jcPlaceStatusText) + '</ul>' +
      '<h2 class="group">source</h2><ul class="helplist">' + words(PL_SOURCES, plSourceText) + '</ul>');
}
function plImpErrText(err){ return jcFmt(err[0], err[1] || {}); }
function plImpRowHtml(o, geo){
  return '<li data-n="' + o.n + '"><b dir="auto">' + esc(o.name || jcT("adm_pl_imp_noname")) + '</b><div class="meta">' +
    esc(jcFmt(geo ? "adm_pl_imp_feature" : "adm_pl_imp_row", { n: o.n }) + (o.err ? '' : " · " + jcT(o.old ? "adm_pl_imp_old" : "adm_pl_imp_new") + " · " + jcPlaceKindText(o.p.kind))) + '</div>' +
    (o.err ? '<div data-why>' + esc(plImpErrText(o.err)) + '</div>' : '<div class="head">' + jcPlaceChip(o.status) + '</div>' + (o.note ? '<div class="meta" data-devnote>' + esc(jcT(o.note)) + '</div>' : '')) + '</li>';
}
VIEWS.placeimport = function(){
  if (!pl || !pl.data || !plMay()) return show(plMay() ? "places" : "home");
  jcBack(function(){ if (pl.busy) return; pl.imp = null; show("places"); });
  var imp = pl.imp, ready = [], no = [], pins = [], html = '', off = pl.busy ? ' disabled' : '';
  if (imp && imp.rows && !imp.done) imp.plan = plPlan(imp);
  if (imp && imp.plan) imp.plan.forEach(function(o){ (o.err ? no : ready).push(o); });
  if (imp && imp.rows) {
    var news = ready.filter(function(o){ return !o.old; }), olds = imp.plan.filter(function(o){ return o.old && !o.err; }).length;
    pins = ready.filter(function(o){ return jcHasPos(o.send); });
    var noref = news.filter(function(o){ return !o.send.ref; }).length;
    html = '<section class="panel" id="plPreview" data-no-autoreload><h2><bdi>' + esc(imp.name) + '</bdi></h2>' +
      (imp.done ? '' : '<p id="plReady"><b>' + esc(plImpCount("adm_pl_imp_ready_1", "adm_pl_imp_ready", ready.length)) + '</b> ' +
        esc(jcFmt("adm_pl_imp_split", { a: news.length, b: olds })) + '</p>') +
      (no.length ? '<p id="plRefusedN"><b>' + esc(plImpCount("adm_pl_imp_refused_1", "adm_pl_imp_refused", no.length)) + '</b></p><ul class="bklist" id="plRefused">' +
        no.map(function(o){ return plImpRowHtml(o, imp.geo); }).join("") + '</ul>' : '') +
      (imp.extra.length ? '<p class="help" id="plExtra">' + esc(jcFmt("adm_pl_imp_extra", { c: "\u2068" + imp.extra.join(", ") + "\u2069" })) + '</p>' : '') +
      (imp.done || !ready.length ? '' :
        (noref ? '<p class="notice" id="plNoRef">' + esc(plImpCount("adm_pl_imp_noref_1", "adm_pl_imp_noref", noref)) + '</p>' : '') +
        (olds ? '<label class="check"><input type="checkbox" id="plReplace"' + (imp.replace ? ' checked' : '') + off + '> <span>' + esc(jcT("adm_pl_imp_replace")) +
          '<small>' + esc(jcT("adm_pl_imp_replace_d")) + '</small></span></label>' : '') +
        (pins.length ? '<p class="help">' + esc(plImpCount("adm_pl_imp_pins_1", "adm_pl_imp_pins", pins.length)) + '</p>' + plPinsMapHtml("plImpMap") : '') +
        jcFoldHtml("plReadyRows", jcT("adm_pl_imp_list"), '<ul class="bklist">' + ready.map(function(o){ return plImpRowHtml(o, imp.geo); }).join("") + '</ul>', { open: imp.open }) +
        '<button class="btn" type="button" id="plImpGo"' + off + '>' + esc(ready.length === 1 ? jcT("adm_pl_imp_go_1") : jcFmt("adm_pl_imp_go", { n: ready.length })) + '</button>') + '</section>';
  }
  el("view").innerHTML = '<h1>' + esc(jcT("adm_pl_import")) + '</h1><p class="sub">' + esc(jcT("adm_pl_imp_sub")) + '</p><div class="jcstack">' + (html ? '' : plImpHelpHtml()) +
    '<input type="file" id="plFile" class="sr-only" accept=".csv,.geojson,.json,text/csv,application/geo+json"' + off + '>' +
    '<div class="row"><label class="btn' + (html ? ' ghost' : '') + '" id="plFilePick" for="plFile">' + esc(jcT(imp ? "adm_pl_imp_other" : "adm_pl_imp_pick")) + '</label></div>' + msgBox() + html +
    (imp && imp.done ? '<div class="row"><button class="btn" type="button" id="plImpBack">' + esc(jcT("adm_pl_imp_back")) + '</button></div>' : '') + (html ? plImpHelpHtml() : '') + '</div>';
  if (pins.length && el("plImpMap")) vmap = plPinsMap("plImpMap", pins.map(function(o){ return { lat: o.send.lat, lng: o.send.lng, p: o.p }; }));
  if (imp && imp.err) jcSay("err", jcFmt(imp.err, imp.vals || {}));
  if (imp && imp.done) jcSay("ok", jcFmt("adm_pl_imp_done", { a: imp.done.added, b: imp.done.updated }));
  el("plFile").addEventListener("change", function(){ plImpFile(el("plFile").files[0]); });
  if (el("plReplace")) el("plReplace").addEventListener("change", function(){ imp.replace = el("plReplace").checked; show("placeimport"); el("plReplace").focus(); });
  if (el("plReadyRows")) el("plReadyRows").addEventListener("toggle", function(){ imp.open = el("plReadyRows").open; });
  on("plImpGo", plImpSend);
  on("plImpBack", function(){ pl.imp = null; pl.tab = "all"; show("places"); });
};
function plImpFile(file){
  if (!file || pl.busy) return;
  var mine = pl;
  function got(o){ if (pl !== mine || current !== "placeimport") return; pl.imp = o; show("placeimport"); if (el("plPreview")) el("plPreview").scrollIntoView({ block: "nearest" }); }
  if (file.size > PL_IMP_BYTES) return got({ err: "adm_pl_imp_big" });
  file.text().then(function(t){ var o = plReadFile(file.name, t); o.geo = /^\s*[{[]/.test(t.replace(/^\ufeff/, "")); got(o); })
    .then(null, function(){ got({ err: "adm_pl_imp_unread" }); });   /* unreadable, or odd in a way nobody thought of */
}
function plSends(imp){ return imp.plan.filter(function(o){ return !o.err; }).map(function(o){ return o.send; }); }
/* The list is asked for again first: what another admin did since the preview may turn a new row into one already here */
function plImpSend(){
  if (pl.busy) return;
  var mine = pl, imp = pl.imp, was = JSON.stringify(plSends(imp)), kept = pl.data;
  function over(text, cls){
    pl.busy = false;
    if (current !== "placeimport") return;
    show("placeimport"); jcSay(cls || "err", text);
  }
  pl.busy = true; show("placeimport");
  plLoad().then(function(){
    if (pl !== mine) return;
    if (!pl.data) { pl.data = kept; return over(jcT("adm_pl_imp_nothing") + " " + jcErrTextFor("adm_pl_err_", pl.err)); }
    imp.plan = plPlan(imp);
    var rows = plSends(imp), nums = imp.plan.filter(function(o){ return !o.err; }).map(function(o){ return o.n; });
    if (JSON.stringify(rows) !== was) return over(jcT("adm_pl_imp_moved"));
    return rpc("jc_admin_places_import", { p_rows: rows }).then(function(d){
      if (pl !== mine) return;
      if (!hObj(d) || !jcFinite(d.added) || !jcFinite(d.updated)) return over(jcT("adm_pl_imp_unsure"));   /* an answer, but not the server's own */
      imp.done = { added: d.added, updated: d.updated };
      return plLoad().then(function(){
        if (pl !== mine) return;
        pl.busy = false;
        pl.data = pl.data || kept;
        if (current === "placeimport") show("placeimport");
      });
    }, function(e){
      if (pl !== mine) return;
      if (e.code === "NOT_ADMIN") { pl.busy = false; return fail(e); }
      if (e.code === "NETWORK" || e.code === "UNKNOWN") return over(jcT("adm_pl_imp_unsure"));
      var m = hObj(e.detail) && /^(\d+):(\w+)$/.exec(e.detail.details || "");
      over(jcT("adm_pl_imp_nothing") + " " + (m && nums[m[1] - 1] ? jcFmt(imp.geo ? "adm_pl_imp_bad_feature" : "adm_pl_imp_bad_row", { n: nums[m[1] - 1], f: m[2] }) : jcErrTextFor("adm_pl_err_", e.code)));
    });
  });
}
