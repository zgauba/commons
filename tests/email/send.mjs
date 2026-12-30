// Sends the invented digests to our own inboxes, through real Broadcasts (docs/plans/DIG-b1-contract.md rows 12 to 14).
// By hand, from the Mac, one step at a time; never in CI, never from a server:
//   read -rs RESEND_TEST_KEY; export RESEND_TEST_KEY        (typed unseen, so it isn't in the shell's history)
//   read -r DIGEST_TEST_TO; export DIGEST_TEST_TO           (one,two; shown as typed: check them, a typo is a stranger)
//   DIGEST_TEST_IMAGES=https://<branch>.commons-app-cp6.pages.dev/assets/email/ node send.mjs <step>
//   unset RESEND_TEST_KEY DIGEST_TEST_TO                    (when done)
// Steps: look (reads only) · setup · round1 … round4 · inboxes (Resend's own test addresses) · state (reads only) · clean
// The key and the addresses are never written down or printed: an address shows as #1 or #2. What was made and how many
// emails went is kept in a small file outside the repo, so the limits hold across runs. One list at Resend at a time: the
// free plan has three. A step that broke off can be run again: whoever's Send was pressed is never sent that one again.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, unlinkSync } from "node:fs";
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

// two runs at once would each count from the same number
// Resend's update leaves the old text standing under an empty value; only null clears it (seen 2026-12-30)
const over = (x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, v === "" ? null : v]));
export async function run(step, o) {
  const lock = o.file + ".lock";
  try { writeFileSync(lock, "", { flag: "wx", mode: 0o600 }); }
  catch (e) { throw new Error(e.code === "EEXIST" ? `another run is going; if none is, delete ${lock}` : "no lock can be made: stopping"); }
  try { return await steps(step, o); } finally { unlinkSync(lock); }
}
async function steps(step, { env, fetch, file, log = console.log, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  const key = env.RESEND_TEST_KEY ?? "", to = (env.DIGEST_TEST_TO ?? "").split(",").map((x) => x.trim()).filter(Boolean), images = env.DIGEST_TEST_IMAGES ?? "";
  if (!/^re_\w+$/.test(key)) throw new Error("RESEND_TEST_KEY is missing");
  if (to.length !== 2 || new Set(to.map((x) => x.toLowerCase())).size !== 2 || to.some((x) => !/^[^\s@,]+@[^\s@,]+\.[a-z]+$/i.test(x) || /@(?:.*\.)?(?:commons\.ae|resend\.dev)$/i.test(x))) throw new Error("DIGEST_TEST_TO needs exactly two addresses of our own");
  if (!/^https:\/\/(commons\.ae|[a-z0-9-]+\.commons-app-cp6\.pages\.dev)\/assets\/email\/$/.test(images)) throw new Error("DIGEST_TEST_IMAGES must be …/assets/email/ on commons.ae or its preview");
  let was = { own: 0, resend: 0, done: [], contacts: {}, made: [], segments: [], properties: [], broadcasts: [] };   // made: every contact id, also of one made again
  try { was = JSON.parse(readFileSync(file, "utf8")); } catch (e) { if (e.code !== "ENOENT") throw new Error("the count can't be read: stopping"); }
  const save = () => writeFileSync(file, JSON.stringify(was), { mode: 0o600 });
  const who = createHash("sha256").update(to.join().toLowerCase()).digest("hex");
  if (was.who && was.who !== who) throw new Error("not the two addresses of the first run, in the same order: stopping");
  const hide = (s) => [key, ...to].reduce((t, x, i) => [x, encodeURIComponent(x)].reduce((u, y) => u.replace(new RegExp(y.replace(/[^\w]/g, "\\$&"), "gi"), i ? "#" + i : "[key]"), t), String(s));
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
  // Makes the contact, or refreshes the one we made. One that was there before us is never touched. Nothing is sent on
  // values that can't be read back as the ones just written.
  async function contact(name, address, props, segment) {
    const there = await call("GET", "/contacts/" + encodeURIComponent(address));
    if (!there.ok && there.status !== 404) throw new Error(`contact ${name}: ${there.why}`);
    let id = there.ok ? there.body.id : null;
    // it wasn't there when we began to make it, and the answer never came: it is ours
    if (id && was.making === name && !was.made.includes(id)) was.made.push(id);
    if (id && !was.made.includes(id)) throw new Error(`contact ${name} was at Resend before this test: left alone, nothing sent`);
    if (id) {
      await must("PATCH", "/contacts/" + id, { properties: over(props) });
      await must("POST", `/contacts/${id}/segments/${segment}`);
      say(`contact ${name}: still there, refreshed`);
    } else {
      was.making = name; was.who = who; save();
      id = (await must("POST", "/contacts", { email: address, properties: props, segments: [{ id: segment }] })).id;
      say(`contact ${name}: ${!was.contacts[name] ? "made" : was.made.includes(id) ? "same id as before" : "a new id"}`);
      if (!was.made.includes(id)) was.made.push(id);
    }
    was.contacts[name] = id; delete was.making; save();
    const c = await must("GET", "/contacts/" + id), old = Object.keys(props).filter((k) => (c.properties?.[k]?.value ?? "") !== props[k]);
    if (old.length) throw new Error(`contact ${name}: ${old.length} values aren't the ones just written: not sent`);
    return c;
  }
  // The only way anything goes out. The count is raised before Send is pressed, and never lowered.
  async function broadcast(done, name, lang, segment, kind, n, theirLink) {
    if (was[kind] + n > LIMIT[kind]) throw new Error(`that would be ${was[kind] + n} of ${LIMIT[kind]} emails: not sent`);
    const inList = (await all(`/segments/${segment}/contacts`)).length;
    if (inList !== n) throw new Error(`the list holds ${inList}, not ${n}: not sent`);
    const l = d.layout(lang, DAY, { images });
    if (theirLink) { const plain = l.html; l.html = l.html.replace("</td></tr>\n</table>\n<!--[if mso]>", `<div style="padding:10px 0 0;font-size:12px"><a class="muted" style="color:#6A6456" href="{{{RESEND_UNSUBSCRIBE_URL}}}">Unsubscribe</a></div></td></tr>\n</table>\n<!--[if mso]>`); l.text += "\nUnsubscribe: {{{RESEND_UNSUBSCRIBE_URL}}}"; if (l.html === plain) throw new Error("no place found for Resend's link: not sent"); }
    const made = await must("POST", "/broadcasts", { name, segment_id: segment, from: d.FROM, reply_to: d.REPLY_TO, subject: "{{{contact.jc_subject}}}", html: l.html, text: l.text });
    was.broadcasts.push(made.id); was[kind] += n; was.done.push(done); save();
    await must("POST", `/broadcasts/${made.id}/send`, {});
    say(`${name}: sent for ${n}; ${was[kind]} of ${LIMIT[kind]} used`);
    return made.id;
  }
  async function untilSent(id) {
    for (let i = 0; i < 120; i++) { const b = await must("GET", "/broadcasts/" + id); if (b.status === "sent") { say(`says "sent" after about ${i * 5} s`); return true; } await sleep(5000); }
    say("not \"sent\" after 10 minutes"); return false;
  }
  const segment = async (name) => { const s = await must("POST", "/segments", { name }); was.segments.push(s.id); save(); return s.id; };
  const gone = async (path, ids) => { const left = []; for (const id of ids) { const x = await call("DELETE", `${path}/${id}`); if (!x.ok && x.status !== 404) { left.push(id); say(`${path}: ${x.why}`); } } return left; };
  // The list of the last email goes before the next is made, but never under an email that is still going out.
  async function noList() {
    for (const id of was.broadcasts) { const b = await call("GET", "/broadcasts/" + id); if (!b.ok && b.status !== 404) throw new Error("broadcast: " + b.why); if (b.ok && !["draft", "sent", "canceled"].includes(b.body.status)) throw new Error(`${b.body.name} is still ${b.body.status}: try again later`); }
    was.segments = await gone("/segments", was.segments); save();
    if (was.segments.length) throw new Error("the last list can't be deleted: stopping");
  }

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
    const left = r.readers.map((name, i) => ({ name, n: "#" + (i + 1), to: to[i], done: `${step}#${i + 1}` })).filter((x) => !was.done.includes(x.done));
    if (!left.length) throw new Error(step + " has already gone");
    if (was.own + left.length > LIMIT.own) throw new Error(`that would be ${was.own + left.length} of ${LIMIT.own} emails: not sent`);
    if (!await domainReady()) throw new Error("the domain isn't ready: nothing may be sent");
    for (const p of left) {
      await noList();
      // a contact that is still there is deleted first: "made again after deletion" is one of the questions
      if (r.again && was.contacts[p.n]) say(`delete ${p.n}: ${(await call("DELETE", "/contacts/" + was.contacts[p.n])).status}`);
      const s = await segment(`b1-${p.done.replace("#", "-")}`), x = d.build(READERS[p.name], { images });
      const c = await contact(p.n, p.to, values(x), s);
      say(`${p.n} subscribed: ${!c.unsubscribed}`);
      if (c.unsubscribed) { say(`${p.n}: unsubscribed at Resend, left alone, no email`); continue; }     // never written back: it is the person's own wish
      const b = await broadcast(p.done, `b1-${step}-${p.name}`, x.lang, s, "own", 1, r.theirLink);
      if (!await untilSent(b)) return false;
      if (r.emptyAtSent) say(`emptied: ${(await call("PATCH", "/contacts/" + c.id, { properties: over(values(null)) })).status}`);
    }
    await noList();
    return true;
  }
  if (step === "inboxes") {
    if (was.done.includes(step)) throw new Error(step + " has already gone");
    if (was.resend + INBOXES.length > LIMIT.resend) throw new Error(`that would be ${was.resend + INBOXES.length} of ${LIMIT.resend} emails: not sent`);
    if (!await domainReady()) throw new Error("the domain isn't ready: nothing may be sent");
    await noList();
    const s = await segment("b1-inboxes"), x = d.build(READERS.B, { images });
    for (const a of INBOXES) await contact(a, a, values(x), s);
    const b = await broadcast(step, "b1-inboxes", "en", s, "resend", INBOXES.length, true);
    say(`removed while sending: ${(await call("DELETE", `/contacts/${was.contacts[INBOXES[3]]}/segments/${s}`)).status}`);
    if (!await untilSent(b)) return false;
    await noList();
    return true;
  }
  if (step === "state") {
    for (const [n, id] of Object.entries(was.contacts)) { const c = await call("GET", "/contacts/" + id); say(`${n}: ${c.ok ? "unsubscribed " + c.body.unsubscribed : c.why}`); }
    for (const id of was.broadcasts) { const b = await call("GET", "/broadcasts/" + id); say(b.ok ? `${b.body.name}: ${b.body.status}` : `broadcast: ${b.why}`); }
    say(`used: ${was.own} of ${LIMIT.own}, ${was.resend} of ${LIMIT.resend}`);
    return true;
  }
  if (step === "clean") {                                             // only what this script made
    const drafts = [];                                                // one whose Send failed could still be sent by hand
    for (const id of was.broadcasts) { const b = await call("GET", "/broadcasts/" + id); if (b.ok ? b.body.status === "draft" : b.status !== 404) drafts.push(id); }
    const unsent = await gone("/broadcasts", drafts);
    await noList();
    was.broadcasts = was.broadcasts.filter((id) => !drafts.includes(id) || unsent.includes(id));
    was.made = await gone("/contacts", was.made);
    was.contacts = Object.fromEntries(Object.entries(was.contacts).filter(([, id]) => was.made.includes(id)));
    was.properties = await gone("/contact-properties", was.properties); save();
    const left = unsent.length + was.made.length + was.properties.length;
    say(`left behind: ${left}; sent broadcasts stay in Resend's history: ${was.broadcasts.length - unsent.length}`);
    return !left;
  }
  throw new Error("steps: look setup round1 round2 round3 round4 inboxes state clean");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href)
  run(process.argv[2], { env: process.env, fetch, file: homedir() + "/.commons-digest-test.json" }).then((ok) => { if (!ok) process.exitCode = 1; }, (e) => { console.error(e.message); process.exitCode = 1; });
