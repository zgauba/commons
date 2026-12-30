// Sends the invented digests to our own inboxes, through real Broadcasts (docs/plans/DIG-b1-contract.md rows 12 to 14).
// By hand, from the Mac, one step at a time; never in CI, never from a server:
//   RESEND_TEST_KEY=… DIGEST_TEST_TO=one,two DIGEST_TEST_IMAGES=https://….pages.dev/assets/email/ node send.mjs <step>
// Steps: look (reads only) · setup · round1 … round4 · inboxes (Resend's own test addresses) · state (reads only) · clean
// The key and the addresses are never written down or printed: an address shows as #1 or #2. What was made and how many
// emails went is kept in a small file outside the repo, so the limits hold across runs.
import { readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { pathToFileURL } from "node:url";
import * as d from "../../supabase/commons/functions/jc-email-send/digest.ts";
import { READERS, DAY } from "./readers.mjs";

const API = "https://api.resend.com", DOMAIN = "news.commons.ae";
export const LIMIT = { own: 8, resend: 4 };
export const INBOXES = ["delivered@resend.dev", "bounced@resend.dev", "complained@resend.dev", "delivered+removed@resend.dev"];
export const ROUNDS = {
  round1: { readers: ["A", "D"] },                                  // the look; no unsubscribe link of Resend's
  round2: { readers: ["D", "A"], theirLink: true },                 // the other way round; with it
  round3: { readers: ["Ear", "E"], theirLink: true, again: true, emptyAtSent: true },   // the longest; contacts deleted and made again; emptied the moment it says "sent"
  round4: { readers: ["F", "Far"], theirLink: true },               // hostile titles
};
const KEYS = ["jc_subject", ...Array.from({ length: d.HTML_PIECES }, (_, i) => d.pieceKey("h", i)), ...Array.from({ length: d.TEXT_PIECES }, (_, i) => d.pieceKey("t", i))];
export const values = (x) => Object.fromEntries([["jc_subject", x?.subject ?? ""], ...KEYS.slice(1).map((k) => {
  const i = +k.slice(4) - 1; return [k, (k[3] === "h" ? x?.html : x?.text)?.[i] ?? ""]; })]);

export async function run(step, { env, fetch, file, log = console.log, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  const key = env.RESEND_TEST_KEY ?? "", to = (env.DIGEST_TEST_TO ?? "").split(",").map((x) => x.trim()).filter(Boolean), images = env.DIGEST_TEST_IMAGES ?? "";
  if (!/^re_\w+$/.test(key)) throw new Error("RESEND_TEST_KEY is missing");
  if (to.length !== 2 || new Set(to.map((x) => x.toLowerCase())).size !== 2 || to.some((x) => !/^[^\s@,]+@[^\s@,]+\.[a-z]+$/i.test(x) || /@(?:.*\.)?(?:commons\.ae|resend\.dev)$/i.test(x))) throw new Error("DIGEST_TEST_TO needs exactly two addresses of our own");
  if (!/^https:\/\/([a-z0-9-]+\.)*(commons\.ae|pages\.dev)\/assets\/email\/$/.test(images)) throw new Error("DIGEST_TEST_IMAGES must be …/assets/email/ on commons.ae or its preview");
  let was = { own: 0, resend: 0, done: [], contacts: {}, segments: [], properties: [], broadcasts: [] };
  try { was = JSON.parse(readFileSync(file, "utf8")); } catch (e) { if (e.code !== "ENOENT") throw new Error("the count can't be read: stopping"); }
  const save = () => writeFileSync(file, JSON.stringify(was), { mode: 0o600 });
  const hide = (s) => [key, ...to].reduce((t, x, i) => t.replace(new RegExp(x.replace(/[^\w]/g, "\\$&"), "gi"), i ? "#" + i : "[key]"), String(s));
  const say = (...a) => log(hide(a.join(" ")));
  const call = async (method, path, body) => {
    await sleep(130);                                                 // under 8 a second
    const r = await fetch(API + path, { method, redirect: "error", headers: { authorization: "Bearer " + key, "content-type": "application/json" }, ...(body && { body: JSON.stringify(body) }) });
    const j = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, body: j, why: hide(`${r.status} ${j.name ?? ""} ${j.message ?? ""}`) };
  };
  const must = async (...a) => { const r = await call(...a); if (!r.ok) throw new Error(`${a[0]} ${hide(a[1])}: ${r.why}`); return r.body; };
  const all = async (path) => { const out = []; for (let after = ""; ;) { const p = await must("GET", `${path}?limit=100${after && "&after=" + after}`); out.push(...p.data); if (!p.has_more || !p.data.length) return out; after = p.data.at(-1).id; } };

  async function domainReady() {
    const row = (await all("/domains")).find((x) => x.name === DOMAIN), x = row && await must("GET", "/domains/" + row.id);
    say(`${DOMAIN}: ${x?.status ?? "not there"}, open tracking ${x?.open_tracking}, click tracking ${x?.click_tracking}`);
    return x?.status === "verified" && x.open_tracking === false && x.click_tracking === false;
  }
  async function contact(name, address, props, segment) {
    const made = await call("POST", "/contacts", { email: address, properties: props, segments: [{ id: segment }] });
    if (!made.ok) throw new Error(`contact ${name}: ${made.why}`);
    say(`contact ${name}: ${was.contacts[name] ? (was.contacts[name] === made.body.id ? "same id as before" : "a new id") : "made"}`);
    was.contacts[name] = made.body.id; save();
    return made.body.id;
  }
  // The only way anything goes out. The count is raised before Send is pressed, and never lowered.
  async function broadcast(name, lang, segment, kind, n, theirLink) {
    if (was[kind] + n > LIMIT[kind]) throw new Error(`that would be ${was[kind] + n} of ${LIMIT[kind]} emails: not sent`);
    const inList = (await all(`/segments/${segment}/contacts`)).length;
    if (inList !== n) throw new Error(`the list holds ${inList}, not ${n}: not sent`);
    const l = d.layout(lang, DAY, { images });
    if (theirLink) { l.html = l.html.replace("</td></tr>\n</table>\n<!--[if mso]>", `<div style="padding:10px 0 0;font-size:12px"><a class="muted" style="color:#6A6456" href="{{{RESEND_UNSUBSCRIBE_URL}}}">Unsubscribe</a></div></td></tr>\n</table>\n<!--[if mso]>`); l.text += "\nUnsubscribe: {{{RESEND_UNSUBSCRIBE_URL}}}"; }
    const made = await must("POST", "/broadcasts", { name, segment_id: segment, from: d.FROM, reply_to: d.REPLY_TO, subject: "{{{contact.jc_subject}}}", html: l.html, text: l.text });
    was.broadcasts.push(made.id); was[kind] += n; save();
    await must("POST", `/broadcasts/${made.id}/send`, {});
    say(`${name}: sent for ${n}; ${was[kind]} of ${LIMIT[kind]} used`);
    return made.id;
  }
  async function untilSent(id) {
    for (let i = 0; i < 120; i++) { const b = await must("GET", "/broadcasts/" + id); if (b.status === "sent") { say(`says "sent" after about ${i * 5} s`); return true; } await sleep(5000); }
    say("not \"sent\" after 10 minutes"); return false;
  }
  const segment = async (name) => { const s = await must("POST", "/segments", { name }); was.segments.push(s.id); save(); return s.id; };

  if (step === "look") {
    const ready = await domainReady();
    say(`segments: ${(await all("/segments")).map((x) => x.name).join(", ") || "none"}`);
    say(`properties: ${(await all("/contact-properties")).map((x) => x.key).join(", ") || "none"}`);
    say(`contacts: ${(await all("/contacts")).length}; broadcasts: ${(await all("/broadcasts")).length}`);
    return ready;
  }
  if (step === "setup") {
    if (!await domainReady()) throw new Error("the domain isn't ready: nothing may be sent");
    const there = (await all("/contact-properties")).map((x) => x.key);
    for (const k of KEYS.filter((x) => !there.includes(x))) { const p = await call("POST", "/contact-properties", { key: k, type: "string" }); if (!p.ok) throw new Error(`only ${was.properties.length} values fit: ${p.why}`); was.properties.push(p.body.id); save(); }
    say(`${was.properties.length} values made`);
    return true;
  }
  if (Object.hasOwn(ROUNDS, step)) {
    const r = ROUNDS[step];
    if (was.done.includes(step)) throw new Error(step + " has already gone");
    if (was.own + 2 > LIMIT.own) throw new Error(`that would be ${was.own + 2} of ${LIMIT.own} emails: not sent`);
    if (!await domainReady()) throw new Error("the domain isn't ready: nothing may be sent");
    // a contact that is still there is deleted first: "made again after deletion" is one of the questions
    if (r.again) for (const n of ["#1", "#2"]) if (was.contacts[n]) say(`delete ${n}: ${(await call("DELETE", "/contacts/" + was.contacts[n])).status}`);
    was.done.push(step); save();
    for (const [i, name] of r.readers.entries()) {
      const s = await segment(`b1-${step}-${i + 1}`), x = d.build(READERS[name], { images });
      const id = await contact("#" + (i + 1), to[i], values(x), s);
      const c = await must("GET", "/contacts/" + id);
      say(`#${i + 1} subscribed: ${!c.unsubscribed}`);
      if (c.unsubscribed) { say(`#${i + 1}: unsubscribed at Resend, left alone, no email`); continue; }     // never written back: it is the person's own wish
      const b = await broadcast(`b1-${step}-${name}`, x.lang, s, "own", 1, r.theirLink);
      if (r.emptyAtSent && await untilSent(b)) say(`emptied: ${(await call("PATCH", "/contacts/" + id, { properties: values(null) })).status}`);
    }
    return true;
  }
  if (step === "inboxes") {
    if (was.done.includes(step)) throw new Error(step + " has already gone");
    if (!await domainReady()) throw new Error("the domain isn't ready: nothing may be sent");
    was.done.push(step); save();
    const s = await segment("b1-inboxes"), x = d.build(READERS.B, { images });
    for (const a of INBOXES) await contact(a, a, values(x), s);
    const b = await broadcast("b1-inboxes", "en", s, "resend", INBOXES.length, true);
    say(`removed while sending: ${(await call("DELETE", `/contacts/${was.contacts[INBOXES[3]]}/segments/${s}`)).status}`);
    await untilSent(b);
    return true;
  }
  if (step === "state") {
    for (const [n, id] of Object.entries(was.contacts)) { const c = await call("GET", "/contacts/" + id); say(`${n}: ${c.ok ? "unsubscribed " + c.body.unsubscribed : c.why}`); }
    for (const id of was.broadcasts) { const b = await must("GET", "/broadcasts/" + id); say(`${b.name}: ${b.status}`); }
    say(`used: ${was.own} of ${LIMIT.own}, ${was.resend} of ${LIMIT.resend}`);
    return true;
  }
  if (step === "clean") {                                             // only what this script made
    const gone = async (path, ids) => { const left = []; for (const id of ids) { const r = await call("DELETE", `${path}/${id}`); if (!r.ok && r.status !== 404) { left.push(id); say(`${path}: ${r.why}`); } } return left; };
    const keep = await gone("/contacts", Object.values(was.contacts));
    was.contacts = Object.fromEntries(Object.entries(was.contacts).filter(([, id]) => keep.includes(id)));
    was.segments = await gone("/segments", was.segments); was.properties = await gone("/contact-properties", was.properties); save();
    say(`left behind: ${keep.length + was.segments.length + was.properties.length}; sent broadcasts stay in Resend's history: ${was.broadcasts.length}`);
    return !(keep.length + was.segments.length + was.properties.length);
  }
  throw new Error("steps: look setup round1 round2 round3 round4 inboxes state clean");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href)
  run(process.argv[2], { env: process.env, fetch, file: homedir() + "/.commons-digest-test.json" }).then((ok) => { if (!ok) process.exitCode = 1; }, (e) => { console.error(e.message); process.exitCode = 1; });
