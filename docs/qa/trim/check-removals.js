// TRIM contract row 1: every removed test is gone, every merged and survivor test is still there.
// Run from tests/e2e:  node ../../docs/qa/trim/check-removals.js
// Reads `npx playwright test --list --project=mobile` (full titles, generated ones included) and checks substrings.
const { execSync } = require("child_process");
const list = execSync("npx playwright test --list --project=mobile", { encoding: "utf8", maxBuffer: 1 << 26 });
const titles = list.split("\n").filter((l) => l.includes("›"));

const AXE_AR_GONE = ["home", "notifications", "privacy", "bookings", "pets", "cats", "community", "marketplace", "organizers/community"];
const PIN_GONE = ["home", "notifications", "privacy", "bookings", "pets", "cats", "marketplace", "community", "organizers", "organizers/community"];
const GONE = [
  // help.spec.js R1–R4
  "help.spec.js:", "events list and an event page each link to their own Help section",
  "help.spec.js:", "My Home links to the My Home Help section, in Arabic too",
  "help.spec.js:", "Organizer Tools links to the Organizers Help page",
  "help.spec.js:", "narrow phone (320 px)",
  // hlf-help.spec.js R5–R20
  ...["the ? on the Bookings list", "the ? on the Pets list", "the ? on The Community lands", "the ? on a Community info page",
    "the ? on My Home lands", "the ? on Sign In, Join and Reset", "the ? on Organizer Tools lands", "the ? on Marketplace (Buy",
    "the ? on Marketplace Borrow", "the ? on Marketplace My Listings", "the ? on a new Marketplace listing", "the ? on adding a pet",
    "the ? on the signed-in Commons home", "the footer Help follows the screen", "footer Help is help/ where there is no key",
    "module off → the Marketplace off screen"].flatMap((t) => ["hlf-help.spec.js:", "HLF: " + t]),
  // hlp-help.spec.js R21–R29, R39–R58
  ...AXE_AR_GONE.flatMap((s) => ["hlp-help.spec.js:", `axe: ${s} (ar) has`]),
  ...PIN_GONE.flatMap((s) => ["en", "ar"].flatMap((l) => ["hlp-help.spec.js:", `Help help/${s}/: top bar and breadcrumb are pinned, breadcrumb directly under the bar (${l})`])),
  // ntb-bell.spec.js R65–R69
  ...["off", "denied", "unsupported"].flatMap((r) => ["ntb-bell.spec.js:", `row 5 bell shows whenever notifications are off here, card dismissed or not: ${r}`]),
  "ntb-bell.spec.js:", "row 10 modules off", // + its pair, checked below
  // ntb2.spec.js R74–R79
  "ntb2.spec.js:", "row 3 iPhone Safari, no device gets notifications",
  ...["ios", "denied", "unsupported"].flatMap((r) => ["ntb2.spec.js:", `row 4 card and bell show together; Dismiss Anyway removes only the card: ${r}`]),
  "ntb2.spec.js:", "row 4 notifications on for this device: neither card nor bell",
  // cgt-gate.spec.js R80–R83
  "cgt-gate.spec.js:", "row 6: join → signup",
  "cgt-gate.spec.js:", "row 6: claim and invite use",
  "cgt-gate.spec.js:", "row 6: invite accept → record",
  "cgt-gate.spec.js:", "row 7: claim answers CONSENT_REQUIRED",
];
const inFile = (x, file) => x.includes("› " + file);       // "› help.spec.js:" never matches hlf-help / hlp-help
const has = (file, t) => titles.filter((x) => inFile(x, file) && x.includes(t));
let bad = 0;
for (let i = 0; i < GONE.length; i += 2) {
  if (GONE[i + 1] === "row 10 modules off") continue;
  const n = has(GONE[i], GONE[i + 1]).length;
  if (n) { bad++; console.log("STILL THERE:", GONE[i], GONE[i + 1]); }
}
const row10 = has("ntb-bell.spec.js:", "row 10 modules off");
const row10ok = row10.length === 2 && row10.some((t) => t.endsWith("en long name")) && row10.some((t) => t.endsWith("ar short name"));
if (!row10ok) { bad++; console.log("ntb-bell row 10: expected exactly en long + ar short, got", row10); }

// merged (M1, M2) and every named survivor, each at least once
const PRESENT = [
  ["help.spec.js:", "one '?' only, after a language switch"],
  ["hlf-help.spec.js:", "HLF: the signed-in home name stays on one line"],                      // M1
  ["hlf-help.spec.js:", "HLF: the compact language button on every page (EN + AR)"],
  ["hlf-help.spec.js:", "HLF: every app screen has the ? (EN + AR)"],
  ["hlf-help.spec.js:", "HLF: every map entry reaches a real page and section"],
  ["hlf-help.spec.js:", "HLF: the ? and footer Help open Help in a new tab"],
  ["hlf-help.spec.js:", "HLF: the ? on the Events list and on an event"],
  ["hlf-help.spec.js:", "HLF: the ? on the Organizer Tools lock screen"],
  ["hlf-help.spec.js:", "HLF: the ? on the signed-out Commons home"],
  ["hlf-help.spec.js:", "HLF: every account step has the ?"],
  ["hlf-help.spec.js:", "HLF: no ? on Help, legal and module-off screens"],
  ["hlf-help.spec.js:", "HLF: Help opens in a new tab, typed input not lost: Join"],
  ["hlf-help.spec.js:", "HLF: Help opens in a new tab, typed input not lost: new listing"],
  ["hlf-help.spec.js:", "HLF: the new ? places on screen"],
  ["hlf-help.spec.js:", "HLF: the ? and its pieces on screen"],
  ["hlf-help.spec.js:", "HLF: headers with the ? fit on one line"],
  ...["index", "install", "getting-started", "home", "notifications", "privacy", "events", "bookings", "pets", "cats", "community",
    "marketplace", "organizers", "organizers/events", "organizers/community"].map((s) => ["hlp-help.spec.js:", `axe: ${s} (en) has`]),
  ...["index", "install", "getting-started", "events", "organizers", "organizers/events"].map((s) => ["hlp-help.spec.js:", `axe: ${s} (ar) has`]),
  ...["help/", "help/install/", "help/getting-started/", "help/events/", "help/organizers/events/"].flatMap((u) => ["en", "ar"].map((l) => ["hlp-help.spec.js:", `Help ${u}: top bar and breadcrumb are pinned, breadcrumb directly under the bar (${l})`])),
  ["hlp-help.spec.js:", "no page scrolls sideways at phone width"],
  ...["en", "ar"].flatMap((l) => [320, 390].flatMap((w) => ["Help top bar and breadcrumb stay pinned", "Help breadcrumb: after switching language", "Help breadcrumb: keyboard focus", "Help breadcrumb: tapping a pinned link"].map((t) => ["hlp-help.spec.js:", `${t}`, `(${l}, ${w}px)`]))),
  ["ntb-bell.spec.js:", "row 5 bell shows whenever notifications are off here, card dismissed or not: ios"],
  ["ntb-bell.spec.js:", "row 5 bell hides when notifications are on here"],
  ...["ios", "off", "denied", "unsupported"].flatMap((r) => ["en", "ar"].map((l) => ["ntb-bell.spec.js:", `row 7 bell window names the reason and links to its steps: ${r} ${l}`])),   // M2
  ...["en", "ar"].map((l) => ["ntb-bell.spec.js:", `row 6 the ? and language keep their spots whether the bell shows or not (${l})`]),
  ...[320, 375, 393].flatMap((w) => ["en", "ar"].flatMap((l) => ["long", "short"].map((n) => ["ntb-header.spec.js:", `row 9 header stays one row: ${w}px ${l} ${n} name`]))),
  ...["ios", "off", "denied", "unsupported"].flatMap((r) => ["en", "ar"].map((l) => ["ntb-card.spec.js:", `row 1 card: bullets + info note, ${r} ${l}`])),
  ["ntb-card.spec.js:", "row 4 Dismiss Anyway: the card is gone at once"],
  ["ntb2.spec.js:", "row 4 card and bell show together; Dismiss Anyway removes only the card: off"],
  ...["en", "ar"].map((l) => ["ntb2.spec.js:", `row 1 iPhone Safari, the account gets notifications on another device: the card says so, then today's steps — ${l}`]),
  ["ahs-foryou.spec.js:", "iPhone Safari: Add Commons to your Home Screen with the steps as bullets"],
  ["ahs-foryou.spec.js:", "absent: on for this device"],
  ["cns-consent.spec.js:", "row 1: join box text + links"],
  ["cns-consent.spec.js:", "row 3: claim: box required above Continue"],
  ["cns-consent.spec.js:", "row 3: invite: box required"],
  ...["APP_OUTDATED", "CONSENT_REQUIRED"].map((c) => ["cgt-gate.spec.js:", `row 7: join answers ${c}`]),
  ...["APP_OUTDATED", "CONSENT_REQUIRED"].map((c) => ["cgt-gate.spec.js:", `row 7: invite accept answers ${c}`]),
  ["cgt-gate.spec.js:", "row 7: claim answers APP_OUTDATED"],
  ["marketplace.spec.js:", "off: the switched-off screen, no Marketplace RPC"],
];
for (const [file, t, also] of PRESENT) {
  const n = titles.filter((x) => inFile(x, file) && x.includes(t) && (!also || x.includes(also))).length;
  if (!n) { bad++; console.log("MISSING:", file, t, also || ""); }
}
console.log(`${GONE.length / 2} removed-title patterns checked absent (64 tests; ntb2 row 3 is one pattern for EN + AR, ntb-bell row 10 is checked as the kept pair), ${PRESENT.length} kept patterns checked present; total listed: ${titles.length}`);
console.log(bad ? `FAIL: ${bad} problem(s)` : "PASS");
process.exit(bad ? 1 : 0);
