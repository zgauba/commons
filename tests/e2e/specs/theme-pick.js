// LGT: what the light and dark tests share. The suite's phones are set to dark (playwright.config.js)
const path = require("path");
// a choice already kept on this device (set once: a later tap or sign-out isn't undone by the next page)
const keepPick = (page, pick) => page.addInitScript((v) => { try { if (!sessionStorage.getItem("pickSet")) { sessionStorage.setItem("pickSet", "1"); localStorage.setItem("jc_theme", v); } } catch (e) {} }, pick);

// page not found links everything from the site's root, which is commons/ on commons.ae but not on the test server
const rootAssets = (page) => page.route(/^[^/]+\/\/[^/]+\/assets\/\w+\.(css|js)$/, (r) => r.fulfill({ path: path.join(__dirname, "../../../commons", new URL(r.request().url()).pathname) }));

const SAND = "rgb(251, 247, 239)", NIGHT = "rgb(20, 18, 16)";
// what the page really paints, the colour it gives the browser's bar, and the mode the browser paints in before the styles arrive
const looks = (page) => page.evaluate(() => ({
  bg: [document.body, document.documentElement].map((n) => getComputedStyle(n).backgroundColor).find((c) => c !== "rgba(0, 0, 0, 0)"),
  bar: (document.querySelector('meta[name="theme-color"]') || {}).content,
  scheme: document.querySelector('meta[name="color-scheme"]').content }));
const LIGHT = { bg: SAND, bar: "#fbf7ef", scheme: "light" }, DARK = { bg: NIGHT, bar: "#141210", scheme: "dark" };
module.exports = { keepPick, rootAssets, looks, LIGHT, DARK };
