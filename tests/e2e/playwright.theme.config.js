// Pictures of every section's main screen, for light and dark work (LGT). Usage: see shots/theme-pics.spec.js.
// Separate from the suite, like playwright.shot.config.js.
const base = require("./playwright.config.js");

module.exports = Object.assign({}, base, {
  testDir: "shots",
  testMatch: /theme-pics\.spec\.js$/,
  reporter: "line",
  projects: base.projects.filter((p) => p.name === "mobile"),
});
