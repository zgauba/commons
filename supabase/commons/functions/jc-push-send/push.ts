// Jubail Commons — web push sender logic (WP-c). No imports: the Deno entry (index.ts) passes in the database client,
// the Web Push library and fetch, so tests/push/ runs this same file under Node with fakes and a local endpoint.
// Contract docs/plans/WP-c-contract.md. Plain erasable TypeScript only (Node strips the types).

export type Lang = "en" | "ar";
export type DeviceResult = "ok" | "gone" | "fail" | "transient" | "too_large" | "bad_device";
export type RowOutcome = "sent" | "failed" | "too_large" | "retry" | "release";

export interface Item { id: number; kind: string; ref: string; n: number; title_en?: string | null; title_ar?: string | null;
                        listing?: string | null;                        // NTF-b: the listing a tap opens
                        today?: boolean; list?: boolean; cat?: string | null;   // NTF-c, vet dates: due today; all cats, or this one
                        species?: string | null; at?: string | null;    // NTF-a: pets / courts; at = community-local "YYYY-MM-DDTHH:MM"
                        alarms?: Alarm[] }                               // DIG-b3: what the owner must be told
export interface Alarm { id: number; what: string; why?: string | null; n?: number | null; holds?: boolean }   // holds: everyone is on hold now
export interface Device { id: string; endpoint: string; p256dh: string; auth: string; lang: string }
export interface Person { items: Item[]; devices: Device[] }
// The shape agreed with the service worker (WP-b). Never change it without Lane A.
export interface Payload { title: string; body: string; url: string; tag: string }
export interface Vapid { subject: string; publicKey: string; privateKey: string }
export interface PushRequest { headers: Record<string, string>; body: Uint8Array }

// The two functions used from npm:@block65/webcrypto-web-push (pinned in index.ts).
export interface WebPushLib {
  vapidHeaders(sub: { endpoint: string }, vapid: Vapid): Promise<{ headers: { authorization: string } }>;
  encryptNotification(sub: { keys: { p256dh: string; auth: string } }, plaintext: Uint8Array): Promise<Uint8Array>;
}
export interface Db { rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string } | null }> }
export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;
export interface Deps {
  db: Db; lib: WebPushLib; fetch: FetchLike;
  now?: () => number; budgetMs?: number; timeoutMs?: number; concurrency?: number; doneRetryMs?: number;
}
export interface DeviceReport { id: string; result: DeviceResult; status: number | null; reason?: "bad_key" | "bad_endpoint" }

export const BATCH = 100;               // people per run (plan: ≤ 100)
export const TTL_SECONDS = 43200;       // 12 h: a push the phone can't take by then is dropped by the push service
export const URGENCY = "normal";
export const SUBJECT = "https://commons.ae";   // VAPID contact: the site, never a personal email
const SITE = "https://commons.ae";
export const TIMEOUT_MS = 8000;
export const CONCURRENCY = 10;
export const BUDGET_MS = 90000;         // stop starting new people after 90 s (wall clock limit 150 s)

const NONCE = /^[0-9a-f]{48}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const EVENT_KINDS = ["event_open", "event_changed", "event_starting"];
const BOOKING_KINDS = ["booking_cancelled", "booking_soon"];
const MARKET_KINDS = ["market_check", "market_ended", "borrow_request", "borrow_accepted", "borrow_declined", "borrow_due",
                      "borrow_overdue", "borrow_check"] as const;
// NTF-c: fixed words and a fixed address each; the vet dates' text and address depend on the row (below)
const FIXED_URL: Record<string, string> = {
  home_member: "/home/?tab=household", cat_report: "/cats/?tab=reports", cat_incident: "/cats/?tab=log&kind=incident",
  cat_problem: "/cats/?tab=log&kind=problem",   // CVP
  admin_pin: "/admin/?open=health", admin_left: "/admin/?open=health", admin_moderation: "/admin/?open=health",
  admin_full: "/admin/?open=households",   // NTF-d
  admin_reports: "/marketplace/?tab=reports",
};
const PET_KINDS = ["pet_missing", "pet_seen", "pet_found"];
// The same push services jc_push_subscribe allows (WP-a): re-checked here so no other write path can aim the sender
// at an arbitrary URL (security review L2).
const PUSH_HOSTS = ["fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com"];
export function allowedEndpoint(endpoint: string): boolean {
  let u: URL;
  try { u = new URL(endpoint); } catch { return false; }
  if (u.protocol !== "https:" || u.port || u.username || u.password || u.hash) return false;
  return PUSH_HOSTS.includes(u.hostname) || /^([a-z0-9-]+\.)+notify\.windows\.com$/.test(u.hostname);
}

type AlarmText = string | ((n: number, held: boolean, why: string) => string);
const TEXT = {
  en: {
    brand: "Commons",
    test: "Test notification: it works.",
    event_open: "Sign-ups are open.",
    event_changed: "The date or time has changed.",
    event_starting: "Starts in about 2 hours.",
    todo_one: "1 new organizer to-do",
    todo_many: "{n} new organizer to-dos",
    updates: "{n} updates on Commons",
    update: "There's an update on Commons.",
    court: "Your court booking",
    booking_cancelled: "Your booking on {day}, {time} was cancelled.",
    booking_soon: "Your booking starts at {time}.",
    pet_missing_title: "{name} is missing", pet_missing: "Have you seen this {species}? Tap to help.",
    pet_seen_title: "{name} was seen", pet_seen: "A neighbour sent a sighting. Tap to see it.",
    pet_found_title: "{name} has been found", pet_found: "Thanks for looking.",
    parcel_title: "Parcel for your home", parcel: "A neighbour has a parcel for you. Tap to see where.",
    listing: "Your listing", item: "Borrow",
    market_check: "Still available? Tap to keep it listed.",
    market_ended: "Your listing has ended. Tap to relist it.",
    borrow_request: "A neighbour would like to borrow it. Tap to answer.",
    borrow_accepted: "Your request was accepted. Tap for details.",
    borrow_declined: "It isn't available this time.",      // a decline and "lent to someone else" read the same
    borrow_due: "Due back tomorrow.",
    borrow_overdue: "It was due back yesterday.",
    borrow_check: "Still lending it? Tap to keep it listed.",
    home_title: "Your home", cats_title: "Cats", admin_title: "Organizer Tools",
    home_member: "Someone joined your home on Commons. Tap to see who.",
    cat_report: "New cat report. Tap to open the reports.",
    cat_vet_due: "A vet date is coming up. Tap to see which cats.",
    cat_vet_today: "A vet date is today. Tap to see which cats.",
    cat_incident: "A road incident was logged. Tap to see it.",
    cat_problem: "A problem was flagged on a feeding visit. Tap to see it.",
    admin_pin: "A home's pin looks wrong. Tap to check it.",
    admin_left: "Someone left a home. Tap to see what to do.",
    admin_reports: "Several reports about listings came in within an hour. Tap to check.",
    admin_moderation: "A lot of Pets moderation in the last day. Tap to check.",
    admin_full: "Someone is asking to join a full home. Tap to approve or decline.",
    // DIG-b3, for the platform owner. In order: the one that matters most first
    digest: "The digest needs a look", digest_more: "And {n} more to look at.",
    alarms: {
      reports: (n, held) => (held ? "everyone is on hold after " : "") + (n > 1 ? n + " spam reports" : "spam reports"),
      bounces: (n, held) => (held ? "everyone is on hold after " : "") + (n > 1 ? n + " emails that came back" : "emails that came back"),
      refused: (_n, held, why) => `Resend refused us (${({ key: "the key", limit: "the contact limit", domain: "the domain", closed: "the account is closed" } as Record<string, string>)[why] ?? "no reason given"})` + (held ? " and everyone is on hold" : ""),
      code_report: (n) => n > 1 ? `codes are stopped, ${n} accounts reported one as spam` : "a code was reported as spam, no codes for 24 hours",
      codes: "codes are stopped, too many came back",
      code_account: "an account gets no more codes, two came back",
      no_run: "readers were due this morning and nothing was sent",
      run: "a morning's run isn't finished",
      twice: "a morning's email may have gone out twice",
      count: "some of a morning's emails may not have gone out",
      strangers: "Resend has many contacts we don't know, none was deleted",
      ids: "Resend gave an id we can't read",
      webhook: "Resend's messages are switched off",
      check: "the daily check with Resend hasn't worked for 3 days",
      messages: "a message from Resend couldn't be recorded",
      stuck: "a contact couldn't be deleted for 3 days",
      code_lost: "a code couldn't be emailed",
      codes_full: "today's 70 codes are used",
      report: "one spam report",
      readers: "800 of 1,000 readers",
      by_hand: "someone put it on hold by hand",
    } as Record<string, AlarmText>,
    species: { cat: "cat", dog: "dog", bird: "bird", rabbit: "rabbit", other: "pet" } as Record<string, string>,
    days: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  },
  ar: {
    brand: "كومنز",
    test: "إشعار تجريبي: إنه يعمل.",
    event_open: "التسجيل مفتوح الآن.",
    event_changed: "تغيّر موعد الفعالية أو وقتها.",
    event_starting: "تبدأ بعد ساعتين تقريبًا.",
    todo_one: "مهمة جديدة واحدة للمنظمين",
    todo_many: "مهام جديدة للمنظمين: {n}",
    updates: "تحديثات جديدة على كومنز: {n}",
    update: "هناك تحديث على كومنز.",
    court: "حجز الملعب",
    booking_cancelled: "أُلغي حجزك يوم {day}، {time}.",
    booking_soon: "يبدأ حجزك الساعة {time}.",
    // the pet's sex often isn't known: the titles need no agreement with the name
    pet_missing_title: "حيوان أليف مفقود: {name}", pet_missing: "هل رأيت {species}؟ اضغط للمساعدة.",
    pet_seen_title: "مشاهدة جديدة: {name}", pet_seen: "أرسل أحد الجيران مشاهدة. اضغط لعرضها.",
    pet_found_title: "تم العثور على {name}", pet_found: "شكراً لمساعدتك في البحث.",
    parcel_title: "طرد لمنزلك", parcel: "لدى أحد الجيران طرد لك. اضغط لمعرفة مكانه.",
    listing: "إعلانك", item: "الاستعارة",
    market_check: "هل ما زال متاحاً؟ اضغط لإبقائه معروضاً.",
    market_ended: "انتهى إعلانك. اضغط لإعادة نشره.",
    borrow_request: "يرغب أحد الجيران في استعارته. اضغط للرد.",
    borrow_accepted: "قُبل طلبك. اضغط للتفاصيل.",
    borrow_declined: "غير متاح هذه المرة.",
    borrow_due: "موعد إعادته غداً.",
    borrow_overdue: "كان موعد إعادته أمس.",
    borrow_check: "هل ما زلت تعيره؟ اضغط لإبقائه معروضاً.",
    home_title: "منزلك", cats_title: "القطط", admin_title: "أدوات المنظمين",
    home_member: "انضم شخص إلى منزلك على كومنز. اضغط لمعرفة من هو.",
    cat_report: "بلاغ جديد عن قطة. اضغط لفتح البلاغات.",
    cat_vet_due: "اقترب موعد بيطري. اضغط لمعرفة القطط.",
    cat_vet_today: "هناك موعد بيطري اليوم. اضغط لمعرفة القطط.",
    cat_incident: "سُجّل حادث طريق. اضغط لعرضه.",
    cat_problem: "أُبلغ عن مشكلة في زيارة إطعام. اضغط لعرضها.",
    admin_pin: "دبوس أحد المنازل يبدو غير صحيح. اضغط للتحقق منه.",
    admin_left: "غادر شخص أحد المنازل. اضغط لمعرفة المطلوب.",
    admin_reports: "وصلت عدة بلاغات عن إعلانات خلال ساعة. اضغط للتحقق.",
    admin_moderation: "إشراف كثير على الحيوانات الأليفة خلال اليوم الماضي. اضغط للتحقق.",
    admin_full: "يطلب شخص الانضمام إلى منزل اكتمل عدد أفراده. اضغط للموافقة أو الرفض.",
    digest: "بريد كومنز يحتاج إلى مراجعة", digest_more: "وأمور أخرى للمراجعة: {n}.",
    alarms: {
      reports: (n, held) => (held ? "أُوقف البريد عن الجميع بسبب بلاغات عن بريد مزعج" : "بلاغات عن بريد مزعج") + (n > 1 ? ` (${n})` : ""),
      bounces: (n, held) => (held ? "أُوقف البريد عن الجميع بسبب رسائل لم تصل" : "رسائل لم تصل") + (n > 1 ? ` (${n})` : ""),
      refused: (_n, held, why) => `رفض Resend طلباتنا (${({ key: "المفتاح", limit: "حد جهات الاتصال", domain: "النطاق", closed: "الحساب مغلق" } as Record<string, string>)[why] ?? "دون ذكر السبب"})` + (held ? " وأُوقف البريد عن الجميع" : ""),
      code_report: (n) => n > 1 ? `أُوقف إرسال الرموز، عدد الحسابات التي أبلغت عن بريد مزعج: ${n}` : "أُبلغ عن أحد الرموز كبريد مزعج، فأُوقف إرسال الرموز 24 ساعة",
      codes: "أُوقف إرسال الرموز، فقد تعذّر وصول عدد كبير منها",
      code_account: "لن يحصل أحد الحسابات على رموز أخرى، فقد تعذّر وصول رمزين",
      no_run: "كان هناك قراء بانتظار البريد هذا الصباح ولم يُرسل شيء",
      run: "لم يكتمل إرسال أحد الصباحات",
      twice: "ربما أُرسل بريد أحد الصباحات مرتين",
      count: "ربما لم تُرسل بعض رسائل أحد الصباحات",
      strangers: "لدى Resend جهات اتصال كثيرة لا نعرفها، ولم يُحذف أي منها",
      ids: "أرسل Resend معرّفاً لا يمكننا قراءته",
      webhook: "رسائل Resend إلينا متوقفة",
      check: "لم تنجح المراجعة اليومية مع Resend منذ 3 أيام",
      messages: "تعذّر تسجيل رسالة من Resend",
      stuck: "تعذّر حذف إحدى جهات الاتصال منذ 3 أيام",
      code_lost: "تعذّر إرسال أحد الرموز",
      codes_full: "استُخدمت رموز اليوم كلها، وعددها 70",
      report: "بلاغ واحد عن بريد مزعج",
      readers: "بلغ عدد القراء 800 من 1,000",
      by_hand: "أوقفه أحدهم يدوياً",
    } as Record<string, AlarmText>,
    species: { cat: "هذه القطة", dog: "هذا الكلب", bird: "هذا الطائر", rabbit: "هذا الأرنب", other: "هذا الحيوان" } as Record<string, string>,
    days: ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"],
    months: ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"],
  },
};

// One line, at most `max` characters, by code point: no split emoji. Invisible and direction-changing characters go
// (security review L3), except the two joiners that emoji and some scripts need.
const clean = (s: string | null | undefined, max: number) =>
  Array.from((s ?? "").replace(/\s+/g, " ").replace(/(?![\u200c\u200d])[\p{Cc}\p{Cf}]/gu, "").trim()).slice(0, max).join("").trim();

// "YYYY-MM-DDTHH:MM", already in the community's time zone → { day: "Sat 17 Jan", time: "17:00" }; null if it isn't one.
// Written out here rather than with Intl, so the phone text never changes with the runtime's language data.
function localTime(at: string | null | undefined, t: { days: string[]; months: string[] }): { day: string; time: string } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})$/.exec(at ?? "");
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (isNaN(d.getTime()) || d.getUTCDate() !== +m[3]) return null;
  return { day: `${t.days[d.getUTCDay()]} ${d.getUTCDate()} ${t.months[d.getUTCMonth()]}`, time: m[4] };
}

// The Commons home, where the parcel card is. The query matters: a bare "/" opens a person's own start page instead
// (landing.js startPage).
const PARCEL_URL = "/?from=parcel";

// DIG-b3: fixed words and one number. Never a name, an address, a home or a community
function digestAlarm(alarms: Alarm[], t: typeof TEXT.en | typeof TEXT.ar): Payload {
  const order = Object.keys(t.alarms), rank = (a: Alarm) => order.indexOf(a.what) - (a.holds === true ? order.length : 0);
  const known = alarms.filter((a) => Object.hasOwn(t.alarms, a?.what)).sort((a, b) => rank(a) - rank(b));
  const words = known.length ? t.alarms[known[0].what] : null;
  const first = typeof words === "function" ? words(Math.floor(Number(known[0].n) || 0), known[0].holds === true, known[0].why ?? "") : words;
  const body = [t.digest + (first ? ": " + first : "") + "."];
  // a number in the words covers every alarm of that kind; without one, each is something more to look at
  const n = Math.floor(Number(known[0]?.n) || 0), kind = (what: string) => known.filter((a) => a.what === what).length;
  // DIG-b4: the first spam report has an alarm of its own ("report"); the reports counted in "2 spam reports" include it
  const covered = n > 1 ? kind(known[0].what) + (known[0].what === "reports" ? Math.min(kind("report"), Math.max(n - kind("reports"), 0)) : 0) : 1;
  const more = alarms.length - covered;
  if (first && more > 0) body.push(t.digest_more.replace("{n}", String(more)));
  return { title: t.brand, body: body.join(" "), url: "/admin/?open=health", tag: "digest_alarm" };
}

// Built from the live rows the claim returns: the event's, court's or pet's name and a fixed sentence,
// nothing about residents.
export function buildPayload(items: Item[], lang: string): Payload {
  const t = lang === "ar" ? TEXT.ar : TEXT.en;
  const count = (x: number) => String(Math.max(1, Math.floor(Number(x) || 1)));
  if (items.length !== 1) {
    const n = items.reduce((s, i) => s + Math.max(1, Math.floor(Number(i.n) || 1)), 0);
    // a parcel's card is only on the Commons home (For You), so a bundle holding one opens there, not My Home
    const url = items.some((i) => i.kind === "parcel") ? PARCEL_URL : "/home/";
    return { title: t.brand, body: t.updates.replace("{n}", count(n)), url, tag: "updates" };
  }
  const it = items[0];
  if (it.kind === "digest_alarm") return digestAlarm(Array.isArray(it.alarms) ? it.alarms : [], t);
  if (it.kind === "event_todo") {
    const n = Math.max(1, Math.floor(Number(it.n) || 1));
    return { title: t.brand, body: n === 1 ? t.todo_one : t.todo_many.replace("{n}", count(n)),
             url: "/admin/?tab=events", tag: "event_todo" };
  }
  if (EVENT_KINDS.includes(it.kind) && UUID.test(it.ref)) {
    const title = clean(lang === "ar" && it.title_ar ? it.title_ar : it.title_en, 80) || t.brand;
    return { title, body: t[it.kind as "event_open" | "event_changed" | "event_starting"],
             url: "/events/?id=" + it.ref, tag: it.kind + ":" + it.ref };
  }
  if (BOOKING_KINDS.includes(it.kind) && UUID.test(it.ref)) {
    const when = localTime(it.at, t);
    const title = clean(lang === "ar" && it.title_ar ? it.title_ar : it.title_en, 80) || t.court;
    const body = when ? t[it.kind as "booking_cancelled" | "booking_soon"].replace("{day}", when.day).replace("{time}", when.time) : t.update;
    return { title, body, url: "/bookings/?tab=mine", tag: it.kind + ":" + it.ref };
  }
  if (PET_KINDS.includes(it.kind) && UUID.test(it.ref)) {
    const kind = it.kind as "pet_missing" | "pet_seen" | "pet_found";
    const name = clean(it.title_en, 40);   // jc_pets caps it at 40
    // a function, not a string: "$&" typed into a pet's name stays as typed
    const title = name ? t[`${kind}_title`].replace("{name}", () => name) : t.brand;
    const species = Object.hasOwn(t.species, it.species ?? "") ? t.species[it.species!] : t.species.other;
    return { title, body: t[kind].replace("{species}", species), url: "/pets/?pet=" + it.ref, tag: kind + ":" + it.ref };
  }
  // NTF-b: the title is what the resident typed (60 at most) in either language; everything else is fixed words
  const mk = MARKET_KINDS.find((k) => k === it.kind);
  if (mk && UUID.test(it.ref) && UUID.test(it.listing ?? "")) {
    return { title: clean(it.title_en, 60) || (mk.startsWith("market_") ? t.listing : t.item), body: t[mk],
             url: "/marketplace/?listing=" + it.listing, tag: mk + ":" + it.ref };
  }
  // PN: fixed words only; which home has it is on the card on the Commons home, behind sign-in
  if (it.kind === "parcel" && UUID.test(it.ref)) {
    return { title: t.parcel_title, body: t.parcel, url: PARCEL_URL, tag: "parcel:" + it.ref };
  }
  // NTF-c: never whose home, which cat, or who reported what: that is behind sign-in, on the screen a tap opens
  if (it.kind === "cat_vet_due") {
    const url = !it.list && UUID.test(it.cat ?? "") ? "/cats/?cat=" + it.cat : "/cats/?tab=cats";
    return { title: t.cats_title, body: it.today === true ? t.cat_vet_today : t.cat_vet_due, url, tag: it.kind };
  }
  if (Object.hasOwn(FIXED_URL, it.kind)) {
    const title = it.kind === "home_member" ? t.home_title : it.kind.startsWith("cat_") ? t.cats_title : t.admin_title;
    return { title, body: t[it.kind as "home_member"], url: FIXED_URL[it.kind], tag: it.kind };
  }
  if (it.kind === "test") return { title: t.brand, body: t.test, url: "/home/", tag: "test" };
  return { title: t.brand, body: t.update, url: "/home/", tag: "updates" };   // a kind this file doesn't know yet
}

// NTAP2: iPhone (iOS 18.4 and later) shows a push with "web_push": 8030 by itself and opens `navigate` when it is
// tapped, without sw.js: with Commons open in the background, iPhone ignored the worker (webkit.org/blog/16535).
// The four plain fields stay, so an older iPhone still gets it through sw.js.
export function declarative(p: Payload, lang: string) {
  return { ...p, web_push: 8030, notification: {
    title: p.title, body: p.body, navigate: SITE + p.url, tag: p.tag, icon: SITE + "/assets/app-icons/icon-192.png",
    lang: lang === "ar" ? "ar" : "en", dir: lang === "ar" ? "rtl" : "ltr" } };
}
// NTK: the mark in a notification's link, so that an opening can be counted (docs/plans/NTK-contract.md section 8):
// <YYYYMMDD, UTC>-<kind>-<32 hex>-<64 hex>. Nothing in it says whose it is.
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
export const markKey = (secret: string): Promise<CryptoKey> =>
  crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
export async function openMark(key: CryptoKey, items: Item[], ms: number, random = crypto.getRandomValues(new Uint8Array(16))): Promise<string> {
  const day = new Date(ms).toISOString().slice(0, 10).replaceAll("-", ""), kind = items.length === 1 ? items[0].kind : "updates";
  const text = `${day}-${kind}-${hex(random)}`;
  return `${text}-${hex(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text))))}`;
}

// Every kind; Apple's part to Apple's push service only: the others don't read it.
export function wirePayload(items: Item[], d: Device, mark: string | null = null): Payload {
  const p = buildPayload(items, d.lang);
  if (mark) p.url += (p.url.includes("?") ? "&" : "?") + "jcn=" + mark;
  return d.endpoint.startsWith("https://web.push.apple.com/") ? declarative(p, d.lang) : p;
}

// DIG-b3: the owner's alarm is a notification of its own. Beside a missing pet or a parcel, neither may shrink to "2 updates"
export const apart = (p: Person): Person[] => {
  const alarm = Array.isArray(p?.items) ? p.items.filter((i) => i?.kind === "digest_alarm") : [];
  return alarm.length && alarm.length < p.items.length ? [{ ...p, items: p.items.filter((i) => i?.kind !== "digest_alarm") }, { ...p, items: alarm }] : [p];
};

// null = no answer (timeout / network). 429 and 5xx are the push service's problem, never the device's.
export function classify(status: number | null): DeviceResult {
  if (status === null || !Number.isInteger(status) || status < 100 || status > 599) return "transient";
  if (status >= 200 && status < 300) return "ok";
  if (status === 404 || status === 410) return "gone";
  if (status === 413) return "too_large";
  if (status === 429 || status >= 500) return "transient";
  return "fail";   // 1xx, 3xx (never followed), other 4xx
}

export function personOutcome(results: DeviceResult[]): RowOutcome {
  if (results.includes("ok")) return "sent";
  if (results.includes("transient")) return "retry";
  if (results.includes("too_large")) return "too_large";   // bad_device, fail, gone: nothing more to try
  return "failed";
}

// VAPID tokens are per push-service origin: one signature per origin per run, not per device. The one place a
// request is built (sendOne, the tests and the benchmark all use it). A failure says which stage failed:
// 'sign' (ours: key / library) or 'encrypt' (usually the device's key).
export class BuildError extends Error {
  stage: "sign" | "encrypt"; cause_name: string;
  constructor(stage: "sign" | "encrypt", cause: unknown) {
    super(stage + " failed");
    this.stage = stage; this.cause_name = errName(cause);
  }
}
export async function buildRequest(lib: WebPushLib, device: Device, payload: Payload, vapid: Vapid,
                                   auth: Map<string, Promise<string>> = new Map()): Promise<PushRequest> {
  const origin = new URL(device.endpoint).origin;
  if (!auth.has(origin)) auth.set(origin, lib.vapidHeaders({ endpoint: device.endpoint }, vapid).then((h) => h.headers.authorization));
  let authorization: string;
  // awaited at once: a rejected promise left waiting would be an unhandled rejection (fatal in Deno)
  try { authorization = await auth.get(origin)!; } catch (e) { throw new BuildError("sign", e); }
  let body: Uint8Array;
  try {
    body = await lib.encryptNotification({ keys: { p256dh: device.p256dh, auth: device.auth } },
                                         new TextEncoder().encode(JSON.stringify(payload)));
  } catch (e) { throw new BuildError("encrypt", e); }
  return { headers: pushHeaders(authorization), body };
}

export function pushHeaders(authorization: string): Record<string, string> {
  return {
    authorization,
    ttl: String(TTL_SECONDS),
    urgency: URGENCY,
    "content-encoding": "aes128gcm",
    "content-type": "application/octet-stream",
  };
}

// One POST: redirects are never followed, the answer's body is never read (cancelled at once), bounded by a timeout.
export async function deliver(fetchImpl: FetchLike, endpoint: string, req: PushRequest, timeoutMs: number):
    Promise<{ status: number | null; error: string | null }> {
  try {
    const res = await fetchImpl(endpoint, { method: "POST", headers: req.headers, body: req.body as BodyInit, redirect: "manual",
                                            signal: AbortSignal.timeout(timeoutMs) });
    try { await res.body?.cancel(); } catch { /* the status is all we keep */ }
    return { status: res.status, error: null };
  } catch (e) {
    const name = (e as { name?: string })?.name;
    return { status: null, error: name === "TimeoutError" || name === "AbortError" ? "timeout" : "network" };
  }
}

// Error text that reaches the log is a class name only: a message can quote its input (an endpoint, key material).
function errName(e: unknown): string {
  const n = (e as { name?: unknown })?.name;
  return typeof n === "string" && /^[A-Za-z]{1,40}$/.test(n) ? n : "Error";
}

// One device. Device-specific problems (host off the allow-list, a key that isn't a real P-256 point) are the
// device's own: 'bad_device', struck every time, not a run error. Signing problems are ours: 'transient' + noted.
export async function sendOne(deps: Deps, d: Device, payload: Payload, vapid: Vapid, auth: Map<string, Promise<string>>,
                              timeoutMs: number, note: (m: string) => void): Promise<DeviceReport> {
  if (!allowedEndpoint(d.endpoint)) return { id: d.id, result: "bad_device", status: null, reason: "bad_endpoint" };
  let req: PushRequest;
  try { req = await buildRequest(deps.lib, d, payload, vapid, auth); }
  catch (e) {
    if (e instanceof BuildError && e.stage === "encrypt") return { id: d.id, result: "bad_device", status: null, reason: "bad_key" };
    note("sign: " + (e instanceof BuildError ? e.cause_name : errName(e)));
    return { id: d.id, result: "transient", status: null };
  }
  const sent = await deliver(deps.fetch, d.endpoint, req, timeoutMs);
  const result = classify(sent.status);
  if (result !== "ok" && result !== "gone") {
    note(sent.error ?? (sent.status! >= 300 && sent.status! < 400 ? "redirect " : "http ") + sent.status);
  }
  return { id: d.id, result, status: sent.status };
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

// The whole run. Gate first (nothing reaches the database on a bad header), then: keys → claim → send → done.
// Every run past the gate ends in jc_push_done, carrying the first error (handler observability invariant).
export async function handle(req: Request, deps: Deps): Promise<Response> {
  const nonce = req.headers.get("x-jc-cron") ?? "";
  if (req.method !== "POST" || !NONCE.test(nonce)) return json(403, { error: "forbidden" });
  const { data: allowed, error: nonceErr } = await deps.db.rpc("jc_cron_nonce_use", { p_nonce: nonce, p_job: "push_send" });
  if (nonceErr) return json(500, { error: "gate_check_failed" });
  if (allowed !== true) return json(403, { error: "forbidden" });

  const now = deps.now ?? Date.now;
  const start = now();
  const budget = deps.budgetMs ?? BUDGET_MS;
  const timeoutMs = deps.timeoutMs ?? TIMEOUT_MS;
  let firstError: string | null = null;
  const note = (msg: string) => { if (firstError === null) firstError = msg.slice(0, 500); };
  let markError: string | null = null;      // kept apart, so it can't take the place of a sending error
  const markFailed = (e: unknown) => { markError ??= "mark: " + errName(e); };
  const rows: { id: number; outcome: RowOutcome }[] = [];
  const devices: DeviceReport[] = [];
  let people: Person[] = [];

  try {
    let vapid: Vapid | null = null;
    const { data: keys, error: keyErr } = await deps.db.rpc("jc_push_vapid");
    const k = keys as { public_key?: string | null; private_key?: string | null; open_key?: string | null } | null;
    if (keyErr) note("vapid: " + keyErr.message.slice(0, 200));
    else if (!k?.public_key || !k?.private_key) note("VAPID_KEY_MISSING");
    else vapid = { subject: SUBJECT, publicKey: k.public_key, privateKey: k.private_key };

    if (vapid) {
      const { data, error } = await deps.db.rpc("jc_push_claim", { p_limit: BATCH });
      if (error) note("claim: " + error.message);
      else people = Array.isArray(data) ? (data as Person[]).flatMap(apart) : [];
    }

    // NTK: without the key, or when signing fails, the link goes out without a mark
    let signer: CryptoKey | null = null;
    if (k?.open_key && people.length) try { signer = await markKey(k.open_key); } catch (e) { markFailed(e); }

    const auth = new Map<string, Promise<string>>();
    let next = 0;
    const worker = async () => {
      while (next < people.length) {
        const p = people[next++];
        if (now() - start > budget) { for (const it of p.items) rows.push({ id: it.id, outcome: "release" }); continue; }
        let mark: string | null = null;       // one per person and message, the same on all their devices
        if (signer) try { mark = await openMark(signer, p.items, now()); } catch (e) { markFailed(e); }
        const results: DeviceResult[] = [];
        for (const d of p.devices) {
          const out = await sendOne(deps, d, wirePayload(p.items, d, mark), vapid!, auth, timeoutMs, note);
          results.push(out.result);
          devices.push(out);
        }
        const outcome = personOutcome(results);
        for (const it of p.items) rows.push({ id: it.id, outcome });
      }
    };
    // allSettled: one worker failing must not stop the others mid-send, and every send is over before done is called
    const settled = await Promise.allSettled(
      Array.from({ length: Math.min(deps.concurrency ?? CONCURRENCY, Math.max(people.length, 1)) }, worker));
    for (const r of settled) if (r.status === "rejected") note("run: " + errName(r.reason));
  } catch (e) {
    note("run: " + errName(e));
  }
  // anything claimed but not reported (a malformed person, a crash) goes back for the next minute
  const reported = new Set(rows.map((r) => r.id));
  for (const p of people) for (const it of (Array.isArray(p?.items) ? p.items : [])) {
    if (typeof it?.id === "number" && !reported.has(it.id)) rows.push({ id: it.id, outcome: "release" });
  }

  // The sent state lives only in this call: one retry after a short pause, so a blip doesn't re-send the batch
  // 10 minutes later (code review M2).
  const error = [firstError, markError].filter(Boolean).join("; ") || null;
  const report = { p_results: { rows, devices, error } };
  let { data: summary, error: doneErr } = await deps.db.rpc("jc_push_done", report);
  if (doneErr) {
    await new Promise((r) => setTimeout(r, deps.doneRetryMs ?? 1000));
    ({ data: summary, error: doneErr } = await deps.db.rpc("jc_push_done", report));
  }
  if (doneErr) return json(500, { error: "done: " + doneErr.message, first_error: error });
  return json(error ? 500 : 200, { summary, error });
}
