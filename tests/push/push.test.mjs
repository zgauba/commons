// WP-c sender tests (contract docs/plans/WP-c-contract.md rows 4, 5, 6). Run: (cd tests/push && npm ci && node --test)
// The function's own logic file (push.ts) runs here under Node (types stripped), with the pinned Web Push library,
// a fake database client and a local HTTP server standing in for the push services.
import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { readdirSync, readFileSync } from "node:fs";
import { createHmac, webcrypto } from "node:crypto";
import * as lib from "@block65/webcrypto-web-push";
import * as push from "../../supabase/commons/functions/jc-push-send/push.ts";

const subtle = webcrypto.subtle;
const b64u = (b) => Buffer.from(b).toString("base64url");
const unb64u = (s) => new Uint8Array(Buffer.from(s.replace(/\s+/g, ""), "base64url"));
const UUID = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b";

async function vapidPair() {
  const kp = await subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const jwk = await subtle.exportKey("jwk", kp.privateKey);
  return { subject: push.SUBJECT, publicKey: b64u(await subtle.exportKey("raw", kp.publicKey)), privateKey: jwk.d,
           verifyKey: kp.publicKey };
}
async function devicePair() {
  const kp = await subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const auth = webcrypto.getRandomValues(new Uint8Array(16));
  return { p256dh: b64u(await subtle.exportKey("raw", kp.publicKey)), auth: b64u(auth), privateKey: kp.privateKey,
           rawPublic: new Uint8Array(await subtle.exportKey("raw", kp.publicKey)), authBytes: auth };
}
async function hkdf(salt, ikm, info, len) {
  const key = await subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, len * 8));
}
// RFC 8291 §3 receiver side, written independently of the library (Web Crypto HKDF, not the library's).
async function decrypt(body, dev) {
  const salt = body.slice(0, 16), idlen = body[20], asPublic = body.slice(21, 21 + idlen), ct = body.slice(21 + idlen);
  const asKey = await subtle.importKey("raw", asPublic, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdh = new Uint8Array(await subtle.deriveBits({ name: "ECDH", public: asKey }, dev.privateKey, 256));
  const keyInfo = new Uint8Array([...new TextEncoder().encode("WebPush: info\0"), ...dev.rawPublic, ...asPublic]);
  const ikm = await hkdf(dev.authBytes, ecdh, keyInfo, 32);
  const cek = await hkdf(salt, ikm, new TextEncoder().encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, new TextEncoder().encode("Content-Encoding: nonce\0"), 12);
  const k = await subtle.importKey("raw", cek, "AES-GCM", false, ["decrypt"]);
  const padded = new Uint8Array(await subtle.decrypt({ name: "AES-GCM", iv: nonce }, k, ct));
  const end = padded.lastIndexOf(2);
  assert.ok(padded.slice(end + 1).every((x) => x === 0), "padding after the delimiter is zeroes");
  return { text: new TextDecoder().decode(padded.slice(0, end)), recordSize: new DataView(body.buffer, body.byteOffset).getUint32(16),
           total: body.length };
}

// ---------- row 4: payloads ----------
test("payload: test row is exactly the agreed EN payload, Arabic twin by device language", () => {
  const it = [{ id: 1, kind: "test", ref: "", n: 1 }];
  assert.deepEqual(push.buildPayload(it, "en"), { title: "Commons", body: "Test notification: it works.", url: "/home/", tag: "test" });
  assert.deepEqual(push.buildPayload(it, "ar"), { title: "كومنز", body: "إشعار تجريبي: إنه يعمل.", url: "/home/", tag: "test" });
});

test("payload: every kind, both languages, same-origin path, only title + fixed sentence", () => {
  const ev = { ref: UUID, n: 1, title_en: "Haq al Laila", title_ar: "حق الليلة",
               home_number: "V-117", display_name: "Sample Neighbour", households: 42 };   // must never leak
  const cases = [
    [{ ...ev, id: 1, kind: "event_open" }, "Sign-ups are open.", "التسجيل مفتوح الآن.", "/events/?id=" + UUID, "event_open:" + UUID],
    [{ ...ev, id: 2, kind: "event_changed" }, "The date or time has changed.", "تغيّر موعد الفعالية أو وقتها.", "/events/?id=" + UUID, "event_changed:" + UUID],
    [{ ...ev, id: 3, kind: "event_starting" }, "Starts in about 2 hours.", "تبدأ بعد ساعتين تقريبًا.", "/events/?id=" + UUID, "event_starting:" + UUID],
  ];
  for (const [item, en, ar, url, tag] of cases) {
    assert.deepEqual(push.buildPayload([item], "en"), { title: "Haq al Laila", body: en, url, tag });
    assert.deepEqual(push.buildPayload([item], "ar"), { title: "حق الليلة", body: ar, url, tag });
  }
  assert.deepEqual(push.buildPayload([{ id: 4, kind: "event_todo", ref: "", n: 1 }], "en"),
    { title: "Commons", body: "1 new organizer to-do", url: "/admin/?tab=events", tag: "event_todo" });
  assert.deepEqual(push.buildPayload([{ id: 4, kind: "event_todo", ref: "", n: 3 }], "ar").body, "مهام جديدة للمنظمين: 3");
  assert.deepEqual(push.buildPayload([{ id: 5, kind: "test", ref: "", n: 1 }, { id: 6, kind: "event_todo", ref: "", n: 3 }], "en"),
    { title: "Commons", body: "4 updates on Commons", url: "/home/", tag: "updates" });
  assert.equal(push.buildPayload([{ ...ev, id: 7, kind: "event_open", title_ar: null }], "ar").title, "Haq al Laila", "AR falls back to EN title");
  assert.equal(push.buildPayload([{ ...ev, id: 8, kind: "event_open", title_en: "x".repeat(200) }], "en").title.length, 80);
  assert.equal(push.buildPayload([{ ...ev, id: 8, kind: "event_open", title_en: "🎃".repeat(100) }], "en").title, "🎃".repeat(80), "no split emoji");
  assert.deepEqual(push.buildPayload([{ id: 10, kind: "some_future_kind", ref: "", n: 1 }], "en"),
    { title: "Commons", body: "There's an update on Commons.", url: "/home/", tag: "updates" }, "unknown kind is not the test text");
  // a bad ref never becomes a URL
  assert.equal(push.buildPayload([{ ...ev, id: 9, kind: "event_open", ref: "//evil.com" }], "en").url, "/home/");
  for (const lang of ["en", "ar"]) for (const it of [...cases.map((c) => c[0]), { id: 4, kind: "event_todo", ref: "", n: 2 }]) {
    const p = push.buildPayload([it], lang);
    assert.deepEqual(Object.keys(p).sort(), ["body", "tag", "title", "url"]);
    assert.match(p.url, /^\/(?!\/)/);
    const text = JSON.stringify(p);
    for (const leak of ["V-117", "Sample Neighbour", "42"]) assert.ok(!text.includes(leak), `${leak} leaked: ${text}`);
  }
});

// ---------- NTF-a rows 5 and 6: courts and pets ----------
test("payload: the five Courts and Pets kinds, exact text, address and tag, EN and AR", () => {
  const extra = { ref: UUID, n: 1, home_number: "V-117", display_name: "Sample Neighbour", cancel_reason: "BLOCKED: private party",
                  note: "near the blue gate", last_seen_note: "by the canal", lat: 24.53, lng: 54.43 };   // must never leak
  const court = { ...extra, title_en: "Seef Tennis", title_ar: "تنس السيف", at: "2026-01-17T17:00" };
  const luna = { ...extra, title_en: "Luna", title_ar: null, species: "cat" };
  const cases = [
    [{ ...court, id: 1, kind: "booking_cancelled" }, "Seef Tennis", "Your booking on Sat 17 Jan, 17:00 was cancelled.",
      "تنس السيف", "أُلغي حجزك يوم السبت 17 يناير، 17:00.", "/bookings/?tab=mine"],
    [{ ...court, id: 2, kind: "booking_soon", at: "2026-01-17T18:00" }, "Seef Tennis", "Your booking starts at 18:00.",
      "تنس السيف", "يبدأ حجزك الساعة 18:00.", "/bookings/?tab=mine"],
    [{ ...luna, id: 3, kind: "pet_missing" }, "Luna is missing", "Have you seen this cat? Tap to help.",
      "حيوان أليف مفقود: Luna", "هل رأيت هذه القطة؟ اضغط للمساعدة.", "/pets/?pet=" + UUID],
    [{ ...luna, id: 4, kind: "pet_seen" }, "Luna was seen", "A neighbour sent a sighting. Tap to see it.",
      "مشاهدة جديدة: Luna", "أرسل أحد الجيران مشاهدة. اضغط لعرضها.", "/pets/?pet=" + UUID],
    [{ ...luna, id: 5, kind: "pet_found" }, "Luna has been found", "Thanks for looking.",
      "تم العثور على Luna", "شكراً لمساعدتك في البحث.", "/pets/?pet=" + UUID],
  ];
  for (const [item, enTitle, en, arTitle, ar, url] of cases) {
    const tag = item.kind + ":" + UUID;
    assert.deepEqual(push.buildPayload([item], "en"), { title: enTitle, body: en, url, tag });
    assert.deepEqual(push.buildPayload([item], "ar"), { title: arTitle, body: ar, url, tag });
    for (const lang of ["en", "ar"]) {
      const text = JSON.stringify(push.buildPayload([item], lang));
      for (const leak of ["V-117", "Sample", "private party", "BLOCKED", "blue gate", "canal", "24.53", "54.43"]) {
        assert.ok(!text.includes(leak), `${leak} leaked: ${text}`);
      }
    }
    assert.equal(push.buildPayload([{ ...item, ref: "//evil.com" }], "en").url, "/home/", "a bad ref never becomes an address");
  }
});

// ---------- NTF-b rows 5 and 6: Marketplace and Borrow ----------
test("payload: the eight Marketplace and Borrow kinds, exact text, the listing's own address, EN and AR; nothing else shows", () => {
  const LISTING = "9b2f0c1e-1111-4222-8333-444455556666";
  const extra = { ref: UUID, listing: LISTING, n: 1, title_en: "Dining $& table", title_ar: null, home: "V-117", borrower: "Sample Neighbour",
                  contact: "+971509998877", price_aed: 73219, description: "by the gate" };   // must never leak
  const cases = {
    market_check: ["Still available? Tap to keep it listed.", "هل ما زال متاحاً؟ اضغط لإبقائه معروضاً."],
    market_ended: ["Your listing has ended. Tap to relist it.", "انتهى إعلانك. اضغط لإعادة نشره."],
    borrow_request: ["A neighbour would like to borrow it. Tap to answer.", "يرغب أحد الجيران في استعارته. اضغط للرد."],
    borrow_accepted: ["Your request was accepted. Tap for details.", "قُبل طلبك. اضغط للتفاصيل."],
    borrow_declined: ["It isn't available this time.", "غير متاح هذه المرة."],
    borrow_due: ["Due back tomorrow.", "موعد إعادته غداً."],
    borrow_overdue: ["It was due back yesterday.", "كان موعد إعادته أمس."],
    borrow_check: ["Still lending it? Tap to keep it listed.", "هل ما زلت تعيره؟ اضغط لإبقائه معروضاً."],
  };
  for (const [kind, [en, ar]] of Object.entries(cases)) {
    const item = { ...extra, id: 1, kind }, tag = kind + ":" + UUID, url = "/marketplace/?listing=" + LISTING;
    // the whole payload, so nothing in `extra` can be in it
    assert.deepEqual(push.buildPayload([item], "en"), { title: "Dining $& table", body: en, url, tag });
    assert.deepEqual(push.buildPayload([item], "ar"), { title: "Dining $& table", body: ar, url, tag });
    assert.equal(push.buildPayload([{ ...item, n: 3 }], "en").body, en, "several requests read as one");
    assert.equal(push.buildPayload([{ ...item, title_en: "\u202e " }], "en").title, kind.startsWith("market_") ? "Your listing" : "Borrow");
    for (const bad of [{ listing: "//evil.com" }, { listing: null }, { listing: undefined }, { ref: "//evil.com" }]) {
      assert.equal(push.buildPayload([{ ...item, ...bad }], "en").url, "/home/", "a bad id never becomes an address");
    }
  }
  assert.equal(push.buildPayload([{ ...extra, id: 1, kind: "borrow_due" }, { ...extra, id: 2, kind: "market_check" }], "en").body, "2 updates on Commons");
});

// ---------- NTF-c rows 7 and 8: Your home, Cats, Organizer Tools ----------
const CAT = "3c4d5e6f-2222-4333-8444-555566667777";
const LAST_NINE = {   // kind → [title EN, title AR, text EN, text AR, address]; extra = what the row says beyond its kind
  home_member: ["Your home", "منزلك", "Someone joined your home on Commons. Tap to see who.", "انضم شخص إلى منزلك على كومنز. اضغط لمعرفة من هو.", "/home/?tab=household"],
  cat_report: ["Cats", "القطط", "New cat report. Tap to open the reports.", "بلاغ جديد عن قطة. اضغط لفتح البلاغات.", "/cats/?tab=reports"],
  cat_incident: ["Cats", "القطط", "A road incident was logged. Tap to see it.", "سُجّل حادث طريق. اضغط لعرضه.", "/cats/?tab=log&kind=incident"],
  cat_problem: ["Cats", "القطط", "A problem was flagged on a feeding visit. Tap to see it.", "أُبلغ عن مشكلة في زيارة إطعام. اضغط لعرضها.", "/cats/?tab=log&kind=problem"],   // CVP
  admin_pin: ["Organizer Tools", "أدوات المنظمين", "A home's pin looks wrong. Tap to check it.", "دبوس أحد المنازل يبدو غير صحيح. اضغط للتحقق منه.", "/admin/?open=health"],
  admin_left: ["Organizer Tools", "أدوات المنظمين", "Someone left a home. Tap to see what to do.", "غادر شخص أحد المنازل. اضغط لمعرفة المطلوب.", "/admin/?open=health"],
  admin_reports: ["Organizer Tools", "أدوات المنظمين", "Several reports about listings came in within an hour. Tap to check.", "وصلت عدة بلاغات عن إعلانات خلال ساعة. اضغط للتحقق.", "/marketplace/?tab=reports"],
  admin_moderation: ["Organizer Tools", "أدوات المنظمين", "A lot of Pets moderation in the last day. Tap to check.", "إشراف كثير على الحيوانات الأليفة خلال اليوم الماضي. اضغط للتحقق.", "/admin/?open=health"],
  admin_full: ["Organizer Tools", "أدوات المنظمين", "Someone is asking to join a full home. Tap to approve or decline.", "يطلب شخص الانضمام إلى منزل اكتمل عدد أفراده. اضغط للموافقة أو الرفض.", "/admin/?open=households"],   // NTF-d
};
const WEEK = ["Cats", "القطط", "A vet date is coming up. Tap to see which cats.", "اقترب موعد بيطري. اضغط لمعرفة القطط."];
const TODAY = ["Cats", "القطط", "A vet date is today. Tap to see which cats.", "هناك موعد بيطري اليوم. اضغط لمعرفة القطط."];
const LAST_NINE_ROWS = [
  ...Object.entries(LAST_NINE).map(([kind, w]) => [{ kind }, ...w]),
  [{ kind: "cat_vet_due", today: false, list: true }, ...WEEK, "/cats/?tab=cats"],
  [{ kind: "cat_vet_due", today: true, list: true }, ...TODAY, "/cats/?tab=cats"],
  [{ kind: "cat_vet_due", today: false, cat: CAT }, ...WEEK, "/cats/?cat=" + CAT],
  [{ kind: "cat_vet_due", today: true, cat: CAT }, ...TODAY, "/cats/?cat=" + CAT],
];
test("payload: the last nine kinds, exact text and address, EN and AR; never a name, a home, a place or a note", () => {
  const extra = { id: 1, ref: "", n: 1, title_en: "Caramel", title_ar: "كراميل", home: "V-117", member: "Sample Neighbour",
                  place: "Behind the souk", note: "limping", clinic: "Sample Vet" };   // must never show
  for (const [row, enTitle, arTitle, en, ar, url] of LAST_NINE_ROWS) {
    // the whole payload, so nothing in `extra` can be in it
    assert.deepEqual(push.buildPayload([{ ...extra, ...row }], "en"), { title: enTitle, body: en, url, tag: row.kind });
    assert.deepEqual(push.buildPayload([{ ...extra, ...row }], "ar"), { title: arTitle, body: ar, url, tag: row.kind });
    assert.equal(push.buildPayload([{ ...extra, ...row, n: 7 }], "en").body, en, "several read as one");
  }
  for (const cat of ["//evil.com", null, undefined]) {
    assert.equal(push.buildPayload([{ ...extra, kind: "cat_vet_due", today: false, cat }], "en").url, "/cats/?tab=cats", "a bad id never becomes an address");
  }
  assert.deepEqual(push.buildPayload([{ ...extra, kind: "cat_report" }, { ...extra, id: 2, kind: "admin_pin" }], "en"),
    { title: "Commons", body: "2 updates on Commons", url: "/home/", tag: "updates" });
});

// ---------- DIG-b3 row 14: the digest needs a look ----------
const ALARMS = {   // what → [item, EN, AR], after "The digest needs a look: "
  reports: [{ n: 2, holds: true }, "everyone is on hold after 2 spam reports", "أُوقف البريد عن الجميع بسبب بلاغات عن بريد مزعج (2)"],
  bounces: [{ n: 4, holds: true }, "everyone is on hold after 4 emails that came back", "أُوقف البريد عن الجميع بسبب رسائل لم تصل (4)"],
  refused: [{ why: "key", holds: true }, "Resend refused us (the key) and everyone is on hold", "رفض Resend طلباتنا (المفتاح) وأُوقف البريد عن الجميع"],
  code_report: [{ n: 1 }, "a code was reported as spam, no codes for 24 hours", "أُبلغ عن أحد الرموز كبريد مزعج، فأُوقف إرسال الرموز 24 ساعة"],
  code_account: [{}, "an account gets no more codes, two came back", "لن يحصل أحد الحسابات على رموز أخرى، فقد تعذّر وصول رمزين"],
  codes: [{}, "codes are stopped, too many came back", "أُوقف إرسال الرموز، فقد تعذّر وصول عدد كبير منها"],
  no_run: [{}, "readers were due this morning and nothing was sent", "كان هناك قراء بانتظار البريد هذا الصباح ولم يُرسل شيء"],
  run: [{}, "a morning's run isn't finished", "لم يكتمل إرسال أحد الصباحات"],
  twice: [{}, "a morning's email may have gone out twice", "ربما أُرسل بريد أحد الصباحات مرتين"],
  count: [{}, "some of a morning's emails may not have gone out", "ربما لم تُرسل بعض رسائل أحد الصباحات"],
  strangers: [{}, "Resend has many contacts we don't know, none was deleted", "لدى Resend جهات اتصال كثيرة لا نعرفها، ولم يُحذف أي منها"],
  ids: [{}, "Resend gave an id we can't read", "أرسل Resend معرّفاً لا يمكننا قراءته"],
  webhook: [{}, "Resend's messages are switched off", "رسائل Resend إلينا متوقفة"],
  check: [{}, "the daily check with Resend hasn't worked for 3 days", "لم تنجح المراجعة اليومية مع Resend منذ 3 أيام"],
  messages: [{}, "a message from Resend couldn't be recorded", "تعذّر تسجيل رسالة من Resend"],
  stuck: [{}, "a contact couldn't be deleted for 3 days", "تعذّر حذف إحدى جهات الاتصال منذ 3 أيام"],
  code_lost: [{}, "a code couldn't be emailed", "تعذّر إرسال أحد الرموز"],
  codes_full: [{}, "today's 70 codes are used", "استُخدمت رموز اليوم كلها، وعددها 70"],
  report: [{}, "one spam report", "بلاغ واحد عن بريد مزعج"],
  readers: [{}, "800 of 1,000 readers", "بلغ عدد القراء 800 من 1,000"],
  by_hand: [{}, "someone put it on hold by hand", "أوقفه أحدهم يدوياً"],
};
const LOOK = ["The digest needs a look", "بريد كومنز يحتاج إلى مراجعة"], HEALTH = { url: "/admin/?open=health", tag: "digest_alarm" };
const digestItem = (...alarms) => ({ id: 1, kind: "digest_alarm", ref: "", n: 1, alarms: alarms.map((a, i) => ({ id: i + 1, ...a })) });
const digestSays = (items, en, ar) => {
  assert.deepEqual(push.buildPayload(items, "en"), { title: "Commons", body: en, ...HEALTH });
  if (ar) assert.deepEqual(push.buildPayload(items, "ar"), { title: "كومنز", body: ar, ...HEALTH });
};
test("payload: every alarm the database allows has its words, exact, EN and AR; nothing else of the row shows", () => {
  const sql = readFileSync(new URL("../../supabase/commons/migrations/20261231110000_digb4_sender.sql", import.meta.url), "utf8");
  const allowed = /jc_digest_alarms_what_check check \(what in \(([^)]+)\)/.exec(sql)[1].match(/[a-z_]+/g);
  assert.deepEqual(Object.keys(ALARMS).sort(), allowed.sort());
  for (const [what, [more, en, ar]] of Object.entries(ALARMS)) {
    const extra = { address: "ana@home.test", home: "V-117", name: "Sample Neighbour", community: "e2e" };   // must never show
    digestSays([digestItem({ what, ...more, ...extra })], `${LOOK[0]}: ${en}.`, `${LOOK[1]}: ${ar}.`);
  }
});
test("payload: the owner reads why Resend refused, and 'on hold' only while everyone is", () => {
  const why = { key: ["the key", "المفتاح"], limit: ["the contact limit", "حد جهات الاتصال"], domain: ["the domain", "النطاق"], closed: ["the account is closed", "الحساب مغلق"],
    unknown: ["no reason given", "دون ذكر السبب"], undefined: ["no reason given", "دون ذكر السبب"] };
  for (const [w, [en, ar]] of Object.entries(why)) {
    digestSays([digestItem({ what: "refused", why: w })], `${LOOK[0]}: Resend refused us (${en}).`, `${LOOK[1]}: رفض Resend طلباتنا (${ar}).`);
    digestSays([digestItem({ what: "refused", why: w, holds: true })], `${LOOK[0]}: Resend refused us (${en}) and everyone is on hold.`);
  }
  digestSays([digestItem({ what: "reports", n: 3 })], "The digest needs a look: 3 spam reports.", `${LOOK[1]}: بلاغات عن بريد مزعج (3).`);
  digestSays([digestItem({ what: "bounces", n: 3 })], "The digest needs a look: 3 emails that came back.", `${LOOK[1]}: رسائل لم تصل (3).`);
  digestSays([digestItem({ what: "code_report", n: 2 })], "The digest needs a look: codes are stopped, 2 accounts reported one as spam.", `${LOOK[1]}: أُوقف إرسال الرموز، عدد الحسابات التي أبلغت عن بريد مزعج: 2.`);
  // the reports are gone from the record by now: no made-up number
  for (const n of [undefined, null, 0, 1, "x"]) digestSays([digestItem({ what: "reports", n, holds: true })], "The digest needs a look: everyone is on hold after spam reports.");
});
test("payload: several alarms: a hold first, then the most serious", () => {
  const three = [{ what: "report" }, { what: "no_run" }, { what: "bounces", n: 4, holds: true }];
  digestSays([digestItem(...three)], "The digest needs a look: everyone is on hold after 4 emails that came back. And 2 more to look at.", `${LOOK[1]}: أُوقف البريد عن الجميع بسبب رسائل لم تصل (4). وأمور أخرى للمراجعة: 2.`);
  digestSays([digestItem({ what: "reports", n: 2 }, { what: "refused", why: "key", holds: true })], "The digest needs a look: Resend refused us (the key) and everyone is on hold. And 1 more to look at.");
  digestSays([digestItem({ what: "readers" }, { what: "codes" })], "The digest needs a look: codes are stopped, too many came back. And 1 more to look at.");
});
test("payload: alarms that the number already covers aren't counted again; two of a kind without a number are", () => {
  const two = [{ what: "code_report", n: 2 }, { what: "code_report", n: 2 }], said = "The digest needs a look: codes are stopped, 2 accounts reported one as spam.";
  digestSays([digestItem(...two)], said, `${LOOK[1]}: أُوقف إرسال الرموز، عدد الحسابات التي أبلغت عن بريد مزعج: 2.`);
  digestSays([digestItem(two[0], { what: "code_lost" }, two[1], { what: "some_future_alarm" })], said + " And 2 more to look at.");
  digestSays([digestItem({ what: "code_account" }, { what: "code_account" })], "The digest needs a look: an account gets no more codes, two came back. And 1 more to look at.");
  digestSays([digestItem({ what: "code_report", n: 1 }, { what: "code_report", n: 1 })], "The digest needs a look: a code was reported as spam, no codes for 24 hours. And 1 more to look at.");
});
test("DIG-b4 row 11: the first report's own alarm is one of the '2 spam reports'; what the number doesn't cover still counts", () => {
  const two = "The digest needs a look: everyone is on hold after 2 spam reports.", report = { what: "report" }, reports = { what: "reports", n: 2, holds: true };
  digestSays([digestItem(report, reports)], two, `${LOOK[1]}: أُوقف البريد عن الجميع بسبب بلاغات عن بريد مزعج (2).`);
  digestSays([digestItem(reports, report)], two);
  digestSays([digestItem(report, reports, { what: "check" })], two + " And 1 more to look at.", `${LOOK[1]}: أُوقف البريد عن الجميع بسبب بلاغات عن بريد مزعج (2). وأمور أخرى للمراجعة: 1.`);
  digestSays([digestItem(report, report, reports)], two + " And 1 more to look at.");                                                    // an older report, no longer in the number
  digestSays([digestItem(report, { ...reports, n: 3 }, { ...reports, n: 3 })], "The digest needs a look: everyone is on hold after 3 spam reports.");
  digestSays([digestItem(report, { ...reports, n: null })], "The digest needs a look: everyone is on hold after spam reports. And 1 more to look at.");
  digestSays([digestItem(report, { what: "bounces", n: 3, holds: true })], "The digest needs a look: everyone is on hold after 3 emails that came back. And 1 more to look at.");
});
test("DIG-b3: an alarm is a notification of its own: a missing pet or a parcel beside it keeps its words, and each row its own outcome", async () => {
  const vapid = await vapidPair(), dev = await devicePair(), got = [], reports = [];
  const pet = { id: 2, kind: "pet_missing", ref: UUID, n: 1, title_en: "Luna", species: "cat" }, parcel = { id: 4, kind: "parcel", ref: UUID, n: 1 };
  const run = async (items, status = () => 201) => {
    got.length = reports.length = 0;
    const db = { rpc: async (fn, args) => { if (fn === "jc_push_done") reports.push(args.p_results);
      return { error: null, data: { jc_cron_nonce_use: true, jc_push_vapid: { public_key: vapid.publicKey, private_key: vapid.privateKey }, jc_push_done: {},
        jc_push_claim: [{ items, devices: [{ id: "00000000-0000-4000-8000-000000000001", endpoint: "https://fcm.googleapis.com/fcm/send/abc", p256dh: dev.p256dh, auth: dev.auth, lang: "en" }] }] }[fn] }; } };
    await push.handle(cronReq(), { db, lib, fetch: async (_url, init) => { const p = JSON.parse((await decrypt(new Uint8Array(init.body), dev)).text); got.push(p.body); return new Response(null, { status: status(p) }); } });
    return [got.toSorted(), Object.fromEntries(reports[0].rows.map((r) => [r.id, r.outcome]))];
  };
  const LOOK_RUN = "The digest needs a look: a morning's run isn't finished.", alarm = digestItem({ what: "run" });
  assert.deepEqual(await run([alarm, pet]), [["Have you seen this cat? Tap to help.", LOOK_RUN], { 1: "sent", 2: "sent" }]);
  assert.deepEqual(await run([parcel, alarm]), [["A neighbour has a parcel for you. Tap to see where.", LOOK_RUN], { 1: "sent", 4: "sent" }]);
  assert.deepEqual(await run([pet, alarm, parcel]), [["2 updates on Commons", LOOK_RUN], { 1: "sent", 2: "sent", 4: "sent" }]);      // the other two as always
  assert.deepEqual(await run([alarm, pet], (p) => (p.tag === "digest_alarm" ? 500 : 201)), [["Have you seen this cat? Tap to help.", LOOK_RUN], { 1: "retry", 2: "sent" }]);
  assert.deepEqual(await run([alarm]), [[LOOK_RUN], { 1: "sent" }]);
  assert.deepEqual(await run([pet, parcel]), [["2 updates on Commons"], { 2: "sent", 4: "sent" }]);
});
test("payload: an alarm this file doesn't know, or none, still says that the digest needs a look", () => {
  for (const alarms of [[], [{ what: "some_future_alarm" }], [{ what: "constructor" }], [{}], [null]]) digestSays([{ ...digestItem(), alarms }], "The digest needs a look.", LOOK[1] + ".");
  for (const alarms of [undefined, null, "x"]) digestSays([{ ...digestItem(), alarms }], "The digest needs a look.");
  digestSays([digestItem({ what: "some_future_alarm" }, { what: "report" })], "The digest needs a look: one spam report. And 1 more to look at.");
});

// ---------- NTAP2: iPhone opens the link itself ----------
test("every kind to an iPhone carries its own link, and is still readable by sw.js; other push services get what they got", () => {
  const dev = (endpoint, lang) => ({ id: "d", endpoint, p256dh: "", auth: "", lang });
  const one = (kind, o = {}) => [{ id: 1, kind, ref: UUID, n: 1, ...o }];
  const OTHER = "9b2f0c1e-1111-4222-8333-444455556666";
  const pet = { title_en: "Luna", species: "cat" }, court = { title_en: "Tennis", at: "2026-01-17T17:00" };
  const cases = [
    [one("test", { ref: "" }), "/home/", "test"],
    [one("event_open", { title_en: "Fair" }), "/events/?id=" + UUID, "event_open:" + UUID],
    [one("event_changed", { title_en: "Fair" }), "/events/?id=" + UUID, "event_changed:" + UUID],
    [one("event_starting", { title_en: "Fair" }), "/events/?id=" + UUID, "event_starting:" + UUID],
    [one("event_todo", { ref: "" }), "/admin/?tab=events", "event_todo"],
    [one("booking_cancelled", court), "/bookings/?tab=mine", "booking_cancelled:" + UUID],
    [one("booking_soon", court), "/bookings/?tab=mine", "booking_soon:" + UUID],
    [one("pet_missing", pet), "/pets/?pet=" + UUID, "pet_missing:" + UUID],
    [one("pet_seen", pet), "/pets/?pet=" + UUID, "pet_seen:" + UUID],
    [one("pet_found", pet), "/pets/?pet=" + UUID, "pet_found:" + UUID],
    [[...one("pet_missing", pet), ...one("event_open")], "/home/", "updates"],
    [one("parcel"), "/?from=parcel", "parcel:" + UUID],
    [[...one("parcel"), ...one("event_open")], "/?from=parcel", "updates"],
    ...["market_check", "market_ended", "borrow_request", "borrow_accepted", "borrow_declined", "borrow_due", "borrow_overdue", "borrow_check"]   // NTF-b
      .map((k) => [one(k, { title_en: "Drill", listing: OTHER }), "/marketplace/?listing=" + OTHER, k + ":" + UUID]),
    ...LAST_NINE_ROWS.map(([row, , , , , url]) => [one(row.kind, { ...row, ref: "" }), url, row.kind]),   // NTF-c
    [[digestItem({ what: "reports", n: 2, holds: true })], HEALTH.url, HEALTH.tag],   // DIG-b3
    [one("not_known_yet"), "/home/", "updates"],
  ];
  for (const [items, url, tag] of cases) for (const [lang, dir] of [["en", "ltr"], ["ar", "rtl"]]) {
    const plain = push.buildPayload(items, lang);
    assert.deepEqual([plain.url, plain.tag], [url, tag]);
    assert.deepEqual(push.wirePayload(items, dev("https://web.push.apple.com/abc", lang)), { ...plain, web_push: 8030, notification: {
      title: plain.title, body: plain.body, navigate: "https://commons.ae" + url, tag,
      icon: "https://commons.ae/assets/app-icons/icon-192.png", lang, dir } });
    for (const other of ["https://fcm.googleapis.com/fcm/send/abc", "https://updates.push.services.mozilla.com/wpush/v2/abc"])
      assert.deepEqual(push.wirePayload(items, dev(other, lang)), plain);
    // NTK row 2: the same, plus one mark in both links; the mark's kind is the queue's own name
    const url2 = url + (url.includes("?") ? "&" : "?") + "jcn=" + NTK_MARK, marked = { ...plain, url: url2 };
    assert.deepEqual(push.wirePayload(items, dev("https://fcm.googleapis.com/fcm/send/abc", lang), NTK_MARK), marked);
    const apple = push.wirePayload(items, dev("https://web.push.apple.com/abc", lang));
    assert.deepEqual(push.wirePayload(items, dev("https://web.push.apple.com/abc", lang), NTK_MARK),
      { ...apple, url: url2, notification: { ...apple.notification, navigate: "https://commons.ae" + url2 } });
    assert.equal(ntkMark(url2).kind, "pet_missing");
  }
});

// ---------- NTK rows 1 to 3: the mark that lets an opening be counted ----------
// Row 3: the same example is in the SQL tests (s101), so what the sender makes is what the database accepts
const NTK_KEY = "ntk-example-key";
const NTK_MARK = "20270105-pet_missing-000102030405060708090a0b0c0d0e0f-11171f745be3999a990fd508e1d0b6041f71816c0858b7125874260e65444dde";
function ntkMark(url) {   // checks the shape and, with node:crypto instead of Web Crypto, the signature
  const [, text, day, kind, random, signature] = /[?&]jcn=((\d{8})-([a-z_]+)-([0-9a-f]{32}))-([0-9a-f]{64})$/.exec(url) ?? assert.fail("no mark in " + url);
  assert.equal(signature, createHmac("sha256", NTK_KEY).update(text).digest("hex"));
  return { day, kind, random };
}
const ntkPet = (id) => ({ id, kind: "pet_missing", ref: UUID, n: 1, title_en: "Luna", species: "cat" });
const NTK_TODAY = "/pets/?pet=" + UUID;
// people: a list of item lists. Everyone has an iPhone (Arabic) and an Android phone (English). got: endpoint → what each received
async function ntkRun(people, open_key, answer = () => 201) {
  const vapid = await vapidPair(), dev = await devicePair(), got = {};
  const device = (n, host, lang) => ({ id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`, endpoint: `https://${host}/${n >> 1}`, p256dh: dev.p256dh, auth: dev.auth, lang });
  const db = fakeDb({
    jc_cron_nonce_use: { data: true, error: null },
    jc_push_vapid: { data: { public_key: vapid.publicKey, private_key: vapid.privateKey, ...(open_key === undefined ? {} : { open_key }) }, error: null },
    jc_push_claim: { data: people.map((items, i) => ({ items, devices: [device(2 * i, "web.push.apple.com", "ar"), device(2 * i + 1, "fcm.googleapis.com", "en")] })), error: null },
    jc_push_done: { data: {}, error: null },
  });
  const res = await push.handle(cronReq(), { db, lib, now: () => Date.parse("2027-01-05T22:30:00Z"), fetch: async (url, init) => {   // already the 6th in Dubai
    (got[url] ??= []).push(JSON.parse((await decrypt(new Uint8Array(init.body), dev)).text));
    return new Response(null, { status: answer(url) });
  } });
  const calls = db.calls.map((c) => c.fn), report = db.calls.at(-1).args.p_results;
  return { got, calls, report, status: res.status, said: JSON.stringify(report) + await res.text() };
}
const ntkApple = (r, i) => r.got["https://web.push.apple.com/" + i], ntkAndroid = (r, i) => r.got["https://fcm.googleapis.com/" + i];
const ntkPlain = ({ url, notification, ...rest }) => [url, notification?.navigate, rest, { ...notification, navigate: null }];

test("NTK row 3: the fixed example; its kind is the item's own, or 'updates' for several", async () => {
  const key = await push.markKey(NTK_KEY), bytes = Uint8Array.from({ length: 16 }, (_, i) => i), at = Date.parse("2027-01-05T10:00:00Z");
  assert.equal(await push.openMark(key, [ntkPet(1)], at, bytes), NTK_MARK);
  const several = await push.openMark(key, [ntkPet(1), ntkPet(2)], at, bytes);
  assert.equal(ntkMark("?jcn=" + several).kind, "updates");
  assert.ok((await push.openMark(key, [{ ...ntkPet(1), kind: "booking_cancelled" }], at)).length <= 124);
});

test("NTK row 2: handler: one mark per person and message, the same on both phones, never the same for two; same database calls", async () => {
  const people = Array.from({ length: 25 }, (_, i) => [ntkPet(i + 1)]);
  people.push([ntkPet(101), { id: 102, kind: "parcel", ref: UUID, n: 1 }, { ...digestItem({ what: "run" }), id: 103 }]);   // 5a: two messages
  const before = await ntkRun(people), r = await ntkRun(people, NTK_KEY), randoms = new Set();
  assert.deepEqual(r.calls, ["jc_cron_nonce_use", "jc_push_vapid", "jc_push_claim", "jc_push_done"]);
  assert.deepEqual(r.calls, before.calls);
  assert.deepEqual([r.status, r.report.error, r.report.rows.length], [200, null, 28]);
  for (let i = 0; i < 26; i++) {
    const byTag = (list) => list.toSorted((a, b) => (a.tag < b.tag ? -1 : 1));
    const [apple, android, apple0, android0] = [ntkApple(r, i), ntkAndroid(r, i), ntkApple(before, i), ntkAndroid(before, i)].map(byTag);
    assert.deepEqual(apple.map((p) => ntkMark(p.url).kind), i < 25 ? ["pet_missing"] : ["digest_alarm", "updates"]);
    for (const [n, p] of apple.entries()) {
      const mark = p.url.slice(p.url.indexOf("jcn=")), m = ntkMark(p.url);
      assert.equal(m.day, "20270105", "the day in UTC");
      randoms.add(m.random);
      for (const [now, was] of [[p, apple0[n]], [android[n], android0[n]]]) {
        const [url, navigate, rest, inner] = ntkPlain(now), [url0, navigate0, rest0, inner0] = ntkPlain(was);
        assert.equal(url, url0 + "&" + mark, "the same mark on both phones");
        assert.equal(navigate, navigate0 && navigate0 + "&" + mark);
        assert.deepEqual([rest, inner], [rest0, inner0], "title, text and tag as today");
        assert.ok(!JSON.stringify(now).includes("mutable"));
      }
      assert.ok(p.notification.navigate.endsWith(mark));
    }
  }
  assert.equal(randoms.size, 27, "no two messages share a mark");
});

test("NTK row 1: handler: without a key, every link is today's, nothing is logged", async () => {
  for (const key of [undefined, null, ""]) {
    const r = await ntkRun([[ntkPet(1)]], key);
    assert.deepEqual([r.status, r.report.error, r.calls.length], [200, null, 4]);
    assert.equal(ntkAndroid(r, 0)[0].url, NTK_TODAY);
    assert.deepEqual([ntkApple(r, 0)[0].url, ntkApple(r, 0)[0].notification.navigate], [NTK_TODAY, "https://commons.ae" + NTK_TODAY]);
  }
});

test("NTK row 1: handler: when signing fails, everything goes out with today's link; the log says so after a sending error, never the key or a mark", async (t) => {
  const subtleNow = globalThis.crypto.subtle, people = [[ntkPet(1)], [ntkPet(2)], [ntkPet(3)]];
  // the mark's own calls only, told by what they are given: the library uses HMAC too
  const failing = (method, arg, times = Infinity) => {
    const real = subtleNow[method].bind(subtleNow);
    return t.mock.method(subtleNow, method, (...a) => {
      if (ArrayBuffer.isView(a[arg]) && /^(ntk-example-key$|20270105-)/.test(new TextDecoder().decode(a[arg])) && times-- > 0) throw new DOMException(`${NTK_KEY} ${NTK_MARK}`, "OperationError");
      return real(...a);
    });
  };
  const links = (r) => [0, 1, 2].flatMap((i) => [ntkApple(r, i)[0].url, ntkAndroid(r, i)[0].url]);
  const quiet = (r) => { for (const secret of [NTK_KEY, "jcn", NTK_MARK.slice(-64)]) assert.ok(!r.said.includes(secret), r.said); };
  for (const [method, arg] of [["importKey", 1], ["sign", 2]]) {
    const broken = failing(method, arg);
    const r = await ntkRun(people, NTK_KEY);
    assert.deepEqual(links(r), Array(6).fill(NTK_TODAY), method);
    assert.deepEqual(r.report.rows.map((x) => x.outcome), ["sent", "sent", "sent"]);
    assert.deepEqual([r.report.error, r.calls.length], ["mark: OperationError", 4]);
    quiet(r);
    const both = await ntkRun(people, NTK_KEY, (url) => (url.includes("fcm") ? 500 : 201));
    assert.equal(both.report.error, "http 500; mark: OperationError");
    quiet(both);
    broken.mock.restore();
  }
  // one person's mark fails: only theirs is missing
  const once = failing("sign", 2, 1);
  const r = await ntkRun(people, NTK_KEY);
  once.mock.restore();
  assert.equal(links(r).filter((u) => u === NTK_TODAY).length, 2);
  assert.equal(r.report.error, "mark: OperationError");
  quiet(r);
});

test("NTK: the longest text there is, with a mark, still fits one push", async () => {
  const dev = { ...await devicePair(), id: "x", endpoint: "https://web.push.apple.com/abc", lang: "ar" };
  const item = { id: 1, kind: "booking_cancelled", ref: UUID, n: 1, title_en: "\u{1f383}".repeat(100), at: "2026-01-17T17:00" };
  const mark = await push.openMark(await push.markKey(NTK_KEY), [item], Date.parse("2027-01-05T10:00:00Z"));
  const payload = push.wirePayload([item], dev, mark), req = await push.buildRequest(lib, dev, payload, await vapidPair());
  assert.ok(req.body.length <= 4096, String(req.body.length));
  assert.deepEqual(JSON.parse((await decrypt(req.body, dev)).text), payload);
});

// ---------- PN row 4: the parcel alert ----------
test("payload: parcel alert, exact text, opens the Commons home, never says which home", () => {
  const item = { id: 1, kind: "parcel", ref: UUID, n: 1, title_en: "V-117", title_ar: "V-117", number: "V-117", building: "B9",
                 village: "north", display_name: "Sample Neighbour", lat: 24.53, lng: 54.43 };   // none of it may show
  const tag = "parcel:" + UUID;
  assert.deepEqual(push.buildPayload([item], "en"),
    { title: "Parcel for your home", body: "A neighbour has a parcel for you. Tap to see where.", url: "/?from=parcel", tag });
  assert.deepEqual(push.buildPayload([item], "ar"),
    { title: "طرد لمنزلك", body: "لدى أحد الجيران طرد لك. اضغط لمعرفة مكانه.", url: "/?from=parcel", tag });
  // a repeated row (n > 1) says the same; with something else waiting, only the count
  assert.equal(push.buildPayload([{ ...item, n: 3 }], "en").title, "Parcel for your home");
  assert.deepEqual(push.buildPayload([item, { ...item, id: 2 }], "en"),
    { title: "Commons", body: "2 updates on Commons", url: "/?from=parcel", tag: "updates" });
  assert.deepEqual(push.buildPayload([{ ...item, ref: "//evil.com" }], "en"),
    { title: "Commons", body: "There's an update on Commons.", url: "/home/", tag: "updates" });
});

test("payload: every species has its word, odd values stay safe", () => {
  const pet = (o) => ({ id: 1, kind: "pet_missing", ref: UUID, n: 1, title_en: "Max", species: "dog", ...o });
  const body = (o, lang) => push.buildPayload([pet(o)], lang).body;
  const words = { cat: ["cat", "هذه القطة"], dog: ["dog", "هذا الكلب"], bird: ["bird", "هذا الطائر"], rabbit: ["rabbit", "هذا الأرنب"],
                  other: ["pet", "هذا الحيوان"], constructor: ["pet", "هذا الحيوان"] };
  for (const [species, [en, ar]] of Object.entries(words)) {
    assert.equal(body({ species }, "en"), `Have you seen this ${en}? Tap to help.`);
    assert.equal(body({ species }, "ar"), `هل رأيت ${ar}؟ اضغط للمساعدة.`);
  }
  assert.equal(body({ species: undefined }, "en"), "Have you seen this pet? Tap to help.");
  assert.equal(push.buildPayload([pet({ title_en: "Mr $& $1" })], "en").title, "Mr $& $1 is missing");
  assert.equal(push.buildPayload([pet({ title_en: "  " })], "en").title, "Commons");
  assert.equal(push.buildPayload([pet({ title_en: "\u202eM\u00adax\u2060\u{e0041}" })], "en").title, "Max is missing", "no invisible or direction characters");
  assert.equal(push.buildPayload([pet({ title_en: "\u2060\u00ad" })], "en").title, "Commons", "a name of only invisible characters");
  assert.equal(push.buildPayload([pet({ title_en: "👩‍🚀" })], "en").title, "👩‍🚀 is missing", "joined emoji stay whole");
  const court = { id: 1, kind: "booking_soon", ref: UUID, n: 1, title_en: "Court 1", title_ar: null, at: "2026-12-31T07:30" };
  assert.deepEqual(push.buildPayload([court], "ar"), { title: "Court 1", body: "يبدأ حجزك الساعة 07:30.", url: "/bookings/?tab=mine", tag: "booking_soon:" + UUID });
  for (const at of [null, "", "2026-02-31T10:00", "2026-01-17T17:00:00+04:00"]) {
    assert.equal(push.buildPayload([{ ...court, at }], "en").body, "There's an update on Commons.", String(at));
  }
  assert.equal(push.buildPayload([pet({}), court], "en").body, "2 updates on Commons");
});

// ---------- row 3/4: response classes ----------
test("classify: each push-service answer", () => {
  const want = { 201: "ok", 200: "ok", 404: "gone", 410: "gone", 413: "too_large", 429: "transient", 500: "transient",
                 503: "transient", 302: "fail", 301: "fail", 400: "fail", 401: "fail", 403: "fail" };
  for (const [s, r] of Object.entries(want)) assert.equal(push.classify(Number(s)), r, `status ${s}`);
  assert.equal(push.classify(null), "transient");
  for (const odd of [0, 99, 600, 1.5, NaN]) assert.equal(push.classify(odd), "transient", `status ${odd}`);   // never a 'fail' done would refuse
  assert.equal(push.personOutcome(["gone", "ok"]), "sent");
  assert.equal(push.personOutcome(["fail", "transient"]), "retry");
  assert.equal(push.personOutcome(["too_large", "gone"]), "too_large");
  assert.equal(push.personOutcome(["fail", "gone"]), "failed");
  assert.equal(push.personOutcome([]), "failed");
});

// ---------- fake push service ----------
function fakeService() {
  const seen = [];
  let redirectHits = 0;
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const route = req.url.split("/")[1];
      if (route === "target") { redirectHits++; res.writeHead(201).end(); return; }
      seen.push({ route, headers: req.headers, body: new Uint8Array(Buffer.concat(chunks)) });
      if (route === "hang") return;                                   // never answers
      if (route === "302") { res.writeHead(302, { location: `http://127.0.0.1:${server.address().port}/target` }).end(); return; }
      if (route === "big") { res.writeHead(201); const t = setInterval(() => res.write("x".repeat(65536)), 5); res.on("close", () => clearInterval(t)); return; }
      res.writeHead(Number(route)).end("a body the sender must not read");
    });
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve({
    // the library only signs for https:// endpoints and the sender only sends to the allowed push hosts, so devices point
    // at https://fcm.googleapis.com/fake/… and svc.fetch maps that
    // to this local server (the redirect's Location stays a plain local URL: following it would show up as a hit)
    url: (r) => `https://fcm.googleapis.com/fake/${r}`, seen, redirects: () => redirectHits,
    fetch: (u, init) => fetch(u.replace("https://fcm.googleapis.com/fake", `http://127.0.0.1:${server.address().port}`), init),
    close: () => { server.closeAllConnections(); server.close(); },
  })));
}
function fakeDb(answers) {
  const calls = [];
  return { calls, rpc: async (fn, args) => { calls.push({ fn, args }); const a = answers[fn]; return typeof a === "function" ? a(args) : a ?? { data: null, error: null }; } };
}
const cronReq = (headers = { "x-jc-cron": "a".repeat(48) }, method = "POST") => new Request("http://local/jc-push-send", { method, headers });

test("handler: answers 201/404/410/413/429/500/302/hang/big are classified, the 302 is never followed, headers as agreed", async () => {
  const svc = await fakeService();
  const vapid = await vapidPair();
  const routes = ["201", "404", "410", "413", "429", "500", "302", "hang", "big"];
  const people = [];
  for (const [i, r] of routes.entries()) {
    const d = await devicePair();
    people.push({ items: [{ id: 100 + i, kind: "test", ref: "", n: 1 }],
                  devices: [{ id: `00000000-0000-4000-8000-0000000000${10 + i}`, endpoint: svc.url(r), p256dh: d.p256dh, auth: d.auth, lang: "en" }],
                  _dev: d });
  }
  const db = fakeDb({
    jc_cron_nonce_use: { data: true, error: null },
    jc_push_vapid: { data: { public_key: vapid.publicKey, private_key: vapid.privateKey }, error: null },
    jc_push_claim: { data: people.map(({ _dev, ...p }) => p), error: null },
    jc_push_done: (a) => ({ data: { ok: true }, error: null }),
  });
  const started = Date.now();
  const res = await push.handle(cronReq(), { db, lib, fetch: svc.fetch, timeoutMs: 400 });
  assert.ok(Date.now() - started < 5000, "a hang or an endless body does not hold the run");
  svc.close();
  const done = db.calls.find((c) => c.fn === "jc_push_done").args.p_results;
  const byId = Object.fromEntries(done.devices.map((d) => [d.id, d]));
  const want = ["ok", "gone", "gone", "too_large", "transient", "transient", "fail", "transient", "ok"];
  routes.forEach((r, i) => assert.equal(byId[`00000000-0000-4000-8000-0000000000${10 + i}`].result, want[i], `route ${r}`));
  assert.equal(byId["00000000-0000-4000-8000-000000000016"].status, 302);
  assert.equal(svc.redirects(), 0, "the redirect target received a request");
  const outcome = Object.fromEntries(done.rows.map((r) => [r.id, r.outcome]));
  assert.deepEqual(routes.map((_, i) => outcome[100 + i]), ["sent", "failed", "failed", "too_large", "retry", "retry", "failed", "retry", "sent"]);
  // sends run in parallel: the first error is whichever non-ok, non-gone answer came back first
  assert.ok(["http 413", "http 429", "http 500", "redirect 302", "timeout"].includes(done.error), done.error);
  assert.equal(res.status, 500);
  for (const s of svc.seen) {
    assert.ok(Number(s.headers.ttl) > 0 && Number(s.headers.ttl) <= 43200, "TTL ≤ 12 h");
    assert.equal(s.headers.urgency, "normal");
    assert.equal(s.headers["content-encoding"], "aes128gcm");
    assert.match(s.headers.authorization, /^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=[\w-]+$/);
  }
  // the 201 device decrypts to the agreed payload
  const first = svc.seen.find((s) => s.route === "201");
  const plain = await decrypt(first.body, people[0]._dev);
  assert.deepEqual(JSON.parse(plain.text), { title: "Commons", body: "Test notification: it works.", url: "/home/", tag: "test" });
});

// ---------- row 6: gate + early failures ----------
test("gate: no / malformed nonce or GET → 403 with no database call; a refused nonce → 403 and nothing claimed", async () => {
  for (const req of [cronReq({}), cronReq({ "x-jc-cron": "nope" }), cronReq({ "x-jc-cron": "A".repeat(48) }),
                     cronReq({ "x-jc-cron": "a".repeat(49) }), cronReq(undefined, "GET")]) {
    const db = fakeDb({});
    const res = await push.handle(req, { db, lib, fetch });
    assert.equal(res.status, 403);
    assert.equal(db.calls.length, 0);
  }
  const db = fakeDb({ jc_cron_nonce_use: { data: false, error: null } });
  assert.equal((await push.handle(cronReq(), { db, lib, fetch })).status, 403);
  assert.deepEqual(db.calls.map((c) => c.fn), ["jc_cron_nonce_use"]);
  assert.deepEqual(db.calls[0].args, { p_nonce: "a".repeat(48), p_job: "push_send" });
  const dbErr = fakeDb({ jc_cron_nonce_use: { data: null, error: { message: "boom" } } });
  assert.equal((await push.handle(cronReq(), { db: dbErr, lib, fetch })).status, 500);
  assert.deepEqual(dbErr.calls.map((c) => c.fn), ["jc_cron_nonce_use"]);
});

test("early failures still end in jc_push_done with the first error", async () => {
  const base = { jc_cron_nonce_use: { data: true, error: null }, jc_push_done: { data: {}, error: null } };
  // keys missing: nothing claimed
  let db = fakeDb({ ...base, jc_push_vapid: { data: { public_key: null, private_key: null }, error: null } });
  let res = await push.handle(cronReq(), { db, lib, fetch });
  assert.deepEqual(db.calls.map((c) => c.fn), ["jc_cron_nonce_use", "jc_push_vapid", "jc_push_done"]);
  assert.deepEqual(db.calls[2].args.p_results, { rows: [], devices: [], error: "VAPID_KEY_MISSING" });
  assert.equal(res.status, 500);
  // claim fails
  const vapid = await vapidPair();
  const keys = { jc_push_vapid: { data: { public_key: vapid.publicKey, private_key: vapid.privateKey }, error: null } };
  db = fakeDb({ ...base, ...keys, jc_push_claim: { data: null, error: { message: "deadlock" } } });
  await push.handle(cronReq(), { db, lib, fetch });
  assert.equal(db.calls.at(-1).fn, "jc_push_done");
  assert.equal(db.calls.at(-1).args.p_results.error, "claim: deadlock");
  // the key isn't a real P-256 point: the device's own problem (bad_device, struck by done), not a run error
  const person = { items: [{ id: 7, kind: "test", ref: "", n: 1 }],
                   devices: [{ id: "00000000-0000-4000-8000-000000000001", endpoint: "https://fcm.googleapis.com/x", p256dh: "x", auth: "y", lang: "en" }] };
  db = fakeDb({ ...base, ...keys, jc_push_claim: { data: [person], error: null } });
  const broken = { ...lib, encryptNotification: async () => { throw new Error("bad point"); } };
  let fetched = 0;
  await push.handle(cronReq(), { db, lib: broken, fetch: async () => { fetched++; return new Response(null, { status: 201 }); } });
  const r = db.calls.at(-1).args.p_results;
  assert.equal(fetched, 0);
  assert.equal(r.error, null);
  assert.deepEqual(r.rows, [{ id: 7, outcome: "failed" }]);
  assert.deepEqual(r.devices, [{ id: "00000000-0000-4000-8000-000000000001", result: "bad_device", status: null, reason: "bad_key" }]);
  // the real library on a garbage key (the kind WP-a's regex lets through) takes the same path
  db = fakeDb({ ...base, ...keys, jc_push_claim: { data: [{ ...person, devices: [{ ...person.devices[0], p256dh: "Bx_-".repeat(21) + "Bx1", auth: "Ab-_".repeat(5) + "Zz" }] }], error: null } });
  await push.handle(cronReq(), { db, lib, fetch: async () => { fetched++; return new Response(null, { status: 201 }); } });
  assert.equal(db.calls.at(-1).args.p_results.devices[0].reason, "bad_key");
  assert.equal(fetched, 0);
  // an endpoint off the push-service allow-list is never fetched (security L2)
  db = fakeDb({ ...base, ...keys, jc_push_claim: { data: [{ ...person, devices: [{ ...person.devices[0], endpoint: "https://169.254.169.254/latest" }] }], error: null } });
  await push.handle(cronReq(), { db, lib, fetch: async () => { fetched++; return new Response(null, { status: 201 }); } });
  assert.deepEqual(db.calls.at(-1).args.p_results.devices[0], { id: "00000000-0000-4000-8000-000000000001", result: "bad_device", status: null, reason: "bad_endpoint" });
  assert.equal(fetched, 0);
  for (const e of ["http://fcm.googleapis.com/x", "https://fcm.googleapis.com:8443/x", "https://u@fcm.googleapis.com/x",
                   "https://fcm.googleapis.com.evil.com/x", "https://notify.windows.com/x", "not a url"]) assert.equal(push.allowedEndpoint(e), false, e);
  for (const e of ["https://fcm.googleapis.com/fcm/send/x", "https://web.push.apple.com/x", "https://wns2-par02p.notify.windows.com/w/?token=1",
                   "https://updates.push.services.mozilla.com/wpush/v2/x"]) assert.equal(push.allowedEndpoint(e), true, e);
  // signing fails for an origin (a bad key): every device of that origin is handled, no unhandled rejection escapes
  const two = { items: [{ id: 8, kind: "test", ref: "", n: 1 }], devices: [
    { id: "00000000-0000-4000-8000-000000000002", endpoint: "https://fcm.googleapis.com/a", p256dh: "x", auth: "y", lang: "en" },
    { id: "00000000-0000-4000-8000-000000000003", endpoint: "https://fcm.googleapis.com/b", p256dh: "x", auth: "y", lang: "en" }] };
  db = fakeDb({ ...base, ...keys, jc_push_claim: { data: [two], error: null } });
  const badSign = { ...lib, vapidHeaders: async () => { throw new Error("bad key"); } };
  await push.handle(cronReq(), { db, lib: badSign, fetch: async () => new Response(null, { status: 201 }) });
  assert.equal(db.calls.at(-1).args.p_results.error, "sign: Error");   // a class name only, never the message
  assert.deepEqual(db.calls.at(-1).args.p_results.devices.map((d) => d.result), ["transient", "transient"]);
  // past the time budget: people are released, not sent
  db = fakeDb({ ...base, ...keys, jc_push_claim: { data: [person], error: null } });
  let t = 0;
  await push.handle(cronReq(), { db, lib, fetch, now: () => (t += 100000), budgetMs: 90000 });
  assert.deepEqual(db.calls.at(-1).args.p_results.rows, [{ id: 7, outcome: "release" }]);
  // done fails twice → 500 naming it; fails once → retried and the run succeeds
  db = fakeDb({ ...base, ...keys, jc_push_claim: { data: [], error: null }, jc_push_done: { data: null, error: { message: "x" } } });
  res = await push.handle(cronReq(), { db, lib, fetch, doneRetryMs: 1 });
  assert.equal(res.status, 500);
  assert.equal((await res.json()).error, "done: x");
  assert.equal(db.calls.filter((c) => c.fn === "jc_push_done").length, 2);
  let n = 0;
  db = fakeDb({ ...base, ...keys, jc_push_claim: { data: [], error: null },
                jc_push_done: () => (++n === 1 ? { data: null, error: { message: "blip" } } : { data: {}, error: null }) });
  assert.equal((await push.handle(cronReq(), { db, lib, fetch, doneRetryMs: 1 })).status, 200);
  // a malformed person (devices null) can't stop the run: everyone unreported is released (code review M1)
  db = fakeDb({ ...base, ...keys, jc_push_claim: { data: [{ items: [{ id: 21, kind: "test", ref: "", n: 1 }], devices: null },
                                                         { items: [{ id: 22, kind: "test", ref: "", n: 1 }], devices: [] }], error: null } });
  await push.handle(cronReq(), { db, lib, fetch, concurrency: 1 });
  const rel = db.calls.at(-1).args.p_results;
  assert.deepEqual(rel.rows.map((x) => x.id).sort(), [21, 22]);
  assert.equal(rel.rows.find((x) => x.id === 21).outcome, "release");
  assert.match(rel.error, /^run: TypeError$/);
});

// ---------- row 5: RFC 8291 vector, round trip, VAPID ----------
test("RFC 8291 §5: the library produces the published message byte for byte", async (t) => {
  const A = {
    asPublic: "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
    asPrivate: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",
    uaPublic: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
    salt: "DGv6ra1nlYgDCS1FRnbzlw", auth: "BTBZMqHH6r4Tts7J_aSIgg",
    plaintext: "When I grow up, I want to be a watermelon",
    result: "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
  };
  const pub = unb64u(A.asPublic);
  const jwk = { kty: "EC", crv: "P-256", x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33, 65)), d: A.asPrivate };
  const privateKey = await subtle.importKey("jwk", jwk, { name: "ECDH", namedCurve: "P-256" }, false, ["deriveBits"]);
  const publicKey = await subtle.importKey("raw", pub, { name: "ECDH", namedCurve: "P-256" }, true, []);
  t.mock.method(globalThis.crypto, "getRandomValues", (a) => { a.set(unb64u(A.salt)); return a; });
  t.mock.method(globalThis.crypto.subtle, "generateKey", async () => ({ privateKey, publicKey }));
  const out = await lib.encryptNotification({ keys: { p256dh: A.uaPublic, auth: A.auth } }, new TextEncoder().encode(A.plaintext), { pad: false });
  assert.equal(b64u(out), A.result);
});

test("round trip: a padded push built the way the function builds it decrypts to the exact payload", async () => {
  const vapid = await vapidPair();
  const d = await devicePair();
  const payload = push.buildPayload([{ id: 1, kind: "event_open", ref: UUID, n: 1, title_en: "Haq al Laila", title_ar: "حق الليلة" }], "ar");
  const req = await push.buildRequest(lib, { id: "x", endpoint: "https://web.push.apple.com/abc", p256dh: d.p256dh, auth: d.auth, lang: "ar" }, payload, vapid);
  const plain = await decrypt(req.body, d);
  assert.deepEqual(JSON.parse(plain.text), payload);
  assert.equal(plain.recordSize, 4096);
  assert.ok(plain.total <= 4096, `whole message ${plain.total} bytes fits the 4096 every push service must accept`);
  // padded: a short and a long title give the same size on the wire
  const other = await push.buildRequest(lib, { id: "x", endpoint: "https://web.push.apple.com/abc", p256dh: d.p256dh, auth: d.auth, lang: "en" },
                                        push.buildPayload([{ id: 1, kind: "test", ref: "", n: 1 }], "en"), vapid);
  assert.equal(other.body.length, req.body.length);
});

test("VAPID: the token verifies with the public key, audience = push service origin, expires within 24 h, one per origin", async () => {
  const vapid = await vapidPair();
  const d = await devicePair();
  const cache = new Map();
  let signed = 0;
  const counting = { ...lib, vapidHeaders: (...a) => { signed++; return lib.vapidHeaders(...a); } };
  const dev = (e) => ({ id: "x", endpoint: e, p256dh: d.p256dh, auth: d.auth, lang: "en" });
  const p = push.buildPayload([{ id: 1, kind: "test", ref: "", n: 1 }], "en");
  const r1 = await push.buildRequest(counting, dev("https://fcm.googleapis.com/fcm/send/a"), p, vapid, cache);
  await push.buildRequest(counting, dev("https://fcm.googleapis.com/fcm/send/b"), p, vapid, cache);
  await push.buildRequest(counting, dev("https://web.push.apple.com/c"), p, vapid, cache);
  assert.equal(signed, 2, "one signature per push-service origin");
  const [, jwt, k] = r1.headers.authorization.match(/^vapid t=([^,]+), k=(.+)$/);
  assert.equal(k, vapid.publicKey);
  const [h, c, s] = jwt.split(".");
  assert.ok(await subtle.verify({ name: "ECDSA", hash: "SHA-256" }, vapid.verifyKey, unb64u(s), new TextEncoder().encode(`${h}.${c}`)));
  const claims = JSON.parse(Buffer.from(c, "base64url"));
  assert.equal(claims.aud, "https://fcm.googleapis.com");
  assert.equal(claims.sub, "https://commons.ae");
  assert.ok(claims.exp > Date.now() / 1000 && claims.exp <= Date.now() / 1000 + 24 * 3600);
});

test("the library tested is the version the function imports", () => {
  const index = readFileSync(new URL("../../supabase/commons/functions/jc-push-send/index.ts", import.meta.url), "utf8");
  const pinned = index.match(/npm:@block65\/webcrypto-web-push@([\d.]+)"/)[1];
  const installed = JSON.parse(readFileSync(new URL("./node_modules/@block65/webcrypto-web-push/package.json", import.meta.url), "utf8")).version;
  const declared = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")).dependencies["@block65/webcrypto-web-push"];
  assert.equal(pinned, "2.0.0");
  assert.match(index, /"npm:@supabase\/supabase-js@2\.121\.0"/);      // DIG-b3: the exact version, as in the other functions
  assert.equal(installed, pinned);
  assert.equal(declared, pinned);
});

test("handler: what is really sent to an iPhone has the link, what goes to Android doesn't", async () => {
  const vapid = await vapidPair(), dev = await devicePair(), got = {};
  const device = (id, endpoint) => ({ id, endpoint, p256dh: dev.p256dh, auth: dev.auth, lang: "en" });
  const db = fakeDb({
    jc_cron_nonce_use: { data: true, error: null },
    jc_push_vapid: { data: { public_key: vapid.publicKey, private_key: vapid.privateKey }, error: null },
    jc_push_claim: { data: [{ items: [{ id: 1, kind: "pet_missing", ref: UUID, n: 1, title_en: "Luna", species: "cat" }],
      devices: [device("a", "https://web.push.apple.com/abc"), device("b", "https://fcm.googleapis.com/fcm/send/abc")] }], error: null },
    jc_push_done: { data: {}, error: null },
  });
  await push.handle(cronReq(), { db, lib, fetch: async (url, init) => {
    got[new URL(url).hostname] = JSON.parse((await decrypt(new Uint8Array(init.body), dev)).text);
    return new Response(null, { status: 201 });
  } });
  const plain = { title: "Luna is missing", body: "Have you seen this cat? Tap to help.", url: "/pets/?pet=" + UUID, tag: "pet_missing:" + UUID };
  assert.deepEqual(got["fcm.googleapis.com"], plain);
  const { web_push, notification, ...rest } = got["web.push.apple.com"];
  assert.deepEqual(rest, plain);
  assert.equal(web_push, 8030);
  assert.equal(notification.navigate, "https://commons.ae/pets/?pet=" + UUID);
});

test("handler: 25 people, never more than 10 sends at once, everyone reported once", async () => {
  const vapid = await vapidPair();
  const d = await devicePair();
  const people = Array.from({ length: 25 }, (_, i) => ({ items: [{ id: i + 1, kind: "test", ref: "", n: 1 }],
    devices: [{ id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`, endpoint: `https://fcm.googleapis.com/x/${i}`, p256dh: d.p256dh, auth: d.auth, lang: "en" }] }));
  const db = fakeDb({ jc_cron_nonce_use: { data: true, error: null },
                      jc_push_vapid: { data: { public_key: vapid.publicKey, private_key: vapid.privateKey }, error: null },
                      jc_push_claim: { data: people, error: null }, jc_push_done: { data: {}, error: null } });
  let live = 0, peak = 0;
  const slowFetch = async () => { live++; peak = Math.max(peak, live); await new Promise((r) => setTimeout(r, 5)); live--; return new Response(null, { status: 201 }); };
  const res = await push.handle(cronReq(), { db, lib, fetch: slowFetch });
  assert.equal(res.status, 200);
  assert.equal(peak, 10);
  const r = db.calls.at(-1).args.p_results;
  assert.equal(r.rows.length, 25);
  assert.ok(r.rows.every((x) => x.outcome === "sent"));
  assert.equal(new Set(r.rows.map((x) => x.id)).size, 25);
});

test("functions: every package an Edge Function loads names its exact version", () => {
  const dir = new URL("../../supabase/commons/functions/", import.meta.url);
  const loads = readdirSync(dir, { recursive: true }).filter((f) => f.endsWith(".ts")).flatMap((f) =>
    [...readFileSync(new URL(f, dir), "utf8").matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)["']([^"'.][^"']*)["']/g)].map((m) => f + " " + m[1]));
  assert.ok(loads.length >= 6, "it found the imports: " + loads.length);
  assert.deepEqual(loads.filter((l) => !/ (npm|jsr):(@[\w.-]+\/)?[\w.-]+@\d+\.\d+\.\d+(\/[\w./-]+)?$/.test(l)), []);
});
