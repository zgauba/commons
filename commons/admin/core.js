/* admin/core.js: shared state, URL params, helpers, App health, Organizer Tools home panels (one file: ADM_TABS names the home panel builders; courts and pets are looked up when drawn, as they sit in later files). Part of the admin.js split (ADS, 2026-12-18); plain script, loaded in order by index.html. */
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
/* FBR: ?open=requests (the Cats page's link for coordinators) opens Organizer Tools → Requests */
var OPEN_REQUESTS = new URLSearchParams(location.search).get("open") === "requests";
/* LAD: ?open=admins (My Home's last-admin warning) opens Organizer Tools → Admins, for a community admin */
var OPEN_ADMINS = new URLSearchParams(location.search).get("open") === "admins";
/* NTF-c: ?open=health (the organizers' notifications) opens App Health, for a community admin */
var OPEN_HEALTH = new URLSearchParams(location.search).get("open") === "health";
/* NTF-d: ?open=households (someone asks to join a full home) opens Households, where the request waits; same rule */
var OPEN_HOUSEHOLDS = new URLSearchParams(location.search).get("open") === "households";
/* RB3-j: ?open=modules (a switched-off section's page) opens Modules; same rule */
var OPEN_MODULES = new URLSearchParams(location.search).get("open") === "modules";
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
var rq = null;            /* FBR jc_feedback_area_list: { areas, open, items } — this person's sections' requests */
var pl = null;            /* CMP-d Places: see places.js */
var resolving = false;    /* a Mark Resolved is in flight */
/* the organizer home's sub-menu (?tab=); which tabs a person sees: adminTabs() */
var admTab = new URLSearchParams(location.search).get("tab") || "events";
var bannerDraft = null;   /* the banner text being typed when the person switched tabs */
/* ONE entry per tab (R3c; R4 coordination C5): key = the ?tab= value and strings adm_tab_<key>;
   show = who sees it; html = its panel. Wiring stays in VIEWS.home (on() skips ids that aren't drawn).
   A new tab (R4b-1 Courts) is one more entry here + its adm_tab_ strings. */
var ADM_TABS = [
  { key: "events",    show: function(){ return isOrganizer() || isEventAdmin(); }, html: admEventsHtml },
  { key: "courts",    show: isCourtsAdmin, html: function(){ return admCourtsHtml(); } },
  { key: "pets",      show: isPetsAdmin, html: function(){ return admPetsHtml(); } },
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
     home say it's done for the night; nothing runs out, so no supply level or neighbour reports. */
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
      glyphs: { warm: "💡", colour: "🌈", music: "🎸" } },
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
/* FBR: the sections whose admins read requests (Bookings, Events, The Community, Cats); Cats coordinators get in for Requests */
function isAreaAdmin(){ return ["bookings", "events", "community", "cats"].some(has); }
function canEnter(){ return isOrganizer() || isEventAdmin() || owner || has("bookings") || has("pets") || has("cats"); }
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
  rq = null;                                                                     /* FBR */
  pl = null;                                                                     /* CMP-d */
  rpc("jc_me_get").then(function(me){
    scopes = me.admin_scopes || []; adminEvents = me.admin_events || []; owner = !!me.is_owner;
    if (!canEnter()) { show("lock"); return showErr("NOT_ADMIN"); }
    return loadHome().then(function(){ if (!owner || isOrganizer() || isEventAdmin()) showErr("NOT_ADMIN"); });
  }, function(){ scopes = []; adminEvents = []; show("lock"); showErr("NOT_ADMIN"); });
}

/* the "?": a screen (on home, a tab) → its key in JC_HELP_PAGE; anything else opens the Organizers page */
var ADM_HELP = { lock: "adminlock", access: "adminlock", templates: "orgnew", editor: "orgnew", signups: "orgsignups", pinmove: "orgsignups",
  admins: "orgadmins", households: "orghomes", hhpin: "orghomes", adminlog: "orglog", codes: "orgcodes", health: "orghealth",
  names: "orgnames", modules: "orgmodules", infolist: "orginfo", infoedit: "orginfo", infopin: "orginfo",
  places: "orgplaces", placeedit: "orgplaces", placepin: "orgplaces", placecourt: "orgplaces", placeimport: "orgplaces",
  requests: "orgrequests", feedback: "orgfeedback" };
var ADM_TAB_HELP = { events: "orgevents", community: "orgcommunity", banner: "orgbanner" };
function admHelpKey(name){ return (name === "home" ? ADM_TAB_HELP[admTab] : ADM_HELP[name]) || "admin"; }

function show(name){
  current = name;
  newCode = null;         /* only rotate() draws the code, once (review PR #26) */
  newLink = null;         /* same for a grant link */
  adLinks = {}; adSent = {}; adErr = null;   /* and admin invite links (leaving the Admins screen) */
  if (vmap) { jcMapRemove(vmap); vmap = null; }
  /* back, in the top bar: sign-ups → the events list; pin move → the sign-ups */
  jcBack(name === "signups" ? leaveSignups
       : name === "pinmove" ? function(){ pm = null; show("signups"); }
       : name === "feedback" || name === "requests" || name === "health" || name === "households" || name === "admins" || name === "codes" || name === "access" || name === "petsgroup" || name === "modules"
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
  var refocus = jcFocusKeep();
  VIEWS[name]();
  jcHelp(admHelpKey(current));   /* after the view: home may have picked another tab, and a view may have sent us elsewhere */
  refocus();
}

/* ---------- App health (T5.2 PR 6) ---------- */
var HEALTH_ICON = { ok: "✅", warn: "⚠️", bad: "❌", unknown: "?", info: "📊" };
/* known keys → string key (jcOwn: own string values only) */
var NOTICE_KINDS = { departure: "y", pin_flag: "y", over_cap: "y", event_ended: "y", autoclose_failed: "y", moderation_spike: "y", push_failed: "y" };
/* R2a (D2): event notices name the event, not a home */
var EVENT_NOTICES = { event_ended: "y", autoclose_failed: "y", push_failed: "y" };
function noticeHead(n){
  if (n.kind === "moderation_spike") return jcT("adm_h_n_mod_head");       /* soft archive: community-wide, no home */
  if (!jcOwn(EVENT_NOTICES, n.kind)) return noticeHome(n.home);
  var d = hObj(n.detail) || {};
  /* NTF-a: a notification that couldn't be queued names its section, not "an event"; NTF-c: every section, and the two
     groups that aren't one */
  if (n.kind === "push_failed") {
    var g = { booking: "bookings", pet: "pets", parcel: "community", market: "marketplace", borrow: "borrow", cat: "cats" };
    var pre = String(d.kind || "").split("_")[0], mod = jcOwn(g, pre);
    if (mod) return jcModName(mod);
    if (pre === "home" || pre === "admin") return jcT(pre === "home" ? "wp_mod_home" : "mh_organizer");
  }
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
  return Promise.all([settle(rpc("jc_admin_report")), settle(rpc("jc_admin_notices_list")), owner ? settle(rpc("jc_digest_health")) : {}]).then(function(x){
    var denied = [x[0].e, x[1].e].filter(function(e){ return e && e.code === "NOT_ADMIN"; })[0];
    if (denied) return fail(denied);
    var rep = x[0].d && typeof x[0].d === "object" && !Array.isArray(x[0].d) ? x[0].d : null;
    health = { report: rep, reportErr: x[0].e ? (x[0].e.code || "UNKNOWN") : rep ? null : "UNKNOWN",
               /* well-formed rows only (a null row would throw while drawing — H4 / H8) */
               notices: Array.isArray(x[1].d) ? x[1].d.filter(function(n){ return hObj(n) && Number.isSafeInteger(n.id); }) : null, noticesErr: x[1].e ? (x[1].e.code || "UNKNOWN") : Array.isArray(x[1].d) ? null : "UNKNOWN",
               dig: owner ? { d: x[2].d || null } : null,   /* DIG-c3 */
               at: new Date() };
    if (current === "health") VIEWS.health();
  }).catch(function(){
    health = { report: null, reportErr: "UNKNOWN", notices: null, noticesErr: "UNKNOWN", dig: owner ? { d: null } : null, at: new Date() };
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
  /* first run: the line keeps the 12px stack gap from New Event (nothing touches) */
  if (!events.length) return '<div class="jcstack">' + head + (isOrganizer() ? jcEmptyHtml("admEvNone", "frm_adm_ev", { b: "adm_new" }) : jcEmptyHtml("admEvNone", "frm_adm_ev_ro")) + '</div>';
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
    plRow(),                                                       /* CMP-d */
    setRow("codesOpen", jcT("adm_codes"), jcT("adm_row_codes_d")));
  if (isAreaAdmin()) rows.push(setRow("rqOpen", jcT("fbr_rq_title"),            /* FBR: the open count lands later (rqButton) */
    rq && rq.open ? jcFmt("fbr_rq_open", { n: rq.open }) : jcT("fbr_rq_row_d"), !!(rq && rq.open)));
  if (owner) rows.push(setRow("fbOpen", jcT("adm_fb_title"),
    fb && fb.unread ? jcFmt("adm_fb_unread", { n: fb.unread }) : jcT("adm_row_fb_d"), !!(fb && fb.unread)));
  if (owner) rows.push(setRow("metOpen", jcT("met_open"), jcT("met_row_d")));              /* MET */
  rows.push(setRow("accessOpen", jcT("adm_access"), jcT(scopes.length ? "adm_row_access_d" : "adm_row_access_d_add")));
  return '<ul class="setrows">' + rows.join("") + '</ul>';
}
