// DIG-b4 row 22: does a morning fit? By hand: node tests/email/measure.mjs. The computing time is an upper bound: it includes the pretend Resend and Commons of morning.mjs.
import { morning, people } from "./morning.mjs";
for (const n of [20, 20, 100, 1000]) {   // the first is the warm-up
  const w = morning(people(n)), t0 = w.clock, each = [];
  for (let i = 0; i < 90 && w.db.stage() !== "done"; i++) { const c = process.cpuUsage(), at = w.clock; await w.start(); const u = process.cpuUsage(c); each.push([(u.user + u.system) / 1000, (w.clock - at) / 1000]); w.clock += 60000 - (w.clock - at) % 60000; }
  const times = w.times, most = Math.max(...times.map((t) => times.filter((x) => x >= t && x < t + 1000).length));
  console.log(`${n} readers: ${w.mails().length} emails, ${each.length} starts, ${w.calls.length} calls of Resend, at most ${most} in any second, done after ${Math.round((w.clock - t0) / 60000)} minutes; computing time per start: most ${Math.round(Math.max(...each.map((e) => e[0])))} ms; longest start ${Math.round(Math.max(...each.map((e) => e[1])))} s`);
}
