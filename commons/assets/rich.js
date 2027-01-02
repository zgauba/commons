/* Event description formatting (Zee, 2026-11-05) — a deliberately tiny subset, stored as plain
   text, never as HTML:  "## " heading line · **bold** · __underline__ · "- " bullets · "1. " numbers.
   jcRich ESCAPES EVERYTHING FIRST, then turns only those markers into tags it writes itself, so
   organizer-typed text can never become markup. Plain old descriptions render as before.
   jcRichToolbar wires the editor buttons (they insert the markers) + a live preview.
   Load after api.js (esc, jcT). */

function jcRich(src){
  /* direction overrides (U+202A–E, U+2066–9) could visually reorder text: the server stores
     descriptions as typed, so they're dropped here (security review) */
  var lines = esc(String(src == null ? "" : src).replace(/[\u202A-\u202E\u2066-\u2069]/g, "")).split(/\r?\n/);
  var out = [], para = [], list = null;
  function inline(t){
    return t.replace(/\*\*(?=\S)(.+?)\*\*/g, "<strong>$1</strong>")
            .replace(/__(?=\S)(.+?)__/g, "<u>$1</u>");
  }
  function flushPara(){ if (para.length) { out.push("<p>" + para.map(inline).join("<br>") + "</p>"); para = []; } }
  function flushList(){
    if (!list) return;
    out.push("<" + list.tag + ">" + list.items.map(function(i){ return "<li>" + inline(i) + "</li>"; }).join("") + "</" + list.tag + ">");
    list = null;
  }
  function item(tag, text){
    flushPara();
    if (!list || list.tag !== tag) { flushList(); list = { tag: tag, items: [] }; }
    list.items.push(text);
  }
  lines.forEach(function(l){
    var m;
    if (/^\s*$/.test(l)) { flushPara(); flushList(); return; }
    /* a line of its own, [[diagram:name]]: drawn by the page that has diagrams (cats/diagrams.js), plain text anywhere else */
    if ((m = l.match(/^\s*\[\[diagram:([a-z]+)\]\]\s*$/)) && typeof jcDiagram === "function" && (m = jcDiagram(m[1]))) { flushPara(); flushList(); out.push(m); return; }
    if ((m = l.match(/^\s*##\s+(.*)$/))) { flushPara(); flushList(); out.push("<h3>" + inline(m[1]) + "</h3>"); return; }
    if ((m = l.match(/^\s*[-•*]\s+(.*)$/))) return item("ul", m[1]);
    if ((m = l.match(/^\s*[0-9٠-٩]+[.)]\s+(.*)$/))) return item("ol", m[1]);
    flushList(); para.push(l);
  });
  flushPara(); flushList();
  return out.join("");
}

/* every character jc_info_text refuses in Info text (the same class as the server's) */
var JC_INFO_REFUSED = /[\x01-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u061c\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g;

/* The five buttons over a description box. They only add / remove the markers, so the stored
   text stays plain; the preview under the box shows what residents will see. */
function jcRichToolbar(textarea, preview){
  var bar = document.createElement("div");
  bar.className = "richbar";
  bar.setAttribute("role", "toolbar");
  bar.setAttribute("aria-label", jcT("rich_toolbar"));
  [["h", "H"], ["b", "B"], ["u", "U"], ["ul", "•"], ["ol", "1."]].forEach(function(b){
    var btn = document.createElement("button");
    btn.type = "button"; btn.className = "mini rich-" + b[0]; btn.textContent = b[1];
    /* the spoken name holds what the button shows ("1. Numbered list"), so voice control can say it (R8F);
       H / B / U / • are single symbols, which the name-match rule doesn't apply to */
    btn.setAttribute("aria-label", (b[0] === "ol" ? b[1] + " " : "") + jcT("rich_" + b[0]));
    btn.addEventListener("mousedown", function(e){ e.preventDefault(); });   /* keep the selection */
    btn.addEventListener("click", function(){ apply(b[0]); });
    bar.appendChild(btn);
  });
  /* label → buttons → box (admin UI review G5), with the buttons outside the <label> so they never become
     part of the box's spoken name (review): the box moves out of its label, which then points at it with for= */
  var lab = textarea.closest("label");
  if (lab && textarea.id) {
    var field = document.createElement("div");   /* not "wrap": that's the bold / underline function below */
    field.className = "richfield";
    lab.parentNode.insertBefore(field, lab);
    lab.htmlFor = textarea.id;
    field.appendChild(lab);
    field.appendChild(bar);
    field.appendChild(textarea);
  } else (lab || textarea).parentNode.insertBefore(bar, lab || textarea);

  function draw(){
    var html = jcRich(textarea.value);
    preview.innerHTML = html;            /* jcRich output: escaped text + our own tags only */
    preview.hidden = !textarea.value.trim();
  }
  function changed(start, end){
    textarea.focus();
    textarea.setSelectionRange(start, end);
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
  }
  function wrap(mark){
    var v = textarea.value, s = textarea.selectionStart, e = textarea.selectionEnd, k = mark.length;
    var sel = v.slice(s, e);
    if (sel.length > 2 * k && sel.indexOf(mark) === 0 && sel.slice(-k) === mark) {          /* markers selected: off */
      textarea.value = v.slice(0, s) + sel.slice(k, -k) + v.slice(e);
      return changed(s, e - 2 * k);
    }
    if (v.slice(s - k, s) === mark && v.slice(e, e + k) === mark) {                         /* just the word inside: off */
      textarea.value = v.slice(0, s - k) + sel + v.slice(e + k);
      return changed(s - k, e - k);
    }
    textarea.value = v.slice(0, s) + mark + sel + mark + v.slice(e);
    changed(s + k, e + k);
  }
  /* the lines the selection covers — a selection ending right after a line break doesn't take the next line;
     blank lines are left alone (they separate paragraphs / lists) */
  function lines(fn){
    var v = textarea.value, s = textarea.selectionStart, e = textarea.selectionEnd;
    if (e > s && v.charAt(e - 1) === "\n") e -= 1;
    var from = s ? v.lastIndexOf("\n", s - 1) + 1 : 0;
    var to = v.indexOf("\n", e); if (to < 0) to = v.length;
    var block = v.slice(from, to).split("\n").map(function(l){ return l.trim() ? fn(l) : l; }).join("\n");
    textarea.value = v.slice(0, from) + block + v.slice(to);
    changed(from, from + block.length);
  }
  /* the same list markers the renderer reads: - * • and 1. 1) ١. */
  var UL = /^\s*[-•*]\s+/, OL = /^\s*[0-9٠-٩]+[.)]\s+/;
  function apply(kind){
    var n = 0;
    if (kind === "b") return wrap("**");
    if (kind === "u") return wrap("__");
    if (kind === "h") return lines(function(l){ return /^\s*##\s/.test(l) ? l.replace(/^\s*##\s+/, "") : "## " + l; });
    if (kind === "ul") return lines(function(l){ return UL.test(l) ? l.replace(UL, "") : "- " + l.replace(OL, ""); });
    if (kind === "ol") return lines(function(l){ return OL.test(l) ? l.replace(OL, "") : (++n) + ". " + l.replace(UL, ""); });
  }
  /* Info page bodies (R8F, Zeeshan 2026-12-17): drop, as they arrive, exactly the characters the server refuses in
     Info text (jc_info_text, migration 20261215130000): control characters except tab / line breaks, U+061C, the
     zero-width and direction marks U+200B–200F (ZWJ included: the server refuses it, so a joined emoji splits),
     U+2028–202E, U+2060–2069 and U+FEFF. Event descriptions allow some of these (jc_clean_text), so they're left
     alone. The selection is kept in place. */
  var refused = /^ci_body_/.test(textarea.id) ? JC_INFO_REFUSED : null;
  function dropRefused(){
    var v = textarea.value;
    if (!refused || v.search(refused) < 0) return;
    var s = textarea.selectionStart, e = textarea.selectionEnd;
    function at(i){ return v.slice(0, i).replace(refused, "").length; }
    textarea.value = v.replace(refused, "");
    textarea.setSelectionRange(at(s), at(e));
  }
  textarea.addEventListener("input", function(){ dropRefused(); draw(); });
  dropRefused();
  draw();
}
