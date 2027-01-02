// LGL (docs/plans/LGL-contract.md rows 1–2): every screen with a photo picker carries the one shared sentence about
// people, house numbers and car plates (leg_photo_rule), before a photo is picked, while it is made smaller and after,
// and still says what it said before (who sees the photo, how many, location data removed).
// SHOT_DIR=<folder> also saves each photo box at 320 and 375 px (row 3).
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");
const { stubBackend, ok, CONFIG, MEMBER } = require("./stub");
const { signIn, petsBackend } = require("./backends");
const { marketBackend, MK_NOW } = require("./market-backend");
const { ROOT, loadHelp } = require("./strings-load");

const RULE = {
  en: "No children's names or faces, and no one else without their consent. Keep house numbers and car plates out.",
  ar: "لا تُظهر أسماء الأطفال أو وجوههم، ولا أي شخص آخر دون موافقته. أبقِ أرقام المنازل ولوحات السيارات خارج الصورة.",
};
const CAT = "dddddddd-0000-4000-8000-0000000000a1", AREA = "aaaaaaaa-0000-4000-8000-0000000000a1";

function catsRpc() {
  const reg = { can_edit: true, cats: [{ id: CAT, code: "C-001", name: "Caramel", sex: "unknown", life_stage: "adult", coat: null,
    confirmed: true, story: null, status: "community", ear_tip: "unclear", sterilised: "unknown", area: "Souk", photos: [], old_id: null,
    area_id: AREA, station_id: null, status_on: null, status_source: null, ear_side: null, sterilised_source: null, tnvr: "none",
    tnvr_on: null, tnvr_place: null, own_photos: [], merged_into: null, merged_at: null, merged_from: [], status_log: [] }] };
  return {
    jc_config_get: () => ok(Object.assign({}, CONFIG, { modules: Object.assign({}, CONFIG.modules, { cats: { enabled: true } }) })),
    jc_me_get: () => ok(Object.assign({}, MEMBER, { admin_scopes: ["cats"] })),
    jc_cat_places: () => ok({ areas: [{ id: AREA, name: "Souk" }], stations: [] }),
    jc_cat_programme: () => ok({ can_edit: true, areas: [{ id: AREA, name: "Souk", archived: false, stations: 0 }], stations: [], people: [] }),
    jc_cats_public: () => ok({ cats: reg.cats }),
    jc_cat_register: () => ok(reg),
    jc_stray_reports_mine: () => ok([]),
    jc_cat_photo_begin: (a) => ok({ bucket: "pet-photos", path: "e2e/c/" + a.p_cat + "/new.jpg", expires_in_seconds: 900 }),
    jc_cat_photo_commit: () => { reg.cats[0].own_photos = ["e2e/c/" + CAT + "/new.jpg"]; return ok(reg); },
  };
}
const market = () => ({ rpc: marketBackend({ borrow: true }).rpc, now: MK_NOW });

// help: the picker's own status line, "One moment…" while the photo shrinks; keeps: words that must stay on the screen;
// done: what shows once the photo is in; whole: a line whose full text is fixed, so an old photo rule can't come back beside the new one
const MK_HELP = ["#mkPhotoHelp", { en: "Photos are made smaller on your phone and their location data removed before they're sent.",
  ar: "تُصغَّر الصور على هاتفك وتُزال بيانات موقعها قبل إرسالها." }];
const SCREENS = [
  { name: "pets", file: "pets/pets.js", url: "pets/?tab=mine", taps: ["#ptAdd"], stub: () => petsBackend(),
    box: "#ptPhotoBox", input: "#ptPhotoIn", help: "#ptPhotoHelp", done: "#ptPhotoNew",
    whole: ["#ptPhotoWho", { en: "Neighbours in your community can see this photo.", ar: "يمكن لجيرانك في مجتمعك رؤية هذه الصورة." }],
    keeps: { en: ["Neighbours in your community can see this photo."], ar: ["يمكن لجيرانك في مجتمعك رؤية هذه الصورة."] } },
  { name: "cat-editor", file: "cats/cats.js", url: "cats/", taps: [`[data-cat="${CAT}"]`, "#caEditCat"], stub: () => ({ rpc: catsRpc() }),
    box: "#caPhotoBox", input: "#caPhotoIn", help: "#caPhotoHelp", done: ".caPhotoEd",
    keeps: { en: ["Up to 4 photos", "Residents of the community see them."], ar: ["حتى 4 صور", "يراها سكان المجتمع."] } },
  { name: "cat-report", file: "cats/report.js", url: "cats/", taps: ["#rpOpen"], stub: () => ({ rpc: catsRpc() }),
    box: "#rpPhotoBox", input: "#rpPhotoIn", help: "#rpPhotoHelp", done: "#rpPhotoNew",
    keeps: { en: ["Only you, the Cats coordinators, community admins and"], ar: ["لا يراها إلا أنت ومنسّقو القطط"] } },
  { name: "marketplace", file: "marketplace/marketplace.js", url: "marketplace/", taps: ["#mkPost", "#mkKind-sale"], stub: market,
    box: "#mkPhotoBox", input: "#mkPhotoIn", help: "#mkPhotoHelp", done: ".mkphoto img", whole: MK_HELP,
    keeps: { en: ["their location data removed before they're sent."], ar: ["وتُزال بيانات موقعها قبل إرسالها."] } },
  { name: "borrow", file: "marketplace/marketplace.js", url: "marketplace/?tab=borrow", taps: ["#mkPost", "#mkKind-borrow"], stub: market,
    box: "#mkPhotoBox", input: "#mkPhotoIn", help: "#mkPhotoHelp", done: ".mkphoto img", whole: MK_HELP,
    keeps: { en: ["their location data removed before they're sent."], ar: ["وتُزال بيانات موقعها قبل إرسالها."] } },
];

async function jpeg(page) {
  const b64 = await page.evaluate(() => {
    const c = document.createElement("canvas"); c.width = 800; c.height = 600;
    const g = c.getContext("2d"); g.fillStyle = "#c58b4b"; g.fillRect(0, 0, 800, 600);
    return c.toDataURL("image/jpeg", 0.9).split(",")[1];
  });
  return { name: "IMG_1.jpg", mimeType: "image/jpeg", buffer: Buffer.from(b64, "base64") };
}
async function shots(page, s, lang) {
  if (!process.env.SHOT_DIR) return;
  for (const width of [320, 375]) {
    await page.setViewportSize({ width, height: 800 });
    // the photo box and the start of what sits above and below it
    const r = await page.locator(s.box).evaluate((n) => { const b = n.getBoundingClientRect(); return { y: b.top + window.scrollY, h: b.height }; });
    await page.screenshot({ path: path.join(process.env.SHOT_DIR, `${s.name}-${lang}-${width}.png`), fullPage: true, style: "#tabbar{visibility:hidden}",
      clip: { x: 0, y: Math.max(0, r.y - 50), width, height: r.h + 130 } });
  }
}

for (const s of SCREENS) for (const lang of ["en", "ar"]) {
  test(`LGL: ${s.name} (${lang}): the shared photo sentence, before, while and after a photo is picked`, async ({ page }) => {
    const b = s.stub();
    if (b.now) await page.clock.install({ time: b.now });
    await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);
    await stubBackend(page, { rpc: b.rpc, storage: b.storage });
    await signIn(page);
    await page.goto(s.url);
    for (const sel of s.taps) await page.locator(sel).first().click();
    await expect(page.locator(s.input)).toBeAttached();
    await shots(page, s, lang);

    const box = page.locator(s.box), rule = box.getByText(RULE[lang], { exact: true });
    const says = async () => {
      await expect(rule).toHaveCount(1);
      await expect(rule).toBeVisible();
    };
    await says();
    for (const t of s.keeps[lang]) await expect(box).toContainText(t);
    if (s.whole) await expect(page.locator(s.whole[0])).toHaveText(s.whole[1][lang]);

    const before = await page.locator(s.help).textContent();
    await page.evaluate(() => {                                                 // hold the shrink until the test lets it go
      const real = window.jcPetPhotoShrink;
      const gate = new Promise((go) => { window.__go = go; });
      window.jcPetPhotoShrink = (f) => gate.then(() => real(f));
    });
    await page.locator(s.input).setInputFiles(await jpeg(page));
    await expect(page.locator(s.help)).not.toHaveText(before);
    await says();

    await page.evaluate(() => window.__go());
    await expect(page.locator(s.done)).toBeVisible();
    await says();
    for (const t of s.keeps[lang]) await expect(box).toContainText(t);
  });
}

// not a photo: Organizer Tools reads a list of places from a spreadsheet file (CMP-d). Only this exact picker is let off
const LIST_FILE = '<input type="file" id="plFile" class="sr-only" accept=".csv,.geojson,.json,text/csv,application/geo+json"';
test("LGL: every photo picker in the app is one of the screens above", { tag: "@nobrowser" }, () => {
  const found = [];
  (function walk(dir) {
    for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, f.name);
      if (f.isDirectory()) walk(p);
      else if (/\.(js|html)$/.test(f.name)) {
        const src = fs.readFileSync(p, "utf8").replaceAll(LIST_FILE, "");
        const n = (src.match(/\btype\\?["']?\s*[=,:]\s*\\?["']?file\b/g) || []).length;
        for (let i = 0; i < n; i++) found.push(path.relative(ROOT, p));
      }
    }
  })(ROOT);
  expect(found.sort()).toEqual([...new Set(SCREENS.map((s) => s.file))].sort());
});

test("LGL: Help says the same sentence where it covers photos (Marketplace)", { tag: "@nobrowser" }, () => {
  const { text } = loadHelp();
  for (const lang of ["en", "ar"]) expect(JSON.stringify(text.marketplace[lang]), lang).toContain(RULE[lang]);
});
