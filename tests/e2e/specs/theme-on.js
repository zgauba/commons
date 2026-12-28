// LGT-d: light mode is switched off in assets/theme.js until LGT-e. A test that needs it serves that one file switched on.
const fs = require("fs");
const path = require("path");
const FILE = path.resolve(__dirname, "../../../commons/assets/theme.js");

// pick: a choice already kept on this device (set once: a later tap or sign-out isn't undone by the next page)
async function themeOn(page, pick) {
  const src = fs.readFileSync(FILE, "utf8"), on = src.replace("var JC_THEME_ON = false;", "var JC_THEME_ON = true;");
  if (on === src) throw new Error("theme.js: the switch wasn't found");
  await page.route("**/assets/theme.js", (r) => r.fulfill({ contentType: "text/javascript", body: on }));
  if (pick) await keepPick(page, pick);
}
const keepPick = (page, pick) => page.addInitScript((v) => { try { if (!sessionStorage.getItem("pickSet")) { sessionStorage.setItem("pickSet", "1"); localStorage.setItem("jc_theme", v); } } catch (e) {} }, pick);

const SAND = "rgb(251, 247, 239)", NIGHT = "rgb(20, 18, 16)";
// what the page really paints, and the colour it gives the browser's bar
const looks = (page) => page.evaluate(() => ({
  bg: [document.body, document.documentElement].map((n) => getComputedStyle(n).backgroundColor).find((c) => c !== "rgba(0, 0, 0, 0)"),
  bar: (document.querySelector('meta[name="theme-color"]') || {}).content }));
const LIGHT = { bg: SAND, bar: "#fbf7ef" }, DARK = { bg: NIGHT, bar: "#141210" };
module.exports = { themeOn, keepPick, looks, LIGHT, DARK };
