// HCR (docs/plans/HCR-contract.md rows 1, 2, 5, 10): the help-copy fixes, one entry per finding, place and language:
// what must be gone, what must be there, the order of steps, and the app labels a string quotes. Used by
// hlp-help.spec.js "HCR row 1 …" and hlf-help.spec.js. Also runs by itself against any copy of commons/, no browser:
//   node tests/e2e/specs/hcr-rows.js <path to a commons folder>
//
// SHARED_APPLIED: the "shared" entries are edits to protected files (docs/plans/HCR-shared-changes.md) waiting for
// Zeeshan. While it is false each of those strings must still be exactly today's text (WAITING, below), so any edit to
// one turns the suite red until all are applied and this is switched to true; then every one of them must pass. Nothing is skipped either way.
const path = require("path");
const { loadStrings, loadHelp } = require("./strings-load");

const SHARED_APPLIED = false;

const ROWS = [];
// place: ["page", "section"] in Help, or "string_key". checks: { en: {...}, ar: {...} } with gone / now / order / labels
function add(id, half, place, checks) {
  for (const lang of ["en", "ar"]) if (checks[lang]) ROWS.push(Object.assign({ id, half, place, lang }, checks[lang]));
}
const help = (id, page, section, en, ar) => add(id, "help", [page, section], { en, ar });
const pack = (id, key, en, ar) => add(id, "pack", key, { en, ar });
const shared = (id, key, en, ar) => add(id, "shared", key, { en, ar });

// ---------- wrong ----------
help("HCR-01", "events", "sign-up", { gone: ["everyone signed up"], now: ["everyone in your community can see it"],
    order: ["Answer the organizers' questions", "Everyone in your community who opens the event can see your answers", "optional note", "neither your answers nor your note, only how many households"] },
  { gone: ["كل المسجّلين"], now: ["يراها كل أعضاء مجتمعك"],
    order: ["أجب عن أسئلة المنظّمين", "يرى إجاباتك كل من يفتح الفعالية في مجتمعك", "ملاحظة اختيارية", "لا يرى الجيران إجاباتك ولا ملاحظتك، بل عدد المنازل الحاضرة فقط"] });
help("HCR-01", "privacy", "neighbours",
  { gone: ["everyone signed up", "to everyone who looks at that event"], now: ["your answers and your optional note to everyone in your community", "only how many households are coming"] },
  { gone: ["كل المسجّلين", "لكل من يطّلع على الفعالية"], now: ["وإجاباتك وملاحظتك الاختيارية لكل من يفتح الفعالية في مجتمعك", "عدد المنازل الحاضرة فقط"] });
shared("HCR-01", "ev_note_help", { gone: ["Everyone signed up"], now: ["Everyone in your community can see it"] },
  { gone: ["جميع المشاركين"], now: ["يراها كل أعضاء مجتمعك"] });

help("HCR-02", "organizers/events", "close", { gone: ["Nothing is deleted"], now: ["Answers and notes are cleared 30 days later"] },
  { gone: ["لا يُحذف شيء"], now: ["تُمسح الإجابات والملاحظات بعد 30 يوماً"] });
shared("HCR-02", "adm_close_help", { gone: ["nothing is deleted"], now: ["Answers and notes are cleared after 30 days"], labels: ["adm_ev_past"] },
  { gone: ["ولا يُحذف شيء"], now: ["تُمسح الإجابات والملاحظات بعد 30 يوماً"], labels: ["adm_ev_past"] });

help("HCR-03", "getting-started", "pin-home", { gone: ["My home will show on the community map", "{{cns_home_ack}}"] },
  { gone: ["سيظهر منزلي على خريطة المجتمع", "{{cns_home_ack}}"] });
help("HCR-03", "getting-started", "claim-home", { gone: ["nothing else"], now: ["{{cns_home_ack}}", "On the community map, neighbours see your house number"], order: ["{{claim_title}}", "{{cns_home_ack}}", "{{claim_continue}}"] },
  { gone: ["لا شيء غيره"], now: ["{{cns_home_ack}}", "على خريطة المجتمع، يرى الجيران رقم منزلك"], order: ["{{claim_title}}", "{{cns_home_ack}}", "{{claim_continue}}"] });

help("HCR-04", "events", "sign-up",
  { gone: ["home's name to sign up"], order: ["{{ev_tab_signup}}", "Tap the button with your home's name", "Answer the organizers' questions", "optional note", "{{ev_save}}"] },
  { gone: ["اسم منزلك للتسجيل"], order: ["{{ev_tab_signup}}", "اضغط الزر الذي يحمل اسم منزلك", "أجب عن أسئلة المنظّمين", "ملاحظة اختيارية", "{{ev_save}}"] });

help("HCR-05", "events", "sign-up", { gone: ["must be claimed and pinned on the map first"], now: ["where homes are the stops"] },
  { gone: ["مسجلاً ومثبتاً على الخريطة أولاً"], now: ["التي تكون المنازل محطاتها"] });
help("HCR-05", "events", "map", { now: ["An event in one place shows only that place and how many households", "{{ev_tab_list}}"] },
  { now: ["الفعالية في مكان واحد تعرض ذلك المكان وعدد المنازل", "{{ev_tab_list}}"] });

help("HCR-06", "organizers", "get-access", { gone: ["Tap {{adm_ad_add_title}}"], order: ["{{adm_ad_add_title}}", "the email they sign in with", "{{adm_ad_add_find}}", "Tick the roles", "{{adm_ad_add_give}}"] },
  { gone: ["اضغط {{adm_ad_add_title}}"], order: ["{{adm_ad_add_title}}", "البريد الذي يسجّل به الدخول", "{{adm_ad_add_find}}", "ضع علامة على الأدوار", "{{adm_ad_add_give}}"] });

help("HCR-07", "home", "my-home", { now: ["only while you are the one member of the home"] }, { now: ["ما دمت العضو الوحيد في المنزل"] });

help("HCR-09", "home", "commons-home", { gone: ["A booking coming up, a missing pet nearby"], now: ["the sections your community has switched on, such as sign-ups that opened"] },
  { gone: ["حجزاً قادماً وحيواناً مفقوداً"], now: ["جديد الأقسام التي فعّلها مجتمعك"] });
pack("HCR-09", "hv2_fy_empty_m", { gone: ["booking", "pets"], now: ["Event sign-ups and other news for your home"] },
  { gone: ["وحجزك", "المفقودة"], now: ["فتح التسجيل في الفعاليات وكل جديد يخص منزلك"] });

help("HCR-10", "home", "commons-home", { gone: ["a tile for each section"],
  now: ["always has a tile for {{ev_title}}, {{module_bookings}}, {{module_pets}} and {{module_community}}", "{{coming_soon}}", "Other sections get a tile only once they are switched on"] },
  { gone: ["بطاقة لكل قسم"],
    now: ["دائماً بطاقات {{ev_title}} و{{module_bookings}} و{{module_pets}} و{{module_community}}", "{{coming_soon}}", "فلا تظهر بطاقاتها إلا بعد تفعيلها"] });
help("HCR-10", "organizers/community", "modules", { gone: ["Residents see only the sections that are on"], now: ["Residents can open only the sections that are on", "{{coming_soon}}"] },
  { gone: ["يرى السكان الأقسام المفعّلة فقط"], now: ["لا يفتح السكان إلا الأقسام المشغّلة", "{{coming_soon}}"] });
shared("HCR-10", "adm_md_sub", { gone: ["Residents see only"], now: ["Residents can open only the sections that are on"], labels: ["coming_soon"] },
  { gone: ["يرى السكان الأقسام المشغّلة فقط"], now: ["لا يفتح السكان إلا الأقسام المشغّلة"], labels: ["coming_soon"] });
shared("HCR-10", "adm_md_off_q", { gone: ["won't see it"], now: ["can't open it"] }, { gone: ["لن يراه السكان"], now: ["لن يتمكن السكان من فتحه"] });

shared("HCR-11", "acct_no_home", { gone: ["next update"], now: ["claim your home."] }, { gone: ["التحديث القادم"], now: ["سجّل منزلك."] });

help("HCR-12", "organizers/community", "feedback", { gone: ["so you can follow up"], now: ["Only the person who runs Commons sees this", "{{fbr_rq_title}}"] },
  { gone: ["لتتمكن من المتابعة"], now: ["لا يرى هذا إلا من يدير كومنز", "{{fbr_rq_title}}"] });
help("HCR-13", "organizers", "levels", { gone: ["button in Settings"], now: ["{{mh_tab_app}} → {{set_title}}"] },
  { gone: ["من الإعدادات"], now: ["{{mh_tab_app}} ← {{set_title}}"] });
help("HCR-14", "organizers/community", "info-pages", { gone: ["{{adm_ci_hidden}}"], now: ["{{adm_ci_hide}}", "{{adm_ci_show}}"] },
  { gone: ["{{adm_ci_hidden}}"], now: ["{{adm_ci_hide}}", "{{adm_ci_show}}"] });
help("HCR-15", "notifications", "for-you", { gone: ["The card stays there until you tap {{inb_seen}}."], now: ["until it no longer applies"] },
  { gone: ["تبقى البطاقة هناك حتى تضغط {{inb_seen}}."], now: ["حتى ينتهي سببها"] });
help("HCR-16", "events", "sign-up", { gone: ["before the event ends"], now: ["You can sign up again while sign-ups are open"] },
  { gone: ["قبل انتهاء الفعالية"], now: ["ما دام التسجيل مفتوحاً"] });
help("HCR-16", "organizers", "s-remove-signup", { gone: ["before the event ends"], now: ["while sign-ups are open"] },
  { gone: ["قبل انتهاء الفعالية"], now: ["ما دام التسجيل مفتوحاً"] });

help("HCR-17", "organizers", "s-member-left", { gone: ["a household left"], now: ["when someone leaves a home"] },
  { gone: ["أسرة غادرت"], now: ["عندما يغادر أحد منزلاً"] });
help("HCR-17", "organizers/community", "health", { gone: ["A household left"], now: ["Someone left a home"] },
  { gone: ["أسرة غادرت"], now: ["غادر أحد منزلاً"] });
shared("HCR-17", "adm_h_n_departure", { gone: ["A household left"], now: ["Someone left this home"] },
  { gone: ["غادرت أسرة"], now: ["غادر أحد الأعضاء هذا المنزل"] });

pack("HCR-18", "frm_adm_ev_ro", { gone: ["here. A community admin creates"], now: ["An event organizer or a community admin creates them"] },
  { gone: ["ينشئها مشرف المجتمع"], now: ["ينشئها منظّم فعاليات أو مشرف مجتمع"] });
shared("HCR-18", "adm_publish_note", { gone: ["A community admin publishes it."], now: ["An event organizer or a community admin publishes it"] },
  { gone: ["ينشرها مشرف المجتمع"], now: ["ينشرها منظّم فعاليات أو مشرف مجتمع"] });

// Arabic only: Organizer Tools by its real name
const OLD_AR = "أدوات المنظّم";
for (const [page, section] of [["home", "commons-home"], ["home", "app"], ["home", "bottom-bar"], ["organizers", "levels"],
  ["organizers", "get-access"], ["organizers", "s-member-left"], ["organizers", "s-helper"], ["organizers", "s-locked"],
  ["organizers/events", "new-event"], ["organizers/community", "requests"]])
  help("HCR-19", page, section, null, { gone: [OLD_AR], now: ["{{adm_title}}"] });
for (const key of ["fbr_ca_requests", "frm_log"]) pack("HCR-19", key, null, { gone: [OLD_AR], labels: ["adm_title"] });
shared("HCR-19", "adm_h_n_autoclose_failed", null, { gone: [OLD_AR], labels: ["adm_title", "adm_tab_events"] });

help("HCR-20", "organizers/events", "close", null, { gone: ["الماضية"], now: ["{{adm_ev_past}}"] });
help("HCR-20", "notifications", "for-you", null, { gone: ["لك والإشعارات"], now: ["{{hv2_fy}} والإشعارات"] });
pack("HCR-20", "ntb_denied_1_ios", null, { gone: ["كومنز"], now: ["← Commons"] });      // the installed app's name (manifest)
pack("HCR-20", "adm_ci_off", null, { gone: ["في الأقسام"], labels: ["adm_md_title"] });

// ---------- missing ----------
help("HCR-21", "home", "household", { now: ["also needs the community code"], order: ["Signs in or joins", "community code", "{{cns_home_ack}}", "{{invite_yes}}"] },
  { now: ["أيضاً إلى رمز المجتمع"], order: ["يسجّل الدخول أو ينضم", "رمز المجتمع", "{{cns_home_ack}}", "{{invite_yes}}"] });
help("HCR-22", "organizers/events", "sign-ups", { gone: ["the unit numbers, answers and notes"], now: ["map locations", "sign-up times", "homes that withdrew"] },
  { gone: ["أرقام الوحدات والإجابات والملاحظات."], now: ["ومواقعها", "وأوقات التسجيل", "المنازل المنسحبة"] });
help("HCR-22", "privacy", "organizers", { gone: ["unit numbers, answers and notes"], now: ["map locations", "sign-up times"] },
  { gone: ["أرقام الوحدات والإجابات والملاحظات."], now: ["ومواقعها", "وأوقات التسجيل"] });
shared("HCR-22", "adm_csv_help", { gone: ["unit numbers, answers and notes"], now: ["map locations", "sign-up times", "homes that withdrew"] },
  { gone: ["أرقام الوحدات والإجابات والملاحظات."], now: ["ومواقعها على الخريطة", "وأوقات التسجيل", "المنازل المنسحبة"] });
help("HCR-23", "organizers", "s-wrong-pin", { gone: ["The pin changes for that event only"], now: ["{{adm_pm_event}}", "{{adm_pm_home}}", "{{adm_hh_pin_set}}"] },
  { gone: ["يتغير الدبوس لتلك الفعالية فقط"], now: ["{{adm_pm_event}}", "{{adm_pm_home}}", "{{adm_hh_pin_set}}"] });
help("HCR-23", "organizers/events", "sign-ups", { gone: ["{{adm_su_move_pin}} for this event."], now: ["for this event or everywhere"] },
  { gone: ["{{adm_su_move_pin}} لهذه الفعالية."], now: ["لهذه الفعالية أو في كل مكان"] });
help("HCR-24", "events", "reports", { now: ["only if the organizers turned it on, from 2 hours before the start until the event ends"] },
  { now: ["فقط إذا فعّله المنظّمون، من ساعتين قبل البداية حتى نهاية الفعالية"] });
help("HCR-25", "events", "event-night", { now: ["From 2 hours before the start", "{{ev_live_on_treats}}", "{{ev_live_off_treats}}"] },
  { now: ["من ساعتين قبل البداية", "{{ev_live_on_treats}}", "{{ev_live_off_treats}}"] });
help("HCR-25", "organizers", "s-out-of-treats", { now: ["{{adm_su_mark_open_treats}}", "only if the event has the switch on, from 2 hours before the start"] },
  { now: ["{{adm_su_mark_open_treats}}", "فقط إذا كان المفتاح مفعّلاً في الفعالية، من ساعتين قبل البداية"] });
help("HCR-25", "organizers/events", "event-night", { now: ["from 2 hours before the start"] }, { now: ["من ساعتين قبل البداية"] });
help("HCR-26", "organizers/events", "new-event", { now: ["{{ed_features}}", "{{ed_safety}}", "{{ed_capacity}}", "numbered spots"] },
  { now: ["{{ed_features}}", "{{ed_safety}}", "{{ed_capacity}}", "أماكن مرقّمة"] });
help("HCR-27", "organizers", "s-helper", { now: ["Only a community admin can do this"] }, { now: ["لا يستطيع ذلك إلا مشرف مجتمع"] });
help("HCR-28", "notifications", "sections", { now: ["Turn notifications on first"] }, { now: ["فعّل الإشعارات أولاً"] });
help("HCR-29", "home", "bottom-bar", { gone: ["choose which buttons appear"], now: ["up to 4 buttons"] },
  { gone: ["اختر الأزرار التي تظهر"], now: ["حتى 4 أزرار"] });
help("HCR-30", "home", "app", { gone: ["A request (a place"], now: ["{{fbr_reason_event_request}}", "only about sections that are on"] },
  { gone: ["الطلب (مكان"], now: ["{{fbr_reason_event_request}}", "إلا من الأقسام المفعّلة"] });
help("HCR-30", "organizers/community", "requests", { now: ["only for a section that is on"] }, { now: ["إلا لقسم مفعّل"] });
help("HCR-31", "organizers", "get-access", { now: ["{{hub_role_ok}}", "{{hub_role_leave}}"] }, { now: ["{{hub_role_ok}}", "{{hub_role_leave}}"] });
help("HCR-32", "organizers/community", "requests", { now: ["180 days after it was sent"] }, { now: ["بعد 180 يوماً من إرساله"] });
help("HCR-32", "privacy", "your-data", { now: ["180 days after you sent it"] }, { now: ["بعد 180 يوماً من إرساله"] });
shared("HCR-33", "invite_pending", null, { now: ["ستدخل فور موافقته"] });

// ---------- unclear ----------
help("HCR-34", "organizers/events", "close", { gone: ["closes by itself after it ends"], now: ["a day after it ends", "no start date"] },
  { gone: ["تلقائياً بعد انتهائها"], now: ["بعد يوم من انتهائها", "بلا تاريخ بداية"] });
help("HCR-35", "home", "my-home", { gone: ["at your door"], now: ["on your own roof"] }, { gone: ["عند بابك"], now: ["على سطح منزلك"] });
help("HCR-36", "home", "household", { gone: ["To leave your home, tap {{mh_leave}}"], now: ["{{mh_tab_account}}", "If nobody is, claim it again"] },
  { gone: ["للخروج من منزلك اضغط {{mh_leave}}"], now: ["{{mh_tab_account}}", "وإن لم يبقَ أحد فسجّله من جديد"] });
shared("HCR-36", "mh_leave_confirm", { gone: ["You'll need an invite from someone still living there"], now: ["If others still live there"] },
  { gone: ["ستحتاج إلى دعوة من أحد سكانه"], now: ["إن بقي فيه أحد"] });
help("HCR-37", "organizers", "get-access", { gone: ["on your account for 60 days", "Enter it under {{adm_unlock}}"], now: ["until you haven't used them for 60 days, or the code is changed", "{{adm_code}}"] },
  { gone: ["لمدة 60 يوماً", "أدخله تحت {{adm_unlock}}"], now: ["60 يوماً دون استخدامها أو يتغير الرمز", "{{adm_code}}"] });
help("HCR-37", "organizers", "s-locked", { gone: ["(it lasts 60 days)", "again under {{adm_unlock}}"], now: ["60 days without use, or the code was changed"] },
  { gone: ["(يدوم 60 يوماً)", "مرة أخرى تحت {{adm_unlock}}"], now: ["60 يوماً دون استخدام أو تغيّر الرمز"] });
help("HCR-38", "organizers/events", "announcement", { gone: ["Take it down when the event closes"], now: ["{{adm_banner_tie}}"] },
  { gone: ["أنزله عند إغلاق الفعالية"], now: ["{{adm_banner_tie}}"] });
help("HCR-38", "organizers/community", "announcement", { now: ["its own tab"] }, { now: ["تبويب خاص"] });
help("HCR-39", "events", "homes-list", { gone: ["by village, your village first"], now: ["{{sort_home}}: your village first, then the nearest"] },
  { gone: ["حسب القرية، وقريتك أولاً"], now: ["{{sort_home}}: قريتك أولاً ثم الأقرب"] });
pack("HCR-40", "evl_kind_halloween", { gone: ["giant switch"], now: ["a switch for when you run out"] }, { gone: ["المفتاح الكبير"], now: ["مفتاح لوقت نفاد الحلوى"] });
shared("HCR-41", "adm_ad_warn_two", { gone: ["added by invite"], now: ["added by name"] }, { gone: ["أُضيفا بدعوة"], now: ["مضافان بالاسم"] });
shared("HCR-41", "adm_rotate_confirm", { gone: ["Admins added by invite keep"], now: ["Admins added by email or invite keep"] },
  { gone: ["المضافون بدعوة"], now: ["المضافون بالبريد أو بدعوة"] });

// ---------- the four former notes (HCR-44, where the "?" goes, is in hlf-help.spec.js) ----------
help("HCR-43", "organizers/community", "admins", { gone: ["with one tap"], now: ["asks you to confirm first"] }, { gone: ["بلمسة"], now: ["التأكيد أولاً"] });
shared("HCR-43", "adm_ad_sub", { gone: ["with one tap"], now: ["asks you to confirm first"] }, { gone: ["بلمسة"], now: ["التأكيد أولاً"] });
help("HCR-45", "home", "my-home", { now: ["{{mh_history}}", "Tap one to open it", "only while Events is switched on"] },
  { now: ["{{mh_history}}", "اضغط فعالية لفتحها", "فقط عندما يكون قسم الفعاليات مفعّلاً"] });
pack("HCR-46", "fbr_ca_requests", { gone: ["Organizer Tools → Requests"], labels: ["adm_title", "adm_tab_community", "fbr_rq_title"] },
  { gone: [OLD_AR + " ← الطلبات"], labels: ["adm_title", "adm_tab_community", "fbr_rq_title"] });

// ---------- reading a commons folder, and checking one entry against it ----------
// today's text of each string that waits, exactly (row 10): a half-made edit or other wording fails the test
const WAITING = {
  ev_note_help: {
    en: "Up to 280 characters. Everyone signed up can see it.",
    ar: "حتى 280 حرفاً. يراها جميع المشاركين.",
  },
  adm_close_help: {
    en: "Closing ends the event: sign-ups stop, the numbers are kept under Past, and nothing is deleted. Type {slug} to confirm.",
    ar: "الإغلاق ينهي الفعالية: يتوقف التسجيل، وتُحفظ الأرقام ضمن السابقة، ولا يُحذف شيء. اكتب {slug} للتأكيد.",
  },
  adm_md_sub: {
    en: "Residents see only the sections that are on. Switching one off deletes nothing; switch it back on and everything is still there.",
    ar: "يرى السكان الأقسام المشغّلة فقط. إيقاف قسم لا يحذف شيئًا؛ أعد تشغيله وستجد كل شيء كما كان.",
  },
  adm_md_off_q: {
    en: "Switch {m} off? Residents won't see it until you switch it back on. Nothing is deleted.",
    ar: "إيقاف {m}؟ لن يراه السكان حتى تعيد تشغيله. لن يُحذف أي شيء.",
  },
  acct_no_home: {
    en: "Next step: claim your home. That screen arrives with the next update.",
    ar: "الخطوة التالية: سجّل منزلك. تصل هذه الشاشة مع التحديث القادم.",
  },
  adm_h_n_departure: {
    en: "A household left. If they knew the community code, consider changing it.",
    ar: "غادرت أسرة. إن كانت تعرف رمز المجتمع، فكّر في تغييره.",
  },
  adm_publish_note: {
    en: "A community admin publishes it.",
    ar: "ينشرها مشرف المجتمع.",
  },
  adm_h_n_autoclose_failed: {
    ar: "تعذّر إغلاقها تلقائيًا. أغلقها من أدوات المنظّم ← الفعاليات.",
  },
  adm_csv_help: {
    en: "The file has unit numbers, answers and notes. Share it only with the people running the event.",
    ar: "يحتوي الملف على أرقام الوحدات والإجابات والملاحظات. شاركه فقط مع منظّمي الفعالية.",
  },
  invite_pending: {
    ar: "في هذا المنزل 4 أعضاء بالفعل، لذا يلزم أن يوافق مشرف المجتمع على انضمامك.",
  },
  mh_leave_confirm: {
    en: "Leave {h}? You'll need an invite from someone still living there to rejoin.",
    ar: "مغادرة {h}؟ ستحتاج إلى دعوة من أحد سكانه للعودة.",
  },
  adm_ad_warn_two: {
    en: "Fewer than two community admins were added by invite. Invite a second one from a different household, so the community is never left without an admin.",
    ar: "أقل من مشرفَين للمجتمع أُضيفا بدعوة. ادعُ مشرفاً ثانياً من منزل آخر، حتى لا يبقى المجتمع بلا مشرف أبداً.",
  },
  adm_rotate_confirm: {
    en: "Change the {s}? The old code stops working now, and everyone who unlocked with it loses access. Admins added by invite keep theirs.",
    ar: "تغيير {s}؟ سيتوقف الرمز القديم الآن، وسيفقد كل من فتح به صلاحيته. يحتفظ المشرفون المضافون بدعوة بصلاحياتهم.",
  },
  adm_ad_sub: {
    en: "Everyone who helps run the community, by name. Add a member by their email, or send a one-time invite link; remove anyone with one tap.",
    ar: "كل من يساعد في إدارة المجتمع، بالاسم. أضف عضواً ببريده الإلكتروني، أو أرسل رابط دعوة يُستخدم مرة واحدة، وأزل أي شخص بلمسة واحدة.",
  },
};

const load = (root) => ({ S: loadStrings(root), H: loadHelp(root) });
/* the text of a Help section as written ({{key}}s kept), or of a string */
function textOf(row, { S, H }) {
  if (typeof row.place === "string") return S[row.lang][row.place];
  const s = H.text[row.place[0]][row.lang].sections.find((x) => x.id === row.place[1]);
  return [s.h].concat(s.b.flat(9)).join("\n");
}
const name = (row) => `${row.id} ${row.half} ${row.lang} ${typeof row.place === "string" ? row.place : row.place.join("#")}`;
/* what is still wrong with this entry: [] = fixed */
function problems(row, data) {
  const t = textOf(row, data), out = [];
  for (const g of row.gone || []) if (t.includes(g)) out.push("still there: " + g);
  for (const n of row.now || []) if (!t.includes(n)) out.push("missing: " + n);
  for (const k of row.labels || []) if (!t.includes(data.S[row.lang][k])) out.push(`label ${k} not quoted as the app has it: ${data.S[row.lang][k]}`);
  let at = -1;
  for (const o of row.order || []) {
    const i = t.indexOf(o, at + 1);
    if (i < 0) { out.push("missing or out of order: " + o); break; }
    at = i;
  }
  return out;
}

module.exports = { ROWS, SHARED_APPLIED, WAITING, load, problems, name };

if (require.main === module) {
  const data = load(path.resolve(process.argv[2] || path.join(__dirname, "../../../commons")));
  let bad = 0;
  for (const row of ROWS) {
    const p = problems(row, data);
    if (p.length) bad++;
    console.log((p.length ? "FAIL " : "pass ") + name(row) + (p.length ? "  | " + p.join(" ; ") : ""));
  }
  console.log(`${ROWS.length} entries, ${bad} fail, ${ROWS.length - bad} pass`);
}
