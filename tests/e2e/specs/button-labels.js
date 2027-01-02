// Every button in commons/ source and the label strings it can show (OLB, docs/plans/OLB-contract.md row 5b), for
// button-case.spec.js. A button = <button>, or an <a> / <label> with class btn, mini, lang, go or setrow.
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "../../../commons");

function sourceFiles(dir = ROOT, out = []) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (f === "vendor" || f === "strings.js" || p === path.join(ROOT, "assets/strings")) continue;
    if (fs.statSync(p).isDirectory()) sourceFiles(p, out);
    else if (/\.(js|html)$/.test(f)) out.push(p);
  }
  return out;
}

// the arguments of every jcT(…) / jcFmt(…) call in a piece of source, brackets balanced
function calls(src) {
  const out = [];
  for (const m of src.matchAll(/\bjc(?:T|Fmt)\(/g)) {
    let i = m.index + m[0].length, d = 1;
    for (; i < src.length && d; i++) d += src[i] === "(" ? 1 : src[i] === ")" ? -1 : 0;
    out.push(src.slice(m.index + m[0].length, i - 1));
  }
  return out;
}
// "key", cond ? "a" : "b", "prefix_" + x (every key with that prefix whose rest is one word)
function keysIn(src, EN) {
  const out = [];
  for (const c of calls(src)) for (const m of c.matchAll(/"([a-z0-9_]+)"(\s*\+)?/g)) {
    if (!m[2]) { if (EN[m[1]] !== undefined) out.push(m[1]); }
    else for (const k of Object.keys(EN)) if (k.startsWith(m[1]) && !k.slice(m[1].length).includes("_")) out.push(k);
  }
  return out;
}

// comments out, lines kept. Strings are read first: accept="image/*" doesn't open a comment
const noComments = (src) => src.replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|\/\*[\s\S]*?\*\//g, (c) => (c.startsWith("/*") ? c.replace(/[^\n]/g, " ") : c));

function buttons(EN, read = (f) => fs.readFileSync(f, "utf8")) {
  const list = [];
  for (const f of sourceFiles()) {
    const src = noComments(read(f));
    for (const m of src.matchAll(/<(button)\b|<(a|label)\b(?=[^>]*class=\\?["'](?:[^"']* )?(?:btn|mini|lang|go|setrow)\b|' \+ \(cls\b|[^>]*class="' \+)/g)) {
      const tag = m[1] || m[2], end = src.indexOf("</" + tag + ">", m.index);
      const raw = src.slice(m.index, end);
      const text = raw.replace(/(?:aria-label|title|placeholder)="' ?\+[\s\S]*?\+ ?'"/g, "").replace(/(?:aria-label|title)="[^"]*"/g, "").replace(/<small[\s\S]*?<\/small>/g, "");   // a description may wrap
      const cls = /^<a' \+ \(cls\b/.test(raw) ? "btn ghost small" : (/class=\\?["']([^"']*)/.exec(raw) || [, ""])[1].trim();
      const id = (/\bid="([\w-]+)/.exec(raw) || /\bdata-([\w-]+)/.exec(raw) || [, ""])[1];
      list.push({ tag, file: path.relative(ROOT, f), line: src.slice(0, m.index).split("\n").length, cls, id, len: raw.length, keys: [...new Set(keysIn(text, EN))] });
    }
  }
  return list;
}
// Labels a button gets from somewhere else than its own markup. The helpers below are checked call by call; these are the rest.
const ELSEWHERE = [
  /\b(?:anyKey|groupKey|label): *("[a-z0-9_]+")/g,                          // the WhatsApp block, first-run buttons, map windows
  /\bbtn: *\{([^{}]*)\}/g,
  /\bdataset\.label *= *(jcT\([^)]*\))/g,
];
function elsewhere(EN) {
  const out = [];
  for (const f of sourceFiles()) {
    const src = fs.readFileSync(f, "utf8");
    for (const re of ELSEWHERE) for (const m of src.matchAll(re)) {
      const got = m[1] || "";
      for (const k of /jc(?:T|Fmt)\(/.test(got) ? keysIn(got, EN) : keysIn("jcT(" + got.replace(/^lab\(/, "").replace(/(_")\s*(?=,|\)|$)/, '$1 +') + ")", EN))
        out.push({ k, file: path.relative(ROOT, f) });
    }
  }
  for (const h of helped(EN)) for (const k of h.keys) out.push({ k, file: h.file });
  return out;
}
// Buttons whose label is passed in or set later: for each, every place in the source that gives it one, and where the
// label sits there (an argument's number, or a pattern in the call). A place with no string key is a fault.
const HELPERS = [
  { of: ["account/account.js ."], call: /\blinkBtn\(/g, label: 1 },
  { of: ["admin/core.js .setrow"], call: /\bsetRow\(/g, label: 1 },
  { of: ["admin/courts.js #ct"], file: "admin/courts.js", call: /\[(?="(?:day|edit|published|draft|retired)",)/g, label: 1 },
  { of: ["admin/events.js #su"], file: "admin/events.js", call: /\bb\(/g, label: 1 },
  { of: ["admin/households.js #hh"], file: "admin/households.js", call: /\bb\(/g, label: 1 },
  { of: ["admin/places.js #plb"], file: "admin/places.js", call: /\bplBtn\(/g, label: 1 },   // CMP-d
  { of: ["home/digest.js .btn"], file: "home/digest.js", call: /\bdigBtn\(/g, label: 1 },   // DIG-c1
  { of: ["home/digest.js #dig-"], file: "home/digest.js", call: /\bdigPick\(/g, label: (a) => a[4] + " + v" },
  { of: ["admin/rows.js #act"], file: "admin/rows.js", call: /\bbtn\(/g, label: 1 },
  { of: ["assets/map.js #sort"], file: "assets/map.js", call: /\bb\((?="sort)/g, label: 1, from: { "o.house": /\bjcSortChoiceHtml\(\{[^}]*?house: *("[a-z_]+")/g } },
  { of: ["assets/api.js .", "assets/api.js ."], call: /\bjcEmptyHtml\(/g, label: (a) => (/\bbtn:/.test(a[2] || "") ? (/\blabel: *([^,}]+)/.exec(a[2]) || /\bb: *([^,}]+)/.exec(a[2]) || [, ""])[1] : null) },
  { of: ["assets/api.js #chip", "assets/blocks.js ."], call: /\b(?:key|value): *[^,{}]+, *text: */g, label: 0, prop: true,   // each choice of a pill or chip row
    from: { "jcT(prefix + x)": /\bpillsHtml\("[^"]*", *"[^"]*", *"[^"]*", *("[a-z0-9_]+_")/g, "catText(k)": /function catText\([^)]*\)([^\n]*)/g } },
  { of: ["assets/blocks.js .btn", "assets/blocks.js .btn ghost"], call: /\b(?:groupKey|anyKey): */g, label: 0, prop: true },
  { of: ["marketplace/marketplace.js #mkCatPick-"], file: "marketplace/marketplace.js", call: /\(f\.category === k\) \+ '">' \+ esc\(/g, label: 0, prop: true,
    from: { "catText(k)": /function catText\([^)]*\)([^\n]*)/g } },
  { of: ["assets/map.js #popopen"], call: /\bopen: *[^,{}]*(?=\{ *id:)/g, label: 0, prop: true },
  { of: ["assets/nav.js ."], call: /\bjcTabsHtml\(/g, label: 3, from: { admTabLabel: /function admTabLabel\([^)]*\)([^\n]*)/g, "function(k){ return jcT(PILL[k]); }": /\bPILL = \{([^}]*)\}/g } },
  { of: ["assets/nav.js .lang"], call: /\bntbSheet\(/g, label: 2 },
  { of: ["assets/nav.js .btn"], file: "assets/nav.js", call: /\bhref: *"[^"]*", *k: */g, label: 0, prop: true },
  { of: ["index.html #signUp", "index.html #signIn"], call: /\bel\("sign(?:Up|In)"\)\.textContent = /g, label: 0, prop: true },
  { of: [], call: /(?:\b(?:b|u|a|btn|lab\.firstChild)|el\("(?:langBtn|copyLink|copyCode)"\))\.textContent = /g, label: 0, prop: true,   // a button or link made in code
    from: { 'cut ? text.slice(0, cut) + " " : text': /\bbar\("[^"]*", *([^,]*(?:jcT\([^)]*\))[^,]*),/g },
    none: ["assets/api.js b.dataset.label || b.textContent", 'assets/nav.js "?"', "assets/rich.js b[1]", "events/events.js text"] },   // its own label back; the Help and text-style symbols; Events' "Updated" line, not a button
  { of: ["marketplace/borrow.js .btn"], call: /\bbDateHtml\(/g, label: 1 },
  { of: ["community/report.js #cmReportSend"], file: "community/report.js", call: /\bformHtml\(/g, label: 1 },     // CMP-c: the Report Status window's two buttons
  { of: ["community/report.js #cmReportOther"], file: "community/report.js", call: /\bformHtml\(/g, label: 2 },
  { of: [], call: /\breportBtn\(/g, label: (a) => a[1] || null },                      // "Still Open?", "Drop a Pin"; without one it says Report Status
];
// the comma-separated parts from i up to the bracket that closes them (or, for a property, up to the end of its value)
function parts(src, i, prop) {
  const out = [];
  let d = 0, from = i, q = "";
  for (; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === "\\") i++; else if (c === q) q = ""; continue; }
    if (c === '"' || c === "'") q = c;
    else if ("([{".includes(c)) d++;
    else if (")]}".includes(c)) { if (!d) break; d--; }
    else if (!d && (c === "," || c === ";")) { out.push(src.slice(from, i)); from = i + 1; if (prop || c === ";") return out; }
  }
  return [...out, src.slice(from, i)];
}
// string keys written in a piece of source, inside jcT(…) or bare: "key", "prefix_" + x
const bare = (piece, EN) => keysIn("jcT(" + String(piece).replace(/[()]/g, " ") + ")", EN);
// every helper's places: { of, at, keys }. read: the evaluator and the guard's own test pass changed source
function helped(EN, read = (f) => fs.readFileSync(f, "utf8")) {
  const out = [], all = sourceFiles().map((f) => [path.relative(ROOT, f), noComments(read(f))]);
  for (const h of HELPERS) for (const [file, src] of all) {
    if (h.file && h.file !== file) continue;
    for (const m of src.matchAll(h.call)) {
      if (/function $/.test(src.slice(0, m.index))) continue;                       // the helper itself
      const args = parts(src, m.index + m[0].length, h.prop);
      let piece = typeof h.label === "function" ? h.label(args) : args[h.label];
      if (piece === null || (h.none && h.none.includes(file + " " + String(piece).trim()))) continue;                                                  // this call draws no button
      const at = file + ":" + src.slice(0, m.index).split("\n").length, via = h.from && h.from[String(piece).trim()];
      if (via) piece = all.flatMap(([, x]) => [...x.matchAll(via)].map((y) => y[1].replace(/_"$/, '_" +'))).join(" , ");
      out.push({ of: h.of, at, file, piece: String(piece || "").trim(), keys: [...new Set(bare(piece || "", EN))] });
    }
  }
  return out;
}
// buttons made with createElement, per file
function made() {
  const out = [];
  for (const f of sourceFiles()) {
    const src = fs.readFileSync(f, "utf8");
    for (const m of src.matchAll(/createElement\(["'](?:button|a)["']\)/g)) out.push(path.relative(ROOT, f) + ":" + (/\.id = "([\w]+)"/.exec(src.slice(m.index, m.index + 260)) || [, ""])[1]);
  }
  return out;
}
module.exports = { buttons, elsewhere, HELPERS, helped, made, keysIn, sourceFiles, ROOT };

// Buttons with no label string of their own, by file and id / class. Nothing else may be missing one.
// "words": no words (an arrow, a photo) or only stored / typed text. "screen": drawn on a screen of the every-screen test.
// Never listed because a label breaks. Listed once for each such button: one more with the same name is a fault. A button whose label is passed in is not left out: HELPERS finds it.
const NO_LABEL = {
  words: ["admin/events.js #qact", "admin/events.js #qact", "admin/events.js #cact", "admin/views.js #cdPrev", "admin/views.js #cdNext", "assets/api.js #clear", "assets/nav.js .pinback",
    "assets/pet-photo.js #view", "assets/pet-photo.js #pvPrev", "assets/pet-photo.js #pvNext", "cats/log.js #lcat", "cats/log.js #pick", "cats/protocols.js #caProFirst",
    "cats/reports.js #rqcat", "home/home.js #act", "home/home.js #act", "home/home.js #village", "assets/blocks.js .ptcard", "events/events.js #field"],
  screen: ["404.html .btn wide", "404.html .btn ghost wide", "admin/views.js .mini fbcontact", "assets/blocks.js .setrow", "assets/blocks.js .setrow", "assets/blocks.js .xrow", "bookings/bookings.js #bkDay-", "email/email.js #do", "home/home.js #pushTog-",
    "help/help.js #toHome", "help/help.js #toHome", "help/help.js #page", "help/help.js .setrow", "pets/pets.js .pttog", "pets/pets.js #ptSight"],
};
// strings the patterns above also pick up that are not on a button: headings, help lines, a field's hint
const NOT_ON_A_BUTTON = /^(frm_(?!bk_book|b_see|in_ok).*|.*_help(_community)?|adm_ev_(filter|search)|adm_title|ca_ster_h|ca_archived_h|ca_area_new|ahs_for|adm_ci_v_\w+|cm_updated|tpl_sub|p[at]_no.*|pa_none_\w+|ca_rq_none_\w+|evl_past|ct_retired|module_community)$/;
const nameOf = (b) => b.file + (b.id ? " #" + b.id : " ." + b.cls.replace(/\bn\b/, ""));
Object.assign(module.exports, { NO_LABEL, NOT_ON_A_BUTTON, nameOf });
