// CMP-d: Organizer Tools → Community → Places (docs/plans/CMP-d-contract.md): the lists, what residents reported, one place's
// form, a court's status, Import a File, Show Homes. Server: supabase/commons/migrations (CMP-a, CMP-c1). Every name is made up.
const { test, expect } = require("@playwright/test");
const { stubBackend, raise } = require("./stub");
const { signIn, placesAdminBackend, paPlaces, paId, paReport, paCheck, CM_COURTS } = require("./backends");

const callsTo = (calls, name) => calls.filter((c) => c.name === name);
const last = (calls, name) => callsTo(calls, name).pop();
const refuse = (code, details) => { const r = raise(code); r.body.details = details || null; return r; };
const signedIn = new WeakSet();
async function home(page, b, lang) {
  if (lang) await page.addInitScript((l) => { if (!sessionStorage.getItem("langSet")) { localStorage.setItem("jc_lang", l); sessionStorage.setItem("langSet", "1"); } }, lang);
  const stub = await stubBackend(page, { rpc: b.rpc });
  if (!signedIn.has(page)) { await signIn(page); signedIn.add(page); }
  await page.goto("admin/?tab=community");
  await expect(page.locator("#accessOpen")).toBeVisible();
  return stub;
}
async function open(page, b = placesAdminBackend(), lang) {
  const stub = await home(page, b, lang);
  await page.locator("#plOpen").click();
  await expect(page.locator("#plHomes, #plRetry").first()).toBeVisible();
  return Object.assign(stub, { b });
}
const tab = (page, k) => page.locator("#plTab-" + k).click();
const card = (page, key) => page.locator(`#plList [data-pl="${key}"]`);
const answer = (page, how) => { const said = []; page.on("dialog", (d) => { said.push(d.message()); return how === false ? d.dismiss() : d.accept(); }); return said; };
const msg = (page) => page.locator("#msg");

test("who sees it: a Community admin has the row, highlighted with the number to check; other admins don't", async ({ page }) => {
  await home(page, placesAdminBackend());
  await expect(page.locator("#plOpen")).toHaveClass(/\bhot\b/);
  await expect(page.locator("#plOpen small")).toHaveText("10 to check");            // 9 reports, and the old places as one
  await page.unrouteAll({ behavior: "wait" });
  await home(page, placesAdminBackend({ checks: [], stale: [] }));
  await expect(page.locator("#plOpen")).toBeVisible();
  await expect(page.locator("#plOpen small")).toHaveText("Shops, parks and more on The Community map");
  await expect(page.locator("#plOpen")).not.toHaveClass(/\bhot\b/);
  for (const s of ["events", "bookings", "pets"]) {
    await page.unrouteAll({ behavior: "wait" });
    const { calls } = await home(page, placesAdminBackend({ scopes: [s] }));
    await expect(page.locator("#plOpen")).toHaveCount(0);
    expect(callsTo(calls, "jc_admin_places_list")).toEqual([]);
  }
});

test("the lists: counts, search in both languages, status in words, courts of three sports", async ({ page }) => {
  await open(page);
  await expect(page.locator("#plChips")).toContainText(/To Check.*10.*All.*15.*No Pin.*3/s);
  await expect(page.locator("#plTab-check")).toHaveAttribute("aria-pressed", "true");
  await tab(page, "all");
  await expect(page.locator("#plList h2.group")).toHaveText(["Shops & Services", "Food & Drink", "Sport & Fitness", "Parks & Play", "Faith & Community", "Schools & Nurseries", "Marina & Water", "Getting Around"]);
  await expect(page.locator('[data-plgroup="sport"] li')).toHaveCount(4);            // a gym and three courts, one of them walk-on
  await expect(card(page, "p-" + paId(3))).toContainText("Closed for now");
  await expect(card(page, "p-" + paId(2))).toContainText("Not confirmed");
  await expect(card(page, "p-" + paId(8))).toContainText("Coming soon");
  await expect(card(page, "p-" + paId(1)).locator("[data-status]")).toHaveText("Open");
  for (const [q, key] of [["reed tennis", "c-" + CM_COURTS[0].id], ["سلة", "c-" + CM_COURTS[1].id], ["tide", "c-" + CM_COURTS[2].id], ["صيدلية", "p-" + paId(2)]]) {
    await page.locator("#plSearch").fill(q);
    await expect(page.locator("#plList li")).toHaveCount(1);
    await expect(card(page, key)).toBeVisible();
  }
  await page.locator("#plSearch").fill("zzz");
  await expect(page.locator("#plNoMatch")).toHaveText('No place matches "zzz" here.');
  await page.locator("#plSearch").fill("");
  await tab(page, "nopin");
  await expect(page.locator("#plList li")).toHaveCount(3);
  await expect(card(page, "c-" + CM_COURTS[2].id)).toContainText("No pin yet");
});

test("the list: loading, failing with Try Again", async ({ page }) => {
  const b = placesAdminBackend();
  await home(page, b);
  let go;
  b.st.hold.jc_admin_places_list = new Promise((r) => { go = r; });
  b.st.fail.jc_admin_places_list = raise("BOOM");
  await page.locator("#plOpen").click();
  await expect(page.locator("#view")).toContainText("One moment…");
  go(); b.st.hold = {};
  await expect(msg(page)).toHaveClass(/err/);
  b.st.fail = {};
  await page.locator("#plRetry").click();
  await expect(page.locator("#plChecks")).toBeVisible();
  await expect(msg(page)).toBeEmpty();
});

test("a new place: starts Not confirmed; both languages, group, kind, pin and what admins keep are sent", async ({ page }) => {
  const { calls } = await open(page);
  await page.locator("#plAdd").click();
  await expect(page.locator('input[name="plStatus"][value="unconfirmed"]')).toBeChecked();
  await page.locator("#plSave").click();
  await expect(msg(page)).toHaveText("Fill in Name (English).");
  const f = { pl_name_en: "Reed Bakery (sample)", pl_name_ar: "مخبز القصب", pl_note_en: "Fresh at 7", pl_note_ar: "طازج في 7", pl_evidence: "Saw it", pl_checked_on: "2026-12-01" };
  for (const [id, v] of Object.entries(f)) await page.locator("#" + id).fill(v);
  await page.locator("#plSave").click();
  await expect(msg(page)).toHaveText("Fill in Group.");
  await page.locator("#pl_group").selectOption("food");
  await expect(page.locator("#pl_kind option")).toHaveText(["Choose…", "Restaurant", "Café", "Other"]);
  await page.locator("#pl_kind").selectOption("cafe");
  await page.locator("#pl_source").selectOption("site_visit");
  await page.locator("#plPinOpen").click();
  await expect(page.locator("#plNoGoogle")).toContainText("Never take a pin from Google Maps");
  await expect(page.locator("#plNoGoogle")).toContainText("OpenStreetMap, or be there");
  await page.locator("#langBtn").click();
  await expect(page.locator("#plNoGoogle")).toContainText(/خرائط Google.*OpenStreetMap.*كن في المكان/);
  await page.locator("#plPinUse").click();
  for (const [id, v] of Object.entries(f)) await expect(page.locator("#" + id)).toHaveValue(v);     // the pin map and the language kept it all
  await page.locator("#langBtn").click();
  await expect(page.locator("#plPinState")).toHaveText("The pin is set.");
  await page.locator("#plSave").click();
  await expect(msg(page)).toHaveText("Saved.");
  expect(last(calls, "jc_admin_place_save").args).toEqual({ p_id: null, p_seen: null, p_place: { group: "food", kind: "cafe", name_en: f.pl_name_en, name_ar: f.pl_name_ar,
    note_en: f.pl_note_en, note_ar: f.pl_note_ar, status: "unconfirmed", source: "site_visit", evidence: "Saw it", checked_on: "2026-12-01", lat: 24.53, lng: 54.43 } });
});

test("edit: every status and every source is sent, the ref is kept, an untouched date isn't sent", async ({ page }) => {
  const { calls } = await open(page);
  const go = async () => { await tab(page, "all"); await card(page, "p-" + paId(1)).locator('[data-plb="edit"]').click(); };
  const sources = { operator: "Operator", developer: "Developer Listing", press: "Press", resident: "Resident", site_visit: "Site Visit" };
  await go();
  await expect(page.locator("#pl_source option")).toHaveText(["Choose…", ...Object.values(sources)]);
  await expect(page.locator("#plAdminOnly")).toContainText("For admins only");
  await page.locator("#plCancel").click();
  let n = 0;
  for (const [k, v] of [...["unconfirmed", "coming", "closed_now", "open"].map((s) => ["status", s]), ...Object.keys(sources).map((s) => ["source", s])]) {
    await go();
    if (k === "status") await page.locator(`input[name="plStatus"][value="${v}"]`).check(); else await page.locator("#pl_source").selectOption(v);
    await expect(page.locator("#plDev")).toBeHidden();                               // an existing place: an admin's Open stands
    await page.locator("#plSave").click();
    await expect(msg(page)).toHaveText("Saved.");
    expect(callsTo(calls, "jc_admin_place_save")).toHaveLength(++n);
    const a = last(calls, "jc_admin_place_save").args;
    expect(a.p_id).toBe(paId(1));
    expect(a.p_place).toMatchObject({ [k]: v, ref: "s-001", name_en: "Corner Market (sample)", name_ar: "سوق الزاوية (sample)", evidence: "Sign on the door" });
    expect(a.p_place).not.toHaveProperty("checked_on");
  }
});

test("a new place from a developer's listing says it stays Not confirmed, and how it was saved", async ({ page }) => {
  await open(page);
  await page.locator("#plAdd").click();
  await page.locator("#pl_name_en").fill("New Shop (sample)");
  await page.locator("#pl_group").selectOption("shops");
  await page.locator("#pl_kind").selectOption("shop");
  await page.locator("#pl_source").selectOption("developer");
  await expect(page.locator("#plDev")).toContainText("starts as Not confirmed");
  await page.locator('input[name="plStatus"][value="open"]').check();
  await expect(page.locator("#plDev")).toContainText("This will be saved as Not confirmed, not Open");
  await page.locator("#plSave").click();
  await expect(msg(page)).toHaveText("Saved as Not confirmed: it comes from a developer's listing.");
});

test("a refused save keeps what was typed: someone else first, a far pin, a taken ref, no answer; Reload shows theirs", async ({ page }) => {
  const { b, calls } = await open(page);
  await tab(page, "all");
  await card(page, "p-" + paId(1)).locator('[data-plb="edit"]').click();
  await page.locator("#pl_note_en").fill("Typed by me");
  for (const [reply, says] of [[refuse("BAD_FIELDS", "pin"), /too far from the community/], [refuse("BAD_FIELDS", "ref"), /import number/], [refuse("BAD_FIELDS", "note_en"), "Check Note (English)."],
    [raise("BOOM"), /./], [raise("STALE"), /Someone else changed this place/]]) {
    b.st.fail.jc_admin_place_save = reply;
    await page.locator("#plSave").click();
    await expect(msg(page)).toHaveText(says);
    await expect(page.locator("#pl_note_en")).toHaveValue("Typed by me");
  }
  b.st.fail = {};
  b.st.places[0].note_en = "Typed by them";
  await page.locator("#plReload").click();
  await tab(page, "all");
  await card(page, "p-" + paId(1)).locator('[data-plb="edit"]').click();
  await expect(page.locator("#pl_note_en")).toHaveValue("Typed by them");
  expect(callsTo(calls, "jc_admin_place_save")).toHaveLength(5);
});

test("a new place whose save has no answer may be there already: the line says to look under All first", async ({ page }) => {
  const { b } = await open(page);
  await page.locator("#plAdd").click();
  await page.locator("#pl_name_en").fill("Reed Bakery (sample)");
  await page.locator("#pl_group").selectOption("food");
  await page.locator("#pl_kind").selectOption("cafe");
  b.st.fail.jc_admin_place_save = { status: 503, body: { message: "boom" } };
  await page.locator("#plSave").click();
  await expect(msg(page)).toHaveText("No answer came back, so we can't tell if the place was saved. Look under All before you save again.");
  await expect(page.locator("#pl_name_en")).toHaveValue("Reed Bakery (sample)");
  b.st.fail.jc_admin_place_save = refuse("BAD_FIELDS", "pin");                       // an answer again: that one is said
  await page.locator("#plSave").click();
  await expect(msg(page)).toHaveText(/too far from the community/);
});

test("saving what another admin removed: back to the list as it is now, which says so", async ({ page }) => {
  const { b } = await open(page);
  await tab(page, "all");
  for (const [key, btn, save, rpc] of [["p-" + paId(1), "edit", "#plSave", "jc_admin_place_save"], ["c-" + CM_COURTS[1].id, "status", "#plCourtSave", "jc_admin_court_status_set"]]) {
    await card(page, key).locator(`[data-plb="${btn}"]`).click();
    b.st.fail[rpc] = raise("NOT_FOUND");
    b.st.places = b.st.places.filter((p) => (p.court ? "c-" + p.court : "p-" + p.id) !== key);
    await page.locator(save).click();
    await expect(msg(page)).toHaveText(/isn't there any more. Here is the list as it is now/);
    await expect(page.locator("#plList")).toBeVisible();
    await expect(card(page, key)).toHaveCount(0);
  }
});

test("Remove asks first, naming the place; no = nothing is sent", async ({ page }) => {
  const { calls } = await open(page);
  await tab(page, "all");
  await card(page, "p-" + paId(1)).locator('[data-plb="edit"]').click();
  let said = [], yes = false;
  page.on("dialog", (d) => { said.push(d.message()); return yes ? d.accept() : d.dismiss(); });
  await page.locator("#plRemovePlace").click();
  expect(said[0]).toContain("Remove Corner Market (sample)?");
  expect(callsTo(calls, "jc_admin_place_remove")).toEqual([]);
  yes = true;
  await page.locator("#plRemovePlace").click();
  await expect(msg(page)).toHaveText("Corner Market (sample) is removed.");
  expect(last(calls, "jc_admin_place_remove").args).toEqual({ p_id: paId(1) });
  await expect(card(page, "p-" + paId(1))).toHaveCount(0);
});

test("a court: its status is set here, also when nobody has reported it; the rest is in Bookings", async ({ page }) => {
  const { calls } = await open(page);
  await tab(page, "all");
  const c = card(page, "c-" + CM_COURTS[1].id);
  await expect(c.locator("button")).toHaveText(["Set Status", "Open in Bookings"]);
  await c.locator('[data-plb="status"]').click();
  await expect(page.locator("#view input:not([type=radio])")).toHaveCount(0);
  await expect(page.locator('input[name="plStatus"]')).toHaveCount(3);
  await page.locator('input[name="plStatus"][value="closed_now"]').check();
  await page.locator("#plCourtSave").click();
  await expect(msg(page)).toHaveText("Shell Basketball (sample): Closed for now.");
  expect(last(calls, "jc_admin_court_status_set").args).toEqual({ p_facility: CM_COURTS[1].id, p_status: "closed_now" });
  await card(page, "c-" + CM_COURTS[1].id).locator('[data-plb="bookings"]').click();
  await expect(page.locator("#atab-courts")).toHaveAttribute("aria-selected", "true");
});

// Places to Check. what = the buttons in order; each call the button makes: [button, action]
const PLACE = {
  temp_closed: [["Keep Closed", "Reopen", "Edit"], { keep_closed: "stays Closed for now", reopen: "now shows as Open" }],
  not_open: [["Keep as Not Confirmed", "Mark Open", "Edit"], { keep: "stays as it is", reopen: "now shows as Open" }],
  closed_good: [["Remove Place", "Keep It", "Edit"], { keep: "stays as it is" }],
  never: [["Remove Place", "Keep It", "Edit"], { keep: "stays as it is" }],
  pin: [["Use New Pin", "Keep Pin", "See Both on Map"], { use_pin: "at the new spot", keep_pin: "stays as it is" }],
  details: [["Edit", "Dismiss"], { dismiss: "stays as it is" }],
};
const COURT = { temp_closed: ["Keep Closed", "Reopen", "Open in Bookings"], not_open: ["Keep as Not Confirmed", "Mark Open", "Open in Bookings"], closed_good: ["Open in Bookings", "Keep It"],
  never: ["Open in Bookings", "Keep It"], pin: ["Use New Pin", "Keep Pin", "See Both on Map", "Open in Bookings"], details: ["Open in Bookings", "Dismiss"] };
const SAYS = { temp_closed: /2 homes say it's temporarily closed · 28.Dec/, not_open: /2 homes say it's not open yet · 28.Dec/, closed_good: /2 homes say it's closed for good · 28.Dec/, never: /2 homes say it never opened, or isn't here · 28.Dec/,
  pin: /2 homes say the pin is in the wrong spot · 28.Dec/, details: /2 homes say the details are wrong · 28.Dec/ };
for (const what of ["place", "court"]) test(`Places to Check, a ${what}: each kind says what was reported, and each button makes its call`, async ({ page }) => {
  const b = placesAdminBackend({ checks: [], stale: [] }), n = what === "place" ? 1 : 101, name = what === "place" ? "Corner Market (sample)" : "Reed Tennis (sample)";
  const { calls } = await open(page, b);
  for (const [kind, [buttons, acts]] of Object.entries(PLACE)) for (const [act, did] of Object.entries(acts)) {
    b.st.places.find((p) => p.id === paId(n)).status = kind === "temp_closed" ? "closed_now" : "unconfirmed";
    b.st.checks = [paCheck(n, kind, { homes: 2, note: kind === "details" ? "Name is <i>old</i>" : null, lat: kind === "pin" ? 24.531 : null, lng: kind === "pin" ? 54.434 : null })];
    await page.locator("#jcBackBtn").click();
    await page.locator("#plOpen").click();
    const c = page.locator(`#plChecks [data-plcheck="${kind}"]`);
    await expect(c.locator("[data-said]")).toHaveText(SAYS[kind]);
    await expect(c.locator("button")).toHaveText(what === "place" ? buttons : COURT[kind]);
    if (kind === "details") await expect(c.locator("[data-note]")).toHaveText("Name is <i>old</i>");
    await c.locator(`[data-plb="${act}"]`).click();
    await expect(msg(page)).toContainText(name);
    await expect(msg(page)).toContainText(did);
    expect(last(calls, "jc_admin_place_check").args).toEqual({ p_place: paId(n), p_action: act, p_report: paReport(n) });
    await expect(page.locator("#plChecks")).toHaveCount(0);
  }
});

test("Places to Check: a report that no longer fits the status says Keep It, and that the place stays as it is", async ({ page }) => {
  const b = placesAdminBackend({ checks: [], stale: [] }), { calls } = await open(page, b);
  for (const [kind, status, act] of [["temp_closed", "coming", "keep_closed"], ["temp_closed", "open", "keep_closed"], ["not_open", "open", "keep"]]) {
    b.st.places[0].status = status;
    b.st.checks = [paCheck(1, kind)];
    await page.locator("#jcBackBtn").click();
    await page.locator("#plOpen").click();
    const c = page.locator(`#plChecks [data-plcheck="${kind}"]`);
    await expect(c.locator("button").first()).toHaveText("Keep It");
    await c.locator(`[data-plb="${act}"]`).click();
    await expect(msg(page)).toHaveText("Done. Corner Market (sample) stays as it is.");
    expect(last(calls, "jc_admin_place_check").args.p_action).toBe(act);
  }
});

test("Places to Check: Remove Place asks; See Both shows the two spots; a report already dealt with says so", async ({ page }) => {
  const { calls, b } = await open(page);
  const said = answer(page);
  await page.locator('[data-plcheck="closed_good"] [data-plb="remove"]').click();
  await expect(msg(page)).toHaveText("South Beach (sample) is removed.");
  expect(said[0]).toContain("Remove South Beach (sample)?");
  expect(last(calls, "jc_admin_place_remove").args).toEqual({ p_id: paId(9) });
  const pin = page.locator(`[data-plcheck="pin"][data-pl="p-${paId(5)}"]`);
  await pin.locator('[data-plb="both"]').click();
  await expect(page.locator("#plBoth .bklabel")).toHaveText(["Now", "New"]);
  await expect(page.locator("#plApart")).toHaveText(/The two spots are .*\d+ m.* apart/);
  await page.locator("#plBothClose").click();
  await expect(pin.locator('[data-plb="both"]')).toBeFocused();
  const drop = page.locator(`[data-plcheck="pin"][data-pl="p-${paId(11)}"]`);       // a place with no pin: there is nothing to keep
  await expect(drop.locator("button")).toHaveText(["Use New Pin", "Dismiss", "See It on Map"]);
  await expect(drop.locator("[data-said]")).toContainText("1 home shows where it is");
  b.st.checks = b.st.checks.filter((c) => c.kind !== "never");                       // another admin was first
  await page.locator('[data-plcheck="never"] [data-plb="keep"]').click();
  await expect(msg(page)).toContainText("already dealt with");
  await expect(page.locator('[data-plcheck="never"]')).toHaveCount(0);
});

test("open places unchecked for 6 months are one item: Mark All Still Open, or Review Each", async ({ page }) => {
  const { calls } = await open(page);
  await expect(page.locator("#plStale")).toContainText("2 open places haven't been checked for 6 months");
  await page.locator('#plStale [data-plb="review"]').click();
  await expect(page.locator("[data-plstale]")).toHaveCount(2);
  await expect(page.locator(`[data-plstale="p-${paId(4)}"]`)).toContainText("Last checked: February 2026");
  await page.locator(`[data-plstale="p-${paId(4)}"] [data-plb="stillopen"]`).click();
  await expect(msg(page)).toHaveText("1 place marked as checked today.");
  expect(last(calls, "jc_admin_places_still_open").args).toEqual({ p_ids: [paId(4)] });
  await page.locator('#plStale [data-plb="allopen"]').click();
  await expect(page.locator("#plStale")).toHaveCount(0);
  expect(last(calls, "jc_admin_places_still_open").args).toEqual({ p_ids: [paId(7)] });
});

test("Mark All Still Open marks only the places its card counts: a search leaves the others alone", async ({ page }) => {
  const { b, calls } = await open(page);
  await page.locator("#plSearch").fill(b.st.places.find((p) => p.id === paId(7)).name_en);
  await expect(page.locator("#plStale")).toContainText("1 open place hasn't been checked");
  await page.locator('#plStale [data-plb="allopen"]').click();
  await expect(msg(page)).toHaveText("1 place marked as checked today.");
  expect(last(calls, "jc_admin_places_still_open").args).toEqual({ p_ids: [paId(7)] });
});

test("Show Homes: asks, says what residents will see, and the row follows", async ({ page }) => {
  const { calls } = await open(page);
  const said = [];
  let yes = false;
  page.on("dialog", (d) => { said.push(d.message()); return yes ? d.accept() : d.dismiss(); });
  await expect(page.locator("#plHomes small")).toHaveText("On: residents see the homes that have joined");
  await page.locator("#plHomes").click();
  expect(said[0]).toContain("Residents will see places only");
  expect(callsTo(calls, "jc_admin_community_homes_set")).toEqual([]);
  yes = true;
  await page.locator("#plHomes").click();
  await expect(msg(page)).toHaveText("Residents now see places only.");
  await expect(page.locator("#plHomes small")).toHaveText("Off: residents see places only");
  await page.locator("#plHomes").click();
  await expect(page.locator("#plHomes small")).toHaveText("On: residents see the homes that have joined");
  expect(callsTo(calls, "jc_admin_community_homes_set").map((c) => c.args.p_on)).toEqual([false, true]);
});

/* ---------- Import a File ---------- */
const HEAD = "ref,name_en,name_ar,group,kind,note_en,lat,lng,status,source,colour";
const CSV = "\ufeff" + [HEAD,
  's-001,"Corner Market, Renamed (sample)",سوق جديد,shops,supermarket,"Two\nlines",24.5301,54.4301,closed_now,,red',  // 2: already here
  "n-1,Reed Kiosk (sample),كشك القصب,shops,shop,,24.531,54.431,open,developer,",                                       // 3: new, a developer's
  "s-006,,,,,,,,open,,",                                                                                               // 4: already here, a developer's
  "n-2,Bad Kind (sample),,shops,castle,,,,,,",                                                                         // 5
  "n-3,Swapped (sample),,shops,shop,,54.431,24.531,,,",                                                                // 6
  "n-1,Twice (sample),,shops,shop,,,,,,",                                                                              // 7
  ",,,,,,,,,,",                                                                                                        // 8: blank
  'n-4,"=HYPERLINK(""http://x.co"",""<img src=x onerror=alert(1)>"")",,food,cafe,<script>window.hit=1</script>,,,,,', // 9: hostile
  "n-5,,بلا اسم,food,cafe,,,,,,",                                                                                      // 10
].join("\r\n");
const file = (text, name = "places.csv") => ({ name, mimeType: "text/csv", buffer: Buffer.from(text) });
async function pick(page, f) { await page.locator("#plFile").setInputFiles(f); }
async function openImport(page, b) { const s = await open(page, b); await page.locator("#plImport").click(); return s; }
const NEW3 = { ref: "n-1", name_en: "Reed Kiosk (sample)", name_ar: "كشك القصب", group: "shops", kind: "shop", lat: 24.531, lng: 54.431, status: "unconfirmed", source: "developer" };
const HOSTILE = { ref: "n-4", name_en: '=HYPERLINK("http://x.co","<img src=x onerror=alert(1)>")', note_en: "<script>window.hit=1</script>", group: "food", kind: "cafe" };

test("import: the preview says what is ready, what is refused and why; only the ready rows are sent", async ({ page }) => {
  const sent = [];
  page.on("request", (r) => sent.push(r.url() + " " + (r.postData() || "")));
  const { calls } = await openImport(page);
  await expect(page.locator("#plNoGoogle")).toContainText("Never take a pin from Google Maps");
  await pick(page, file(CSV));
  await expect(page.locator("#plReady")).toHaveText("4 rows are ready. New: 2. Already here: 2.");
  await expect(page.locator("#plRefused li .meta")).toHaveText(["Row 5", "Row 6", "Row 7", "Row 10"]);
  await expect(page.locator("#plRefused [data-why]")).toHaveText(['"castle" isn\'t a kind of Shops & Services.', "lat and lng look swapped.", "The ref n-1 is already used in row 3 of this file.", "name_en is blank."]);
  await expect(page.locator("#plExtra")).toContainText("colour");
  await expect(page.locator("#plImpMap .leaflet-marker-icon")).toHaveCount(1);          // the pin of a place already here isn't touched
  await page.locator("#plReadyRows summary").click();
  const row = (n) => page.locator(`#plReadyRows li[data-n="${n}"]`);
  await expect(row(3).locator("[data-status]")).toHaveText("Not confirmed");
  await expect(row(3)).toContainText("Marked Open in the file, saved as Not confirmed");
  await expect(row(9).locator("b")).toHaveText(HOSTILE.name_en);                         // text, not a formula, a tag or a link
  await expect(page.locator('#view img[src="x"], #view a[href*="x.co"]')).toHaveCount(0);
  expect(await page.evaluate(() => window.hit)).toBeUndefined();
  expect(sent.filter((s) => /Swapped|castle|colour/.test(s))).toEqual([]);
  await page.locator("#plImpGo").click();
  await expect(msg(page)).toHaveText("Imported. Added: 2. Updated: 2.");
  expect(callsTo(calls, "jc_admin_places_import")).toHaveLength(1);
  expect(last(calls, "jc_admin_places_import").args).toEqual({ p_rows: [{ ref: "s-001", name_en: "Corner Market, Renamed (sample)", name_ar: "سوق جديد", note_en: "Two\nlines" }, NEW3, { ref: "s-006" }, HOSTILE] });
  expect(sent.filter((s) => /Swapped|castle|colour/.test(s))).toEqual([]);               // no request carried the file
  await expect(page.locator("#plImpGo")).toHaveCount(0);
  await expect(page.locator("#plRefused li")).toHaveCount(4);                            // still there to be put right
});

test("importing again: status and pin only with the tick; a row without a status leaves it alone; nothing doubles", async ({ page }) => {
  const b = placesAdminBackend(), { calls } = await openImport(page, b);
  const again = [HEAD, "s-001,A (sample),,shops,shop,,24.5301,54.4301,closed_now,,", "s-006,B (sample),,,,,,,open,,", "n-9,C (sample),,food,cafe,,,,,,"].join("\n");
  await pick(page, file(again));
  await expect(page.locator("label:has(#plReplace)")).toContainText("This can override what residents reported");
  await page.locator("#plReplace").check();
  await expect(page.locator("#plImpMap .leaflet-marker-icon")).toHaveCount(1);
  await page.locator("#plReadyRows summary").click();
  await expect(page.locator('#plReadyRows li[data-n="3"]')).toContainText("keeps its present status");
  await expect(page.locator('#plReadyRows li[data-n="3"] [data-status]')).toHaveText("Not confirmed");
  await page.locator("#plImpGo").click();
  await expect(msg(page)).toHaveText("Imported. Added: 1. Updated: 2.");
  expect(last(calls, "jc_admin_places_import").args.p_rows).toEqual([{ ref: "s-001", name_en: "A (sample)", lat: 24.5301, lng: 54.4301, status: "closed_now" },
    { ref: "s-006", name_en: "B (sample)" }, { ref: "n-9", name_en: "C (sample)", group: "food", kind: "cafe" }]);      // no status: the server starts it Not confirmed
  await pick(page, file([HEAD, "s-001,A (sample),,,,,,,,,", "n-9,C (sample),,food,cafe,,,,,,"].join("\n")));
  await expect(page.locator("#plReady")).toHaveText("2 rows are ready. New: 0. Already here: 2.");
  await page.locator("#plReplace").check();
  await page.locator("#plImpGo").click();
  await expect(msg(page)).toHaveText("Imported. Added: 0. Updated: 2.");
  expect(last(calls, "jc_admin_places_import").args.p_rows).toEqual([{ ref: "s-001", name_en: "A (sample)" }, { ref: "n-9", name_en: "C (sample)" }]);
});

test("importing again with another source: the preview shows the status that is saved, a developer's place isn't opened by a file", async ({ page }) => {
  const b = placesAdminBackend();
  b.st.places[0].status = "closed_now";                                               // s-001: an operator's; s-006 is a developer's, Not confirmed
  const { calls } = await openImport(page, b);
  await pick(page, file(["ref,status,source", "s-006,open,site_visit", "s-001,open,developer"].join("\n")));
  await page.locator("#plReplace").check();
  await page.locator("#plReadyRows summary").click();
  const shown = [];
  for (const [n, says] of [[2, "Not confirmed"], [3, "Closed for now"]]) {
    const row = page.locator(`#plReadyRows li[data-n="${n}"]`);
    await expect(row.locator("[data-status]")).toHaveText(says);
    await expect(row.locator("[data-devnote]")).toContainText("keeps its present status");
    shown.push(await row.locator("[data-status]").getAttribute("data-status"));
  }
  await page.locator("#plImpGo").click();
  await expect(msg(page)).toHaveText("Imported. Added: 0. Updated: 2.");
  expect(last(calls, "jc_admin_places_import").args.p_rows).toEqual([{ ref: "s-006" }, { ref: "s-001" }]);
  expect(["s-006", "s-001"].map((r) => b.st.places.find((p) => p.ref === r).status)).toEqual(shown);
});

test("odd files: thousands of blank rows and columns, half characters, a coordinate that isn't a number, a surprise", async ({ page }) => {
  await openImport(page);
  const n = 20000;
  await pick(page, file("ref,name_en" + ",c".repeat(n) + "\n" + "x\n".repeat(n)));
  await expect(msg(page)).toHaveText("This file has 20000 rows. The limit is 500: split it into smaller files.");
  await pick(page, file("ref,name_en" + ",c".repeat(49) + "\nx"));
  await expect(msg(page)).toHaveText("This file has more than 50 columns. Delete those that aren't needed and choose it again.");
  const geo = (features) => file(JSON.stringify({ type: "FeatureCollection", features }), "p.geojson"), at = (c, p) => ({ type: "Feature", geometry: { type: "Point", coordinates: c }, properties: Object.assign({ name_en: "Pond (sample)", group: "parks", kind: "park" }, p) });
  await pick(page, geo([at([54.43, 24.53], Object.fromEntries(Array.from({ length: 51 }, (_, i) => ["c" + i, 1])))]));
  await expect(msg(page)).toHaveText(/more than 50 columns/);
  await pick(page, geo([at([{ toString: 1 }, 24.53]), at(["54.43", "24.53"]), at([54.43, 24.53], { name_en: "Po\ud800n\u0000d\udc00 😀" })]));
  await expect(page.locator("#plRefused [data-why]")).toHaveText(["This isn't a single point on the map.", "This isn't a single point on the map."]);
  await page.locator("#plReadyRows summary").click();
  expect(await page.locator("#plReadyRows li b").textContent()).toBe("Pond 😀");
  await page.evaluate(() => { window.plReadGeo = () => { throw new TypeError("odd"); }; });
  await pick(page, geo([at([54.43, 24.53])]));
  await expect(msg(page)).toHaveText("This file couldn't be read. Choose it again.");
});

test("a failed import says nothing changed, naming the row in the file; no answer says it can't tell", async ({ page }) => {
  const { b, calls } = await openImport(page);
  await pick(page, file(CSV));
  for (const [reply, says] of [[refuse("BAD_FIELDS", "4:note_en"), "Nothing was changed. Row 9 was refused. Check its note_en."], [refuse("TOO_MANY", "1000"), "Nothing was changed. The limit is 1,000 places."],
    [{ status: 503, body: { message: "boom" } }, /we can't tell if the rows were saved/], [{ status: 200, body: "" }, /we can't tell/]]) {
    b.st.fail.jc_admin_places_import = reply;
    await page.locator("#plImpGo").click();
    await expect(msg(page)).toHaveText(says);
    await expect(page.locator("#plReady")).toContainText("4 rows are ready");
  }
  b.st.fail = {};
  b.st.places.push(Object.assign({}, b.st.places[0], { id: paId(150), ref: "n-4", name_en: "Added meanwhile (sample)" }));   // another admin, since the preview
  const n = callsTo(calls, "jc_admin_places_import").length;
  await page.locator("#plImpGo").click();
  await expect(msg(page)).toContainText("the list of places changed meanwhile");
  await expect(page.locator("#plReady")).toContainText("New: 1. Already here: 3.");
  expect(callsTo(calls, "jc_admin_places_import")).toHaveLength(n);
});

test("files that can't be used say why; GeoJSON reads its points; a semicolon file reads too", async ({ page }) => {
  const { calls } = await openImport(page);
  const rows = (n) => [HEAD].concat(Array.from({ length: n }, (_, i) => `r-${i},Shop ${i} (sample),,shops,shop,,,,,,`)).join("\n");
  for (const [f, says] of [[file(rows(501)), "This file has 501 rows. The limit is 500: split it into smaller files."], [file('ref,name_en\n1,"open'), /never closed/], [file("a,b\n1,2"), /with name_en or ref/],
    [file("name_en,Name_EN\nx,y"), "The column name_en is in this file twice."], [file("{\"type\":\"Topology\"}", "x.geojson"), /FeatureCollection/], [file(""), "There are no places in this file."],
    [{ name: "x.csv", mimeType: "text/csv", buffer: Buffer.concat([Buffer.from("ref,name_en\n1,Caf"), Buffer.from([0xe9])]) }, /CSV UTF-8/]]) {
    await pick(page, f);
    await expect(msg(page)).toHaveText(says);
    await expect(page.locator("#plPreview")).toHaveCount(0);
  }
  await pick(page, file(rows(500)));
  await expect(page.locator("#plReady")).toContainText("500 rows are ready.");
  await pick(page, file("ref;name_en;group;kind\nk-1;Kiosk (sample);shops;shop"));
  await expect(page.locator("#plReady")).toContainText("1 row is ready.");
  const feature = (geometry, properties) => ({ type: "Feature", geometry, properties });
  await pick(page, file(JSON.stringify({ type: "FeatureCollection", features: [
    feature({ type: "Point", coordinates: [54.432, 24.532] }, { ref: "g-1", name_en: "Reed Pond (sample)", group: "parks", kind: "park", note_en: null }),
    feature({ type: "LineString", coordinates: [[54, 24], [55, 25]] }, { ref: "g-2", name_en: "Path (sample)", group: "parks", kind: "park" }),
    feature(null, { ref: "g-3", name_en: { a: 1 }, group: "parks", kind: "park" })] }), "places.geojson"));
  await expect(page.locator("#plRefused li .meta")).toHaveText(["Feature 2", "Feature 3"]);
  await page.locator("#plImpGo").click();
  await expect(msg(page)).toHaveText("Imported. Added: 1. Updated: 0.");
  expect(last(calls, "jc_admin_places_import").args.p_rows).toEqual([{ ref: "g-1", name_en: "Reed Pond (sample)", group: "parks", kind: "park", lat: 24.532, lng: 54.432 }]);
});

/* ---------- small phones: nothing is cut off, in both languages (row 11) ---------- */
const LONG = "The Neighbourhood Mangrove Boardwalk and Picnic Garden (sample)".slice(0, 60);
for (const lang of ["en", "ar"]) test(`small phones ${lang}: nothing wider than the screen on any of the screens`, async ({ page }) => {
  const places = paPlaces();
  Object.assign(places[0], { name_en: LONG, name_ar: "حديقة ممشى القرم الطويل وحدائق النزهات العائلية في الحي" });
  await open(page, placesAdminBackend({ places }), lang);
  const fits = async (what) => {
    for (const width of [320, 360, 393]) {
      await page.setViewportSize({ width, height: 700 });
      const wide = await page.evaluate(() => [...document.querySelectorAll("#view *, dialog[open] *")].filter((n) => !n.closest(".map, svg, .sr-only, option") && n.getClientRects().length)
        .filter((n) => { const r = n.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1 || (n.matches("button, .btn, .chip") && n.scrollWidth > n.clientWidth + 1); })
        .map((n) => n.tagName + "." + n.className + " " + n.textContent.slice(0, 40)));
      expect(wide, `${what} at ${width}`).toEqual([]);
    }
  };
  await page.locator('#plStale [data-plb="review"]').click();
  await fits("to check");
  await page.locator('[data-plcheck="pin"] [data-plb="both"]').first().click();
  await fits("both pins");
  await page.locator("#plBothClose").click();
  await tab(page, "all");
  await fits("all");
  await card(page, "p-" + paId(1)).locator('[data-plb="edit"]').click();
  await fits("form");
  await page.locator("#plPinOpen").click();
  await fits("pin");
  await page.locator("#plPinCancel").click();
  await page.locator("#plCancel").click();
  await page.locator("#plImport").click();
  await page.locator("#plImpWords summary").click();
  await pick(page, file(CSV + "\r\nx,ANAMETHATISASINGLEWORDFARTOOLONGTOFITONASMALLPHONEXX,,notagroupbutalongwordthatdoesnotbreak,shop,,,,,,"));
  await expect(page.locator("#plRefused li")).toHaveCount(5);
  await page.locator("#plReadyRows summary").click();
  await fits("import");
});
