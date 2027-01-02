// R6c — Organizer Tools → Community → Info (the editor). Contract docs/plans/R6c-contract.md.
// Server: R6a jc_admin_info_list / _save (the whole page, STALE on a stale p_seen) / _hide / _move, community admins.
// The fixture pages copy the e2e community's live sample pages (CI_SAMPLE in backends.js).
const { test, expect } = require("@playwright/test");
const { stubBackend } = require("./stub");
const { signIn, infoAdminBackend, CI_SAMPLE, CI_P1, CI_P2, CI_P3, CM_CONFIG } = require("./backends");

const readsLtr = require("./reads-ltr");

const callsTo = (calls, name) => calls.filter((c) => c.name === name);
const FIELDS = ["title_en", "title_ar", "line_en", "line_ar", "body_en", "body_ar"];
// what the editor sends back for a stored page it didn't change (empty optional row keys are left out)
const asSaved = (p) => {
  const o = {};
  FIELDS.forEach((k) => { o[k] = p[k] || ""; });
  o.rows = p.rows.map((r) => {
    const x = { name_en: r.name_en };
    ["name_ar", "line_en", "line_ar"].forEach((k) => { if (r[k]) x[k] = r[k]; });
    if (r.btns && r.btns.length) x.btns = r.btns;
    return x;
  });
  return o;
};

async function openInfo(page, b, opts = {}) {
  const stub = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.goto("admin/?tab=community");
  await page.locator("#ciOpen").click();
  await expect(page.locator("h1")).toHaveText("Info Pages");
  if (!opts.noWait) await expect(page.locator("#ciList, #ciNone")).toBeVisible();
  return stub;
}
const item = (page, id) => page.locator('#ciList li[data-ci="' + id + '"]');
const titles = (page) => page.locator("#ciList li .head b");

test("list: order, chips, actions, sample pages", async ({ page }) => {
  const b = infoAdminBackend();
  const { calls } = await openInfo(page, b);
  await expect(titles(page)).toHaveText(["Emergency numbers", "Getting around (sample)", "Useful links (sample)"]);
  await expect(item(page, CI_P1).locator(".meta").first()).toHaveText("Police, ambulance and fire");
  await expect(item(page, CI_P1).locator("[data-recent]")).toHaveText("Updated");
  await expect(item(page, CI_P1).locator("[data-hidden]")).toHaveCount(0);
  await expect(item(page, CI_P3).locator("[data-hidden]")).toHaveText("Hidden");
  await expect(item(page, CI_P1)).toContainText("Saved 15 Dec");
  // first: no Move Up; last: no Move Down; a hidden page offers Show
  await expect(item(page, CI_P1).locator("[data-ciup]")).toHaveCount(0);
  await expect(item(page, CI_P1).locator("[data-cidown]")).toHaveCount(1);
  await expect(item(page, CI_P3).locator("[data-cidown]")).toHaveCount(0);
  await expect(item(page, CI_P3).locator("[data-cihide]")).toHaveText("Show");
  await expect(item(page, CI_P2).locator("[data-cihide]")).toHaveText("Hide");
  await expect(item(page, CI_P2).locator("[data-ciedit]")).toHaveText("Edit");
  await expect(page.locator("#ciAdd")).toBeEnabled();
  const add = await page.locator("#ciAdd").boundingBox(), first = await item(page, CI_P1).boundingBox();
  expect(first.y - add.y - add.height, "the gap under Add a Page").toBeGreaterThanOrEqual(12);
  await expect(page.locator("#ciOff")).toHaveCount(0);
  expect(callsTo(calls, "jc_admin_info_list")).toHaveLength(1);
});

test("list: empty", async ({ page }) => {
  const b = infoAdminBackend({ pages: [] });
  await openInfo(page, b);
  await expect(page.locator("#ciNone")).toHaveText("Community pages, like bus times and contacts, show up here for residents. Tap Add a Page to write the first one.");
  await expect(page.locator("#ciAdd")).toBeEnabled();
});

test("list: 30 pages disables Add", async ({ page }) => {
  const pages = Array.from({ length: 30 }, (_, i) => Object.assign({}, CI_SAMPLE[1],
    { id: "dddddddd-6666-4666-8666-0000000002" + String(i).padStart(2, "0"), title_en: "Page " + (i + 1), sort: i + 1 }));
  const b = infoAdminBackend({ pages });
  await openInfo(page, b);
  await expect(titles(page)).toHaveCount(30);
  await expect(page.locator("#ciAdd")).toBeDisabled();
  await expect(page.locator("#ciFull")).toHaveText("The limit is 30 pages, hidden ones included. To add something new, change a page you no longer need.");
});

test("list: module off line", async ({ page }) => {
  const b = infoAdminBackend({ modules: Object.assign({}, CM_CONFIG.modules, { community: { enabled: false } }) });
  await openInfo(page, b);
  await expect(page.locator("#ciOff")).toHaveText("Residents won't see these pages until The Community is switched on in Modules.");
  await expect(titles(page)).toHaveCount(3);                       // still editable while off
});

test("list: load error + retry", async ({ page }) => {
  const b = infoAdminBackend({ listFail: "UNKNOWN", once: true });
  const { calls } = await openInfo(page, b, { noWait: true });
  await expect(page.locator("#msg")).toHaveClass(/err/);
  await page.getByRole("button", { name: "Try Again" }).click();
  await expect(titles(page)).toHaveCount(3);
  expect(callsTo(calls, "jc_admin_info_list")).toHaveLength(2);
});

test("add a page: one save with the whole page", async ({ page }) => {
  const b = infoAdminBackend();
  const { calls } = await openInfo(page, b);
  await page.locator("#ciAdd").click();
  await expect(page.locator("h1")).toHaveText("New Page");
  await expect(page.locator("#ciPrivacy")).toHaveText("No personal phone numbers or names of residents. Organisations only.");
  await expect(page.locator("#ciLast")).toHaveCount(0);
  await expect(page.locator("#ciDanger")).toHaveCount(0);
  await expect(page.getByText("A row is a name, a line, and up to two buttons (Call · Email · Directions · Link). Use rows for contacts and stops.")).toBeVisible();
  await expect(page.locator(".richbar")).toHaveCount(2);           // the shared Bold / List / Link toolbar, EN and AR
  await page.locator("#ci_title_en").fill("Buses");
  await page.locator("#ci_title_ar").fill("الحافلات");
  await page.locator("#ci_line_en").fill("Island shuttle");
  await page.locator("#ci_body_en").fill("**Route 1** every 30 minutes.");
  await page.locator("#ci_body_ar").fill("الخط 1 كل 30 دقيقة.");
  // row 1: a Call button
  await page.locator("#ciRowAdd").click();
  await page.locator("#ciRn_en").fill("Bus office");
  await page.locator("#ciRl_en").fill("Sun–Thu");
  await page.locator("#ciK0").selectOption("call");
  await page.locator("#ciV0").fill("+971 2 000 0000");
  await page.locator("#ciRowDone").click();
  // row 2: Directions, set on the pin map
  await page.locator("#ciRowAdd").click();
  await page.locator("#ciRn_en").fill("Main stop");
  await page.locator("#ciRn_ar").fill("المحطة الرئيسية");
  await page.locator("#ciK0").selectOption("dir");
  await expect(page.locator("#ciPinState0")).toHaveText("No spot set yet");
  await page.locator('[data-cipin="0"]').click();
  await expect(page.locator("h1")).toHaveText("Directions to: Main stop");
  await page.locator("#ciPinUse").click();
  await expect(page.locator("h1")).toHaveText("New Page");
  await expect(page.locator("#ci_title_en")).toHaveValue("Buses");    // the draft came back
  await expect(page.locator("#ciPinState0")).toHaveText("Spot set");
  await page.locator("#ciRowDone").click();
  await page.locator("#ciMark").check();
  await page.locator("#ciSave").click();
  await expect(page.locator("h1")).toHaveText("Info Pages");
  await expect(page.locator("#msg")).toHaveText("Saved.");
  await expect(titles(page)).toHaveText(["Emergency numbers", "Getting around (sample)", "Useful links (sample)", "Buses"]);
  const saves = callsTo(calls, "jc_admin_info_save");
  expect(saves).toHaveLength(1);
  const a = saves[0].args;
  expect(a.p_id).toBeNull();
  expect(a.p_seen).toBeNull();
  expect(a.p_mark).toBe(true);
  const dir = a.p_page.rows[1].btns[0];
  expect(dir.k).toBe("dir");
  expect(typeof dir.v.lat).toBe("number");
  expect(typeof dir.v.lng).toBe("number");
  expect(a.p_page).toEqual({ title_en: "Buses", title_ar: "الحافلات", line_en: "Island shuttle", line_ar: "",
    body_en: "**Route 1** every 30 minutes.", body_ar: "الخط 1 كل 30 دقيقة.",
    rows: [{ name_en: "Bus office", line_en: "Sun–Thu", btns: [{ k: "call", v: "+971 2 000 0000" }] },
           { name_en: "Main stop", name_ar: "المحطة الرئيسية", btns: [dir] }] });
});

test("add: required fields named, no call", async ({ page }) => {
  const b = infoAdminBackend();
  const { calls } = await openInfo(page, b);
  await page.locator("#ciAdd").click();
  await page.locator("#ciSave").click();
  await expect(page.locator("#msg")).toHaveText("Give the page a name in English.");
  await expect(page.locator("#ci_title_en")).toBeFocused();
  await page.locator("#ci_title_en").fill("Contacts");
  await page.locator("#ciRowAdd").click();
  await page.locator("#ciRowDone").click();
  await page.locator("#ciSave").click();
  await expect(page.locator("#msg")).toHaveText("Give the row a name in English.");
  await expect(page.locator("#ciRn_en")).toBeFocused();
  await page.locator("#ciRn_en").fill("Office");
  await page.locator("#ciK1").selectOption("email");
  await page.locator("#ciSave").click();
  await expect(page.locator("#msg")).toHaveText("Fill in the button's number or address, or set it to No button.");
  await page.locator("#ciK0").selectOption("dir");
  await page.locator("#ciK1").selectOption("");
  await page.locator("#ciSave").click();
  await expect(page.locator("#msg")).toHaveText("Set the spot on the map for Directions, or set it to No button.");
  expect(callsTo(calls, "jc_admin_info_save")).toHaveLength(0);
});

test("edit: sample pages round-trip unchanged", async ({ page }) => {
  const b = infoAdminBackend();
  const { calls } = await openInfo(page, b);
  for (const p of CI_SAMPLE) {
    await item(page, p.id).locator("[data-ciedit]").click();
    await expect(page.locator("h1")).toHaveText("Edit: " + p.title_en);
    await expect(page.locator("#ci_title_en")).toHaveValue(p.title_en);
    await expect(page.locator("#ci_body_en")).toHaveValue(p.body_en);
    await expect(page.locator("#ciRows > li")).toHaveCount(p.rows.length);
    await page.locator("#ciSave").click();
    await expect(page.locator("#msg")).toHaveText("Saved.");
  }
  const saves = callsTo(calls, "jc_admin_info_save").map((c) => c.args);
  expect(saves).toEqual(CI_SAMPLE.map((p) => ({ p_id: p.id, p_page: asSaved(p), p_seen: p.updated_at, p_mark: false })));
  expect(callsTo(calls, "jc_admin_info_list")).toHaveLength(1);    // the editor opens from the list, no extra call
  // Arabic names on the emergency rows survived
  expect(saves[0].p_page.rows.map((r) => r.name_ar)).toEqual(["الشرطة", "الإسعاف", "الدفاع المدني"]);
});

test("edit: row edit / move / remove", async ({ page }) => {
  const b = infoAdminBackend();
  const { calls } = await openInfo(page, b);
  await item(page, CI_P1).locator("[data-ciedit]").click();
  await page.locator('[data-rowedit="1"]').click();
  await page.locator("#ciRl_en").fill("Call for an ambulance");
  await page.locator("#ciRowDone").click();
  await page.locator('[data-rowup="2"]').click();                  // Civil Defence above Ambulance
  page.once("dialog", (d) => d.accept());
  await page.locator('[data-rowdel="0"]').click();                 // Police goes
  await expect(page.locator("#ciRows > li .head b")).toHaveText(["Civil Defence (fire)", "Ambulance"]);
  await page.locator("#ciSave").click();
  await expect(page.locator("#msg")).toHaveText("Saved.");
  const rows = callsTo(calls, "jc_admin_info_save")[0].args.p_page.rows;
  expect(rows).toEqual([
    { name_en: "Civil Defence (fire)", name_ar: "الدفاع المدني", btns: [{ k: "call", v: "997" }] },
    { name_en: "Ambulance", name_ar: "الإسعاف", line_en: "Call for an ambulance", btns: [{ k: "call", v: "998" }] },
  ]);
  // SMF row 13: in Arabic the number under a row reads left to right, its words right to left
  await item(page, CI_P1).locator("[data-ciedit]").click();
  await page.locator('[data-rowedit="0"]').click();
  await page.locator("#ciV0").fill("+971 2 000 0000");
  await page.locator("#ciRowDone").click();
  await page.locator("#langBtn").click();
  const line = page.locator('[data-cirow="0"] .meta', { hasText: "+971 2 000 0000" });
  await expect(line).toHaveCount(1);
  const at = await readsLtr(line, "+971 2 000 0000");
  expect(at.first, "the + stands left of the last digit").toBeLessThan(at.last);
  expect(at.words, "the words start on the right").toBeGreaterThan(at.last);
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/info-row-ar.png", fullPage: true });
});

test("button slots stay put: slot 1 empty + slot 2 Directions; clearing slot 1 keeps slot 2's spot", async ({ page }) => {
  const b = infoAdminBackend();
  const { calls } = await openInfo(page, b);
  await page.locator("#ciAdd").click();
  await page.locator("#ci_title_en").fill("Stops");
  await page.locator("#ciRowAdd").click();
  await page.locator("#ciRn_en").fill("Main stop");
  await page.locator("#ciK1").selectOption("dir");                 // only the second button
  await page.locator('[data-cipin="1"]').click();
  await page.locator("#ciPinUse").click();
  await expect(page.locator("#ciK0")).toHaveValue("");
  await expect(page.locator("#ciK1")).toHaveValue("dir");
  await expect(page.locator("#ciPinState1")).toHaveText("Spot set");
  // a second row: Call in slot 1, pinned Directions in slot 2, then slot 1 cleared and another field typed
  await page.locator("#ciRowDone").click();
  await page.locator("#ciRowAdd").click();
  await page.locator("#ciRn_en").fill("Office");
  await page.locator("#ciK0").selectOption("call");
  await page.locator("#ciV0").fill("+971 2 000 0000");
  await page.locator("#ciK1").selectOption("dir");
  await page.locator('[data-cipin="1"]').click();
  await page.locator("#ciPinUse").click();
  await page.locator("#ciK0").selectOption("");
  await page.locator("#ciRl_en").fill("Sun–Thu");
  await expect(page.locator("#ciPinState1")).toHaveText("Spot set");
  await page.locator("#ciSave").click();
  await expect(page.locator("#msg")).toHaveText("Saved.");
  const rows = callsTo(calls, "jc_admin_info_save")[0].args.p_page.rows;
  expect(rows.map((r) => r.btns.map((x) => x.k))).toEqual([["dir"], ["dir"]]);
  expect(typeof rows[0].btns[0].v.lat).toBe("number");
  expect(typeof rows[1].btns[0].v.lat).toBe("number");
  expect(rows[1].line_en).toBe("Sun–Thu");
});

test("hide / show: one call each", async ({ page }) => {
  const b = infoAdminBackend();
  const { calls } = await openInfo(page, b);
  let asked = null;
  page.once("dialog", (d) => { asked = d.message(); d.accept(); });
  await item(page, CI_P2).locator("[data-cihide]").click();
  await expect(page.locator("#msg")).toHaveText("Hidden from residents.");
  expect(asked).toBe("Hide \"Getting around (sample)\" from residents? You can show it again later.");
  await expect(item(page, CI_P2).locator("[data-hidden]")).toHaveText("Hidden");
  await expect(titles(page)).toHaveText(["Emergency numbers", "Getting around (sample)", "Useful links (sample)"]);   // keeps its place
  let shownAsked = false;
  page.once("dialog", (d) => { shownAsked = true; d.accept(); });
  await item(page, CI_P3).locator("[data-cihide]").click();         // Show: no confirm
  await expect(page.locator("#msg")).toHaveText("Shown to residents again.");
  await expect(item(page, CI_P3).locator("[data-hidden]")).toHaveCount(0);
  expect(shownAsked).toBe(false);
  expect(callsTo(calls, "jc_admin_info_hide").map((c) => c.args)).toEqual([
    { p_id: CI_P2, p_hidden: true }, { p_id: CI_P3, p_hidden: false }]);
});

test("cancel the hide confirm: no call", async ({ page }) => {
  const b = infoAdminBackend();
  const { calls } = await openInfo(page, b);
  page.once("dialog", (d) => d.dismiss());
  await item(page, CI_P1).locator("[data-cihide]").click();
  await expect(item(page, CI_P1).locator("[data-hidden]")).toHaveCount(0);
  expect(callsTo(calls, "jc_admin_info_hide")).toHaveLength(0);
});

test("editor: last-saved line + Hide Page danger zone", async ({ page }) => {
  const b = infoAdminBackend();
  const { calls } = await openInfo(page, b);
  await item(page, CI_P1).locator("[data-ciedit]").click();
  await expect(page.locator("#ciLast")).toHaveText(/^Last saved 15 Dec\b.* · shown to every member$/);
  await expect(page.locator("#ciDanger .help")).toHaveText("Hide this page from residents. You can show it again later.");
  page.once("dialog", (d) => d.accept());
  await page.locator("#ciHidePage").click();
  await expect(page.locator("h1")).toHaveText("Info Pages");
  await expect(item(page, CI_P1).locator("[data-hidden]")).toHaveText("Hidden");
  expect(callsTo(calls, "jc_admin_info_hide").map((c) => c.args)).toEqual([{ p_id: CI_P1, p_hidden: true }]);
  // a hidden page's editor says so and offers Show Page
  await item(page, CI_P3).locator("[data-ciedit]").click();
  await expect(page.locator("#ciLast")).toHaveText(/^Last saved 15 Dec\b.* · hidden from residents$/);
  await expect(page.locator("#ciDanger .help")).toHaveText("Residents can't see this page.");
  await page.locator("#ciHidePage").click();
  await expect(item(page, CI_P3).locator("[data-hidden]")).toHaveCount(0);
  expect(callsTo(calls, "jc_admin_info_hide")).toHaveLength(2);
  expect(callsTo(calls, "jc_admin_info_save")).toHaveLength(0);
});

test("move up / down: one call, new order", async ({ page }) => {
  const b = infoAdminBackend();
  const { calls } = await openInfo(page, b);
  await item(page, CI_P2).locator("[data-ciup]").click();
  await expect(titles(page)).toHaveText(["Getting around (sample)", "Emergency numbers", "Useful links (sample)"]);
  await item(page, CI_P1).locator("[data-cidown]").click();
  await expect(titles(page)).toHaveText(["Getting around (sample)", "Useful links (sample)", "Emergency numbers"]);
  expect(callsTo(calls, "jc_admin_info_move").map((c) => c.args)).toEqual([
    { p_id: CI_P2, p_up: true }, { p_id: CI_P1, p_up: false }]);
});

test("double tap sends one call", async ({ page }) => {
  const b = infoAdminBackend();
  const { calls } = await openInfo(page, b);
  await item(page, CI_P2).locator("[data-ciup]").dblclick();
  await expect(titles(page).first()).toHaveText("Getting around (sample)");
  expect(callsTo(calls, "jc_admin_info_move")).toHaveLength(1);
  await item(page, CI_P2).locator("[data-ciedit]").click();
  await page.locator("#ciSave").dblclick();
  await expect(page.locator("#msg")).toHaveText("Saved.");
  expect(callsTo(calls, "jc_admin_info_save")).toHaveLength(1);
});

test("second save is STALE: message, Reload, text kept", async ({ page }) => {
  const b = infoAdminBackend();
  const { calls } = await openInfo(page, b);
  await item(page, CI_P2).locator("[data-ciedit]").click();
  b.st.pages[1].updated_at = "2026-12-15T09:30:00Z";              // another admin saved meanwhile
  await page.locator("#ci_title_en").fill("Getting around");
  await page.locator('[data-rowedit="0"]').click();
  await page.locator("#ciRl_en").fill("Next to the souk");
  await page.locator("#ciSave").click();
  await expect(page.locator("#msg")).toHaveText("Someone else changed this page. Reload to see their version.");
  await expect(page.locator("#ci_title_en")).toHaveValue("Getting around");
  await expect(page.locator("#ciRl_en")).toHaveValue("Next to the souk");
  await expect(page.locator("#ci_body_en")).toHaveValue(CI_SAMPLE[1].body_en);
  expect(callsTo(calls, "jc_admin_info_save")).toHaveLength(1);
  await page.locator("#ciReload").click();
  await expect(page.locator("h1")).toHaveText("Info Pages");
  await expect(titles(page)).toHaveCount(3);
  expect(callsTo(calls, "jc_admin_info_list")).toHaveLength(2);    // Reload fetched the other admin's version
});

test("BAD_FIELDS names the field", async ({ page }) => {
  const b = infoAdminBackend();
  await openInfo(page, b);
  await item(page, CI_P1).locator("[data-ciedit]").click();
  b.st.saveFail = "BAD_FIELDS"; b.st.saveDetail = "title_ar";
  await page.locator("#ci_title_ar").fill("أرقام");
  await page.locator("#ciSave").click();
  await expect(page.locator("#msg")).toHaveText("Check Page name (Arabic).");
  await expect(page.locator("#ci_title_ar")).toHaveValue("أرقام");
  b.st.saveDetail = "rows";
  await page.locator("#ciSave").click();
  await expect(page.locator("#msg")).toHaveText("Check the rows (a number, email or web address may not be in the right form).");
});

test("TOO_MANY and a network failure keep the text", async ({ page }) => {
  const b = infoAdminBackend();
  await openInfo(page, b);
  await page.locator("#ciAdd").click();
  await page.locator("#ci_title_en").fill("One more");
  b.st.saveFail = "TOO_MANY";
  await page.locator("#ciSave").click();
  await expect(page.locator("#msg")).toHaveText("The limit is 30 pages, hidden ones included. To add something new, change a page you no longer need.");
  await expect(page.locator("#ci_title_en")).toHaveValue("One more");
  b.st.saveFail = null;
  let aborted = 0;
  await page.route("**/rest/v1/rpc/jc_admin_info_save", (route) => {
    if (route.request().method() === "OPTIONS") return route.fallback();
    aborted++; return route.abort("internetdisconnected");
  });
  await page.locator("#ciSave").click();
  await expect(page.locator("#msg")).toHaveText("Couldn't reach Commons. Check your connection and try again.");
  await expect(page.locator("#ci_title_en")).toHaveValue("One more");
  await expect(page.locator("#ciSave")).toBeEnabled();
  expect(aborted).toBe(1);
});

// CC-8c row 20: an app update never reloads over a page being written, also once a redraw has made every box look untouched
// (update.js compares a box with the text it was drawn with) and on the Directions map, which has no boxes at all
for (const [what, act, kept] of [
  ["a row added and closed", async (page) => {
    await page.locator("#ci_title_en").fill("Typed name");
    await page.locator("#ciRowAdd").click();
    await page.locator("#ciRn_en").fill("Row one");
    await page.locator("#ciRowDone").click();
    await expect(page.locator("#ciRn_en")).toHaveCount(0);
  }, true],
  ["the Directions map open", async (page) => {
    await page.locator("#ci_title_en").fill("Typed name");
    await page.locator("#ciRowAdd").click();
    await page.locator("#ciRn_en").fill("Row one");
    await page.locator("#ciK0").selectOption("dir");
    await page.locator('[data-cipin="0"]').click();
    await expect(page.locator("#ciPinUse")).toBeVisible();
  }, true],
  ["nothing changed", async () => {}, false],
]) test(`a new version of the app while a page is written: ${what} → ${kept ? "the banner, no reload" : "it reloads"}`, async ({ page }) => {
  let polls = 0, deployed = false, loads = 0;
  // in place before the page opens: its first check is the version every later one is compared with
  await page.route("**/admin/info.js", (route) => {
    if (route.request().method() !== "HEAD") return route.fallback();
    polls++;
    return route.fulfill({ status: 200, headers: { etag: deployed ? '"v2"' : '"v1"' }, body: "" });
  });
  await page.addInitScript(() => { window.JC_UPDATE_MS = 300; });
  await openInfo(page, infoAdminBackend());
  await page.locator("#ciAdd").click();
  await act(page);
  page.on("load", () => { loads++; });
  await expect.poll(() => polls, { timeout: 10000 }).toBeGreaterThanOrEqual(2);   // the first check is over
  await expect(page.locator("#jcUpdate")).toHaveCount(0);
  loads = 0; deployed = true;
  if (!kept) { await expect.poll(() => loads).toBeGreaterThan(0); return; }
  await expect(page.locator("#jcUpdate")).toBeVisible();
  expect(loads).toBe(0);
  if (await page.locator("#ciPinCancel").count()) { await page.locator("#ciPinCancel").click(); await page.locator("#ciRowDone").click(); }
  await expect(page.locator("#ci_title_en")).toHaveValue("Typed name");
  await expect(page.locator("#ciRows")).toContainText("Row one");
});

test("language switch keeps the draft", async ({ page }) => {
  const b = infoAdminBackend();
  await openInfo(page, b);
  await page.locator("#ciAdd").click();
  await page.locator("#ci_title_en").fill("Clinic");
  await page.locator("#ci_body_en").fill("Open daily.");
  await page.locator("#ciRowAdd").click();
  await page.locator("#ciRn_en").fill("Front desk");
  await page.locator("#langBtn").click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("h1")).toHaveText("صفحة جديدة");
  await expect(page.locator("#ci_title_en")).toHaveValue("Clinic");
  await expect(page.locator("#ci_body_en")).toHaveValue("Open daily.");
  await expect(page.locator("#ciRn_en")).toHaveValue("Front desk");
  await expect(page.locator("#ciPrivacy")).toHaveText("لا أرقام هواتف شخصية ولا أسماء سكان. جهات ومؤسسات فقط.");
});

test("admin log names info_save / info_hide, the Cats protocols, what was loaded by script and what was done with reports", async ({ page }) => {
  const b = infoAdminBackend({ log: [
    { at: "2026-12-15T08:00:00Z", actor: "Zee", action: "info_save", target: { page: CI_P1 } },
    { at: "2026-12-15T07:00:00Z", actor: "Zee", action: "info_hide", target: { page: CI_P2 } },
    { at: "2026-12-15T06:00:00Z", actor: "Zee", action: "cat_protocol_save", target: { page: CI_P1, audience: "programme" } },   // CC-8c
    { at: "2026-12-15T05:00:00Z", actor: "Zee", action: "cat_protocol_hide", target: { page: CI_P1, hidden: true } },
    { at: "2026-12-15T04:00:00Z", actor: "Zee", action: "cat_import", target: {} },                                              // CC-6
    { at: "2026-12-15T03:00:00Z", actor: "Zee", action: "cat_import_undo", target: {} },
    { at: "2026-12-15T02:00:00Z", actor: "Zee", action: "facility_import", target: {} },
    { at: "2026-12-15T01:00:00Z", actor: "Zee", action: "place_check", target: { place: CI_P1 } },                                // CMP-c
    { at: "2026-12-15T00:00:00Z", actor: "Zee", action: "place_check", target: { court: CI_P1, action: "dismiss" } },
    { at: "2026-12-14T23:00:00Z", actor: "Zee", action: "place_check", target: { court: CI_P1, action: "use_pin" } },
    { at: "2026-12-14T22:00:00Z", actor: "Zee", action: "court_status", target: { court: CI_P1, status: "open" } },
    ...["place_save", "place_import", "place_remove", "place_still_open", "homes_set"].map((action, i) => ({ at: `2026-12-14T2${1 - Math.floor(i / 4)}:0${i}:00Z`, actor: "Zee", action, target: {} })),   // CMP-d
  ] });
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.goto("admin/?tab=community");
  await page.locator("#hhOpen").click();
  await page.locator("#logOpen").click();
  await expect(page.locator(".fblist .fbkind")).toHaveText(["Info page saved", "Info page hidden", "Cats protocol saved", "Cats protocol hidden",
    "Loaded the cat programme's records", "Took the loaded cat records out again", "Courts loaded",
    "Decided on a neighbour's report about a place or court", "Decided on a neighbour's report about a place or court", "Moved a court's pin to the spot a neighbour reported", "Set a court's status",
    "Added or changed a place", "Imported a place from a file", "Removed a place", "Marked a place as still open", "Turned Show Homes on or off"]);
  await page.locator("#langBtn").click();
  await expect(page.locator(".fblist .fbkind")).toHaveText(["حُفظت صفحة معلومات", "أُخفيت صفحة معلومات", "حُفظت صفحة إرشادات للقطط", "أُخفيت صفحة إرشادات للقطط",
    "حمّل سجلات برنامج القطط", "أزال سجلات القطط المحمّلة", "حُمّلت الملاعب",
    "بتّ في بلاغ من أحد الجيران عن مكان أو ملعب", "بتّ في بلاغ من أحد الجيران عن مكان أو ملعب", "نقل علامة ملعب إلى المكان الذي أبلغ عنه أحد الجيران", "حدّد حالة ملعب",
    "أضاف مكاناً أو غيّره", "استورد مكاناً من ملف", "أزال مكاناً", "سجّل أن مكاناً لا يزال مفتوحاً", "فعّل إظهار المنازل أو أوقفه"]);
});

test("Pets admin doesn't see the Info row", async ({ page }) => {
  const b = infoAdminBackend({ scopes: ["pets"] });
  const { calls } = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.goto("admin/?tab=community");
  await expect(page.locator("#accessOpen")).toBeVisible();
  await expect(page.locator("#ciOpen")).toHaveCount(0);
  await expect(page.locator("#mdOpen")).toHaveCount(0);
  expect(callsTo(calls, "jc_admin_info_list")).toHaveLength(0);
});

test("community admin sees the Info row with its description", async ({ page }) => {
  const b = infoAdminBackend();
  await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.goto("admin/?tab=community");
  await expect(page.locator("#ciOpen")).toContainText("Info Pages");
  await expect(page.locator("#ciOpen small")).toHaveText("The pages on The Community → Info: bus times, the management office, emergency numbers");
});

test("NOT_ADMIN re-reads roles", async ({ page }) => {
  const b = infoAdminBackend();
  const { calls } = await openInfo(page, b);
  const before = callsTo(calls, "jc_me_get").length;
  b.st.scopes = [];                                                // the role was removed meanwhile
  page.once("dialog", (d) => d.accept());
  await item(page, CI_P2).locator("[data-cihide]").click();
  await expect(page.locator("h1")).not.toHaveText("Info Pages");
  expect(callsTo(calls, "jc_me_get").length).toBeGreaterThan(before);
  expect(callsTo(calls, "jc_admin_info_hide")).toHaveLength(1);
});

test("escaping: a hostile page title or row never becomes markup (list, editor)", async ({ page }) => {
  const evil = '<img src=x onerror="window.xssHit=1">';
  const b = infoAdminBackend({ pages: [Object.assign({}, CI_SAMPLE[0], { title_en: evil, line_en: evil,
    rows: [{ name_en: evil, line_en: evil, btns: [{ k: "link", v: "https://example.com/\"><img src=x onerror=window.xssHit=2>" }] }] })] });
  await openInfo(page, b);
  await expect(titles(page)).toHaveText([evil]);
  await item(page, CI_P1).locator("[data-ciedit]").click();
  await expect(page.locator("#ci_title_en")).toHaveValue(evil);
  await expect(page.locator("#ciRows > li .head b")).toHaveText([evil]);
  await page.locator('[data-rowedit="0"]').click();
  await expect(page.locator("#ciV0")).toHaveValue("https://example.com/\"><img src=x onerror=window.xssHit=2>");
  expect(await page.evaluate(() => window.xssHit)).toBeUndefined();
  await expect(page.locator("#view img")).toHaveCount(0);
});

// axe on the list, the editor (a row open) and the pin screen, EN and AR (the a11y spec's rule: no serious or critical issue)
for (const lang of ["en", "ar"]) {
  test(`axe ${lang}: Info list, editor, pin`, async ({ page }) => {
    const AxeBuilder = require("./axe").AxeBuilder;
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    const b = infoAdminBackend();
    await stubBackend(page, { rpc: b.rpc });
    await signIn(page);
    await page.goto("admin/?tab=community");
    await page.locator("#ciOpen").click();
    await expect(titles(page)).toHaveCount(3);
    const check = async (where) => {
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")
        .map((v) => `${where} ${v.impact} ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
    };
    await check("list");
    await item(page, CI_P2).locator("[data-ciedit]").click();
    await page.locator('[data-rowedit="0"]').click();
    await expect(page.locator("#ciRn_en")).toBeVisible();
    await check("editor");                       // no rule turned off (R8F: the "1." button's name holds "1.")
    await page.locator('[data-cipin="0"]').click();
    await expect(page.locator("#ciPinUse")).toBeVisible();
    await check("pin");
  });
}

test("direct open of the editor without the community role is sent back to Organizer Tools", async ({ page }) => {
  const b = infoAdminBackend({ scopes: ["pets"] });
  const { calls } = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.goto("admin/?tab=community");
  await expect(page.locator("#accessOpen")).toBeVisible();
  // no row leads there; open the views by name, as a stale page or a script could
  for (const v of ["infolist", "infoedit", "infopin"]) {
    await page.evaluate((name) => show(name), v);
    await expect(page.locator("#accessOpen")).toBeVisible();
    await expect(page.locator("#ciList, #ciForm, #ciPinUse")).toHaveCount(0);
  }
  expect(callsTo(calls, "jc_admin_info_list")).toHaveLength(0);
});

// R8F: the text toolbar's "1." button says what it shows, in both languages; the other four keep their names
for (const [lang, names] of [["en", ["Heading", "Bold", "Underline", "Bulleted list", "1. Numbered list"]],
                             ["ar", ["عنوان", "عريض", "تسطير", "قائمة نقطية", "1. قائمة مرقّمة"]]]) {
  test(`R8F toolbar names (${lang}): the numbered-list button's name starts with the "1." it shows`, async ({ page }) => {
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await stubBackend(page, { rpc: infoAdminBackend().rpc });
    await signIn(page);
    await page.goto("admin/?tab=community");
    await page.locator("#ciOpen").click();
    await expect(titles(page)).toHaveCount(3);
    await page.locator("#ciAdd").click();
    const bar = page.locator(".richbar").first();
    expect(await bar.locator("button").evaluateAll((bs) => bs.map((b) => b.getAttribute("aria-label")))).toEqual(names);
    await expect(bar.getByRole("button", { name: names[4], exact: true })).toHaveText("1.");
  });
}

// R8F (Zeeshan 2026-12-17: "strip those other rejected characters"): the Info body boxes drop exactly what the
// server's jc_info_text refuses, one sample per refused range; tab and line breaks stay
const REFUSED = ["\u0001", "\u0008", "\u000B", "\u000C", "\u000E", "\u001F", "\u007F", "\u0085", "\u009F", "\u061C",
  "\u200B", "\u200C", "\u200D", "\u200E", "\u200F", "\u2028", "\u2029", "\u202A", "\u202E", "\u2060", "\u2066", "\u2069", "\uFEFF"];
const SERVER_REFUSES = /[\x01-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u061c\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/;
test("R8F Info body: every character the server refuses is dropped as it is pasted, the cursor stays after the paste, the page saves", async ({ page }) => {
  const b = infoAdminBackend();
  const { calls } = await openInfo(page, b);
  await page.locator("#ciAdd").click();
  await page.locator("#ci_title_en").fill("Marks");
  for (const id of ["#ci_body_en", "#ci_body_ar"]) {
    const box = page.locator(id);
    await box.fill("startend");
    await box.evaluate((n) => n.setSelectionRange(5, 5));                     // between "start" and "end"
    await page.keyboard.insertText("[" + REFUSED.join("x") + "]\tمرحبا\u061Cبكم\n");
    const want = "start[" + "x".repeat(REFUSED.length - 1) + "]\tمرحبابكم\nend";
    await expect(box).toHaveValue(want);
    expect(await box.evaluate((n) => [n.selectionStart, n.selectionEnd])).toEqual([want.length - 3, want.length - 3]);
  }
  await page.locator("#ciSave").click();
  await expect(page.locator("#msg")).toHaveText("Saved.");
  const sent = callsTo(calls, "jc_admin_info_save")[0].args.p_page;
  expect(SERVER_REFUSES.test(sent.body_en + sent.body_ar)).toBe(false);
  expect(sent.body_ar).toContain("\t");                                       // allowed: kept
});
