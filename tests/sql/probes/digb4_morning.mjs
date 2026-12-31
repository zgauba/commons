// DIG-b4 row 23: one whole morning, the real run.ts and the real database functions on a rehearsal copy; only Resend is pretended (tests/email/morning.mjs).
// By hand, from the Mac (Node), with the copy on the Mac mini; about a minute. Never CI, never live: it builds its own throwaway Postgres, as tests/sql/copy/run.sh does.
//   node tests/sql/probes/digb4_morning.mjs            the morning, the day after, and stopped at every 7th call
//   node tests/sql/probes/digb4_morning.mjs idle       row 22: what a minute with nothing to do costs, and one with many contacts waiting to be deleted
// The last part is DIG-b5's (docs/plans/DIG-b5-gaps-contract.md row 6): a community switched off, or an account deleted, between the last check and Send, and while Resend is sending.
// It keeps the pretend database of morning.mjs honest. Every person, address and title is made up.
import { spawn, execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { handle } from "../../../supabase/commons/functions/jc-email-send/codes.ts";
import { work } from "../../../supabase/commons/functions/jc-email-send/contacts.ts";
import { build } from "../../../supabase/commons/functions/jc-email-send/digest.ts";
import { API } from "../../../supabase/commons/functions/jc-email-send/resend.ts";
import { run, valuesOf } from "../../../supabase/commons/functions/jc-email-send/run.ts";
import { allowed, hasText, KEY, resend } from "../../email/morning.mjs";

const REPO = fileURLToPath(new URL("../../..", import.meta.url)), HOST = process.env.REHEARSE_HOST ?? "macmini";

// ---------- a throwaway copy, and one connection to it ----------
const tar = execFileSync("tar", ["-cf", "-", "-C", REPO, "supabase/commons/migrations", "tests/sql/copy/stand_ins.sql"], { maxBuffer: 1 << 28, env: { ...process.env, COPYFILE_DISABLE: "1" } });
const boot = `set -euo pipefail; export LC_ALL=C PGCLIENTENCODING=UTF8; PG=/opt/homebrew/opt/postgresql@17/bin
T=$(mktemp -d /tmp/rhc.XXXXXX); trap '"$PG/pg_ctl" -D "$T/data" -m immediate -w stop >/dev/null 2>&1 || true; rm -rf "$T"' EXIT; trap 'exit 130' HUP INT TERM PIPE
head -c ${tar.length} >"$T/in.tar"; tar -xf "$T/in.tar" -C "$T"
"$PG/initdb" -D "$T/data" -U supabase_admin -A trust -E UTF8 --locale=en_US.UTF-8 --locale-provider=icu --icu-locale=en-US >"$T/log" 2>&1
"$PG/pg_ctl" -D "$T/data" -l "$T/log" -w start -o "-c cluster_name=commons-rehearsal-copy -c timezone=UTC -c listen_addresses='' -k $T -c fsync=off -c synchronous_commit=off -c autovacuum=off" >/dev/null 2>&1 </dev/null
q() { "$PG/psql" -X -q -h "$T" -U "$1" -d postgres -v ON_ERROR_STOP=1 -1 -f "$2" >"$T/out" 2>&1 </dev/null || { grep -m3 ERROR "$T/out"; exit 1; }; }
q supabase_admin "$T/tests/sql/copy/stand_ins.sql"
for f in "$T"/supabase/commons/migrations/*.sql; do sed -E 's/^(create extension if not exists (pg_cron|pg_net)( |;).*)$/-- \\1/' "$f" >"$T/m.sql"; q postgres "$T/m.sql"; done
echo READY; "$PG/psql" -X -q -At -h "$T" -U postgres -d postgres 2>&1`;
const psql = spawn("ssh", ["-T", "-o", "BatchMode=yes", HOST, `bash -c '${boot.replace(/'/g, `'\\''`)}'`], { stdio: ["pipe", "pipe", "inherit"] });
let text = "", hear = () => {}, over = false;
psql.stdout.on("data", (x) => { text += x; hear(); }); psql.on("exit", () => { over = true; hear(); });
const until = (mark) => new Promise((yes, sorry) => { hear = () => { const i = text.indexOf(mark + "\n"); if (i >= 0) { const s = text.slice(0, i); text = text.slice(i + mark.length + 1); hear = () => {}; yes(s); } else if (over) sorry(new Error("the copy went away: " + text.slice(-500))); }; hear(); });
psql.stdin.write(tar); await until("READY");
let turn = Promise.resolve(), k = 0;
// one after the other: it is one connection
const sql = (s) => { const mine = turn.then(async () => { const mark = "=done=" + ++k; psql.stdin.write(s + ";\n\\echo " + mark + "\n"); const r = (await until(mark)).trim(); if (/^(psql:.*)?ERROR: /m.test(r)) throw new Error(r.match(/ERROR: .*/)[0]); return r; }); turn = mine.catch(() => {}); return mine; };
const q = (s) => "'" + String(s).replaceAll("'", "''") + "'";
const value = (name, v) => (v === null ? "null" : typeof v === "number" ? String(v) : Array.isArray(v) && ["p_ids", "p_unsubscribed"].includes(name) ? `array[${v.map(q).join()}]::text[]` : typeof v === "object" ? q(JSON.stringify(v)) + "::jsonb" : q(v));
const one = async (s) => JSON.parse(await sql(`select coalesce(to_jsonb((${s})), 'null')`));
// as the function calls it: with the server key's rights, by name
let onRpc = () => {};
const rpc = async (fn, args = {}) => { onRpc(fn, args); await sql("set role service_role"); try { return { error: null, data: await one(`select public.${fn}(${Object.entries(args).map(([n, v]) => `${n} => ${value(n, v)}`).join(", ")})`) }; } catch (e) { errors.push(fn + ": " + e.message); return { error: { message: "x" }, data: null }; } finally { await sql("reset role"); } };
const errors = [];

// ---------- 45 readers in two communities ----------
const U = (i) => `00000000-0000-4000-8000-000000096${String(i).padStart(3, "0")}`;
async function seed(n) {
  await sql(`do $$ declare h uuid; c text; begin
    update jc_communities set digest_on = false where digest_on;
    insert into jc_communities (id, name_en, map_lat, map_lng, tz, digest_on, modules) select x, x, 24.5, 54.4, 'UTC', true, '{"marketplace":{"enabled":true}}' from unnest(array['testville96a', 'testville96b']) x;
    insert into jc_villages (community_id, key, name_en) select x, 'north', 'North' from unnest(array['testville96a', 'testville96b']) x;
    for i in 1..${n} loop
      c := case when i % 3 = 0 then 'testville96b' else 'testville96a' end;
      insert into auth.users (id, email, created_at) values (('00000000-0000-4000-8000-000000096' || lpad(i::text, 3, '0'))::uuid, 'n' || i || '@home.test', now());
      insert into jc_accounts (user_id, community_id, display_name) select id, c, 'Person ' || i from auth.users where email = 'n' || i || '@home.test';
      insert into jc_homes (community_id, village_key, home_type, number_raw) values (c, 'north', 'villa', 'S96-' || i) returning id into h;
      insert into jc_home_members (user_id, community_id, home_id, via, joined_at) select id, c, h, 'claim', now() - interval '20 days' from auth.users where email = 'n' || i || '@home.test';
      -- their own: a listing that ended yesterday, one more for every third
      insert into jc_market_listings (id, community_id, poster, home_id, kind, category, title, contact, state, expires_at, created_at)
        select gen_random_uuid(), c, u.id, h, 'free', 'other', 'Lamp ' || i || '-' || g, '+971500000096', 'open', now() - interval '20 hours', now() - interval '31 days' from auth.users u, generate_series(1, 1 + i % 3) g where u.email = 'n' || i || '@home.test';
      insert into jc_digest_prefs (user_id, community_id, how, lang, link_code, turned_on_at, confirmed_at, confirmed_fp)
        select id, c, case when i % 2 = 0 then 'weekly' else 'daily' end, case when i % 4 = 0 or i % 9 = 0 then 'ar' else 'en' end, md5('s96' || i), now() - interval '6 days', now() - interval '5 days' + i * interval '1 minute', jc_private.digest_fp(id, email) from auth.users where email = 'n' || i || '@home.test';
    end loop;
    perform vault.create_secret('${KEY}', 'jc_resend_digest_key');
  end $$`);
  // the slow start is over, today is every Weekly reader's own day, and it is half past nine there
  await sql(`insert into jc_digest_runs (day, tz, stage, sent, started_at) select date '2020-01-01' + g, 'past', 'done', 1, now() - interval '100 days' from generate_series(1, 28) g`);
  await clock();
}
const clock = () => sql(`do $$ declare o interval := date_trunc('second', now() at time zone 'UTC')::time - time '09:30'; begin
    update jc_communities set tz = '<s96>' || case when o < interval '0' then '-' else '+' end || to_char(case when o < interval '0' then -o else o end, 'HH24:MI:SS') where id like 'testville96%';
    update jc_digest_prefs set weekly_day = extract(dow from (now() at time zone (select tz from jc_communities where id = 'testville96a'))::date), weekly_on = now()::date - 8 where how = 'weekly'; end $$`);

if (process.argv[2] === "idle") {
  await seed(3); await sql("select jc_private.digest_resume()");
  await sql(`insert into auth.users (id, email, created_at) select ('00000000-0000-4000-8000-00009500' || lpad(i::text, 4, '0'))::uuid, 'm' || i || '@home.test', now() from generate_series(1, 1000) i;
    insert into jc_accounts (user_id, community_id, display_name) select id, 'testville96a', 'M' from auth.users where email like 'm%@home.test';
    insert into jc_digest_prefs (user_id, community_id, how, lang, link_code, confirmed_at, confirmed_fp) select id, 'testville96a', 'weekly', 'en', md5(id::text), now() - interval '5 days', jc_private.digest_fp(id, email) from auth.users where email like 'm%@home.test';
    insert into jc_digest_contacts (contact_id, user_id, made_at) select 'c' || right(id::text, 4), id, now() - interval '1 day' from auth.users where email like 'm%@home.test';
    update jc_digest_watch set checked_at = now(), check_tried_at = null; analyze`);
  const cases = [["1,000 wanted, nothing to do", ""], ["1,000 wanted, 1 to delete, in its pause", "insert into jc_digest_contacts (contact_id, waiting_since, tried_at) values ('old0', now(), now())"],
    ["1,000 wanted, 1,000 to delete, all in their pause (the most work: none is found)", "insert into jc_digest_contacts (contact_id, waiting_since, tried_at) select 'old' || g, now(), now() from generate_series(1, 999) g"],
    ["1,000 wanted, 1,000 to delete, due", "update jc_digest_contacts set tried_at = null where user_id is null"], ["the community switched off: all 2,000 to delete, due", "update jc_communities set digest_on = false where id like 'testville96%'"], ["the same, all in their pause", "update jc_digest_contacts set tried_at = now() where true"]];
  for (const [name, change] of cases) {
    if (change) await sql(change + "; analyze jc_digest_contacts");
    for (const [what, call] of [["digest_work()", "jc_private.digest_work()"], ["jc_digest_contacts_due(100)", "public.jc_digest_contacts_due(100)"]]) {
      const r = await sql(`do $$ declare t timestamptz; s numeric[] := '{}'; begin for i in 1..12 loop t := clock_timestamp(); perform ${call}; s := s || round((extract(epoch from clock_timestamp() - t) * 1000)::numeric, 1); end loop; raise notice 'average % ms, slowest % ms', (select round(avg(x), 1) from unnest(s[2:]) x), (select max(x) from unnest(s) x); end $$`);
      console.log(`${name}: ${what} ${r.replace(/^.*NOTICE: +/, "")}`);
    }
  }
  psql.stdin.end(); process.exit(0);
}

// ---------- the morning ----------
await seed(45);
const o = { ms: Date.now(), clock: () => o.ms }, at = resend(o), said = [], order = [], given = new Map();
const put = (i, more, props) => at.put(`n${i}@home.test`, more, props), contact = (id, i, more = "") => sql(`insert into jc_digest_contacts (contact_id, user_id, made_at) values (${q(id)}, ${i ? q(U(i)) : "null"}, now() - interval '1 day' ${more})`);
const old = valuesOf(build({ how: "daily", lang: "en", code: "b".repeat(32), community: "jubail", sections: [{ key: "marketplace", lines: [{ kind: "market_ended", ref: U(99), title_en: "Old lamp" }] }] }));
await contact(put(1).id, 1);                                          // known
await contact(at.idOf("n2@home.test"), 2);                            // known, gone at Resend
put(4, {}, old);                                                      // none known, one is there. n3: none known, none there
put(5, { unsubscribed: true }, old);                                  // the same, unsubscribed from before
await contact(put(6, { unsubscribed: true }).id, 6);                  // known and unsubscribed: their own wish
await contact(put(7, {}, old).id, 7);                                 // off and on again: the old contact is still to be deleted, its deletion failed a moment ago
await sql(`update jc_digest_prefs set confirmed_at = now() - interval '1 hour' where user_id = ${q(U(7))}`);
await sql("select jc_private.digest_contacts_stamp()"); await sql(`update jc_digest_contacts set tried_at = now(), tries = 1 where user_id = ${q(U(7))}`);
await sql("update jc_digest_watch set checked_at = now()");           // the daily check has just been
onRpc = () => {};
let lose = "n8@home.test", die = 0, n = 0, dead = false, broken = null;   // broken(fn): the database gives no answer; "lost" = it did its work first. n8: the hand-over that is never answered

let meanwhile = null;                                                 // meanwhile(call): something else happens just before it
async function start() {
  // as every minute: the database looks whether there is something to do, and calls. No call: nothing to do
  await sql("update jc_digest_watch set woke_at = null; delete from net.http_request_queue; select jc_private.digest_watch(); select jc_private.digest_minute()");
  const nonce = JSON.parse((await sql("select coalesce((select to_jsonb(headers ->> 'x-jc-cron') from net.http_request_queue where url like '%jc-email-send'), 'null')")) || "null");
  if (!nonce) return null;
  dead = false; let stop; const died = new Promise((r) => { stop = () => { dead = true; r(null); return new Promise(() => {}); }; });
  const count = () => { if (dead) return new Promise(() => {}); if (++n === die) return stop(); };
  const db = { rpc: async (fn, a) => { order.push(fn); await count(); await meanwhile?.(fn); const bad = broken?.(fn); if (bad && bad !== "lost") return { error: { message: "x" }, data: null }; const r = await rpc(fn, a); if (bad) return { error: { message: "x" }, data: null }; if (fn === "jc_digest_run_give") for (const x of r.data?.readers ?? []) given.set(x.address, x); return r; } };
  const fetch = async (url, init) => {
    const method = init.method ?? "GET", body = init.body && JSON.parse(init.body); allowed(method, url, init.body); order.push(method + " " + decodeURIComponent(url.slice(API.length)).replace(/\?.*/, "")); await count(); await meanwhile?.(order.at(-1)); o.ms += 10;
    const r = at.answer(method, url, init); if (body?.email === lose && lose) { lose = ""; throw new TypeError("lost"); } return r;
  };
  const r = await Promise.race([died, handle(new Request("https://x.test/", { method: "POST", headers: { "x-jc-cron": nonce } }), { db, fetch, now: () => o.ms, wait: async (ms) => { o.ms += ms; }, log: (x) => said.push(x) }, (d, key, s) => work(d, key, s, run))]);
  if (!r) await sql("update jc_digest_watch set lease_until = now() where lease is not null"); // three minutes later
  o.ms += 60000; at.tick();
  return r ? (await r.json()).work : { dead: true };
}
const stage = () => one("select stage from jc_digest_runs where tz like '<s96>%' order by id desc limit 1"), rest = () => sql("update jc_digest_contacts set tried_at = tried_at - interval '10 minutes' where true");
const morning = async () => { for (let i = 0; i < 40; i++) { const r = await start(); if (!r) return i; if (r.dead) die = 0; if (i > 2) await rest(); } throw new Error("it never ends: " + await stage()); };
function sound(name, want) {
  const got = at.mails.map((m) => m.to);
  assert.equal(new Set(got).size, got.length, name + ": two emails to one person");
  for (const m of at.mails) { const g = given.get(m.to); assert.deepEqual(m.values, valuesOf(build(g)), name + ": another's text for " + m.to); const i = Number(m.to.match(/\d+/)[0]); assert.ok(Object.values(m.values).join("").includes(`Lamp ${i}-1`), name + ": not their own lamp"); }
  assert.deepEqual([[...at.contacts.values()].filter(hasText).length, [...at.segments.values()].map((s) => s.name)], [0, ["General"]], name + ": text or a list is left");
  if (want !== undefined) assert.equal(got.length, want, name);
  return got;
}

// held by hand, as it is live: the function isn't even called
assert.equal(await start(), null, "held: not called"); console.log("held: 0 calls of the function");
await sql("select jc_private.digest_resume()");
const starts = await morning(), got = sound("the morning", 43), run1 = await one("select to_jsonb(x) - 'started_at' - 'finished_at' - 'tz' from jc_digest_runs x where tz like '<s96>%'");
assert.deepEqual([await stage(), got.includes("n6@home.test"), got.includes("n8@home.test"), run1.sent, run1.failed, errors, said], ["done", false, false, 43, 1, [], []]);
for (const i of [4, 5, 7]) { const d = order.indexOf("DELETE /contacts/" + at.idOf(`n${i}@home.test`)), t = order.indexOf("jc_digest_contacts_done", d), m = order.indexOf("POST /contacts", t); assert.ok(d > 0 && t > d && m > t, "deleted, reported, made: " + i); }
assert.ok(at.pressed.length === 2 && order.includes("GET /contacts"));
const rows = await one("select jsonb_build_object('contacts', (select count(*) from jc_digest_contacts), 'nobody', (select count(*) from jc_digest_contacts where user_id is null), 'n6', (select count(*) from jc_digest_prefs where user_id = '" + U(6) + "'), 'n7', (select contact_id from jc_digest_contacts where user_id = '" + U(7) + "'), 'alarms', (select count(*) from jc_digest_alarms where what <> 'by_hand'), 'lease', (select lease from jc_digest_watch))");
assert.deepEqual([rows.nobody, rows.n7, rows.alarms, rows.lease], [0, at.idOf("n7@home.test"), 0, null]); assert.equal(rows.contacts, at.contacts.size, "Commons knows every contact at Resend, and no other");
console.log(`the morning: ${starts} starts, 45 readers, 43 emails, one unsubscribed (no reader any more, so not counted), one hand-over never answered and its contact deleted; run ${JSON.stringify(run1)}`);

assert.equal(await start(), null); at.mails.length = 0;               // the same day again: nothing to do
// the day after: everything one day older. Weekly readers had theirs; Daily ones have nothing new, but the one who got none yesterday
await sql(`update jc_digest_runs set day = day - 1, started_at = started_at - interval '1 day', finished_at = finished_at - interval '1 day' where tz like '<s96>%'; delete from jc_digest_mornings;
  update jc_digest_contacts set made_at = made_at - interval '1 day' where true; update jc_market_listings set expires_at = expires_at - interval '1 day' where community_id like 'testville96%';
  update jc_digest_prefs set weekly_day = (weekly_day + 6) % 7, weekly_on = weekly_on - 1, daily_at = daily_at - interval '1 day', confirmed_at = confirmed_at - interval '1 day', let_in_at = let_in_at - interval '1 day' where true`);
at.pressed.length = 0; given.clear(); const again = await morning(), next = at.mails.map((m) => m.to).sort();
assert.deepEqual(next.filter((x) => got.includes(x)), [], "somebody got the same news twice"); sound("the day after");
console.log(`the day after: ${again} starts, ${next.length} emails (${next.join(" ").replaceAll("@home.test", "") || "none"}), nobody twice; errors ${errors.length}`);

// stopped at every 7th call, each time on a fresh morning: the days go back, and what was sent is forgotten
const total = n; let played = 0;
for (let at7 = 8; at7 <= 330; at7 += 7) {
  await sql("delete from jc_digest_run_readers; delete from jc_digest_runs where tz like '<s96>%'; delete from jc_digest_mornings; delete from jc_digest_counts; delete from jc_digest_alarms where what <> 'by_hand'; update jc_digest_prefs set daily_at = null where true; update jc_market_listings set expires_at = now() - interval '20 hours' where community_id like 'testville96%'");
  await clock(); at.mails.length = 0; at.pressed.length = 0; at.sends.clear(); given.clear(); n = 0; die = at7;
  await morning(); const name = `stopped at ${at7} ${order[order.length - 1]}`; sound(name);
  assert.equal(await stage(), "done", name); assert.ok(at.pressed.length <= 2, name);
  const r = await one("select jsonb_build_object('sent', sent, 'failed', failed) from jc_digest_runs where tz like '<s96>%'"); assert.equal(r.sent, at.mails.length, name + ": what Commons recorded"); assert.equal(r.sent + r.failed, 44, name);
  played++;
}
// what keeps failing, with nobody's contact known beforehand: the run ends all the same (H1), and one lost answer costs ten readers at most (M-a)
const fresh = async () => { await sql("delete from jc_digest_runs where tz like '<s96>%'; delete from jc_digest_mornings; delete from jc_digest_counts; delete from jc_digest_alarms where what <> 'by_hand'; update jc_digest_prefs set daily_at = null where true; update jc_market_listings set expires_at = now() - interval '20 hours' where community_id like 'testville96%'"); await clock(); at.mails.length = 0; at.pressed.length = 0; at.sends.clear(); given.clear(); die = 0; };
for (const [name, how, mails, alarms] of [["no report ever arrives", (fn) => fn === "jc_digest_run_answers", 0, ["count"]], ["one answer of jc_digest_run_give is lost", (() => { let k = 0; return (fn) => fn === "jc_digest_run_give" && ++k === 1 && "lost"; })(), 34, []]]) {
  await sql("delete from jc_digest_contacts where true"); at.contacts.clear(); await fresh(); broken = how;
  const n = await morning(); broken = null; sound(name, mails);
  const got = await one("select coalesce(jsonb_agg(what order by what), '[]') from jc_digest_alarms where what <> 'by_hand'"); assert.deepEqual([await stage(), got], ["done", alarms], name);
  console.log(`${name}: ${n} starts, ${mails} emails, finished; alarms: ${got.join(" ") || "none"}`);
}
// readers are handed over in a random order: whoever was in the lost ten has no contact yet. One good morning, and everybody has
await fresh(); await morning(); sound("everybody has a contact", 44);
// the contact Commons knew is gone, and another one is there, unsubscribed, with old text: their wish. Passed on at once, or found by the daily check
for (const [i, how, mails] of [[1, null, 43], [3, (fn) => fn === "jc_digest_unsubscribed", 42]]) {
  await fresh(); const mail = `n${i}@home.test`, was = at.idOf(mail), name = `n${i}, unsubscribed on a contact Commons doesn't know`; at.contacts.delete(was); at.ids.set(mail, "c-900" + i); put(i, { unsubscribed: true }, old); broken = how;
  const on = () => one(`select count(*) from jc_digest_prefs where user_id = ${q(U(i))}`), text = () => [...at.contacts.values()].filter(hasText).length;
  assert.equal((await one(`select to_jsonb(contact_id) from jc_digest_contacts where user_id = ${q(U(i))}`)), was); await morning(); sound(name, mails);
  assert.deepEqual([await on(), text(), at.contacts.has("c-900" + i)], how ? [1, 0, true] : [0, 0, false], name); broken = null;
  await sql("update jc_digest_watch set checked_at = now() - interval '2 days', check_tried_at = null"); await morning(); await rest(); await morning();
  assert.deepEqual(errors, [], name); assert.equal(await one("select checked_at > now() - interval '1 hour' from jc_digest_watch"), true, name + ": the daily check worked");
  assert.deepEqual([await on(), at.contacts.has("c-900" + i), await one(`select count(*) from jc_digest_contacts where contact_id in (${q(was)}, ${q("c-900" + i)})`), at.contacts.size], [0, false, 0, mails], name + ": after the daily check");
  console.log(`${name}: ${mails} emails; ${how ? "not passed on that morning, off after the daily check" : "off at once"}; contact and text gone`);
}
assert.deepEqual(errors, []);

// ---------- DIG-b5 row 6: the two gaps ----------
const readers = async (where) => (await one(`select coalesce(jsonb_agg(split_part(u.email, '@', 1) order by u.email), '[]') from jc_digest_prefs p join auth.users u on u.id = p.user_id where p.community_id ${where}`));
const mailed = () => at.mails.map((m) => m.to.split("@")[0]).sort(), alarmed = () => one("select coalesce(jsonb_agg(what order by what), '[]') from jc_digest_alarms where what <> 'by_hand'"), lastRun = () => one("select jsonb_build_object('stage', stage, 'sent', sent, 'failed', failed) from jc_digest_runs where tz like '<s96>%' order by id desc limit 1");
const onceAt = (call, what) => { let n = 0; meanwhile = async (is) => { if (is === call && !n++) await what(); }; };
// another session, on the machine with the copy: it deletes an account and takes its time over it
const socket = await sql("show unix_socket_directories");
// own: as the person does it in the app, jc_account_delete, signed in
const deleting = async (i, seconds, own = false) => { const how = own ? `-c "select set_config('request.jwt.claims', json_build_object('sub', '${U(i)}', 'role', 'authenticated')::text, true)" -c "set local role authenticated" -c "select jc_account_delete('DELETE')"` : `-c "delete from auth.users where id = '${U(i)}'"`;
  await sql(`\\! /opt/homebrew/opt/postgresql@17/bin/psql -X -q -v ON_ERROR_STOP=1 -h ${socket} -U postgres -d postgres -c "begin" ${how} -c "select pg_sleep(${seconds})" -c "commit" >/dev/null 2>&1 &\nselect 1`); await new Promise((yes) => setTimeout(yes, 700)); };
at.early = at.tied = true;                                             // Resend at its strictest: who gets it is fixed when the draft is made, and a list in use can't be deleted
{
  await fresh(); const all = await readers("like 'testville96%'"), b = await readers("= 'testville96b'"), was = () => one("select jsonb_agg(jsonb_build_array(user_id, daily_at, weekly_on) order by user_id) from jc_digest_prefs where community_id = 'testville96b'"), then = await was();
  onceAt("POST /broadcasts", () => sql("update jc_communities set digest_on = false where id = 'testville96b'")); await morning(); meanwhile = null; sound("switched off before Send");
  assert.ok(b.length > 10); assert.deepEqual(mailed(), all.filter((x) => !b.includes(x))); assert.deepEqual([await lastRun(), await alarmed(), await was()], [{ stage: "done", sent: all.length - b.length, failed: 0 }, [], then]);
  console.log(`a community switched off after the last check, before Send: ${mailed().length} emails to the other one, 0 of ${b.length} to it, neither sent nor failed; its next digest covers this morning`);
  await sql("update jc_communities set digest_on = true where id = 'testville96b'");
}
{
  await fresh(); const all = await readers("like 'testville96%'"); at.stuck = true;
  for (let i = 0; i < 5 && at.pressed.length < 2; i++) await start(); assert.equal(at.pressed.length, 2); const cancels = order.filter((x) => x.endsWith("/cancel")).length;
  await start(); assert.equal(order.filter((x) => x.endsWith("/cancel")).length, cancels, "nothing has changed: it waits");
  await sql("update jc_communities set digest_on = false where id = 'testville96b'"); await start(); at.stuck = false; await morning(); sound("switched off while sending");
  assert.deepEqual([order.filter((x) => x.endsWith("/cancel")).length - cancels, await lastRun(), await alarmed()], [2, { stage: "done", sent: all.length, failed: 0 }, ["count"]]);
  console.log(`a community switched off while Resend is sending: both languages cancelled, ${mailed().length} had gone, all ${all.length} recorded as "unknown", the owner told`);
  await sql("update jc_communities set digest_on = true where id = 'testville96b'");
}
for (const [i, own] of [[10, false], [13, true]]) {
  await fresh(); const all = await readers("like 'testville96%'"), who = "n" + i; let ms = 0;
  meanwhile = async (is) => { if (is === "POST /broadcasts" && !ms) { ms = 1; await deleting(i, 2, own); ms = Date.now(); } if (is.endsWith("/send") && ms > 1) { ms = ms - Date.now(); } }; await morning(); meanwhile = null; sound("an account being deleted");
  assert.ok(all.includes(who)); assert.deepEqual(mailed(), all.filter((x) => x !== who)); assert.equal(await one(`select count(*) from auth.users where id = ${q(U(i))}`), 0); assert.deepEqual([await lastRun(), await alarmed()], [{ stage: "done", sent: all.length - 1, failed: 0 }, []]); assert.ok(ms < -800, "it waited: " + -ms);
  console.log(`an account whose deletion had begun, in another session${own ? ", by the person in the app (jc_account_delete)" : ""}, but wasn't finished: waited for, ${mailed().length} emails, none to it`);
}
{ // it takes longer than 3 seconds, twice: nothing is sent in that language rather than to somebody who is leaving
  await fresh(); let n = 0; meanwhile = async (is) => { if (is === "POST /broadcasts" && !n++) await deleting(11, 9); }; await morning(); meanwhile = null; sound("a deletion that takes long");
  assert.ok(!mailed().includes("n11")); assert.deepEqual([errors.length, errors.every((x) => x.startsWith("jc_digest_run_last") && x.includes("lock timeout")), (await lastRun()).stage, await alarmed()], [2, true, "done", ["count"]]); errors.length = 0;
  console.log(`a deletion that takes 9 seconds: ${mailed().length} emails, none to it, the owner told`);
}
assert.deepEqual(errors, []);
console.log(`stopped at ${played} different calls of ${total > 0 ? "a morning" : "?"}: at most one email each, recorded as sent = emails out, always emptied`);
console.log("MORNING PASS"); psql.stdin.end(); process.exit(0);
