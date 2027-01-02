/* Events page — UC-C1 browse & sign up, UC-C2 archive stats (wireframe v4.1 bands
   05 + 07). Views: list · detail (tabs: Map · List · My home) · stats.
   ?id=<event uuid>[&tab=map|list|mine] → detail (archived events → stats);
   ?id=…&view=stats → stats.
   CONTRACT (plan premortem #1): jc_event_signup REPLACES the home's payload + note,
   so the form always sends the full set, prefilled from `mine`.
   The event uses the HOME's pin — there is no per-event pin to set here. A home with
   no pin is sent to the pin screen and straight back to this tab (T5.2 plan Q4).
   Event-day live controls (giant switch, supply, crowd reports) are T5.2 PR 5.
   One-place events (kind "venue", T5.2 PR 4b): the map shows the place, residents see HOW
   MANY households are coming (never which — the server sends no entries), no List tab,
   no home pin needed to sign up, and "full" / your spot number. */

var params = new URLSearchParams(location.search);
var EVENT_ID = params.get("id");
if (EVENT_ID && !/^[0-9a-f-]{36}$/i.test(EVENT_ID)) EVENT_ID = null;
var TABS = ["map", "list", "mine"];

var state = null, cfg = null, current = null, map = null;
var full = jcMapFull(function(){ return map; }, fitMap);   /* the map, bigger (assets/map.js); fitMap is hoisted */
var data = null;          /* last jc_event_get */
var tab = TABS.indexOf(params.get("tab")) >= 0 ? params.get("tab") : "map";
var editing = false;      /* My home tab: the sign-up form is open */

/* ---------- helpers ---------- */
/* a refusal: Events switched off meanwhile has its own screen, whatever was being done (RB3-j) */
function showErr(code){ if (code === "MODULE_OFF") show("off"); else jcShowErr(code); }
function isVenue(ev){ return !!ev && ev.kind === "venue"; }
function tabsFor(ev){ return isVenue(ev) ? ["map", "mine"] : TABS; }
function placeName(ev){ return ar() && ev.venue_name_ar ? ev.venue_name_ar : (ev.venue_name_en || ""); }
/* "12 households coming · 8 places left" / "Full" — counts only, never which homes */
function comingLine(n, ev, full){
  if (full) return jcT("ev_full");
  var line = jcFmt(n === 1 ? "ev_coming_1" : "ev_coming", { n: n });
  if (ev.capacity != null && ev.places_left != null) line += " · " + jcFmt(ev.places_left === 1 ? "ev_left_1" : "ev_left", { k: ev.places_left });
  return line;
}
/* page helpers: the shared copies in assets/api.js (structural audit SA-1) */
var msgBox = jcMsgBox, showOk = jcShowOk, on = jcOn, busy = jcBusy, ar = jcIsAr, hasPos = jcHasPos;
function title(ev){ return ar() && ev.title_ar ? ev.title_ar : ev.title_en; }
function desc(ev){ return ar() && ev.description_ar ? ev.description_ar : (ev.description_en || ""); }
function myHome(){ return state && state.me && state.me.home; }
function myLabel(){ return jcHomeLabel(myHome()); }
function fmtDate(iso, lang){   /* lang: a fixed language (the WhatsApp message carries both, WSH) */
  if (!iso) return "";
  return new Date(iso).toLocaleDateString((lang ? lang === "ar" : ar()) ? "ar-AE-u-nu-latn" : "en-GB",
    { day: "numeric", month: "short", timeZone: (cfg && cfg.tz) || "Asia/Dubai" });
}
/* the event's own day, in the community's time zone: "YYYY-MM-DD" for the date tile, "" for no date or an unreadable one … */
function evDay(iso){ var d = iso ? jcDateOf(iso, cfg) : ""; return jcIsDate(d) ? d : ""; }
/* … and "Wed 2 Dec" for the text (RB3-c) */
function fmtDay(iso){ var d = evDay(iso); return d ? jcDayText(d) : ""; }
/* the description's first line for a list card, as HTML: jcRich escapes it, then its own tags are dropped (RB3-c) */
function descLine(ev){ return jcRich(desc(ev).trim().split(/\r?\n/)[0]).replace(/<[^>]*>/g, ""); }
/* "non_food" → "Non food"; a schema may carry per-language labels:
   {label_en, label_ar, labels_en: {value: label}, labels_ar: {…}} */
function human(s){ s = String(s).replace(/_/g, " "); return s.charAt(0).toUpperCase() + s.slice(1); }
function fieldLabel(key, spec){ return (spec && (spec["label_" + jcLang()] || spec.label_en)) || human(key); }
function valueLabel(spec, v){
  if (typeof v === "boolean") return jcT(v ? "ev_yes" : "ev_no");
  if (spec && spec.type === "bool" && (v === "true" || v === "false")) return jcT(v === "true" ? "ev_yes" : "ev_no");  /* stats keys are strings */
  /* per choice: this language, else English, else the stored value (PR #27 review: a
     partly translated question must not drop the English wording of the rest) */
  return (spec && (jcOwn(spec["labels_" + jcLang()], v) || jcOwn(spec.labels_en, v))) || human(v);
}
/* Usable coordinates only (T5.1 review): anything else is "not on the map yet". */
function eventUrl(t){ return "../events/?id=" + encodeURIComponent(data.event.id) + "&tab=" + t; }
/* the pin screen, coming back to this event's My home tab when the pin is saved */
function pinUrl4Me(){ return "../home/?view=pin&next=" + encodeURIComponent(eventUrl("mine")); }
function goPin(){ location.href = pinUrl4Me(); }
/* The community's WhatsApp group (config links.whatsapp). Config is admin data, but a
   link must still be a real WhatsApp address — never javascript:/data:/elsewhere. */
function whatsappUrl(){
  var u = cfg && cfg.links && cfg.links.whatsapp;
  return (typeof u === "string" && /^https:\/\/(chat\.whatsapp\.com|wa\.me)\/[A-Za-z0-9_\/+-]+$/.test(u)) ? u : null;
}

/* ---------- Share to WhatsApp (WSH; email rule 8: community-wide news goes by WhatsApp, never email) ----------
   Organizers and this event's admins, on a live event that hasn't ended. One message in English, then Arabic; the link
   opens the event's Sign Up tab while sign-ups are open, else its map (both survive sign-in: jcSafeNext). */
function canShare(ev, canAdmin){ return canAdmin && ev.status === "live" && !ended(ev); }
function shareUrl(ev){
  return location.origin + location.pathname + "?id=" + encodeURIComponent(ev.id) + "&tab=" + (openNow(ev) ? "mine" : "map");
}
function sharePart(ev, lang){
  var t = (lang === "ar" && ev.title_ar) ? ev.title_ar : ev.title_en;
  var d = fmtDate(ev.starts_at, lang);
  return jcFmt(openNow(ev) ? "ev_wa_open" : ev.coming_soon ? "ev_wa_soon" : "ev_wa_closed",
    { t: d ? t + " · " + d : t, u: shareUrl(ev) }, lang);
}
function shareText(ev){ return sharePart(ev, "en") + "\n\n" + sharePart(ev, "ar"); }
function openShare(){
  var wa = whatsappUrl();
  var o = { id: "ev", text: shareText(data.event), group: jcWaGroupOk(wa) ? wa : null,
            groupKey: "ev_share_group", anyKey: "ev_share_any" };
  jcKeySheet("shareWin", '<p class="help">' + esc(jcT("ev_share_help")) + '</p>' + jcWaShareHtml(o) +
    '<p class="help" id="evWaSaid" role="status" aria-live="polite"></p>', "ev_share_title");
  var said = function(k){ return function(){ el("evWaSaid").textContent = jcT(k); }; };
  jcWaShareWire(o, said("pt_wa_copied"), said("pt_wa_copy_failed"));
}

/* ---------- looks + pins (T5.2 PR 5a) ----------
   Look = a preset the app knows (colours in tokens.css, a mark here); anything else is plain.
   Pins (Halloween parity): FILL = availability (look colour · dark with a red ? = neighbours say
   they're out · grey = done), RING = the question marked "ring", ICON = the question marked "glyph";
   a choice listed in allergy_friendly gets the teal icon; a ring choice listed in ring_split ("both
   gates") draws half in each of the first two other choices' colours (Halloween parity, 5a.1).
   Colour never carries meaning alone: done shows ✕, reported shows ?, and the key under the map
   names every ring and icon. */
var LOOK_MARKS = { halloween: "🎃", haq_al_laila: "🌙", gathering: "🤝", market: "🛍️", yard_sale: "🏷️",
                   holiday_lights: "✨" };                                       /* R2b-2 */
/* treat nights say "out of treats"; everything else says "done" (Halloween copy rule) */
var TREAT_LOOKS = { halloween: true, haq_al_laila: true };
function outKey(ev, kind){ return TREAT_LOOKS[lookOf(ev)] === true ? "ev_out_treats" : kind; }
function lookOf(ev){ return ev && jcOwn(LOOK_MARKS, ev.look) ? ev.look : null; }
function setLook(look){
  if (look) document.documentElement.setAttribute("data-look", look);
  else document.documentElement.removeAttribute("data-look");
  jcThemeApply();   /* LGT-d: a night event's page is dark, so the browser's bar is too */
}
/* the questions that drive the ring and the icon: {key, spec} or null */
function pinField(ev, which){
  var fields = (ev.payload_schema && ev.payload_schema.fields) || {};
  var keys = Object.keys(fields);
  for (var i = 0; i < keys.length; i++) {
    var f = fields[keys[i]];
    if (f && f.type === "enum" && f.pin === which) return { key: keys[i], spec: f };
  }
  return null;
}
function allergyFriendly(spec, v){
  return !!spec && Array.isArray(spec.allergy_friendly) && spec.allergy_friendly.indexOf(v) >= 0;
}
/* emoji counted as people see them (🛋️ is one, 🍬🎃 two) */
function glyphCount(g){
  if (window.Intl && Intl.Segmenter) return Array.from(new Intl.Segmenter().segment(g)).length;
  return Array.from(g).length;
}
/* the icon for one answer — organizer-typed, so escaped; two or more emoji shrink to fit the pin
   (Halloween's 🍬🎃, review M1) */
function glyphHtml(spec, v){
  var g = spec && jcOwn(spec.glyphs, v);
  return g ? '<span class="gl' + (allergyFriendly(spec, v) ? ' teal' : '') + (glyphCount(g) > 1 ? ' multi' : '') + '">' + esc(g) + '</span>' : '';
}
/* "done" | "reported" | null — what the server says about this home tonight */
function pinState(e){ return e.live_state === "done" ? "done" : e.reported_out ? "reported" : null; }
/* the ring for one answer: ' r<n>' (one colour) or ' rs' plus a split border-color, from the first
   two choices that aren't themselves split. Indexes only — nothing typed reaches the HTML. */
function ringOf(spec, v){
  var vals = (spec && spec.values) || [], i = vals.indexOf(v);
  if (i < 0) return { cls: "", style: "" };
  var split = Array.isArray(spec.ring_split) ? spec.ring_split : [];
  if (split.indexOf(v) >= 0) {
    var others = vals.filter(function(x){ return split.indexOf(x) < 0; });
    if (others.length >= 2) {
      var a = "var(--jc-ring-" + (vals.indexOf(others[0]) % 6) + ")", b = "var(--jc-ring-" + (vals.indexOf(others[1]) % 6) + ")";
      return { cls: " rs", style: ' style="border-color:' + a + ' ' + b + ' ' + b + ' ' + a + '"' };
    }
  }
  return { cls: " r" + (i % 6), style: "" };
}
function ringClass(f, e){ return f ? ringOf(f.spec, e.payload && e.payload[f.key]) : { cls: "", style: "" }; }
function pinIcon(e){
  var ev = data.event, st = pinState(e), gf = pinField(ev, "glyph");
  var inner = st === "done" ? "✕" : st === "reported" ? "?" : gf ? glyphHtml(gf.spec, e.payload && e.payload[gf.key]) : "";
  var ring = ringClass(pinField(ev, "ring"), e);
  return jcGlyphPin({ inner: inner, cls: (st ? " " + st : "") + ring.cls, style: ring.style, size: 32 });   /* IM-2: shared (map.js) */
}
/* the map key, one row each: icons · gates (rings) · tonight's states — wraps, never scrolls
   sideways (5a.1: the gate chips sat off-screen) */
function legendHtml(ev){
  var icons = [], rings = [], states = [], supply = [], gf = pinField(ev, "glyph"), rf = pinField(ev, "ring"), feats = ev.features || {};
  if (gf) (gf.spec.values || []).forEach(function(v){
    var g = glyphHtml(gf.spec, v);
    if (g) icons.push('<span class="chip">' + g + ' ' + esc(valueLabel(gf.spec, v)) + '</span>');
  });
  if (rf) (rf.spec.values || []).forEach(function(v){
    var r = ringOf(rf.spec, v);
    rings.push('<span class="chip"><i class="ringdot' + r.cls + '"' + r.style + '></i>' + esc(valueLabel(rf.spec, v)) + '</span>');
  });
  if (feats.giant_switch) states.push('<span class="chip"><i class="ringdot st done">✕</i>' + esc(jcT(outKey(ev, "ev_legend_done"))) + '</span>');
  if (feats.crowd_reports) states.push('<span class="chip"><i class="ringdot st reported">?</i>' + esc(jcT("ev_legend_reported")) + '</span>');
  if (feats.supply === true) SUPPLY.forEach(function(n){
    supply.push('<span class="chip">' + gaugeHtml(n) + esc(jcT("ev_supply_" + n)) + '</span>');
  });
  /* a heading per row: the question itself for icons / gates (the organizer's wording) */
  var rows = [[gf ? fieldLabel(gf.key, gf.spec) : "", icons], [rf ? fieldLabel(rf.key, rf.spec) : "", rings],
              [jcT("ev_legend_states"), states], [jcT("ev_legend_supply"), supply]]
    .filter(function(r){ return r[1].length; });
  return rows.length ? '<div class="legend">' + rows.map(function(r){
    return '<h3>' + esc(r[0]) + '</h3><div class="row">' + r[1].join("") + '</div>';
  }).join("") + '</div>' : '';
}
/* "Map Labels": the key in a popup window instead of under the map (Zee: "looks very messy") */
function openLabels(){ jcKeySheet("labels", legendHtml(data.event)); }   /* the kit's key window (assets/map.js) */

function show(name){
  /* state first: map.remove() fires popupclose, which must not draw onto a dying map (review R1) */
  var old = map;
  map = null; homeLayer = null; popupOpen = false; openPopup = null; pendingRepaint = false; mineShown = null;
  full.reset();   /* any redraw: the map is back in the page */
  jcMapRemove(old);
  current = name;
  setLook(name === "list" || name === "off" ? null : lookOf(data && data.event));
  jcBack(name === "list" || name === "off" ? null : "./", "ev_back");   /* back to the events list, in the top bar */
  jcHelp(name === "off" ? null : name === "detail" ? "event" : "events");
  document.body.classList.remove("evfit");
  var refocus = jcFocusKeep();
  VIEWS[name]();
  refocus();
}

/* "Wed 2 Dec · Sign-ups open · 37 homes in" — redrawn on each event-day refresh */
function headSub(ev, entries){
  var count = isVenue(ev) ? comingLine(ev.households_in || 0, ev, ev.places_left === 0)
                          : jcFmt("ev_homes_in", { n: entries.length });
  return [fmtDay(ev.starts_at), jcT(ended(ev) ? "ev_ended" : ev.coming_soon ? "ev_soon" : ev.signups_open ? "ev_open" : "ev_closed"),
          ev.coming_soon ? null : count].filter(Boolean).join(" · ");
}

/* ---------- EVL: the kinds of events, and the request (FBR's form: assets/feedback.js) ---------- */
/* the organizers' templates minus Blank, in their order (LOOK_MARKS keys; evl.spec.js pins them to admin/core.js) */
var EVL_KINDS = Object.keys(LOOK_MARKS);
function askHtml(){
  return '<div class="row evreq"><button class="btn ghost" type="button" id="evRequest" aria-haspopup="dialog">' +
      esc(jcT("fbr_reason_event_request")) + '</button></div>';
}
/* fold: something is planned, so Request an Event is above the events and the kinds can be folded; open on every visit (KOP) */
function kindsHtml(fold){
  var kinds = '<div class="explain tap" id="evKinds">' + jcExplainHtml(EVL_KINDS.map(function(k){
      return { icon: "events", b: jcT("tpl_" + k), t: jcT("evl_kind_" + k), attr: { "data-kind": k } };
    }), { tap: true }) + '</div>';
  return fold ? jcFoldHtml("evKindsFold", jcT("evl_kinds"), kinds, { cls: "evfold", open: true })
              : '<h2 class="group" id="evKindsHead">' + esc(jcT("evl_kinds")) + '</h2>' + kinds + askHtml();
}
function requestEvent(topic){
  jcFeedbackOpen({ reason: "event_request", page: "events", cfg: cfg,
    topics: EVL_KINDS.map(function(k){ return { key: k, label: jcT("tpl_" + k) }; }), topic: topic });
}
function kindsWire(){
  Array.prototype.forEach.call(document.querySelectorAll("#evKinds [data-kind]"), function(b){
    b.addEventListener("click", function(){ requestEvent(b.dataset.kind); });
  });
  el("evRequest").addEventListener("click", function(){ requestEvent(""); });
}

/* ---------- views ---------- */
var VIEWS = {
  off: function(){
    editing = false;
    jcSectionOff("events", "evOff", cfg, state && state.me, paint);
  },
  list: function(){
    el("view").innerHTML = jcModHead("events", jcModTitle("events")) + (jcModuleOn(cfg, "events") ? jcIntroHtml("events") : "") +   /* FRM-c row 5: no intro with Events off */ '<p class="sub">' + esc(jcT("ev_sub")) + '</p>' +
      msgBox() + '<div id="lists"><p class="sub">' + esc(jcT("working")) + '</p></div>';
    rpc("jc_events_list").then(function(evs){
      /* upcoming: soonest first (undated last); past: most recent first (server order) */
      function when(e){ return Date.parse(e.starts_at) || Infinity; }
      var live = evs.filter(function(e){ return e.status === "live" && !ended(e); })
                    .sort(function(a, b){ return when(a) - when(b); });
      /* R2a (D2): ended-but-not-yet-closed events lead Past (most recent end first) */
      var past = evs.filter(ended).sort(function(a, b){ return Date.parse(b.ends_effective) - Date.parse(a.ends_effective); })
                    .concat(evs.filter(function(e){ return e.status === "archived"; }));
      /* Admin badge: organizers (events / community scope) on every event; event admins
         (T5.2 PR A/B) only on the events they run */
      var scopes = (state.me && state.me.admin_scopes) || [];
      var organizer = scopes.indexOf("events") >= 0 || scopes.indexOf("community") >= 0;
      var runs = (state.me && state.me.admin_events) || [];
      /* live: View + Sign up (only while sign-ups are open and this home isn't in);
         no status pill — the button says it. Past: the whole card opens the numbers. */
      function row(e){
        var url = "?id=" + encodeURIComponent(e.id);
        var over = e.status === "archived" || ended(e), mine = e.my_status === "in", day = evDay(e.starts_at);
        var soon = e.coming_soon && !over;               /* T5.4: the label says it; no count yet */
        var line = [fmtDay(e.starts_at), soon ? null : isVenue(e)
          /* households_in = every "in" household, as the event page counts (homes_in skips hidden ones) */
          ? (e.status === "archived" ? jcFmt("ev_came", { n: e.homes_in || 0 })
             : comingLine(e.households_in != null ? e.households_in : (e.homes_in || 0), {}, e.full))
          : jcFmt("ev_homes_in", { n: e.homes_in || 0 })];
        if (isVenue(e) && placeName(e)) line.splice(1, 0, jcFmt("ev_at", { v: placeName(e) }));
        if (e.status !== "archived") {                   /* a past card says nothing about sign-ups (See the numbers is under it) */
          if (ended(e)) line.push(jcT("ev_ended"));
          else if (!soon && !e.signups_open) line.push(jcT("ev_closed"));
        }
        if (mine && over) line.push(jcT("ev_mine_past"));   /* E7: past tense */
        var first = over ? "" : descLine(e);
        var labels = (soon ? '<span class="chip warn soon">' + esc(jcT("coming_soon")) + '</span>' : '') +
          (mine && !over ? '<span class="chip good">' + esc(jcT("ev_home_in")) + '</span>' : '');
        var info = (day ? jcDateTileHtml(day) : '<span class="jctile">' + jcIcon("events", 26) + '</span>') + '<span class="evinfo">' +
          '<b>' + (lookOf(e) ? '<span class="mark" aria-hidden="true">' + LOOK_MARKS[lookOf(e)] + '</span> ' : '') +
          (e.status === "archived" ? esc(title(e)) : '<a class="evopen cardtap" href="' + url + '">' + esc(title(e)) + '</a>') +
          '</b><small>' + esc(line.filter(Boolean).join(" · ")) + '</small>' +
          (first ? '<span class="evdesc" dir="auto">' + first + '</span>' : '') +
          (labels ? '<span class="evlabels">' + labels + '</span>' : '') +
          /* E7: the past card is one link; this says where it goes, in link colour */
          (e.status === "archived" ? '<span class="evmore">' + esc(jcT("ev_see_numbers")) + '</span>' : '') + '</span>';
        /* the card wears its event's look (tokens.css [data-look]) */
        var lk = lookOf(e) ? ' data-look="' + lookOf(e) + '"' : '';
        if (e.status === "archived") {
          return '<li data-event="' + esc(e.slug) + '"><a class="evcard"' + lk + ' href="' + url + '"><span class="evtop">' + info + '</span></a></li>';
        }
        return '<li class="evcard tapcard"' + lk + ' data-event="' + esc(e.slug) + '">' +
          '<div class="evtop">' + info +
            (organizer || runs.indexOf(e.id) >= 0 ? '<a class="badge" href="../admin/?event=' + encodeURIComponent(e.id) + '">' + esc(jcT("ev_admin")) + '</a>' : '') +
          '</div>' +
          /* UI review #4: the whole card opens the event (the title's link stretches over it, .evopen); Sign Up is the
             card's only button */
          (openNow(e) && e.my_status !== "in" && !e.full
            ? '<div class="evacts"><a class="btn" href="' + url + '&amp;tab=mine">' + esc(jcT("ev_signup_cta")) + '</a></div>' : '') +
          '</li>';
      }
      /* EVL, RB3-c, RQT: Request an Event, upcoming, then the Kinds of Events (open, can be folded while something is planned), then past
         events folded under one line (closed on every visit). Drawn only once the list came back, so a section that is
         off shows no kinds or button. */
      el("lists").innerHTML =
        (live.length ? askHtml() + '<ul class="evlist">' + live.map(row).join("") + '</ul>'
                     : jcEmptyHtml("evNone", "frm_ev", { b: "fbr_reason_event_request" })) +   /* FRM-a: its button is Request an Event below */
        kindsHtml(live.length > 0) +
        (past.length ? jcFoldHtml("evPast", jcFmt("evl_past", { n: past.length }), '<ul class="evlist">' + past.map(row).join("") + '</ul>', { cls: "evfold" }) : '');
      kindsWire();
    }, function(e){
      el("lists").innerHTML = "";
      showErr(e.code);
    });
  },

  /* Halloween-site layout: the event header, then tabs. My home holds everything about
     MY home's sign-up — no map there: the event uses the home's pin. */
  detail: function(){
    var ev = data.event, entries = data.entries || [];
    var tabs = tabsFor(ev);
    if (tabs.indexOf(tab) < 0) tab = "map";   /* ?tab=list on a one-place event */
    var look = lookOf(ev);
    /* Admin: community admins / organizers, and this event's own admins (Zee, 2026-11-06) — on the title's line,
       at its end, so it never pushes the title and the map down (Zee, 2026-11-07) */
    var sc = (state.me && state.me.admin_scopes) || [];
    var canAdmin = sc.indexOf("community") >= 0 || sc.indexOf("events") >= 0 ||
                   ((state.me && state.me.admin_events) || []).indexOf(ev.id) >= 0;
    el("view").innerHTML =
      '<div class="evhead">' +
        /* the look's mark; Haq al Laila leads with its Arabic tagline in both languages, with its meaning under it in
           English (Zee 2026-11-14: keep the Arabic, add an English line) */
        /* Zee 2026-11-14: the English meaning and the Arabic on one line (it wraps only if a phone is too narrow) */
        (look === "haq_al_laila" ? '<div class="taglines">' + (ar() ? '' : '<p class="tagline-en">' + esc(jcT("look_tagline_haq_al_laila_en")) + '</p>') +
          '<p class="tagline" lang="ar" dir="rtl">' + esc(jcT("look_tagline_haq_al_laila")) + '</p></div>' : '') +
        '<div class="evtitle"><h1>' + (look ? '<span class="mark" aria-hidden="true">' + LOOK_MARKS[look] + '</span> ' : '') + esc(title(ev)) + '</h1>' +
        (canShare(ev, canAdmin) ? '<button type="button" class="lang adminbtn" id="evShare" aria-haspopup="dialog">' + esc(jcT("ev_share")) + '</button>' : '') +
        (canAdmin ? '<a class="lang adminbtn" id="evAdmin" href="../admin/?event=' + encodeURIComponent(ev.id) + '">' + esc(jcT("ev_admin")) + '</a>' : '') +
        '</div>' +
        '<p class="sub" id="evsub">' + esc(headSub(ev, entries)) + '</p>' +
        /* two lines, then "More" — the map stays above the fold (Zee, 2026-11-04) */
        /* formatted with the editor's markers — jcRich escapes everything first (rich.js) */
        (desc(ev) ? '<div class="desc rich" id="desc" dir="auto">' + jcRich(desc(ev)) + '</div>' +
          '<button type="button" class="more" id="descMore" hidden>' + esc(jcT("ev_more")) + '</button>' : '') +
        safetyHtml(ev) + '</div>' +
      /* my own entry: "Sign Up" until this home is in, then "My Sign-Up" (Zee, 2026-11-05) */
      jcTabsHtml("tab-", tabs, tab, function(t){
        return jcT(t !== "mine" ? "ev_tab_" + t : (data.mine && data.mine.status === "in" ? "ev_tab_mine" : "ev_tab_signup"));
      }, title(ev), "body") +
      '<div id="banner"></div>' +                                   /* event day (5b) */
      '<p class="upd" id="upd" aria-live="polite" hidden></p>' +
      msgBox() +
      '<div ' + jcTabPanel("tab-", tab, "body") + '></div>' +
      (canShare(ev, canAdmin) ? jcKeySheetHtml("shareWin") : '');
    paintDay();
    on("evShare", openShare);
    jcTabsWire("tab-", tabs, function(t){
      tab = t; editing = false;
      jcSetUrl("id=" + encodeURIComponent(ev.id) + "&tab=" + t);
      show("detail");
    });
    /* not signed up yet: the Sign Up tab is filled like the list's Sign Up button — a grey tab next to Map
       went unnoticed (tester, 2026-11-15). Same rule as the list card's button. */
    var mineTab = el("tab-mine");
    if (mineTab) mineTab.classList.toggle("cta", openNow(ev) && !(data.mine && data.mine.status === "in") &&
      !(isVenue(ev) && ev.places_left === 0));
    wireDesc();
    if (tab === "map") renderMap(entries);
    else if (tab === "list") renderList(entries, "");
    else if (editing) renderForm();
    else renderMine();
  },

  stats: function(){
    var ev = data.event, st = data.stats || {};
    var byVillage = st.by_village || {}, byType = st.by_type || {};
    var venue = isVenue(ev);                /* one place: totals only — the server keeps no village split */
    var fields = (ev.payload_schema && ev.payload_schema.fields) || {};
    function bars(obj, labelOf){
      var keys = Object.keys(obj).sort(function(a, b){ return obj[b] - obj[a]; });
      var max = Math.max.apply(null, keys.map(function(k){ return obj[k]; }).concat([1]));
      return '<div class="bars">' + keys.map(function(k){
        return '<div class="bar"><span>' + esc(labelOf(k)) + '</span><i style="width:' + Math.round(100 * obj[k] / max) + '%"></i><em>' +
          esc(obj[k]) + '</em></div>';
      }).join("") + '</div>';
    }
    var html = '<h1>' + esc(title(ev)) + '</h1><p class="sub">' + esc(jcT("st_title")) +
        (ev.status === "archived" && ev.ends_at ? ' · ' + esc(fmtDay(ev.ends_at)) : '') + '</p>' + msgBox() +
      (venue
        ? '<div class="big"><div><b>' + esc(st.homes || 0) + '</b><span>' + esc(jcT("st_households")) + '</span></div></div>' +
          (placeName(ev) ? '<p class="help">' + esc(jcFmt("ev_at", { v: placeName(ev) })) + '</p>' : '')
        : '<div class="big"><div><b>' + esc(st.homes || 0) + '</b><span>' + esc(jcT("st_homes")) + '</span></div>' +
            /* H26: a village listed at 0 (not delivered yet) is shown as a bar, never counted as taking part */
            '<div><b>' + esc(Object.keys(byVillage).filter(function(k){ return byVillage[k] > 0; }).length) + '</b><span>' + esc(jcT("st_villages")) + '</span></div>' +
            '<div><b>' + esc(st.done || 0) + '</b><span>' + esc(jcT(treatKey(ev, "st_done"))) + '</span></div></div>' +   /* E6 */
          '<h2 class="group">' + esc(jcT("st_by_village")) + '</h2>' + bars(byVillage, function(k){ return jcVillageName(cfg, k); })) +
      (Object.keys(byType).length ? '<h2 class="group">' + esc(jcT("st_by_type")) + '</h2>' +
        bars(byType, function(k){ return jcT("type_" + k); }) : '');
    var legacy = st.legacy || {};
    function num(n){ return n == null || isNaN(n) ? "–" : Number(n).toLocaleString(ar() ? "ar-AE-u-nu-latn" : "en-GB"); }
    function bigRow(cells){
      return '<div class="big">' + cells.map(function(c){
        return '<div><b>' + esc(c[0]) + '</b><span>' + esc(c[1]) + '</span></div>';
      }).join("") + '</div>';
    }
    Object.keys(st.payload || {}).forEach(function(k){
      html += '<h2 class="group">' + esc(fieldLabel(k, fields[k])) + '</h2>' +
        bars(st.payload[k], function(v){ return valueLabel(fields[k], v); });
      /* H26: a hand-recorded season may carry the teal-pumpkin count under its allergy-friendly question */
      if (legacy.non_food_offered != null && fields[k] && Array.isArray(fields[k].allergy_friendly)) {
        html += '<p class="help">' + esc(jcFmt("h26_teal", { n: num(legacy.non_food_offered) })) + '</p>';
      }
    });
    /* H26: hand-recorded season totals (the original site's traffic and sign-up counts), when the snapshot has them */
    var tr = legacy.traffic;
    if (tr) {
      html += '<h2 class="group">' + esc(jcT("h26_night")) + '</h2>' + bigRow([
        [num(tr.unique_visitors), jcT("h26_visitors")],
        [num(tr.map_loads), jcT("h26_map_loads")],
        [num(tr.peak_visitors), jcFmt("h26_peak", { h: tr.peak_hour || "–" })]]);
    }
    if (legacy.entries_total != null) {
      html += '<h2 class="group">' + esc(jcT("h26_signups")) + '</h2>' + bigRow([
        [num(legacy.entries_total), jcT("h26_entries")],
        [num(legacy.removed || 0), jcT("h26_removed")],
        [num(legacy.peak_snapshot_homes || 0), jcT("h26_peak_homes")]]);
    }
    if (Array.isArray(legacy.signup_window) && legacy.signup_window.length === 2) {
      html += '<p class="help">' + esc(jcFmt("h26_window", { a: fmtDate(legacy.signup_window[0]), b: fmtDate(legacy.signup_window[1]) })) + '</p>';
    }
    if (st.legacy) html += '<p class="help">' + esc(jcT("st_baseline")) + '</p>';
    el("view").innerHTML = html;
  }
};

/* ---------- My home tab: my sign-up, or the form ---------- */
function renderMine(){
  var ev = data.event, mine = data.mine, h = myHome();
  var isIn = mine && mine.status === "in";
  var html = "";
  /* the organizers' note to MY home (Halloween parity: "your pin looks misplaced…") */
  if (mine && mine.org_note) {
    html += '<div class="orgnote" role="note"><b>' + esc(jcT("ev_org_note")) + '</b><p>' + esc(mine.org_note) + '</p></div>';
  }
  /* R2b-1: an organizer removed this sign-up (when, never who); signing up again clears it */
  if (h && mine && !isIn && mine.org_withdrawn_at) {
    html += '<p class="status orgline" role="note">' + esc(jcT("ev_org_removed")) + '</p>';
  }
  if (!h) {
    html += jcNoHomeHtml("evNoHome", "ev_no_home");
  } else if (isIn) {
    html += liveHtml();                          /* event day: the switch + supply, first */
    /* R2b-1: an organizer changed the switch, supply or pin; the household's own tap clears it */
    if (mine.org_adjusted_at && fmtStamp(mine.org_adjusted_at)) {
      /* the time in its own direction (U+2068 … U+2069 isolate): Latin digits + AM/PM never reorder inside Arabic */
      html += '<p class="status orgline" role="note">' +
        esc(jcFmt("ev_org_adjusted", { t: "⁨" + fmtStamp(mine.org_adjusted_at) + "⁩" })) + '</p>';
    }
    var fields = (ev.payload_schema && ev.payload_schema.fields) || {};
    /* UI review #3: the shared label → value list (jcFactsHtml, as Pets and Cats); the note has its label too */
    var rows = Object.keys(fields).filter(function(k){ return mine.payload && mine.payload[k] !== undefined; }).map(function(k){
      var v = mine.payload[k];
      return [fieldLabel(k, fields[k]), fields[k].type === "text" ? String(v) : valueLabel(fields[k], v)];
    });
    if (mine.note) rows.push([jcT("ev_note_h"), mine.note]);
    html += '<p class="status ok">' + esc(jcFmt(isVenue(ev) ? "ev_venue_in" : "ev_signed_up", { h: myLabel() })) + '</p>' +
      (isVenue(ev) && ev.spots
        ? '<p class="spot">' + (mine.spot ? esc(jcFmt("ev_your_spot", { s: mine.spot })) : esc(jcT("ev_spot_pending"))) + '</p>' : '') +
      (rows.length ? jcFactsHtml(rows, "evAnswers") : '') +
      /* R2a (U1): an organizer hid this sign-up — say so (homes can't be hidden any more, HH 2026-11-11) */
      (!isVenue(ev) && mine.hidden ? '<p class="help notshown" role="note">' + esc(jcT("ev_not_shown")) + '</p>' : '') +
      (isVenue(ev) ? '' : pinLine(h)) +
      (openNow(ev) ? '<button class="btn" type="button" id="toSignup">' + esc(jcFmt("ev_update_btn", { h: myLabel() })) + '</button>' : '') +
      (ended(ev) ? '<p class="help">' + esc(jcT("ev_ended_help")) + '</p>'
                 : '<button class="btn ghost" type="button" id="withdraw">' + esc(jcFmt("ev_withdraw", { h: myLabel() })) + '</button>');
  } else if (ended(ev)) {
    html += '<p class="help">' + esc(jcT("ev_ended_help")) + '</p>';
  } else if (!ev.signups_open) {
    html += '<p class="help">' + esc(jcT(ev.coming_soon ? "ev_soon_help" : "err_SIGNUPS_CLOSED")) + '</p>';
  } else if (isVenue(ev) && ev.places_left === 0) {
    html += '<p class="help">' + esc(jcT("err_FULL")) + '</p>';
  } else if (isVenue(ev)) {
    /* one place: the venue is the pin — the home's own pin isn't needed */
    html += '<button class="btn" type="button" id="toSignup">' + esc(jcFmt("ev_signup_btn", { h: myLabel() })) + '</button>';
  } else if (!hasPos(h)) {
    /* no pin → the pin screen, then straight back here (never a refusal) */
    html += '<p class="help">' + esc(jcFmt("ev_pin_first", { h: myLabel() })) + '</p>' +
      '<a class="btn" id="toPin" href="' + esc(pinUrl4Me()) + '">' + esc(jcT("ev_pin_first_btn")) + '</a>';
  } else {
    html += pinLine(h) +
      '<button class="btn" type="button" id="toSignup">' + esc(jcFmt("ev_signup_btn", { h: myLabel() })) + '</button>';
  }
  var wa = whatsappUrl();
  if (wa) html += '<a class="btn ghost" target="_blank" rel="noopener" href="' + esc(wa) + '">' + esc(jcT("ev_whatsapp")) + '</a>';
  el("body").innerHTML = '<div class="cta" id="cta">' + html + '</div>';
  mineShown = mineKey();
  wireLive();
  on("toSignup", function(){
    if (!isVenue(ev) && !hasPos(myHome())) return goPin();
    editing = true; show("detail");
  });
  on("withdraw", function(){
    if (!window.confirm(jcFmt("ev_withdraw_confirm", { h: myLabel() }))) return;
    busy("withdraw", true);
    gen++;                                   /* a refresh already on its way is now stale (review R4) */
    rpc("jc_entry_withdraw", { p_event: ev.id }).then(function(d){
      data = d; show("detail"); showOk(jcFmt("ev_withdrawn", { h: myLabel() }));
    }, function(e){ busy("withdraw", false); showErr(e.code); });
  });
}

/* "📍 Villa 12's pin is on the map — Change": the home's pin, edited on My Home */
function pinLine(h){
  return hasPos(h)
    ? '<p class="help pinline">' + esc(jcFmt("ev_pin_line", { h: myLabel() })) + ' <a href="' + esc(pinUrl4Me()) + '">' + esc(jcT("ev_pin_change")) + '</a></p>'
    : '<p class="help pinline">' + esc(jcT("ev_no_pin_nudge")) + ' <a href="' + esc(pinUrl4Me()) + '">' + esc(jcT("ev_pin_it")) + '</a></p>';
}

function renderForm(){
  var ev = data.event, mine = data.mine || {};
  var prev = mine.status === "in" ? (mine.payload || {}) : {};
  var fields = (ev.payload_schema && ev.payload_schema.fields) || {};
  var chosen = {};
  Object.keys(prev).forEach(function(k){ chosen[k] = prev[k]; });
  var html = '<h2 class="formtitle">' + esc(jcFmt(mine.status === "in" ? "ev_update_btn" : "ev_signup_btn", { h: myLabel() })) + '</h2>' +
    '<form class="panel" id="form" novalidate>';
  Object.keys(fields).forEach(function(k){
    var spec = fields[k] || {};
    var lab = '<legend>' + esc(fieldLabel(k, spec)) + (spec.required ? ' <span class="req">(' + esc(jcT("ev_required")) + ')</span>' : '') + '</legend>';
    if (spec.type === "enum" || spec.type === "bool") {
      var vals = spec.type === "bool" ? [true, false] : (spec.values || []);
      html += '<fieldset class="field">' + lab + '<div class="opts">' + vals.map(function(v){
        return '<button type="button" data-field="' + esc(k) + '" data-value="' + esc(JSON.stringify(v)) + '" aria-pressed="' +
          (chosen[k] === v) + '">' + esc(valueLabel(spec, v)) + '</button>';
      }).join("") + '</div></fieldset>';
    } else {
      html += '<label class="field">' + esc(fieldLabel(k, spec)) +
        (spec.required ? ' <span class="req">(' + esc(jcT("ev_required")) + ')</span>' : '') +
        '<input type="text" data-text="' + esc(k) + '" maxlength="' + esc(spec.max || 200) + '"></label>';
    }
  });
  html += '<label class="field">' + esc(jcT(isVenue(ev) ? "ev_note_venue" : "ev_note")) + '<textarea id="note" maxlength="280"></textarea></label>' +
    '<p class="help">' + esc(jcT(isVenue(ev) ? "ev_note_venue_help" : "ev_note_help")) + '</p>' +
    '<button class="btn" id="go" type="submit">' + esc(jcT("ev_save")) + '</button>' +
    '<button class="btn ghost" id="cancel" type="button">' + esc(jcT("ev_cancel")) + '</button></form>';
  el("body").innerHTML = html;
  /* no selectors built from schema keys (T5.1 review): match on dataset values instead */
  var texts = Array.prototype.slice.call(document.querySelectorAll("#form [data-text]"));
  var opts = Array.prototype.slice.call(document.querySelectorAll("#form [data-field]"));
  texts.forEach(function(i){
    i.value = i.defaultValue = prev[i.dataset.text] != null ? String(prev[i.dataset.text]) : "";
  });
  el("note").value = el("note").defaultValue = mine.status === "in" ? (mine.note || "") : "";
  opts.forEach(function(b){
    b.addEventListener("click", function(){
      var k = b.dataset.field;
      chosen[k] = JSON.parse(b.dataset.value);
      opts.forEach(function(x){ if (x.dataset.field === k) x.setAttribute("aria-pressed", String(x === b)); });
    });
  });
  on("cancel", function(){ editing = false; show("detail"); });
  el("form").addEventListener("submit", function(ev2){
    ev2.preventDefault();
    /* the FULL payload — every answer + the note — never a partial update */
    var payload = {}, missing = false;
    Object.keys(fields).forEach(function(k){
      var spec = fields[k] || {};
      if (spec.type === "text") {
        var input = texts.filter(function(i){ return i.dataset.text === k; })[0];
        var t = input ? input.value.trim() : "";
        if (t) payload[k] = t;
      } else if (chosen[k] !== undefined) {
        payload[k] = chosen[k];
      }
      if (spec.required && payload[k] === undefined) missing = true;
    });
    if (missing) return showErr("PAYLOAD_INCOMPLETE");
    var note = el("note").value.trim();
    if (note) payload.note = note;
    busy("go", true);
    gen++;
    rpc("jc_event_signup", { p_event: ev.id, p_payload: payload }).then(function(d){
      data = d; editing = false; show("detail"); showOk(jcT("ev_saved"));   /* UI review #2: the status line below says who's in */
    }, function(e){
      if (e.code === "NO_PIN") return goPin();   /* server safety net (T5.2 PR 3): same redirect */
      if (e.code === "FULL") {                   /* the last place went meanwhile: show the new count */
        return rpc("jc_event_get", { p_event: ev.id }).then(function(d){
          data = d; editing = false; show("detail"); showErr("FULL");
        }, function(){ editing = false; show("detail"); showErr("FULL"); });   /* never back into the same form (review) */
      }
      busy("go", false); showErr(e.code);
    });
  });
}

/* ---------- event day (T5.2 PR 5b) ----------
   From 2 h before the start until the end: the household's two-sided switch + supply levels,
   neighbours' "they're out" reports, and a refresh every 2 minutes while the page is in view.
   Undated events never get an event day; a start with no end runs 6 h. */
var LEAD_MS = 2 * 3600e3, NO_END_MS = 6 * 3600e3;
var REFRESH_MS = window.JC_REFRESH_MS || 120000;   /* JC_REFRESH_MS: tests only */
var lastAt = null, stale = false;   /* when `data` last came from the server; the last refresh failed */
var acting = false, gen = 0;        /* an event-day action in flight; bumps so an older refresh is dropped */
var reported = {};
var staleAfterReport = false;                  /* entries this device reported — memory only (the server dedups too) */

function eventDay(ev){
  if (!ev || ev.status !== "live" || isVenue(ev) || !ev.starts_at) return false;
  /* R2a: the server's end (ends_effective) wins — one rule for "event day" and "ended"; NO_END_MS is the fallback */
  var s = Date.parse(ev.starts_at), e = ev.ends_effective ? Date.parse(ev.ends_effective)
        : ev.ends_at ? Date.parse(ev.ends_at) : s + NO_END_MS, now = Date.now();
  return now >= s - LEAD_MS && now <= e;
}
/* R2a (D2): an event past its end takes no sign-ups or withdrawals; it shows under Past until it closes */
/* the server says so; between refreshes the server's end time decides (the page may stay open past it) */
function ended(ev){
  return !!(ev && ev.status === "live" && (ev.ended === true || (ev.ends_effective && Date.parse(ev.ends_effective) < Date.now())));
}
function openNow(ev){ return !!(ev && ev.signups_open && !ended(ev)); }
function feat(ev, k){ return !!(ev && ev.features && ev.features[k] === true); }
/* treat nights say "Handing Out / Out of Treats"; other events "Open / Done" (key + "_treats") */
function treatKey(ev, k){ return TREAT_LOOKS[lookOf(ev)] === true ? k + "_treats" : k; }
var SUPPLY = [3, 2, 1, 0];          /* Plenty · Some left · Running low · Almost out (server: 0–3) */
/* "▮▮▮▯ Supply: Some left" — a four-bar gauge, like a phone battery (Zee, 2026-11-05) */
function gaugeHtml(level){
  return '<span class="gauge" aria-hidden="true">' + [0, 1, 2, 3].map(function(i){
    return '<i' + (i <= level ? ' class="on"' : '') + '></i>';
  }).join("") + '</span>';
}
function supplyLine(e){
  if (!feat(data.event, "supply") || pinState(e) || SUPPLY.indexOf(e.supply_level) < 0) return "";
  return '<div class="supply">' + gaugeHtml(e.supply_level) + esc(jcFmt("ev_supply_line", { s: jcT("ev_supply_" + e.supply_level) })) + '</div>';
}
/* 24-hour, the community's clock — the shared jcClock, as Courts and Organizer Tools (UI review E2) */
function fmtTime(d){ return jcClock(d.toISOString(), cfg); }
/* "19:42" today, "4 Nov 19:42" another day; "" for anything unreadable */
function fmtStamp(iso){
  var d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return (fmtDate(iso) === fmtDate(new Date().toISOString()) ? "" : fmtDate(iso) + " ") + fmtTime(d);
}

/* My Sign-Up: "Right now, Villa 12 is… [Handing Out | ✕ Out of Treats]" and the four supply
   levels — every choice visible, the current one filled; never a button that cycles (Zee). */
function liveHtml(){
  var ev = data.event, mine = data.mine;
  var sw = feat(ev, "giant_switch"), sup = feat(ev, "supply");
  if (!eventDay(ev) || !mine || mine.status !== "in" || (!sw && !sup)) return "";
  var done = mine.live_state === "done", look = lookOf(ev);
  var html = '<div class="live" id="live">';
  if (sw) {
    html += '<p class="liveq">' + esc(jcFmt("ev_live_q", { h: myLabel() })) + '</p>' +
      '<div class="tog" role="group" aria-label="' + esc(jcFmt("ev_live_q", { h: myLabel() })) + '">' +
        '<button type="button" data-live="active" aria-pressed="' + !done + '">' +
          (look ? '<span aria-hidden="true">' + LOOK_MARKS[look] + '</span> ' : '') + esc(jcT(treatKey(ev, "ev_live_on"))) + '</button>' +
        '<button type="button" data-live="done" aria-pressed="' + done + '"><span aria-hidden="true">✕</span> ' +
          esc(jcT(treatKey(ev, "ev_live_off"))) + '</button></div>';
  }
  if (sup && !done) {
    html += '<p class="liveq">' + esc(jcT("ev_supply_q")) + '</p>' +
      '<div class="seg4" role="group" aria-label="' + esc(jcT("ev_supply_q")) + '">' + SUPPLY.map(function(n){
        return '<button type="button" data-supply="' + n + '" aria-pressed="' + (mine.supply_level === n) + '">' +
          esc(jcT("ev_supply_" + n)) + '</button>';
      }).join("") + '</div>' +
      (SUPPLY.indexOf(mine.supply_level) >= 0 ? '<p class="liveq">' + esc(jcT("ev_supply_clear_hint")) + '</p>' : '');
  }
  return html + '</div>';
}
function wireLive(){
  Array.prototype.forEach.call(document.querySelectorAll("#live [data-live]"), function(b){
    b.addEventListener("click", function(){
      if (b.getAttribute("aria-pressed") === "true") return;
      act("jc_entry_live_set", { p_event: data.event.id, p_state: b.dataset.live, p_supply: null });
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll("#live [data-supply]"), function(b){
    b.addEventListener("click", function(){
      /* R2b-1: the level that's already on, tapped again, clears it ("I tapped Plenty by mistake" — Zee) */
      if (b.getAttribute("aria-pressed") === "true") return act("jc_entry_supply_clear", { p_event: data.event.id });
      act("jc_entry_live_set", { p_event: data.event.id, p_state: null, p_supply: Number(b.dataset.supply) });
    });
  });
}

/* The household's private banner after the first neighbour report (3+ put ? on the map).
   On every tab — the household is probably looking at the map. Not limited to the event-day
   window: a report can only exist while the event is live with reports on. */
function bannerHtml(){
  var ev = data.event, mine = data.mine;
  if (!mine || mine.status !== "in" || ev.status !== "live" || !feat(ev, "crowd_reports") ||
      mine.live_state === "done" || !(mine.reports_open > 0)) return "";
  return '<div class="alert" role="alert"><b>' + esc(jcFmt(treatKey(ev, "ev_banner"), { h: myLabel() })) + '</b>' +
    '<div class="alertacts"><button type="button" class="btn" id="notOut">' + esc(jcT(treatKey(ev, "ev_not_out"))) + '</button>' +
    (feat(ev, "giant_switch") ? '<button type="button" class="btn ghost" id="yesOut">' + esc(jcT(treatKey(ev, "ev_yes_out"))) + '</button>' : '') +
    '</div></div>';
}
/* banner + "Updated 7:42 PM"; returns true when either changed (the map needs refitting) */
var dayShown = false;               /* was the event-day window open at the last paint */
var endedShown = false;             /* R2a: had the event ended at the last paint */
function paintDay(){
  var b = el("banner"), u = el("upd"), changed = false;
  if (b) {
    var html = bannerHtml();
    if (b.innerHTML !== html) {             /* untouched otherwise: role=alert re-announces on change */
      b.innerHTML = html; changed = true;
      on("notOut", function(){
        act("jc_entry_reports_clear", { p_event: data.event.id }, jcT("ev_not_out_ok"));
      });
      on("yesOut", function(){
        act("jc_entry_live_set", { p_event: data.event.id, p_state: "done", p_supply: null });
      });
    }
  }
  dayShown = eventDay(data.event);
  endedShown = ended(data.event);
  if (u) {
    var show = dayShown && !!lastAt;
    var text = show ? jcFmt(stale ? "ev_updated_stale" : "ev_updated", { t: fmtTime(lastAt) }) : "";
    if (u.hidden !== !show || u.textContent !== text) changed = true;   /* the line can wrap: refit the map (R6) */
    u.hidden = !show;
    u.classList.toggle("stale", stale);
    u.textContent = text;
  }
  return changed;
}

/* One event-day write at a time; the reply is the whole event (jc_event_get), drawn in place. */
function act(name, args, okText){
  if (acting) return;
  acting = true; gen++;
  refocus = focusSel();
  Array.prototype.forEach.call(document.querySelectorAll("#live button, #banner button"), function(x){ x.disabled = true; });
  rpc(name, args).then(function(d){
    data = d; lastAt = new Date(); stale = false;
    repaint();
    if (okText) showOk(okText);
  }, function(e){
    Array.prototype.forEach.call(document.querySelectorAll("#live button, #banner button"), function(x){ x.disabled = false; });
    showErr(e.code);
  }).finally(function(){ acting = false; });   /* finally: a throw while drawing never leaves it stuck (review R2) */
}

/* A neighbour's popup: "They're Out of Treats" → one report (asks first). A text link in the same row
   as Directions / Google Maps, same weight — a big button there got hit by mistake (Zee, 2026-11-05). */
function canReport(e){
  var ev = data.event;
  return !e.mine && eventDay(ev) && feat(ev, "crowd_reports") && e.live_state !== "done";
}
function reportLink(e){
  if (!canReport(e) || reported[e.id]) return "";
  return '<button type="button" class="rep" data-report="' + esc(e.id) + '">' + esc(jcT(treatKey(data.event, "ev_report"))) + '</button>';
}
function reportedLine(e){
  return canReport(e) && reported[e.id] ? '<div class="pinstate">' + esc(jcT("ev_reported_thanks")) + '</div>' : '';
}
function report(e, popup, btn){
  if (acting || !window.confirm(jcFmt(treatKey(data.event, "ev_report_confirm"), { h: jcHomeLabel(e) }))) return;
  acting = true; btn.disabled = true;
  rpc("jc_entry_report", { p_entry: e.id }).then(function(){
    reported[e.id] = true;
    popup.setContent(popupHtml(e));
    showOk(jcFmt("ev_reported_ok", { h: jcHomeLabel(e) }));
  }, function(err){
    btn.disabled = false;
    showErr(err.code);
    if (err.code === "ALREADY_DONE" || err.code === "NOT_FOUND") staleAfterReport = true;   /* the pin was out of date (R5) */
  }).finally(function(){
    acting = false;
    if (staleAfterReport) { staleAfterReport = false; refresh(); }
  });
}

/* Redraw what the server changed without rebuilding the page: the map keeps its zoom and an open
   popup (redrawn when it closes), the list keeps its search, a half-filled form is never touched. */
var homeLayer = null, popupOpen = false, pendingRepaint = false, openPopup = null;
function repaint(){
  if (current !== "detail" || !data) return;
  if (data.event.status !== "live") return show(data.event.status === "archived" ? "stats" : "detail");
  var s = el("evsub");
  if (s) s.textContent = headSub(data.event, data.entries || []);
  var moved = paintDay();
  if (tab === "map") {
    if (popupOpen) pendingRepaint = true; else drawHomes(data.entries || []);
    if (moved) fitSoon();
  } else if (tab === "list") {
    var q = el("q");
    if (q && document.activeElement === q) return;   /* typing a search: next round */
    var y = window.scrollY;
    renderList(data.entries || [], q ? q.value : "");
    window.scrollTo(0, y);
  } else if (!editing && mineKey() !== mineShown) {
    /* only when something on this tab changed; keep focus on the switch / level just tapped (R3) */
    var sel = refocus || focusSel();
    renderMine();
    var nf = sel && (document.querySelector("#live " + sel) || document.querySelector("#live [data-live]"));
    if (nf) nf.focus();
  }
  refocus = null;
}
/* the switch side / level that has focus — noted before act() disables it (disabling drops focus) */
var refocus = null;
function focusSel(){
  var f = document.activeElement;
  return f && f.dataset && (f.dataset.live ? '[data-live="' + f.dataset.live + '"]'
    : f.dataset.supply ? '[data-supply="' + f.dataset.supply + '"]' : null);
}
var mineShown = null;
function mineKey(){
  return JSON.stringify([data.mine, data.event.features, data.event.signups_open, ended(data.event), eventDay(data.event)]);
}

function refreshDue(){
  return !!EVENT_ID && current === "detail" && !editing && !document.hidden && eventDay(data && data.event);
}
var refreshing = false;
function refresh(){
  if (refreshing || acting || !refreshDue()) return;
  refreshing = true;
  var g = gen;
  rpc("jc_event_get", { p_event: EVENT_ID }).then(function(d){
    if (g !== gen || !refreshDue()) return;   /* an action answered meanwhile, or the form opened */
    data = d; lastAt = new Date(); stale = false;
    repaint();
  }, function(){
    stale = true;                             /* keep what's on screen; say how old it is */
    if (paintDay()) fitSoon();
  }).finally(function(){ refreshing = false; });
}
/* every ~2 minutes, ±10 % so a street of phones doesn't hit the database in the same second; the
   window opening or closing while the page sits open redraws once (controls appear / go — R7) */
function tick(){
  /* R2a (D2): so does the end passing — a venue / undated-day event has no event-day window to close */
  if (current === "detail" && data && !editing
      && (eventDay(data.event) !== dayShown || ended(data.event) !== endedShown)) repaint();
  refresh();
  setTimeout(tick, REFRESH_MS * (0.9 + 0.2 * Math.random()));
}
setTimeout(tick, REFRESH_MS * (0.9 + 0.2 * Math.random()));
document.addEventListener("visibilitychange", function(){
  /* back in view: at most once every 15 s (switching apps quickly) */
  if (!document.hidden && (!lastAt || Date.now() - lastAt.getTime() > 15000)) refresh();
});

/* ---------- map + list (Halloween-site parity, plan audit 2026-11-03) ---------- */
var layer = "sat";
/* NF-2 (Zee 2026-11-14): the List opens on Nearest First, measured from the household pin — or this visit's phone
   position once Find Me / Use Where I Am is tapped (the kit's jcHere: memory only, never sent or stored).
   By House Number stays one tap away. */
var listSort = "distance";   /* distance | number */
function dist(e){ return jcDistOf(jcOrigin(), e); }
function pinUrl(e){ return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(e.lat + "," + e.lng); }
function answers(e){
  var bits = [];
  Object.keys(e.payload || {}).forEach(function(k){
    var spec = ((data.event.payload_schema || {}).fields || {})[k];
    if (spec && spec.type !== "text") bits.push(valueLabel(spec, e.payload[k]));
  });
  return bits;
}
/* "Done for the night" / "Neighbours say they're out" — or nothing */
function stateLine(e){
  var st = pinState(e);
  return st ? '<div class="pinstate ' + st + '">' + esc(jcT(st === "done" ? outKey(data.event, "ev_pin_done") : "ev_pin_reported")) + '</div>'
            : supplyLine(e);
}
/* Popup = HTML, so EVERYTHING resident-typed is escaped (numbers, buildings, notes). */
function popupHtml(e){
  var d = dist(e), gf = pinField(data.event, "glyph");
  return jcPopHtml({ head: (gf ? glyphHtml(gf.spec, e.payload && e.payload[gf.key]) + ' ' : '') + esc(jcHomeLabel(e)),
    body: '<div class="meta">' + esc(jcVillageName(cfg, e.village)) + '</div>' + stateLine(e) +
      (answers(e).length ? '<div>' + esc(answers(e).join(" · ")) + '</div>' : '') +
      (e.note ? '<div class="note">' + esc(e.note) + '</div>' : '') +
      (d !== null ? '<div class="meta">' + esc(jcFmt(jcOrigin().from === "here" ? "ev_dist_from_you" : "ev_dist_from_home", { d: "\u2066" + jcFmtDist(d) + "\u2069" })) + '</div>' : ''),
    lat: e.lat, lng: e.lng,
    acts: '<a target="_blank" rel="noopener noreferrer" href="' + esc(pinUrl(e)) + '">' + esc(jcT("ev_view_pin")) + '</a>' + reportLink(e),
    after: reportedLine(e) });
}

/* R2b-2: the event's safety box — the community's security line (a tel: link) and the lost-child meeting point.
   Only when the organizer switched it on and filled something in; never on a closed event. The number is linked
   only if it passes the server's rule, so a bad stored value is plain text, never a link. */
function safetyHtml(ev){
  var sf = ev.safety, on = ev.features && ev.features.safety === true;
  if (!on || !sf || typeof sf !== "object" || ev.status === "archived") return "";
  var phone = jcOwn(sf, "phone"), mine = jcOwn(sf, ar() ? "meeting_ar" : "meeting_en");
  var meet = mine || jcOwn(sf, ar() ? "meeting_en" : "meeting_ar");
  var meetLang = mine ? "" : ' lang="' + (ar() ? "en" : "ar") + '"';         /* the other language's text (review) */
  if (!phone && !meet) return "";
  return '<div class="safety" id="safety" role="note" aria-label="' + esc(jcT("ev_safety")) + '">' +
    (phone ? '<p><span aria-hidden="true">🛡️</span> ' + esc(jcT("ev_safety_call")) + ': ' +
      (typeof jcSafetyPhoneOk === "function" && jcSafetyPhoneOk(phone) ? '<a href="tel:' + phone.replace(/[^0-9+]/g, "") + '" dir="ltr">' + esc(phone) + '</a>'
                              : '<bdi dir="ltr">' + esc(phone) + '</bdi>') + '</p>' : '') +
    (meet ? '<p><span aria-hidden="true">📍</span> ' + esc(jcT("ev_safety_meet")) + ': <b dir="auto"' + meetLang + '>' + esc(meet) + '</b></p>' : '') +
    '</div>';
}

/* "More" only when the description is actually cut off; it stays open across tab switches */
var descOpen = false;
function wireDesc(){
  var d = el("desc"), b = el("descMore");
  if (!d || !b) return;
  d.classList.toggle("open", descOpen);
  b.textContent = jcT(descOpen ? "ev_less" : "ev_more");
  b.onclick = function(){ descOpen = !descOpen; wireDesc(); fitMap(); };
  measureDesc();
}
/* re-measured when fonts arrive or the width changes, so cut-off text always gets More (review) */
function measureDesc(){
  var d = el("desc"), b = el("descMore");
  if (d && b) b.hidden = !descOpen && d.scrollHeight <= d.clientHeight + 1;
}

/* the kit's fit (Zee, 2026-11-04: the whole map visible without scrolling), with the key under it counted; too tall to
   fit (a long header + a three-row key on a small phone): the page scrolls, with room under the key for the tab bar,
   instead of hiding the key behind it (5a.1) */
var fitter = jcMapFit({ box: "map", afterId: "mapAfter", getMap: function(){ return map; }, isFull: function(){ return full.on; },
  onFit: function(fits){ document.body.classList.toggle("evfit", fits); }, before: measureDesc });
function fitMap(){ fitter.fit(); }
function fitSoon(){ fitter.soon(); }

function renderMap(entries){
  var ev = data.event, venue = isVenue(ev);
  /* one place: the venue is the only pin (the server sends no homes for it) */
  if (venue) {
    var spot = { venue: true, lat: ev.venue_lat, lng: ev.venue_lng };
    entries = hasPos(spot) ? [spot] : [];   /* both coordinates, or no pin (review) */
  }
  var unpinned = venue ? 0 : entries.filter(function(e){ return !hasPos(e); }).length;
  full.reset();   /* a redrawn map starts in the page */
  el("body").innerHTML =
    /* top right, one row: Map Labels · Street; Find Me bottom right (Zee, 2026-11-06) */
    jcMapHtml("map", layer, { before: venue || !legendHtml(ev) ? '' :
      '<button type="button" class="lang" id="labelsBtn" aria-haspopup="dialog">' + esc(jcT("ev_labels")) + '</button>' }) +
    jcKeySheetHtml("labels") +
    '<div id="mapAfter">' +
    (unpinned ? '<p class="help" style="margin-top:8px">' + esc(unpinned) + ' · ' + esc(jcT("ev_unpinned")) +
      ' — <a href="#" id="seeList">' + esc(jcT("ev_list")) + '</a></p>' : '') +
    (venue && !entries.length && ev.coming_soon ? '<p class="help venueline">📍 ' + esc(jcT("ev_place_tba")) + '</p>' :
     venue ? '<p class="help venueline" dir="auto">📍 <b>' + esc(placeName(ev) || jcT("ev_the_place")) + '</b>' +
      (entries.length ? ' — ' + jcDirLink(entries[0].lat, entries[0].lng) : '') +
      '</p>' : '') + '</div>';
  on("seeList", function(e){ e.preventDefault(); el("tab-list").click(); });
  on("labelsBtn", openLabels);
  document.body.classList.add("evfit");     /* the map screen doesn't scroll: no spare padding under it */
  fitMap();                                 /* before Leaflet measures the box… */
  requestAnimationFrame(fitSoon);           /* …and again once the page has settled (fonts, header) */
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitSoon);
  var m = map = jcBigMap("map", { cfg: cfg, layer: layer, onLayer: function(l){ layer = l; }, full: full });
  var col = jcMapColors(), accent = col.accent, ink = col.ink;
  var pts = [];
  entries.forEach(function(e){ if (hasPos(e)) pts.push([e.lat, e.lng]); });
  if (venue && pts.length) {
    /* the pin and its name look as on Courts (the kit's bklabel follows the theme) */
    L.circleMarker(pts[0], { radius: 11, weight: 3, color: ink, fillColor: accent, fillOpacity: .95 })
      /* Leaflet sets string tooltip content as HTML: the organizer-typed name is escaped (review: XSS) */
      .addTo(map).bindTooltip('<span dir="auto">' + esc(placeName(ev) || jcT("ev_the_place")) + '</span>',
                              { permanent: true, direction: "top", offset: [0, -12], className: "bklabel" });
  } else if (!venue) {
    drawHomes(entries);
    /* house numbers only when zoomed in close: further out they pile up (the kit's .nolabels hides them) */
    var box = el("map"), numbers = function(){
      if (!box || map !== m) return;
      var hide = m.getZoom() < EV_NUMBER_ZOOM;
      if (box.classList.contains("nolabels") === hide) return;
      box.classList.toggle("nolabels", hide);
      /* a label placed while hidden was measured as 0×0 and sits on its pin: place it again now it has a size */
      if (!hide && homeLayer) homeLayer.eachLayer(function(l){ var t = l.getTooltip(); if (t) t.update(); });
    };
    m.on("zoomend", numbers);
    numbers();
  }
  /* a neighbour's "They're Out" button lives in the popup; a refresh waits for the popup to close */
  jcMapPopups(m, null, {
    open: function(pe){ popupOpen = true; openPopup = pe.popup; },
    close: function(){
      popupOpen = false; openPopup = null;
      if (pendingRepaint) { pendingRepaint = false; drawHomes(data.entries || []); }
    }
  });
  /* One listener on the map box (as jcMapPopups): the popup's content can be re-rendered without a new "popupopen" */
  m.getContainer().addEventListener("click", function(ev){
    var b = ev.target.closest && ev.target.closest(".leaflet-popup [data-report]");
    var e = b && openPopup && (data.entries || []).filter(function(x){ return x.id === b.dataset.report; })[0];
    if (e) report(e, openPopup, b);
  });
  /* Find Me also sets the visit position (the kit's jcHere) for "≈ 120 m from you" and the list's order */
  jcFindMe(m, { alive: function(){ return map === m; },
    onError: function(code){ full.set(false); showErr(code); } });
  jcFitPins(m, pts, 18);                    /* the one place: closer in */
}

/* Pin labels show from this zoom in. Not JC_LABEL_ZOOM (17): there villa pins already touch (plan 2026-11-19) */
var EV_NUMBER_ZOOM = 18;
/* "206" on a villa or townhouse; an apartment keeps its building ("Apt 3, B2"), a bare "3" is ambiguous */
function numberLabel(e){ return e.type === "apartment" ? jcHomeLabel(e) : String(e.number); }

/* the homes' pins, in their own layer so a refresh redraws them without moving the map */
function drawHomes(entries){
  if (!map) return;
  if (homeLayer) homeLayer.clearLayers(); else homeLayer = L.layerGroup().addTo(map);
  entries.forEach(function(e){
    if (!hasPos(e)) return;
    /* your own home on top of its neighbours */
    L.marker([e.lat, e.lng], { icon: pinIcon(e), zIndexOffset: e.mine ? 1000 : 0, keyboard: true, title: jcHomeLabel(e) })
      /* the house number, styled as the Courts names; Leaflet sets string content as HTML, so it is escaped */
      .bindTooltip('<span dir="auto">' + esc(numberLabel(e)) + '</span>', { permanent: true, direction: "top", offset: [0, -16], className: "bklabel" })
      .addTo(homeLayer).bindPopup(function(){ return popupHtml(e); }, JC_POPUP);   /* rebuilt on open: distance stays current */
  });
}

function renderList(entries, q){
  el("body").innerHTML =
    '<label class="field"><input type="text" id="q" placeholder="' + esc(jcT("ev_search")) + '" autocomplete="off"></label>' +
    /* one row: By House Number · Nearest My Home · Nearest Me (UI review E3, the shared kit in map.js) */
    jcSortChoiceHtml({ id: "evSorted", house: "ev_sort_number", mode: listSort === "number" ? "house" : null, fallback: "ev_sorted_number" }) +
    '<div id="groups"></div>';
  var input = el("q");
  input.value = input.defaultValue = q || "";
  function again(){ renderList(entries, input.value); }
  jcSortChoiceWire({ onHouse: function(){ listSort = "number"; again(); }, onNear: function(){ listSort = "distance"; again(); },
    onError: showErr, alive: function(){ return !!el("groups") && el("q") === input; },
    /* the list was redrawn (refresh) while the phone answered: redraw the one on screen, if the List is still showing */
    late: function(){ listSort = "distance";                 /* the Nearest Me tap still stands (the kit drops a superseded one) */
      var q2 = el("q"); if (el("groups") && q2 && q2 !== input) renderList(data.entries || [], q2.value); } });
  function draw(){
    var needle = input.value.trim().toLowerCase();
    var groups = {};
    entries.forEach(function(e){
      var label = jcHomeLabel(e);
      if (needle && label.toLowerCase().indexOf(needle) === -1 && String(e.number).toLowerCase().indexOf(needle) === -1) return;
      (groups[e.village] = groups[e.village] || []).push(e);
    });
    var org = listSort === "distance" ? jcOrigin() : null;
    /* Nearest First from home: your own village first, then the nearest villages (Zee 2026-11-14). From the phone
       (Use Where I Am / Find Me): strictly nearest where you are — walking another village on the night. */
    var own = listSort === "distance" && myHome() && !(org && org.from === "here") ? myHome().village : null;
    function nearest(v){ return Math.min.apply(null, groups[v].map(function(e){ var d = dist(e); return d === null ? Infinity : d; })); }
    var villages = Object.keys(groups).sort(function(a, b){
      return (b === own) - (a === own) || (org ? nearest(a) - nearest(b) : 0) || jcVillageCmp(cfg)(a, b);
    });
    el("groups").innerHTML = villages.map(function(v){
      /* number order first, so homes with no pin (last) and equal distances keep it */
      var list = groups[v].slice().sort(jcHomeNumCmp);
      if (org) list = jcNear(list, org, function(e){ return e; });
      return '<h2 class="group">' + esc(jcVillageName(cfg, v)) + ' · ' + esc(list.length) + '</h2><ul class="entries">' + list.map(function(e){
        var bits = answers(e);
        if (!hasPos(e)) bits.push(jcT("ev_unpinned"));
        var d = org ? dist(e) : null;   /* By House Number: no distances (no line says where from) */
        var gf = pinField(data.event, "glyph");
        return '<li class="' + (e.mine ? "mine" : "") + '"><b>' + (gf ? glyphHtml(gf.spec, e.payload && e.payload[gf.key]) + ' ' : '') + esc(jcHomeLabel(e)) + '</b>' +
          (e.mine ? ' <span class="meta">· ' + esc(jcT("ev_mine")) + '</span>' : '') +
          (d !== null ? ' <span class="meta">· <bdi dir="ltr">' + esc(jcFmt("sort_dist", { d: jcFmtDist(d) })) + '</bdi></span>' : '') +
          (bits.length ? '<div class="meta">' + esc(bits.join(" · ")) + '</div>' : '') + stateLine(e) +
          (e.note ? '<div class="note">' + esc(e.note) + '</div>' : '') +
          (hasPos(e) ? '<div class="popacts">' + jcDirLink(e.lat, e.lng) + '</div>' : '') + '</li>';
      }).join("") + '</ul>';
    }).join("");
  }
  input.addEventListener("input", draw);
  draw();
}

function loadEvent(){
  return rpc("jc_event_get", { p_event: EVENT_ID }).then(function(d){
    data = d; lastAt = new Date();
    var wantStats = params.get("view") === "stats" || d.event.status === "archived";
    jcHit(wantStats ? "stats" : "events");
    show(wantStats ? "stats" : "detail");
  }, function(e){
    jcBack("./", "ev_back");
    el("view").innerHTML = msgBox();
    showErr(e.code);
  });
}

/* ---------- boot ---------- */
function paint(){
  jcFooter("../");
  var name = jcCommunityName(cfg, state && state.me && state.me.community);
  jcLockup(cfg, state && state.me && state.me.community);
  el("langBtn").textContent = jcT("toggle_label");
  document.title = jcModTitle("events") + " — " + name;
  if (state && state.status === "member") jcTabBar("../", "events", cfg);
}

el("langBtn").addEventListener("click", function(){
  jcSetLang(ar() ? "en" : "ar");
  paint();
  if (editing) return;                     /* don't throw away a half-filled form */
  if (current) show(current);
});

jcSetLang(jcLang());
paint();
jcPageState().then(function(s){
  state = s;
  /* a shared event link (WSH) comes back to that event after signing in / joining: jcSafeNext allows id + tab */
  var back = EVENT_ID ? "../events/?id=" + EVENT_ID.toLowerCase() + "&tab=" + tab : "../events/";
  if (s.status === "signed_out") { location.replace("../account/?next=" + encodeURIComponent(back)); return; }
  if (s.status === "not_member") { location.replace("../account/?view=join&next=" + encodeURIComponent(back)); return; }
  return jcAnon("jc_config_get", { p_community: s.me.community }).catch(function(){ return null; }).then(function(c){
    cfg = c;
    paint();
    if (cfg && !jcModuleOn(cfg, "events")) return show("off");   /* the kill switch: nothing asked of the server (RB3-j) */
    if (EVENT_ID) return loadEvent();
    jcHit("events");
    show("list");
  });
}, function(e){
  el("view").innerHTML = msgBox();
  showErr(e.code || "UNKNOWN");
});
