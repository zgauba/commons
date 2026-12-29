// Does a deployed copy of Commons send every page its security rules? Reads only, no sign-in, no browser.
//   node check-headers.js https://<preview>.pages.dev     before a merge that touches commons/_headers
//   node check-headers.js https://commons.ae              after it
const { BASE, PAGES } = require("./page-rules.js");

(async () => {
  const site = (process.argv[2] || "").replace(/\/$/, "");
  if (!/^https:\/\//.test(site)) { console.error("usage: node check-headers.js https://<address>"); process.exit(2); }
  // an address with no page: the base set, and still a 404
  const rows = Object.entries(PAGES).map(([p, rules]) => [p, rules, 200]).concat([["/no-such-page/", BASE, 404]]);
  let bad = 0;
  await Promise.all(rows.map(async ([p, rules, status]) => {
    const r = await fetch(site + p, { redirect: "manual" });
    const body = await r.text(), wrong = [];
    if (r.status !== status) wrong.push("status " + r.status);
    if (r.headers.get("content-security-policy") !== rules) wrong.push("rules: " + r.headers.get("content-security-policy"));
    if (r.headers.get("x-frame-options") !== "DENY") wrong.push("x-frame-options: " + r.headers.get("x-frame-options"));
    if (status === 200 && /http-equiv=["']?content-security-policy/i.test(body)) wrong.push("still has a rules tag");
    if (wrong.length) { bad++; console.log("WRONG " + p + "\n  " + wrong.join("\n  ")); }
  }));
  console.log(rows.length - bad + " of " + rows.length + " addresses right on " + site);
  process.exit(bad ? 1 : 0);
})();
