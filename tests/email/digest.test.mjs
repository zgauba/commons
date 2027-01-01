// The digest's text and layout (docs/plans/DIG-b1-contract.md rows 1 to 9, 11). Run: (cd tests/email && node --test)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import * as d from "../../supabase/commons/functions/jc-email-send/digest.ts";
import { buildPayload } from "../../supabase/commons/functions/jc-push-send/push.ts";
import { READERS, HOSTILE, ID, CODE, DAY } from "./readers.mjs";
import { SAID, EMAIL_A, EMAIL_B, EMAIL_D } from "./expected.mjs";

const ROOT = new URL("../../", import.meta.url);
const whole = (r, o) => { const x = d.build(r, o); return { x, ...d.filledIn(d.layout(r.lang, DAY, o), x) }; };
// MCO-c: every link names the reader's community. The tests of the words and pages read the email with only that name taken out;
// the MCO-c test reads it as it is sent
const unnamed = (s) => s.replace(/(?:\?|&(?:amp;|#38;)?)community=testville/g, "");
const email = (r, o) => { const e = whole(r, o); return { ...e, html: unnamed(e.html), text: unnamed(e.text) }; };
const one = (line, lang = "en", key = "home") => ({ how: "daily", lang, day: null, code: CODE, community: "testville", sections: [{ key, lines: [line], more: 0 }] });
const SECTION = { parcel: "home", home: "home", event: "events", booking: "bookings", pet: "pets", market: "marketplace", borrow: "borrow", cat: "cats", admin: "admins" };
const sectionOf = (kind) => kind === "event_todo" ? "admins" : SECTION[kind.split("_")[0]];
const unesc = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&nbsp;/g, " ");
const tags = (h) => [...h.matchAll(/<(?!!)([^>]*)>/g)].map((m) => m[1]);
const links = (h) => [...h.matchAll(/<a [^>]*href="([^"]*)"/g)].map((m) => unesc(m[1]));
// what the eye reads of the html, one entry for each block that holds words
const words = (h) => h.slice(h.indexOf("<body")).replace(/<!--.*?-->/gs, "").split(/<\/(?:div|h1|td|a)>/)
  .map((x) => unesc(x.replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim()).filter(Boolean);
const textOf = (t) => t.split("\n").map((x) => x.trim()).filter(Boolean);
// the one line a reader with one line gets: from under the section's name to Open Commons
const lineOf = (r) => { const t = email(r).text; return t.slice(t.indexOf("==\n") + 3, t.indexOf("\n\n" + (r.lang === "ar" ? "افتح كومنز" : "Open Commons"))).replace(/[\u2068\u2069]/g, ""); };

test("row 1: every kind the database can send has its sentence, and no other kind has one", () => {
  // the newest definition of each function that makes lines, comments out
  const dir = new URL("supabase/commons/migrations/", ROOT), body = {};
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql")).sort())
  {
    const sql = readFileSync(new URL(f, dir), "utf8"), names = "(digest_(?:home|events|bookings|pets|market|borrow|cats|admins))";
    const read = [...sql.matchAll(new RegExp(`create\\s+(?:or\\s+replace\\s+)?function\\s+"?jc_private"?\\."?${names}"?\\s*\\((?:(?!\\bfunction\\b).)*?(\\$[a-z_]*\\$)(.*?)\\2`, "gis"))];
    // any way of writing one that the line above can't read fails here, instead of leaving an old copy in its place
    assert.equal(read.length, [...sql.matchAll(new RegExp(`function\\s+"?jc_private"?\\."?${names}"?\\s*\\(`, "gi"))].filter((m) => /create\s+(or\s+replace\s+)?$/i.test(sql.slice(0, m.index))).length, f);
    for (const m of read) body[m[1].toLowerCase()] = m[3].replace(/--.*$/gm, "");
  }
  assert.equal(Object.keys(body).length, 8);
  // every quoted word that isn't one of these is a kind: a new word fails here until someone says what it is
  const NOT_KINDS = new Set(["kind", "n", "ref", "title_en", "title_ar", "species", "at", "by", "community", "events", "marketplace", "cats", "admins",
    "in", "live", "cancelled", "booked", "active", "owned", "open", "requested", "unconfirmed", "cat", "borrow", "invite", "invite_id", "event_id",
    "over_cap", "event_ended", "autoclose_failed", "pin_flag", "pin_far", "pin_near", "departure", "moderation_spike", "false"]);
  const found = new Set(Object.values(body).flatMap((b) => [...b.matchAll(/'([a-z_]+)'/g)].map((m) => m[1])).filter((w) => !NOT_KINDS.has(w)));
  assert.deepEqual([...found].sort(), Object.keys(d.KINDS).sort());
  assert.equal(found.size, 28);
  assert.deepEqual(Object.keys(SAID).sort(), Object.keys(d.KINDS).sort());
});

for (const lang of ["en", "ar"]) test(`rows 1 and 2: the exact words of every kind, ${lang}`, () => {
  for (const [kind, { line, en, ar }] of Object.entries(SAID)) for (const [i, l] of [line].flat().entries())
    assert.equal(lineOf(one({ kind, ...l }, lang, sectionOf(kind))), [lang === "en" ? en : ar].flat()[i], kind);
});

test("row 2: dates: leap day, change of year, no date, and a date that doesn't exist", () => {
  const ev = (at, lang) => lineOf(one({ kind: "event_mine", ref: ID(1), title_en: "X", ...(at && { at }) }, lang, "events")).split("\n")[1].trim();
  assert.equal(ev("2028-02-29T00:00"), "Tue 29 Feb, 00:00. You're signed up.");
  assert.equal(ev("2026-12-31T23:59"), "Thu 31 Dec, 23:59. You're signed up.");
  assert.equal(ev("2027-01-01T07:05"), "Fri 1 Jan, 07:05. You're signed up.");
  assert.equal(ev("2027-01-16T17:00", "ar"), "السبت 16 يناير، 17:00. منزلك مسجّل.");
  assert.equal(ev(null), "You're signed up.");
  for (const at of ["2027-02-29T10:00", "2027-01-16T24:00", "2027-01-16", "", "soon"]) assert.throws(() => ev(at || " "), { message: "digest: line" }, at);
  assert.equal(lineOf(one({ kind: "event_open", ref: ID(1), title_en: "X" }, "en", "events")), "- Sign-ups are open: X\n  Sign Up: https://commons.ae/events/?id=" + ID(1));   // no date: no line for it
});

test("row 3: readers A, B and D, word for word; the subject; the sender", () => {
  for (const [r, want, subject] of [["A", EMAIL_A, "Your week on Commons: 19 updates"], ["B", EMAIL_B, "Today on Commons: 1 update"], ["D", EMAIL_D, "أسبوعك في كومنز: التحديثات (19)"]]) {
    const e = email(READERS[r]);
    assert.equal(e.text.replace(/[\u2068\u2069]/g, ""), want, r);
    assert.equal(e.x.subject, subject);
  }
  assert.equal(d.FROM, "Commons <digest@news.commons.ae>");
  assert.equal(d.REPLY_TO, "hello@commons.ae");
  for (const [day, name] of ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].entries())
    assert.match(email({ ...READERS.A, day }).text, new RegExp(`It comes on ${name} mornings`));
  const more = email({ ...READERS.B, sections: [{ ...READERS.B.sections[0], more: 3 }] });
  assert.match(more.text, /\n {2}and 3 more\n/);
  assert.equal(more.x.count, 4);
});

test("row 4: typed text stays plain words: no tag, no link, no value of the contact, cut at 80", () => {
  for (const r of [READERS.F, READERS.Far]) {
    const e = email(r), clean = email({ ...r, sections: r.sections.map((s) => ({ ...s, lines: s.lines.map((l) => ({ ...l, title_en: "x", title_ar: undefined, species: "cat" })) })) });
    const shape = (h) => tags(h).map((t) => t.replace(/ .*/s, ""));
    assert.deepEqual(shape(e.html), shape(clean.html));                              // exactly our own tags, in our own order
    assert.deepEqual(links(e.html), links(clean.html));
    for (const l of links(e.html)) assert.ok(l.startsWith("https://commons.ae/"), l);
    for (const part of [e.html.slice(e.html.indexOf("<body")), e.text]) {
      assert.ok(!/\{\{|\}\}/.test(part));
      assert.ok(!/[\u202a-\u202e\u2066\u2067\u200b\u00ad\ufeff\u2028]/.test(part));
      assert.ok(!/(?:https?:\/\/|www\.|@)evil|evil\.example/.test(part));             // broken for a mail app that looks for links
    }
    // Resend may also fill in the values it keeps for the contact: ours hold none of its marks
    for (const p of [...e.x.html, ...e.x.text]) assert.ok(!/\{\{/.test(p));
  }
  const g = [...new Intl.Segmenter("en", { granularity: "grapheme" }).segment(d.typed("x".repeat(500)))];
  assert.equal(g.length, 80);
  assert.equal(g.at(-1).segment, "…");
  assert.equal(d.typed("x".repeat(80)), "x".repeat(80));
  assert.match(d.typed("👨‍👩‍👧‍👦".repeat(100)), /^(👨‍👩‍👧‍👦)+…$/u);                             // never half a family
  assert.equal(d.typed("first\r\nsecond\tthird"), "first second third");
  assert.equal(d.typed("$& $1 {t}"), "$& $1 {t}");
  for (const s of ["\u200c \u200b", "\u3164", "\u115f", "\u2800", "\u180e\u034f"]) assert.equal(d.typed(s), "", escape(s));
  assert.equal(d.typed("A\u3164\u3164B"), "AB");
  assert.equal(d.typed("❤️"), "❤️");
  // a phone number has a joiner between its digits; a year, a size or a price is left alone
  for (const s of ["+971501234567", "050 123 4567", "(050) 123-4567", "050–123–4567", "050\u2011123\u20114567", "050_123_4567", "050·123·4567", "٠٥٠١٢٣٤٥٦٧"]) { const x = d.typed("Call " + s); assert.ok(!/\p{Nd}\p{Nd}/u.test(x), x); assert.equal(x.replaceAll("\u200c", ""), "Call " + s); }
  assert.equal(d.typed("Sofa 2027, 120 x 200, AED 1500"), "Sofa 2027, 120 x 200, AED 1500");
  for (const s of ["evil。com", "evil．com", "evil｡com", "me＠evil"]) assert.match(d.typed(s), /\u200c/);
  assert.ok((d.typed("e" + "\u0301\u0301\u0301\u0301\u200d".repeat(28)).match(/\p{M}/gu) ?? []).length <= 4);
  for (const s of HOSTILE) assert.ok(d.bytes(d.typed(s)) <= 600);
});

test("row 4: a title with no Arabic is shown as typed, in its own direction; no title at all gets a plain word", () => {
  const raw = (l, key) => email(one(l, "ar", key)).text;
  assert.ok(raw({ kind: "event_open", ref: ID(1), title_en: "Quiz Night" }, "events").includes("- التسجيل مفتوح: \u2068Quiz Night\u2069\n"));
  assert.ok(raw({ kind: "event_open", ref: ID(1), title_en: "Quiz Night", title_ar: " " }, "events").includes("\u2068Quiz Night\u2069"));
  assert.ok(raw({ kind: "booking_mine", title_en: "Court 1", at: "2027-01-16T17:00" }, "bookings").includes("- حجزك: \u2068Court 1\u2069\n"));
  const none = (kind, lang = "en") => { const l = lineOf(one({ kind, ref: ID(1), title_en: "\u200b\u3164\u2800" }, lang, sectionOf(kind))); return l.split("\n")[0]; };
  assert.equal(none("market_ended"), "- Your listing has ended: your item");
  assert.equal(none("borrow_request"), "- A neighbour would like to borrow: your item");
  assert.equal(none("borrow_due"), "- To return: an item");                                       // not the reader's own
  assert.equal(none("pet_missing"), "- Missing: A pet, pet");
  assert.equal(none("pet_found"), "- Found: A pet is home");
  assert.equal(none("borrow_accepted", "ar"), "- قُبل طلبك: غرض");
});

test("row 5: a line with any other key fails, and what it held is in neither the output nor the error", () => {
  for (const k of ["name", "home", "phone", "note", "message", "address", "reason", "place", "title", "Kind", "home_id"]) for (const at of ["line", "section"]) {
    const r = one({ kind: "parcel", n: 1, ...(at === "line" && { [k]: "SECRET-7" }) });
    if (at === "section") r.sections[0][k] = "SECRET-7";
    assert.throws(() => d.build(r), (e) => e.message === "digest: key" && !JSON.stringify([e.message, e.stack, String(e.cause)]).includes("SECRET"), k);
  }
});

test("row 1: anything this file doesn't know gives no email, never half a one", () => {
  const good = { kind: "parcel", n: 1 };
  const bad = [[{ kind: "new_thing", n: 1 }, "kind"], [{ kind: "constructor", n: 1 }, "kind"], [{ kind: "parcel" }, "line"], [{ kind: "parcel", n: 0 }, "line"], [{ kind: "parcel", n: "2" }, "line"],
    [{ kind: "pet_found", title_en: "x" }, "line"], [{ kind: "pet_found", title_en: "x", ref: "../admin" }, "line"], [null, "line"]];
  for (const [l, why] of bad) assert.throws(() => d.build({ ...one(good), sections: [{ key: "home", lines: [good, l], more: 0 }] }), { message: "digest: " + why });
  for (const x of [{ lang: "fr" }, { how: "off" }, { code: "short" }, { code: undefined }, { community: undefined }, { community: "" }, { community: "Jubail" }, { community: "a b" }, { community: "x&id=1" }, { how: "weekly", day: null }, { how: "weekly", day: 7 }]) assert.throws(() => d.build({ ...one(good), ...x }), { message: "digest: reader" });
  for (const s of [{ key: "news", lines: [good] }, { key: "home", lines: [] }, { key: "home", lines: [good], more: -1 }]) assert.throws(() => d.build({ ...one(good), sections: [s] }), { message: "digest: section" });
});

test("row 7: nothing to say, no email", () => {
  assert.equal(d.build(READERS.C), null);
  assert.equal(d.build({ ...READERS.C, sections: [] }), null);
});

// every piece in its limit, all of them written, and together the same email as one that was never cut
function checkPieces(r, o) {
  const x = d.build(r, o), nh = o?.htmlPieces ?? d.HTML_PIECES, nt = o?.textPieces ?? d.TEXT_PIECES;
  assert.equal(x.html.length, nh); assert.equal(x.text.length, nt);
  for (const p of [...x.html, ...x.text]) assert.ok(typeof p === "string" && d.bytes(p) <= 2048 && Buffer.byteLength(p) === d.bytes(p));
  const h = x.html.join("");
  for (const t of ["div", "table", "td", "a", "span", "h1"]) assert.equal(h.split(`<${t} `).length + h.split(`<${t}>`).length, h.split(`</${t}>`).length + 1, t);
  for (const p of x.html.filter(Boolean)) assert.ok(/^<[^/]|^<\/td>/.test(p) && p.endsWith(">"));      // cut between two parts, never inside one
  const lines = (x.text.join("\n").match(/^- /gm) ?? []).length, more = [...x.text.join("\n").matchAll(/^ {2}(?:and (\d+) more|والمزيد: (\d+))$/gm)].reduce((s, m) => s + +(m[1] ?? m[2]), 0);
  const said = r.sections.reduce((s, q) => s + q.lines.length + (q.more ?? 0), 0);
  assert.equal(lines + more, said);                                                   // nothing dropped without being counted
  assert.equal(x.count, said);
  return { x, lines };
}
test("row 6: pieces of 2,048 bytes at most, cut between lines; too long: fewer lines and a higher number; under 60 KB", () => {
  for (const k of ["A", "B", "D", "E", "Ear", "F", "Far"]) {
    checkPieces(READERS[k]);
    const e = whole({ ...READERS[k], community: "a" + "b".repeat(30) });                // as it is sent, with the longest name a community can have
    assert.ok(d.bytes(e.html) + d.bytes(e.text) < 60000, k);
  }
  const full = READERS.E.sections.reduce((s, q) => s + q.lines.length, 0);
  assert.equal(checkPieces(READERS.E).lines, full);                                   // the longest digest there can be, with long titles, fits whole
  assert.equal(checkPieces(READERS.Ear).lines, full);
  const tight = checkPieces(READERS.Ear, { htmlPieces: 10, textPieces: 4 });
  assert.ok(tight.lines < full && tight.lines >= 8);
  assert.throws(() => d.build(READERS.E, { htmlPieces: 2 }), { message: "digest: size" });
  // the same email, however it is cut
  const joined = (o) => d.build(READERS.E, o).html.join("");
  assert.equal(joined({ htmlPieces: 40 }), joined());
});
test("row 6: 500 random mixes", () => {
  let seed = 20261230;
  const rnd = (n) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n, pick = (a) => a[rnd(a.length)];
  const kinds = Object.keys(d.KINDS), letters = ["a", "ع", "👩‍🚀", " ", "<", "&", "{", ".", "é", "\u202e", "🇦🇪"];
  let cut = 0;
  for (let i = 0; i < 500; i++) {
    const title = () => rnd(4) ? Array.from({ length: rnd(120) }, () => pick(letters)).join("") : pick(HOSTILE);
    const sections = Object.values(SECTION).filter((k, j, a) => a.indexOf(k) === j && rnd(5)).map((key) => ({ key, more: rnd(3) * rnd(20), lines: Array.from({ length: 1 + rnd(5) }, () => {
      const kind = pick(kinds.filter((k) => sectionOf(k) === key));
      return d.KINDS[kind].needs === "n" ? { kind, n: 1 + rnd(30) } : { kind, ref: ID(rnd(99)), title_en: title(), ...(rnd(2) && { title_ar: title() }), ...(rnd(2) && { at: "2027-01-16T17:00" }), ...(rnd(2) && { by: "2027-01-16" }) };
    }) }));
    if (!sections.length) continue;
    const o = rnd(2) ? undefined : { htmlPieces: 8 + rnd(8), textPieces: 4 + rnd(4) };
    const r = { how: pick(["daily", "weekly"]), lang: pick(["en", "ar"]), day: rnd(7), code: CODE, community: "testville", sections };
    if (checkPieces(r, o).lines < sections.reduce((s, q) => s + q.lines.length, 0)) cut++;
  }
  assert.ok(cut > 20, "some were too long: " + cut);
});

test("row 8: the plain text says the same as the html, in the same order, with full addresses and no tag of ours", () => {
  for (const k of ["A", "B", "D", "E", "Ear", "F", "Far"]) {
    const e = email(READERS[k]);
    const plain = textOf(e.text).join(" ").replace(/https:\/\/commons\.ae\S*/g, "").replace(/[-=:·.\s]/g, "");
    const seen = words(e.html).join(" ").replace(/[-=:·.\s]/g, "");
    assert.equal(seen.replace(READERS[k].lang === "ar" ? /^كومنز/ : /^Commons/, ""), plain.replace(READERS[k].lang === "ar" ? /^كومنز/ : /^Commons/, ""), k);
    assert.ok(!/<\/?(?:div|table|td|a |span|h1)\b/.test(e.text.replace(/\u2068[^\u2069]*\u2069/g, "")), k);
    assert.deepEqual([...e.text.matchAll(/: (https:\/\/commons\.ae\/\S*)$/gm)].map((m) => m[1]), links(e.html), k);
  }
});

test("row 9: every link opens a page that exists, the one the phone notification opens; the reader's code only in the footer's own links", () => {
  const same = { event_mine: "event_changed", booking_mine: "booking_cancelled", cat_vet: "cat_vet_due", cat_vet_overdue: "cat_vet_due" };
  for (const kind of Object.keys(d.KINDS)) {
    const url = d.KINDS[kind].url(ID(1));
    const phone = buildPayload([{ id: 1, kind: same[kind] ?? kind, ref: ID(1), n: 1, listing: ID(1), at: "2027-01-16T17:00", list: true }], "en").url;
    assert.equal(url, phone, kind);
    assert.ok(existsSync(new URL("commons" + url.split("?")[0] + "index.html", ROOT)), url);
  }
  for (const k of ["A", "B", "D"]) {
    const e = email(READERS[k]), own = links(e.html).filter((l) => l.includes(CODE));
    assert.deepEqual(own, ["lang", ...(READERS[k].how === "daily" ? ["weekly"] : []), "stop"].map((x) => `https://commons.ae/email/#${CODE}-${x}-${READERS[k].lang}-${READERS[k].how}`));
    for (const part of [e.html, e.text]) assert.equal(part.split(CODE).length - 1, own.length);
    assert.ok(!e.x.subject.includes(CODE));
  }
  assert.ok(existsSync(new URL("commons/email/index.html", ROOT)));
  // and the page reads every one of them. Here, because a change to digest.ts alone doesn't start the browser suite
  const LINK = new RegExp(/^var LINK = \/(.+)\/;$/m.exec(readFileSync(new URL("commons/email/email.js", ROOT), "utf8"))[1]);
  for (const lang of ["en", "ar"]) for (const how of ["daily", "weekly"]) {
    const x = d.build({ ...READERS.A, lang, how, day: how === "weekly" ? 1 : null });
    for (const part of [x.html, x.text]) {
      const read = part.join("").match(/https:\/\/commons\.ae\/email[^\s"<]*/g).map((u) => LINK.exec(new URL(u).hash)?.slice(1) ?? u);
      assert.deepEqual(read, ["lang", ...(how === "daily" ? ["weekly"] : []), "stop"].map((what) => [CODE, what, lang, how]));
    }
  }
  // Choose What's In It: the app's own reading of an address (home.js) knows the one in the email
  const SCREEN = new RegExp(/function appHash\(h\)\{ var m = \/(.+?)\/\.exec/.exec(readFileSync(new URL("commons/home/home.js", ROOT), "utf8"))[1]);
  for (const lang of ["en", "ar"]) for (const how of ["daily", "weekly"]) {
    const x = d.build({ ...READERS.A, lang, how, day: how === "weekly" ? 1 : null });
    for (const part of [x.html, x.text]) {
      const at = part.join("").replaceAll("&#38;", "&").match(/https:\/\/commons\.ae\/home[^\s"<#]*#[^\s"<]*/g).map((u) => SCREEN.exec(new URL(u).hash)?.[1] ?? u);
      assert.deepEqual(at, ["digest"]);
    }
  }
});

test("MCO-c: every link names the reader's own community, once, and is otherwise the link it was", () => {
  const every = Object.keys(d.KINDS).map((kind) => ({ kind, n: 1, ref: ID(1), title_en: "X", title_ar: "X", species: "cat", at: "2027-01-16T17:00" }));
  for (const lang of ["en", "ar"]) for (const how of ["daily", "weekly"]) for (const community of ["jubail", "e2e"]) {
    let seen = 0;
    for (const line of every) {
      const fields = { n: ["n"], event: ["ref", "title_en", "title_ar", "at"], court: ["title_en", "title_ar", "at"], thing: ["ref", "title_en"] }[d.KINDS[line.kind].needs];
      const l = Object.fromEntries(Object.entries(line).filter(([k]) => k === "kind" || fields.includes(k)));
      const e = whole({ ...one(l, lang, sectionOf(line.kind)), how, day: how === "weekly" ? 1 : null, community });
      const inText = [...e.text.matchAll(/https:\/\/commons\.ae\/\S*/g)].map((m) => m[0]);
      assert.deepEqual(inText, links(e.html), line.kind);
      assert.ok(inText.length >= 5, line.kind);                       // the line, Open Commons, and three or four in the footer
      for (const x of inText) assert.deepEqual(new URL(x).searchParams.getAll("community"), [community], x);
      const u = new URL(inText[0]); u.searchParams.delete("community");
      assert.equal(u.pathname + u.search + u.hash, d.KINDS[line.kind].url(ID(1)), line.kind);
      seen++;
    }
    assert.equal(seen, Object.keys(d.KINDS).length);
  }
});

test("row 11: words on their background are at least 4.5:1, light and dark; every coloured word has a dark twin", () => {
  const h = email(READERS.A).html, dark = Object.fromEntries([...h.matchAll(/^\.([a-z0-9,.]+)\{([^}]*)\}$/gm)].flatMap((m) => m[1].split(",").map((c) => [c.replace(".", ""), m[2]])));
  const lum = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16) / 255).map((c) => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const color = (css) => /(?:^|;)color:(#[0-9A-F]{6})/i.exec(css)?.[1], back = (css) => /background-color:(#[0-9A-F]{6})/i.exec(css)?.[1];
  const seen = new Set();
  for (const m of h.matchAll(/<[a-z0-9]+ [^>]*class="([a-z0-9 ]+)"[^>]*style="([^"]*)"/g)) {
    const c = m[1].split(" ").find((x) => ["ink", "muted", "kick", "btn", "miss", "found"].includes(x)), fg = color(m[2]);
    if (!c || !fg) continue;
    seen.add(c);
    for (const page of back(m[2]) ? [back(m[2])] : ["#FBF7EF", "#FFFFFF"]) assert.ok(ratio(fg, page) >= 4.5, `light ${c} ${fg} on ${page}`);
    for (const page of back(dark[c]) ? [back(dark[c])] : ["#141210", "#1F1C17"]) assert.ok(ratio(color(dark[c]), page) >= 4.5, `dark ${c} on ${page}`);
  }
  assert.deepEqual([...seen].sort(), ["btn", "found", "ink", "kick", "miss", "muted"]);
  // with pictures blocked: only the wordmark has words, the rest is decoration
  assert.deepEqual([...h.matchAll(/<img [^>]*alt="([^"]*)"/g)].map((m) => m[1]).filter(Boolean), ["Commons"]);
  for (const m of h.matchAll(/<img src="https:\/\/commons\.ae\/([^"]+)"/g)) assert.ok(existsSync(new URL("commons/" + m[1], ROOT)), m[1]);
  for (const m of email(READERS.D).html.matchAll(/<img src="https:\/\/commons\.ae\/([^"]+)"/g)) assert.ok(existsSync(new URL("commons/" + m[1], ROOT)), m[1]);
});

test("a section's name stands out: bigger than every title under it (Zeeshan, 2026-12-30)", () => {
  for (const k of ["A", "D"]) {
    const html = d.filledIn(d.layout(READERS[k].lang, DAY), d.build(READERS[k])).html;
    const sizes = (re) => [...html.matchAll(re)].map((m) => +m[1]);
    const names = sizes(/<div class="kick" style="[^"]*font-size:(\d+)px[^"]*"><img /g), titles = sizes(/<div class="ink" style="[^"]*font-size:(\d+)px/g);
    assert.equal(names.length, READERS[k].sections.length);
    assert.ok(titles.length && Math.min(...names) >= Math.max(...titles) + 4, `${names} over ${titles}`);
  }
});
