/* Organizer tools — T5.2 PR 2 (plan docs/plans/T5-2-plan.md). UC-A4 unlock / exit;
   UC-F1–F4 event setup: list (drafts included), create / edit, publish, sign-ups
   open / paused, close (type the short name); community admins also change codes
   (the new code is shown once, never stored). Views: lock · home · editor.
   The server enforces every permission (jc_assert_admin) — this page only hides what
   a scope can't do. Editing sends ONLY the fields that changed (plan premortem #1:
   two organizers editing one event must not overwrite each other's untouched fields).
   Questions (PR 2b): a builder over a plain list (ed.qs) — pick one / yes-no / short
   answer, choices with optional Arabic + map icon, one question may drive the pin ring
   and one the pin icon. Mirrors the server's jc_schema_check limits; locked once homes
   have signed up (the server enforces that too). */

var state = null, cfg = null, current = null;
/* ?event=<id> — the events list's Admin badge: open that event's editor once loaded */
var OPEN_EVENT = new URLSearchParams(location.search).get("event");
var EV_SHOWS = ["all", "now", "upcoming", "past"];   /* All first, as on Pets (Zee 2026-11-14) */
var evShow = new URLSearchParams(location.search).get("show");   /* OT-1: the Events chip (?tab=events&show=past); null = the default */
var evQ = "";                                                     /* OT-1: the Events search, kept across redraws */
var PA_SHOWS = ["all", "missing", "archived"];   /* CC-7c: Strays / Needs help / Homes' pets left with the strays */
var paShow = PA_SHOWS.indexOf(evShow) >= 0 ? evShow : "all";     /* OT-3: the Pets chip (?tab=pets&show=missing) */
var paQ = "";                                                     /* OT-3: the Pets search */
var OPEN_COURT = new URLSearchParams(location.search).get("court");   /* from a court's Admin button on Courts */
var OPEN_PET = new URLSearchParams(location.search).get("pet");       /* R5d-1: from an animal's Admin button on Pets */
/* CC-7c: Reported strays moved to the Cats page's Reports tab (CC-7b) — an old ?open=reports link goes there */
var TO_CATS = new URLSearchParams(location.search).get("open") === "reports";
if (TO_CATS) location.replace("../cats/?tab=reports");
/* #eventadmin=<token> — a community admin's grant link for one event (T5.2 PR B): asked, never auto-accepted.
   EAL: the token rides in the fragment like #admininvite= below (no access log, no Referer, never in the sign-in
   `next`): dropped from the URL at once, kept for this tab only (≤ 1 h, forgotten on sign-out — api.js).
   Old ?eventadmin=<token> links take the same path. */
var GRANT_KEY = "jc_event_grant";
var GRANT = (function(){
  var h = /^#eventadmin=([A-Za-z0-9_-]{16,64})$/.exec(JC_URL_HASH || "");
  var q = new URLSearchParams(location.search);
  var old = q.get("eventadmin");
  var t = h ? h[1] : old && /^[A-Za-z0-9_-]{16,64}$/.test(old) ? old : null;
  if (/^#eventadmin=/.test(JC_URL_HASH || "") || q.has("eventadmin")) {
    q.delete("eventadmin");
    jcSetUrl(q.toString() || null);   /* drops the token: the fragment and the old query parameter */
  }
  try {
    if (t) sessionStorage.setItem(GRANT_KEY, JSON.stringify({ token: t, at: Date.now() }));
    else {
      var s = JSON.parse(sessionStorage.getItem(GRANT_KEY) || "null");
      if (s && typeof s.token === "string" && /^[A-Za-z0-9_-]{16,64}$/.test(s.token) &&
          typeof s.at === "number" && Date.now() - s.at < 3600e3) t = s.token;
      else sessionStorage.removeItem(GRANT_KEY);
    }
  } catch(e){}
  return t;
})();
function grantForget(){ GRANT = null; try { sessionStorage.removeItem(GRANT_KEY); } catch(e){} }
/* #admininvite=<token> — R4b-1a: an invite to an admin level (R4a-3). The token rides in the fragment (never
   sent to the server: no access log, no Referer — R4a-2 review S9), is dropped from the URL at once, and is kept
   for this tab only (sessionStorage, ≤ 1 h, forgotten on sign-out — api.js) across sign-in / joining.
   The link carries NO role: anyone could edit one (security review M1), so the question never names a level —
   the server's answer does, right after accepting. */
var INVITE_KEY = "jc_admin_invite";
var INVITE_ROLES = { community: "y", events: "y", bookings: "y", pets: "y", cats: "y", cats_vol: "y", marketplace: "y" };   /* scopes the answer may name */
var INVITE = (function(){
  var h = JC_URL_HASH || "";
  var m = /^#admininvite=([A-Za-z0-9_-]{16,64})$/.exec(h);
  if (/^#admininvite=/.test(h)) jcSetUrl(location.search.slice(1) || null);   /* drops the #fragment */
  var v = m ? { token: m[1], at: Date.now() } : null;
  try {
    if (v) sessionStorage.setItem(INVITE_KEY, JSON.stringify(v));
    else {
      var s = JSON.parse(sessionStorage.getItem(INVITE_KEY) || "null");
      if (s && typeof s.token === "string" && /^[A-Za-z0-9_-]{16,64}$/.test(s.token) &&
          typeof s.at === "number" && Date.now() - s.at < 3600e3) v = { token: s.token, at: s.at };
      else sessionStorage.removeItem(INVITE_KEY);
    }
  } catch(e){}
  return v;
})();
function inviteForget(){ try { sessionStorage.removeItem(INVITE_KEY); } catch(e){} }
/* the levels on the Admins screen (pets since R5d-1: it has its own tab now) */
var AD_SCOPES = ["community", "events", "bookings", "pets"];
/* CC-1: the Cats levels (coordinators, volunteers) are always read, and shown while the Cats section is on — or
   while anyone still holds one / a link is open, so switching Cats off (the kill switch) never leaves a role that
   can't be removed (code review M2) */
var AD_CATS = ["cats", "cats_vol"];
/* AG-1 + MK: Marketplace admins (Buy & Sell and Borrow) are listed while either is on — or while anyone holds the role /
   a link is open, so switching both off never leaves a role that can't be removed (the Cats rule, CC-1 review M2) */
var AD_LATER = ["marketplace"];
function adScopes(){ return AD_SCOPES.concat(AD_LATER, AD_CATS); }
function adShown(s){
  if (!ad[s]) return false;
  var held = ad[s].admins.length > 0 || ad[s].links.length > 0;
  if (AD_LATER.indexOf(s) >= 0) return jcModuleOn(cfg, "marketplace") || jcModuleOn(cfg, "borrow") || held;
  if (AD_CATS.indexOf(s) < 0) return true;
  return jcModuleOn(cfg, "cats") || held;
}
/* AG-1 Add an Admin: { q: typed email, m: the member found | null, pick: { scope: true } } */
var adFind = { q: "", m: null, pick: {} };
var ad = null;            /* R4b-1a: { <scope>: { admins, links } } from jc_module_admins_list | null */
var adSent = {};          /* scope → true once its new link was copied or shared (Done asks only if not) */
var adLinks = {};         /* scope → url: new invite links, shown until the person leaves the Admins screen
                             (code review M1: another level's Remove / Make never wipes one) */
var adErr = null;         /* the lists couldn't be read (not NOT_ADMIN): shown with Try Again */
var adBusy = false;       /* one admins write at a time */
/* R4b-1b — the Courts tab (scope bookings or community; the server enforces jc_assert_admin('bookings')) */
var ct = null;            /* { list (jc_admin_facilities_list), rules (jc_admin_booking_rules) } | { err } | null */
var ctLoading = false;
var ctNote = null;        /* an error code to show once the re-read list is drawn (a stale change) */
var ctBusy = false;       /* a status change is in flight */
var pa = null;            /* R5d-1 Pets tab: { list (jc_admin_pets_list), link (jc_pets_group_get; undefined = couldn't read) } | { err } | null */
var paLoading = false;
var paSeq = 0;            /* bumped when a right ends: an answer from before is dropped (security review L2) */
var paBusy = false;       /* a Pets-tab write is in flight (group link save, Restore) */
var paFocus = null;       /* an animal to show once, from its Admin button on Pets */
var pv = null;            /* R5d-3a Manage (one pet): { id, detail (jc_pet_get) | null, err, loading, busy, arch, why, hidden,
                             hiddenOpen } */
var cd = null;            /* R4b-2 court day view: { f (court row), date "YYYY-MM-DD" (community time), slots [] | null, err, loading,
                             form null | {kind:"block"} | {kind:"cancel", id}, draft (form values across a language switch) } */
var cdBusy = false, cdSeq = 0;
var ctEd = null;          /* court editor: { f (original row) | null, draft (form values across a language switch) | null, pin {lat,lng} | null } */
var adminEvents = [];     /* jc_me_get.admin_events — events this person runs (no code needed) */
var admining = null;      /* id of the event whose Admins panel is open */
var adminsData = null;    /* jc_event_admins_list for it */
var newLink = null;       /* {event, url} — shown once, like newCode */
var addingCode = false;
var accErr = null;        /* accept view: an error survives a language switch */   /* lock view opened from "Enter another code" (already in) */
var scopes = [];          /* unlocked scopes: jc_me_get.admin_scopes / jc_admin_unlock */
var events = [];          /* last jc_admin_events_list */
var closing = null;       /* id of the event whose close form is open */
var newCode = null;       /* {scope, code} — shown once: any later re-render drops it */
var ed = null;            /* editor state: { ev (original or null), qs, locked, slugTouched,
                             kind, look, venue {lat,lng}|null, tpl (new events) } */
var vmap = null;          /* Leaflet map: the venue pin (editor) or a pin move (pinmove view) */
var su = null;            /* sign-ups view (T5.2 PR 4): { ev, list (jc_admin_entries_list) | null, open: {id, what} | null } */
var pm = null;            /* pin move: { x (an entry of su.list) } */
var owner = false;        /* jc_me_get.is_owner — the platform owner reads feedback (T5.3) */
var fb = null;            /* jc_feedback_list: { unread, items } */
var resolving = false;    /* a Mark Resolved is in flight */
/* the organizer home's sub-menu (?tab=); which tabs a person sees: adminTabs() */
var admTab = new URLSearchParams(location.search).get("tab") || "events";
var bannerDraft = null;   /* the banner text being typed when the person switched tabs */
/* ONE entry per tab (R3c; R4 coordination C5): key = the ?tab= value and strings adm_tab_<key>;
   show = who sees it; html = its panel. Wiring stays in VIEWS.home (on() skips ids that aren't drawn).
   A new tab (R4b-1 Courts) is one more entry here + its adm_tab_ strings. */
var ADM_TABS = [
  { key: "events",    show: function(){ return isOrganizer() || isEventAdmin(); }, html: admEventsHtml },
  { key: "courts",    show: isCourtsAdmin, html: admCourtsHtml },
  { key: "pets",      show: isPetsAdmin, html: admPetsHtml },
  { key: "community", show: function(){ return true; }, html: admCommunityHtml },
  /* the Banner is the last tab (Zee 2026-11-14) */
  { key: "banner",    show: function(){ return isOrganizer() || events.some(function(e){ return e.status === "live"; }); },
    html: admBannerHtml }
];
function adminTabs(){
  return ADM_TABS.filter(function(t){ return t.show(); }).map(function(t){ return t.key; });
}
var health = null;        /* T5.2 PR 6: { report | null, reportErr, notices | null, noticesErr, at } */
var hh = null;            /* R1 households: { data (jc_admin_homes_list) | null, open: {id, what, m (member index)} | null, focus: home id | null } */
var hlog = null;          /* R1: jc_admin_log_list rows */
var hhBusy = false;       /* R1: a households write is in flight — one at a time (as H6) */
var hhPin = null;         /* R1.1: { id (home) } — the households pin fix (hhpin view) */

/* Halloween 2026, as residents knew it: friendly wording and the
   pin hints PR 5 draws (ring = which gate, icon = what's handed out). Arabic: DRAFT. */
var HALLOWEEN = { fields: {
  treats: { type: "enum", values: ["candy", "non_food", "both"], required: true, pin: "glyph",
    label_en: "What will you hand out?", label_ar: "ماذا ستوزّع؟",
    labels_en: { candy: "Candy only", non_food: "Non-food treats only (allergy-friendly)", both: "Both — candy and non-food" },
    labels_ar: { candy: "حلوى فقط", non_food: "هدايا غير غذائية فقط (مناسبة لمن لديهم حساسية)", both: "الاثنان — حلوى وهدايا غير غذائية" },
    glyphs: { candy: "🍬", non_food: "🎃", both: "🍬🎃" }, allergy_friendly: ["non_food"] },   /* the teal pumpkin */
  handout: { type: "enum", values: ["door", "self_serve"], required: true,
    label_en: "On the night, treats are…", label_ar: "في تلك الليلة، توزَّع الحلوى…",
    labels_en: { door: "Handed out in person", self_serve: "Self-serve — left out for visitors" },
    labels_ar: { door: "باليد", self_serve: "خدمة ذاتية — تُترك للزوار" } },
  entrance: { type: "enum", values: ["front", "garden", "both"], required: true, pin: "ring",
    label_en: "Kids should come to…", label_ar: "على الأطفال القدوم إلى…",
    labels_en: { front: "Front gate", garden: "Garden gate (park side)", both: "Both gates" },
    labels_ar: { front: "البوابة الأمامية", garden: "بوابة الحديقة (جهة المنتزه)", both: "البوابتان" },
    ring_split: ["both"] }   /* half front, half garden — the Halloween split ring */
} };
var FEATURES = ["giant_switch", "supply", "crowd_reports"];
var REQ = '<span class="req" aria-hidden="true">*</span>';   /* needed before publishing */

/* T5.2 2c — "New event" starts from a template (plan amendment A5). A template only
   pre-fills: kind, look, questions, switches, spots — the organizer changes anything.
   Arabic wording: DRAFT, pending review. */
var LOOKS = ["plain", "halloween", "haq_al_laila", "gathering", "market", "yard_sale", "holiday_lights"];
var ENTRANCE = HALLOWEEN.fields.entrance;
/* treat nights run all three event-day tools (R2a, Events audit F1) */
var TREAT_NIGHT = { giant_switch: true, supply: true, crowd_reports: true };
var TEMPLATES = [
  { id: "halloween", kind: "homes", look: "halloween", features: TREAT_NIGHT, schema: HALLOWEEN },
  { id: "haq_al_laila", kind: "homes", look: "haq_al_laila", features: TREAT_NIGHT, schema: { fields: {
    /* from Zee's Haq al Laila concept (Oct 2026): the choice that matters is nut-free —
       allergy-friendly homes stand out on the map */
    treats: { type: "enum", values: ["mix", "nut_free", "both"], required: true, pin: "glyph",
      label_en: "What will you hand out?", label_ar: "ماذا ستوزّع؟",
      labels_en: { mix: "Sweets & nuts — the traditional mix", nut_free: "Nut-free only — safe for kids with allergies",
                   both: "Both — a nut-free option alongside the mix" },
      labels_ar: { mix: "حلويات ومكسرات — الخلطة التقليدية", nut_free: "خالٍ من المكسرات فقط — آمن للأطفال المصابين بالحساسية",
                   both: "الاثنان — خيار خالٍ من المكسرات مع الخلطة" },
      glyphs: { mix: "🥜", nut_free: "🧡", both: "🥜🧡" }, allergy_friendly: ["nut_free"] },   /* 🧡 tints to a clean teal heart (🍬 barely changes) */
    handout: { type: "enum", values: ["door", "self_serve"], required: true,
      label_en: "On the night, treats are…", label_ar: "في تلك الليلة، توزَّع الحلوى…",
      labels_en: { door: "Handed out at the door", self_serve: "Self-serve — help yourselves" },
      labels_ar: { door: "توزيع شخصي عند الباب", self_serve: "خدمة ذاتية — تفضلوا" } },
    entrance: ENTRANCE } } },
  { id: "gathering", kind: "venue", look: "gathering", schema: { fields: {
    people: { type: "enum", values: ["one", "two", "three", "four", "five_plus"], required: true,
      label_en: "How many from your household?", label_ar: "كم شخصًا من أهل منزلك؟",
      labels_en: { one: "1", two: "2", three: "3", four: "4", five_plus: "5 or more" },
      labels_ar: { one: "١", two: "٢", three: "٣", four: "٤", five_plus: "٥ أو أكثر" } },
    bringing: { type: "bool", label_en: "Bringing something to share?", label_ar: "هل ستحضر شيئًا للمشاركة؟" } } } },
  { id: "market", kind: "venue", look: "market", spots: true, schema: { fields: {
    selling: { type: "enum", values: ["toys_books", "clothes", "food", "crafts", "other"], required: true,
      label_en: "What will you sell?", label_ar: "ماذا ستبيع؟",
      labels_en: { toys_books: "Toys & books", clothes: "Clothes", food: "Food & treats", crafts: "Crafts", other: "Something else" },
      labels_ar: { toys_books: "ألعاب وكتب", clothes: "ملابس", food: "طعام وحلويات", crafts: "مشغولات يدوية", other: "شيء آخر" } },
    table: { type: "bool", label_en: "Do you need a table?", label_ar: "هل تحتاج إلى طاولة؟" } } } },
  { id: "yard_sale", kind: "homes", look: "yard_sale", schema: { fields: {
    items: { type: "enum", values: ["furniture", "clothes", "toys", "mixed"], required: true, pin: "glyph",
      label_en: "What's on sale?", label_ar: "ماذا تعرض للبيع؟",
      labels_en: { furniture: "Furniture", clothes: "Clothes", toys: "Toys & books", mixed: "A bit of everything" },
      labels_ar: { furniture: "أثاث", clothes: "ملابس", toys: "ألعاب وكتب", mixed: "القليل من كل شيء" },
      glyphs: { furniture: "🛋️", clothes: "👕", toys: "🧸", mixed: "📦" } } } } },
  /* R2b-2 (Zee 2026-11-06: "just another event template"): each decorated home is a stop. The switch lets a
     home say it's done for the night; nothing runs out, so no supply level or neighbor reports. */
  { id: "holiday_lights", kind: "homes", look: "holiday_lights", features: { giant_switch: true }, schema: { fields: {
    view: { type: "enum", values: ["street", "garden", "both"], required: true, pin: "ring",
      label_en: "Best seen from…", label_ar: "أفضل مشاهدة من…",
      labels_en: { street: "The street", garden: "The garden (park side)", both: "Both" },
      labels_ar: { street: "الشارع", garden: "الحديقة (جهة المنتزه)", both: "الاثنان" },
      ring_split: ["both"] },
    lights: { type: "enum", values: ["warm", "colour", "music"], required: true, pin: "glyph",
      label_en: "What kind of lights?", label_ar: "ما نوع الأضواء؟",
      labels_en: { warm: "Warm white", colour: "Colourful", music: "Lights and music" },
      labels_ar: { warm: "أبيض دافئ", colour: "ملوّنة", music: "أضواء وموسيقى" },
      glyphs: { warm: "💡", colour: "🌈", music: "🎶" } },
    until: { type: "enum", values: ["h21", "h22", "h23", "late"],
      label_en: "Lights on until…", label_ar: "الأضواء مضاءة حتى…",
      labels_en: { h21: "9 pm", h22: "10 pm", h23: "11 pm", late: "Midnight or later" },
      labels_ar: { h21: "9 مساءً", h22: "10 مساءً", h23: "11 مساءً", late: "منتصف الليل أو بعده" } } } } },
  { id: "blank", kind: "homes", look: "plain", schema: { fields: {} } }
];

/* ---------- helpers ---------- */
/* page helpers: the shared copies in assets/api.js (structural audit SA-1) */
var msgBox = jcMsgBox, showErr = jcShowErr, showOk = jcShowOk, on = jcOn, busy = jcBusy, ar = jcIsAr, hObj = jcObj, hm = jcHM, each = jcEach;
function title(ev){ return ar() && ev.title_ar ? ev.title_ar : ev.title_en; }
function has(s){ return scopes.indexOf(s) >= 0; }
function isOrganizer(){ return has("events") || has("community"); }
function isEventAdmin(){ return adminEvents.length > 0; }
function isCourtsAdmin(){ return has("bookings") || has("community"); }
function isPetsAdmin(){ return has("pets") || has("community"); }
/* R4b-1a: a courts (bookings) admin gets in too — Community tab now, the Courts tab in R4b-1b */
function canEnter(){ return isOrganizer() || isEventAdmin() || owner || has("bookings") || has("pets"); }
function byId(id){ return events.filter(function(e){ return e.id === id; })[0]; }
function fmtDate(iso){
  if (!iso) return "";
  return new Date(iso).toLocaleString(ar() ? "ar-AE-u-nu-latn" : "en-GB",
    { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: (cfg && cfg.tz) || "Asia/Dubai" });
}
/* datetime-local works in the phone's own time zone — the help text says so */
function toLocalInput(iso){
  if (!iso) return "";
  var d = new Date(iso);
  function p(n){ return (n < 10 ? "0" : "") + n; }
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "T" + p(d.getHours()) + ":" + p(d.getMinutes());
}
/* Zee 2026-11-09: picking a start moves an empty or earlier end to it, so the end's picker opens on the right day.
   An end already after the start stays. Same-format values ("YYYY-MM-DDTHH:MM", or select indexes) compare as text / numbers. */
function followStart(a, z, num){
  if (!a || !z) return;
  a.addEventListener("change", function(){
    if (!a.value) return;
    if (num ? +z.value < +a.value : (!z.value || z.value < a.value)) z.value = a.value;
  });
}
function fromLocalInput(v){ return v ? new Date(v).toISOString() : null; }
function slugify(t){
  var s = String(t || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").replace(/^[^a-z]+/, "");
  return s.slice(0, 41).replace(/-+$/, "");
}
/* Any admin RPC: an expired / rotated grant comes back NOT_ADMIN → back to the lock. */
function fail(e){
  if (e.code !== "NOT_ADMIN") return showErr(e.code);
  /* one event closing or one grant ending must not drop the others (code review PR B):
     re-read who this is, then land wherever they still belong */
  admining = null; adminsData = null; closing = null; su = null; pm = null; ad = null; adBusy = false;
  hh = null; hlog = null; health = null; ct = null; ctEd = null; ctBusy = false; cd = null; cdBusy = false;   /* a right that ended must not leave its data cached (security L5) */
  pa = null; paBusy = false; paSeq++;
  rpc("jc_me_get").then(function(me){
    scopes = me.admin_scopes || []; adminEvents = me.admin_events || []; owner = !!me.is_owner;
    if (!canEnter()) { show("lock"); return showErr("NOT_ADMIN"); }
    return loadHome().then(function(){ if (!owner || isOrganizer() || isEventAdmin()) showErr("NOT_ADMIN"); });
  }, function(){ scopes = []; adminEvents = []; show("lock"); showErr("NOT_ADMIN"); });
}

function show(name){
  current = name;
  newCode = null;         /* only rotate() draws the code, once (review PR #26) */
  newLink = null;         /* same for a grant link */
  adLinks = {}; adSent = {}; adErr = null;   /* and admin invite links (leaving the Admins screen) */
  if (vmap) { jcMapRemove(vmap); vmap = null; }
  /* back, in the top bar: sign-ups → the events list; pin move → the sign-ups */
  jcBack(name === "signups" ? leaveSignups
       : name === "pinmove" ? function(){ pm = null; show("signups"); }
       : name === "feedback" || name === "health" || name === "households" || name === "admins" || name === "codes" || name === "access" || name === "petsgroup" || name === "modules"
         ? function(){ show("home"); }
       : name === "names" ? mnBack
       : name === "adminlog" ? function(){ show("households"); }
       : name === "court" ? function(){ ctEd = null; show("home"); }
       : name === "petadmin" ? pmLeave
       : name === "courtday" ? function(){ cd = null; admTab = "courts"; show("home"); }
       : name === "hhpin" ? function(){ if (hhBusy) return; hhPin = null; show("households"); }
       /* UI review #5: the event editor and its template picker get the top-bar back, same as Cancel */
       : name === "editor" ? function(){ if (el("save") && el("save").disabled) return; ed = null; show("home"); }   /* never mid-save */
       : name === "templates" ? function(){ show("home"); } : null, "back");
  jcHelp(name === "lock" ? null : "admin");
  var refocus = jcFocusKeep();
  VIEWS[name]();
  refocus();
}

/* ---------- App health (T5.2 PR 6) ---------- */
var HEALTH_ICON = { ok: "✅", warn: "⚠️", bad: "❌", unknown: "❔", info: "📊" };
/* known keys → string key (jcOwn: own string values only) */
var NOTICE_KINDS = { departure: "y", pin_flag: "y", over_cap: "y", event_ended: "y", autoclose_failed: "y", moderation_spike: "y", push_failed: "y" };
/* R2a (D2): event notices name the event, not a home */
var EVENT_NOTICES = { event_ended: "y", autoclose_failed: "y", push_failed: "y" };
function noticeHead(n){
  if (n.kind === "moderation_spike") return jcT("adm_h_n_mod_head");       /* soft archive: community-wide, no home */
  if (!jcOwn(EVENT_NOTICES, n.kind)) return noticeHome(n.home);
  var d = hObj(n.detail) || {};
  return typeof d.title === "string" && d.title ? d.title : typeof d.slug === "string" ? d.slug : jcT("adm_h_n_event");
}
function noticeBody(n){
  var d = hObj(n.detail) || {};
  if (n.kind === "event_ended") return jcFmt("adm_h_n_event_ended", { t: fmtDate(d.closes_at) });
  if (n.kind === "moderation_spike") {
    var c = function(k){ return Number.isSafeInteger(d[k]) && d[k] >= 0 ? d[k] : 0; };
    return jcFmt("adm_h_n_moderation_spike", { a: c("archives"), r: c("restores"), h: c("hides"), u: c("unhides") });
  }
  return jcT(jcOwn(NOTICE_KINDS, n.kind) ? "adm_h_n_" + n.kind : "adm_h_n_other");
}
/* the state log's fields, in words; anything new shows as its own name */
var CHANGE_KEYS = { signup: "y", live_state: "y", supply_level: "y", report: "y", reports_cleared: "y", status: "y", starts_at: "y",
  booking: "y", booking_cancel: "y", missing: "y", pet_missing: "y", pet_archive: "y" };

function loadHealth(){
  function settle(p){ return p.then(function(d){ return { d: d }; }, function(e){ return { e: e }; }); }
  return Promise.all([settle(rpc("jc_admin_report")), settle(rpc("jc_admin_notices_list"))]).then(function(x){
    var denied = [x[0].e, x[1].e].filter(function(e){ return e && e.code === "NOT_ADMIN"; })[0];
    if (denied) return fail(denied);
    var rep = x[0].d && typeof x[0].d === "object" && !Array.isArray(x[0].d) ? x[0].d : null;
    health = { report: rep, reportErr: x[0].e ? (x[0].e.code || "UNKNOWN") : rep ? null : "UNKNOWN",
               /* well-formed rows only (a null row would throw while drawing — H4 / H8) */
               notices: Array.isArray(x[1].d) ? x[1].d.filter(function(n){ return hObj(n) && Number.isSafeInteger(n.id); }) : null, noticesErr: x[1].e ? (x[1].e.code || "UNKNOWN") : Array.isArray(x[1].d) ? null : "UNKNOWN",
               at: new Date() };
    if (current === "health") VIEWS.health();
  }).catch(function(){
    health = { report: null, reportErr: "UNKNOWN", notices: null, noticesErr: "UNKNOWN", at: new Date() };
    if (current === "health") VIEWS.health();
  });
}
var hNum = jcFinite;
/* "12 min ago" / "3 h ago" / "2 days ago" from an ISO time, measured against the server's own
   clock (generated_at) so a phone with the wrong time can't make it look fresh; "" if it isn't a
   time, or is more than 5 min in the future (review H7) */
var hNow = 0;
function hAgo(iso){ return jcAgo(iso, hNow); }   /* api.js */
/* "3.2 MB": isolated left-to-right so Arabic text doesn't flip it into "MB 3.2" */
function hDate(iso){ return isFinite(Date.parse(iso)) ? fmtDate(iso) : "?"; }   /* never "Invalid Date" (H11) */
function hMB(b){ return "\u2066" + (b >= 1073741824 ? (b / 1073741824).toFixed(1).replace(/\.0$/, "") + " GB" : (b / 1048576).toFixed(1) + " MB") + "\u2069"; }

/* jc_admin_report → rows of { st: ok | warn | bad | unknown | info, label, text, note } */
function healthChecks(r){
  var rows = [];
  hNow = isFinite(Date.parse(r.generated_at)) ? Date.parse(r.generated_at) : 0;
  function row(label, st, text, note){ rows.push({ label: jcT(label), st: st, text: text, note: note || "" }); }
  function unknown(label){ row(label, "unknown", jcT("adm_h_unknown")); }

  var s = hObj(r.snapshot);
  if (!s) unknown("adm_h_backup");
  else if (s.last_at === null && s.stale === true) row("adm_h_backup", "bad", jcT("adm_h_backup_none"));
  else if (s.stale === true && hAgo(s.last_at)) row("adm_h_backup", "bad", jcFmt("adm_h_backup_stale", { t: hAgo(s.last_at) }));
  else if (s.stale === false && hAgo(s.last_at)) row("adm_h_backup", "ok", jcFmt("adm_h_backup_ok", { t: hAgo(s.last_at) }));
  else unknown("adm_h_backup");

  var c = hObj(r.cron), lf = c && hObj(c.last_failure);
  var oldFail = lf && hAgo(lf.at) ? jcFmt("adm_h_cron_last_fail", { t: hAgo(lf.at) }) : "";
  if (!c) unknown("adm_h_cron");
  else if (c.job_present === false) row("adm_h_cron", "bad", jcT("adm_h_cron_missing"));
  else if (c.active === false) row("adm_h_cron", "bad", jcT("adm_h_cron_paused"));
  else if (c.job_present !== true || c.active !== true) unknown("adm_h_cron");
  else if (c.last_status === "failed") row("adm_h_cron", "bad", jcFmt("adm_h_cron_failed", { t: hAgo(c.last_run_at) || "?" }),
    lf && typeof lf.message === "string" ? lf.message : "");
  else if (c.last_status === "succeeded" && hAgo(c.last_run_at))   /* hourly: over 3 h since the last run is late (H12) */
    row("adm_h_cron", (hNow || Date.now()) - Date.parse(c.last_run_at) > 3 * 3600e3 ? "warn" : "ok",
      jcFmt("adm_h_cron_ok", { t: hAgo(c.last_run_at) }), oldFail);
  else if (c.last_status === "running" || c.last_status === "starting") row("adm_h_cron", "ok", jcT("adm_h_cron_running"), oldFail);
  else if (c.last_status == null) row("adm_h_cron", "warn", jcT("adm_h_cron_never"));
  else unknown("adm_h_cron");

  var m = hObj(r.maintenance);
  ["orphan_users", "photo_purge"].forEach(function(job){
    var j = m && hObj(m[job]), label = "adm_h_job_" + job;
    if (!j) unknown(label);
    else if (!owner) {                       /* reduced for non-owners (server, T5.2 hardening): ran / stale / failed */
      if (j.failed === true) row(label, "bad", jcFmt("adm_h_job_failed", { t: hAgo(j.last_at) || "?" }));
      else if (j.never_run === true) row(label, "warn", jcT("adm_h_job_never"));
      else if (j.stale === true) row(label, "bad", jcFmt("adm_h_job_stale", { t: hAgo(j.last_at) || "?" }));
      else if (j.failed === false && j.stale === false && hAgo(j.last_at)) row(label, "ok", jcFmt("adm_h_cron_ok", { t: hAgo(j.last_at) }));
      else unknown(label);
    }
    else if (j.error) row(label, "bad", jcFmt("adm_h_job_failed", { t: hAgo(j.last_at) || "?" }), String(j.error));
    else if (j.never_run === true) row(label, "warn", jcT("adm_h_job_never"));
    else if (j.stale === true) row(label, "bad", jcFmt("adm_h_job_stale", { t: hAgo(j.last_at) || "?" }));
    else if (j.stale === false && j.error === null && hNum(j.affected) && hAgo(j.last_at))   /* every field as the server sends it (H2) */
      row(label, "ok", jcFmt("adm_h_job_ok", { t: hAgo(j.last_at), n: j.affected }));
    else unknown(label);
  });

  /* WP-c: web push for this community (jc_admin_report().push); last_error is the owner's only (server strips it) */
  var pu = hObj(r.push);
  /* every field the server always sends, checked: an odd one is "couldn't check", never green (review M1, L1) */
  if (!pu || !hObj(pu.sent_24h) || !hNum(pu.gone_24h) || typeof pu.backlog !== "boolean" || typeof pu.last_run_failed !== "boolean" ||
      Object.keys(pu.sent_24h).some(function(k){ return !hNum(pu.sent_24h[k]); })) unknown("adm_h_push");
  else {
    var sent = Object.keys(pu.sent_24h).reduce(function(s, k){ return s + pu.sent_24h[k]; }, 0);
    var pnote = owner && pu.last_error ? String(pu.last_error) : "";
    if (pu.backlog) row("adm_h_push", "bad", jcFmt("adm_h_push_backlog", { m: hNum(pu.oldest_due_minutes) ? pu.oldest_due_minutes : "?" }), pnote);
    else if (pu.last_run_failed === true) row("adm_h_push", "warn", jcFmt("adm_h_push_failed", { t: hAgo(pu.last_run_at) || "?", n: sent, g: pu.gone_24h }), pnote);
    else row("adm_h_push", "ok", jcFmt("adm_h_push_ok", { n: sent, g: pu.gone_24h }));
  }

  /* whole-platform numbers (storage, wrong codes, join lockouts): the platform owner only (Zee, 2026-11-06);
     the server still sends them to any community admin until the per-community split */
  var st = owner ? hObj(r.storage) : "skip";
  if (st === "skip") {}
  else if (!st || !hNum(st.bytes) || !hNum(st.limit_bytes) || st.limit_bytes <= 0) unknown("adm_h_storage");
  else {
    var pct = Math.round(st.bytes * 1000 / st.limit_bytes) / 10;
    row("adm_h_storage", pct >= 100 ? "bad" : st.alert === true || pct >= 80 ? "warn" : "ok",
      jcFmt("adm_h_storage_text", { u: hMB(st.bytes), l: hMB(st.limit_bytes), p: pct }));
  }

  var t = hObj(r.traffic);
  if (!t || !hNum(t.hits_24h)) unknown("adm_h_traffic");
  else if (t.counter_suspect === true) row("adm_h_traffic", "warn", jcT("adm_h_traffic_suspect"));
  else if (t.counter_suspect === false) row("adm_h_traffic", "ok", jcFmt("adm_h_traffic_text", { n: t.hits_24h }));
  else unknown("adm_h_traffic");   /* the broken-counter flag missing is not "fine" (H1) */

  var rl = hObj(r.rate_limited_now);
  var joins = owner ? rl && rl.join_pre_membership : 0;
  if (!rl || !hNum(rl.admin_unlock) || !hNum(joins)) unknown("adm_h_locked");
  else if (rl.admin_unlock + joins > 0)
    row("adm_h_locked", "warn", owner ? jcFmt("adm_h_locked_text", { a: rl.admin_unlock, j: joins })
                                      : jcFmt("adm_h_locked_here", { a: rl.admin_unlock }));
  else row("adm_h_locked", "ok", jcT("adm_h_locked_none"));

  var f = hObj(r.failures_since_baseline);
  if (!owner) {}
  else if (!f || !hNum(f.admin_codes) || !hNum(f.join_codes)) unknown("adm_h_wrong");
  else row("adm_h_wrong", "info", jcFmt("adm_h_wrong_text", { a: f.admin_codes, j: f.join_codes, d: hDate(f.baseline_at) }));

  var sc = hObj(r.state_changes_24h);
  var scKeys = sc ? Object.keys(sc) : [];
  if (!sc || (scKeys.length && !scKeys.some(function(k){ return hNum(sc[k]); }))) unknown("adm_h_activity");   /* H9 */
  else {
    var bits = Object.keys(sc).filter(function(k){ return hNum(sc[k]) && sc[k] > 0; })
      .sort(function(a, b){ return sc[b] - sc[a]; })
      .map(function(k){ return jcFmt(jcOwn(CHANGE_KEYS, k) ? "adm_h_ch_" + k : "adm_h_ch_other", { n: sc[k], k: k }); });
    row("adm_h_activity", "info", bits.length ? bits.join(" · ") : jcT("adm_h_activity_none"));
  }
  return rows;
}
/* "Villa 12 · Ain Al Maha" — the label only, never the account behind a notice */
function noticeHome(h){
  h = hObj(h);
  if (!h || h.number == null) return jcT("adm_h_no_home");
  return jcHomeLabel({ type: h.building ? "apartment" : "villa", number: h.number, building: h.building }) +
    (h.village ? " · " + jcVillageName(cfg, h.village) : "");
}

/* ---------- Organizer Tools home: one panel per tab (ADM_TABS) ---------- */
/* OT-1 (Zee 2026-11-14): Now · Upcoming · Past chips with counts, and a search over the list already loaded.
   Now = live and started (today or earlier in community time, not yet ended); Past = ended or archived;
   Upcoming = the rest (drafts, coming soon, open for a later date). */
function evGroup(e){
  if (e.status === "archived" || e.ended === true) return "past";
  if (e.status === "live" && !e.coming_soon && typeof e.starts_at === "string" && jcDateOf(e.starts_at, cfg) <= jcTzToday(cfg)) return "now";
  return "upcoming";
}
/* after a save or a step, keep that event in sight: a draft just made, an event just published or closed moves
   to another chip, so follow it there (All already shows it) */
function evFollow(id){
  var e = byId(id);
  if (!e) return;
  if (!jcMatches(evQ, evFields(e))) evQ = "";          /* a search that would hide it is cleared */
  if (evShow === "all") return;
  evShow = evGroup(e); jcSetUrl("tab=events&show=" + evShow);
}
function evFields(e){ return [e.title_en, e.title_ar, e.slug, e.venue_name_en, e.venue_name_ar]; }
function evWhen(e){ var t = Date.parse(e.starts_at); return isFinite(t) ? t : Infinity; }   /* no date: last */
function evParts(){
  var groups = { now: [], upcoming: [], past: [] }, all = { now: 0, upcoming: 0, past: 0 };
  events.forEach(function(e){
    var g = evGroup(e);
    all[g]++;
    if (jcMatches(evQ, evFields(e))) groups[g].push(e);
  });
  /* the default (no chip chosen yet): what's on now, else what's coming, else the past */
  var show = EV_SHOWS.indexOf(evShow) >= 0 ? evShow : all.now ? "now" : all.upcoming ? "upcoming" : "past";
  function byDate(g){ return groups[g].slice().sort(function(a, b){ return g === "past" ? evWhen(b) - evWhen(a) : evWhen(a) - evWhen(b); }); }
  /* All: on now, then coming up (soonest first), then past (newest first) */
  groups.all = groups.now.concat(groups.upcoming, groups.past);
  var list = show === "all" ? byDate("now").concat(byDate("upcoming"), byDate("past")) : byDate(show);
  return {
    chips: jcChipsHtml({ id: "evChips", prefix: "evShow-", label: jcT("adm_ev_filter"), current: show,
                         items: EV_SHOWS.map(function(k){ return { key: k, text: jcT("adm_ev_" + k), n: groups[k].length }; }) }),
    list: list.length ? '<ul class="aevents jcgrid">' + list.map(eventRow).join("") + '</ul>'
        : '<p class="help" id="evNone" role="status">' + esc(evQ.trim() ? jcFmt("adm_ev_no_match", { q: evQ.trim() }) : jcT("adm_ev_none_" + show)) + '</p>'
  };
}
/* creating events is the community's step (T5.2 D2) */
function admEventsHtml(){
  var head = isOrganizer() ? '<div class="row"><button class="btn" type="button" id="newEv">' + esc(jcT("adm_new")) + '</button></div>' : '';
  if (!events.length) return head + '<p class="help">' + esc(jcT("adm_none")) + '</p>';
  var p = evParts();
  return head + '<div class="evtools"><div id="evChipsBox">' + p.chips + '</div>' +
    jcSearchHtml({ id: "evSearch", placeholder: jcT("adm_ev_search"), value: evQ }) + '</div>' +
    '<div id="evListBox">' + p.list + '</div>';
}
function wireEvRows(root){
  Array.prototype.forEach.call(root.querySelectorAll("[data-act]"), function(b){
    b.addEventListener("click", function(){ act(b.dataset.act, b.dataset.id, b); });
  });
}
function wireEvChips(){
  jcChipsWire("evChips", "evShow-", function(k){
    if (EV_SHOWS.indexOf(k) < 0) return;
    evShow = k; jcSetUrl("tab=events&show=" + k); show("home");
  });
}
function wireEvTools(){
  wireEvChips();
  var s = el("evSearch");
  if (s) s.addEventListener("input", function(){
    /* only the chips and the list redraw: the box keeps focus and the cursor */
    evQ = s.value;
    var p = evParts();
    el("evChipsBox").innerHTML = p.chips;
    el("evListBox").innerHTML = p.list;
    wireEvRows(el("evListBox"));
    wireEvChips();
  });
}
/* the banner (T5.2 PR 4): organizers any time; an event admin while an event they run is live */
function admBannerHtml(){
  return '<form class="panel" id="bannerForm" novalidate><p class="help">' + esc(jcT("adm_banner_help")) + '</p>' +
    '<textarea id="bannerText" maxlength="280" dir="auto" aria-label="' + esc(jcT("adm_banner")) + '"></textarea>' +
    bannerTieHtml() +
    '<div class="row"><button class="btn" id="bannerSave" type="submit">' + esc(jcT("adm_banner_post")) + '</button>' +
    '<button class="btn ghost" id="bannerClear" type="button">' + esc(jcT("adm_banner_clear")) + '</button></div></form>';
}
/* community (OT-2, Zee 2026-11-14): one settings-style row per screen (name, one line of what it's for, a chevron) instead
   of stacked buttons; Codes and Your Access are screens like the rest */
var CHEVRON = '<svg class="chev" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
  '<path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function setRow(id, title, desc, hot){
  return '<li><button class="setrow' + (hot ? ' hot' : '') + '" type="button" id="' + id + '"><span><b>' + esc(title) + '</b>' +
    '<small>' + esc(desc) + '</small></span>' + CHEVRON + '</button></li>';
}
function admCommunityHtml(){
  var rows = [];
  if (has("community")) rows.push(
    setRow("adOpen", jcT("adm_ad_open"), jcT("adm_row_admins_d")),
    setRow("hhOpen", jcT("adm_hh_open"), jcT("adm_row_hh_d")),
    setRow("healthOpen", jcT("adm_h_open"), jcT("adm_row_health_d")),
    setRow("mnOpen", jcT("adm_mn_open"), jcT("adm_row_names_d")),
    setRow("mdOpen", jcT("adm_md_open"), jcT("adm_row_modules_d")),
    setRow("ciOpen", jcT("adm_ci_open"), jcT("adm_row_info_d")),   /* R6 */
    setRow("codesOpen", jcT("adm_codes"), jcT("adm_row_codes_d")));
  if (owner) rows.push(setRow("fbOpen", jcT("adm_fb_title"),
    fb && fb.unread ? jcFmt("adm_fb_unread", { n: fb.unread }) : jcT("adm_row_fb_d"), !!(fb && fb.unread)));
  rows.push(setRow("accessOpen", jcT("adm_access"), jcT(scopes.length ? "adm_row_access_d" : "adm_row_access_d_add")));
  return '<ul class="setrows">' + rows.join("") + '</ul>';
}
/* the codes: rotate one, and the new code shows here once */
function admCodesHtml(){
  return '<div class="panel"><p class="help">' + esc(jcT("adm_codes_help")) + '</p>' +
    ["join", "community"].map(function(s){   /* RE-1: the shared events code is retired (AG-1 roles instead) */
      return '<div class="coderow"><span>' + esc(jcT("adm_code_" + s)) + '</span>' +
        '<button class="btn ghost" type="button" data-rotate="' + s + '">' + esc(jcT("adm_rotate")) + '</button></div>' +
        (newCode && newCode.scope === s
          ? '<div class="codebox" role="status"><span>' + esc(jcFmt("adm_new_code", { s: jcT("adm_code_" + s) })) + '</span>' +
            '<b id="newCode">' + esc(newCode.code) + '</b>' +
            '<button class="btn ghost" type="button" id="copyCode">' + esc(jcT("adm_copy")) + '</button></div>' : '');
    }).join("") + '</div>';
}

/* ---------- views ---------- */
var VIEWS = {
  lock: function(){
    el("view").innerHTML =
      '<h1>' + esc(jcT("adm_title")) + '</h1><p class="sub">' + esc(jcT("adm_lock_help")) + '</p>' +
      '<form class="panel" id="form" novalidate><label>' + esc(jcT("adm_code")) +
        '<input id="code" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>' +
        msgBox() + '<button class="btn" id="go" type="submit">' + esc(jcT("adm_unlock")) + '</button>' +
        (addingCode && canEnter() ? '<button class="btn ghost" id="back" type="button">' + esc(jcT("acct_back")) + '</button>' : '') +
      '</form>';
    on("back", function(){ addingCode = false; show("access"); });
    el("form").addEventListener("submit", function(ev){
      ev.preventDefault();
      var code = el("code").value.trim();
      if (!code) return showErr("BAD_ADMIN");
      busy("go", true);
      /* wrong code = HTTP 200 + {error: BAD_ADMIN}; rpc() rejects it (T3 contract) */
      rpc("jc_admin_unlock", { p_code: code }).then(function(s){
        scopes = s || [];
        if (!canEnter()) { busy("go", false); return showErr("NOT_ORGANIZER"); }
        addingCode = false;
        loadHome();
      }, function(e){ busy("go", false); showErr(e.code); });
    });
  },

  /* OT-3: the pets WhatsApp group, in plain words — what it does, how to get the link, who sees it (members only,
     never the public config — R5a W1) */
  petsgroup: function(){
    if (!isPetsAdmin()) return show("home");
    var html = '<h1>' + esc(jcT("pa_group")) + '</h1>' + msgBox();
    if (!pa || pa.err) {
      el("view").innerHTML = html + (pa ? '<div class="row"><button class="btn ghost" type="button" id="paRetry">' + esc(jcT("adm_ad_retry")) + '</button></div>'
                                        : '<p class="help">' + esc(jcT("working")) + '</p>');
      on("paRetry", function(){ pa = null; show("petsgroup"); });
      if (!pa) loadPets(); else showErr(pa.err);         /* reopened after a failure: say why, not just Retry */
      return;
    }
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
  },

  /* R5d-3a/3b — Manage one pet: recent sightings, hide / show again, archive with a reason (CC-7c: strays' care left) */
  petadmin: function(){
    if (!pv || !isPetsAdmin()) { pv = null; return show("home"); }
    if (!pa || pa.err) {
      el("view").innerHTML = msgBox() + (pa ? '<div class="row"><button class="btn ghost" type="button" id="pmListRetry">' + esc(jcT("adm_ad_retry")) + '</button></div>'
                                            : '<p class="help">' + esc(jcT("working")) + '</p>');
      on("pmListRetry", function(){ pa = null; show("petadmin"); });
      if (!pa) loadPets(); else showErr(pa.err);
      return;
    }
    var f = petById(pv.id);
    if (!f || !pmCan(f)) return pmGone();
    var live = jcModuleOn(cfg, "pets") && pv.err !== "MODULE_OFF", busyOff = pv.busy ? ' disabled' : '';
    if (live && !pv.detail && !pv.err && !pv.loading) pmLoad();
    var sp = PA_SPECIES.indexOf(f.species) >= 0 ? f.species : "other";
    var home = hObj(f.home) && f.home.number != null ? jcHomeLabel(f.home) : "";
    var html = '<h1 dir="auto">' + esc(petName(f)) + '</h1>' +
      '<p class="sub">' + esc(jcT("pt_sp_" + sp) + " · " + jcT("pt_kind_owned")) +
        (home ? ' · <span dir="auto">' + esc(home) + '</span>' : '') + '</p>' +
      msgBox() +
      '<div class="row"><a class="btn ghost" href="../pets/?pet=' + encodeURIComponent(f.id) + '">' + esc(jcT("pm_view")) + '</a></div>' +
      (live ? '' : '<p class="notice" id="pmOff">' + esc(jcT("pm_off_owned")) + '</p>') +
      pmSightNewHtml(live, busyOff) +
      /* the pet couldn't be read just now: say why (below) and offer to read it again */
      (live && pv.err ? '<div class="row"><button class="btn ghost" type="button" id="pmRetry">' + esc(jcT("adm_ad_retry")) + '</button></div>' : '');
    html +=pmSightHtml(live, busyOff) + pmHiddenHtml(live, busyOff) + pmArchiveHtml(f, home, busyOff);
    el("view").innerHTML = html;
    if (el("pmWhy")) el("pmWhy").value = pv.why;
    if (pv.err && pv.err !== "MODULE_OFF") showErr(pv.err);
    if (el("pmWhy")) el("pmWhy").addEventListener("input", function(){ pv.why = el("pmWhy").value; });
    each("[data-pmhide]", function(b){ pmHide(Number(b.dataset.pmhide), b.id); });
    each("[data-pmunhide]", function(b){ pmUnhide(Number(b.dataset.pmunhide), b.id); });
    on("pmHiddenToggle", function(){ pv.hiddenOpen = !pv.hiddenOpen; show("petadmin"); if (el("pmHiddenToggle")) el("pmHiddenToggle").focus(); });
    on("pmArchOpen", function(){ if (pv.busy) return; pv.arch = true; show("petadmin"); el("pmWhy").focus(); });
    on("pmArchKeep", function(){ pv.arch = false; pv.why = ""; show("petadmin"); if (el("pmArchOpen")) el("pmArchOpen").focus(); });
    on("pmArchGo", function(){ pmArchive(f, home); });
    on("pmRetry", function(){ pv.err = null; pv.detail = null; show("petadmin"); });
  },

  codes: function(){
    if (!has("community")) return show("home");
    el("view").innerHTML = '<h1>' + esc(jcT("adm_codes")) + '</h1>' + msgBox() + admCodesHtml();
    Array.prototype.forEach.call(document.querySelectorAll("[data-rotate]"), function(b){
      b.addEventListener("click", function(){ rotate(b.dataset.rotate, b); });
    });
    on("copyCode", function(){
      (navigator.clipboard ? navigator.clipboard.writeText(newCode.code) : Promise.reject())
        .then(function(){ el("copyCode").textContent = jcT("adm_copied"); },
              function(){ showErr("COPY_FAILED"); });   /* never let them think it copied */
    });
  },

  /* lock = drop CODE unlocks; event-admin grants are named and stay (a community admin removes them) */
  access: function(){
    el("view").innerHTML = '<h1>' + esc(jcT("adm_access")) + '</h1>' + msgBox() +
      '<p class="sub">' + esc(scopes.length ? jcFmt("adm_scopes", { s: scopes.map(scopeName).join(" · ") }) : jcT("adm_access_none")) + '</p>' +
      '<div class="panel"><button class="btn ghost" type="button" id="addCode">' + esc(jcT("adm_add_code")) + '</button>' +
      (scopes.length ? '<button class="btn ghost" type="button" id="exit">' + esc(jcT("adm_exit")) + '</button>' +
        '<p class="help">' + esc(jcT("adm_exit_help")) + '</p>' : '') + '</div>';
    on("addCode", function(){ addingCode = true; show("lock"); });
    on("exit", function(){
      busy("exit", true);
      rpc("jc_admin_exit").then(function(){
        scopes = []; admining = null; adminsData = null; ct = null; ctEd = null; cd = null; pa = null;   /* nothing of the code's stays cached */
        if (isEventAdmin() || owner) return loadHome();   /* still runs their own events / reads feedback */
        events = []; show("lock");
      }, function(e){ busy("exit", false); fail(e); });
    });
  },

  home: function(){
    /* T5.2 (Zee, 2026-11-06): a sub-menu like My Home — Events · Courts · Pets · Community · Banner (Banner last, Zee 2026-11-14) */
    var tabs = adminTabs();
    if (tabs.indexOf(admTab) < 0) admTab = tabs[0];
    var html =
      '<h1>' + esc(jcT("adm_title")) + '</h1>' +
      '<p class="sub">' + esc(scopes.length
        ? jcFmt("adm_scopes", { s: scopes.map(scopeName).join(" · ") })
        : isEventAdmin() ? jcT("adm_event_admin_sub") : jcT("adm_owner_sub")) + '</p>' +
      (tabs.length > 1 ? jcTabsHtml("atab-", tabs, admTab, admTabLabel, jcT("adm_title"), "admPanel") : '') +
      msgBox();
    var panel = ADM_TABS.filter(function(x){ return x.key === admTab; })[0].html();
    html += tabs.length > 1 ? '<div ' + jcTabPanel("atab-", admTab, "admPanel") + '>' + panel + '</div>' : panel;
    el("view").innerHTML = html;
    /* the tab row scrolls sideways when it can't fit (OT-1): keep the chosen tab in view */
    var at = el("atab-" + admTab);
    if (at && at.parentNode && at.parentNode.scrollWidth > at.parentNode.clientWidth) {
      var row = at.parentNode, r = at.getBoundingClientRect(), rr = row.getBoundingClientRect();
      if (r.left < rr.left || r.right > rr.right) row.scrollLeft += r.left < rr.left ? r.left - rr.left - 16 : r.right - rr.right + 16;
    }
    jcTabsWire("atab-", tabs, function(t){
      if (el("bannerText")) bannerDraft = el("bannerText").value;   /* a half-typed banner survives a tab switch */
      admTab = t;
      jcSetUrl("tab=" + t);
      show("home");
    });

    on("newEv", function(){ openEditor(null); });
    on("fbOpen", function(){ show("feedback"); });
    on("healthOpen", function(){ health = null; show("health"); });
    on("hhOpen", function(){ hh = null; show("households"); });
    on("mnOpen", function(){ mnDraft = null; mnSec = null; show("names"); });
    on("mdOpen", function(){ show("modules"); });
    on("ciOpen", function(){ ci = null; show("infolist"); });   /* R6 */
    on("adOpen", function(){ ad = null; adFind = { q: "", m: null, pick: {} }; show("admins"); });   /* no old lookup on a new visit (review M2) */
    on("codesOpen", function(){ show("codes"); });
    on("accessOpen", function(){ show("access"); });
    wireEvRows(document);
    if (admTab === "events") wireEvTools();
    wireAdmins();
    wireBanner();
    wireCourts();
    wirePets();
    var closeForm = el("closeForm");
    if (closeForm) closeForm.addEventListener("submit", function(e2){ e2.preventDefault(); closeEvent(); });
  },

  templates: function(){
    el("view").innerHTML =
      '<h1>' + esc(jcT("tpl_title")) + '</h1><p class="sub">' + esc(jcT("tpl_sub")) + '</p>' +
      '<div class="tpls">' + TEMPLATES.map(function(t){
        return '<button class="tpl" type="button" data-tpl="' + t.id + '"><b>' + esc(jcT("tpl_" + t.id)) + '</b>' +
          '<small>' + esc(jcT("tpl_" + t.id + "_help")) + '</small></button>';
      }).join("") + '</div>' +
      '<button class="btn ghost" id="cancel" type="button">' + esc(jcT("ev_cancel")) + '</button>';
    Array.prototype.forEach.call(document.querySelectorAll("[data-tpl]"), function(b){
      b.addEventListener("click", function(){
        var t = TEMPLATES.filter(function(x){ return x.id === b.dataset.tpl; })[0];
        ed = { ev: null, qs: fromSchema(t.schema), locked: false, slugTouched: false,
               kind: t.kind, look: t.look, venue: null, tpl: t };
        show("editor");
      });
    });
    on("cancel", function(){ show("home"); });
  },

  editor: function(){
    var ev = ed.ev || {};
    var draft = !ed.ev || ev.status === "draft";
    var schemaLocked = ed.locked;
    el("view").innerHTML =
      '<h1>' + esc(jcT(ed.ev ? "ed_edit" : "ed_new")) + '</h1>' +
      '<form class="panel" id="form" novalidate data-no-autoreload>' +
        '<p class="help">' + REQ + ' ' + esc(jcT("ed_req_note")) + '</p>' +
        '<label><span>' + esc(jcT("ed_title_en")) + REQ + '</span><input id="title_en" type="text" maxlength="120" required aria-required="true" dir="ltr"></label>' +
        '<label>' + esc(jcT("ed_title_ar")) + '<input id="title_ar" type="text" maxlength="120" dir="rtl"></label>' +
        '<label>' + esc(jcT("ed_slug")) + '<input id="slug" type="text" maxlength="41" autocapitalize="none" spellcheck="false"' +
          (draft ? '' : ' disabled') + '></label>' +
        '<p class="help">' + esc(jcT("ed_slug_help")) + '</p>' +
        /* formatting toolbar + preview (rich.js) — the text stays plain, markers only */
        '<label>' + esc(jcT("ed_desc_en")) + '<textarea id="description_en" maxlength="2000" dir="ltr"></textarea></label>' +
        '<div class="richpreview" id="prev_en" dir="ltr" hidden></div>' +
        '<label>' + esc(jcT("ed_desc_ar")) + '<textarea id="description_ar" maxlength="2000" dir="rtl"></textarea></label>' +
        '<div class="richpreview" id="prev_ar" dir="rtl" hidden></div>' +
        '<p class="help">' + esc(jcT("rich_help")) + '</p>' +
        '<div class="dates"><label>' + esc(jcT("ed_starts")) + '<input id="starts_at" type="datetime-local"></label>' +
          '<label>' + esc(jcT("ed_ends")) + '<input id="ends_at" type="datetime-local"></label></div>' +
        '<p class="help">' + esc(jcT("ed_time_help")) + '</p>' +
        /* T5.2 2c: what a sign-up means (fixed once anyone signs up) + the look */
        '<fieldset><legend>' + esc(jcT("ed_kind")) + '</legend>' +
          ["homes", "venue"].map(function(k){
            return '<label class="check"><input type="radio" name="kind" value="' + k + '"' +
              (ed.kind === k ? ' checked' : '') + (ed.locked ? ' disabled' : '') + '> <span><b>' +
              esc(jcT("ed_kind_" + k)) + '</b><small>' + esc(jcT("ed_kind_" + k + "_help")) + '</small></span></label>';
          }).join("") +
          (ed.locked ? '<p class="help">' + esc(jcT("ed_kind_locked")) + '</p>' : '') +
          /* a look this page doesn't know yet stays selected, so saving never rewrites it */
          '<label>' + esc(jcT("ed_look")) + '<select id="look">' + LOOKS.concat(LOOKS.indexOf(ed.look) < 0 ? [ed.look] : []).map(function(l){
            return '<option value="' + l + '"' + (ed.look === l ? ' selected' : '') + '>' + esc(jcT("look_" + l) === "look_" + l ? l : jcT("look_" + l)) + '</option>';
          }).join("") + '</select></label>' +
        '</fieldset>' +
        '<fieldset id="venueBox" hidden><legend>' + esc(jcT("ed_venue")) + '</legend>' +
          '<p class="notice">' + esc(jcT("ed_jicm")) + '</p>' +
          '<label><span>' + esc(jcT("ed_venue_name_en")) + REQ + '</span><input id="venue_name_en" type="text" maxlength="120" aria-required="true" dir="ltr"></label>' +
          '<label>' + esc(jcT("ed_venue_name_ar")) + '<input id="venue_name_ar" type="text" maxlength="120" dir="rtl"></label>' +
          '<p class="help" id="venuePinHelp">' + esc(jcT("ed_venue_pin_label")) + REQ + ' ' + esc(jcT("ed_venue_pin_help")) + '</p>' +
          pinMapHtml() +
          '<div class="row"><button type="button" class="btn ghost" id="setVenue">' + esc(jcT("ed_venue_here")) + '</button></div>' +
          '<p class="help" id="venueState" role="status"></p>' +
          '<label>' + esc(jcT("ed_capacity")) + '<input id="capacity" type="number" inputmode="numeric" min="1" max="5000" step="1"></label>' +
          '<p class="help">' + esc(jcT("ed_capacity_help")) + '</p>' +
          '<label class="check"><input type="checkbox" id="spots"> <span>' + esc(jcT("ed_spots")) + '</span></label>' +
          '<p class="help">' + esc(jcT("ed_spots_help")) + '</p>' +
        '</fieldset>' +
        '<fieldset><legend>' + esc(jcT("ed_features")) + '</legend>' + FEATURES.map(function(f){
          return '<label class="check"><input type="checkbox" id="f_' + f + '"> <span>' + esc(jcT("ed_f_" + f)) + '</span></label>';
        }).join("") + '</fieldset>' +
        /* R2b-2: the event's safety box — the community's security line + the lost-child meeting point */
        '<fieldset id="safetyBox"><legend>' + esc(jcT("ed_safety")) + '</legend>' +
          '<label class="check"><input type="checkbox" id="f_safety"> <span>' + esc(jcT("ed_safety_on")) + '</span></label>' +
          '<label>' + esc(jcT("ed_safety_phone")) + '<input id="safety_phone" type="tel" inputmode="tel" maxlength="24" autocomplete="off" dir="ltr"></label>' +
          '<p class="help">' + esc(jcT("ed_safety_phone_help")) + '</p>' +
          '<label>' + esc(jcT("ed_safety_meet_en")) + '<input id="safety_meeting_en" type="text" maxlength="200" dir="ltr"></label>' +
          '<label>' + esc(jcT("ed_safety_meet_ar")) + '<input id="safety_meeting_ar" type="text" maxlength="200" dir="rtl"></label>' +
          '<p class="help">' + esc(jcT("ed_safety_help")) + '</p>' +
        '</fieldset>' +
        '<fieldset><legend>' + esc(jcT("ed_questions")) + '</legend><div id="qs"></div>' +
          (schemaLocked ? '<p class="help">' + esc(jcT("ed_q_locked")) + '</p>'
            : '<p class="help">' + esc(jcT("ed_q_privacy")) + '</p>' +
              '<button class="btn ghost" type="button" id="addQ">' + esc(jcT("ed_q_add")) + '</button>' +
              '<div class="row"><button class="btn ghost small" type="button" id="useHalloween">' + esc(jcT("ed_q_halloween")) + '</button>' +
              '<button class="btn ghost small" type="button" id="clearQs">' + esc(jcT("ed_q_clear")) + '</button></div>') +
        '</fieldset>' +
        msgBox() +
        '<button class="btn" id="save" type="submit">' + esc(jcT("ed_save")) + '</button>' +
        '<button class="btn ghost" id="cancel" type="button">' + esc(jcT("ev_cancel")) + '</button>' +
      '</form>';
    /* prefill; defaultValue too, so update.js's "mid-form" check sees real edits only */
    ["title_en", "title_ar", "slug", "description_en", "description_ar"].forEach(function(k){
      el(k).value = el(k).defaultValue = ev[k] || "";
    });
    jcRichToolbar(el("description_en"), el("prev_en"));
    jcRichToolbar(el("description_ar"), el("prev_ar"));
    el("starts_at").value = el("starts_at").defaultValue = toLocalInput(ev.starts_at);
    el("ends_at").value = el("ends_at").defaultValue = toLocalInput(ev.ends_at);
    followStart(el("starts_at"), el("ends_at"));
    var feats0 = ed.ev ? ev.features : ed.tpl && ed.tpl.features;      /* a template pre-sets switches */
    FEATURES.forEach(function(f){ el("f_" + f).checked = !!(feats0 && feats0[f]); });
    el("f_safety").checked = el("f_safety").defaultChecked = !!(ed.ev && ev.features && ev.features.safety === true);
    var sf0 = (ed.ev && ev.safety) || {};
    [["safety_phone", "phone"], ["safety_meeting_en", "meeting_en"], ["safety_meeting_ar", "meeting_ar"]].forEach(function(p){
      el(p[0]).value = el(p[0]).defaultValue = typeof sf0[p[1]] === "string" ? sf0[p[1]] : "";
    });
    ["venue_name_en", "venue_name_ar"].forEach(function(k){ el(k).value = el(k).defaultValue = ev[k] || ""; });
    el("capacity").value = el("capacity").defaultValue = ev.capacity != null ? String(ev.capacity) : "";
    el("spots").checked = el("spots").defaultChecked = ed.ev ? !!ev.spots : !!(ed.tpl && ed.tpl.spots);
    drawVenueState();
    Array.prototype.forEach.call(document.querySelectorAll('input[name="kind"]'), function(r){
      r.addEventListener("change", syncKind);
    });
    syncKind();
    drawQuestions();

    el("title_en").addEventListener("input", function(){
      if (draft && !ed.slugTouched) el("slug").value = slugify(el("title_en").value);
    });
    el("slug").addEventListener("input", function(){ ed.slugTouched = true; });
    on("useHalloween", function(){
      if (ed.qs.length && !window.confirm(jcT("ed_q_replace_confirm"))) return;
      ed.qs = fromSchema(HALLOWEEN);
      FEATURES.forEach(function(k){ el("f_" + k).checked = TREAT_NIGHT[k] === true; });
      drawQuestions();
    });
    on("clearQs", function(){
      if (ed.qs.length && !window.confirm(jcT("ed_q_clear_confirm"))) return;
      ed.qs = []; drawQuestions();
    });
    on("addQ", function(){
      if (ed.qs.length >= 12) return showErr("Q_TOO_MANY");
      ed.qs.push({ key: null, label_en: "", label_ar: "", type: "enum", required: false, pin: "",
                   choices: [newChoice(), newChoice()] });
      drawQuestions();
      var inputs = document.querySelectorAll("#qs [data-q-label]");
      if (inputs.length) inputs[inputs.length - 1].focus();
    });
    on("cancel", function(){ ed = null; show("home"); });
    el("form").addEventListener("submit", function(e2){ e2.preventDefault(); saveEvent(); });
  },

  /* T5.2 PR 4 — one event's sign-ups, by village. A closed event is read-only (the server's
     5-day window decides how long it can be read at all). */
  signups: function(){
    var e = su.ev, venue = e.kind === "venue", ro = e.status !== "live";
    var head = '<h1>' + esc(title(e)) + '</h1>';
    if (!su.list) {
      el("view").innerHTML = head + msgBox() + (su.failed
        ? '<button class="btn" type="button" id="suRetry">' + esc(jcT("adm_retry")) + '</button>'
        : '<p class="help">' + esc(jcT("working")) + '</p>');
      on("suRetry", function(){ openSignups(su.ev); });
      if (su.failed) showErr(su.failed);
      return;
    }
    var ins = su.list.filter(function(x){ return x.status === "in"; });
    var hidden = ins.filter(function(x){ return x.hidden; }).length;
    var line = [jcFmt(venue ? "adm_households" : "adm_homes", { n: ins.length }),
                e.capacity ? jcFmt("adm_su_cap", { c: e.capacity }) : null,
                hidden ? jcFmt("adm_su_hidden_n", { n: hidden }) : null].filter(Boolean).join(" · ");
    var groups = {};
    ins.forEach(function(x){ (groups[x.village] = groups[x.village] || []).push(x); });   /* server order: building, number */
    var villages = Object.keys(groups).sort(jcVillageCmp(cfg));
    el("view").innerHTML = head + '<p class="sub">' + esc(line) + '</p>' +
      (ro ? '<p class="notice">' + esc(jcT("adm_su_readonly")) + '</p>' : '') +
      msgBox() +
      '<div class="panel"><button class="btn ghost" type="button" id="csv"' + (su.list.length ? '' : ' disabled') + '>' +
        esc(jcT("adm_csv")) + '</button><p class="help">' + esc(jcT("adm_csv_help")) + '</p></div>' +
      (ins.length ? villages.map(function(v){
        return '<h2 class="group">' + esc(jcVillageName(cfg, v)) + ' · ' + esc(groups[v].length) + '</h2>' +
          '<ul class="sulist jcgrid">' + groups[v].map(function(x){ return entryCard(x, ro); }).join("") + '</ul>';
      }).join("") : '<p class="help">' + esc(jcT("adm_su_none")) + '</p>');
    on("csv", downloadCsv);
    wireEntries();
  },

  /* T5.3 — feedback inbox (platform owner only; the server refuses anyone else) */
  feedback: function(){
    var html = '<h1>' + esc(jcT("adm_fb_title")) + '</h1>' + msgBox();
    if (!fb) {
      el("view").innerHTML = html + '<p class="help">' + esc(jcT("working")) + '</p>';
      return rpc("jc_feedback_list").then(function(d){ fb = d; if (current === "feedback") VIEWS.feedback(); }, fail);
    }
    html += '<p class="sub">' + esc(jcFmt("adm_fb_unread", { n: fb.unread })) + '</p>' +
      (fb.items.length ? '<ul class="fblist">' + fb.items.map(function(f){
        return '<li class="' + (f.read ? 'read' : '') + '"><div class="fbhead"><span class="fbkind">' + esc(jcT("fb_kind_" + f.kind)) + '</span>' +
          '<small>' + esc([f.home || jcT("adm_fb_no_home"), f.community_name, fmtDate(f.created_at)].filter(Boolean).join(" · ")) + '</small></div>' +
          '<p class="fbbody" dir="auto">' + esc(f.body) + '</p>' +
          (f.page ? '<small class="fbpage" dir="ltr">' + esc(f.page) + '</small>' : '') +
          '<button class="mini" type="button" data-fb="' + esc(f.id) + '" data-read="' + (f.read ? '0' : '1') + '">' +
            esc(jcT(f.read ? "adm_fb_mark_unread" : "adm_fb_mark_read")) + '</button></li>';
      }).join("") + '</ul>' : '<p class="help">' + esc(jcT("adm_fb_none")) + '</p>');
    el("view").innerHTML = html;
    Array.prototype.forEach.call(document.querySelectorAll("[data-fb]"), function(b){
      b.addEventListener("click", function(){
        b.disabled = true;
        rpc("jc_feedback_mark_read", { p_id: b.dataset.fb, p_read: b.dataset.read === "1" }).then(function(d){
          fb = d; if (current === "feedback") VIEWS.feedback();
        }, function(err){ b.disabled = false; fail(err); });
      });
    });
  },

  /* T5.2 PR 6 — App health: jc_admin_report in plain words, then the open notices.
     Every check starts as "couldn't check": a missing or unexpected value never shows ✅. */
  health: function(){
    var html = '<h1>' + esc(jcT("adm_h_title")) + '</h1>' + msgBox();
    if (!health) {
      el("view").innerHTML = html + '<p class="help">' + esc(jcT("working")) + '</p>';
      return loadHealth();
    }
    var rows = health.report ? healthChecks(health.report) : [];
    var issues = rows.filter(function(r){ return r.st === "bad" || r.st === "warn" || r.st === "unknown"; }).length +
      (health.noticesErr ? 1 : 0);   /* notices that didn't load are unchecked, not fine (H3) */
    var when = health.report && isFinite(Date.parse(health.report.generated_at)) ? fmtDate(health.report.generated_at) : fmtDate(health.at.toISOString());
    html += health.reportErr
      ? '<p class="hsum bad" role="status">' + esc(jcT("adm_h_failed")) + ' ' + esc(jcErrText({ code: health.reportErr })) + '</p>'
      : '<p class="hsum ' + (issues ? 'warn' : 'ok') + '" role="status">' + esc(issues ? jcFmt(issues === 1 ? "adm_h_issues_1" : "adm_h_issues", { n: issues }) : jcT("adm_h_all_good")) + '</p>';
    html += '<p class="sub">' + esc(jcFmt("adm_h_checked", { t: when })) + '</p>' +
      '<div class="row"><button class="btn ghost" type="button" id="healthRefresh">' + esc(jcT("adm_h_again")) + '</button></div>';
    if (rows.length) html += '<ul class="hlist">' + rows.map(function(r){
      return '<li class="hrow ' + r.st + '"><span class="hic" role="img" aria-label="' + esc(jcT("adm_h_st_" + r.st)) + '">' + HEALTH_ICON[r.st] + '</span>' +
        '<div><b>' + esc(r.label) + '</b><span>' + esc(r.text) + '</span>' +
        (r.note ? '<small dir="auto">' + esc(r.note) + '</small>' : '') + '</div></li>';
    }).join("") + '</ul>';
    /* notices: departures (rotate the code?), pins far from their village, invites over the cap */
    var ns = health.notices;
    html += '<h2 class="group">' + esc(jcFmt("adm_h_notices", { n: ns ? ns.length : "?" })) + '</h2>' +
      (health.noticesErr ? '<p class="help">' + esc(jcT("adm_h_notices_failed")) + ' ' + esc(jcErrText({ code: health.noticesErr })) + '</p>'
       : !ns.length ? '<p class="help">' + esc(jcT("adm_h_notices_none")) + '</p>'
       : '<ul class="fblist">' + ns.map(function(n){
          return '<li class="read"><div class="fbhead"><span class="fbkind" dir="auto">' + esc(noticeHead(n)) + '</span>' +
            '<small>' + esc(fmtDate(n.created_at)) + '</small></div>' +
            '<p class="fbbody">' + esc(noticeBody(n)) + '</p>' +
            '<div class="acts">' +
            (hObj(n.home) && n.home.id ? '<button class="mini" type="button" data-nhome="' + esc(n.home.id) + '">' + esc(jcT("adm_hh_open_home")) + '</button>' : '') +
            '<button class="mini" type="button" data-notice="' + esc(n.id) + '">' + esc(jcT("adm_h_resolve")) + '</button></div></li>';
        }).join("") + '</ul>');
    el("view").innerHTML = html;
    on("healthRefresh", function(){ if (resolving) return; health = null; VIEWS.health(); });
    Array.prototype.forEach.call(document.querySelectorAll("[data-nhome]"), function(b){
      b.addEventListener("click", function(){ hh = { data: null, open: null, focus: b.dataset.nhome }; show("households"); });
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-notice]"), function(b){
      b.addEventListener("click", function(){
        if (resolving) return;               /* one at a time: answers can't arrive out of order (H6) */
        resolving = true; b.disabled = true;
        var h = health;                      /* "Check Again" can't pull it out from under us (H5) */
        rpc("jc_admin_notice_resolve", { p_id: Number(b.dataset.notice) }).then(function(d){
          if (!Array.isArray(d)) throw { code: "UNKNOWN" };
          h.notices = d.filter(function(n){ return hObj(n) && Number.isSafeInteger(n.id); });
          if (current === "health" && health === h) { VIEWS.health(); showOk(jcT("adm_h_resolved")); }
        }).catch(function(err){
          b.disabled = false;
          if (err && err.code === "NOT_FOUND" && current === "health") {   /* already resolved elsewhere: reload */
            health = null; VIEWS.health(); return;
          }
          fail(err);
        }).finally(function(){ resolving = false; });
      });
    });
  },

  /* R1 — Households (community admins): invites over a household's limit, then every home by
     village with its members. Names are what the server sends (display name or masked email). */
  /* R4b-1a — admins at every level: named people, one-time invite links, one-tap Remove (community admins only;
     the server enforces it) */
  /* AM-1b — Modules (community admins; the server enforces it): each section On or Off in words, the community's
     own section names; tap → the usual confirm (what residents will see; nothing is deleted) → one call, then the
     bar and this list follow at once. A section with no entry in the community's settings is Off. */
  modules: function(){
    var html = '<h1>' + esc(jcT("adm_md_title")) + '</h1><p class="sub">' + esc(jcT("adm_md_sub")) + '</p>' + msgBox();
    if (!cfg) { el("view").innerHTML = html; el("msg").className = "msg err"; el("msg").textContent = jcT("error_config"); return; }
    el("view").innerHTML = html + '<ul class="mnlist">' + MD_KEYS.map(function(k){
      return '<li><button type="button" data-mdpick="' + k + '"' + (mdBusy ? ' disabled' : '') + '>' + jcIcon(k, 22) +
        '<span class="nm" dir="auto">' + esc(jcModName(k)) + '</span>' +
        '<span class="cur">' + esc(jcT(jcModuleOn(cfg, k) ? "adm_md_on" : "adm_md_off")) + '</span>' +
        '<span class="chev" aria-hidden="true">›</span></button></li>';
    }).join("") + '</ul>';
    Array.prototype.forEach.call(document.querySelectorAll("[data-mdpick]"), function(b){
      b.addEventListener("click", function(){ mdSwitch(b.dataset.mdpick); });
    });
  },

  /* RM — Section Names (community admins; the server enforces it): per module a name (EN + AR, or neither)
     and an optional title. Saving one section never touches another; empty boxes = the usual name. */
  names: function(){
    var html = '<h1>' + esc(jcT("adm_mn_title")) + '</h1><p class="sub">' + esc(jcT("adm_mn_sub")) + '</p>' + msgBox();
    if (!cfg) { el("view").innerHTML = html; el("msg").className = "msg err"; el("msg").textContent = jcT("error_config"); return; }
    /* first a short list of sections (Zee 2026-11-11: one long scroll was hard to use); tap one → only its boxes */
    if (!mnSec) {
      el("view").innerHTML = html + '<ul class="mnlist">' + mnKeys().map(function(k){
        var st = mnStored(k), cur = jcModName(k), usual = jcT(JC_MOD_NAME[k]);   /* RM-ok: the built-in name, shown beside the current one */
        return '<li><button type="button" data-mnpick="' + k + '">' + jcIcon(k, 22) +
          '<span class="nm">' + esc(usual) + '</span>' +
          '<span class="cur" dir="auto">' + esc(st.name_en ? cur : jcT("adm_mn_usual")) + '</span>' +
          '<span class="chev" aria-hidden="true">›</span></button></li>';
      }).join("") + '</ul>';
      Array.prototype.forEach.call(document.querySelectorAll("[data-mnpick]"), function(b){
        b.addEventListener("click", function(){
          if (mnKeys().indexOf(b.dataset.mnpick) < 0) return;
          mnSec = b.dataset.mnpick; mnDraft = null; show("names");
        });
      });
      return;
    }
    var d = mnDraft || {};
    el("view").innerHTML = html + [mnSec].map(function(k){
      var st = mnStored(k), v = Object.prototype.hasOwnProperty.call(d, k) && hObj(d[k]) ? d[k] : st, set = !!(st.name_en || st.title_en || st.title_ar);
      return '<form class="panel mnform" data-mn="' + k + '" novalidate>' +
        '<h2 class="group">' + jcIcon(k, 20) + ' ' + esc(jcT(JC_MOD_NAME[k])) + '</h2>' +
        MN_FIELDS.map(function(f){
          var val = String(v[f.k] || "");
          return '<label>' + esc(jcT("adm_mn_" + f.k)) +
            '<input type="text" data-f="' + f.k + '" maxlength="' + f.max + '" dir="' + f.dir + '" lang="' + (f.dir === "rtl" ? "ar" : "en") +
              '" autocomplete="off" spellcheck="false" value="' + esc(val) + '">' +
            '<small class="help" data-count="' + f.k + '">' + esc(jcFmt("adm_mn_count", { n: val.length, m: f.max })) + '</small></label>';
        }).join("") +
        '<p class="help">' + esc(jcT("adm_mn_hint")) + '</p>' +
        '<div class="row"><button class="btn" type="submit"' + (mnBusy ? ' disabled' : '') + '>' + esc(jcT("adm_mn_save")) + '</button>' +
        (set ? '<button class="btn ghost" type="button" data-mnreset="' + k + '"' + (mnBusy ? ' disabled' : '') + '>' + esc(jcT("adm_mn_reset")) + '</button>' : '') +
        '</div></form>';
    }).join("");
    Array.prototype.forEach.call(document.querySelectorAll("[data-mn]"), function(form){
      var k = form.dataset.mn;
      Array.prototype.forEach.call(form.querySelectorAll("[data-f]"), function(inp){
        inp.addEventListener("input", function(){
          var f = MN_FIELDS.filter(function(x){ return x.k === inp.dataset.f; })[0];
          form.querySelector('[data-count="' + f.k + '"]').textContent = jcFmt("adm_mn_count", { n: inp.value.length, m: f.max });
        });
      });
      form.addEventListener("submit", function(ev){ ev.preventDefault(); mnSave(k, mnRead()[k], form); });
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-mnreset]"), function(b){
      b.addEventListener("click", function(){
        mnSave(b.dataset.mnreset, { name_en: "", name_ar: "", title_en: "", title_ar: "" }, b.form);
      });
    });
  },

  admins: function(){
    var html = '<h1>' + esc(jcT("adm_ad_title")) + '</h1><p class="sub">' + esc(jcT("adm_ad_sub")) + '</p>' + msgBox();
    if (adErr) {
      el("view").innerHTML = html + '<div class="row"><button class="btn ghost" type="button" id="adRetry">' +
        esc(jcT("adm_ad_retry")) + '</button></div>';
      showErr(adErr);
      return wireAdminsView();
    }
    if (!ad) {
      el("view").innerHTML = html + '<p class="help">' + esc(jcT("working")) + '</p>';
      return loadAdmins();
    }
    /* code unlocks are ephemeral (R4a-3 review D3): the durable floor is two people added by invite */
    var invited = ad.community.admins.filter(function(a){ return a.via.indexOf("invite") >= 0; }).length;
    if (invited < 2) html += '<div class="panel adwarn" id="adWarn" role="note">' + esc(jcT("adm_ad_warn_two")) + '</div>';
    el("view").innerHTML = html + adFindHtml() + adScopes().filter(adShown).map(adScopeHtml).join("");
    wireAdminsView();
  },

  /* R4b-1b — add / edit one court */
  court: function(){
    var f = ctEd.f, locked = !!(f && f.upcoming > 0);
    var v = ctEd.draft || courtValues(f);
    var pub = !!(f && courtStatus(f) === "published");      /* Zee 2026-11-11: say where it stands, and that Publish is a step */
    el("view").innerHTML =
      '<h1>' + esc(jcT(f ? "ct_edit" : "ct_new")) + '</h1>' +
      '<p class="' + (pub ? 'notice' : 'notice draftnote') + '" id="ctStateNote">' + esc(jcT(pub ? "ct_ed_published" : f ? "ct_ed_draft" : "ct_ed_new")) + '</p>' +
      '<form class="panel" id="ctForm" novalidate data-no-autoreload>' +
        '<p class="help">' + REQ + ' ' + esc(jcT("ct_req_note")) + '</p>' +
        '<label><span>' + esc(jcT("ct_name_en")) + REQ + '</span><input id="ct_name_en" type="text" maxlength="60" required aria-required="true" dir="ltr"></label>' +
        '<label>' + esc(jcT("ct_name_ar")) + '<input id="ct_name_ar" type="text" maxlength="60" dir="rtl"></label>' +
        '<fieldset id="ctKind"><legend>' + esc(jcT("ct_kind")) + REQ + '</legend>' +
          JC_FAC_KINDS.map(function(k){
            return '<label class="check"><input type="radio" name="ct_kind" value="' + k + '"> <span>' + esc(jcT("ct_kind_" + k)) + '</span></label>';
          }).join("") + '</fieldset>' +
        /* NF-1: where the court is — never who may book it */
        '<label>' + esc(jcT("ct_village")) + '<select id="ct_village">' + courtVillageOptions(v.village_key) + '</select></label>' +
        '<p class="help">' + esc(jcT("ct_village_help")) + '</p>' +
        '<label>' + esc(jcT("ct_note")) + '<textarea id="ct_note" maxlength="200" dir="auto"></textarea></label>' +
        '<p class="help">' + esc(jcT("ct_note_help")) + '</p>' +
        '<fieldset><legend>' + esc(jcT("ct_pin")) + '</legend>' +
          '<p class="help">' + esc(jcT("ct_pin_help")) + '</p>' + pinMapHtml() +
          '<div class="row"><button type="button" class="btn ghost" id="ctPinHere">' + esc(jcT("ct_pin_here")) + '</button></div>' +
          '<p class="help" id="ctPinState" role="status"></p></fieldset>' +
        '<fieldset><legend>' + esc(jcT("ct_hours")) + '</legend>' +
          (locked ? '<p class="notice" id="ctLocked">' + esc(jcFmt("ct_locked", { n: f.upcoming })) + '</p>' : '') +
          '<label class="check"><input type="checkbox" id="ct_walk_on"' + (locked && !v.walk_on ? ' disabled' : '') + '> <span>' +
            esc(jcT("ct_walk_on")) + '</span></label>' +
          '<p class="help">' + esc(jcT("ct_walk_on_help")) + '</p>' +
          '<span class="row"><label>' + esc(jcT("ct_open")) + '<input id="ct_open" type="time" step="60"' + (locked ? ' disabled' : '') + '></label>' +
          '<label>' + esc(jcT("ct_close")) + '<input id="ct_close" type="time" step="60"' + (locked ? ' disabled' : '') + '></label></span>' +
          '<div id="ctGrid"><label>' + esc(jcT("ct_slot")) + '<select id="ct_slot"' + (locked ? ' disabled' : '') + '>' +
            [30, 45, 60, 90, 120].map(function(m){ return '<option value="' + m + '">' + esc(jcFmt("ct_slot_n", { n: m })) + '</option>'; }).join("") +
          '</select></label>' +
          '<label>' + esc(jcT("ct_window")) + '<input id="ct_window" type="number" inputmode="numeric" min="1" max="30" step="1"></label>' +
          '<p class="help">' + esc(jcT("ct_window_help")) + '</p></div></fieldset>' +
        msgBox() +
        (pub
          ? '<div class="row"><button class="btn" id="ctSave" type="submit">' + esc(jcT("ct_save")) + '</button>'
          /* Enter = the draft save (the form's only submit button); publishing is always a tap on its own button */
          : '<div class="row"><button class="btn" id="ctSavePub" type="button">' + esc(jcT("ct_save_publish")) + '</button>' +
            '<button class="btn ghost" id="ctSave" type="submit">' + esc(jcT("ct_save_draft")) + '</button>') +
        '<button class="btn ghost" id="ctCancel" type="button">' + esc(jcT("ct_cancel")) + '</button></div>' +
      '</form>';
    el("ct_name_en").value = v.name_en; el("ct_name_ar").value = v.name_ar; el("ct_note").value = v.location_note;
    var kr = JC_FAC_KINDS.indexOf(v.kind) >= 0 ? document.querySelector('input[name="ct_kind"][value="' + v.kind + '"]') : null;
    if (kr) kr.checked = true;
    el("ct_walk_on").checked = v.walk_on; el("ct_open").value = v.open_time; el("ct_close").value = v.close_time;
    el("ct_slot").value = String(v.slot_minutes); el("ct_window").value = v.window_days == null ? "" : String(v.window_days);
    if (!ctEd.draft) ctEd.pin = f && f.lat != null ? { lat: f.lat, lng: f.lng } : null;
    ctEd.draft = null;
    function syncWalk(){ el("ctGrid").hidden = el("ct_walk_on").checked; }
    el("ct_walk_on").addEventListener("change", syncWalk); syncWalk();
    drawCourtPin();
    vmap = initPinMap(ctEd.pin ? [ctEd.pin.lat, ctEd.pin.lng] : null);
    on("ctPinHere", function(){ if (vmap) { ctEd.pin = centerOf(vmap); drawCourtPin(); } });
    on("ctCancel", function(){ ctEd = null; show("home"); });
    el("ctForm").addEventListener("submit", function(e){ e.preventDefault(); saveCourt(false); });
    on("ctSavePub", function(){ saveCourt(true); });
  },

  /* R4b-2 — one court, one day */
  courtday: function(){
    if (!cd) return show("home");
    var name = ar() && cd.f.name_ar ? cd.f.name_ar : cd.f.name_en, today = cdToday(), max = cdAdd(today, CD_AHEAD);
    var html = '<h1 dir="auto">' + esc(name) + '</h1>' +
      '<p class="help">' + esc(jcT("cd_help")) + '</p>' +
      '<div class="cdbar"><button class="btn ghost small cdstep" type="button" id="cdPrev" aria-label="' + esc(jcT("cd_prev")) + '"' + (cd.date <= today ? ' disabled' : '') + '><span aria-hidden="true">‹</span></button>' +
      '<label class="cddate"><span class="cdpill" id="cdDay" aria-hidden="true">' + esc(cdDayText(cd.date)) + '</span><span class="sr-only">' + esc(jcT("cd_date")) + '</span>' +
      '<input id="cdDate" type="date" min="' + today + '" max="' + max + '" value="' + esc(cd.date) + '"></label>' +
      '<button class="btn ghost small cdstep" type="button" id="cdNext" aria-label="' + esc(jcT("cd_next")) + '"' + (cd.date >= max ? ' disabled' : '') + '><span aria-hidden="true">›</span></button></div>' +
      msgBox();
    if (cd.err) {
      el("view").innerHTML = html + '<div class="row"><button class="btn ghost" type="button" id="cdRetry">' + esc(jcT("adm_ad_retry")) + '</button></div>';
      showErr(cd.err);
      return cdWire();
    }
    if (!cd.slots) {
      el("view").innerHTML = html + '<p class="help">' + esc(jcT("working")) + '</p>';
      cdWire();
      if (!cd.loading) loadDay();
      return;
    }
    var open = cd.slots.map(function(s, i){ return Object.assign({ i: i }, s); }).filter(function(s){ return !cdOver(s); });
    if (cd.form && cd.form.kind === "block" && !open.length) cd.form = null;
    html += (cd.form && cd.form.kind === "block" ? cdBlockHtml(open)
             : open.length ? '<div class="row"><button class="btn" type="button" id="cdBlock">' + esc(jcT("cd_block")) + '</button></div>' : '') +
      (cd.slots.length ? '<ul class="sulist cdlist">' + cdRows(cd.slots).map(cdRowHtml).join("") + '</ul>'
                       : '<p class="help">' + esc(jcT("cd_none")) + '</p>');
    el("view").innerHTML = html;
    var dr = cd.draft; cd.draft = null;
    if (dr) {
      ["cdFrom", "cdTo", "cdLast", "cdWhy", "cdCancelWhy"].forEach(function(id){ if (el(id) && dr[id] != null) el(id).value = dr[id]; });
      var u = dr.until && document.querySelector('input[name="cdUntil"][value="' + (dr.until === "days" ? "days" : "day") + '"]');
      if (u) u.checked = true;
    }
    cdWire();
  },

  households: function(){
    var html = '<h1>' + esc(jcT("adm_hh_title")) + '</h1>' + msgBox();
    if (!hh || !hh.data) {
      el("view").innerHTML = html + '<p class="help">' + esc(jcT("working")) + '</p>';
      return loadHouseholds();
    }
    var d = hh.data;
    html += '<p class="sub">' + esc(jcFmt("adm_hh_sub", { h: hhCount("homes", d.homes.length), m: hhCount("members", d.homes.reduce(function(n, h){ return n + h.members.length; }, 0)) })) + '</p>' +
      '<div class="row"><button class="btn ghost" type="button" id="logOpen">' + esc(jcT("adm_log_open")) + '</button></div>';
    if (d.pending.length) html += '<h2 class="group">' + esc(jcFmt("adm_hh_pending", { n: d.pending.length })) + '</h2>' +
      '<p class="help">' + esc(jcT("adm_hh_pending_help")) + '</p>' +
      '<ul class="sulist">' + d.pending.map(function(p){
        var h = hhHome(p.home_id);
        return '<li data-invite="' + esc(p.invite_id) + '"><b dir="auto">' + esc(p.requester) + '</b>' +
          (p.email_masked && p.email_masked !== p.requester ? ' <small class="hhEmail" dir="ltr">' + esc(p.email_masked) + '</small>' : '') +
          '<div class="meta">' + esc(jcFmt("adm_hh_wants", { h: h ? hhLabel(h) : jcT("adm_h_no_home"), t: hDate(p.created_at) })) + '</div>' +
          '<div class="acts"><button class="mini" type="button" data-inv="' + esc(p.invite_id) + '" data-yes="1">' + esc(jcT("adm_hh_approve")) + '</button>' +
          '<button class="mini danger" type="button" data-inv="' + esc(p.invite_id) + '" data-yes="0">' + esc(jcT("adm_hh_decline")) + '</button></div></li>';
      }).join("") + '</ul>';
    if (d.homes.length) html += jcSearchHtml({ id: "hhSearch", placeholder: jcT("adm_hh_search"), value: hh.q || "" });
    html += '<div id="hhListBox">' + hhListHtml() + '</div>';
    el("view").innerHTML = html;
    on("logOpen", function(){ hlog = null; show("adminlog"); });
    wireHouseholds(document);
    /* OT-2: the search redraws only the homes, so the box keeps focus and what's typed */
    var hs = el("hhSearch");
    if (hs) hs.addEventListener("input", function(){
      hh.q = hs.value;
      hh.open = null;                                   /* a half-open edit would come back empty: close it */
      el("hhListBox").innerHTML = hhListHtml();
      wireHouseholds(el("hhListBox"));
    });
    if (hh.focus) {                          /* opened from a notice: that home, once */
      var li = document.querySelector('[data-home="' + CSS.escape(hh.focus) + '"]');
      hh.focus = null;
      if (li) {
        li.classList.add("focus");
        if (li.scrollIntoView) li.scrollIntoView({ block: "center" });
        /* a pin notice lands one tap from the fix (R1.1) */
        var pb = li.querySelector('[data-hh="pin"]');
        if (pb && pinFlagged(hhHome(li.dataset.home))) pb.focus();
      }
      else showErr("HOME_GONE");
    }
  },

  /* R1.1 — fix a home's own pin from Households (the sign-ups pin move's map, ring and confirm) */
  hhpin: function(){
    var h = hhHome(hhPin && hhPin.id);
    if (!h) { hhPin = null; return show("households"); }
    var flags = pinFlags(h);
    el("view").innerHTML =
      '<h1>' + esc(jcT(h.lat != null ? "adm_hh_pin_fix" : "adm_hh_pin_set")) + '</h1>' +
      '<p class="sub">' + esc(hhLabel(h)) + '</p>' +
      '<div class="panel"><p class="help">' + esc(jcT(h.lat != null ? "adm_pm_now_home" : "adm_pm_now_none")) + ' ' +
        esc(jcT("adm_hh_pin_help")) + '</p>' +
        (flags.length ? '<div class="flags">' + flags.map(function(t){ return '<span>' + esc(t) + '</span>'; }).join("") + '</div>' : '') +
        pinMapHtml() +
        msgBox() +
        '<button class="btn" type="button" id="hhPinGo">' + esc(jcT("adm_hh_pin_go")) + '</button>' +
        '<button class="btn ghost" type="button" id="hhPinCancel">' + esc(jcT("ev_cancel")) + '</button>' +
      '</div>';
    vmap = initPinMap(h.lat != null && h.lng != null ? [h.lat, h.lng] : null);
    on("hhPinGo", hhPinSave);
    on("hhPinCancel", function(){ if (hhBusy) return; hhPin = null; show("households"); });
    if (hhBusy) ["hhPinGo", "hhPinCancel"].forEach(function(b){ el(b).disabled = true; });   /* redrawn mid-save (language) */
  },

  /* R1 — the admin log: who did what, newest 100. The stored target holds ids: only a home
     label is ever drawn from it. No actor = a scheduled job (R2a's auto-close). */
  adminlog: function(){
    var html = '<h1>' + esc(jcT("adm_log_title")) + '</h1>' + msgBox();
    if (!hlog) {
      el("view").innerHTML = html + '<p class="help">' + esc(jcT("working")) + '</p>';
      return rpc("jc_admin_log_list").then(function(d){
        hlog = Array.isArray(d) ? d.filter(hObj) : [];
        if (current === "adminlog") VIEWS.adminlog();
      }, fail);
    }
    html += '<p class="sub">' + esc(jcT("adm_log_sub")) + '</p>' +
      (hlog.length ? '<ul class="fblist">' + hlog.map(function(l){
        var t = hObj(l.target) || {}, h = typeof t.home_id === "string" ? hhHome(t.home_id) : null;
        var what = l.action === "module_set" && MD_KEYS.indexOf(t.module) >= 0 && typeof t.on === "boolean"
          ? jcFmt(t.on ? "adm_log_module_set_on" : "adm_log_module_set_off", { m: jcModName(t.module) })   /* AM-1b */
          : jcOwn(LOG_KEYS, l.action) ? jcT("adm_log_" + l.action) : jcFmt("adm_log_other", { k: String(l.action) });
        var who = typeof l.actor === "string" && l.actor ? l.actor : jcT("adm_log_auto");
        return '<li class="read"><div class="fbhead"><span class="fbkind">' + esc(what) + '</span>' +
          '<small>' + esc(hDate(l.at)) + '</small></div>' +
          '<p class="fbbody" dir="auto">' + esc([who, h ? hhLabel(h) : ""].filter(Boolean).join(" · ")) + '</p></li>';
      }).join("") + '</ul>' : '<p class="help">' + esc(jcT("adm_log_none")) + '</p>');
    el("view").innerHTML = html;
  },

  /* T5.2 PR 4 — move one sign-up's pin: the home's own pin (everywhere) or this event only */
  pinmove: function(){
    var x = pm.x;
    var where = x.event_lat != null ? "adm_pm_now_event" : x.home_lat != null ? "adm_pm_now_home" : "adm_pm_now_none";
    el("view").innerHTML =
      '<h1>' + esc(jcT("adm_pm_title")) + '</h1>' +
      '<p class="sub">' + esc(jcHomeLabel(x) + " · " + jcVillageName(cfg, x.village)) + '</p>' +
      '<div class="panel"><p class="help">' + esc(jcT(where)) + ' ' + esc(jcT("adm_pm_help")) + '</p>' +
        pinMapHtml() +
        msgBox() +
        '<button class="btn" type="button" id="pmHome">' + esc(jcT("adm_pm_home")) + '</button>' +
        '<button class="btn ghost" type="button" id="pmEvent">' + esc(jcT("adm_pm_event")) + '</button>' +
        (x.event_lat != null ? '<button class="btn ghost" type="button" id="pmReset">' + esc(jcT("adm_pm_reset")) + '</button>' : '') +
      '</div>';
    var lat = x.event_lat != null ? x.event_lat : x.home_lat, lng = x.event_lat != null ? x.event_lng : x.home_lng;
    vmap = initPinMap(lat != null ? [lat, lng] : null);
    on("pmHome", function(){ movePin("home"); });
    on("pmEvent", function(){ movePin("event"); });
    on("pmReset", function(){ movePin("reset"); });
  },
  /* R6c — The Community → Info pages (community admins; the server enforces it): the list, the page editor, the pin
     picker for a row's Directions button. Plan docs/plans/R6-plan.md; contract docs/plans/R6c-contract.md. */
  infolist: function(){ ciListView(); },
  infoedit: function(){ ciEditView(); },
  infopin: function(){ ciPinView(); },
};

/* ---------- Households (R1) ---------- */
/* admin-log actions in words; anything else shows its own name */
/* ---------- RM — section names ---------- */
/* The built-in role / tab / scope words name a module: show the community's own section name instead.
   Not 'community' — there it means the community-admin role, not The Community section. */
function scopeName(s){ return s === "events" || s === "bookings" || s === "pets" || s === "marketplace" ? jcModName(s) : jcT("scope_" + s); }   /* RM-ok */
function adScopeName(s){ return jcRoleName(s); }   /* nav.js: shared with the Commons home's new-role notice */
function admTabLabel(t){ return t === "events" ? jcModName("events") : t === "courts" ? jcModName("bookings") : t === "pets" ? jcModName("pets") : jcT("adm_tab_" + t); }   /* RM-ok */
var MN_KEYS = ["events", "bookings", "pets", "community"];
/* CC-1: Cats can be renamed while it is switched on; MK: so can Marketplace and Borrow */
function mnKeys(){
  var k = ["events", "bookings", "pets"].concat(["cats", "marketplace", "borrow"].filter(function(m){ return jcModuleOn(cfg, m); }));
  return k.length === 3 ? MN_KEYS : k.concat(["community"]);
}
var MN_FIELDS = [{ k: "name_en", max: 14, dir: "ltr" }, { k: "name_ar", max: 18, dir: "rtl" },
                 { k: "title_en", max: 40, dir: "ltr" }, { k: "title_ar", max: 40, dir: "rtl" }];
var mnDraft = null;       /* { <module>: {name_en, …} } typed, not saved — survives a language switch */
var mnBusy = false;
var mnSec = null;         /* the section open in the editor; null = the list of sections */
/* Back: from a section's boxes to the list (not while a save is in flight), from the list to Organizer Tools */
function mnBack(){
  if (!mnSec) return show("home");
  if (mnBusy) return;
  mnSec = null; mnDraft = null; show("names");
}
function mnStored(k){
  var l = cfg && hObj(cfg.labels), e = (l && Object.prototype.hasOwnProperty.call(l, k) && hObj(l[k])) || {}, n = hObj(e.name) || {}, t = hObj(e.title) || {};
  return { name_en: n.en || "", name_ar: n.ar || "", title_en: t.en || "", title_ar: t.ar || "" };
}
function mnRead(){
  var d = {};
  Array.prototype.forEach.call(document.querySelectorAll("[data-mn]"), function(form){
    var v = {};
    Array.prototype.forEach.call(form.querySelectorAll("[data-f]"), function(inp){ v[inp.dataset.f] = inp.value; });
    d[form.dataset.mn] = v;
  });
  return d;
}
function mnSave(k, v, form){
  if (mnBusy) return;
  mnBusy = true;
  Array.prototype.forEach.call(form.querySelectorAll("button"), function(b){ b.disabled = true; });
  mnDraft = mnRead();
  rpc("jc_admin_module_label_set", { p_module: k, p_name_en: v.name_en, p_name_ar: v.name_ar,
                                     p_title_en: v.title_en, p_title_ar: v.title_ar }).then(function(labels){
    mnBusy = false;
    cfg = Object.assign({}, cfg, { labels: hObj(labels) || {} });
    if (mnDraft) delete mnDraft[k];
    paint();                                  /* the bar and this page's title follow at once */
    if (current !== "names") return;          /* left the screen while saving: never draw it over another (review M1) */
    VIEWS.names();
    showOk(jcFmt("adm_mn_saved", { m: jcModName(k) }));
  }, function(e){
    mnBusy = false;
    if (e.code === "NOT_ADMIN") return fail(e);
    if (current !== "names") return;
    VIEWS.names();
    jcShowErrFor("adm_mn_err_", e.code);
  });
}

/* ---------- AM-1b — modules on / off ---------- */
var MD_KEYS = ["events", "bookings", "pets", "cats", "marketplace", "borrow", "community"];   /* the switchable sections (AM-1a jc_admin_module_set; MK; R6 adds community) */
var mdBusy = false;
function mdSwitch(k){
  if (mdBusy || MD_KEYS.indexOf(k) < 0) return;
  var turnOn = !jcModuleOn(cfg, k), name = jcModName(k);
  if (!window.confirm(jcFmt(turnOn ? "adm_md_on_q" : "adm_md_off_q", { m: name }))) return;
  mdBusy = true;
  Array.prototype.forEach.call(document.querySelectorAll("[data-mdpick]"), function(b){ b.disabled = true; });
  rpc("jc_admin_module_set", { p_module: k, p_on: turnOn }).then(function(mods){
    mdBusy = false;
    cfg = Object.assign({}, cfg, { modules: hObj(mods) || {} });
    paint();                                  /* the bar shows / hides the section at once */
    if (current !== "modules") return;        /* left the screen meanwhile: never draw over another */
    VIEWS.modules();
    showOk(jcFmt(turnOn ? "adm_md_now_on" : "adm_md_now_off", { m: name }));
  }, function(e){
    mdBusy = false;
    if (e.code === "NOT_ADMIN") return fail(e);
    if (current !== "modules") return;
    VIEWS.modules();
    jcShowErrFor("adm_md_err_", e.code);
  });
}

var LOG_KEYS = { home_edit: "y", home_pin_set: "y", home_suppress: "y" /* old rows (HH removed the action) */, member_remove: "y", member_name_clear: "y", invite_approve: "y",
  invite_decline: "y", code_rotate: "y", broadcast_set: "y", notice_resolve: "y", event_save: "y", event_publish: "y",
  event_signups: "y", event_announce: "y", event_close: "y", event_autoclose: "y", entry_moderate: "y", entry_pin_set: "y",
  entry_spot_set: "y", event_admin_link: "y", event_admin_accept: "y", event_admin_revoke: "y",
  broadcast_tie: "y",
  /* R4b-2: courts + per-module admins (R4a / R4a-2) */
  facility_save: "y", facility_status: "y", block_create: "y", block_remove: "y", booking_cancel: "y",
  module_admin_link: "y", module_admin_accept: "y", module_admin_revoke: "y",
  /* RM */
  module_label_set: "y",
  /* AM-1 */
  module_set: "y",
  /* R5d-1: Pets (S4 + R5a). stray_save / pet_care_* stay: the admin log keeps their old rows after CC-7c */
  stray_save: "y", pet_care_set: "y", pet_care_add: "y", pet_archive: "y", sighting_hide: "y", pets_group_set: "y",
  /* soft archive */
  pet_restore: "y", sighting_unhide: "y",
  /* CC-2: Cats areas + stations (content never logged) */
  cat_area_save: "y", cat_station_save: "y" };
/* the homes list, well-formed rows only (a null row would throw while drawing) */
function hhShape(d){
  if (!hObj(d) || !Array.isArray(d.homes) || !Array.isArray(d.pending)) return null;
  return { homes: d.homes.filter(function(h){ return hObj(h) && h.id; }).map(function(h){
             return Object.assign({}, h, { members: Array.isArray(h.members) ? h.members.filter(hObj) : [] });
           }),
           pending: d.pending.filter(function(p){ return hObj(p) && p.invite_id; }) };
}
function hhHome(id){ return ((hh && hh.data && hh.data.homes) || []).filter(function(h){ return h.id === id; })[0]; }
/* NF-3: villages A–Z (Arabic order in Arabic), then building and house number; only villages with homes, so a home in a
   village the config doesn't list still shows. OT-2: the search (number, building, village, member name) narrows it. */
function hhFields(h){
  return [jcHomeLabel(h), h.number, h.building, jcVillageName(cfg, h.village)].concat(h.members.map(function(m){ return m.name; }));
}
function hhListHtml(){
  var d = hh.data, q = (hh.q || "").trim();
  var homes = d.homes.filter(function(h){ return jcMatches(q, hhFields(h)); });
  var keys = [];
  homes.forEach(function(h){ if (keys.indexOf(h.village) < 0) keys.push(h.village); });
  keys.sort(jcVillageCmp(cfg));
  return keys.map(function(k){
    var hs = homes.filter(function(h){ return h.village === k; }).sort(jcHomeNumCmp);
    var pinned = hs.filter(function(h){ return h.lat != null; }).length;
    var people = hs.reduce(function(n, h){ return n + h.members.length; }, 0);
    return '<h2 class="group">' + esc(jcVillageName(cfg, k)) + '</h2>' +
      '<p class="help">' + esc(jcFmt("adm_hh_counts", { h: hhCount("homes", hs.length), p: pinned, m: hhCount("members", people) })) + '</p>' +
      '<ul class="sulist jcgrid">' + hs.map(homeCard).join("") + '</ul>';
  }).join("") || '<p class="help" id="hhNone" role="status">' +
    esc(q && d.homes.length ? jcFmt("adm_hh_no_match", { q: q }) : jcT("adm_hh_none")) + '</p>';
}
function hhCount(what, n){ return jcFmt(n === 1 ? "adm_hh_n_" + what + "_1" : "adm_hh_n_" + what, { n: n }); }   /* UI review G3: 1 home, 2 homes */
function hhLabel(h){ return jcHomeLabel(h) + " · " + jcVillageName(cfg, h.village); }
function loadHouseholds(){
  if (!hh) hh = { data: null, open: null, focus: null };
  var mine = hh;
  return rpc("jc_admin_homes_list").then(function(d){
    d = hhShape(d);
    if (!d) throw { code: "UNKNOWN" };
    if (hh !== mine) return;
    hh.data = d;
    if (current === "households") VIEWS.households();
  }).catch(function(err){ if (hh === mine && current === "households") fail(err && err.code ? err : { code: "UNKNOWN" }); });
}
/* the pin's own flags, in words (the card and the pin fix show the same ones) */
function pinFlags(h){
  var f = hObj(h.flags) || {}, flags = [];
  if (h.lat == null) flags.push(jcT("adm_hh_no_pin"));
  if (f.pin_far) flags.push(jcT("adm_hh_pin_far"));
  if (f.pin_near) flags.push(jcT("adm_hh_pin_near"));
  return flags;
}
function pinFlagged(h){ return !!h && pinFlags(h).length > 0; }
function homeCard(h){
  var flags = pinFlags(h);
  if (!h.members.length) flags.push(jcT("adm_hh_empty"));
  var open = hh.open && hh.open.id === h.id ? hh.open : null;
  function b(a, label, cls, m){
    return '<button class="mini' + (cls ? ' ' + cls : '') + '" type="button" data-hh="' + a + '" data-id="' + esc(h.id) + '"' +
      (m != null ? ' data-m="' + m + '"' : '') + '>' + esc(label) + '</button>';
  }
  /* a member is addressed by position in this list: no account id goes into the page */
  var members = h.members.length ? '<ul class="adminlist">' + h.members.map(function(m, i){
    /* SN-2: the masked email beside a chosen name, so lookalike names can be told apart (an unnamed member's name
       already is the masked email: shown once); Clear Name only when there is a name to clear */
    return '<li><span><span dir="auto">' + esc(m.name) + '</span>' +
      (m.named && m.email_masked ? '<small class="hhEmail" dir="ltr">' + esc(m.email_masked) + '</small>' : '') +
      '<small>' + esc(jcFmt("adm_hh_joined", { t: hDate(m.joined_at) })) + '</small></span>' +
      '<span class="acts">' + (m.named ? b("clearname", jcT("adm_hh_clearname"), "", i) : '') +
      b("remove", jcT("adm_hh_remove"), "danger", i) + '</span></li>';
  }).join("") + '</ul>' : '';
  var acts = '<div class="acts">' + b("edit", jcT("adm_hh_edit")) +
    b("pin", jcT(h.lat != null ? "adm_hh_pin_fix" : "adm_hh_pin_set")) + '</div>';   /* HH: no Hide / Show */
  var form = '';
  if (open && open.what === "edit") {
    var vs = ((cfg && cfg.villages) || []).filter(function(v){ return v.status === "delivered" || v.key === h.village; });
    form = '<form class="suform" data-form="edit" data-id="' + esc(h.id) + '" novalidate>' +
      '<label>' + esc(jcT("claim_village")) + '<select id="hhVillage" data-in>' + vs.map(function(v){
        return '<option value="' + esc(v.key) + '"' + (v.key === h.village ? ' selected' : '') + '>' + esc(jcVillageName(cfg, v.key)) + '</option>';
      }).join("") + '</select></label>' +
      '<label>' + esc(jcT("claim_type")) + '<select id="hhType" data-in>' + ["villa", "townhouse", "apartment"].map(function(t){
        return '<option value="' + t + '"' + (t === h.type ? ' selected' : '') + '>' + esc(jcT("type_" + t)) + '</option>';
      }).join("") + '</select></label>' +
      '<label id="hhBldWrap"' + (h.type === "apartment" ? '' : ' hidden') + '>' + esc(jcT("claim_building")) +
        '<input id="hhBuilding" type="text" maxlength="20" autocomplete="off" dir="auto" data-in></label>' +
      '<label>' + esc(jcT("adm_hh_number")) + '<input id="hhNumber" type="text" maxlength="12" autocomplete="off" dir="auto" data-in></label>' +
      '<div class="row"><button class="btn small" type="submit">' + esc(jcT("ed_save")) + '</button>' +
      '<button class="btn ghost small" type="button" data-cancel>' + esc(jcT("ev_cancel")) + '</button></div></form>';
  }
  if (open && open.what === "remove" && h.members[open.m]) {
    form = '<form class="suform" data-form="remove" data-id="' + esc(h.id) + '" novalidate>' +
      '<p class="help">' + esc(jcFmt("adm_hh_remove_q", { n: h.members[open.m].name, h: jcHomeLabel(h) })) + '</p>' +
      '<label class="check"><input type="checkbox" id="hhDelete"> <span><b>' + esc(jcT("adm_hh_delete")) + '</b>' +
        '<small>' + esc(jcT("adm_hh_delete_help")) + '</small></span></label>' +
      '<div class="row"><button class="btn small danger" type="submit">' + esc(jcT("adm_hh_remove_go")) + '</button>' +
      '<button class="btn ghost small" type="button" data-cancel>' + esc(jcT("ev_cancel")) + '</button></div></form>';
  }
  return '<li data-home="' + esc(h.id) + '"><b>' + esc(jcHomeLabel(h)) + '</b>' +
    (flags.length ? '<div class="flags">' + flags.map(function(t){ return '<span>' + esc(t) + '</span>'; }).join("") + '</div>' : '') +
    members + acts + form + '</li>';
}
/* every write returns the whole homes list → redraw, then say so. One write at a time: a second
   tap waits (review PR #63). A late answer keeps the data but never pulls the person off another
   screen. A list that changed under us (already decided, already in a home) is read again. */
function hhMsg(text){
  var m = el("msg"); if (!m) return;
  m.className = "msg err"; m.textContent = text;
  if (m.scrollIntoView) m.scrollIntoView({ block: "nearest" });
}
function hhWrite(name, args, okText){
  if (hhBusy) return;
  hhBusy = true;
  var from = current;
  function onErr(err){
    hhBusy = false;
    Array.prototype.forEach.call(document.querySelectorAll("#view button"), function(n){ n.disabled = false; });
    err = err && err.code ? err : { code: "UNKNOWN" };
    /* some resident-worded errors would mislead here ("ask one of them for an invite") */
    var k = "adm_hh_err_" + err.code;
    if (err.code === "NOT_ADMIN" || jcT(k) === k) return fail(err);
    if ((err.code === "NOT_FOUND" || err.code === "ALREADY_HAS_HOME") && hh && current === "households") {
      hh.data = null; hh.open = null;
      return loadHouseholds().then(function(){ if (current === "households") hhMsg(jcT(k)); });
    }
    hhMsg(jcT(k));
  }
  return rpc(name, args).then(function(d){
    d = hhShape(d);
    if (!d) return onErr({ code: "UNKNOWN" });
    hhBusy = false;
    if (!hh) return;
    hh.data = d;
    if (current !== from) return;
    hh.open = null;
    show("households");
    showOk(okText);
  }, onErr);
}
function wireHouseholds(root){
  Array.prototype.forEach.call(root.querySelectorAll("[data-inv]"), function(b){
    b.addEventListener("click", function(){
      if (hhBusy) return;
      var yes = b.dataset.yes === "1";
      Array.prototype.forEach.call(document.querySelectorAll('[data-inv="' + CSS.escape(b.dataset.inv) + '"]'), function(n){ n.disabled = true; });
      hhWrite("jc_admin_invite_decide", { p_invite: b.dataset.inv, p_approve: yes }, jcT(yes ? "adm_hh_approved" : "adm_hh_declined"));
    });
  });
  Array.prototype.forEach.call(root.querySelectorAll("[data-hh]"), function(b){
    b.addEventListener("click", function(){
      var h = hhHome(b.dataset.id), a = b.dataset.hh;
      if (!h || hhBusy) return;
      if (a === "pin") { hh.open = null; hhPin = { id: h.id }; return show("hhpin"); }
      if (a === "clearname") {                          /* SN-2: clear only, never edit; asked first, by name */
        var cm = h.members[Number(b.dataset.m)];
        if (!cm || !cm.user_id || !window.confirm(jcFmt("adm_hh_clearname_confirm", { n: cm.name }))) return;
        b.disabled = true;
        return hhWrite("jc_admin_member_name_clear", { p_user: cm.user_id }, jcT("adm_hh_name_cleared"));
      }
      if (a === "edit" || a === "remove") {
        var m = a === "remove" ? Number(b.dataset.m) : null;
        var same = hh.open && hh.open.id === h.id && hh.open.what === a && hh.open.m === m;
        hh.open = same ? null : { id: h.id, what: a, m: m };
        show("households");
        if (!same && a === "edit") {
          el("hhBuilding").value = el("hhBuilding").defaultValue = h.building || "";
          el("hhNumber").value = el("hhNumber").defaultValue = h.number || "";
          el("hhNumber").focus();
        }
        return;
      }
    });
  });
  Array.prototype.forEach.call(root.querySelectorAll("[data-cancel]"), function(b){
    b.addEventListener("click", function(){ if (hhBusy) return; hh.open = null; show("households"); });
  });
  var t = el("hhType");
  if (t) t.addEventListener("change", function(){ el("hhBldWrap").hidden = t.value !== "apartment"; });
  Array.prototype.forEach.call(root.querySelectorAll("[data-form]"), function(f){
    f.addEventListener("submit", function(ev){
      ev.preventDefault();
      var h = hhHome(f.dataset.id);
      if (!h || hhBusy) return;
      var go = f.querySelector('button[type="submit"]');
      if (f.dataset.form === "edit") {
        var type = el("hhType").value;
        go.disabled = true;
        return hhWrite("jc_admin_home_edit", { p_home: h.id, p_village: el("hhVillage").value, p_type: type,
          p_building: type === "apartment" ? el("hhBuilding").value.trim() : null, p_number: el("hhNumber").value.trim() },
          jcT("adm_hh_saved"));
      }
      var m = h.members[hh.open && hh.open.m];
      if (!m || !m.user_id) return;
      var del = el("hhDelete").checked;
      /* deleting the account can't be undone: asked twice, by name */
      if (del && !window.confirm(jcFmt("adm_hh_delete_confirm", { n: m.name }))) return;
      go.disabled = true;
      hhWrite("jc_admin_member_remove", { p_user: m.user_id, p_delete_account: del },
        jcFmt(del ? "adm_hh_removed_deleted" : "adm_hh_removed", { n: m.name }));
    });
  });
}

/* R2a (D2): the hourly job closes an event 24 h after its end */
function closesAt(e){
  return e.closes_at || (e.ends_effective ? new Date(Date.parse(e.ends_effective) + 864e5).toISOString() : null);
}
/* R2a (D-M4): a start with no end means "sign-ups stop 6 h after the start, it closes a day later" — say so */
function noEndWarn(start, end){ return start && !end ? "\n\n" + jcT("adm_no_end_warn") : ""; }

/* R1.1 — the pin fix. The write answers with the pin (not the homes list): the list is read again,
   then Households shows the result. Undo puts the old spot back — a home with no pin before has none
   to put back. A refused spot (BAD_PIN: outside the community) keeps the map open. hhBusy stays on
   until the list is read again: a tap in between would be thrown away by the redraw. */
function hhReread(then){
  return rpc("jc_admin_homes_list").then(function(d){
    d = hhShape(d);
    if (d && hh) { hh.data = d; hh.open = null; }
  }, function(){}).then(function(){             /* the pin DID move: say so even if the re-read fails */
    hhBusy = false;
    if (current !== "hhpin" && current !== "households") return;   /* never pull them off another screen */
    hhPin = null; show("households"); then();
  });
}
function hhAfterPin(text, undo){ return hhReread(function(){ okUndo(text, undo); }); }
/* Undo is on Households (no map): undo=true words a refused old spot for that, other failures plainly */
function hhPinErr(err, undo){
  err = err && err.code ? err : { code: "UNKNOWN" };
  var k = "adm_hh_err_" + err.code;
  if (err.code === "NOT_FOUND" && hh) return hhReread(function(){ hhMsg(jcT(k)); });   /* the home went away */
  hhBusy = false;
  Array.prototype.forEach.call(document.querySelectorAll("#view button"), function(n){ n.disabled = false; });
  if (err.code === "NOT_ADMIN") return fail(err);
  if (undo) return hhMsg(jcT(err.code === "BAD_PIN" ? "adm_hh_pin_undo_bad" : "err_UNKNOWN"));
  if (jcT(k) === k) return fail(err);
  hhMsg(jcT(k));
}
function hhPinSave(){
  var h = hhHome(hhPin && hhPin.id);
  if (!h || hhBusy) return;
  if (!vmap) return hhMsg(jcT("adm_hh_pin_nomap"));          /* no map (Leaflet didn't load) = no new spot */
  var p = centerOf(vmap), label = jcHomeLabel(h), id = h.id;
  if (!window.confirm(jcFmt("adm_hh_pin_confirm", { h: label }))) return;
  hhBusy = true;
  ["hhPinGo", "hhPinCancel"].forEach(function(b){ if (el(b)) el(b).disabled = true; });
  rpc("jc_admin_home_pin_set", { p_home: id, p_lat: p.lat, p_lng: p.lng }).then(function(r){
    var from = r && Array.isArray(r.from) && r.from.length === 2 ? r.from : null;
    var undo = from ? function(){
      if (hhBusy) return false;                  /* okUndo keeps the button live */
      hhBusy = true;
      rpc("jc_admin_home_pin_set", { p_home: id, p_lat: from[0], p_lng: from[1] }).then(function(){
        return hhAfterPin(jcT("adm_undone"), null);
      }, function(err){ hhPinErr(err, true); });
    } : null;
    return hhAfterPin(jcFmt(from ? "adm_hh_pin_ok" : "adm_hh_pin_ok_new", { h: label }), undo);
  }, function(err){ hhPinErr(err, false); });
}

function eventRow(e){
  var status = e.status === "draft" ? "adm_status_draft" : e.status === "archived" ? "adm_status_archived"
    : e.ended === true ? null                                                                          /* R2a (D2) */
    : e.coming_soon ? "adm_status_soon" : e.signups_open ? "adm_status_open" : "adm_status_paused";   /* T5.4 */
  var place = e.kind === "venue"                                     /* T5.2 2c */
    ? (e.venue_name_en ? jcFmt("adm_at", { v: ar() && e.venue_name_ar ? e.venue_name_ar : e.venue_name_en }) : jcT("adm_no_venue"))
    : null;
  var isDraft = e.status === "draft";     /* a draft wears the amber pill instead of a word in the line (Zee 2026-11-11) */
  var line = [isDraft ? null : status ? jcT(status) : jcFmt("adm_status_ended", { t: fmtDate(closesAt(e)) }), place, fmtDate(e.starts_at),
              jcFmt(e.kind === "venue" ? "adm_households" : "adm_homes", { n: e.entries || 0 })].filter(Boolean).join(" · ");
  var acts = "";
  function btn(a, label, ghost, danger){
    return '<button class="btn' + (ghost ? ' ghost' : '') + (danger ? ' danger' : '') + ' small" type="button" data-act="' + a + '" data-id="' + esc(e.id) + '">' + esc(label) + '</button>';
  }
  if (e.status === "draft") acts = btn("edit", jcT("adm_edit"), true) +
    /* T5.4: two ways out of a draft — on the list as "coming soon" (title only), or open for sign-ups */
    (isOrganizer() ? btn("announce", jcT("adm_announce"), true) + btn("publish", jcT("adm_publish_open"))
                   : '<span class="help">' + esc(jcT("adm_publish_note")) + '</span>');
  if (e.status === "live") {
    acts = btn("edit", jcT("adm_edit"), true) +
      btn(e.signups_open ? "pause" : "open", jcT(e.signups_open ? "adm_pause_signups" : "adm_open_signups"), true) +
      btn("close", jcT("adm_close"), true, true) +           /* UI review #6: red outline, as Not a stray */
      /* T5.4b: back to coming soon — organizers, while nobody has signed up (the server checks too) */
      (isOrganizer() && !e.coming_soon && !e.entries ? btn("announce", jcT("adm_back_to_soon"), true) : '');   /* E8: the title opens it */
  }
  if (e.status === "archived") acts = '<a class="btn ghost small" href="../events/?id=' + esc(e.id) + '">' + esc(jcT("adm_numbers")) + '</a>';
  if (e.status !== "draft") acts = btn("signups", jcT("adm_signups")) + acts;      /* T5.2 PR 4 */
  if (e.status !== "archived" && has("community")) acts += btn("admins", jcT("adm_admins"), true);
  return '<li data-event="' + esc(e.slug) + '"><div><b>' + (e.status === "live"
      ? '<a class="evtitle-link" href="../events/?id=' + esc(e.id) + '">' + esc(title(e)) + '</a>' : esc(title(e))) + '</b>' +
    (isDraft ? '<span class="chip draft">' + esc(jcT("adm_status_draft")) + '</span>' : '') +
    '<small>' + esc(line) + '</small></div>' +
    '<div class="acts">' + acts + '</div>' +
    (closing === e.id
      ? '<form class="closeform" id="closeForm" novalidate><p class="help">' + esc(jcFmt("adm_close_help", { slug: e.slug })) + '</p>' +
        '<input id="closeSlug" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" aria-label="' + esc(e.slug) + '">' +
        '<button class="btn danger" id="closeGo" type="submit">' + esc(jcT("adm_close_go")) + '</button></form>'
      : '') +
    (admining === e.id ? adminsPanel(e) : '') + '</li>';
}

function act(a, id, b){
  var e = byId(id);
  if (!e) return;
  if (a === "edit") return openEditor(e);
  if (a === "signups") return openSignups(e);
  if (a === "admins") return toggleAdmins(id);
  if (a === "close") { closing = closing === id ? null : id; admining = null; adminsData = null; show("home"); if (el("closeSlug")) el("closeSlug").focus(); return; }
  if ((a === "publish" || a === "open") && e.kind === "venue" && (!e.venue_name_en || e.venue_lat == null)) {
    /* say what's missing before asking the server (which refuses with NO_VENUE anyway) */
    var miss = [!e.venue_name_en ? jcT("ed_venue_name_en") : null, e.venue_lat == null ? jcT("ed_venue_pin_label") : null].filter(Boolean);
    var m = el("msg"); m.className = "msg err";
    m.textContent = jcFmt(a === "open" ? "adm_open_missing" : "adm_publish_missing", { list: miss.join(", ") });
    return m.scrollIntoView({ block: "nearest" });
  }
  /* R2a (F2): a homes event needs its date to go live (opening a coming-soon one is its publish) */
  if ((a === "publish" || (a === "open" && e.coming_soon)) && e.kind !== "venue" && !e.starts_at) {
    var md = el("msg"); md.className = "msg err";
    md.textContent = jcFmt(a === "open" ? "adm_open_missing" : "adm_publish_missing", { list: jcT("ed_starts") });
    return md.scrollIntoView({ block: "nearest" });
  }
  if (a === "publish" && !window.confirm(jcFmt("adm_publish_confirm", { t: title(e) }) + noEndWarn(e.starts_at, e.ends_at))) return;
  if (a === "open" && e.coming_soon && e.starts_at && !e.ends_at && !window.confirm(jcT("adm_no_end_warn"))) return;
  if (a === "announce" && !window.confirm(jcFmt(e.status === "live" ? "adm_back_soon_confirm" : "adm_announce_confirm", { t: title(e) }))) return;
  var call = a === "publish" ? rpc("jc_admin_event_publish", { p_event: id })
    : a === "announce" ? rpc("jc_admin_event_announce", { p_event: id })
    : rpc("jc_admin_event_signups", { p_event: id, p_open: a === "open" });
  b.disabled = true;
  call.then(function(list){
    events = list; evFollow(id); show("home");
    showOk(jcT(a === "publish" ? "adm_published" : a === "announce" ? "adm_announced" : a === "open" ? "adm_opened" : "adm_paused"));
  }, function(err){ b.disabled = false; fail(err); });
}

function closeEvent(){
  var e = byId(closing);
  if (!e) return;
  if (el("closeSlug").value.trim() !== e.slug) return showErr("CLOSE_CONFIRM");
  busy("closeGo", true);
  rpc("jc_event_close", { p_event: e.id, p_confirm: e.slug }).then(function(snap){
    closing = null;
    return rpc("jc_admin_events_list").then(function(list){
      events = list; evFollow(e.id); show("home");
      showOk(jcFmt("adm_closed_ok", { n: (snap && snap.homes) || 0 }));
    });
  }, function(err){ busy("closeGo", false); fail(err); });
}

function rotate(scope, b){
  if (!window.confirm(jcFmt("adm_rotate_confirm", { s: jcT("adm_code_" + scope) }))) return;
  b.disabled = true;
  rpc("jc_admin_code_rotate", { p_scope: scope }).then(function(r){
    current = "codes";
    newCode = { scope: r.scope, code: r.code };   /* drawn once; the next show() drops it */
    VIEWS.codes();
  }, function(err){ b.disabled = false; fail(err); });
}

/* ---------- event admins (T5.2 PR B; community admin only — the server enforces it) ---------- */
function adminsPanel(e){
  if (!adminsData) return '<div class="adminsbox"><p class="help">' + esc(jcT("working")) + '</p></div>';
  var rows = adminsData.admins.map(function(a){
    var home = a.number ? jcHomeLabel(a) : "";
    return '<li><span><b dir="auto">' + esc(a.name) + '</b>' +
      (a.email_masked && a.email_masked !== a.name ? '<small class="adEmail" dir="ltr">' + esc(a.email_masked) + '</small>' : '') +   /* ME */
      (home ? '<small>' + esc(home) + '</small>' : '') + '</span>' +
      '<button class="mini danger" type="button" data-unadmin="' + esc(a.user_id) + '" data-name="' + esc(a.name) + '">' +
      esc(jcT("adm_admins_remove")) + '</button></li>';
  }).concat(adminsData.links.map(function(l){
    return '<li><span><small>' + esc(jcFmt("adm_admins_pending", { d: fmtDate(l.expires_at) })) + '</small></span>' +
      '<button class="mini" type="button" data-unlink="' + esc(l.id) + '">' + esc(jcT("adm_admins_cancel_link")) + '</button></li>';
  }));
  return '<div class="adminsbox"><b>' + esc(jcT("adm_admins_title")) + '</b>' +
    (rows.length ? '<ul class="adminlist">' + rows.join("") + '</ul>' : '<p class="help">' + esc(jcT("adm_admins_none")) + '</p>') +
    (newLink && newLink.event === e.id
      ? '<div class="codebox" role="status"><span>' + esc(jcT("adm_admins_link_help")) + '</span>' +
        '<b class="linkbox" id="newLink">' + esc(newLink.url) + '</b>' +
        '<button class="btn ghost small" type="button" id="copyLink">' + esc(jcT("adm_copy")) + '</button>' +
        (navigator.share ? '<button class="btn ghost small" type="button" id="shareLink">' + esc(jcT("mh_share")) + '</button>' : '') +
        '<button class="btn small" type="button" id="doneLink">' + esc(jcT("adm_done")) + '</button>' +
        '</div>'
      : '<button class="btn small" type="button" id="makeLink">' + esc(jcT("adm_admins_link")) + '</button>') +
    '</div>';
}

function toggleAdmins(id){
  closing = null;
  if (admining === id) { admining = null; adminsData = null; return show("home"); }
  admining = id; adminsData = null; show("home");
  rpc("jc_event_admins_list", { p_event: id }).then(function(d){
    if (admining !== id) return;
    adminsData = d; show("home");
  }, fail);
}

function wireAdmins(){
  if (!admining) return;
  var keepLink = newLink;
  var id = admining;                       /* results belong to the panel they were asked from */
  function draw(link){ if (admining !== id) return; current = "home"; newLink = link; VIEWS.home(); }
  on("makeLink", function(){
    busy("makeLink", true);
    rpc("jc_event_admin_link_create", { p_event: id }).then(function(r){
      /* drawn once; the next show() drops it — and shown even if the list refresh fails,
         because the token can never be shown again */
      var link = { event: id, url: location.origin + location.pathname + "#eventadmin=" + encodeURIComponent(r.token), sent: false };
      return rpc("jc_event_admins_list", { p_event: id }).then(function(d){
        if (admining === id) adminsData = d;
        draw(link);
      }, function(){ draw(link); });
    }, function(err){ busy("makeLink", false); fail(err); });
  });
  on("copyLink", function(){
    (navigator.clipboard ? navigator.clipboard.writeText(keepLink.url) : Promise.reject())
      .then(function(){ el("copyLink").textContent = jcT("adm_copied"); keepLink.sent = true; },
            function(){ showErr("COPY_FAILED"); });
  });
  on("shareLink", function(){ navigator.share({ url: keepLink.url }).then(function(){ keepLink.sent = true; }, function(){}); });
  on("doneLink", function(){
    if (!keepLink.sent && !window.confirm(jcT("adm_done_confirm"))) return;
    draw(null);
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-unadmin], [data-unlink]"), function(b){
    b.addEventListener("click", function(){
      if (b.dataset.unadmin && !window.confirm(jcFmt("adm_admins_remove_confirm", { n: b.dataset.name }))) return;
      b.disabled = true;
      rpc("jc_event_admin_revoke", { p_event: id, p_user: b.dataset.unadmin || null, p_link: b.dataset.unlink || null })
        .then(function(d){ if (admining !== id) return; adminsData = d; show("home"); showOk(jcT("adm_admins_removed")); },
              function(err){ b.disabled = false; fail(err); });
    });
  });
}

/* ---------- Pets (R5d-1; server S4 + R5a): the community's animals, A–Z; the pets WhatsApp group link ---------- */
function loadPets(){
  if (paLoading) return;
  paLoading = true;
  var seq = paSeq;
  /* the link is read the way residents read it (members only, never the public config). Unreadable (Pets off →
     MODULE_OFF; a code-only admin with no home; the network): link undefined + why, and Save never clears it blind */
  var linkErr = null;
  Promise.all([rpc("jc_admin_pets_list"), rpc("jc_pets_group_get").then(function(d){ return hObj(d) ? (d.link || null) : null; },
                                                                       function(e){ linkErr = (e && e.code) || "UNKNOWN"; return undefined; })]).then(function(r){
    paLoading = false;
    if (seq !== paSeq || !isPetsAdmin()) return;         /* the right ended while it was on its way (as Courts) */
    pa = { list: paClean(r[0]), link: r[1], linkErr: linkErr };
    if (OPEN_PET) {                                      /* once: never a jump later */
      var want = OPEN_PET, oc = petById(want);
      OPEN_PET = null; jcSetUrl("tab=pets");
      if (oc && pmCan(oc) && current === "home" && admTab === "pets") {   /* R5d-3a: straight to Manage */
        paShow = "all"; paQ = "";                        /* Back finds it: never hidden by a chip or a search */
        return pmOpen(oc);
      }
      paFocus = want;
    }
    if (current === "petadmin") return pmKeep();
    if (current === "petsgroup") VIEWS.petsgroup();
    if (current === "home" && admTab === "pets") {
      /* the list lands after the page: a message already on screen ("Done…") survives the redraw (as Courts) */
      var m = el("msg"), keep = m && m.textContent ? { c: m.className, t: m.textContent } : null;
      show("home");
      if (keep && el("msg") && !el("msg").textContent) { el("msg").className = keep.c; el("msg").textContent = keep.t; }
    }
  }, function(e){
    paLoading = false;
    if (seq !== paSeq) return;
    if (e.code === "NOT_ADMIN") return fail(e);
    paFocus = null;                                      /* a later Retry never jumps (review L4) */
    pa = { err: e.code || "UNKNOWN" };
    if (current === "home" && admTab === "pets") { show("home"); showErr(pa.err); }
    if (current === "petsgroup") { VIEWS.petsgroup(); showErr(pa.err); }
    if (current === "petadmin") show("petadmin");       /* Retry + why (review M1) */
  });
}
function petName(p){ return typeof p.name === "string" ? p.name : ""; }
/* well-formed rows of homes' pets only: CC-7c — a stray the server still sends (until CC-7d archives them) is dropped */
function paClean(list){
  return Array.isArray(list) ? list.filter(function(p){ return hObj(p) && typeof p.id === "string" && p.kind === "owned"; }) : [];
}
/* NF-3 order: the owners' villages A–Z (a home with no village first), then name */
function petGroups(list){
  var vc = jcVillageCmp(cfg), groups = {}, keys = [];
  list.forEach(function(p){
    var k = hObj(p.home) && p.home.village ? p.home.village : "";
    if (!groups[k]) { groups[k] = []; keys.push(k); }
    groups[k].push(p);
  });
  keys.sort(vc);
  return keys.map(function(k){
    return { key: k, list: groups[k].slice().sort(function(a, b){ return petName(a).localeCompare(petName(b), jcLang()); }) };
  });
}
var PA_SPECIES = ["cat", "dog", "bird", "rabbit", "other"];
function petRow(p){
  var sp = PA_SPECIES.indexOf(p.species) >= 0 ? p.species : "other";
  var where = hObj(p.home) && p.home.number != null ? jcHomeLabel(p.home) : "";
  var chips = (p.missing === true ? '<span class="chip miss">' + esc(jcT("pt_missing_chip")) + '</span>' : '') +
    (!p.photo_path ? '<span class="chip">' + esc(jcT("pa_no_photo")) + '</span>' : '') +
    (p.sightings_7d > 0 ? '<span class="chip">' + esc(jcFmt("pa_sightings_7d", { n: p.sightings_7d })) + '</span>' : '');
  return '<li data-pet="' + esc(p.id) + '"><b dir="auto">' + esc(petName(p)) + '</b>' +
    (chips ? '<div class="ctchips">' + chips + '</div>' : '') +
    '<div class="meta">' + esc(jcT("pt_sp_" + sp) + " · " + jcT("pt_kind_owned")) + '</div>' +
    (where ? '<div class="meta" dir="auto">' + esc(where) + '</div>' : '') +
    /* R5d-3a (Zee Q2): one way in — Manage (moderation, R5d-3b) */
    '<div class="acts">' + (pmCan(p)
      ? '<button class="btn ghost small" type="button" data-pamanage="' + esc(p.id) + '">' + esc(jcT("pa_manage")) + '</button>' : '') +
    '<a class="btn ghost small" href="../pets/?pet=' + encodeURIComponent(p.id) + '">' + esc(jcT("pa_view")) + '</a></div></li>';
}
/* OT-3 (Zee 2026-11-14): the group link is a settings row with its own screen in plain words; the pets get chips
   (All · Missing · Archived, with counts) and a search, as Events. CC-7c: Reported strays moved to the
   Cats page's Reports tab. */
function paGroupRow(){
  var d = pa.link === undefined ? "pa_row_unread" : pa.link ? "pa_row_set" : "pa_row_none";
  return '<ul class="setrows" id="paGroupRows">' + setRow("paGroupOpen", jcT("pa_group"), jcT(d), !pa.link) + '</ul>';
}
function paFields(p){
  var h = hObj(p.home) ? p.home : null;
  return [petName(p), h && h.number != null ? jcHomeLabel(h) : "", h && h.village ? jcVillageName(cfg, h.village) : ""];
}
function paParts(){
  var live = pa.list.filter(function(p){ return p.status === "active"; });
  var all = {
    all: live,
    missing: live.filter(function(p){ return p.missing === true; }),
    archived: pa.list.filter(function(p){ return p.status !== "active"; })
  };
  var q = paQ.trim(), m = {};
  PA_SHOWS.forEach(function(k){ m[k] = all[k].filter(function(p){ return jcMatches(q, paFields(p)); }); });
  var list = m[paShow], html;
  if (!list.length) html = '<p class="help" id="paNone" role="status">' +
    esc(q ? jcFmt("pa_no_match", { q: q }) : jcT(paShow === "all" ? "pa_none" : "pa_none_" + paShow)) + '</p>';
  /* archived: names; Restore for 30 days (soft archive), names only after. The reason is in the admin log. */
  else if (paShow === "archived") html = '<ul class="sulist jcgrid" id="paArchived">' + list.slice().sort(function(a, b){
      return petName(a).localeCompare(petName(b), jcLang()); }).map(paArchRow).join("") + '</ul>';
  else html = petGroups(list).map(function(g){
      return '<h2 class="group">' + esc(g.key ? jcVillageName(cfg, g.key) : jcT("pa_no_village")) + ' · ' + esc(g.list.length) + '</h2>' +
        '<ul class="sulist jcgrid" id="paList-' + esc(g.key || "none") + '">' + g.list.map(petRow).join("") + '</ul>';
    }).join("");
  return {
    chips: jcChipsHtml({ id: "paChips", prefix: "paShow-", label: jcT("pa_filter"), current: paShow,
                         items: PA_SHOWS.map(function(k){ return { key: k, text: jcT("pa_show_" + k), n: m[k].length }; }) }),
    list: html
  };
}
function admPetsHtml(){
  if (!pa) { loadPets(); return '<p class="help">' + esc(jcT("working")) + '</p>'; }
  if (pa.err) return '<div class="row"><button class="btn ghost" type="button" id="paRetry">' + esc(jcT("adm_ad_retry")) + '</button></div>';
  if (paFocus) { paShow = "all"; paQ = ""; }               /* the animal asked for is never hidden by a chip or a search */
  var p = paParts();
  return (jcModuleOn(cfg, "pets") ? '' : '<p class="notice" id="paOff">' + esc(jcT("pa_module_off")) + '</p>') +
    paGroupRow() +
    '<div class="evtools"><div id="paChipsBox">' + p.chips + '</div>' +
    jcSearchHtml({ id: "paSearch", placeholder: jcT("pa_search"), value: paQ }) + '</div>' +
    '<div id="paListBox">' + p.list + '</div>';
}
/* soft archive: whole days left to restore (the server's restorable_until is null once it can't be) */
function paDaysLeft(p, now){
  var t = Date.parse(p && p.restorable_until), ms = t - (now || Date.now());
  return isFinite(t) && ms > 0 ? Math.ceil(ms / 864e5) : 0;
}
function paArchRow(p){
  var left = paDaysLeft(p);
  return '<li data-pet="' + esc(p.id) + '"><span dir="auto">' + esc(petName(p)) + '</span>' + (!left ? '' :
    '<div class="meta">' + esc(left === 1 ? jcT("pa_restore_left_1") : jcFmt("pa_restore_left", { d: left })) + '</div>' +
    '<div class="acts"><button class="mini" type="button" id="paRestore-' + esc(p.id) + '" data-parestore="' + esc(p.id) + '"' +
      (paBusy ? ' disabled' : '') + '>' + esc(jcT("pa_restore")) + '</button></div>') + '</li>';
}
function paRestore(id, btn){
  var f = petById(id);
  if (!f || paBusy || f.status === "active" || !paDaysLeft(f)) return;
  var n = petName(f);
  if (!window.confirm(jcFmt("pa_restore_q_owned", { n: n }))) return;
  paBusy = true; busy(btn, true);
  rpc("jc_admin_pet_restore", { p_pet: id }).then(function(list){
    paBusy = false;
    if (Array.isArray(list) && pa && !pa.err) pa.list = paClean(list);
    else pa = null;
    if (current !== "home" || admTab !== "pets") return;
    show("home");
    showOk(jcFmt("pa_restored", { n: n }));
  }, function(e){
    paBusy = false;
    var code = (e && e.code) || "UNKNOWN";
    if (code === "NOT_ADMIN") return fail(e);
    if (current !== "home" || admTab !== "pets") return;
    if (code === "NOT_FOUND" || code === "RESTORE_EXPIRED") pa = null;    /* the row changed: read the list again */
    show("home");
    jcShowErrFor("pa_err_", code);
  });
}
function wirePaChips(){
  jcChipsWire("paChips", "paShow-", function(k){
    if (PA_SHOWS.indexOf(k) < 0) return;
    paShow = k; jcSetUrl("tab=pets&show=" + k); show("home");
  });
}
function wirePets(){
  on("paRetry", function(){ pa = null; show("home"); });
  on("paGroupOpen", function(){ show("petsgroup"); });
  /* one listener on the box: the search redraws the rows inside it */
  if (el("paListBox")) el("paListBox").addEventListener("click", function(e){
    var r = e.target.closest && e.target.closest("[data-parestore]");
    if (r) return paRestore(r.dataset.parestore, r.id);
    var b = e.target.closest && e.target.closest("[data-pamanage]");
    var f = b && petById(b.dataset.pamanage);
    if (f) pmOpen(f);
  });
  if (!el("paChips")) return;
  wirePaChips();
  var s = el("paSearch");
  if (s) s.addEventListener("input", function(){
    paQ = s.value;                                         /* only the chips and the list redraw: the box keeps focus */
    var p = paParts();
    el("paChipsBox").innerHTML = p.chips;
    el("paListBox").innerHTML = p.list;
    wirePaChips();
  });
  if (paFocus && current === "home" && admTab === "pets" && pa && pa.list) {   /* from an animal's Admin button: that animal, once */
    var id = paFocus; paFocus = null;
    var li = document.querySelector('#view [data-pet="' + CSS.escape(id) + '"]');
    if (li) {
      li.classList.add("focus"); li.setAttribute("tabindex", "-1");
      if (li.scrollIntoView) li.scrollIntoView({ block: "center" });
      li.focus({ preventScroll: true });                 /* keyboard / screen reader land on it too (review L) */
    }
    else jcShowErrFor("pa_err_", "NOT_FOUND");
  }
}
function petsLinkSave(v, btn){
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
  paBusy = true; busy(btn, true);
  rpc("jc_admin_pets_group_set", { p_link: v }).then(function(r){
    paBusy = false;
    if (pa && !pa.err) pa.link = hObj(r) && typeof r.link === "string" ? r.link : null;
    if (current === "petsgroup") { show("petsgroup"); showOk(jcT(v ? "pa_group_saved" : "pa_group_cleared")); }
  }, function(e){
    paBusy = false; busy(btn, false);
    if (e.code === "NOT_ADMIN") return fail(e);
    jcShowErrFor("pa_err_", e.code);
  });
}

/* ---------- R5d-3a: Manage one pet (reads jc_pet_get; CC-7c: the strays' care record + log left with them) ---------- */
function pmCan(p){ return !!p && p.status === "active"; }   /* R5d-3b: every active pet (moderation) */
function pmOpen(f){
  if (!isPetsAdmin() || !pmCan(f)) return;
  pv = { id: f.id, detail: null, err: null, loading: false, busy: false, arch: false, why: "", hidden: null, hiddenOpen: false };
  admTab = "pets";
  show("petadmin");
  try { window.scrollTo(0, 0); } catch(e){}
}
/* Back: the list as it was (chip, search), that animal's row in view */
function pmLeave(){
  if (pv && pv.busy) return;
  var id = pv && pv.id;
  pv = null; admTab = "pets";
  show("home");
  var li = id && document.querySelector('#view [data-pet="' + CSS.escape(id) + '"]');
  if (li) { li.setAttribute("tabindex", "-1"); if (li.scrollIntoView) li.scrollIntoView({ block: "center" }); li.focus({ preventScroll: true }); }
}
function pmGone(){
  pv = null; pa = null; admTab = "pets";
  jcSetUrl("tab=pets");
  show("home");
  jcShowErrFor("pa_err_", "NOT_FOUND");                 /* archived or gone meanwhile */
}
/* a redraw after an answer lands: a message already on screen ("Saved.") stays */
function pmKeep(){
  if (current !== "petadmin") return;
  var m = el("msg"), keep = m && m.textContent ? { c: m.className, t: m.textContent } : null;
  /* jcFocusKeep never puts focus back in a text field (it moves to the h1): a phone's keyboard would close mid-word
     (review M2) — so the field being typed in gets focus and its caret back here */
  var a = document.activeElement, typing = a && a.id === "pmWhy" ? a.id : null;
  var sel = typing ? [a.selectionStart, a.selectionEnd] : null;
  show("petadmin");
  var n = el("msg");
  /* a success message stays even if the pet can't be read again just now: the write did land (review L3) */
  if (keep && n && (!n.textContent || / ok/.test(" " + keep.c))) { n.className = keep.c; n.textContent = keep.t; }
  var f = typing && el(typing);
  if (f) { f.focus({ preventScroll: true }); if (sel) try { f.setSelectionRange(sel[0], sel[1]); } catch(e){} }
}
function pmLoad(){
  var me = pv, seq = me.seq = (me.seq || 0) + 1;
  me.loading = true;
  rpc("jc_pet_get", { p_pet: me.id }).then(function(d){
    if (pv !== me || seq !== me.seq) return;             /* an older read (before a log add) never wins (review M3) */
    me.loading = false;
    me.detail = hObj(d) || {}; me.err = null;
    pmKeep();
    pmLoadHidden(me, seq);
  }, function(e){
    var code = (e && e.code) || "UNKNOWN";
    if (code === "NOT_ADMIN") return fail(e);
    if (pv !== me || seq !== me.seq) return;
    me.loading = false;
    if (code === "NOT_FOUND") return current === "petadmin" ? pmGone() : null;
    me.err = code;                                       /* MODULE_OFF → the "once Pets is on" notice (Zee Q1 = A) */
    pmKeep();
  });
}
/* soft archive: hidden sightings, read after the pet (a failed read just leaves the section out) */
function pmLoadHidden(me, seq){
  rpc("jc_admin_pet_hidden_sightings", { p_pet: me.id }).then(function(h){
    if (pv !== me || seq !== me.seq) return;
    me.hidden = Array.isArray(h) ? h.filter(function(s){ return hObj(s) && Number.isSafeInteger(s.id); }) : [];
    pmKeep();
  }, function(e){
    if (e && e.code === "NOT_ADMIN") return fail(e);
    /* a failed read keeps what was shown (or leaves the section out if nothing was) */
  });
}
/* one write at a time; NOT_FOUND = archived meanwhile → the list; anything else stays on the form */
function pmWrite(btn, call, done){
  var me = pv;
  if (!me || me.busy) return;
  me.busy = true; busy(btn, true);
  call().then(function(r){
    me.busy = false;
    if (pv !== me) return;
    done(r, me);
  }, function(e){
    me.busy = false;
    var code = (e && e.code) || "UNKNOWN";
    if (code === "NOT_ADMIN") return fail(e);
    if (pv !== me || current !== "petadmin") return;
    if (code === "NOT_FOUND") return pmGone();
    show("petadmin");
    jcShowErrFor("pm_err_", code);
  });
}

/* ---------- R5d-3b: moderation on Manage — hide a sighting, archive with a reason (server S4) ---------- */
/* care v2 (Zee Q1): sightings from the last 7 days in their own section at the top of Manage; older ones stay below */
function pmSights(){
  var list = pv.detail && Array.isArray(pv.detail.sightings) ? pv.detail.sightings.filter(function(s){ return hObj(s) && Number.isSafeInteger(s.id); }) : null;
  if (!list) return null;
  var fresh = function(s){ var d = jcDaysSince(s.seen_at); return d >= 0 && d < 7; };
  return { recent: list.filter(fresh), older: list.filter(function(s){ return !fresh(s); }) };
}
function pmSightNewHtml(live, off){
  var g = live ? pmSights() : null;
  if (!g || !g.recent.length) return '';
  return '<h2 class="group" id="pmSightNewH">' + esc(jcT("pm_sight_new")) + '</h2><p class="help">' + esc(jcT("pm_hide_help")) + '</p>' +
    '<ul class="sulist" id="pmSightNew">' + g.recent.map(function(s){ return pmSightLi(s, off); }).join("") + '</ul>';
}
function pmSightHtml(live, off){
  var h = '<h2 class="group">' + esc(jcT("pt_sightings")) + '</h2>';
  if (!live) return h + '<p class="help" id="pmSightOff">' + esc(jcT("pm_sight_off")) + '</p>';
  var g = pmSights();
  if (!g) return h + (pv.err ? '' : '<p class="help">' + esc(jcT("working")) + '</p>');
  if (!g.older.length) return g.recent.length ? '' : h + '<p class="help" id="pmSightNone">' + esc(jcT("pt_sightings_none")) + '</p>';
  return h + (g.recent.length ? '' : '<p class="help">' + esc(jcT("pm_hide_help")) + '</p>') +
    '<ul class="sulist" id="pmSight">' + g.older.map(function(s){ return pmSightLi(s, off); }).join("") + '</ul>';
}
function pmHiddenHtml(live, off){
  var list = live && pv.hidden;
  if (!list || !list.length) return '';
  return '<button class="btn ghost" type="button" id="pmHiddenToggle" aria-expanded="' + pv.hiddenOpen + '" aria-controls="pmHidden">' +
      esc(jcFmt("pm_hidden_n", { n: list.length })) + '</button>' +
    (!pv.hiddenOpen ? '' : '<p class="help">' + esc(jcT("pm_unhide_help")) + '</p>' +
      '<ul class="sulist" id="pmHidden">' + list.map(function(s){ return pmSightLi(s, off, true); }).join("") + '</ul>');
}
function pmSightLi(s, off, hidden){
  var pos = jcFinite(s.lat) && jcFinite(s.lng);
  return '<li data-sighting="' + esc(String(s.id)) + '"><div class="meta">' + esc(hDate(s.seen_at)) + '</div>' +
    (s.note ? '<div dir="auto">' + esc(s.note) + '</div>' : '') +
    '<div class="acts">' + (pos ? jcMapLink(s.lat, s.lng, "btn ghost small") : '') +
    (hidden ? '<button class="mini" type="button" id="pmUnhide-' + esc(String(s.id)) + '" data-pmunhide="' + esc(String(s.id)) + '"' + off + '>' +
      esc(jcT("pm_unhide")) + '</button>'
    : '<button class="mini danger" type="button" id="pmHide-' + esc(String(s.id)) + '" data-pmhide="' + esc(String(s.id)) + '"' + off + '>' +
      esc(jcT("pm_hide")) + '</button>') + '</div></li>';
}
function pmArchiveHtml(f, home, off){
  var n = petName(f);
  var help = jcFmt("pm_arch_help_owned", { n: n, h: home || jcT("pm_arch_a_home") });
  if (!pv.arch) return '<div class="panel danger-zone" id="pmArch"><p class="help">' + esc(help) + '</p>' +
    '<button class="btn ghost danger" type="button" id="pmArchOpen"' + off + '>' + esc(jcFmt("pm_arch_open", { n: n })) + '</button></div>';
  return '<div class="panel danger-zone" id="pmArch"><p class="help"><b>' + esc(help) + '</b></p>' +
    '<label>' + esc(jcT("pm_why")) + '<input id="pmWhy" type="text" maxlength="200" dir="auto" autocomplete="off"></label>' +
    '<p class="help">' + esc(jcT("pm_why_help")) + '</p>' +
    '<div class="row"><button class="btn danger-fill" type="button" id="pmArchGo"' + off + '>' + esc(jcFmt("pm_arch_go", { n: n })) + '</button>' +
    '<button class="btn ghost" type="button" id="pmArchKeep">' + esc(jcT("pm_arch_keep")) + '</button></div></div>';
}
function pmHide(id, btn){
  if (!pv || pv.busy || !Number.isSafeInteger(id)) return;
  if (!window.confirm(jcT("pm_hide_q"))) return;
  pmSightAct("jc_admin_sighting_hide", id, btn, "pm_hidden");
}
/* soft archive: no confirm — showing it again is the undo, and Hide is one tap away */
function pmUnhide(id, btn){
  if (!pv || pv.busy || !Number.isSafeInteger(id)) return;
  pmSightAct("jc_admin_sighting_unhide", id, btn, "pm_unhidden");
}
function pmSightAct(fn, id, btn, okKey){
  function gone(me){
    me.detail = null; me.err = null; me.loading = false; me.hidden = null;   /* read the sightings (and hidden ones) again */
    show("petadmin");
    showOk(jcT(okKey));
  }
  var me0 = pv;
  me0.busy = true; busy(btn, true);
  rpc(fn, { p_sighting: id }).then(function(){
    me0.busy = false;
    if (pv === me0 && current === "petadmin") gone(me0);
  }, function(e){
    me0.busy = false;
    var code = (e && e.code) || "UNKNOWN";
    if (code === "NOT_ADMIN") return fail(e);
    if (pv !== me0 || current !== "petadmin") return;
    if (code === "NOT_FOUND") return gone(me0);           /* already done (another tap, another organizer) */
    show("petadmin");
    jcShowErrFor("pm_err_", code);
  });
}
/* the typed reason is the confirm (as a court booking's cancel); it goes to the admin log, never to residents */
function pmArchive(f, home){
  var why = (pv && pv.why || "").trim(), n = petName(f);
  if (why.length < 3) { jcShowErrFor("pm_err_", "REASON_REQUIRED"); if (el("pmWhy")) el("pmWhy").focus(); return; }
  pmWrite("pmArchGo", function(){ return rpc("jc_admin_pet_archive", { p_pet: f.id, p_reason: why }); }, function(list){
    pv = null; admTab = "pets";
    if (Array.isArray(list) && pa && !pa.err) pa.list = paClean(list);
    else pa = null;
    jcSetUrl("tab=pets");
    show("home");
    try { window.scrollTo(0, 0); } catch(e){}
    showOk(jcFmt("pm_archived", { n: n }));
  });
}

/* the pet with this id in the Pets list, or null */
function petById(id){ return ((pa && pa.list) || []).filter(function(p){ return p.id === id; })[0] || null; }
/* ---------- courts (R4b-1b; server S3 + R4a) ---------- */
function loadCourts(){
  if (ctLoading) return;
  ctLoading = true;
  Promise.all([rpc("jc_admin_facilities_list"), rpc("jc_admin_booking_rules")]).then(function(r){
    ctLoading = false;
    if (!isCourtsAdmin()) return;                     /* the right ended while it was on its way (review L2 / L4) */
    ct = { list: Array.isArray(r[0]) ? r[0].filter(hObj) : [], rules: hObj(r[1]) || {} };
    var note = ctNote; ctNote = null;
    var want = OPEN_COURT;
    OPEN_COURT = null;                                  /* once, wherever they are now: never a jump later (review L1) */
    if (want && current === "home" && admTab === "courts") {
      var oc = courtById(want);
      jcSetUrl("tab=courts");                /* Back returns to the courts list */
      if (oc && !oc.walk_on) { cd = { f: oc, date: cdToday(), slots: null, err: null, loading: false, form: null, draft: null }; return show("courtday"); }
      show("home");                                     /* a walk-on court has no day view: the list */
      if (!oc) ctMsg("NOT_FOUND");
      return;
    }
    if (current === "home" && admTab === "courts") {
      /* the list lands after the page: a message already on screen ("Done…", "Saved.") must survive the redraw */
      var m = el("msg"), keep = m && m.textContent ? { c: m.className, t: m.textContent } : null;
      show("home");
      if (note) ctMsg(note);
      else if (keep && el("msg")) { el("msg").className = keep.c; el("msg").textContent = keep.t; }
    }
  }, function(e){
    ctLoading = false;
    if (e.code === "NOT_ADMIN") return fail(e);
    ct = { err: e.code || "UNKNOWN" };
    if (current === "home" && admTab === "courts") { show("home"); showErr(ct.err); }
  });
}
function courtStatus(f){ return f.status === "published" || f.status === "retired" ? f.status : "draft"; }
function courtRow(f){
  var st = courtStatus(f), n = f.upcoming || 0;
  var name = ar() && f.name_ar ? f.name_ar : f.name_en;
  var meta = [jcKindText(f.kind),
              f.village_key ? jcVillageName(cfg, f.village_key) : jcT("ct_village_all"),     /* NF-1 */
              "⁦" + hm(f.open_time) + "–" + hm(f.close_time) + "⁩",
              f.walk_on ? jcT("ct_walk_on_short") : jcFmt("ct_slot_n", { n: f.slot_minutes }) + " · " + jcFmt("ct_window_n", { n: f.window_days })];
  var acts = st === "retired" ? [] : (f.walk_on ? [] : [["day", "ct_act_day"]]).concat([["edit", "ct_act_edit"]])
    .concat(st === "draft" ? [["published", "ct_act_publish"]] : st === "published" ? [["draft", "ct_act_unpublish"]] : [])
    .concat([["retired", "ct_act_retire"]]);
  return '<li data-court="' + esc(f.id) + '" class="' + st + '"><b dir="auto">' + esc(name) + '</b>' +
    '<div class="ctchips"><span class="chip' + (st === "draft" ? ' draft' : '') + '">' + esc(jcT("ct_st_" + st)) + '</span>' +
    (f.lat == null && st !== "retired" ? '<span class="chip">' + esc(jcT("ct_no_pin")) + '</span>' : '') + '</div>' +
    '<div class="meta">' + esc(meta.join(" · ")) + '</div>' +
    (st !== "retired" && !f.walk_on ? '<div class="meta">' + esc(jcFmt("ct_upcoming", { n: n })) + '</div>' : '') +
    (acts.length ? '<div class="acts">' + acts.map(function(a){
      return '<button class="mini' + (a[0] === "retired" ? ' danger' : '') + '" type="button" data-ct="' + a[0] + '" data-id="' + esc(f.id) + '">' +
        esc(jcT(a[1])) + '</button>';
    }).join("") + '</div>' : '') + '</li>';
}
/* NF-3: Whole community first, then villages A–Z, then the court's name (in the page's language) — not the manual sort number */
function courtOrder(list){
  var vc = jcVillageCmp(cfg);
  function nm(f){ return (ar() && f.name_ar ? f.name_ar : f.name_en) || ""; }
  return list.slice().sort(function(a, b){ return vc(a.village_key || null, b.village_key || null) || nm(a).localeCompare(nm(b), jcLang()); });
}
function admCourtsHtml(){
  if (!ct) { loadCourts(); return '<p class="help">' + esc(jcT("working")) + '</p>'; }
  if (ct.err) return '<div class="row"><button class="btn ghost" type="button" id="ctRetry">' + esc(jcT("adm_ad_retry")) + '</button></div>';
  var r = ct.rules;
  var live = courtOrder(ct.list.filter(function(f){ return courtStatus(f) !== "retired"; }));
  var gone = courtOrder(ct.list.filter(function(f){ return courtStatus(f) === "retired"; }));
  return '<div class="jcstack">' +                     /* the shared 12px stack: nothing touches (UI review #3) */
    (r.enabled === true ? '' : '<p class="notice" id="ctOff">' + esc(jcT("ct_module_off")) + '</p>') +
    '<p class="help" id="ctRules">' + esc(jcFmt("ct_rules", { d: r.per_home_per_day, a: r.per_home_active, k: r.retention_days || 90 })) + '</p>' +
    '<div class="row"><button class="btn" type="button" id="ctNew">' + esc(jcT("ct_new")) + '</button></div></div>' +
    '<h2 class="group">' + esc(jcT("ct_places")) + '</h2>' +
    (live.length ? '<ul class="sulist ctlist">' + live.map(courtRow).join("") + '</ul>' : '<p class="help">' + esc(jcT("ct_none")) + '</p>') +
    (gone.length ? '<h2 class="group">' + esc(jcT("ct_retired")) + '</h2><ul class="sulist ctlist">' + gone.map(courtRow).join("") + '</ul>' : '');
}
function courtById(id){ return ((ct && ct.list) || []).filter(function(f){ return f.id === id; })[0]; }
function wireCourts(){
  on("ctRetry", function(){ ct = null; show("home"); });
  on("ctNew", function(){ ctEd = { f: null, draft: null, pin: null }; show("court"); });
  Array.prototype.forEach.call(document.querySelectorAll("[data-ct]"), function(b){
    b.addEventListener("click", function(){
      var f = courtById(b.dataset.id);
      if (!f) return showErr("NOT_FOUND");
      var to = b.dataset.ct;
      if (to === "edit") { ctEd = { f: f, draft: null, pin: null }; return show("court"); }
      if (to === "day") { cd = { f: f, date: cdToday(), slots: null, err: null, loading: false, form: null, draft: null }; return show("courtday"); }
      if (ctBusy) return;
      var name = ar() && f.name_ar ? f.name_ar : f.name_en, n = f.upcoming || 0;
      /* the server cancels every booking not yet over — a slot being played now too (security review L3) */
      var why = to === "draft" ? "ct_confirm_cancels_draft" : "ct_confirm_cancels_retire";
      var ask = to === "published" ? jcFmt("ct_confirm_publish", { c: name })
        : jcFmt(to === "draft" ? "ct_confirm_unpublish" : "ct_confirm_retire", { c: name }) +
          (f.walk_on || (n === 0 && courtStatus(f) !== "published") ? "" : " " + jcFmt(n > 0 ? why : why + "_now", { n: n }));
      if (!window.confirm(ask)) return;
      courtSetStatus(f.id, to, b);
    });
  });
}
/* one status change (list row or the "saved as a draft" message's Publish); b = the button that asked */
function courtSetStatus(id, to, b){
  ctBusy = true; b.disabled = true;
  rpc("jc_admin_facility_status", { p_facility: id, p_status: to }).then(function(list){
    ctBusy = false;
    if (ct && Array.isArray(list)) ct.list = list.filter(hObj);
    if (current !== "home") return;
    show("home");
    showOk(jcT(to === "published" ? "ct_done_publish" : to === "draft" ? "ct_done_unpublish" : "ct_done_retire"));
  }, function(e){
    ctBusy = false; b.disabled = false;
    if (e.code === "NOT_ADMIN") return fail(e);
    if (e.code === "BAD_STATE" || e.code === "NOT_FOUND") { ct = null; ctNote = e.code; return show("home"); }
    ctMsg(e.code);
  });
}
/* Zee 2026-11-11: a draft save said only "Saved." and the court never showed up for residents — say it's a draft,
   and put Publish right there. err = the publish half of "Save and Publish" failed (the save itself landed). */
function courtDraftMsg(id, text, err){
  showOk(text);
  var m = el("msg"), f = courtById(id);
  if (!m) return;
  if (err) m.className = "msg err";
  if (!f || courtStatus(f) !== "draft") return;
  var b = document.createElement("button");
  b.type = "button"; b.className = "mini"; b.id = "ctMsgPub"; b.textContent = jcT("ct_act_publish");
  b.style.marginInlineStart = "10px";
  b.addEventListener("click", function(){ if (!ctBusy) courtSetStatus(id, "published", b); });
  m.appendChild(b);  if (m.scrollIntoView) m.scrollIntoView({ block: "nearest" });
}
function ctMsg(code){ jcShowErrFor("ct_err_", code); }
/* the form's starting values: the court as stored, or the server's defaults for a new one */
/* the court's village: Whole community, then the delivered villages (plus the court's own, if it is not delivered) */
function courtVillageOptions(sel){
  var vs = ((cfg && cfg.villages) || []).filter(function(x){ return x.status === "delivered" || x.key === sel; });
  return '<option value=""' + (sel ? '' : ' selected') + '>' + esc(jcT("ct_village_all")) + '</option>' + vs.map(function(x){
    return '<option value="' + esc(x.key) + '"' + (x.key === sel ? ' selected' : '') + '>' + esc(jcVillageName(cfg, x.key)) + '</option>';
  }).join("");
}
function courtValues(f){
  f = f || {};
  return { name_en: f.name_en || "", name_ar: f.name_ar || "", kind: f.kind || "", location_note: f.location_note || "",
           village_key: typeof f.village_key === "string" ? f.village_key : "",
           walk_on: f.walk_on === true, open_time: hm(f.open_time) || "07:00", close_time: hm(f.close_time) || "22:00",
           slot_minutes: f.slot_minutes || 60, window_days: f.window_days || 7 };
}
function courtForm(){
  var k = document.querySelector('input[name="ct_kind"]:checked');
  return { name_en: el("ct_name_en").value.trim(), name_ar: el("ct_name_ar").value.trim(), kind: k ? k.value : "",
           location_note: el("ct_note").value.trim(), walk_on: el("ct_walk_on").checked, village_key: el("ct_village").value,
           open_time: el("ct_open").value, close_time: el("ct_close").value,
           slot_minutes: parseInt(el("ct_slot").value, 10),
           window_days: el("ct_window").value.trim() === "" ? null : Number(el("ct_window").value) };
}
function drawCourtPin(){
  var n = el("ctPinState");
  if (n) n.textContent = jcT(ctEd.pin ? "ct_pin_set" : "ct_pin_unset");
}
function minutes(t){ var m = /^(\d\d):(\d\d)$/.exec(t || ""); return m ? +m[1] * 60 + +m[2] : null; }
/* Mirrors the table's checks (S3): name 1–60, whole-minute same-day hours with room for one slot, window 1–30.
   An edit sends ONLY what changed — an untouched grid never trips RULES_LOCKED. */
function saveCourt(publish){
  var v = courtForm(), f = ctEd.f;
  if (!v.name_en) return ctMsg("NO_NAME");
  if (!v.kind) return ctMsg("NO_KIND");
  var o = minutes(v.open_time), c = minutes(v.close_time);
  var was = courtValues(f), fields = {};
  if (v.walk_on) {
    /* slot + days ahead are hidden for a walk-on court (review M2): keep what's stored, but the table still needs
       the hours to hold one slot — a short day takes the shortest slot instead of failing on a field nobody sees */
    if (o == null || c == null || c - o < 30) return ctMsg("BAD_HOURS_WALK");
    if (!(Number.isInteger(v.window_days) && v.window_days >= 1 && v.window_days <= 30)) v.window_days = was.window_days;
    if (c - o < v.slot_minutes) v.slot_minutes = 30;
  } else {
    if (o == null || c == null || c - o < v.slot_minutes) return ctMsg("BAD_HOURS");
    if (!(Number.isInteger(v.window_days) && v.window_days >= 1 && v.window_days <= 30)) return ctMsg("BAD_WINDOW");
  }
  ["name_en", "name_ar", "kind", "village_key", "location_note", "walk_on", "open_time", "close_time", "slot_minutes", "window_days"].forEach(function(k){
    if (!f || v[k] !== was[k]) fields[k] = v[k];
  });
  var pinWas = f && f.lat != null ? f.lat + "," + f.lng : null, pinNow = ctEd.pin ? ctEd.pin.lat + "," + ctEd.pin.lng : null;
  if (ctEd.pin && (!f || pinNow !== pinWas)) { fields.lat = ctEd.pin.lat; fields.lng = ctEd.pin.lng; }
  var draftNow = !f || courtStatus(f) === "draft";
  function back(){
    ctEd = null; admTab = "courts";
    jcSetUrl("tab=courts");
    show("home");
    try { window.scrollTo(0, 0); } catch(e){}    /* review M1: the form is long — the message must not land above the screen */
  }
  function saved(id){ return draftNow ? courtDraftMsg(id, jcT("ct_saved_draft")) : showOk(jcT("ct_saved")); }
  var unchanged = f && !Object.keys(fields).length;
  if (unchanged && !publish) { back(); return saved(f.id); }
  if (ctEd.saving) return;                        /* review L4: a redraw (language switch) re-enables the buttons */
  var mine = ctEd;
  mine.saving = true;
  ["ctSave", "ctSavePub"].forEach(function(b){ busy(b, true); });
  function here(){ return current === "court" && ctEd === mine; }
  function onList(){ return current === "home" && admTab === "courts"; }
  var known = ((ct && ct.list) || []).map(function(x){ return x.id; });     /* to find the new court's id in the reply */
  var save = unchanged ? Promise.resolve(null) : rpc("jc_admin_facility_save", { p_facility: f ? f.id : null, p_fields: fields });
  save.then(function(list){
    /* the save landed: the list is right even if they already left the editor (review M1) */
    if (list !== null) { if (ct && Array.isArray(list)) ct.list = list.filter(hObj); else ct = null; }
    var fresh = ((ct && ct.list) || []).filter(function(x){ return known.indexOf(x.id) < 0; });
    if (fresh.length > 1) fresh = fresh.filter(function(x){ return x.name_en === v.name_en; });    /* another admin added one too */
    var id = f ? f.id : fresh.length === 1 ? fresh[0].id : null;
    if (!publish) {
      if (here()) { back(); saved(id); } else if (onList()) show("home");
      return;
    }
    if (!id) {                                    /* review M2: never a silent downgrade to a draft */
      if (here()) back(); else if (onList()) show("home"); else return;
      var m = el("msg"); if (m) { m.className = "msg err"; m.textContent = jcT("ct_pub_lost"); }
      return;
    }
    /* review L3: Publish was asked for — it goes ahead even if they've left the editor meanwhile */
    rpc("jc_admin_facility_status", { p_facility: id, p_status: "published" }).then(function(l2){
      if (ct && Array.isArray(l2)) ct.list = l2.filter(hObj);
      if (here()) back(); else if (onList()) show("home"); else return;
      showOk(jcT("ct_done_publish"));
    }, function(e){
      if (e.code === "NOT_ADMIN") return fail(e);
      if (here()) back(); else if (onList()) show("home"); else return;
      courtDraftMsg(id, jcFmt("ct_pub_failed", { why: ctErrText(e.code) }), true);
    });
  }, function(e){
    mine.saving = false;
    ["ctSave", "ctSavePub"].forEach(function(b){ busy(b, false); });
    if (e.code === "NOT_ADMIN") return fail(e);
    if (here()) ctMsg(e.code);
  });
}
function ctErrText(code){ return jcErrTextFor("ct_err_", code); }

/* ---------- court day view (R4b-2; server S3 + R4a / R4a-2) ---------- */
/* Days are community-time dates (jc_admin_facility_day takes a date in cfg.tz) and every time shown is in cfg.tz,
   never the phone's zone. A block's ends come from the slots the server returned, so no time arithmetic here. */
var CD_AHEAD = 90;     /* Zee 2026-11-09: today → 90 days ahead; past days hidden */
var CD_SPAN = 30;      /* a multi-day block ends at most 30 days after its first day (server: ≤ 31 days) */
var CD_PRESETS = ["maintenance", "event", "official", "other"];
/* the shared community-time helpers live in api.js (R4c reuses them) */
function cdToday(){ return jcTzToday(cfg); }
function cdAdd(d, n){ return jcDateAdd(d, n); }
function cdIsDate(d){ return jcIsDate(d); }
function cdDayText(d){ return jcDayText(d); }
function cdTime(iso){ return jcClock(iso, cfg); }
function cdOver(s){ return Date.parse(s.ends_at) <= Date.now(); }
function cdBooked(s){ return (s.state === "booked" || s.state === "mine") && !!s.booking_id; }
function cdSlots(d){
  return hObj(d) && Array.isArray(d.slots) ? d.slots.filter(function(s){
    return hObj(s) && typeof s.starts_at === "string" && typeof s.ends_at === "string" && !isNaN(Date.parse(s.starts_at)) && !isNaN(Date.parse(s.ends_at));
  }) : null;
}
/* then() runs after the redraw, so a message it draws survives */
function loadDay(then){
  var mine = cd, seq = ++cdSeq;
  mine.slots = null; mine.err = null; mine.loading = true;
  if (current === "courtday") cdDraw();                /* the old day's forms go at once (review M1) */
  rpc("jc_admin_facility_day", { p_facility: mine.f.id, p_date: mine.date }).then(function(d){
    if (cd !== mine || seq !== cdSeq) return;
    mine.loading = false;
    if (!isCourtsAdmin()) { cd = null; return; }               /* the right ended on the way (review L3) */
    if (current !== "courtday") return;
    var s = cdSlots(d);
    if (s) mine.slots = s; else mine.err = "UNKNOWN";
    cdDraw();
    if (then && s) then();
  }, function(e){
    if (cd !== mine || seq !== cdSeq) return;
    mine.loading = false;
    if (current !== "courtday") return;
    if (e.code === "NOT_ADMIN") return fail(e);
    if (e.code === "NOT_FOUND") { cd = null; ct = null; ctNote = "NOT_FOUND"; admTab = "courts"; return show("home"); }
    mine.err = e.code || "UNKNOWN"; cdDraw();
  });
}
/* an in-place redraw keeps focus where it was (review L1) */
function cdDraw(){ var r = jcFocusKeep(); VIEWS.courtday(); r(); }
function cdMsg(code){ jcShowErrFor("cd_err_", code); }
/* one block's run of slots is one row */
function cdRows(slots){
  var out = [];
  slots.forEach(function(s, i){
    var last = out[out.length - 1];
    if (s.state === "blocked" && s.block_id && last && last.state === "blocked" && last.block_id === s.block_id) { last.ends_at = s.ends_at; return; }
    out.push(Object.assign({}, s, { i: i }));
  });
  return out;
}
function cdRowHtml(r){
  var st = r.state === "mine" ? "booked" : r.state === "free" || r.state === "booked" || r.state === "blocked" ? r.state : "past";
  var over = cdOver(r);
  var h = '<li data-slot="' + r.i + '" class="slot slot-' + st + ' cd-' + st + '"><div class="cdhead"><b class="cdtime">⁦' + esc(cdTime(r.starts_at) + "–" + cdTime(r.ends_at)) + '⁩</b>' +
    '<span class="chip slotchip">' + esc(jcT("cd_st_" + st)) + '</span>' +
    (st === "booked" && r.is_private === true ? '<span class="chip">' + esc(jcT("cd_private")) + '</span>' : '') + '</div>';
  if (st === "booked") {
    var hm_ = hObj(r.home);
    var who = hm_ ? [jcHomeLabel(hm_), hm_.village ? jcVillageName(cfg, hm_.village) : ""].filter(Boolean).join(" · ") : "";
    if (who) h += '<div class="meta" dir="auto">' + esc(who) + '</div>';
    if (!over && r.booking_id) {
      if (cd.form && cd.form.kind === "cancel" && cd.form.id === r.booking_id) {
        h += '<div class="cdform"><label>' + esc(jcT("cd_cancel_reason")) +
          '<input id="cdCancelWhy" type="text" maxlength="200" dir="auto" autocomplete="off"></label>' +
          '<div class="acts"><button class="mini danger" type="button" id="cdCancelGo">' + esc(jcT("cd_cancel_go")) + '</button>' +
          '<button class="mini" type="button" id="cdCancelKeep">' + esc(jcT("cd_keep")) + '</button></div></div>';
      } else {
        h += '<div class="acts"><button class="mini danger" type="button" data-cdcancel="' + esc(r.booking_id) + '" aria-label="' +
          esc(jcT("cd_cancel") + " " + cdTime(r.starts_at)) + '">' + esc(jcT("cd_cancel")) + '</button></div>';
      }
    }
  }
  if (st === "blocked") {
    if (r.block_reason) h += '<div class="meta" dir="auto">' + esc(r.block_reason) + '</div>';
    if (r.block_id) h += '<div class="acts"><button class="mini" type="button" data-cdunblock="' + esc(r.block_id) + '" aria-label="' +
      esc(jcT("cd_remove") + " " + cdTime(r.starts_at)) + '">' + esc(jcT("cd_remove")) + '</button></div>';
  }
  return h + '</li>';
}
function cdBlockHtml(open){
  return '<form class="panel" id="cdBlockForm" novalidate data-no-autoreload>' +
    '<h2 class="group">' + esc(jcT("cd_block")) + '</h2>' +
    '<label>' + esc(jcT("cd_from")) + '<select id="cdFrom">' + open.map(function(s){
      return '<option value="' + s.i + '">' + esc(cdTime(s.starts_at)) + '</option>'; }).join("") + '</select></label>' +
    '<fieldset><legend>' + esc(jcT("cd_until")) + '</legend>' +
      '<label class="check"><input type="radio" name="cdUntil" value="day" checked> <span>' + esc(jcT("cd_until_day")) + '</span></label>' +
      '<label class="check"><input type="radio" name="cdUntil" value="days"> <span>' + esc(jcT("cd_until_days")) + '</span></label>' +
    '</fieldset>' +
    '<label id="cdToWrap">' + esc(jcT("cd_to")) + '<select id="cdTo">' + open.map(function(s){
      return '<option value="' + s.i + '">' + esc(cdTime(s.ends_at)) + '</option>'; }).join("") + '</select></label>' +
    '<label id="cdLastWrap">' + esc(jcT("cd_last")) + '<input id="cdLast" type="date" min="' + cdAdd(cd.date, 1) + '" max="' + cdAdd(cd.date, CD_SPAN) + '"></label>' +
    '<p class="help" id="cdLastHelp">' + esc(jcT("cd_last_help")) + '</p>' +
    '<div class="row"><button class="btn ghost small" type="button" id="cdWhole">' + esc(jcT("cd_whole")) + '</button></div>' +
    '<div class="ctchips" role="group" aria-label="' + esc(jcT("cd_presets")) + '">' + CD_PRESETS.map(function(k){
      return '<button class="mini" type="button" data-cdpre="' + k + '">' + esc(jcT("cd_pre_" + k)) + '</button>'; }).join("") + '</div>' +
    '<label>' + esc(jcT("cd_reason")) + '<input id="cdWhy" type="text" maxlength="185" dir="auto" autocomplete="off"></label>' +
    '<p class="help">' + esc(jcT("cd_reason_help")) + '</p>' +
    '<div class="row"><button class="btn" type="submit" id="cdBlockGo">' + esc(jcT("cd_block_go")) + '</button>' +
    '<button class="btn ghost" type="button" id="cdBlockKeep">' + esc(jcT("ct_cancel")) + '</button></div></form>';
}
/* what's typed in an open form, kept across a language switch */
function cdDraft(){
  if (!cd || !cd.form) return null;
  var d = {};
  ["cdFrom", "cdTo", "cdLast", "cdWhy", "cdCancelWhy"].forEach(function(id){ var n = el(id); if (n) d[id] = n.value; });
  var u = document.querySelector('input[name="cdUntil"]:checked');
  if (u) d.until = u.value;
  return d;
}
function cdWire(){
  var today = cdToday();
  function go(d){ if (cdBusy || !cdIsDate(d) || d < today || d > cdAdd(today, CD_AHEAD)) return false; cd.date = d; cd.form = null; loadDay(); return true; }
  on("cdPrev", function(){ go(cdAdd(cd.date, -1)); });
  on("cdNext", function(){ go(cdAdd(cd.date, 1)); });
  var di = el("cdDate");
  if (di) di.addEventListener("change", function(){ if (!go(di.value)) di.value = cd.date; });
  /* a mouse click on the invisible picker lands on a date part, not the calendar: open the calendar (a tap on iOS already does) */
  if (di && di.showPicker) di.addEventListener("click", function(){ if (!(window.matchMedia && matchMedia("(pointer: coarse)").matches)) try { di.showPicker(); } catch(e){} });
  on("cdRetry", function(){ loadDay(); });
  on("cdBlock", function(){ if (cdBusy || !cd.slots) return; cd.form = { kind: "block" }; VIEWS.courtday(); var n = el("cdFrom"); if (n) n.focus(); });
  on("cdBlockKeep", function(){ cd.form = null; cdDraw(); if (el("cdBlock")) el("cdBlock").focus(); });
  on("cdCancelKeep", function(){ var id = cd.form && cd.form.id; cd.form = null; cdDraw();
    var b = id && document.querySelector('[data-cdcancel="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]'); if (b) b.focus(); });
  each("[data-cdcancel]", function(b){
    if (cdBusy) return;
    cd.form = { kind: "cancel", id: b.dataset.cdcancel }; VIEWS.courtday();
    var n = el("cdCancelWhy"); if (n) n.focus();
  });
  on("cdCancelGo", function(){
    var b = el("cdCancelGo"), why = el("cdCancelWhy").value.trim(), id = cd.form && cd.form.id;
    if (!id || !cd.slots || cdBusy) return;            /* a day reload on its way (review M1) */
    if (why.length < 3) return cdMsg("REASON");
    cdWrite(b, function(){
      return rpc("jc_admin_booking_cancel", { p_booking: id, p_reason: why }).then(function(list){
        if (ct && Array.isArray(list)) ct.list = list.filter(hObj);    /* the counts are right even if they left */
        return true;
      });
    }, function(){ cd.form = null; loadDay(function(){ showOk(jcT("cd_done_cancel")); }); });
  });
  each("[data-cdunblock]", function(b){
    if (!window.confirm(jcT("cd_confirm_remove"))) return;
    var id = b.dataset.cdunblock;
    cdWrite(b, function(){ return rpc("jc_admin_block_remove", { p_block: id }); },
      function(){ loadDay(function(){ showOk(jcT("cd_done_remove")); }); });
  });
  var form = el("cdBlockForm");
  if (!form) return;
  function syncUntil(){
    var days = document.querySelector('input[name="cdUntil"]:checked').value === "days";
    el("cdToWrap").hidden = days; el("cdLastWrap").hidden = !days; el("cdLastHelp").hidden = !days;
  }
  Array.prototype.forEach.call(document.querySelectorAll('input[name="cdUntil"]'), function(n){ n.addEventListener("change", syncUntil); });
  syncUntil();
  followStart(el("cdFrom"), el("cdTo"), true);
  Array.prototype.forEach.call(document.querySelectorAll('input[name="cdUntil"]'), function(n){
    n.addEventListener("change", function(){ if (n.value === "days" && !el("cdLast").value) el("cdLast").value = cdAdd(cd.date, 1); });
  });
  on("cdWhole", function(){
    var f = el("cdFrom"), t = el("cdTo");
    f.selectedIndex = 0; t.selectedIndex = t.options.length - 1;
    document.querySelector('input[name="cdUntil"][value="day"]').checked = true; syncUntil();
  });
  each("[data-cdpre]", function(b){
    var w = el("cdWhy");
    w.value = b.dataset.cdpre === "other" ? "" : jcT("cd_pre_" + b.dataset.cdpre);
    w.focus();
  });
  form.addEventListener("submit", function(e){ e.preventDefault(); cdBlockSubmit(); });
}
function cdBlockSubmit(){
  if (!cd || !cd.slots || cdBusy) return;            /* a day reload / a write on its way (review M1 / L4) */
  var why = el("cdWhy").value.trim();
  if (why.length < 3) return cdMsg("REASON");
  var a = cd.slots[+el("cdFrom").value];
  if (!a) return cdMsg("RANGE");
  var name = ar() && cd.f.name_ar ? cd.f.name_ar : cd.f.name_en;
  var days = document.querySelector('input[name="cdUntil"]:checked').value === "days";
  var b = el("cdBlockGo");
  if (!days) {
    var zi = +el("cdTo").value, z = cd.slots[zi];
    if (!z || zi < +el("cdFrom").value) return cdMsg("RANGE");
    var n = cd.slots.slice(+el("cdFrom").value, zi + 1).filter(function(s){ return cdBooked(s) && !cdOver(s); }).length;
    var ask = jcFmt("cd_confirm_block", { c: name, r: "⁦" + cdDayText(cd.date) + " " + cdTime(a.starts_at) + "–" + cdTime(z.ends_at) + "⁩" }) +
      (n > 0 ? " " + jcFmt("cd_confirm_block_n", { n: n }) : "");
    if (!window.confirm(ask)) return;
    return cdBlockSend(b, a.starts_at, z.ends_at, why);
  }
  var last = el("cdLast").value;
  if (!cdIsDate(last) || last <= cd.date || last > cdAdd(cd.date, CD_SPAN)) return cdMsg("RANGE_DAYS");
  /* the end is the last slot of that day, as the server lays it out (community time, its own hours) */
  cdWrite(b, function(){
    return rpc("jc_admin_facility_day", { p_facility: cd.f.id, p_date: last }).then(function(d){
      var s = cdSlots(d);
      if (!s || !s.length) throw jcErr("NO_SLOTS");
      return s[s.length - 1].ends_at;
    });
  }, function(end){
    var ask = jcFmt("cd_confirm_block", { c: name, r: "⁦" + cdDayText(cd.date) + " " + cdTime(a.starts_at) + " – " + cdDayText(last) + " " + cdTime(end) + "⁩" }) +
      " " + jcT("cd_confirm_block_days");
    if (!window.confirm(ask)) { if (el("cdBlockGo")) el("cdBlockGo").disabled = false; return; }
    cdBlockSend(el("cdBlockGo"), a.starts_at, end, why);
  });
}
function cdBlockSend(b, from, to, why){
  cdWrite(b, function(){
    return rpc("jc_admin_block_create", { p_facility: cd.f.id, p_starts: from, p_ends: to, p_reason: why }).then(function(r){
      loadCourts();                                /* upcoming counts changed: re-read now (never null a list that may be on screen) */
      return hObj(r) || {};
    });
  }, function(r){
    var n = typeof r.bookings_cancelled === "number" ? r.bookings_cancelled : 0;
    cd.form = null;
    loadDay(function(){ showOk(n > 0 ? jcFmt("cd_done_block", { n: n }) : jcT("cd_done_block_0")); });
  });
}
/* every write: one at a time; cdBusy always comes back down; an answer after leaving changes nothing on screen */
function cdWrite(b, call, done){
  if (cdBusy) return;
  var mine = cd;
  cdBusy = true; if (b) b.disabled = true;
  Promise.resolve().then(call).then(function(d){
    cdBusy = false;
    if (cd !== mine || current !== "courtday") return;
    return done(d);
  }).catch(function(e){
    cdBusy = false; if (b) b.disabled = false;
    if (cd !== mine || current !== "courtday") return;
    if (e && e.code === "NOT_ADMIN") return fail(e);
    if (e && e.code === "NOT_FOUND") { cd.form = null; return loadDay(function(){ cdMsg("NOT_FOUND"); }); }
    cdMsg((e && e.code) || "UNKNOWN");
  });
}

/* ---------- admins at every level (R4b-1a; server R4a-2 / R4a-3) ---------- */
function adShape(d){
  d = hObj(d) || {};
  return {
    admins: (Array.isArray(d.admins) ? d.admins : []).filter(hObj).map(function(a){
      return Object.assign({}, a, { via: Array.isArray(a.via) ? a.via : [] });
    }),
    links: (Array.isArray(d.links) ? d.links : []).filter(hObj)
  };
}
/* every level's list in one go. keep: the links on screen survive the reload (a NOT_FOUND re-read);
   then() runs after the redraw, so a message it draws survives */
function loadAdmins(then, keep){
  adErr = null;
  var list = adScopes();
  return Promise.all(list.map(function(s){ return rpc("jc_module_admins_list", { p_scope: s }); })).then(function(r){
    if (current !== "admins") return;
    ad = {};
    list.forEach(function(s, i){ ad[s] = adShape(r[i]); });
    adLinks = keep || {}; if (!keep) adSent = {}; VIEWS.admins();
    if (then) then();
  }, function(e){
    if (current !== "admins") return;
    if (e.code === "NOT_ADMIN") return fail(e);
    adErr = e.code || "UNKNOWN"; VIEWS.admins();           /* never a "Working…" that stays (code review L1) */
  });
}
function adMsg(code){ jcShowErrFor("adm_ad_err_", code); }
function adScopeHtml(s){
  var d = ad[s];
  var rows = d.admins.map(function(a){
    var home = a.number ? jcHomeLabel(a) : "";
    var chips = [a.via.indexOf("invite") >= 0 ? jcT("adm_ad_via_invite") : null,
                 a.via.indexOf("code") >= 0 ? jcT("adm_ad_via_code") : null,
                 a.idle === true ? jcT("adm_ad_idle") : null].filter(Boolean);
    return '<li data-admin="' + esc(a.user_id) + '"><span><b dir="auto">' + esc(a.name) + '</b>' +
      (a.email_masked && a.email_masked !== a.name ? '<small class="adEmail" dir="ltr">' + esc(a.email_masked) + '</small>' : '') +
      (home ? '<small>' + esc(home) + '</small>' : '') +
      (chips.length ? '<small class="chips">' + chips.map(function(t){ return '<span class="chip">' + esc(t) + '</span>'; }).join("") + '</small>' : '') +
      '</span><button class="mini danger" type="button" data-adrm="' + s + '" data-user="' + esc(a.user_id) +
      '" data-name="' + esc(a.name) + '">' + esc(jcT("adm_admins_remove")) + '</button></li>';
  }).concat(d.links.map(function(l){
    return '<li><span><small>' + esc(jcFmt("adm_admins_pending", { d: hDate(l.expires_at) })) + '</small></span>' +
      '<button class="mini" type="button" data-adcancel="' + s + '" data-link="' + esc(l.id) + '">' +
      esc(jcT("adm_admins_cancel_link")) + '</button></li>';
  }));
  var url = jcOwn(adLinks, s);
  return '<h2 class="group">' + esc(adScopeName(s)) + '</h2>' +
    '<div class="panel adminsbox" data-scope="' + s + '"><p class="help">' + esc(jcT("adm_ad_can_" + s)) + '</p>' +
    (rows.length ? '<ul class="adminlist">' + rows.join("") + '</ul>' : '<p class="help">' + esc(jcT("adm_ad_none")) + '</p>') +
    (url
      ? '<div class="codebox" role="status"><span>' + esc(jcT(s === "community" ? "adm_ad_link_help_community" : "adm_ad_link_help")) + '</span>' +
        '<b class="linkbox" data-adurl="' + s + '">' + esc(url) + '</b>' +
        '<button class="btn ghost small" type="button" data-adcopy="' + s + '">' + esc(jcT("adm_copy")) + '</button>' +
        (navigator.share ? '<button class="btn ghost small" type="button" data-adshare="' + s + '">' + esc(jcT("mh_share")) + '</button>' : '') +
        /* Zee 2026-11-17: Done closes the link so another can be made */
        '<button class="btn small" type="button" data-addone="' + s + '">' + esc(jcT("adm_done")) + '</button>' +
        '</div>'
      : '<button class="btn small" type="button" data-admake="' + s + '">' + esc(jcT("adm_ad_make")) + '</button>') +
    '</div>';
}
/* AG-1: find a member by their exact email, tick the roles to give. Every role, always (MK, Cats off or on). */
function adFindHtml(){
  var m = adFind.m, held = m ? m.roles : [];
  var anyNew = Object.keys(adFind.pick).some(function(s){ return adFind.pick[s] && held.indexOf(s) < 0; });
  return '<div class="group-h" role="heading" aria-level="2" id="adAddHead">' + esc(jcT("adm_ad_add_title")) + '</div>' +
    '<form class="panel" id="adFindForm" novalidate data-no-autoreload>' +
      '<p class="help">' + esc(jcT("adm_ad_add_help")) + '</p>' +
      '<label><span>' + esc(jcT("adm_ad_add_email")) + '</span><input id="adFindEmail" type="email" maxlength="320" ' +
        'autocomplete="off" autocapitalize="none" spellcheck="false" dir="ltr" value="' + esc(adFind.q) + '"></label>' +
      '<div class="row"><button class="btn" type="submit" id="adFindGo">' + esc(jcT("adm_ad_add_find")) + '</button></div>' +
    '</form>' +
    (m ? '<div class="panel" id="adFound" data-user="' + esc(m.user_id) + '">' +
      '<p><b dir="auto">' + esc(m.name) + '</b>' +
        (m.email_masked && m.email_masked !== m.name ? ' <small class="adEmail" dir="ltr">' + esc(m.email_masked) + '</small>' : '') +
        (m.number ? '<br><small>' + esc(jcHomeLabel(m)) + '</small>' : '') + '</p>' +
      '<p class="help">' + esc(jcT("adm_ad_add_roles")) + '</p>' +
      adScopes().map(function(s){
        var has = held.indexOf(s) >= 0;
        return '<label class="check"><input type="checkbox" data-adpick="' + s + '"' + (has || adFind.pick[s] ? ' checked' : '') +
          (has ? ' disabled' : '') + '> <span>' + esc(adScopeName(s)) + '</span></label>';
      }).join("") +
      '<div class="row"><button class="btn" type="button" id="adGive"' + (anyNew ? '' : ' disabled') + '>' +
        esc(jcT("adm_ad_add_give")) + '</button></div></div>' : '');
}
function adFindShape(d){
  d = hObj(d);
  if (!d || typeof d.user_id !== "string") return null;
  return Object.assign({}, d, { name: typeof d.name === "string" ? d.name : "",
    roles: (Array.isArray(d.roles) ? d.roles : []).filter(function(s){ return typeof s === "string"; }) });
}
function wireAdminsView(){
  function draw(okText){
    if (current !== "admins") return;
    VIEWS.admins();                                   /* not show(): the links on screen stay (review M1) */
    if (okText) showOk(okText);
  }
  /* every write: one at a time; adBusy always comes back down, even on a malformed answer (review M2) */
  function write(b, call, done){
    if (adBusy) return;
    adBusy = true; b.disabled = true;
    call().then(function(d){ adBusy = false; return done(d); }).catch(function(e){
      adBusy = false; b.disabled = false;
      if (current !== "admins") return;
      if (e && e.code === "NOT_ADMIN") return fail(e);
      if (e && e.code === "NOT_FOUND") { ad = null; return loadAdmins(function(){ adMsg("NOT_FOUND"); }, adLinks); }
      adMsg((e && e.code) || "UNKNOWN");
    });
  }
  each("[data-admake]", function(b){
    var s = b.dataset.admake;
    write(b, function(){
      return rpc("jc_module_admin_link_create", { p_scope: s }).then(function(r){
        if (!r || typeof r.token !== "string" || !/^[A-Za-z0-9_-]{16,64}$/.test(r.token)) throw { code: "UNKNOWN" };
        /* shown even if the list refresh fails: the token can never be shown again */
        adLinks[s] = location.origin + location.pathname + "#admininvite=" + r.token; adSent[s] = false;
        return rpc("jc_module_admins_list", { p_scope: s }).then(function(d){ if (ad) ad[s] = adShape(d); }, function(){});
      });
    }, function(){ draw(); });
  });
  each("[data-adcopy]", function(b){
    var url = jcOwn(adLinks, b.dataset.adcopy);
    (navigator.clipboard && url ? navigator.clipboard.writeText(url) : Promise.reject())
      .then(function(){ b.textContent = jcT("adm_copied"); adSent[b.dataset.adcopy] = true; }, function(){ showErr("COPY_FAILED"); });
  });
  each("[data-adshare]", function(b){
    var url = jcOwn(adLinks, b.dataset.adshare);
    if (url) navigator.share({ url: url }).then(function(){ adSent[b.dataset.adshare] = true; }, function(){});
  });
  each("[data-addone]", function(b){
    var s = b.dataset.addone;
    if (!adSent[s] && !window.confirm(jcT("adm_done_confirm"))) return;
    delete adLinks[s]; delete adSent[s];
    draw();
  });
  each("[data-adrm]", function(b){
    var s = b.dataset.adrm;
    if (adBusy) return;
    var ask = s === "community" ? jcFmt("adm_ad_remove_confirm_community", { n: b.dataset.name })
                                : jcFmt("adm_ad_remove_confirm", { n: b.dataset.name, r: adScopeName(s) });
    if (!window.confirm(ask)) return;
    write(b, function(){
      return rpc("jc_module_admin_revoke", { p_scope: s, p_user: b.dataset.user, p_link: null }).then(function(d){
        if (ad) ad[s] = adShape(d);
        if (s !== "community") return "removed";
        /* maybe they removed themselves (allowed while another community admin remains): re-read who this is */
        return rpc("jc_me_get").then(function(me){
          scopes = me.admin_scopes || []; adminEvents = me.admin_events || []; owner = !!me.is_owner;
          return has("community") ? "reload" : "self";
        }, function(){ return "removed"; });
      });
    }, function(what){
      if (current !== "admins") return;
      /* a community admin's removal also cancelled every link they made, at every level: re-read them all */
      if (what === "reload") { ad = null; return loadAdmins(function(){ showOk(jcT("adm_admins_removed")); }, adLinks); }
      if (what !== "self") return draw(jcT("adm_admins_removed"));
      ad = null; hh = null; hlog = null; health = null; fb = null; ct = null; ctEd = null; cd = null;   /* nothing of theirs stays cached (security L5) */
      if (!canEnter()) { events = []; show("lock"); return showOk(jcT("adm_ad_self_removed")); }
      return loadHome().then(function(){ showOk(jcT("adm_ad_self_removed")); });
    });
  });
  each("[data-adcancel]", function(b){
    var s = b.dataset.adcancel;
    write(b, function(){
      return rpc("jc_module_admin_revoke", { p_scope: s, p_user: null, p_link: b.dataset.link });
    }, function(d){ if (ad) ad[s] = adShape(d); draw(); });
  });
  on("adRetry", function(){ ad = null; adErr = null; VIEWS.admins(); });
  /* AG-1 Add an Admin: its own errors (a miss is "no member", never the list-changed reload) */
  function addCall(b, call, done){
    if (adBusy) return;
    adBusy = true; b.disabled = true;                    /* no double lookup while one is in flight (DB review M2) */
    call().then(function(d){ adBusy = false; return done(d); }).catch(function(e){
      adBusy = false; b.disabled = false;
      if (current !== "admins") return;
      var code = (e && e.code) || "UNKNOWN";
      if (code === "NOT_ADMIN") return fail(e);
      adMsg(code === "NOT_FOUND" ? "FIND_NOT_FOUND" : code);
    });
  }
  function giveState(){
    var g = el("adGive"), m = adFind.m;
    if (g) g.disabled = !(m && adScopes().some(function(s){ return adFind.pick[s] && m.roles.indexOf(s) < 0; }));
  }
  var ff = el("adFindForm");
  if (ff) ff.addEventListener("submit", function(ev){
    ev.preventDefault();
    adFind.q = el("adFindEmail").value.trim();
    if (!adFind.q) return adMsg("FIND_NOT_FOUND");
    addCall(el("adFindGo"), function(){ return rpc("jc_admin_member_find", { p_email: adFind.q }); }, function(d){
      adFind.m = adFindShape(d); adFind.pick = {};
      draw();
      if (!adFind.m) adMsg("UNKNOWN");
    });
  });
  each("[data-adpick]", function(c){ adFind.pick[c.dataset.adpick] = c.checked; giveState(); }, "change");
  on("adGive", function(){
    var b = el("adGive"), m = adFind.m;
    var list = m ? adScopes().filter(function(s){ return adFind.pick[s] && m.roles.indexOf(s) < 0; }) : [];
    if (!list.length) return;
    addCall(b, function(){
      return rpc("jc_admin_roles_give", { p_user: m.user_id, p_scopes: list });
    }, function(){
      var name = m.name;
      adFind = { q: "", m: null, pick: {} };
      ad = null; return loadAdmins(function(){ showOk(jcFmt("adm_ad_add_done", { n: name })); }, adLinks);
    });
  });
}

/* The invite's landing (R4b-1a): ask first, accept once (server-checked). The link names no level (anyone could
   edit that — security review M1): the question says so, and the answer names the level the server granted.
   A link that's used / expired / cancelled, or a role already held, ends the question — the invite is forgotten. */
function inviteView(){
  current = "invite";
  el("view").innerHTML =
    '<h1>' + esc(jcT("inv_title")) + '</h1>' +
    '<div class="panel"><p>' + esc(jcT("inv_body")) + '</p>' +
      '<ul class="acclist"><li>' + esc(jcT("inv_level")) + '</li>' +
        '<li>' + esc(jcT("inv_see")) + '</li><li>' + esc(jcT("inv_ends")) + '</li></ul>' +
      msgBox() +
      (INVITE.dead ? '' : '<button class="btn" type="button" id="invYes">' + esc(jcT("acc_yes")) + '</button>') +
      '<button class="btn ghost" type="button" id="invNo">' + esc(jcT(INVITE.dead ? "acct_back" : "acc_no")) + '</button></div>';
  on("invNo", function(){
    INVITE = null; inviteForget();
    if (canEnter()) loadHome(); else location.href = "../";
  });
  on("invYes", function(){
    var inv = INVITE;
    busy("invYes", true);
    if (el("invNo")) el("invNo").disabled = true;            /* no "No Thanks" while the answer is on its way (review L2) */
    rpc("jc_module_admin_accept", { p_token: inv.token }).then(function(res){
      INVITE = null; inviteForget();
      var role = jcOwn(INVITE_ROLES, res && res.scope) ? res.scope : null;
      var done = role ? jcFmt("inv_done", { r: adScopeName(role) }) : jcT("inv_done_any");
      return rpc("jc_me_get").then(function(me){
        scopes = me.admin_scopes || []; adminEvents = me.admin_events || []; owner = !!me.is_owner;
        if (canEnter()) return loadHome().then(function(){ showOk(done); });
        /* a level with no screens here — the Cats roles (CC-1) work on the Cats page: say it worked, and the way there */
        current = "invited";
        var cats = role === "cats" || role === "cats_vol";
        el("view").innerHTML = '<h1>' + esc(jcT("inv_title")) + '</h1>' + msgBox() +
          '<p><a class="btn' + (cats ? '' : ' ghost') + '" id="invGo" href="' + (cats ? '../cats/' : '../') + '">' +
          esc(jcT(cats ? "inv_go_cats" : "acct_back")) + '</a></p>';
        showOk(done);
      }, function(){ location.replace(location.pathname); });   /* accepted; a fresh load reads the new role */
    }, function(e){
      busy("invYes", false);
      if (el("invNo")) el("invNo").disabled = false;
      if (e.code === "BAD_LINK" || e.code === "ALREADY_ADMIN") { inv.dead = e.code; inviteForget(); return inviteView(); }
      showErr(e.code);
    });
  });
  if (INVITE.dead) showErr(INVITE.dead);
}

/* The grant link's landing: say what the role is, ask, then accept (single use, server-checked). */
function acceptView(token){
  current = "accept";
  jcSetUrl(null);   /* single use: drop it from the URL */
  el("view").innerHTML =
    '<h1>' + esc(jcT("acc_title")) + '</h1>' +
    '<div class="panel"><p>' + esc(jcT("acc_body")) + '</p>' +
      '<ul class="acclist"><li>' + esc(jcT("acc_can")) + '</li><li>' + esc(jcT("acc_see")) + '</li><li>' + esc(jcT("acc_ends")) + '</li></ul>' +
      msgBox() +
      '<button class="btn" type="button" id="accYes">' + esc(jcT("acc_yes")) + '</button>' +
      '<button class="btn ghost" type="button" id="accNo">' + esc(jcT("acc_no")) + '</button></div>';
  on("accNo", function(){ grantForget(); if (canEnter()) loadHome(); else location.href = "../"; });
  on("accYes", function(){
    busy("accYes", true);
    rpc("jc_event_admin_accept", { p_token: token }).then(function(r){
      grantForget();
      if (adminEvents.indexOf(r.event_id) < 0) adminEvents.push(r.event_id);
      OPEN_EVENT = null;
      return loadHome().then(function(){
        showOk(jcFmt("acc_done", { t: ar() && r.title_ar ? r.title_ar : r.title_en }));
      });
    }, function(err){
      busy("accYes", false); accErr = err.code; showErr(err.code);
      /* used / expired / cancelled: not asked again on the next visit (the question stays for a language switch) */
      if (err.code === "BAD_LINK") { try { sessionStorage.removeItem(GRANT_KEY); } catch(e){} }
    });
  });
  if (accErr) showErr(accErr);
}

function openEditor(ev){
  closing = null;
  if (!ev) return show("templates");        /* a new event starts from a template (2c) */
  ed = { ev: ev, qs: fromSchema(ev.payload_schema), locked: ev.entries > 0, slugTouched: true,
         kind: ev.kind || "homes", look: ev.look || "plain",
         venue: ev.venue_lat != null ? { lat: ev.venue_lat, lng: ev.venue_lng } : null };
  show("editor");
}

/* ---------- kind + venue (T5.2 2c) ---------- */
function kindNow(){ var r = document.querySelector('input[name="kind"]:checked'); return r ? r.value : ed.kind; }
function syncKind(){
  var venue = kindNow() === "venue";
  el("venueBox").hidden = !venue;
  if (venue && !vmap) initVenueMap();       /* Leaflet needs a visible box to size itself */
  else if (venue) vmap.invalidateSize();    /* shown again: the box may have changed size meanwhile */
}
function drawVenueState(){
  var n = el("venueState");
  if (n) n.textContent = ed.venue ? jcT("ed_venue_set") : jcT("ed_venue_unset");
}
/* Same pin drop as a home: pan the map until the place is under the ring, then
   "The place is here". Nothing is taken from the map until that tap. */
function initVenueMap(){
  vmap = initPinMap(ed.venue ? [ed.venue.lat, ed.venue.lng] : null);
  if (!vmap) return;
  on("setVenue", function(){
    var p = vmap.getCenter();
    ed.venue = { lat: Math.round(p.lat * 1e6) / 1e6, lng: Math.round(p.lng * 1e6) / 1e6 };
    drawVenueState();
  });
}

/* The markup initPinMap wires up: map + ring, Streets / Satellite, Find me (pins are set on the map only — Zee 2026-11-12) */
function pinMapHtml(){
  return jcPinPickerHtml("vmap", "vpin");
}
/* The pin-drop map in #vmap (venue pin, court pin, pin move): Streets / Satellite, Find me.
   center = [lat, lng] or null for the community's own view. */
function initPinMap(center){
  if (typeof L === "undefined") return null;
  var c = (cfg && cfg.map) || {};
  var m = jcPinPicker("vmap", { center: center || [c.lat || 24.53, c.lng || 54.43],
    zoom: center ? 18 : Math.max(c.zoom || 15, 16), locateZoom: 18, onError: showErr,
    alive: function(){ return vmap === m; } });
  return m;
}
function centerOf(m){
  var p = m.getCenter();
  return { lat: Math.round(p.lat * 1e6) / 1e6, lng: Math.round(p.lng * 1e6) / 1e6 };
}

/* ---------- sign-ups (T5.2 PR 4) ---------- */
function openSignups(e){
  closing = null; admining = null; adminsData = null;
  su = { ev: e, list: null, open: null, failed: null };
  show("signups");
  rpc("jc_admin_entries_list", { p_event: e.id }).then(function(list){
    if (!su || su.ev.id !== e.id) return;
    su.list = list || []; show("signups");
  }, function(err){
    if (err.code === "NOT_ADMIN" || !su || su.ev.id !== e.id) return fail(err);
    su.failed = err.code; show("signups");          /* not "Working…" forever: say why, offer Retry */
  });
}
function refreshList(id){
  return rpc("jc_admin_entries_list", { p_event: id }).then(function(list){
    if (su && su.ev.id === id) su.list = list || [];
  });
}
function leaveSignups(){ su = null; pm = null; show("home"); }

function fieldsOf(e){ return ((e && e.payload_schema) || {}).fields || {}; }
function answerText(spec, v){
  if (typeof v === "boolean") return jcT(v ? "ev_yes" : "ev_no");
  return (spec && (jcOwn(spec["labels_" + jcLang()], v) || jcOwn(spec.labels_en, v))) || String(v);
}
function questionText(k, spec){ return (spec && (spec["label_" + jcLang()] || spec.label_en)) || k; }
/* [question, answer] for every answer, short answers included, then the household's note — the shared label → value
   list, as the household sees it on My Sign-Up (UI review E5) */
function answersOf(x){
  var fields = fieldsOf(su.ev);
  var rows = Object.keys(x.payload || {}).map(function(k){ return [questionText(k, fields[k]), answerText(fields[k], x.payload[k])]; });
  if (x.note) rows.push([jcT("ev_note_h"), x.note]);
  return rows;
}

/* R2b-1: event-night actions on one sign-up. Treat nights say "out of treats" (as the household's own switch). */
var TREAT_LOOKS = { halloween: true, haq_al_laila: true };
function treatK(e, k){ return TREAT_LOOKS[e.look] === true ? k + "_treats" : k; }
function evFeat(e, k){ return !!(e && e.features && e.features[k] === true); }
/* the switch + supply: from 2 h before the start (when the household gets its own) until the close —
   organizers may still correct the night after it ends (Zee, 2026-11-06) */
function nightOn(e){ return e.status === "live" && !!e.starts_at && Date.now() >= Date.parse(e.starts_at) - 2 * 3600e3; }
var SU_LEVELS = [3, 2, 1, 0];       /* Plenty · Some left · Running low · Almost out — the household's order */

function entryCard(x, ro){
  var e = su.ev, venue = e.kind === "venue";
  var flags = [];
  if (x.live_state === "done") flags.push(jcT(TREAT_LOOKS[e.look] === true ? "ev_out_treats" : "ev_pin_done"));
  else if (evFeat(e, "supply") && SU_LEVELS.indexOf(x.supply_level) >= 0) flags.push(jcFmt("ev_supply_line", { s: jcT("ev_supply_" + x.supply_level) }));
  if (x.org_adjusted_at) flags.push(jcT("adm_su_adjusted"));
  if (x.hidden) flags.push(jcT("adm_su_hidden"));
  if (x.spot) flags.push(jcFmt("adm_su_spot", { s: x.spot }));
  if (!venue) flags.push(jcT(x.event_lat != null ? "adm_su_event_pin" : x.home_lat != null ? "adm_su_home_pin" : "adm_su_no_pin"));
  if (x.reports_open) flags.push(jcFmt("adm_su_reports", { n: x.reports_open }));
  var open = su.open && su.open.id === x.id ? su.open.what : null;
  function b(a, label, cls){
    return '<button class="mini' + (cls ? ' ' + cls : '') + '" type="button" data-su="' + a + '" data-id="' + esc(x.id) + '">' + esc(label) + '</button>';
  }
  var night = !venue && nightOn(e), done = x.live_state === "done";
  var acts = ro ? '' : '<div class="acts">' +
    /* R2b-1: the household's switch and supply, set for them (a no-show, a mistake) */
    (night && evFeat(e, "giant_switch")
      ? (done ? b("open", jcT(treatK(e, "adm_su_mark_open"))) : b("done", jcT(treatK(e, "adm_su_mark_done")))) : '') +
    (night && evFeat(e, "supply") && !done ? b("supply", jcT("adm_su_supply")) : '') +
    b("note", jcT(x.org_note ? "adm_su_note_edit" : "adm_su_note")) +
    (x.hidden ? b("show", jcT("adm_su_restore")) : b("hide", jcT("adm_su_hide"), "danger")) +
    (venue ? '' : b("pin", jcT("adm_su_move_pin"))) +
    (venue && e.spots ? b("spot", jcT(x.spot ? "adm_su_spot_change" : "adm_su_spot_set")) : '') +
    b("withdraw", jcT("adm_su_withdraw"), "danger") + '</div>';
  var form = '';
  /* R2b-1: the four levels, the current one pressed, and Clear */
  if (open === "supply") form = '<div class="suform" data-supply-panel data-id="' + esc(x.id) + '">' +
    '<p class="help">' + esc(jcFmt("adm_su_supply_label", { h: jcHomeLabel(x) })) + '</p>' +
    '<div class="seg4" role="group" aria-label="' + esc(jcFmt("adm_su_supply_label", { h: jcHomeLabel(x) })) + '">' + SU_LEVELS.map(function(n){
      return '<button type="button" class="mini" data-level="' + n + '" aria-pressed="' + (x.supply_level === n) + '">' + esc(jcT("ev_supply_" + n)) + '</button>';
    }).join("") + '</div>' +
    '<div class="row">' + (SU_LEVELS.indexOf(x.supply_level) >= 0 ? '<button class="btn ghost small" type="button" data-supclear>' + esc(jcT("adm_su_supply_clear")) + '</button>' : '') +
    '<button class="btn ghost small" type="button" data-cancel>' + esc(jcT("ev_cancel")) + '</button></div></div>';
  if (open === "note") form = '<form class="suform" data-form="note" data-id="' + esc(x.id) + '" novalidate>' +
    '<label>' + esc(jcT("adm_su_note_label")) + '<textarea maxlength="280" dir="auto" data-in></textarea></label>' +
    '<p class="help">' + esc(jcT("adm_su_note_help")) + '</p>' +
    '<div class="row"><button class="btn small" type="submit">' + esc(jcT("ed_save")) + '</button>' +
    (x.org_note ? '<button class="btn ghost small" type="button" data-clear>' + esc(jcT("adm_su_note_clear")) + '</button>' : '') +
    '<button class="btn ghost small" type="button" data-cancel>' + esc(jcT("ev_cancel")) + '</button></div></form>';
  if (open === "spot") form = '<form class="suform" data-form="spot" data-id="' + esc(x.id) + '" novalidate>' +
    '<label>' + esc(jcT("adm_su_spot_label")) + '<input type="text" maxlength="12" autocapitalize="characters" autocomplete="off" spellcheck="false" dir="ltr" data-in></label>' +
    '<div class="row"><button class="btn small" type="submit">' + esc(jcT("ed_save")) + '</button>' +
    (x.spot ? '<button class="btn ghost small" type="button" data-clear>' + esc(jcT("adm_su_spot_clear")) + '</button>' : '') +
    '<button class="btn ghost small" type="button" data-cancel>' + esc(jcT("ev_cancel")) + '</button></div></form>';
  /* everything residents typed is escaped */
  return '<li class="' + (x.hidden ? 'hidden' : '') + '" data-entry="' + esc(x.id) + '"><b>' + esc(jcHomeLabel(x)) + '</b>' +
    (flags.length ? '<div class="flags">' + flags.map(function(f){ return '<span>' + esc(f) + '</span>'; }).join("") + '</div>' : '') +
    (answersOf(x).length ? jcFactsHtml(answersOf(x)) : '') +          /* typed text: dd dir="auto" in the kit */
    (x.org_note ? '<div class="orgnote"><small>' + esc(jcT("adm_su_note_label")) + '</small><span dir="auto">' + esc(x.org_note) + '</span></div>' : '') +
    acts + form + '</li>';
}

function byEntry(id){ return ((su && su.list) || []).filter(function(x){ return x.id === id; })[0]; }
/* a write that returns the whole list (moderate / spot / event pin) → redraw, then say so.
   One at a time across every card (code review L6): a second tap while one is in flight is ignored
   (returns false = "not started", which keeps an Undo button usable). */
var suBusy = false;
function suWrite(name, args, okText, undo){
  if (suBusy) return false;
  suBusy = true;
  var id = su.ev.id, from = screenKey();
  return rpc(name, args).finally(function(){ suBusy = false; }).then(function(list){
    if (!su || su.ev.id !== id) return;
    su.list = list || [];
    if (screenKey() !== from) return;       /* a late answer: keep the data, don't pull them off another screen (review) */
    su.open = null; pm = null;
    show("signups");
    okUndo(okText, undo);
  }, suFail);
}
function screenKey(){ return current + (pm ? ":" + pm.x.id : ""); }
/* any failed write: buttons usable again (a re-render would drop what was typed), then say why */
function suFail(err){
  Array.prototype.forEach.call(document.querySelectorAll("#view button"), function(n){ n.disabled = false; });
  /* R2b-1 (db review L3): the sign-up changed meanwhile (a double tap, another organizer, the household) —
     re-read the list and say so, instead of a bare "not available" over a stale card */
  if (err && err.code === "NOT_FOUND" && su && current === "signups") {
    var id = su.ev.id;
    return refreshList(id).then(null, function(){}).then(function(){
      if (!su || su.ev.id !== id || current !== "signups") return;
      su.open = null; show("signups");
      var m = el("msg");
      if (m) { m.className = "msg err"; m.textContent = jcT("adm_su_err_NOT_FOUND"); }
    });
  }
  fail(err);
}
/* the ok message, with an Undo button when the change can be put back */
function okUndo(text, undo){
  showOk(text);
  if (!undo) return;
  var u = document.createElement("button");
  u.type = "button"; u.className = "mini"; u.id = "undo"; u.textContent = jcT("adm_undo");
  u.style.marginInlineStart = "10px";
  u.addEventListener("click", function(){ u.disabled = true; if (undo() === false) u.disabled = false; });   /* false = not started */
  el("msg").appendChild(u);
}

function wireEntries(){
  Array.prototype.forEach.call(document.querySelectorAll("[data-su]"), function(b){
    b.addEventListener("click", function(){
      var x = byEntry(b.dataset.id), a = b.dataset.su;
      if (!x) return;
      if (a === "note" || a === "spot" || a === "supply") {
        su.open = su.open && su.open.id === x.id && su.open.what === a ? null : { id: x.id, what: a };
        show("signups");
        var f = document.querySelector('[data-form] [data-in]');
        if (f) { f.value = f.defaultValue = (a === "note" ? x.org_note : x.spot) || ""; f.focus(); }
        return;
      }
      if (a === "pin") { pm = { x: x }; return show("pinmove"); }
      if (suBusy) return;                     /* another card's write is still in flight */
      var h = jcHomeLabel(x);
      /* R2b-1: no Undo for a removal — the confirm names the home; before the end the household can sign up again */
      if (a === "withdraw") {
        if (!window.confirm(jcFmt("adm_su_withdraw_confirm", { h: h }))) return;
        b.disabled = true;
        return suWrite("jc_admin_entry_withdraw", { p_entry: x.id }, jcFmt("adm_su_withdrawn_ok", { h: h }));
      }
      if (a === "done" || a === "open") {
        b.disabled = true;
        return suWrite("jc_admin_entry_live_set", { p_entry: x.id, p_state: a === "done" ? "done" : "active", p_supply: null, p_supply_clear: false },
          jcFmt(treatK(su.ev, a === "done" ? "adm_su_done_ok" : "adm_su_open_ok"), { h: h }));
      }
      b.disabled = true;
      var hide = a === "hide";
      suWrite("jc_admin_entry_moderate", { p_entry: x.id, p_hidden: hide, p_org_note: null },
        jcFmt(hide ? "adm_su_hidden_ok" : "adm_su_restored_ok", { h: jcHomeLabel(x) }),
        function(){ suWrite("jc_admin_entry_moderate", { p_entry: x.id, p_hidden: !hide, p_org_note: null }, jcT("adm_undone")); });
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-supply-panel]"), function(p){
    var x = byEntry(p.dataset.id);
    if (!x) return;
    var h = jcHomeLabel(x);
    function send(level){
      if (suBusy) return;
      Array.prototype.forEach.call(p.querySelectorAll("button"), function(n){ n.disabled = true; });
      suWrite("jc_admin_entry_live_set", { p_entry: x.id, p_state: null, p_supply: level, p_supply_clear: level === null },
        level === null ? jcFmt("adm_su_supply_cleared", { h: h }) : jcFmt("adm_su_supply_ok", { h: h, s: jcT("ev_supply_" + level) }));
    }
    Array.prototype.forEach.call(p.querySelectorAll("[data-level]"), function(n){
      n.addEventListener("click", function(){
        if (n.getAttribute("aria-pressed") === "true") return;   /* already that level: Clear Supply removes it */
        send(Number(n.dataset.level));
      });
    });
    var clr = p.querySelector("[data-supclear]");
    if (clr) clr.addEventListener("click", function(){ send(null); });
    p.querySelector("[data-cancel]").addEventListener("click", function(){ su.open = null; show("signups"); });
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-form]"), function(f){
    var x = byEntry(f.dataset.id), what = f.dataset.form, inp = f.querySelector("[data-in]");
    function send(v){
      if (suBusy) return;
      Array.prototype.forEach.call(f.querySelectorAll("button"), function(n){ n.disabled = true; });
      what === "note"
        ? suWrite("jc_admin_entry_moderate", { p_entry: x.id, p_hidden: null, p_org_note: v },
                  jcFmt(v ? "adm_su_note_ok" : "adm_su_note_cleared", { h: jcHomeLabel(x) }))
        : suWrite("jc_admin_entry_spot_set", { p_entry: x.id, p_spot: v },
                  v ? jcFmt("adm_su_spot_ok", { h: jcHomeLabel(x), s: v.toUpperCase() }) : jcFmt("adm_su_spot_cleared", { h: jcHomeLabel(x) }));
    }
    f.addEventListener("submit", function(e2){
      e2.preventDefault();
      var v = inp.value.trim();
      if (what === "spot" && v && !/^[A-Za-z0-9][A-Za-z0-9 -]{0,11}$/.test(v)) return showErr("BAD_SPOT");
      if (what === "note" && v.length > 280) return showErr("BAD_NOTE");
      send(v);
    });
    var clr = f.querySelector("[data-clear]");
    if (clr) clr.addEventListener("click", function(){ send(""); });
    f.querySelector("[data-cancel]").addEventListener("click", function(){ su.open = null; show("signups"); });
  });
}

/* Pin move (plan Q2): "home" = the home's own pin, everywhere (jc_admin_home_pin_set);
   "event" = this event only (jc_admin_entry_pin_set); "reset" = drop the event-only pin.
   The confirm names the home (premortem #1); Undo puts the old spot back. */
function movePin(how){
  var x = pm.x, h = jcHomeLabel(x);
  if (how !== "reset" && !vmap) return showErr("BAD_PIN");      /* no map (Leaflet didn't load) = no new spot */
  var p = how === "reset" ? null : centerOf(vmap);
  if (!window.confirm(jcFmt("adm_pm_confirm_" + how, { h: h }))) return;
  ["pmHome", "pmEvent", "pmReset"].forEach(function(id){ if (el(id)) el(id).disabled = true; });
  if (how === "home") {
    var id = su.ev.id;
    return rpc("jc_admin_home_pin_set", { p_home: x.home_id, p_lat: p.lat, p_lng: p.lng }).then(function(r){
      var from = r && r.from;
      var undo = from ? function(){
        rpc("jc_admin_home_pin_set", { p_home: x.home_id, p_lat: from[0], p_lng: from[1] }).then(function(){
          return refreshList(id).then(null, function(){});        /* put back either way; the list may lag */
        }).then(function(){
          if (!su || su.ev.id !== id) return;
          show("signups"); showOk(jcT("adm_undone"));
        }, suFail);
      } : null;
      var text = jcFmt(x.event_lat != null ? "adm_pm_home_ok_shadowed" : "adm_pm_home_ok", { h: h });
      /* the pin DID move: say so even if the list refresh fails (review) */
      return refreshList(id).then(null, function(){}).then(function(){
        if (!su || su.ev.id !== id) return;
        pm = null; show("signups"); okUndo(text, undo);
      });
    }, suFail);
  }
  var was = x.event_lat != null ? { lat: x.event_lat, lng: x.event_lng } : null;
  suWrite("jc_admin_entry_pin_set", { p_entry: x.id, p_lat: p ? p.lat : null, p_lng: p ? p.lng : null },
    jcFmt(how === "reset" ? "adm_pm_reset_ok" : "adm_pm_event_ok", { h: h }),
    function(){
      suWrite("jc_admin_entry_pin_set", { p_entry: x.id, p_lat: was ? was.lat : null, p_lng: was ? was.lng : null }, jcT("adm_undone"));
    });
}

/* CSV, built on this phone from what the screen already has (plan Q1) — nothing stored.
   Cells a spreadsheet would read as a formula get a leading ' (resident-typed text). */
function csvCell(v){
  var s = v == null ? "" : String(v);
  /* numbers come from the server (a negative longitude stays a number); text — including
     text that starts with whitespace — is defused (security review PR 4) */
  if (typeof v !== "number" && /^[\s=+\-@]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}
function downloadCsv(){
  var e = su.ev, fields = fieldsOf(e), keys = Object.keys(fields);
  var head = [jcT("csv_village"), jcT("csv_home"), jcT("csv_status"), jcT("csv_hidden")]
    .concat(e.spots ? [jcT("csv_spot")] : [])
    .concat(e.kind === "venue" ? [] : [jcT("csv_pin"), jcT("csv_lat"), jcT("csv_lng")])
    .concat(keys.map(function(k){ return questionText(k, fields[k]); }))
    .concat([jcT("csv_note"), jcT("csv_org_note"), jcT("csv_reports"), jcT("csv_signed_up"), jcT("csv_updated"),
             jcT("csv_org_adjusted"), jcT("csv_org_withdrawn")]);                                     /* R2b-1 */
  var rows = su.list.map(function(x){
    var evPin = x.event_lat != null;
    return [jcVillageName(cfg, x.village), jcHomeLabel(x), jcT("csv_st_" + x.status) === "csv_st_" + x.status ? x.status : jcT("csv_st_" + x.status),
            x.hidden ? jcT("ev_yes") : ""]
      .concat(e.spots ? [x.spot || ""] : [])
      .concat(e.kind === "venue" ? [] : [jcT(evPin ? "csv_pin_event" : x.home_lat != null ? "csv_pin_home" : "csv_pin_none"),
        evPin ? x.event_lat : x.home_lat, evPin ? x.event_lng : x.home_lng])
      .concat(keys.map(function(k){ var p = x.payload || {}; return k in p ? answerText(fields[k], p[k]) : ""; }))
      .concat([x.note || "", x.org_note || "", x.reports_open || 0, x.created_at || "", x.updated_at || "",
               x.org_adjusted_at || "", x.org_withdrawn_at || ""]);
  });
  /* BOM: Excel reads the file as UTF-8 (Arabic village names, notes) */
  var text = "﻿" + [head].concat(rows).map(function(r){ return r.map(csvCell).join(","); }).join("\r\n");
  var url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  var a = document.createElement("a");
  a.href = url; a.download = e.slug + "-signups.csv";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function(){ URL.revokeObjectURL(url); }, 10000);
}

/* ---------- the banner (T5.2 PR 4) ---------- */
/* R2a (U3): an organizer can tie the banner to a live event — closing that event takes it down */
function tieEvents(){ return events.filter(function(e){ return e.status === "live"; }); }
function bannerTieHtml(){
  if (!isOrganizer() || !tieEvents().length) return '';
  return '<label class="tie">' + esc(jcT("adm_banner_tie")) + '<select id="bannerEvent">' +
    '<option value="">' + esc(jcT("adm_banner_tie_none")) + '</option>' +
    tieEvents().map(function(e){
      return '<option value="' + esc(e.id) + '">' + esc(ar() && e.title_ar ? e.title_ar : e.title_en) + '</option>';
    }).join("") + '</select></label>';
}
function wireBanner(){
  var f = el("bannerForm");
  if (!f) return;
  var t = el("bannerText");
  t.value = t.defaultValue = (cfg && cfg.broadcast) || "";
  if (bannerDraft !== null) { t.value = bannerDraft; bannerDraft = null; }   /* typed before a tab switch */
  function post(text){
    if (text && !window.confirm(jcT("adm_banner_confirm"))) return;
    busy(text ? "bannerSave" : "bannerClear", true);
    var tie = text && el("bannerEvent") ? el("bannerEvent").value : "";
    (tie ? rpc("jc_admin_broadcast_set_event", { p_text: text, p_event: tie })
         : rpc("jc_admin_broadcast_set", { p_text: text })).then(function(r){
      cfg = Object.assign({}, cfg || {}, { broadcast: (r && r.broadcast) || "" });
      paint(); show("home");
      showOk(jcT(!cfg.broadcast ? "adm_banner_cleared" : tie ? "adm_banner_posted_tied" : "adm_banner_posted"));
    }, function(err){ busy(text ? "bannerSave" : "bannerClear", false); fail(err); });
  }
  f.addEventListener("submit", function(e){
    e.preventDefault();
    var v = t.value.trim();
    if (!v) return showErr("BANNER_EMPTY");
    if (v.length > 280) return showErr("TOO_LONG");
    post(v);
  });
  on("bannerClear", function(){ post(""); });
}

/* ---------- questions: schema <-> editable list ---------- */
function newChoice(){ return { value: null, en: "", ar: "", glyph: "", allergy: false, split: false }; }
function fromSchema(schema){
  var fields = (schema && schema.fields) || {};
  return Object.keys(fields).map(function(k){
    var f = fields[k] || {};
    var len = f.labels_en || {}, lar = f.labels_ar || {}, gl = f.glyphs || {};
    return {
      key: k, label_en: f.label_en || "", label_ar: f.label_ar || "",
      type: f.type === "bool" || f.type === "text" ? f.type : "enum",
      required: !!f.required, pin: f.pin === "ring" || f.pin === "glyph" ? f.pin : "", max: f.max,
      choices: (f.values || []).map(function(v){ return { value: v, en: jcOwn(len, v) || "", ar: jcOwn(lar, v) || "", glyph: jcOwn(gl, v) || "",
        allergy: Array.isArray(f.allergy_friendly) && f.allergy_friendly.indexOf(v) >= 0,
        split: Array.isArray(f.ring_split) && f.ring_split.indexOf(v) >= 0 }; })
    };
  });
}
/* "Kids should come to…" → "kids_should_come_to"; server rule: ^[a-z][a-z0-9_]{0,30}$, never "note" */
function keyFrom(text, taken, fallback, max){
  var k = String(text || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^[^a-z]+/, "").replace(/_+$/, "").slice(0, max).replace(/_+$/, "");
  if (!k || k === "note") k = fallback;
  var base = k, n = 2;
  while (taken.indexOf(k) >= 0) { k = base.slice(0, max - 3) + "_" + n; n++; }
  return k;
}
/* The list as the server stores it. Keys are kept once given (answers point at them);
   new questions / choices get one from their English wording. Returns {schema} or {err}. */
function toSchema(qs){
  if (qs.length > 12) return { err: "Q_TOO_MANY" };
  var fields = {}, keys = qs.map(function(q){ return q.key; }).filter(Boolean);
  for (var i = 0; i < qs.length; i++) {
    var q = qs[i], en = q.label_en.trim();
    if (!en) return { err: "Q_LABEL" };
    if (!q.key) { q.key = keyFrom(en, keys, "q" + (i + 1), 31); keys.push(q.key); }
    var f = { type: q.type };
    if (q.required) f.required = true;
    f.label_en = en;
    if (q.label_ar.trim()) f.label_ar = q.label_ar.trim();
    if (q.type === "text" && q.max) f.max = q.max;
    if (q.type === "enum") {
      /* blank rows are ignored; a row with anything typed must have English wording */
      var cs = q.choices.filter(function(c){ return c.value || (c.en + c.ar + c.glyph).trim(); });
      if (cs.length < 2) return { err: "Q_CHOICES" };
      if (cs.length > 20) return { err: "Q_CHOICES_MAX" };
      var vals = cs.map(function(c){ return c.value; }).filter(Boolean);
      var len = {}, lar = {}, gl = {}, af = [], rs = [], anyAr = false, anyGl = false;
      for (var j = 0; j < cs.length; j++) {
        var c = cs[j];
        if (!c.en.trim()) return { err: "Q_CHOICE_LABEL" };
        if (!c.value) { c.value = keyFrom(c.en, vals, "choice_" + (j + 1), 40); vals.push(c.value); }
        len[c.value] = c.en.trim();
        if (c.ar.trim()) { lar[c.value] = c.ar.trim(); anyAr = true; }
        if (q.pin === "glyph" && c.glyph.trim()) { gl[c.value] = c.glyph.trim(); anyGl = true; }
        if (q.pin === "glyph" && c.allergy) af.push(c.value);   /* PR 5a: its icon shows teal on the map */
        if (q.pin === "ring" && c.split) rs.push(c.value);      /* 5a.1: "both" = a split ring */
      }
      f.values = cs.map(function(c){ return c.value; });
      f.labels_en = len;
      if (anyAr) f.labels_ar = lar;
      if (q.pin) f.pin = q.pin;
      if (anyGl) f.glyphs = gl;
      if (af.length) f.allergy_friendly = af;
      if (rs.length) f.ring_split = rs;
    }
    fields[q.key] = f;
  }
  var schema = { fields: fields };
  /* the server caps the stored questions at 8 KB of Postgres's jsonb text, which writes
     ": " and ", " — count those spaces too, or a wordy set passes here and fails there */
  if (pgJsonBytes(schema) > 8192) return { err: "Q_TOO_BIG" };
  return { schema: schema };
}

function pgJsonBytes(v){
  var t = JSON.stringify(v).replace(/"(?:[^"\\]|\\.)*"|([:,])/g, function(m, sep){ return sep ? sep + " " : m; });
  return new TextEncoder().encode(t).length;
}

function drawQuestions(){ return ed.locked ? drawPreview() : drawBuilder(); }

/* Editable cards. Typing updates ed.qs in place (no re-render, so focus stays); adding,
   removing, moving or changing a type re-renders from ed.qs. */
function drawBuilder(){
  var host = el("qs");
  if (!ed.qs.length) { host.innerHTML = '<p class="help">' + esc(jcT("ed_q_none")) + '</p>'; return; }
  host.innerHTML = ed.qs.map(function(q, i){
    var types = ["enum", "bool", "text"].map(function(t){
      return '<option value="' + t + '"' + (q.type === t ? ' selected' : '') + '>' + esc(jcT("ed_q_t_" + t)) + '</option>';
    }).join("");
    var pins = ["", "ring", "glyph"].map(function(p){
      return '<option value="' + p + '"' + (q.pin === p ? ' selected' : '') + '>' + esc(jcT("ed_q_pin_" + (p || "none"))) + '</option>';
    }).join("");
    return '<div class="qcard" data-q="' + i + '">' +
      '<div class="qhead"><b>' + esc(jcFmt("ed_q_n", { n: i + 1 })) + '</b><span>' +
        (i > 0 ? '<button type="button" class="mini" data-qact="up" aria-label="' + esc(jcT("ed_q_up")) + '">↑</button>' : '') +
        (i < ed.qs.length - 1 ? '<button type="button" class="mini" data-qact="down" aria-label="' + esc(jcT("ed_q_down")) + '">↓</button>' : '') +
        '<button type="button" class="mini danger" data-qact="del">' + esc(jcT("ed_q_remove")) + '</button></span></div>' +
      '<label>' + esc(jcT("ed_q_label_en")) + '<input type="text" maxlength="200" data-q-label="en" dir="ltr"></label>' +
      '<label>' + esc(jcT("ed_q_label_ar")) + '<input type="text" maxlength="200" dir="rtl" data-q-label="ar"></label>' +
      '<div class="qrow"><label>' + esc(jcT("ed_q_type")) + '<select data-q-type>' + types + '</select></label>' +
        '<label class="check"><input type="checkbox" data-q-req' + (q.required ? ' checked' : '') + '> <span>' + esc(jcT("ed_q_req")) + '</span></label></div>' +
      (q.type === "enum"
        ? '<label>' + esc(jcT("ed_q_pin")) + '<select data-q-pin>' + pins + '</select></label>' +
          '<div class="choices"><span class="clabel">' + esc(jcT("ed_q_choices")) + '</span>' + q.choices.map(function(c, j){
            return '<div class="choice" data-c="' + j + '">' +
              (q.pin === "glyph" ? '<input type="text" class="glyph" maxlength="8" data-c-f="glyph" aria-label="' + esc(jcT("ed_q_glyph_in")) + '">' : '') +
              '<input type="text" maxlength="40" data-c-f="en" dir="ltr" placeholder="' + esc(jcT("ed_q_choice_en")) + '" aria-label="' + esc(jcT("ed_q_choice_en")) + '">' +
              '<input type="text" maxlength="40" dir="rtl" data-c-f="ar" placeholder="' + esc(jcT("ed_q_choice_ar")) + '" aria-label="' + esc(jcT("ed_q_choice_ar")) + '">' +
              (q.pin === "glyph" ? '<label class="check allergy" title="' + esc(jcT("ed_q_allergy")) + '"><input type="checkbox" data-c-allergy' +
                (c.allergy ? ' checked' : '') + ' aria-label="' + esc(jcT("ed_q_allergy")) + '"><span class="tealdot" aria-hidden="true"></span></label>' : '') +
              (q.pin === "ring" ? '<label class="check allergy" title="' + esc(jcT("ed_q_split")) + '"><input type="checkbox" data-c-split' +
                (c.split ? ' checked' : '') + ' aria-label="' + esc(jcT("ed_q_split")) + '"><span class="splitdot" aria-hidden="true"></span></label>' : '') +
              '<button type="button" class="mini" data-cact="del" aria-label="' + esc(jcT("ed_q_remove_choice")) + '">✕</button></div>';
          }).join("") +
          (q.pin === "glyph" ? '<p class="help">' + esc(jcT("ed_q_allergy_help")) + '</p>' : '') +
          (q.pin === "ring" ? '<p class="help">' + esc(jcT("ed_q_split_help")) + '</p>' : '') +
          '<button type="button" class="btn ghost small" data-qact="addc">' + esc(jcT("ed_q_add_choice")) + '</button></div>'
        : '') +
    '</div>';
  }).join("");
  /* values via .value / defaultValue — never through HTML */
  Array.prototype.forEach.call(host.querySelectorAll(".qcard"), function(card){
    var q = ed.qs[+card.dataset.q];
    var lab = card.querySelectorAll("[data-q-label]");
    lab[0].value = lab[0].defaultValue = q.label_en;
    lab[1].value = lab[1].defaultValue = q.label_ar;
    lab[0].addEventListener("input", function(){ q.label_en = lab[0].value; });
    lab[1].addEventListener("input", function(){ q.label_ar = lab[1].value; });
    card.querySelector("[data-q-req]").addEventListener("change", function(e){ q.required = e.target.checked; });
    card.querySelector("[data-q-type]").addEventListener("change", function(e){
      q.type = e.target.value;
      if (q.type !== "enum") q.pin = "";
      if (q.type === "enum" && q.choices.length < 2) while (q.choices.length < 2) q.choices.push(newChoice());
      drawBuilder();
    });
    var pin = card.querySelector("[data-q-pin]");
    if (pin) pin.addEventListener("change", function(){
      /* one question drives the ring, one the icon */
      var moved = false;
      if (pin.value) ed.qs.forEach(function(o){ if (o !== q && o.pin === pin.value) { o.pin = ""; moved = true; } });
      q.pin = pin.value;
      drawBuilder();
      if (moved) showOk(jcFmt("ed_q_pin_moved", { s: jcT("ed_q_pin_" + q.pin), n: ed.qs.indexOf(q) + 1 }));
    });
    Array.prototype.forEach.call(card.querySelectorAll(".choice"), function(row){
      var c = q.choices[+row.dataset.c];
      Array.prototype.forEach.call(row.querySelectorAll("[data-c-f]"), function(inp){
        inp.value = inp.defaultValue = c[inp.dataset.cF] || "";
        inp.addEventListener("input", function(){ c[inp.dataset.cF] = inp.value; });
      });
      var al = row.querySelector("[data-c-allergy]");
      if (al) al.addEventListener("change", function(){ c.allergy = al.checked; });
      var sp = row.querySelector("[data-c-split]");
      if (sp) sp.addEventListener("change", function(){ c.split = sp.checked; });
      row.querySelector('[data-cact="del"]').addEventListener("click", function(){
        q.choices.splice(+row.dataset.c, 1); drawBuilder();
      });
    });
    Array.prototype.forEach.call(card.querySelectorAll("[data-qact]"), function(b){
      b.addEventListener("click", function(){
        var i = +card.dataset.q, a = b.dataset.qact;
        if (a === "del") ed.qs.splice(i, 1);
        if (a === "up") ed.qs.splice(i - 1, 0, ed.qs.splice(i, 1)[0]);
        if (a === "down") ed.qs.splice(i + 1, 0, ed.qs.splice(i, 1)[0]);
        if (a === "addc") {
          if (q.choices.length >= 20) return showErr("Q_CHOICES_MAX");
          q.choices.push(newChoice());
        }
        drawBuilder();
      });
    });
  });
}

/* read-only: the questions as residents will see them (labels from the schema) */
function drawPreview(){
  var fields = ((ed.ev && ed.ev.payload_schema) || {}).fields || {};
  var keys = Object.keys(fields);
  el("qs").innerHTML = keys.length ? '<ol class="qlist">' + keys.map(function(k){
    var f = fields[k] || {};
    var lab = (ar() && f.label_ar) || f.label_en || k;
    var vals = f.type === "bool" ? [jcT("ev_yes"), jcT("ev_no")]
      : (f.values || []).map(function(v){
          var g = jcOwn(f.glyphs, v);
          return (g ? g + " " : "") + ((ar() && jcOwn(f.labels_ar, v)) || jcOwn(f.labels_en, v) || v);
        });
    var notes = [];
    if (f.required) notes.push(jcT("ed_q_required"));
    if (f.pin === "ring") notes.push(jcT("ed_q_ring"));
    if (f.pin === "glyph") notes.push(jcT("ed_q_glyph"));
    if (f.pin === "glyph" && Array.isArray(f.allergy_friendly) && f.allergy_friendly.length) notes.push(jcT("ed_q_allergy_note"));
    return '<li><b>' + esc(lab) + '</b>' + (notes.length ? ' <small>(' + esc(notes.join(" · ")) + ')</small>' : '') +
      (vals.length ? '<div class="qvals">' + vals.map(function(v){ return '<span>' + esc(v) + '</span>'; }).join("") + '</div>' : '') + '</li>';
  }).join("") + '</ol>' : '<p class="help">' + esc(jcT("ed_q_none")) + '</p>';
}

/* What publishing (or opening sign-ups) still needs — the server's rule, said up front (Zee,
   2026-11-05: it saved, and only Publish said something was missing). Draft saves stay allowed. */
function missingForPublish(){
  var miss = [];
  if (kindNow() === "venue") {
    if (!el("venue_name_en").value.trim()) miss.push({ id: "venue_name_en", label: jcT("ed_venue_name_en") });
    if (!ed.venue) miss.push({ id: "venuePinHelp", label: jcT("ed_venue_pin_label") });
  }
  return miss;
}
function markMissing(miss){
  Array.prototype.forEach.call(document.querySelectorAll("#form .missing"), function(n){ n.classList.remove("missing"); n.removeAttribute("aria-invalid"); });
  miss.forEach(function(m){ var n = el(m.id); if (n) { n.classList.add("missing"); n.setAttribute("aria-invalid", "true"); } });
}

/* R2b-2: the safety box as the server stores it: { v: {phone, meeting_en, meeting_ar} (blank = undefined) } or
   { err, at }. Arabic-Indic numerals become 0-9 and whitespace runs one space; the phone rule is the server's. */
function safetyFields(){
  function one(id){ var t = el(id).value.replace(/\s+/g, " ").trim(); return t === "" ? undefined : t; }
  /* a pasted number often carries invisible direction marks, dashes, brackets or dots: marks go, the
     separators become spaces (code review L1) — the server's rule itself is unchanged */
  var phone = one("safety_phone");
  if (phone) phone = phone.replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "").replace(/[-().]/g, " ")
                          .replace(/\s+/g, " ").trim() || undefined;
  if (phone) phone = phone.replace(/[\u0660-\u0669]/g, function(d){ return String(d.charCodeAt(0) - 0x660); })
                          .replace(/[\u06F0-\u06F9]/g, function(d){ return String(d.charCodeAt(0) - 0x6F0); });
  var v = { phone: phone, meeting_en: one("safety_meeting_en"), meeting_ar: one("safety_meeting_ar") };
  if (phone && typeof jcSafetyPhoneOk === "function" && !jcSafetyPhoneOk(phone)) return { err: "BAD_PHONE", at: "safety_phone" };
  if (el("f_safety").checked && !v.phone && !v.meeting_en && !v.meeting_ar) return { err: "SAFETY_EMPTY", at: "safety_phone" };
  return { v: v };
}

/* Only what changed goes to the server (premortem #1); a new event sends what's filled. */
function saveEvent(){
  var ev = ed.ev, orig = ev || {};
  var draft = !ev || ev.status === "draft";
  var f = {};
  var title_en = el("title_en").value.trim();
  markMissing(title_en ? [] : [{ id: "title_en" }]);
  if (!title_en) { el("title_en").focus(); return showErr("TITLE_REQUIRED"); }
  var miss = missingForPublish();
  var missText = miss.map(function(m){ return m.label; }).join(", ");
  markMissing(miss);
  if (miss.length) {
    if (draft || orig.coming_soon) {
      /* a draft (or a coming-soon event, T5.4) may be saved half-done — but never silently */
      if (!window.confirm(jcFmt(orig.coming_soon ? "ed_missing_confirm_soon" : "ed_missing_confirm", { list: missText }))) { el(miss[0].id).scrollIntoView({ block: "center" }); return showErr("MISSING_FOR_PUBLISH"); }
    } else {
      el(miss[0].id).scrollIntoView({ block: "center" });
      return showErr("NO_VENUE");                     /* a live event can't lose its place (server says so too) */
    }
  }
  /* R2a (F2): an open homes event keeps its date (drafts may save without one; Publish asks) */
  if (!draft && !orig.coming_soon && kindNow() !== "venue" && !el("starts_at").value) {
    markMissing([{ id: "starts_at" }]); el("starts_at").scrollIntoView({ block: "center" });
    return showErr("NO_DATE");
  }
  var slug = el("slug").value.trim();
  if (draft && !/^[a-z][a-z0-9-]{1,40}$/.test(slug)) return showErr("BAD_SLUG");
  function text(k){ var v = el(k).value.trim(); return v === "" ? null : v; }
  function put(k, v){
    var was = orig[k] === undefined || orig[k] === "" ? null : orig[k];
    if (!ev ? v !== null : JSON.stringify(v) !== JSON.stringify(was)) f[k] = v;
  }
  put("title_en", title_en);
  put("title_ar", text("title_ar"));
  if (draft) put("slug", slug);
  put("description_en", text("description_en"));
  put("description_ar", text("description_ar"));
  ["starts_at", "ends_at"].forEach(function(k){
    var v = fromLocalInput(el(k).value);
    var was = orig[k] ? new Date(orig[k]).toISOString() : null;
    if (!ev ? v !== null : v !== was) f[k] = v;
  });
  var s = fromLocalInput(el("starts_at").value), en = fromLocalInput(el("ends_at").value);
  /* <=, not <: picking a start moves an empty / earlier end onto it (followStart), so an untouched end equals the start (review M2) */
  if (s && en && new Date(en) <= new Date(s)) return showErr("BAD_DATES");
  /* features: the three switches, keeping any other flag an event already carries */
  var feats = Object.assign({}, orig.features || {});
  FEATURES.forEach(function(k){ if (el("f_" + k).checked) feats[k] = true; else delete feats[k]; });
  /* R2b-2: the safety box — its switch rides in features, its text in safety (the server checks + tidies both) */
  if (el("f_safety").checked) feats.safety = true; else delete feats.safety;
  if (JSON.stringify(feats) !== JSON.stringify(orig.features || {})) f.features = feats;
  var sf = safetyFields();
  if (sf.err) { el(sf.at).scrollIntoView({ block: "center" }); el(sf.at).focus(); return showErr(sf.err); }
  var sfWas = orig.safety || {};
  if (JSON.stringify(sf.v) !== JSON.stringify({ phone: sfWas.phone, meeting_en: sfWas.meeting_en, meeting_ar: sfWas.meeting_ar })) {
    f.safety = JSON.parse(JSON.stringify(sf.v));      /* blank (undefined) keys drop out */
  }
  /* T5.2 2c: kind + look; venue settings only for a one-place event (the server refuses
     them on a homes event, and switching to homes clears them there) */
  var kind = kindNow(), look = el("look").value;
  if (ev) {
    if (kind !== (orig.kind || "homes")) f.kind = kind;
    if (look !== (orig.look || "plain")) f.look = look;
  }
  else { if (kind !== "homes") f.kind = kind; if (look !== "plain") f.look = look; }   /* defaults aren't sent */
  if (kind === "venue") {
    put("venue_name_en", text("venue_name_en"));
    put("venue_name_ar", text("venue_name_ar"));
    put("venue_lat", ed.venue ? ed.venue.lat : null);
    put("venue_lng", ed.venue ? ed.venue.lng : null);
    if (el("capacity").validity.badInput) return showErr("BAD_CAPACITY");   /* "abc" reads as "" — not "no limit" */
    var capRaw = el("capacity").value.trim(), cap = null;
    if (capRaw) {
      cap = Number(capRaw);
      if (!(Number.isInteger(cap) && cap >= 1 && cap <= 5000)) return showErr("BAD_CAPACITY");
    }
    put("capacity", cap);
    var spots = el("spots").checked;
    if (ev ? spots !== !!orig.spots : spots) f.spots = spots;
  }
  /* compare in one canonical shape, so reopening and saving an untouched event sends nothing */
  if (!ed.locked) {
    var built = toSchema(ed.qs);
    if (built.err) return showErr(built.err);
    var was = toSchema(fromSchema(orig.payload_schema)).schema || { fields: {} };
    if (JSON.stringify(built.schema) !== JSON.stringify(was)) f.payload_schema = built.schema;
  }
  if (ev && !Object.keys(f).length) return showOk(jcT("adm_nothing"));
  /* R2a (D-M4): an open event whose dates change to "start, no end" */
  if (!draft && !orig.coming_soon && ("starts_at" in f || "ends_at" in f) && s && !en
      && !window.confirm(jcT("adm_no_end_warn"))) return;
  busy("save", true);
  var had = events.map(function(x){ return x.id; });
  rpc("jc_admin_event_save", { p_event: ev ? ev.id : null, p_fields: f }).then(function(list){
    events = list; ed = null;
    evFollow(ev ? ev.id : (list.filter(function(x){ return had.indexOf(x.id) < 0; })[0] || {}).id);
    show("home");
    showOk(miss.length ? jcFmt(orig.coming_soon ? "adm_saved_soon_missing" : "adm_saved_draft_missing", { list: missText })
      : jcT(draft ? "adm_saved_draft" : "adm_saved"));
  }, function(err){ busy("save", false); fail(err); });
}

function fbButton(){
  var b = el("fbOpen");
  if (!b || !fb) return;
  /* the row's second line only (OT-2 review): its title and chevron stay */
  var d = b.querySelector("small");
  if (d) d.textContent = fb.unread ? jcFmt("adm_fb_unread", { n: fb.unread }) : jcT("adm_row_fb_d");
  b.classList.toggle("hot", !!fb.unread);
}
function loadHome(){
  /* the count arrives after the page: update the button only — a redraw would wipe drafts (review) */
  if (owner) rpc("jc_feedback_list").then(function(d){ fb = d; fbButton(); }, function(){});
  return rpc("jc_admin_events_list").then(function(list){
    events = list;
    var ev = OPEN_EVENT && events.filter(function(x){ return x.id === OPEN_EVENT; })[0];
    OPEN_EVENT = null;                      /* once: Cancel / Save return to the list */
    if (ev) openEditor(ev); else show("home");
  },
    function(e){
      /* owner without an organizer code; a courts-only (R4b-1a) or pets-only (R5d-1) admin — no events list for any */
      if (e.code === "NOT_ADMIN" && (owner || has("bookings") || has("pets"))) { events = []; return show("home"); }
      if (e.code === "NOT_ADMIN") { scopes = []; adminEvents = []; show("lock"); showErr(e.code); } else { show("lock"); showErr(e.code); } });
}

/* MK-c: the four moderation actions in the log, in words (strings/mk.js) */
Object.assign(LOG_KEYS, { market_hide: "y", market_unhide: "y", market_remove: "y", market_dismiss: "y" });

/* ---------- R6c — The Community: Info pages (Organizer Tools → Community → Info) ----------
   Server (R6a): jc_admin_info_list / _save (the whole page every save; STALE when another admin saved since this one
   opened it) / _hide / _move. Pages are what residents see on The Community → Info: organisations only, never a
   resident's number or name (said on the screen). ci = { list | null, err, busy, ed } — ed is the open draft,
   kept as it is typed (a language switch or a row opening redraws the form from it, nothing typed is lost). */
var ci = null;
var CI_MAX_PAGES = 30, CI_MAX_ROWS = 40, CI_KINDS = ["call", "email", "dir", "link"];
var CI_FIELDS = ["title_en", "title_ar", "line_en", "line_ar", "body_en", "body_ar"];
LOG_KEYS.info_save = "y"; LOG_KEYS.info_hide = "y";   /* the admin log names them (R6a actions) */

function ciText(p, k){
  var a = p[k + "_ar"], e = p[k + "_en"];
  return ar() && typeof a === "string" && a.trim() ? a : (typeof e === "string" ? e : "");
}
function ciIsPage(p){ return hObj(p) && typeof p.id === "string" && typeof p.title_en === "string"; }
function ciLoad(){
  ci = ci || {};
  ci.err = null;
  return rpc("jc_admin_info_list").then(function(d){
    if (!ci) return;                                   /* left Info Pages meanwhile */
    ci.list = (Array.isArray(d) ? d : []).filter(ciIsPage);
    if (current === "infolist") VIEWS.infolist();
  }, function(e){
    if (e.code === "NOT_ADMIN") { ci = null; return fail(e); }
    if (!ci) return;
    ci.err = e.code || "UNKNOWN";
    if (current === "infolist") VIEWS.infolist();
  });
}
/* BAD_FIELDS carries the field's name in the Postgres error's detail (PostgREST: error.details) */
function ciErr(e){
  var f = e.code === "BAD_FIELDS" && hObj(e.detail) && typeof e.detail.details === "string" ? e.detail.details : null;
  if (f) {
    var k = /^(title|line|body)_(en|ar)$/.test(f) ? "adm_ci_" + f : f === "rows" ? "adm_ci_f_rows" : null;
    if (k) return jcSay("err", jcFmt("adm_ci_bad_field", { f: jcT(k) }));
  }
  jcShowErrFor("adm_ci_err_", e.code);
}

/* the list: every page, hidden ones too, in residents' order; one call per action */
function ciListView(){
  if (!has("community")) return show("home");
  jcBack(function(){ ci = null; show("home"); });
  ci = ci || {};
  var html = '<h1>' + esc(jcT("adm_ci_title")) + '</h1><p class="sub">' + esc(jcT("adm_ci_sub")) + '</p>' +
    (cfg && !jcModuleOn(cfg, "community") ? '<p class="notice" id="ciOff">' + esc(jcT("adm_ci_off")) + '</p>' : '') + msgBox();
  if (!ci.list) {
    el("view").innerHTML = html + (ci.err ? '<div class="row"><button class="btn ghost" type="button" id="ciRetry">' + esc(jcT("adm_ad_retry")) + '</button></div>'
                                          : '<p class="help">' + esc(jcT("working")) + '</p>');
    on("ciRetry", function(){ ci.err = null; VIEWS.infolist(); });
    if (ci.err) showErr(ci.err); else ciLoad();
    return;
  }
  var full = ci.list.length >= CI_MAX_PAGES, n = ci.list.length;
  el("view").innerHTML = html +
    '<div class="row"><button class="btn" type="button" id="ciAdd"' + (full || ci.busy ? ' disabled' : '') + '>' + esc(jcT("adm_ci_add")) + '</button></div>' +
    (full ? '<p class="help" id="ciFull">' + esc(jcFmt("adm_ci_full", { n: CI_MAX_PAGES })) + '</p>' : '') +
    (n ? '<ul class="bklist ci-pages" id="ciList">' + ci.list.map(function(p, i){
      var off = ci.busy ? ' disabled' : '';
      return '<li data-ci="' + esc(p.id) + '"><div class="head"><b dir="auto">' + esc(ciText(p, "title")) + '</b>' +
          (p.hidden ? ' <span class="chip" data-hidden>' + esc(jcT("adm_ci_hidden")) + '</span>' : '') +
          (p.recent === true ? ' <span class="chip" data-recent>' + esc(jcT("cm_updated")) + '</span>' : '') + '</div>' +
        (ciText(p, "line") ? '<div class="meta" dir="auto">' + esc(ciText(p, "line")) + '</div>' : '') +
        '<div class="meta">' + esc(jcFmt("adm_ci_saved", { d: hDate(p.updated_at) })) + '</div>' +
        '<div class="acts"><button class="mini" type="button" data-ciedit="' + esc(p.id) + '"' + off + '>' + esc(jcT("adm_ci_edit")) + '</button>' +
          (i > 0 ? '<button class="mini" type="button" data-ciup="' + esc(p.id) + '"' + off + '>' + esc(jcT("adm_ci_up")) + '</button>' : '') +
          (i < n - 1 ? '<button class="mini" type="button" data-cidown="' + esc(p.id) + '"' + off + '>' + esc(jcT("adm_ci_down")) + '</button>' : '') +
          '<button class="mini" type="button" data-cihide="' + esc(p.id) + '"' + off + '>' + esc(jcT(p.hidden ? "adm_ci_show" : "adm_ci_hide")) + '</button></div></li>';
    }).join("") + '</ul>' : '<p class="notice" id="ciNone">' + esc(jcT("adm_ci_none")) + '</p>');
  on("ciAdd", function(){ ciOpen(null); });
  function each(sel, fn){ Array.prototype.forEach.call(document.querySelectorAll(sel), function(b){ b.addEventListener("click", function(){ fn(b); }); }); }
  each("[data-ciedit]", function(b){ ciOpen(b.dataset.ciedit); });
  each("[data-ciup]", function(b){ ciMove(b.dataset.ciup, true); });
  each("[data-cidown]", function(b){ ciMove(b.dataset.cidown, false); });
  each("[data-cihide]", function(b){ ciHide(b.dataset.cihide, false); });
}
function ciFind(id){ return (ci && ci.list || []).filter(function(p){ return p.id === id; })[0] || null; }
function ciAct(name, args, done){
  if (ci.busy) return;
  var mine = ci;                                       /* Back clears ci: a late answer then changes nothing */
  ci.busy = true; VIEWS.infolist();
  rpc(name, args).then(function(d){
    if (ci !== mine) return;
    ci.busy = false;
    var say = done(d);                                 /* the list first, then its line (a redraw clears the line) */
    if (current !== "infolist") return;
    VIEWS.infolist();
    if (say) showOk(say);
  }, function(e){
    if (ci !== mine) return;
    ci.busy = false;
    if (e.code === "NOT_ADMIN") { ci = null; return fail(e); }
    if (current !== "infolist") return;
    VIEWS.infolist(); ciErr(e);
  });
}
function ciMove(id, up){
  ciAct("jc_admin_info_move", { p_id: id, p_up: up }, function(d){ ci.list = (Array.isArray(d) ? d : []).filter(ciIsPage); });
}
function ciHide(id, fromEditor){
  var p = ciFind(id);
  if (!p || ci.busy) return;
  var hide = !p.hidden;
  if (hide && !window.confirm(jcFmt("adm_ci_hide_q", { t: ciText(p, "title") }))) return;
  if (fromEditor) { ci.ed = null; show("infolist"); }   /* the danger zone: back to the list, which shows the call's result */
  ciAct("jc_admin_info_hide", { p_id: id, p_hidden: hide }, function(d){
    if (ciIsPage(d)) ci.list = ci.list.map(function(x){ return x.id === d.id ? d : x; });
    return jcT(hide ? "adm_ci_now_hidden" : "adm_ci_now_shown");
  });
}

/* ---------- the editor ---------- */
/* a stored row → the draft's shape: { name_en, name_ar, line_en, line_ar, btns: [slot 1, slot 2] }, each slot {k, v}
   (v: text, or {lat, lng}) or null. Slots stay where they are on screen; only the payload drops the empty ones. */
function ciRowDraft(r){
  var d = { name_en: "", name_ar: "", line_en: "", line_ar: "", btns: [null, null] };
  if (!hObj(r)) return d;
  ["name_en", "name_ar", "line_en", "line_ar"].forEach(function(k){ if (typeof r[k] === "string") d[k] = r[k]; });
  var n = 0;
  (Array.isArray(r.btns) ? r.btns : []).slice(0, 2).forEach(function(b){
    if (!hObj(b) || CI_KINDS.indexOf(b.k) < 0) return;
    d.btns[n++] = ({ k: b.k, v: b.k === "dir" ? (hObj(b.v) && jcHasPos(b.v) ? { lat: b.v.lat, lng: b.v.lng } : null) : (typeof b.v === "string" ? b.v : "") });
  });
  return d;
}
function ciOpen(id){
  var p = id ? ciFind(id) : null;
  if (id && !p) return;
  var f = {};
  CI_FIELDS.forEach(function(k){ f[k] = p && typeof p[k] === "string" ? p[k] : ""; });
  ci.ed = { id: p ? p.id : null, seen: p ? p.updated_at : null, f: f,
            rows: p && Array.isArray(p.rows) ? p.rows.map(ciRowDraft) : [], open: null, mark: false, busy: false, stale: false,
            hidden: !!(p && p.hidden) };
  show("infoedit");
  try { window.scrollTo(0, 0); } catch(e){}
}
function ciInput(id, label, val, max, dir, req){
  return '<label>' + (req ? '<span>' + esc(label) + REQ + '</span>' : esc(label)) +
    '<input type="text" id="' + id + '" maxlength="' + max + '" dir="' + dir + '" autocomplete="off"' + (req ? ' aria-required="true"' : '') +
    ' value="' + esc(val) + '"></label>';
}
function ciBtnSummary(b){
  var what = jcT("adm_ci_k_" + b.k);
  if (b.k === "dir") return what + " · " + jcT(b.v ? "adm_ci_pin_set" : "adm_ci_pin_none");
  return what + (b.v ? " · " + b.v : "");
}
function ciRowHtml(r, i){
  var ed = ci.ed, open = ed.open === i, n = ed.rows.length;
  var head = '<div class="head"><b dir="auto">' + esc(r.name_en || jcT("adm_ci_row_new")) + '</b></div>' +
    (r.line_en ? '<div class="meta" dir="auto">' + esc(r.line_en) + '</div>' : '') +
    r.btns.filter(Boolean).map(function(b){ return '<div class="meta" dir="auto">' + esc(jcFmt("adm_ci_btn_line", { b: ciBtnSummary(b) })) + '</div>'; }).join("");
  if (!open) return '<li data-cirow="' + i + '">' + head + '<div class="acts">' +
    '<button class="mini" type="button" data-rowedit="' + i + '">' + esc(jcT("adm_ci_edit")) + '</button>' +
    (i > 0 ? '<button class="mini" type="button" data-rowup="' + i + '">' + esc(jcT("adm_ci_up")) + '</button>' : '') +
    '<button class="mini danger" type="button" data-rowdel="' + i + '">' + esc(jcT("adm_ci_remove")) + '</button></div></li>';
  var slots = [0, 1].map(function(j){
    var b = r.btns[j] || { k: "", v: "" };
    return '<fieldset class="cibtn" data-slot="' + j + '"><legend id="ciBtnL' + j + '">' + esc(jcFmt("adm_ci_btn_n", { n: j + 1 })) + '</legend>' +
      '<select id="ciK' + j + '" aria-labelledby="ciBtnL' + j + '"><option value="">' + esc(jcT("adm_ci_k_none")) + '</option>' +
        CI_KINDS.map(function(k){ return '<option value="' + k + '"' + (b.k === k ? ' selected' : '') + '>' + esc(jcT("adm_ci_k_" + k)) + '</option>'; }).join("") + '</select>' +
      '<div data-for="text"' + (b.k && b.k !== "dir" ? '' : ' hidden') + '>' +
        ciInput("ciV" + j, jcT(b.k === "call" ? "adm_ci_v_call" : b.k === "email" ? "adm_ci_v_email" : "adm_ci_v_link"), b.k !== "dir" && typeof b.v === "string" ? b.v : "", b.k === "link" ? 300 : b.k === "email" ? 120 : 40, "ltr", true) + '</div>' +
      '<div data-for="dir"' + (b.k === "dir" ? '' : ' hidden') + '><p class="help" id="ciPinState' + j + '">' + esc(jcT(b.k === "dir" && b.v ? "adm_ci_pin_set" : "adm_ci_pin_none")) + '</p>' +
        '<button class="btn ghost small" type="button" data-cipin="' + j + '">' + esc(jcT("adm_ci_pin_open")) + '</button></div>' +
    '</fieldset>';
  }).join("");
  return '<li data-cirow="' + i + '" class="open">' +
    ciInput("ciRn_en", jcT("adm_ci_name_en"), r.name_en, 60, "ltr", true) +
    ciInput("ciRn_ar", jcT("adm_ci_name_ar"), r.name_ar, 60, "rtl") +
    ciInput("ciRl_en", jcT("adm_ci_rline_en"), r.line_en, 100, "ltr") +
    ciInput("ciRl_ar", jcT("adm_ci_rline_ar"), r.line_ar, 100, "rtl") + slots +
    '<div class="acts"><button class="btn ghost small" type="button" id="ciRowDone">' + esc(jcT("adm_ci_row_done")) + '</button>' +
      (i > 0 ? '<button class="mini" type="button" data-rowup="' + i + '">' + esc(jcT("adm_ci_up")) + '</button>' : '') +
      '<button class="mini danger" type="button" data-rowdel="' + i + '">' + esc(jcT("adm_ci_remove")) + '</button></div></li>';
}
/* what is on screen → the draft (every input event: a redraw never loses typing) */
function ciRead(){
  var ed = ci && ci.ed;
  if (!ed) return;
  CI_FIELDS.forEach(function(k){ var n = el("ci_" + k); if (n) ed.f[k] = n.value; });
  if (el("ciMark")) ed.mark = el("ciMark").checked;
  var r = ed.open !== null ? ed.rows[ed.open] : null;
  if (!r || !el("ciRn_en")) return;
  r.name_en = el("ciRn_en").value; r.name_ar = el("ciRn_ar").value; r.line_en = el("ciRl_en").value; r.line_ar = el("ciRl_ar").value;
  r.btns = [0, 1].map(function(j){
    var k = el("ciK" + j).value, old = r.btns[j] || {};
    if (!k) return null;
    return { k: k, v: k === "dir" ? (old.k === "dir" ? old.v : null) : (old.k === "dir" ? "" : el("ciV" + j).value) };
  });
}
function ciEditView(){
  var ed = ci && ci.ed;
  if (!ed || !has("community")) return show(ci ? "infolist" : "home");
  jcBack(function(){ if (ed.busy) return; ci.ed = null; show("infolist"); });
  var full = ed.rows.length >= CI_MAX_ROWS, f = ed.f;
  el("view").innerHTML =
    '<h1 dir="auto">' + esc(ed.id ? jcFmt("adm_ci_edit_t", { t: f.title_en || jcT("adm_ci_new") }) : jcT("adm_ci_new")) + '</h1>' +
    (ed.id ? '<p class="sub" id="ciLast">' + esc(jcFmt(ed.hidden ? "adm_ci_last_hidden" : "adm_ci_last", { d: hDate(ed.seen) })) + '</p>' : '') +
    '<form class="panel" id="ciForm" novalidate>' +
      '<p class="notice" id="ciPrivacy">' + esc(jcT("adm_ci_privacy")) + '</p>' +
      ciInput("ci_title_en", jcT("adm_ci_title_en"), f.title_en, 60, "ltr", true) +
      ciInput("ci_title_ar", jcT("adm_ci_title_ar"), f.title_ar, 60, "rtl") +
      ciInput("ci_line_en", jcT("adm_ci_line_en"), f.line_en, 100, "ltr") +
      ciInput("ci_line_ar", jcT("adm_ci_line_ar"), f.line_ar, 100, "rtl") +
      '<label>' + esc(jcT("adm_ci_body_en")) + '<textarea id="ci_body_en" maxlength="4000" dir="ltr"></textarea></label>' +
      '<div class="richpreview" id="ciPrevEn" dir="ltr" hidden></div>' +
      '<label>' + esc(jcT("adm_ci_body_ar")) + '<textarea id="ci_body_ar" maxlength="4000" dir="rtl"></textarea></label>' +
      '<div class="richpreview" id="ciPrevAr" dir="rtl" hidden></div>' +
      '<p class="help">' + esc(jcT("rich_help")) + '</p>' +
      '<fieldset><legend>' + esc(jcT("adm_ci_rows")) + '</legend><p class="help">' + esc(jcT("adm_ci_rows_help")) + '</p>' +
        (ed.rows.length ? '<ul class="bklist" id="ciRows">' + ed.rows.map(ciRowHtml).join("") + '</ul>' : '') +
        '<button class="btn ghost" type="button" id="ciRowAdd"' + (full ? ' disabled' : '') + '>' + esc(jcT("adm_ci_row_add")) + '</button>' +
        (full ? '<p class="help">' + esc(jcFmt("adm_ci_rows_full", { n: CI_MAX_ROWS })) + '</p>' : '') +
      '</fieldset>' +
      '<label class="check"><input type="checkbox" id="ciMark"' + (ed.mark ? ' checked' : '') + '> <span>' + esc(jcT("adm_ci_mark")) + '</span></label>' +
      msgBox() +
      (ed.stale ? '<div class="row"><button class="btn ghost" type="button" id="ciReload">' + esc(jcT("adm_ci_reload")) + '</button></div>' : '') +
      '<button class="btn" id="ciSave" type="submit"' + (ed.busy ? ' disabled' : '') + '>' + esc(jcT("adm_ci_save")) + '</button>' +
      '<button class="btn ghost" id="ciCancel" type="button">' + esc(jcT("ev_cancel")) + '</button>' +
    '</form>' +
    (ed.id ? '<div class="panel danger-zone" id="ciDanger"><p class="help">' + esc(jcT(ed.hidden ? "adm_ci_dz_hidden" : "adm_ci_dz")) + '</p>' +
      '<button class="btn ghost' + (ed.hidden ? '' : ' danger') + '" type="button" id="ciHidePage"' + (ed.busy ? ' disabled' : '') + '>' +
      esc(jcT(ed.hidden ? "adm_ci_show_page" : "adm_ci_hide_page")) + '</button></div>' : '');
  /* bodies through .value (and defaultValue: update.js's "mid-form" check sees real edits only) */
  ["body_en", "body_ar"].forEach(function(k){ el("ci_" + k).value = f[k]; el("ci_" + k).defaultValue = f[k]; });
  jcRichToolbar(el("ci_body_en"), el("ciPrevEn"));
  jcRichToolbar(el("ci_body_ar"), el("ciPrevAr"));
  var form = el("ciForm");
  form.addEventListener("input", ciRead);
  form.addEventListener("change", function(e){
    ciRead();
    var t = e.target;
    if (t && /^ciK[01]$/.test(t.id)) {                 /* the button's kind: only its own part changes (design.md D9) */
      var box = t.closest("fieldset");
      box.querySelector('[data-for="text"]').hidden = !t.value || t.value === "dir";
      box.querySelector('[data-for="dir"]').hidden = t.value !== "dir";
      var lab = box.querySelector('[data-for="text"] label > span');
      if (lab) lab.firstChild.textContent = jcT(t.value === "call" ? "adm_ci_v_call" : t.value === "email" ? "adm_ci_v_email" : "adm_ci_v_link");
      var inp = box.querySelector('[data-for="text"] input');
      if (inp) inp.maxLength = t.value === "link" ? 300 : t.value === "email" ? 120 : 40;
    }
  });
  form.addEventListener("submit", function(e){ e.preventDefault(); ciSave(); });
  on("ciCancel", function(){ if (ed.busy) return; ci.ed = null; show("infolist"); });
  on("ciHidePage", function(){ if (ed.busy) return; ciRead(); ciHide(ed.id, true); });
  on("ciReload", function(){ ci.ed = null; ci.list = null; show("infolist"); });
  on("ciRowAdd", function(){ ciRead(); if (ed.rows.length >= CI_MAX_ROWS) return; ed.rows.push(ciRowDraft(null)); ed.open = ed.rows.length - 1; VIEWS.infoedit(); if (el("ciRn_en")) el("ciRn_en").focus(); });
  on("ciRowDone", function(){ ciRead(); ed.open = null; VIEWS.infoedit(); });
  function each(sel, fn){ Array.prototype.forEach.call(document.querySelectorAll(sel), function(b){ b.addEventListener("click", function(){ ciRead(); fn(Number(b.dataset[Object.keys(b.dataset)[0]])); }); }); }
  each("[data-rowedit]", function(i){ ed.open = i; VIEWS.infoedit(); if (el("ciRn_en")) el("ciRn_en").focus(); });
  each("[data-rowup]", function(i){
    var r = ed.rows.splice(i, 1)[0]; ed.rows.splice(i - 1, 0, r);
    if (ed.open === i) ed.open = i - 1; else if (ed.open === i - 1) ed.open = i;
    VIEWS.infoedit();
  });
  each("[data-rowdel]", function(i){
    if (!window.confirm(jcFmt("adm_ci_remove_q", { t: ed.rows[i].name_en || jcT("adm_ci_row_new") }))) return;
    ed.rows.splice(i, 1);
    ed.open = ed.open === i ? null : ed.open !== null && ed.open > i ? ed.open - 1 : ed.open;
    VIEWS.infoedit();
  });
  each("[data-cipin]", function(j){ ed.pin = { row: ed.open, slot: j }; show("infopin"); });
}
/* Directions: set the spot on the shared pin map (as a court's or an event's place) */
function ciPinView(){
  var ed = ci && ci.ed;
  if (!ed || !ed.pin) return show(ed ? "infoedit" : "infolist");
  var r = ed.rows[ed.pin.row], b = r && r.btns[ed.pin.slot];
  jcBack(function(){ ed.pin = null; show("infoedit"); });
  el("view").innerHTML = '<h1 dir="auto">' + esc(jcFmt("adm_ci_pin_t", { t: (r && r.name_en) || jcT("adm_ci_row_new") })) + '</h1>' +
    '<div class="panel"><p class="help">' + esc(jcT("adm_ci_pin_help")) + '</p>' + pinMapHtml() + msgBox() +
    '<button class="btn" type="button" id="ciPinUse">' + esc(jcT("adm_ci_pin_use")) + '</button>' +
    '<button class="btn ghost" type="button" id="ciPinCancel">' + esc(jcT("ev_cancel")) + '</button></div>';
  vmap = initPinMap(b && b.k === "dir" && b.v ? [b.v.lat, b.v.lng] : null);
  on("ciPinCancel", function(){ ed.pin = null; show("infoedit"); });
  on("ciPinUse", function(){
    if (!vmap || !r) return;
    var c = centerOf(vmap);
    r.btns[ed.pin.slot] = { k: "dir", v: { lat: c.lat, lng: c.lng } };
    ed.pin = null; show("infoedit");
  });
}
/* the whole page, every save (the server clears what isn't sent) */
function ciPayload(ed){
  var page = {};
  CI_FIELDS.forEach(function(k){ page[k] = ed.f[k].trim(); });
  page.rows = ed.rows.map(function(r){
    var o = { name_en: r.name_en.trim() };
    ["name_ar", "line_en", "line_ar"].forEach(function(k){ if (r[k].trim()) o[k] = r[k].trim(); });
    var btns = r.btns.filter(function(b){ return !b ? false : b.k === "dir" ? !!b.v : typeof b.v === "string" && b.v.trim(); })
      .map(function(b){ return { k: b.k, v: b.k === "dir" ? { lat: b.v.lat, lng: b.v.lng } : b.v.trim() }; });
    if (btns.length) o.btns = btns;
    return o;
  });
  return page;
}
/* what the server would refuse anyway, said before the call, naming the box */
function ciCheck(ed){
  if (!ed.f.title_en.trim()) return { f: "ci_title_en", k: "adm_ci_need_title" };
  for (var i = 0; i < ed.rows.length; i++) {
    var r = ed.rows[i];
    if (!r.name_en.trim()) return { row: i, f: "ciRn_en", k: "adm_ci_need_name" };
    for (var j = 0; j < r.btns.length; j++) {
      var b = r.btns[j];
      if (!b) continue;
      if (b.k === "dir" ? !b.v : !(typeof b.v === "string" && b.v.trim())) return { row: i, f: b.k === "dir" ? null : "ciV" + j, k: b.k === "dir" ? "adm_ci_need_pin" : "adm_ci_need_value" };
    }
  }
  return null;
}
function ciSave(){
  var ed = ci && ci.ed;
  if (!ed || ed.busy) return;
  ciRead();
  var bad = ciCheck(ed);
  if (bad) {
    if (bad.row !== undefined) ed.open = bad.row;
    VIEWS.infoedit();
    jcSay("err", jcT(bad.k));
    if (bad.f && el(bad.f)) el(bad.f).focus();
    return;
  }
  ed.busy = true; ed.stale = false; VIEWS.infoedit();
  rpc("jc_admin_info_save", { p_id: ed.id, p_page: ciPayload(ed), p_seen: ed.seen, p_mark: !!ed.mark }).then(function(p){
    if (!ci || ci.ed !== ed) return;
    ci.ed = null;
    if (ciIsPage(p) && ci.list) ci.list = ci.list.some(function(x){ return x.id === p.id; })
      ? ci.list.map(function(x){ return x.id === p.id ? p : x; }) : ci.list.concat([p]);
    else ci.list = null;
    if (current !== "infoedit") return;
    show("infolist");
    showOk(jcT("adm_ci_saved_ok"));
  }, function(e){
    if (!ci || ci.ed !== ed) return;
    ed.busy = false;
    if (e.code === "NOT_ADMIN") { ci = null; return fail(e); }
    ed.stale = e.code === "STALE";
    if (current !== "infoedit") return;
    VIEWS.infoedit();
    ciErr(e);
  });
}

/* ---------- boot ---------- */
function paint(){
  jcFooter("../");
  var name = jcCommunityName(cfg, state && state.me && state.me.community);
  el("homeLink").textContent = name;
  el("langBtn").textContent = jcT("toggle_label");
  document.title = jcT("adm_title") + " — " + name;
  if (state && state.status === "member") jcTabBar("../", "admin", cfg);
}

/* === MET (Platform metrics, app part (MET-b)) additions === */
/* A4: the platform owner's row in Organizer Tools (community tab), after Feedback Inbox. It opens metrics/, a page of
   its own (contract row 11). A community admin who is not the owner never gets the row; the page checks again. */
var admCommunityHtmlBeforeMet = admCommunityHtml;
admCommunityHtml = function(){
  var html = admCommunityHtmlBeforeMet();
  if (!owner) return html;
  var last = '<li><button class="setrow" type="button" id="accessOpen"';
  return html.replace(last, setRow("metOpen", jcT("met_open"), jcT("met_row_d")) + last);
};
ADM_TABS.forEach(function(t){ if (t.key === "community") t.html = admCommunityHtml; });   /* the table kept the old function */
document.addEventListener("click", function(e){
  if (e.target && e.target.closest && e.target.closest("#metOpen")) location.href = "metrics/";
});
/* === end MET === */

el("langBtn").addEventListener("click", function(){
  jcSetLang(ar() ? "en" : "ar");
  paint();
  if (current === "editor") return drawQuestions();   /* never throw away the form */
  if (current === "accept") return acceptView(GRANT);   /* same link, other language */
  if (current === "invite") return inviteView();
  if (current === "court" && ctEd) { ctEd.draft = courtForm(); return show("court"); }   /* never throw away the form */
  if (current === "petadmin" && pv) return show("petadmin");   /* drafts live in pv as they're typed */
  if (current === "courtday" && cd) { cd.draft = cdDraft(); return show("courtday"); }   /* same day, same open form */
  if (current === "admins" && ad) return VIEWS.admins();   /* keeps a just-made invite link on screen */
  if (current === "names") { mnDraft = mnRead(); return VIEWS.names(); }   /* never throw away a half-typed name */
  /* keep what's half-done: the banner draft, an open note / spot, where the pin map was moved */
  var keep = Array.prototype.map.call(document.querySelectorAll("#bannerText, [data-form] [data-in]"), function(n){ return n.value; });
  var view = vmap ? { c: vmap.getCenter(), z: vmap.getZoom() } : null;
  if (current) show(current);
  Array.prototype.forEach.call(document.querySelectorAll("#bannerText, [data-form] [data-in]"), function(n, i){
    if (keep[i] != null) n.value = keep[i];
  });
  if (view && vmap) vmap.setView(view.c, view.z);
});

jcSetLang(jcLang());
paint();
jcHit("admin");
jcState().then(function(s){
  if (TO_CATS) return;                     /* on its way to the Cats page: no second redirect, nothing drawn */
  state = s;
  /* a grant link survives sign-in / joining in this tab's storage (EAL): the way back never carries the token */
  var back = "../admin/";
  if (s.status === "signed_out") { location.replace("../account/?next=" + encodeURIComponent(back)); return; }
  if (s.status === "not_member") { location.replace("../account/?view=join&next=" + encodeURIComponent(back)); return; }
  scopes = s.me.admin_scopes || [];
  adminEvents = s.me.admin_events || [];
  owner = !!s.me.is_owner;
  return jcAnon("jc_config_get", { p_community: s.me.community }).catch(function(){ return null; }).then(function(c){
    cfg = c;
    paint();
    if (GRANT) return acceptView(GRANT);
    if (INVITE) return inviteView();
    if (canEnter()) return loadHome();
    show("lock");
  });
}, function(e){
  el("view").innerHTML = msgBox();
  showErr(e.code || "UNKNOWN");
});
