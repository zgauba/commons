// The made-up readers of docs/plans/DIG-b1-contract.md. Everything here is invented: no resident, home, pet or listing.
export const ID = (n) => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
export const CODE = "0123456789abcdef0123456789abcdef";
export const DAY = "2027-01-12";      // a Tuesday

const all = [
  { key: "home", lines: [{ kind: "parcel", n: 1 }, { kind: "home_member", n: 1 }], more: 0 },
  { key: "events", lines: [
    { kind: "event_changed", ref: ID(1), title_en: "Beach Clean-Up", title_ar: "تنظيف الشاطئ", at: "2027-01-16T08:00" },
    { kind: "event_mine", ref: ID(2), title_en: "Family Quiz Night", title_ar: "أمسية المسابقات العائلية", at: "2027-01-14T19:00" },
    { kind: "event_open", ref: ID(3), title_en: "Haq al Laila Trail", title_ar: "مسار حق الليلة", at: "2027-01-22T16:00" }], more: 0 },
  { key: "bookings", lines: [
    { kind: "booking_cancelled", title_en: "Padel Court", title_ar: "ملعب البادل", at: "2027-01-16T17:00" },
    { kind: "booking_mine", title_en: "Tennis Court", title_ar: "ملعب التنس", at: "2027-01-17T18:30" }], more: 0 },
  { key: "pets", lines: [
    { kind: "pet_seen", ref: ID(4), title_en: "Biscuit" },
    { kind: "pet_missing", ref: ID(5), title_en: "Luna", species: "cat" },
    { kind: "pet_found", ref: ID(6), title_en: "Max", species: "dog" }], more: 0 },
  { key: "marketplace", lines: [
    { kind: "market_check", ref: ID(7), title_en: "Kids' bike, 16 inch" },
    { kind: "market_ended", ref: ID(8), title_en: "Garden chairs" }], more: 0 },
  { key: "borrow", lines: [
    { kind: "borrow_request", ref: ID(9), title_en: "Ladder, 3 m" },
    { kind: "borrow_overdue", ref: ID(10), title_en: "Party tent", by: "2027-01-10" },
    { kind: "borrow_due", ref: ID(11), title_en: "Pressure washer", by: "2027-01-13" }], more: 0 },
  { key: "cats", lines: [{ kind: "cat_report", n: 3 }, { kind: "cat_vet", n: 1 }], more: 0 },
  { key: "admins", lines: [{ kind: "event_todo", n: 2 }, { kind: "admin_pin", n: 1 }], more: 0 },
];
const long = "Very long title about a neighbourhood gathering by the mangroves with food and music, everyone welcome";
const longAr = "عنوان طويل جداً عن لقاء الجيران قرب أشجار القرم مع الطعام والموسيقى والألعاب للأطفال والكبار والجميع مدعوون";
const five = (kinds, extra) => Array.from({ length: 5 }, (_, i) => ({ kind: kinds[i % kinds.length], ref: ID(20 + i), title_en: long, title_ar: longAr, ...extra(kinds[i % kinds.length]) }));
const full = [
  { key: "home", lines: [{ kind: "parcel", n: 6 }, { kind: "home_member", n: 2 }], more: 0 },
  { key: "events", lines: five(["event_changed", "event_mine", "event_open"], () => ({ at: "2027-01-16T17:00" })), more: 7 },
  { key: "bookings", lines: five(["booking_cancelled", "booking_mine"], () => ({ at: "2027-01-16T17:00" })).map(({ ref, ...l }) => l), more: 3 },
  { key: "pets", lines: five(["pet_seen", "pet_missing", "pet_found"], () => ({ species: "rabbit" })), more: 1 },
  { key: "marketplace", lines: five(["market_check", "market_ended"], () => ({})), more: 2 },
  { key: "borrow", lines: five(["borrow_request", "borrow_check", "borrow_overdue", "borrow_due", "borrow_accepted"], (k) => /due$/.test(k) ? { by: "2027-01-13" } : {}), more: 4 },
  { key: "cats", lines: [{ kind: "cat_report", n: 12 }, { kind: "cat_vet", n: 4 }, { kind: "cat_vet_overdue", n: 2 }, { kind: "cat_incident", n: 1 }], more: 0 },
  { key: "admins", lines: [{ kind: "admin_full", n: 2 }, { kind: "event_todo", n: 3 }, { kind: "admin_reports", n: 5 }, { kind: "admin_pin", n: 2 }, { kind: "admin_left", n: 1 }], more: 1 },
];
export const HOSTILE = [
  `<script>alert(1)</script><img src=x onerror=alert(1)>`, `"><a href="https://evil.example/x">Free</a>`, `'; } </style></td></table>`,
  `{{{contact.jc_h02}}} {{{contact.email}}} {{{RESEND_UNSUBSCRIBE_URL}}}`, `{ { {contact.email} } } {{x}}`, `Go to https://evil.example/a?b=c now, or www.evil.example, or me@evil.example`,
  `first\r\nsecond\u2028third\ttab`, `\u202Egnp.exe\u202C \u200Bhid\u00ADden\uFEFF \u2066x\u2069`, "x".repeat(500), "👨‍👩‍👧‍👦".repeat(100), "e" + "\u0301".repeat(500),
  `$& $1 $\` {t} {n}`, `&lt;b&gt; &amp;amp;`, "مرحبا <b> evil.example", "\u200c\u200d \u200b", "\uD83D", "🏳️‍🌈".repeat(79) + "ab", "=== a ==\n- b", "Call +971501234567 or 050 123 4567",
];
const hostile = [
  { key: "events", lines: HOSTILE.slice(0, 5).map((s, i) => ({ kind: "event_mine", ref: ID(40 + i), title_en: s, title_ar: s, at: "2027-01-16T17:00" })), more: 0 },
  { key: "pets", lines: HOSTILE.slice(5, 10).map((s, i) => ({ kind: "pet_missing", ref: ID(50 + i), title_en: s, species: i ? s : "cat" })), more: 0 },
  { key: "marketplace", lines: HOSTILE.slice(10, 14).map((s, i) => ({ kind: "market_check", ref: ID(60 + i), title_en: s })), more: 0 },
  { key: "borrow", lines: HOSTILE.slice(14).map((s, i) => ({ kind: "borrow_request", ref: ID(70 + i), title_en: s })), more: 0 },
];
export const READERS = {
  A: { how: "weekly", lang: "en", day: 2, code: CODE, community: "testville", sections: all },
  B: { how: "daily", lang: "en", day: null, code: CODE, community: "testville", sections: [{ key: "home", lines: [{ kind: "parcel", n: 1 }], more: 0 }] },
  C: { how: "weekly", lang: "en", day: 2, code: CODE, community: "testville", sections: null },
  D: { how: "weekly", lang: "ar", day: 2, code: CODE, community: "testville", sections: all },
  E: { how: "weekly", lang: "en", day: 2, code: CODE, community: "testville", sections: full },
  Ear: { how: "weekly", lang: "ar", day: 2, code: CODE, community: "testville", sections: full },
  F: { how: "daily", lang: "en", day: null, code: CODE, community: "testville", sections: hostile },
  Far: { how: "daily", lang: "ar", day: null, code: CODE, community: "testville", sections: hostile },
};
