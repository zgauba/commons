// Loads the strings dictionary the way the pages do: assets/strings.js, then each pack in assets/strings/ in the
// order commons/index.html lists them (strings split, 2026-12-14); and the Help text. Used by the Node-only specs.
// root: another copy of commons/ (hcr-rows.js reads one).
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "../../../commons");

/* the strings scripts a page loads, in order, as paths under commons/ */
function stringsScripts(page = "index.html", root = ROOT) {
  const html = fs.readFileSync(path.join(root, page), "utf8");
  return [...html.matchAll(/<script src="(?:\.\.\/)*(assets\/strings(?:\.js|\/[a-z0-9-]+\.js))"><\/script>/g)].map((m) => m[1]);
}

function evalFiles(root, files, name) {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(files.map((f) => fs.readFileSync(path.join(root, f), "utf8")).join("\n;\n") + `;this.out = ${name};`, ctx);
  return ctx.out;
}
const loadStrings = (root = ROOT) => evalFiles(root, stringsScripts("index.html", root), "JC_STRINGS");
const loadHelp = (root = ROOT) =>
  evalFiles(root, ["content.js", "content-start.js", "content-sections.js", "content-organizers.js"].map((f) => "help/" + f), "JC_HELP");

module.exports = { ROOT, stringsScripts, loadStrings, loadHelp };
