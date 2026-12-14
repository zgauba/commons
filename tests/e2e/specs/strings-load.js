// Loads the strings dictionary the way the pages do: assets/strings.js, then each pack in assets/strings/ in the
// order commons/index.html lists them (strings split, 2026-12-14). Used by the Node-only specs.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "../../../commons");

/* the strings scripts a page loads, in order, as paths under commons/ */
function stringsScripts(page = "index.html") {
  const html = fs.readFileSync(path.join(ROOT, page), "utf8");
  return [...html.matchAll(/<script src="(?:\.\.\/)?(assets\/strings(?:\.js|\/[a-z0-9-]+\.js))"><\/script>/g)].map((m) => m[1]);
}

function loadStrings() {
  const ctx = {};
  vm.createContext(ctx);
  const src = stringsScripts().map((f) => fs.readFileSync(path.join(ROOT, f), "utf8")).join("\n;\n");
  vm.runInContext(src + ";this.S = JC_STRINGS;", ctx);
  return ctx.S;
}

module.exports = { ROOT, stringsScripts, loadStrings };
