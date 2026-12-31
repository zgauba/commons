// Jubail Commons: the digest email, facts in, email out (DIG-b1, docs/plans/DIG-b1-contract.md). No imports, no web
// calls, no clock: tests/email/ runs this same file under Node. The facts are one reader's row from jc_digest_run_give;
// what a line may hold is DIG-a2's contract. Plain erasable TypeScript only (Node strips the types).
//
// Resend fills a Broadcast's layout with values kept on each contact, 2,048 bytes each. So an email is: layout() once
// per morning and language, and build() once per reader, whose text is cut into numbered pieces between two lines.

export type Lang = "en" | "ar";
export interface Line { kind: string; n?: number; ref?: string; title_en?: string; title_ar?: string; species?: string; at?: string; by?: string }
export interface Section { key: string; lines: Line[]; more?: number }
export interface Reader { how: string; lang: string; day?: number | null; code: string; community: string; sections: Section[] | null }
export interface Digest { lang: Lang; count: number; subject: string; html: string[]; text: string[] }

export const FROM = "Commons <digest@news.commons.ae>";
export const REPLY_TO = "hello@commons.ae";
export const SITE = "https://commons.ae";
export const PIECE_BYTES = 2048;       // Resend refuses more in one value (tested 2026-12-29)
export const HTML_PIECES = 20, TEXT_PIECES = 10;
export const TITLE_MAX = 80;

// Says which rule broke, never with what: a message can end up in a log.
export class DigestError extends Error {
  constructor(why: "reader" | "section" | "line" | "kind" | "key" | "size") { super("digest: " + why); this.name = "DigestError"; }
}

const HEX32 = /^[0-9a-f]{32}$/, COMMUNITY = /^[a-z][a-z0-9-]{1,30}$/;      // as jc_communities.id
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const KEYS = ["kind", "n", "ref", "title_en", "title_ar", "species", "at", "by"];
const ICON: Record<string, string> = { home: "home", events: "events", bookings: "bookings", pets: "pets", marketplace: "marketplace",
                                       borrow: "borrow", cats: "cats", admins: "organizer" };

// What each kind needs, and the address its link opens: the one the phone notification opens (tests compare the two).
type Shape = { needs: "n" | "event" | "court" | "thing"; url: (ref: string) => string };
const to = (path: string) => () => path;
const event = (r: string) => "/events/?id=" + r, pet = (r: string) => "/pets/?pet=" + r, listing = (r: string) => "/marketplace/?listing=" + r;
export const KINDS: Record<string, Shape> = {
  parcel: { needs: "n", url: to("/?from=parcel") }, home_member: { needs: "n", url: to("/home/?tab=household") },
  event_changed: { needs: "event", url: event }, event_mine: { needs: "event", url: event }, event_open: { needs: "event", url: event },
  booking_cancelled: { needs: "court", url: to("/bookings/?tab=mine") }, booking_mine: { needs: "court", url: to("/bookings/?tab=mine") },
  pet_seen: { needs: "thing", url: pet }, pet_missing: { needs: "thing", url: pet }, pet_found: { needs: "thing", url: pet },
  market_check: { needs: "thing", url: listing }, market_ended: { needs: "thing", url: listing },
  borrow_request: { needs: "thing", url: listing }, borrow_check: { needs: "thing", url: listing },
  borrow_overdue: { needs: "thing", url: listing }, borrow_due: { needs: "thing", url: listing },
  borrow_accepted: { needs: "thing", url: listing }, borrow_declined: { needs: "thing", url: listing },
  cat_report: { needs: "n", url: to("/cats/?tab=reports") }, cat_vet: { needs: "n", url: to("/cats/?tab=cats") },
  cat_vet_overdue: { needs: "n", url: to("/cats/?tab=cats") }, cat_incident: { needs: "n", url: to("/cats/?tab=log&kind=incident") },
  admin_full: { needs: "n", url: to("/admin/?open=households") }, event_todo: { needs: "n", url: to("/admin/?tab=events") },
  admin_reports: { needs: "n", url: to("/marketplace/?tab=reports") }, admin_pin: { needs: "n", url: to("/admin/?open=health") },
  admin_left: { needs: "n", url: to("/admin/?open=health") }, admin_moderation: { needs: "n", url: to("/admin/?open=health") },
};

// Per kind: [the bold sentence, or [for one, for more], the grey line, the link]. {t} title, {n} number, {w} day and
// time, {d} day, {s} animal. A {w} or {d} that isn't known takes its own sentence with it.
type Words = [string | [string, string], string, string];
export const TEXT = {
  en: {
    dir: "ltr", start: "left", brand: "Commons",
    sections: { home: "Your Home", events: "Events", bookings: "Bookings", pets: "Pets", marketplace: "Marketplace", borrow: "Borrow",
                cats: "Cats", admins: "Organizer Tools" } as Record<string, string>,
    lines: {
      parcel: [["A neighbour has a parcel for your home", "Neighbours have {n} parcels for your home"], "Open Commons to see where.", "See Parcels"],
      home_member: [["Someone joined your home", "{n} people joined your home"], "", "Open My Home"],
      event_changed: ["New date or time: {t}", "{w}. You're signed up.", "Open Event"],
      event_mine: ["{t}", "{w}. You're signed up.", "Open Event"],
      event_open: ["Sign-ups are open: {t}", "{w}.", "Sign Up"],
      booking_cancelled: ["Your booking was cancelled: {t}", "{w}.", "See My Bookings"],
      booking_mine: ["Your booking: {t}", "{w}.", "See My Bookings"],
      pet_seen: ["{t} was seen", "A neighbour sent a sighting.", "See Sighting"],
      pet_missing: ["{t}, {s}", "Have you seen this {s}?", "Help Look"],
      pet_found: ["{t} is home", "Thanks to everyone who looked.", "Open Pet Page"],
      market_check: ["Still available? {t}", "Confirm it to keep it listed.", "Update Listing"],
      market_ended: ["Your listing has ended: {t}", "You can list it again.", "Open Listing"],
      borrow_request: ["A neighbour would like to borrow: {t}", "", "Accept or Decline"],
      borrow_check: ["Still lending it? {t}", "Confirm it to keep it listed.", "Update Listing"],
      borrow_overdue: ["Overdue: {t}", "It was due back on {d}.", "See Details"],
      borrow_due: ["To return: {t}", "Due back on {d}.", "See Details"],
      borrow_accepted: ["Your request was accepted: {t}", "", "See Details"],
      borrow_declined: ["Not available this time: {t}", "", "See Details"],
      cat_report: [["1 cat report is waiting", "{n} cat reports are waiting"], "", "Review Reports"],
      cat_vet: [["1 cat has a vet date coming up", "{n} cats have a vet date coming up"], "", "See Cats"],
      cat_vet_overdue: [["1 cat has an overdue vet date", "{n} cats have an overdue vet date"], "", "See Cats"],
      cat_incident: [["1 road incident was logged", "{n} road incidents were logged"], "", "See Incidents"],
      admin_full: [["1 person is asking to join a full home", "{n} people are asking to join a full home"], "", "Answer Requests"],
      event_todo: [["1 event has ended and needs closing", "{n} events have ended and need closing"], "", "Open Events"],
      admin_reports: [["1 reported listing to check", "{n} reported listings to check"], "", "Review Reports"],
      admin_pin: [["1 home pin to check", "{n} home pins to check"], "", "Check Pins"],
      admin_left: [["1 person left a home", "{n} people left a home"], "See what needs doing.", "Open App Health"],
      admin_moderation: [["1 alert about Pets moderation", "{n} alerts about Pets moderation"], "", "Open App Health"],
    } as Record<string, Words>,
    untitled: { event: "an event", booking: "a court", pet: "a pet", market: "your item", lent: "your item", borrow: "an item" } as Record<string, string>,
    missing: "Missing", found: "Found", colon: ": ",
    species: { cat: "cat", dog: "dog", bird: "bird", rabbit: "rabbit", other: "pet" } as Record<string, string>, comma: ", ",
    more: "and {n} more",
    weekly: "Your week on Commons", daily: "Today on Commons",
    subject: ["{h}: 1 update", "{h}: {n} updates"], sub: ["1 update for you.", "{n} updates for you."],
    open: "Open Commons", run: "Run by the people who live here.", reply: "Reply to this email to reach a person.",
    why_weekly: "You get this because you turned on the weekly email. It comes on {day} mornings, only when there is something to say.",
    why_daily: "You get this because you turned on the daily email. It comes in the morning, only when there is something to say.",
    choose: "Choose What's In It", language: "Change Language", stop: "Stop These Emails", less: "Get This Weekly Instead",
    address: "Commons · Jubail Island, Abu Dhabi · hello@commons.ae",
    days: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    fullDays: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    fullMonths: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  },
  ar: {
    dir: "rtl", start: "right", brand: "كومنز",
    sections: { home: "منزلك", events: "الفعاليات", bookings: "الحجوزات", pets: "الحيوانات الأليفة", marketplace: "السوق", borrow: "الاستعارة",
                cats: "القطط", admins: "أدوات المنظمين" } as Record<string, string>,
    lines: {
      parcel: [["لدى أحد الجيران طرد لمنزلك", "طرود لمنزلك لدى الجيران: {n}"], "افتح كومنز لمعرفة المكان.", "عرض الطرود"],
      home_member: [["انضم شخص إلى منزلك", "أشخاص انضموا إلى منزلك: {n}"], "", "افتح منزلي"],
      event_changed: ["موعد جديد: {t}", "{w}. منزلك مسجّل.", "افتح الفعالية"],
      event_mine: ["{t}", "{w}. منزلك مسجّل.", "افتح الفعالية"],
      event_open: ["التسجيل مفتوح: {t}", "{w}.", "سجّل منزلك"],
      booking_cancelled: ["أُلغي حجزك: {t}", "{w}.", "عرض حجوزاتي"],
      booking_mine: ["حجزك: {t}", "{w}.", "عرض حجوزاتي"],
      pet_seen: ["مشاهدة جديدة: {t}", "أرسل أحد الجيران مشاهدة.", "عرض المشاهدة"],
      pet_missing: ["{t}، {s}", "هل من مشاهدة؟ معلومة صغيرة قد تساعد.", "ساعد في البحث"],
      pet_found: ["{t}، {s}", "شكراً لكل من ساعد في البحث.", "افتح الصفحة"],
      market_check: ["هل ما زال متاحاً؟ {t}", "أكّد ذلك لإبقائه معروضاً.", "حدّث الإعلان"],
      market_ended: ["انتهى إعلانك: {t}", "يمكنك نشره مجدداً.", "افتح الإعلان"],
      borrow_request: ["يرغب أحد الجيران في استعارة: {t}", "", "اقبل أو ارفض"],
      borrow_check: ["هل ما زلت تعيره؟ {t}", "أكّد ذلك لإبقائه معروضاً.", "حدّث الإعلان"],
      borrow_overdue: ["تأخرت إعادته: {t}", "كان موعد إعادته {d}.", "عرض التفاصيل"],
      borrow_due: ["للإعادة: {t}", "موعد إعادته {d}.", "عرض التفاصيل"],
      borrow_accepted: ["قُبل طلبك: {t}", "", "عرض التفاصيل"],
      borrow_declined: ["غير متاح هذه المرة: {t}", "", "عرض التفاصيل"],
      cat_report: ["بلاغات قطط بانتظار المراجعة: {n}", "", "راجع البلاغات"],
      cat_vet: ["قطط لها موعد بيطري قريب: {n}", "", "عرض القطط"],
      cat_vet_overdue: ["قطط فات موعدها البيطري: {n}", "", "عرض القطط"],
      cat_incident: ["حوادث طريق مسجّلة: {n}", "", "عرض الحوادث"],
      admin_full: ["طلبات انضمام إلى منزل مكتمل: {n}", "", "الرد على الطلبات"],
      event_todo: ["فعاليات انتهت وتحتاج إلى إغلاق: {n}", "", "افتح الفعاليات"],
      admin_reports: ["إعلانات مُبلّغ عنها للمراجعة: {n}", "", "راجع البلاغات"],
      admin_pin: ["دبابيس منازل للتحقق منها: {n}", "", "تحقق من الدبابيس"],
      admin_left: ["أشخاص غادروا منزلاً: {n}", "اطّلع على المطلوب.", "افتح صحة التطبيق"],
      admin_moderation: ["تنبيهات عن الإشراف على الحيوانات الأليفة: {n}", "", "افتح صحة التطبيق"],
    } as Record<string, Words>,
    untitled: { event: "فعالية", booking: "ملعب", pet: "حيوان أليف", market: "غرضك", lent: "غرضك", borrow: "غرض" } as Record<string, string>,
    missing: "مفقود", found: "عُثر عليه", colon: ": ",
    species: { cat: "قطة", dog: "كلب", bird: "طائر", rabbit: "أرنب", other: "حيوان أليف" } as Record<string, string>, comma: "، ",
    more: "والمزيد: {n}",
    weekly: "أسبوعك في كومنز", daily: "يومك في كومنز",
    subject: ["{h}: التحديثات ({n})", "{h}: التحديثات ({n})"], sub: ["التحديثات: {n}", "التحديثات: {n}"],
    open: "افتح كومنز", run: "يديره أهل المكان", reply: "رُدّ على هذه الرسالة للتواصل مع شخص حقيقي.",
    why_weekly: "تصلك هذه الرسالة لأنك فعّلت البريد الأسبوعي. تصل صباح كل {day}، وفقط عند وجود جديد.",
    why_daily: "تصلك هذه الرسالة لأنك فعّلت البريد اليومي. تصل صباحاً، وفقط عند وجود جديد.",
    choose: "اختر محتواها", language: "غيّر اللغة", stop: "أوقف هذه الرسائل", less: "اجعلها أسبوعية",
    address: "كومنز · جزيرة الجبيل، أبوظبي · hello@commons.ae",
    days: ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"],
    fullDays: ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"],
    months: ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"],
    fullMonths: ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"],
  },
};

// ---------- text ----------
const enc = new TextEncoder();
export const bytes = (s: string) => enc.encode(s).length;
const esc = (s: string) => s.replace(/[&<>"'{}]/g, (c) => "&#" + c.charCodeAt(0) + ";");
// a function as the replacement: "$&" typed into a title stays as typed
const put = (s: string, v: Record<string, string>) => s.replace(/\{([a-z]+)\}/g, (all, k) => Object.hasOwn(v, k) ? v[k] : all);

// What someone typed, as one line of plain words. Invisible and direction-changing characters go, except what emoji and
// some scripts need (the two joiners and the emoji style marks). A joiner after "." ":" "@" and "/", and inside a phone
// number, keeps a mail app from making a link of it, and braces lose their twins, so nothing reads as one of Resend's
// values. Cut by what the eye sees as one character.
const graphemes = new Intl.Segmenter("en", { granularity: "grapheme" });
export function typed(s: string | null | undefined): string {
  const flat = (s ?? "").replace(/\s+/g, " ").replace(/(?![\u200c\u200d\ufe0e\ufe0f])[\p{Cc}\p{Cf}\p{Cs}\p{Default_Ignorable_Code_Point}\u2800]/gu, "").replace(/([{}])\1+/g, "$1").replace(/((?:\p{M}[\u200c\u200d]*){4})[\p{M}\u200c\u200d]+/gu, "$1").trim();
  const all: string[] = [];
  let size = 0, cut = false;
  for (const g of graphemes.segment(flat)) {
    size += bytes(g.segment);
    if (all.length === TITLE_MAX || size > TITLE_MAX * 4) { cut = true; break; }     // bytes too: one emoji family is 25 of them
    all.push(g.segment);
  }
  const out = (cut ? all.slice(0, TITLE_MAX - 1).join("").trim() + "…" : all.join(""))
    .replace(/\p{Nd}(?:[ ()./_\p{Pd}\u00b7\u200c\u200d]*\p{Nd}){6,}/gu, (x) => x.replace(/\p{Nd}(?!$)/gu, "$&\u200c"))
    .replace(/([.:@/\u3002\uff0e\uff61\uff20])(?=[^\s\u200c])/g, "$1\u200c");
  return /[\p{L}\p{N}\p{S}\p{P}]/u.test(out) ? out : "";
}
// its own reading direction, whatever language stands around it
const apart = (s: string) => "\u2068" + s + "\u2069";

// Written out rather than with Intl, so the text never changes with the runtime's language data.
function dayOf(s: string | undefined, t: { days: string[]; months: string[] }): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? "");
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return null;
  return `${t.days[d.getUTCDay()]} ${d.getUTCDate()} ${t.months[d.getUTCMonth()]}`;
}
function whenOf(at: string | undefined, t: { days: string[]; months: string[]; comma: string }): string | null {
  const m = /^(\d{4}-\d{2}-\d{2})T((?:[01]\d|2[0-3]):[0-5]\d)$/.exec(at ?? ""), day = m && dayOf(m[1], t);
  return day ? day + t.comma + m![2] : null;
}

// ---------- one line ----------
interface Said { chip: "missing" | "found" | null; title: string; detail: string; label: string; url: string; button: boolean }
function say(l: Line, lang: Lang, open: (path: string) => string): Said {
  if (!l || typeof l !== "object") throw new DigestError("line");
  if (Object.keys(l).some((k) => !KEYS.includes(k))) throw new DigestError("key");
  if (typeof l.kind !== "string" || !Object.hasOwn(KINDS, l.kind)) throw new DigestError("kind");
  const t = TEXT[lang], shape = KINDS[l.kind], [title, detail, label] = t.lines[l.kind];
  if (shape.needs === "n" && !(Number.isInteger(l.n) && l.n! > 0)) throw new DigestError("line");
  if (shape.needs !== "n" && shape.needs !== "court" && !UUID.test(l.ref ?? "")) throw new DigestError("line");
  const w = whenOf(l.at, t), d = dayOf(l.by, t);
  if ((l.at != null && !w) || (l.by != null && !d)) throw new DigestError("line");
  const name = typed(lang === "ar" && typed(l.title_ar) ? l.title_ar : l.title_en);
  // no title that shows: a plain word, "your" only for what is the reader's own
  const plain = t.untitled[l.kind === "borrow_request" || l.kind === "borrow_check" ? "lent" : l.kind.split("_")[0]] ?? "";
  const v = { t: name ? apart(name) : plain, n: String(l.n), w: w ?? "", d: d ?? "",
              s: Object.hasOwn(t.species, l.species ?? "") ? t.species[l.species!] : t.species.other };
  const grey = detail.split(/(?<=[.?؟]) /).filter((x) => !(x.includes("{w}") && !w) && !(x.includes("{d}") && !d)).join(" ");
  return { chip: l.kind === "pet_missing" ? "missing" : l.kind === "pet_found" ? "found" : null,
           title: put(Array.isArray(title) ? title[l.n === 1 ? 0 : 1] : title, v).replace(/^[a-z]/, (c) => c.toUpperCase()), detail: put(grey, v), label,
           url: open(shape.url(l.ref ?? "")), button: l.kind === "event_open" };
}

// ---------- html ----------
const INK = "color:#1B1A16", MUTED = "color:#6A6456", GREEN = "color:#1C6B52";
const link = (url: string, label: string) => `<a class="kick" href="${esc(url)}" style="${GREEN};font-weight:700;text-decoration:underline">${esc(label)}</a>`;
const cardOpen = (key: string, name: string, img: string) =>
  `<table role="presentation" class="card" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FFFFFF" style="background-color:#FFFFFF;border:1px solid #E2D8C6;border-radius:16px;margin:0 0 14px"><tr><td style="padding:18px">` +
  `<div class="kick" style="${GREEN};font-size:22px;line-height:28px;font-weight:800"><img src="${img}icon-${ICON[key]}.png" width="26" height="26" alt="" style="border:0;vertical-align:middle"> &nbsp;${esc(name)}</div>`;
const cardClose = `</td></tr></table>`;
function lineHtml(s: Said, lang: Lang, first: boolean): string {
  const t = TEXT[lang];
  const chip = s.chip === "missing" ? `<div><span class="miss" style="display:inline-block;padding:1px 10px;border-radius:10px;background-color:#FBE4E3;color:#8E2624;font-size:13px;line-height:20px;font-weight:700">${esc(t.missing)}</span></div>`
    : s.chip === "found" ? `<div><span class="found" style="display:inline-block;padding:1px 10px;border-radius:10px;background-color:#DFF1E5;color:#14532D;font-size:13px;line-height:20px;font-weight:700">${esc(t.found)}</span></div>` : "";
  return `<div class="rule" style="${`margin:${first ? 12 : 14}px 0 0;padding:14px 0 0;border-top:1px solid #E2D8C6`}">${chip}` +
    `<div class="ink" style="${INK};font-size:17px;line-height:24px;font-weight:700;word-break:break-word">${esc(s.title)}</div>` +
    (s.detail ? `<div class="muted" style="${MUTED};font-size:15px;line-height:22px">${esc(s.detail)}</div>` : "") +
    (s.button ? `<div style="padding:12px 0 2px"><a class="btn" href="${esc(s.url)}" style="display:inline-block;padding:11px 20px;border-radius:12px;background-color:#1C6B52;color:#FBF7EF;font-weight:700;text-decoration:none">${esc(s.label)}</a></div>`
              : `<div style="padding:8px 0 0;font-size:15px;line-height:22px">${link(s.url, s.label)}</div>`) + `</div>`;
}

// ---------- cutting ----------
// Whole parts only: a part is a line, the top of a card or a block of the footer. null = one part alone is too big.
function pack(parts: string[], glue: string): string[] | null {
  const out: string[] = [];
  let now = "";
  for (const p of parts) {
    if (bytes(p) > PIECE_BYTES) return null;
    const next = now ? now + glue + p : p;
    if (now && bytes(next) > PIECE_BYTES) { out.push(now); now = p; } else now = next;
  }
  if (now) out.push(now);
  return out;
}
const filled = (p: string[], n: number) => [...p, ...Array(n - p.length).fill("")];

// ---------- one reader ----------
// null = nothing to say, no email. Throws DigestError for anything this file doesn't know: no email, never half a one.
export function build(r: Reader, o: { images?: string; htmlPieces?: number; textPieces?: number } = {}): Digest | null {
  if (!r.sections || !r.sections.length) return null;
  if ((r.lang !== "en" && r.lang !== "ar") || (r.how !== "daily" && r.how !== "weekly") || !HEX32.test(r.code ?? "") || !COMMUNITY.test(r.community ?? "")) throw new DigestError("reader");
  if (r.how === "weekly" && !(Number.isInteger(r.day) && r.day! >= 0 && r.day! <= 6)) throw new DigestError("reader");
  const lang: Lang = r.lang, t = TEXT[lang], img = (o.images ?? SITE + "/assets/email/");
  const maxH = o.htmlPieces ?? HTML_PIECES, maxT = o.textPieces ?? TEXT_PIECES;
  // MCO-c: every link names the reader's community, so a super admin's opens there and not in the one used last
  const open = (path: string) => SITE + path + (path.includes("?") ? "&" : "?") + "community=" + r.community;
  const sections = r.sections.map((s) => {
    if (!Object.hasOwn(ICON, s.key) || !Array.isArray(s.lines) || !s.lines.length) throw new DigestError("section");
    if (Object.keys(s).some((k) => !["key", "lines", "more"].includes(k))) throw new DigestError("key");
    if (s.more != null && !(Number.isInteger(s.more) && s.more >= 0)) throw new DigestError("section");
    return { key: s.key, said: s.lines.map((l) => say(l, lang, open)), more: s.more ?? 0 };
  });
  const count = sections.reduce((n, s) => n + s.said.length + s.more, 0), one = count === 1 ? 0 : 1;
  const heading = r.how === "weekly" ? t.weekly : t.daily, nums = { n: String(count), h: heading };
  const sub = put(t.sub[one], nums), own = (what: string) => `${open("/email/")}#${r.code}-${what}-${lang}-${r.how}`;   // read by commons/email/email.js
  const why = r.how === "weekly" ? put(t.why_weekly, { day: t.fullDays[r.day!] }) : t.why_daily;
  const feet: [string, string][] = [[t.choose, open("/home/?tab=app") + "#notifications"], [t.language, own("lang")],
    ...(r.how === "daily" ? [[t.less, own("weekly")] as [string, string]] : []), [t.stop, own("stop")]];

  for (;;) {
    const html = [`<h1 class="ink" style="margin:0;${INK};font-size:24px;line-height:32px;font-weight:800">${esc(heading)}</h1><div class="muted" style="padding:2px 0 14px;${MUTED};font-size:16px;line-height:24px">${esc(sub)}</div>`];
    const text = [heading + "\n" + sub];
    for (const s of sections) {
      const name = t.sections[s.key];
      html.push(cardOpen(s.key, name, img), ...s.said.map((x, i) => lineHtml(x, lang, i === 0)));
      s.said.forEach((x, i) => text.push((i ? "" : `\n== ${name} ==\n`) + "- " + (x.chip ? t[x.chip] + t.colon : "") + x.title +
        (x.detail ? "\n  " + x.detail : "") + `\n  ${x.label}: ${x.url}`));
      if (s.more) {
        const m = put(t.more, { n: String(s.more) });
        html.push(`<div class="muted" style="padding:12px 0 0;${MUTED};font-size:15px;line-height:22px">${esc(m)}</div>`);
        text.push("  " + m);
      }
      html.push(cardClose);
    }
    html.push(`<table role="presentation" class="card2" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid #E2D8C6;border-radius:12px"><tr><td align="center" style="padding:0"><a class="ink" href="${esc(open("/"))}" style="display:block;padding:12px;${INK};font-weight:700;text-decoration:none">${esc(t.open)}</a></td></tr></table>`,
      `<div class="rule" style="margin:26px 0 0;padding:20px 0 0;border-top:1px solid #E2D8C6;font-size:14px;line-height:22px"><div class="ink" style="${INK};font-weight:700">${esc(t.run)}</div><div class="muted" style="${MUTED}">${esc(t.reply)}</div><div class="muted" style="${MUTED};padding:10px 0 0">${esc(why)}</div></div>`,
      `<div style="padding:10px 0 0;font-size:14px;line-height:30px">${feet.map(([l, u]) => `<span style="white-space:nowrap">${link(u, l)}</span>`).join(" &nbsp; ")}</div>`,
      `<div class="muted" style="${MUTED};padding:10px 0 0;font-size:13px;line-height:20px">${esc(t.address)}</div>`);
    text.push(`\n${t.open}: ${open("/")}\n\n${t.run}\n${t.reply}\n${why}\n`, feet.map(([l, u]) => `${l}: ${u}`).join("\n"), "\n" + t.address);
    const h = pack(html, ""), x = pack(text, "\n");
    if (h && x && h.length <= maxH && x.length <= maxT)
      return { lang, count, subject: put(t.subject[one], nums), html: filled(h, maxH), text: filled(x, maxT) };
    // too long: the fullest section gives up its last line, and says so
    const big = sections.reduce((a, b) => b.said.length > a.said.length ? b : a);
    if (big.said.length < 2) throw new DigestError("size");
    big.said.pop(); big.more++;
  }
}

// ---------- the layout, one per morning and language ----------
export const pieceKey = (part: "h" | "t", i: number) => `jc_${part}${String(i + 1).padStart(2, "0")}`;
const slot = (k: string) => `{{{contact.${k}}}}`;
const slots = (part: "h" | "t", n: number, glue: string) => Array.from({ length: n }, (_, i) => slot(pieceKey(part, i))).join(glue);

// day: the morning's date in the community, "YYYY-MM-DD"
export function layout(lang: Lang, day: string, o: { images?: string; htmlPieces?: number; textPieces?: number } = {}): { html: string; text: string } {
  const t = TEXT[lang], date = dayOf(day, { days: lang === "ar" ? t.days : t.fullDays, months: t.fullMonths }), img = (o.images ?? SITE + "/assets/email/");
  if (!date) throw new DigestError("reader");
  const word = lang === "ar" ? { file: "wordmark-ar", w: 71, h: 27 } : { file: "wordmark-en", w: 146, h: 22 };
  const font = "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
  const html = `<!DOCTYPE html>
<html lang="${lang}" dir="${t.dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">
<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">
<title>${esc(t.brand)}</title>
<style>
:root{color-scheme:light dark;supported-color-schemes:light dark}
@media (prefers-color-scheme:dark){
.bg{background-color:#141210!important}
.card{background-color:#1F1C17!important;border-color:#3B352C!important}
.card2,.rule{border-color:#3B352C!important}
.ink{color:#F6F2E9!important}
.muted{color:#A9A294!important}
.kick{color:#6FCF8F!important}
.btn{background-color:#3E9B76!important;color:#06231B!important}
.miss{background-color:#3A1D1B!important;color:#F5A3A3!important}
.found{background-color:#173524!important;color:#8FE0AA!important}
}
</style></head>
<body class="bg" style="margin:0;padding:0;background-color:#FBF7EF;-webkit-text-size-adjust:100%">
<table role="presentation" class="bg" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FBF7EF" style="background-color:#FBF7EF"><tr><td align="center" style="padding:28px 20px 32px">
<!--[if mso]><table role="presentation" width="520" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td width="520"><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
<tr><td align="center" style="padding:0 0 10px"><img src="${img}ring.png" width="56" height="56" alt="" style="display:block;border:0"></td></tr>
<tr><td align="center" style="padding:0 0 10px;${font}"><img src="${img}${word.file}.png" width="${word.w}" height="${word.h}" alt="${esc(t.brand)}" style="display:block;border:0;color:#3E9B76;font-size:22px;line-height:${word.h}px;font-weight:800;text-align:center"></td></tr>
<tr><td align="center" class="muted" style="padding:0 0 28px;${font};${MUTED};font-size:14px;line-height:20px">${esc(date)}</td></tr>
<tr><td dir="${t.dir}" align="${t.start}" style="${font};text-align:${t.start}">${slots("h", o.htmlPieces ?? HTML_PIECES, "")}</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body></html>`;
  return { html, text: `${t.brand} · ${date}\n\n${slots("t", o.textPieces ?? TEXT_PIECES, "\n")}` };
}

// What the reader gets, as Resend puts it together: for tests and pictures. One pass, like Resend's.
export function filledIn(l: { html: string; text: string }, d: Digest): { html: string; text: string } {
  const v: Record<string, string> = {};
  d.html.forEach((p, i) => v[pieceKey("h", i)] = p);
  d.text.forEach((p, i) => v[pieceKey("t", i)] = p);
  const fill = (s: string) => s.replace(/\{\{\{contact\.([a-z0-9_]+)\}\}\}/g, (_, k) => v[k] ?? "");
  return { html: fill(l.html), text: fill(l.text).trimEnd() + "\n" };
}
