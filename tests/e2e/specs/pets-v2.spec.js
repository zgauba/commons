// PV2b — Pets profile v2: breed, sex, neutered, age, size and two fill-ins on the edit form and the About tab.
// Contract: docs/plans/PV2b-contract.md (plan docs/plans/PV2-plan.md §5). The stub is petsBackend plus the v2 keys the
// live jc_pet_card sends (petsV2Backend); a save merges p_fields, so what was saved comes back on the next read.
const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;
const { stubBackend } = require("./stub");
const { signIn, petsV2Backend, PET_V40: V40, PET_MINE_HOME: MINE_HOME } = require("./backends");
const ID = (n) => "44444444-dddd-4ddd-8ddd-0000000000" + n;   // two digits: a valid uuid

test.use({ timezoneId: "Europe/London" });

const NOW = Date.parse("2026-12-14T08:00:00Z");          // 12:00 in Dubai
const lastCall = (calls, name) => calls.filter((c) => c.name === name).pop();
const BASE = { species: "dog", name: "Biscuit", description: null, wanderer: false, microchipped: false };
const BISCUIT = { id: ID(20), kind: "owned", species: "dog", name: "Biscuit", home: MINE_HOME };

async function open(page, b, opts = {}) {
  await page.clock.install({ time: opts.now || NOW });
  if (opts.lang) await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, opts.lang);
  const stub = await stubBackend(page, { rpc: b.rpc, storage: b.storage });
  await signIn(page);
  await page.goto("pets/" + (opts.q || ""));
  return stub;
}
const texts = (loc) => loc.allInnerTexts();
async function facts(page) {
  const dt = await texts(page.locator("#ptFacts dt")), dd = await texts(page.locator("#ptFacts dd"));
  return dt.map((t, i) => [t, dd[i]]);
}

test("edit form: breed suggestions, sex / neutered / age / size pills, two fill-ins; Save sends exactly the new values", async ({ page }) => {
  const b = petsV2Backend({ extra: [BISCUIT] });
  const { calls } = await open(page, b, { q: "?pet=" + ID(20) });
  await page.locator("#ptEdit").click();
  await expect(page.locator("#ptAboutH")).toHaveText("About Biscuit");
  await expect(page.locator("label:has(#ptDescIn)")).toHaveText("How to recognise them (optional)");
  // breed suggestions follow the kind of animal
  const breeds = () => page.locator("#ptBreeds option").evaluateAll((o) => o.map((x) => x.value));
  expect(await breeds()).toEqual(expect.arrayContaining(["Saluki", "Mixed"]));
  await expect(page.locator("#ptBreed")).toHaveAttribute("list", "ptBreeds");
  // the pills: exactly these, with the Cats register's values
  await expect(page.locator("#ptSex button")).toHaveText(["Female", "Male", "Not Sure"]);
  expect(await page.locator("#ptSex button").evaluateAll((x) => x.map((y) => y.dataset.v))).toEqual(["female", "male", "unknown"]);
  await expect(page.locator("#ptSter button")).toHaveText(["Yes", "No", "Not Sure"]);
  expect(await page.locator("#ptSter button").evaluateAll((x) => x.map((y) => y.dataset.v))).toEqual(["yes", "no", "unknown"]);
  await expect(page.locator("#ptSex [aria-pressed=true]")).toHaveText("Not Sure");      // nothing given yet
  await expect(page.locator("#ptAge button")).toHaveText(["I Know the Birthday", "Roughly"]);
  // size: dog and cat only, with each one's guidance; the form is never redrawn (the typed breed stays)
  await page.locator("#ptBreed").fill("Salu");
  await expect(page.locator("#ptSizeBox")).toBeVisible();
  await expect(page.locator("#ptSizeHelp")).toContainText("small under 10 kg · medium 10–25 kg · large over 25 kg");
  await expect(page.locator("#ptSterHelp")).toBeHidden();
  await page.locator('[data-sp="cat"]').click();
  await expect(page.locator("#ptSizeHelp")).toContainText("small under 3.5 kg · medium 3.5–5.5 kg · large over 5.5 kg");
  await expect(page.locator("#ptSterHelp")).toHaveText("Helps the Cats programme: a neutered cat out alone won't be trapped again.");
  expect(await breeds()).toEqual(expect.arrayContaining(["Arabian Mau", "Mixed"]));
  expect(await breeds()).not.toContain("Saluki");
  for (const sp of ["bird", "rabbit", "other"]) {
    await page.locator(`[data-sp="${sp}"]`).click();
    await expect(page.locator("#ptSizeBox")).toBeHidden();
  }
  await page.locator('[data-sp="dog"]').click();
  expect(await breeds()).toContain("Saluki");
  await expect(page.locator("#ptBreed")).toHaveValue("Salu");
  await page.locator("#ptBreed").fill("Saluki");
  await page.locator('#ptSex [data-v="male"]').click();
  await page.locator('#ptSter [data-v="yes"]').click();
  await expect(page.locator("#ptSex [aria-pressed=true]")).toHaveText("Male");
  await expect(page.locator("#ptAgeAbout")).toBeHidden();
  await page.locator('#ptAge [data-v="about"]').click();
  await expect(page.locator("#ptYrsPre")).toHaveText("About");
  await expect(page.locator("#ptYrsPost")).toHaveText("years old");
  await page.locator("#ptYears").fill("4");
  await page.locator('#ptSize [data-v="large"]').click();
  // fill-ins: exactly three prompts, two lines (no third), never the same prompt twice, 80 characters each
  await expect(page.locator('#ptQ1 option:not([value=""])')).toHaveText(["Known for…", "Favourite spot in Jubail…", "Will do anything for…"]);
  await expect(page.locator('[id^="ptQ"]')).toHaveCount(2);
  await expect(page.locator("#ptW1")).toBeDisabled();                                     // a line needs its prompt first
  await page.locator("#ptQ1").selectOption("known_for");
  await expect(page.locator('#ptQ2 option[value="known_for"]')).toBeDisabled();
  await expect(page.locator('#ptQ2 option[value="fav_spot"]')).toBeEnabled();
  const long = "Carrying a tennis ball everywhere, even to bed. ".repeat(2).slice(0, 90);
  expect(long.length).toBe(90);
  await page.locator("#ptW1").fill(long);
  await expect(page.locator("#ptW1")).toHaveValue(long.slice(0, 80));
  await expect(page.locator("#ptWn1")).toHaveText("80 / 80");
  await page.locator("#ptQ2").selectOption("fav_spot");
  await expect(page.locator('#ptQ1 option[value="fav_spot"]')).toBeDisabled();
  await page.locator("#ptW2").fill("The shady bench by the mangrove walk.");
  await expect(page.locator("#ptWn2")).toHaveText("37 / 80");
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/pv2-edit-en.png", fullPage: true });
  await page.locator("#ptSave").click();
  await expect(page.locator("#msg")).toHaveText("Saved.");
  expect(lastCall(calls, "jc_pet_save").args).toEqual({ p_pet: ID(20), p_fields: Object.assign({}, BASE, {
    breed: "Saluki", sex: "male", sterilised: "yes", birth_year: 2022, birth_month: null, birth_day: null, size: "large",
    prompts: [{ k: "known_for", t: long.slice(0, 80).trim() }, { k: "fav_spot", t: "The shady bench by the mangrove walk." }] }) });
  // reopening Edit shows them
  await page.locator("#ptEdit").click();
  await expect(page.locator("#ptBreed")).toHaveValue("Saluki");
  await expect(page.locator("#ptSex [aria-pressed=true]")).toHaveText("Male");
  await expect(page.locator("#ptSter [aria-pressed=true]")).toHaveText("Yes");
  await expect(page.locator("#ptAge [aria-pressed=true]")).toHaveText("Roughly");
  await expect(page.locator("#ptYears")).toHaveValue("4");
  await expect(page.locator("#ptSize [aria-pressed=true]")).toHaveText("Large");
  await expect(page.locator("#ptQ1")).toHaveValue("known_for");
  await expect(page.locator("#ptW1")).toHaveValue(long.slice(0, 80).trim());
  await expect(page.locator("#ptQ2")).toHaveValue("fav_spot");
  await expect(page.locator("#ptW2")).toHaveValue("The shady bench by the mangrove walk.");
  // an exact birthday: only the three birth keys change
  await page.locator('#ptAge [data-v="exact"]').click();
  await expect(page.locator("#ptAgeAbout")).toBeHidden();
  await page.locator("#ptBirth").fill("2023-06-15");
  await page.locator("#ptSave").click();
  await expect(page.locator("#msg")).toHaveText("Saved.");
  expect(lastCall(calls, "jc_pet_save").args).toEqual({ p_pet: ID(20),
    p_fields: Object.assign({}, BASE, { birth_year: 2023, birth_month: 6, birth_day: 15 }) });
  await page.locator("#ptEdit").click();
  await expect(page.locator("#ptAge [aria-pressed=true]")).toHaveText("I Know the Birthday");
  await expect(page.locator("#ptBirth")).toHaveValue("2023-06-15");
});

test("edit form: an untouched save sends only today's 5 keys; a future birthday and a wild age are refused before sending", async ({ page }) => {
  const b = petsV2Backend({ extra: [Object.assign({}, BISCUIT, { breed: "Saluki", sex: "male", sterilised: "yes", birth_year: 2022, size: "large",
    prompts: [{ k: "known_for", t: "Tennis balls" }] })] });
  const { calls } = await open(page, b, { q: "?pet=" + ID(20) });
  await page.locator("#ptEdit").click();
  await page.locator("#ptSave").click();
  await expect(page.locator("#msg")).toHaveText("Saved.");
  expect(lastCall(calls, "jc_pet_save").args).toEqual({ p_pet: ID(20), p_fields: BASE });
  await page.locator("#ptEdit").click();
  await page.locator("#ptYears").fill("45");
  await page.locator("#ptSave").click();
  await expect(page.locator("#msg")).toHaveText("Enter an age from 0 to 30 years, or leave it empty.");
  await expect(page.locator("#ptYears")).toBeFocused();
  await page.locator('#ptAge [data-v="exact"]').click();
  await page.locator("#ptBirth").fill("2026-12-20");
  await page.locator("#ptSave").click();
  await expect(page.locator("#msg")).toHaveText("The birthday can't be in the future.");
  expect(calls.filter((c) => c.name === "jc_pet_save")).toHaveLength(1);
  // a dog turned into a bird: its size goes with it (the server clears it too)
  await page.locator('#ptAge [data-v="about"]').click();
  await page.locator("#ptYears").fill("4");
  await page.locator('[data-sp="bird"]').click();
  await page.locator("#ptSave").click();
  await expect(page.locator("#msg")).toHaveText("Saved.");
  expect(lastCall(calls, "jc_pet_save").args).toEqual({ p_pet: ID(20), p_fields: Object.assign({}, BASE, { species: "bird", size: null }) });
});

test("Add: only what was given is sent", async ({ page }) => {
  const b = petsV2Backend();
  const { calls } = await open(page, b, { q: "?tab=mine" });
  await page.locator("#ptAdd").click();
  await expect(page.locator("#ptAboutH")).toHaveText("About your pet");
  await page.locator("#ptName").fill("Pepper");
  await expect(page.locator("#ptAboutH")).toHaveText("About Pepper");
  await page.locator("#ptBreed").fill("Arabian Mau");
  await page.locator('#ptSter [data-v="no"]').click();
  await page.locator("#ptSave").click();
  await expect(page.locator("#msg")).toHaveText("Pepper was added.");
  expect(lastCall(calls, "jc_pet_save").args).toEqual({ p_pet: null, p_fields: { species: "cat", name: "Pepper", description: null,
    wanderer: false, microchipped: false, breed: "Arabian Mau", sterilised: "no" } });
});

test("About tab: breed, sex · neutered, age, size and the family's words; a pet with no new data shows today's rows only", async ({ page }) => {
  const words = [{ k: "known_for", t: "Carrying a tennis ball everywhere, even to bed." }, { k: "fav_spot", t: "The shady bench by the mangrove walk." }];
  const b = petsV2Backend({ extra: [
    Object.assign({}, BISCUIT, { breed: "Saluki", sex: "male", sterilised: "yes", birth_year: 2022, size: "large", prompts: words }),
    { id: ID(21), kind: "owned", species: "cat", name: "Nala", home: V40, sex: "female", sterilised: "yes", birth_year: 2026, birth_month: 5, birth_day: 1 },
    { id: ID(22), kind: "owned", species: "cat", name: "Tiger", home: V40, sex: "unknown", sterilised: "yes" },
    { id: ID(23), kind: "owned", species: "dog", name: "Max", home: V40, sex: "male", sterilised: "no" },
    { id: ID(24), kind: "owned", species: "rabbit", name: "Hops", home: V40, sex: "female", sterilised: "no", size: "large" },
    { id: ID(25), kind: "owned", species: "dog", name: "Plain", home: V40, description: "Brown collar" },
  ] });
  await open(page, b, { q: "?pet=" + ID(20) });
  await expect(page.locator("#ptFacts dt")).toHaveText(["Breed", "Sex", "Age", "Size", "Lives at", "Microchipped"]);
  await expect(page.locator("#ptFacts dd")).toHaveText(["Saluki", "Male · Neutered", "About 4 years old", "Large", "Home 12 · Ain Al Maha", "No or not known"]);
  await expect(page.locator("h2.group", { hasText: "In their family's words" })).toBeVisible();
  await expect(page.locator("#ptWords .meta")).toHaveText(["Known for…", "Favourite spot in Jubail…"]);
  await expect(page.locator("#ptWords li > div[dir=auto]")).toHaveText(words.map((w) => w.t));
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/pv2-about-en.png", fullPage: true });
  const row = async (id, label) => {
    await page.goto("pets/?pet=" + id);
    await expect(page.locator("#ptFacts")).toBeVisible();
    return (await facts(page)).filter((f) => f[0] === label).map((f) => f[1]);
  };
  expect(await row(ID(21), "Sex")).toEqual(["Female · Spayed"]);
  expect(await row(ID(21), "Age")).toEqual(["7 months old"]);
  expect(await row(ID(22), "Sex")).toEqual(["Neutered or spayed"]);
  expect(await row(ID(23), "Sex")).toEqual(["Male · Not neutered"]);
  expect(await row(ID(24), "Sex")).toEqual(["Female · Not spayed"]);
  expect(await row(ID(24), "Size")).toEqual([]);                          // no size for a rabbit
  await page.goto("pets/?pet=" + ID(25));
  await expect(page.locator("#ptFacts dt")).toHaveText(["Lives at", "Microchipped"]);
  await expect(page.locator("#ptDesc")).toHaveText("Brown collar");
  await expect(page.locator("#ptWords")).toHaveCount(0);
  await expect(page.locator("#view")).not.toContainText("In their family's words");
});

test("Arabic mid-edit keeps every typed value; the form and About read right to left with Arabic labels", async ({ page }) => {
  const b = petsV2Backend({ extra: [BISCUIT] });
  const { calls } = await open(page, b, { q: "?pet=" + ID(20) });
  await page.locator("#ptEdit").click();
  await page.locator("#ptBreed").fill("Saluki");
  await page.locator('#ptSex [data-v="female"]').click();
  await page.locator('#ptSter [data-v="no"]').click();
  await page.locator('#ptAge [data-v="about"]').click();
  await page.locator("#ptYears").fill("3");
  await page.locator('#ptSize [data-v="small"]').click();
  await page.locator("#ptQ1").selectOption("anything_for");
  await page.locator("#ptW1").fill("Cheese");
  await page.locator("#langBtn").click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("#ptSex legend")).toHaveText("الجنس");
  await expect(page.locator("#ptSex button")).toHaveText(["أنثى", "ذكر", "غير متأكد"]);
  await expect(page.locator("label:has(#ptDescIn)")).toHaveText("كيف تتعرّف عليه (اختياري)");
  await expect(page.locator("#ptBreed")).toHaveValue("Saluki");
  await expect(page.locator("#ptSex [aria-pressed=true]")).toHaveText("أنثى");
  await expect(page.locator("#ptSter [aria-pressed=true]")).toHaveText("لا");
  await expect(page.locator("#ptAge [aria-pressed=true]")).toHaveText("تقريباً");
  await expect(page.locator("#ptYears")).toHaveValue("3");
  await expect(page.locator("#ptSize [aria-pressed=true]")).toHaveText("صغير");
  await expect(page.locator("#ptQ1")).toHaveValue("anything_for");
  await expect(page.locator("#ptW1")).toHaveValue("Cheese");
  await expect(page.locator("#ptWn1")).toHaveText("6 / 80");
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/pv2-edit-ar.png", fullPage: true });
  await page.locator("#ptSave").click();
  expect(lastCall(calls, "jc_pet_save").args).toEqual({ p_pet: ID(20), p_fields: Object.assign({}, BASE, {
    breed: "Saluki", sex: "female", sterilised: "no", birth_year: 2023, birth_month: null, birth_day: null, size: "small",
    prompts: [{ k: "anything_for", t: "Cheese" }] }) });
  await expect(page.locator("#ptFacts dt")).toHaveText(["السلالة", "الجنس", "العمر", "الحجم", "يعيش في", "شريحة تعريف"]);
  await expect(page.locator("#ptFacts dd").nth(1)).toHaveText("أنثى · غير معقّمة");
  await expect(page.locator("#ptWords .meta")).toHaveText(["يفعل أي شيء من أجل…"]);
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/pv2-about-ar.png", fullPage: true });
});

test("axe: the filled edit form and the About tab have no violations", async ({ page }) => {
  const b = petsV2Backend({ extra: [Object.assign({}, BISCUIT, { breed: "Saluki", sex: "male", sterilised: "yes", birth_year: 2022, size: "large",
    prompts: [{ k: "known_for", t: "Tennis balls" }] })] });
  await open(page, b, { q: "?pet=" + ID(20) });
  const scan = async () => (await new AxeBuilder({ page }).disableRules(["region"]).analyze()).violations.map((v) => v.id + ": " + v.nodes.map((n) => n.target).join(" | "));
  await expect(page.locator("#ptWords")).toBeVisible();
  expect(await scan()).toEqual([]);
  await page.locator("#ptEdit").click();
  await expect(page.locator("#ptW1")).toHaveValue("Tennis balls");
  expect(await scan()).toEqual([]);
});

test("a mistaken age pill keeps the saved age; un-pressing clears it; cleared breed / fill-ins send null / []; typed text stays text", async ({ page }) => {
  const evil = '<img src=x onerror="window.__xss=1">';
  const b = petsV2Backend({ extra: [Object.assign({}, BISCUIT, { breed: evil, birth_year: 2022, size: "large", prompts: [{ k: "known_for", t: evil }] })] });
  const { calls } = await open(page, b, { q: "?pet=" + ID(20) });
  await expect(page.locator("#ptFacts dd").first()).toHaveText(evil);
  await expect(page.locator("#ptWords li > div[dir=auto]")).toHaveText([evil]);
  await page.locator("#ptEdit").click();
  await expect(page.locator("#ptBreed")).toHaveValue(evil);
  await expect(page.locator("#ptW1")).toHaveValue(evil);
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
  // the fill-in's name says which prompt it answers
  await expect(page.locator("#ptW1")).toHaveAccessibleName("First line Known for…");
  // a tap on the other age pill with nothing typed: the saved age stays (nothing sent)
  await page.locator('#ptAge [data-v="exact"]').click();
  await page.locator("#ptSave").click();
  await expect(page.locator("#msg")).toHaveText("Saved.");
  expect(lastCall(calls, "jc_pet_save").args).toEqual({ p_pet: ID(20), p_fields: BASE });
  // un-pressing Roughly clears the age; un-pressing Large clears the size; emptied breed and fill-in go as null / []
  await page.locator("#ptEdit").click();
  await page.locator('#ptAge [data-v="about"]').click();
  await expect(page.locator("#ptAge [aria-pressed=true]")).toHaveCount(0);
  await expect(page.locator("#ptAgeAbout")).toBeHidden();
  await page.locator('#ptSize [data-v="large"]').click();
  await expect(page.locator("#ptSize [aria-pressed=true]")).toHaveCount(0);
  await page.locator("#ptBreed").fill("  ");
  await page.locator("#ptQ1").selectOption("");
  await expect(page.locator("#ptW1")).toBeDisabled();
  await expect(page.locator("#ptW1")).toHaveValue("");
  await page.locator("#ptSave").click();
  await expect(page.locator("#msg")).toHaveText("Saved.");
  expect(lastCall(calls, "jc_pet_save").args).toEqual({ p_pet: ID(20), p_fields: Object.assign({}, BASE,
    { breed: null, size: null, birth_year: null, birth_month: null, birth_day: null, prompts: [] }) });
  await expect(page.locator("#ptFacts dt")).toHaveText(["Lives at", "Microchipped"]);
  // a birthday before 1990 is refused before sending
  await page.locator("#ptEdit").click();
  await page.locator('#ptAge [data-v="exact"]').click();
  await page.locator("#ptBirth").fill("1985-01-01");
  await page.locator("#ptSave").click();
  await expect(page.locator("#msg")).toHaveText("Enter a birthday from 1990 to today.");
  expect(calls.filter((c) => c.name === "jc_pet_save")).toHaveLength(2);
});

test("age is counted where the community lives: on 31 Dec 21:00 UTC it is already 2027 in Dubai", async ({ page }) => {
  const b = petsV2Backend({ extra: [Object.assign({}, BISCUIT, { birth_year: 2023 }),
    { id: ID(21), kind: "owned", species: "cat", name: "Nala", home: V40, birth_year: 2026, birth_month: 12, birth_day: 1 },
    { id: ID(22), kind: "owned", species: "cat", name: "Oldie", home: V40, birth_year: 2014 }] });
  await open(page, b, { q: "?pet=" + ID(20), now: Date.parse("2026-12-31T21:00:00Z") });   // London: 31 Dec 2026; Dubai: 1 Jan 2027
  await expect(page.locator("#ptFacts dd").first()).toHaveText("About 4 years old");
  await page.locator("#ptEdit").click();
  await expect(page.locator("#ptYears")).toHaveValue("4");                                  // the form counts the same way
  await page.goto("pets/?pet=" + ID(21));
  await expect(page.locator("#ptFacts dd").first()).toHaveText("1 month old");
  await page.goto("pets/?pet=" + ID(22));
  await expect(page.locator("#ptFacts dd").first()).toHaveText("About 13 years old");
  await page.locator("#langBtn").click();
  await expect(page.locator("#ptFacts dd").first()).toHaveText("حوالي 13 سنة");      // 11+: the singular noun
});
