// RHC row 5: compare two outputs of catalog.sql, live and the copy.
//   node compare_catalogs.mjs <live.tsv> <copy.tsv> [known_differences.json]
// Exit 0 only when every item is the same, or differs exactly as written down (with its reason) in known_differences.json.
// "Exactly": a known item that changes again is an unexplained difference, not a known one.
import { readFileSync } from "node:fs";

function fail(message) {
  console.log(`COMPARISON FAIL: ${message}`);
  process.exit(1);
}

function readCatalog(file, label) {
  const lines = readFileSync(file, "utf8").trimEnd().split("\n");
  const [end, , count] = lines.pop().split("\t");
  if (end !== "end" || Number(count) !== lines.length) fail(`the ${label} catalog is incomplete (${lines.length} lines)`);
  const items = new Map();
  for (const line of lines) {
    const [kind, name, ...definition] = line.split("\t");
    const key = `${kind}: ${name}`;
    if (items.has(key)) fail(`the ${label} catalog lists "${key}" twice`);
    items.set(key, definition.join("\t"));
  }
  return items;
}

const [liveFile, copyFile, knownFile] = process.argv.slice(2);
const live = readCatalog(liveFile, "live");
const copy = readCatalog(copyFile, "copy's");
const known = new Map(); // item → { live, copy, reason }; a missing side means "not there"
for (const group of knownFile ? JSON.parse(readFileSync(knownFile, "utf8")) : []) {
  for (const [item, sides] of Object.entries(group.items)) known.set(item, { ...sides, reason: group.reason });
}

// what was compared, so an answer with a whole kind missing can't look like a match
const kinds = new Map();
for (const key of live.keys()) kinds.set(key.split(":")[0], (kinds.get(key.split(":")[0]) ?? 0) + 1);
for (const kind of ["table", "column", "constraint", "index", "trigger", "access rule", "function", "scheduled job"]) {
  if (!kinds.has(kind)) fail(`the live catalog has no ${kind} at all`);
}
console.log(`Compared: ${[...kinds].map(([kind, n]) => `${kind} ${n}`).join(", ")}`);

const show = (text) => (text === undefined ? "not there" : text);
const unexplained = [];
const explained = new Map(); // reason → items
let same = 0;
for (const key of [...new Set([...live.keys(), ...copy.keys()])].sort()) {
  const [l, c] = [live.get(key), copy.get(key)];
  if (l === c) { same++; continue; }
  const k = known.get(key);
  if (k && k.live === l && k.copy === c) explained.set(k.reason, [...(explained.get(k.reason) ?? []), key]);
  else unexplained.push(`- ${key}\n    live: ${show(l)}\n    copy: ${show(c)}`);
  known.delete(key);
}

const count = [...explained.values()].flat().length;
console.log(`\nKnown differences: ${count}`);
for (const [reason, items] of explained) console.log(`${reason}\n${items.map((i) => `  - ${i}`).join("\n")}`);
// a known difference that is gone is news too: something Supabase provides may have been removed from live
for (const key of known.keys()) {
  unexplained.push(`- ${key}\n    listed in known_differences.json, but now ${live.has(key) ? `the same on both: ${live.get(key)}` : "on neither side"}`);
}
if (unexplained.length) {
  console.log(`\nUNEXPLAINED differences: ${unexplained.length}\n${unexplained.join("\n")}\n`);
  fail(`${unexplained.length} unexplained difference(s)`);
}
console.log(`\nCOMPARISON PASS: ${same} items the same, ${count} known differences, 0 unexplained`);
