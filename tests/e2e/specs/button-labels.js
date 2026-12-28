// Every button in commons/ source and the label strings it can show (OLB, docs/plans/OLB-contract.md row 5b), for
// button-case.spec.js. A button = <button>, or an <a> / <label> with class btn, mini or lang.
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

function buttons(EN) {
  const list = [];
  for (const f of sourceFiles()) {
    const src = fs.readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));   // comments out, lines kept
    for (const m of src.matchAll(/<(button)\b|<(a|label)\b(?=[^>]*class=\\?["'](?:[^"']* )?(?:btn|mini|lang)\b)/g)) {
      const tag = m[1] || m[2], end = src.indexOf("</" + tag + ">", m.index);
      const raw = src.slice(m.index, end);
      const text = raw.replace(/(?:aria-label|title|placeholder)="' ?\+[\s\S]*?\+ ?'"/g, "").replace(/(?:aria-label|title)="[^"]*"/g, "");
      const cls = (/class=\\?["']([^"']*)/.exec(raw) || [, ""])[1].trim();
      const id = (/\bid="([\w-]+)/.exec(raw) || /\bdata-([\w-]+)/.exec(raw) || [, ""])[1];
      list.push({ file: path.relative(ROOT, f), line: src.slice(0, m.index).split("\n").length, cls, id, len: raw.length, keys: [...new Set(keysIn(text, EN))] });
    }
  }
  return list;
}
// Labels a button gets from somewhere else than its own markup: a helper's argument, a list of items, or text set later.
const ELSEWHERE = [
  /\b(?:b|btn)\( *(?:"[a-z_]+"|[^,()"]+\? *"[a-z]+" *: *"[a-z]+"), *(jc(?:T|Fmt)\((?:[^()]|\([^()]*\))*\))/g,   // b("edit", jcT("key")): Sign-Ups, Households, events
  /\blinkBtn\("[^"]*", *("[a-z0-9_]+")/g,                                   // Account's text links
  /\bb\("sort[A-Za-z]+", *[^,]+, *"[a-z]+"|\bb\("sort[A-Za-z]+", *("[a-z_]+")/g,   // the map sort row
  /(?:\bkey|\bvalue|\bk): *[^,{}]+, *text: *((?:jcT|jcFmt|lab)\((?:[^()]|\([^()]*\))*\))/g,   // choice pills and filter rows
  /\bpillsHtml\("[^"]*", *"[^"]*", *"[^"]*", *("[a-z0-9_]+_")/g,            // Cats' pills: the 4th argument is the prefix
  /\bjcTabsHtml\(([\s\S]{0,260}?)\+/g,                                      // tab rows
  /\["(?:day|edit|published|draft|retired)", *("ct_[a-z_]+")\]/g,           // a court's actions
  /\b(?:anyKey|groupKey|label): *("[a-z0-9_]+")/g,                          // the WhatsApp block, first-run buttons, map windows
  /\bbtn: *\{([^{}]*)\}/g,
  /\bjcEmptyHtml\(([^;]{0,260})/g,
  /\bntbSheet\("[^"]*", *[^,]+, *("[a-z_]+")/g,                             // a window's Close
  /\bk: *("ntb_link_[a-z]+"|"wp_turn_on")/g,
  /\bopen: *\{ *id: *[^,]+, *label: *(jcT\([^)]*\))/g,
  /\bbDateHtml\("[^"]*", *(jcT\([^)]*\))/g,                                 // Borrow's date box
  /\bdataset\.label *= *(jcT\([^)]*\))/g,
];
// x.textContent = jcT(…): x is a button (by its id, or by its name in the source)
const LATER = /(?:\b(?:b|u|a|btn|lab\.firstChild)|el\("(?:langBtn|signUp|signIn|copyLink|copyCode)"\))\.textContent = ([^;]*);/g;
function elsewhere(EN) {
  const out = [];
  for (const f of sourceFiles()) {
    const src = fs.readFileSync(f, "utf8");
    for (const re of [...ELSEWHERE, LATER]) for (const m of src.matchAll(re)) {
      const got = m[1] || "";
      for (const k of /jc(?:T|Fmt)\(/.test(got) ? keysIn(got, EN) : keysIn("jcT(" + got.replace(/^lab\(/, "").replace(/(_")\s*(?=,|\)|$)/, '$1 +') + ")", EN))
        out.push({ k, file: path.relative(ROOT, f) });
    }
  }
  return out;
}
// buttons made with createElement, per file
function made() {
  const out = [];
  for (const f of sourceFiles()) {
    const src = fs.readFileSync(f, "utf8");
    for (const m of src.matchAll(/createElement\("button"\)/g)) out.push(path.relative(ROOT, f) + ":" + (/\.id = "([\w]+)"/.exec(src.slice(m.index, m.index + 260)) || [, ""])[1]);
  }
  return out;
}
module.exports = { buttons, elsewhere, made, keysIn, sourceFiles, ROOT };

// Buttons with no label string of their own, by file and id / class. Nothing else may be missing one.
// "words": no words (an arrow, a photo) or only stored / typed text. "helper": its label comes in as an argument
// (ELSEWHERE finds it). "screen": drawn on a screen of the every-screen test. Never listed because a label breaks.
const NO_LABEL = {
  words: ["404.html .btn", "admin/events.js #qact", "admin/events.js #cact", "admin/views.js #cdPrev", "admin/views.js #cdNext", "assets/api.js #clear",
    "assets/pet-photo.js #view", "assets/pet-photo.js #pvPrev", "assets/pet-photo.js #pvNext", "cats/log.js #lcat", "cats/log.js #pick",
    "cats/reports.js #rqcat", "home/home.js #act", "assets/blocks.js .ptcard", "events/events.js #field"],
  helper: ["account/account.js .", "admin/core.js .setrow", "admin/courts.js #ct", "admin/events.js #su", "admin/households.js #hh", "admin/rows.js #act",
    "assets/api.js .", "assets/api.js #chip", "assets/blocks.js .", "assets/blocks.js .btn", "assets/blocks.js .btn ghost", "assets/map.js #sort",
    "assets/map.js #popopen", "assets/nav.js .", "assets/nav.js .lang", "assets/nav.js .btn", "index.html #signUp", "index.html #signIn", "marketplace/borrow.js .btn"],
  screen: ["admin/views.js .mini fbcontact", "assets/blocks.js .setrow", "assets/blocks.js .xrow", "bookings/bookings.js #bkDay-", "home/home.js #pushTog-",
    "help/help.js #toHome", "pets/pets.js .pttog", "pets/pets.js #ptSight"],
};
// strings the patterns above also pick up that are not on a button: headings, help lines, a field's hint
const NOT_ON_A_BUTTON = /^(frm_(?!bk_book|b_see|in_ok).*|.*_help(_community)?|adm_ev_(filter|search)|adm_title|ca_ster_h|ca_archived_h|ca_area_new|ahs_for|adm_ci_v_\w+|cm_updated|tpl_sub|p[at]_no.*|pa_none_\w+|ca_rq_none_\w+|evl_past|ct_retired|module_community)$/;
const nameOf = (b) => b.file + (b.id ? " #" + b.id : " ." + b.cls.replace(/\bn\b/, ""));
Object.assign(module.exports, { NO_LABEL, NOT_ON_A_BUTTON, nameOf });
