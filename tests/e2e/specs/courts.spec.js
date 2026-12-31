// R4c — residents book a court (server S3 + R4a). Plan: docs/plans/R4c-residents-book.md.
// The phone runs in London; the community is Asia/Dubai (+4). PRIVACY: another home's Private booking arrives with
// no home from the server, and the page must show exactly "Booked" for it.
const { test, expect } = require("@playwright/test");
const AxeBuilder = require("./axe").AxeBuilder;
const { stubBackend, ok, raise, CONFIG, MEMBER, MEMBER_NO_HOME } = require("./stub");
const { settle } = require("./settle");
const { signIn, tapWhenStill } = require("./backends");

const { goLight } = require("./theme-fixtures");
test.use({ timezoneId: "Europe/London" });

const lastCall = (calls, name) => calls.filter((c) => c.name === name).pop();
const at = (day, h) => new Date(Date.parse(day + "T00:00:00Z") + (h - 4) * 3600e3).toISOString();
const D = "2026-11-10";
const T_MORNING = Date.parse("2026-11-10T06:30:00Z");   // 10:30 in Dubai
const T_NIGHT = Date.parse("2026-11-09T22:30:00Z");     // 02:30 on the 10th in Dubai; the 9th in London
const C1 = "11111111-aaaa-4aaa-8aaa-000000000001";
const C2 = "11111111-aaaa-4aaa-8aaa-000000000002";
const COURT = (o) => Object.assign({ id: C1, kind: "tennis", name_en: "Court 1", name_ar: "ملعب ١", location_note: "By the beach park",
  lat: 24.5301, lng: 54.4312, open_time: "07:00:00", close_time: "22:00:00", slot_minutes: 60, window_days: 7, walk_on: false }, o);
const V40 = { village: "seef-al-jubail", type: "villa", building: null, number: "40" };

function backend(opts = {}) {
  const now = opts.now || T_MORNING;
  const st = {
    enabled: opts.enabled !== false,
    me: opts.me || MEMBER,
    courts: opts.courts || [COURT(), COURT({ id: C2, name_en: "Hoops", name_ar: null, kind: "basketball", walk_on: true, lat: null, lng: null, location_note: null })],
    // other homes' bookings: { starts, home | null (private / hidden), court }
    others: (opts.others || []).map((x) => Object.assign({ court: C1 }, x)),
    blocks: (opts.blocks || []).map((x) => Object.assign({ court: C1 }, x)),
    past: opts.past || [], pastError: opts.pastError || null,
    mine: (opts.mine || []).map((x) => Object.assign({ court: C1, status: "booked", is_private: false, cancel_reason: null }, x)),
  };
  let n = 0;
  const myList = () => st.mine.filter((b) => b.status === "booked" || b.cancel_reason).map((b) => ({
    id: b.id, facility_id: b.court, facility: "Court 1", facility_ar: "ملعب ١", starts_at: b.starts,
    ends_at: new Date(Date.parse(b.starts) + 3600e3).toISOString(), status: b.status, is_private: b.is_private, cancel_reason: b.cancel_reason }));
  const day = (court, date) => {
    const out = [];
    for (let h = 7; h < 22; h++) {
      const s = at(date, h), e = at(date, h + 1);
      const bl = st.blocks.find((x) => x.court === court && x.starts < e && x.ends > s);
      const m = st.mine.find((x) => x.court === court && x.starts === s && x.status === "booked");
      const o = st.others.find((x) => x.court === court && x.starts === s);
      out.push({ starts_at: s, ends_at: e,
        state: bl ? "blocked" : m ? "mine" : o ? "booked" : Date.parse(s) <= now ? "past" : "free",
        booking_id: m ? m.id : null, home: o && !bl ? o.home : null, is_private: m ? m.is_private : null,
        block_id: null, block_reason: bl ? bl.reason : null });
    }
    return out;
  };
  const off = () => (st.enabled ? null : raise("MODULE_OFF"));
  const rpc = {
    jc_config_get: () => ok(Object.assign({}, CONFIG, { tz: "Asia/Dubai",
      modules: { events: { enabled: false }, bookings: { enabled: st.enabled }, pets: { enabled: false } } })),
    jc_me_get: (a, c) => (c.signedIn ? ok(st.me) : raise("NOT_SIGNED_IN")),
    jc_facilities_list: () => off() || ok(st.courts.map((c) => Object.assign({}, c))),
    jc_my_bookings: () => off() || ok(st.me.home ? myList() : []),
    jc_my_bookings_past: () => off() || (st.pastError ? raise(st.pastError) : ok(st.me.home ? st.past : [])),
    jc_facility_day: (a) => {
      if (off()) return off();
      if (!st.me.home) return raise("NO_HOME");
      const c = st.courts.find((x) => x.id === a.p_facility);
      if (!c) return raise("NOT_FOUND");
      if (c.walk_on) return raise("WALK_ON");
      if (opts.dayError) return raise(opts.dayError);
      return ok({ facility_id: a.p_facility, date: a.p_date, slots: day(a.p_facility, a.p_date) });
    },
    jc_booking_book: (a) => {
      if (opts.bookError) return raise(opts.bookError);
      if (typeof a.p_private !== "boolean") return raise("BAD_FIELDS");
      n += 1;
      st.mine.push({ id: "new-" + n, court: a.p_facility, starts: a.p_starts, status: "booked", is_private: a.p_private, cancel_reason: null });
      const date = new Date(Date.parse(a.p_starts) + 4 * 3600e3).toISOString().slice(0, 10);
      return ok({ booking_id: "new-" + n, starts_at: a.p_starts, ends_at: new Date(Date.parse(a.p_starts) + 3600e3).toISOString(),
                  day: day(a.p_facility, date) });
    },
    jc_booking_cancel: (a) => {
      const b = st.mine.find((x) => x.id === a.p_booking && x.status === "booked");
      if (!b) return raise("NOT_FOUND");
      b.status = "cancelled";
      return ok(myList());
    },
    jc_booking_privacy_set: (a) => {
      const b = st.mine.find((x) => x.id === a.p_booking && x.status === "booked");
      if (!b) return raise("NOT_FOUND");
      b.is_private = a.p_private;
      return ok(myList());
    },
  };
  return { st, rpc };
}

async function open(page, b, opts = {}) {
  await page.clock.install({ time: opts.now || T_MORNING });
  if (opts.lang) await page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, opts.lang);
  const stub = await stubBackend(page, { rpc: b.rpc });
  await signIn(page);
  await page.goto("bookings/" + (opts.q || ""));
  return stub;
}
const row = (page, h) => page.locator("#bkSlots li, #bkOver li", { has: page.locator(".time", { hasText: String(h).padStart(2, "0") + ":00–" }) });

// RB3-d (Q4): the short notice, never dismissed; Why? opens Zeeshan's full wording, by tap or keyboard
const NOTICE = {
  en: ["Community management's bookings always come first. Why?", "Commons handles neighbour bookings until community management launches its own app. It's separate from booking by phone with community management, and their bookings always come first."],
  ar: ["حجوزات إدارة المجتمع تأتي دائمًا أولًا. لماذا؟", "يدير كومنز حجوزات الجيران إلى أن تطلق إدارة المجتمع تطبيقها الخاص. وهو منفصل عن الحجز هاتفيًا مع إدارة المجتمع، وحجوزاتها تأتي دائمًا أولًا."] };
async function noticeWorks(page, lang) {
  const line = page.locator("#bkWhy"), full = page.locator("#bkPrecedence .help");
  await expect(line).toHaveText(NOTICE[lang][0]);
  expect(await line.evaluate((s) => { const c = getComputedStyle(s), u = getComputedStyle(s.querySelector("u")); return [c.fontWeight, u.fontWeight, c.color === u.color]; }), "a quiet line; only Why? stands out").toEqual(["400", "700", false]);
  await expect(page.locator("#bkPrecedence button, #bkPrecedence a")).toHaveCount(0);          // nothing dismisses it
  await expect(full).toBeHidden();
  expect((await line.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await line.click();
  await expect(full).toBeVisible();
  await expect(full).toHaveText(NOTICE[lang][1]);
  await line.press("Enter");
  await expect(full).toBeHidden();
}

// Find Me pans the map, and a tap by screen position can land where the pin was, or on a button / the tab bar
// now over it (CI WebKit flakes). Wait until the pin stops moving, then send the tap to the pin itself, once
// (a second tap closes the popup again).
// tapWhenStill: shared, in backends.js

test("tabs List · Map · My Bookings (List first); the precedence line; courts with hours; walk-on has no times", async ({ page }) => {
  const b = backend({ mine: [{ id: "m1", starts: at("2026-11-11", 18) }],
    others: [], blocks: [] });
  await open(page, b);
  await expect(page.locator("#bkCourts")).toBeVisible();   // loaded: the notice is drawn again when the courts arrive
  await noticeWorks(page, "en");
  await expect(page.locator('[role="tab"]')).toHaveText(["List", "Map", "My Bookings"]);
  await expect(page.locator("#bktab-list")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#bkmap")).toHaveCount(0);
  await expect(page.locator("#bkMine")).toHaveCount(0);
  const c1 = page.locator(`[data-court="${C1}"]`);
  await expect(c1).toContainText("Tennis · ⁦07:00–22:00⁩");
  await expect(c1).toContainText("By the beach park");
  await expect(c1.locator(".bkwhere")).toHaveText("≈ 100 m · Whole community · By the beach park");
  await expect(c1.locator("[data-open]")).toHaveText("Times");
  await expect(c1.locator("[data-open]")).toHaveAccessibleName("Times: Court 1");
  expect((await c1.locator("[data-open]").boundingBox()).height).toBeGreaterThanOrEqual(44);
  const c2 = page.locator(`[data-court="${C2}"]`);
  await expect(c2).toContainText("Walk-on: no booking needed.");
  await expect(c2.locator("[data-open]")).toHaveCount(0);
  await expect(c2.locator(".bkwhere")).toHaveText("Whole community");                  // no distance, no note: no stray dot
  await c2.click();                                                                    // a walk-on card opens nothing
  await expect(page.locator("#bkCourts")).toBeVisible();
  await c1.click({ position: { x: 30, y: 24 } });                                                   // a tap on the name opens the day, as Times does
  await expect(page.locator("h1")).toHaveText("Court 1");
  await expect(page.locator("#bkSlots")).toBeVisible();
  await page.locator("#jcBackBtn").click();
  await page.locator("#bktab-map").click();
  await noticeWorks(page, "en");
  await page.locator("#bktab-mine").click();
  await noticeWorks(page, "en");
  await expect(page.locator("#bkMine li")).toHaveCount(1);
  await expect(page.locator("#bkMine li")).toContainText("Court 1");
  await expect(page.locator("#bkMine li")).toContainText("Wed 11 Nov · ⁦18:00–19:00⁩");
  expect(page.url()).toContain("?tab=mine");
  await expect(page.locator('#tabbar a[data-tab="bookings"]')).toHaveAttribute("aria-current", "page");
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/bk-list.png", fullPage: true });
});

// DNB: someone using voice control says what they see, so a day's name starts with exactly that ("Mon 28" → "Mon 28 December")
async function daysSayWhatTheyShow(page) {
  const days = await page.locator("#bkDays button").evaluateAll((ns) => ns.map((n) => [n.innerText.replace(/\s+/g, " ").trim(), n.getAttribute("aria-label")]));
  expect(days).toHaveLength(7);
  for (const [shown, name] of days) expect(name.startsWith(shown + " "), `"${shown}" is announced "${name}"`).toBe(true);
}
test("a court's day: today in community time (phone still on yesterday), the window's days, times on the community clock", async ({ page }) => {
  const b = backend({ now: T_NIGHT });
  const { calls } = await open(page, b, { now: T_NIGHT });
  await page.locator(`[data-open="${C1}"]`).click();
  await expect(page.locator("#bkSlots")).toBeVisible();
  expect(lastCall(calls, "jc_facility_day").args).toEqual({ p_facility: C1, p_date: D });
  await expect(page.locator("#bkDays button")).toHaveCount(7);
  await expect(page.locator("#bkDays button").first()).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#bkDays button").first()).toHaveAttribute("aria-label", "Tue 10 November");
  await daysSayWhatTheyShow(page);
  await expect(page.locator("#bkDays button").last()).toHaveAttribute("data-day", "2026-11-16");
  await expect(page.locator("#bkSlots .time").first()).toHaveText("⁦07:00–08:00⁩");
  await expect(page.locator("#bkEarly")).toHaveCount(0);                              // nothing over yet: no fold line
  await page.locator('[data-day="2026-11-12"]').click();
  await expect.poll(() => lastCall(calls, "jc_facility_day").args.p_date).toBe("2026-11-12");
  await expect(page.locator('[data-day="2026-11-12"]')).toHaveAttribute("aria-pressed", "true");
  expect(page.url()).toContain("?court=" + C1);
});

test("privacy: another home shows its label only when the server sends it; a Private one is exactly \"Booked\"", async ({ page }) => {
  const b = backend({ others: [{ starts: at(D, 14), home: V40 }, { starts: at(D, 15), home: null }],
    blocks: [{ starts: at(D, 18), ends: at(D, 20), reason: "Court blocked: Maintenance" }] });
  await open(page, b, { q: "?court=" + C1 });
  await expect(row(page, 14)).toContainText("Villa 40 · Seef Al Jubail");
  await expect(row(page, 15).locator(".chip")).toHaveText("Booked");
  expect((await row(page, 15).innerText()).replace(/\s+/g, " ").trim()).toBe("⁦15:00–16:00⁩ Booked");
  await expect(row(page, 15).locator("button")).toHaveCount(0);
  await expect(row(page, 18)).toContainText("Unavailable");
  await expect(row(page, 18)).toContainText("Court blocked: Maintenance");
  await expect(row(page, 9)).toContainText("Over");
  await expect(row(page, 9).locator("button")).toHaveCount(0);
  await expect(row(page, 12).locator("[data-bkbook]")).toHaveText("Book");
});

test("book: the sheet says others see the home; p_private is sent false, then true; the day redraws from the answer", async ({ page }) => {
  const b = backend();
  const { calls } = await open(page, b, { q: "?court=" + C1 });
  await row(page, 12).locator("[data-bkbook]").click();
  await expect(page.locator("#bkSheet")).toContainText("Book Court 1, Tue 10 Nov 12:00–13:00?");
  await expect(page.locator("#bkSheet")).toContainText("Other residents will see your home on this booking unless you tick Private.");
  await expect(page.locator("#bkSheet")).toContainText("Each home can book 1 slot a day and hold 2 upcoming bookings.");
  await expect(page.locator("#bkPrivate")).not.toBeChecked();
  if (process.env.SHOT_DIR) { await page.locator("#bkSheet").scrollIntoViewIfNeeded(); await page.screenshot({ path: process.env.SHOT_DIR + "/bk-sheet.png" }); }
  await page.locator("#bkGo").click();
  await expect(page.locator("#msg")).toHaveText("Booked. Other residents see your home on it.");
  expect(lastCall(calls, "jc_booking_book").args).toEqual({ p_facility: C1, p_starts: at(D, 12), p_private: false });
  await expect(row(page, 12)).toContainText("Your booking");
  await expect(row(page, 12).locator("[data-bkcancel]")).toHaveCount(1);
  await row(page, 16).locator("[data-bkbook]").click();
  await page.locator("#bkPrivate").check();
  await page.locator("#bkGo").click();
  await expect(page.locator("#msg")).toHaveText("Booked, privately: others see just \"Booked\".");
  expect(lastCall(calls, "jc_booking_book").args).toEqual({ p_facility: C1, p_starts: at(D, 16), p_private: true });
  await expect(row(page, 16).locator(".chip")).toHaveText(["Your booking", "Private"]);
});

for (const [code, text, reread] of [
  ["SLOT_TAKEN", "Someone just booked that time. This is the day as it is now.", true],
  ["SLOT_BLOCKED", "The organizers just closed that time. This is the day as it is now.", true],
  ["QUOTA_REACHED", "Your home has already booked its slots for that day.", false],
  ["ACTIVE_CAP_REACHED", "Your home already holds the most upcoming bookings allowed. Cancel one, or book again after it's played.", false],
]) {
  test(`a refused booking is explained: ${code}${reread ? " (the day is re-read)" : ""}`, async ({ page }) => {
    const b = backend({ bookError: code });
    const { calls } = await open(page, b, { q: "?court=" + C1 });
    await expect(page.locator("#bkSlots")).toBeVisible();
    const days = calls.filter((c) => c.name === "jc_facility_day").length;
    await row(page, 12).locator("[data-bkbook]").click();
    await page.locator("#bkGo").click();
    await expect(page.locator("#msg")).toHaveText(text);
    expect(calls.filter((c) => c.name === "jc_facility_day").length).toBe(days + (reread ? 1 : 0));
    await expect(page.locator("#bkGo")).toHaveCount(reread ? 0 : 1);                 // a refusal that keeps the sheet lets them try again
    if (!reread) await expect(page.locator("#bkGo")).toBeEnabled();
  });
}

test("cancel from My bookings and from the day; a booking already gone says so", async ({ page }) => {
  const b = backend({ mine: [{ id: "m1", starts: at(D, 18) }, { id: "m2", starts: at("2026-11-11", 9) }] });
  const { calls } = await open(page, b, { q: "?tab=mine" });
  page.once("dialog", (d) => d.dismiss());
  await page.locator('#bkMine [data-bkcancel="m2"]').click();
  expect(calls.some((c) => c.name === "jc_booking_cancel")).toBe(false);
  page.once("dialog", (d) => d.accept());
  await page.locator('#bkMine [data-bkcancel="m2"]').click();
  await expect(page.locator("#msg")).toHaveText("Cancelled.");
  expect(lastCall(calls, "jc_booking_cancel").args).toEqual({ p_booking: "m2" });
  await expect(page.locator("#bkMine li")).toHaveCount(1);
  await page.locator("#bktab-list").click();
  await page.locator(`[data-open="${C1}"]`).click();
  await expect(row(page, 18)).toContainText("Your booking");
  b.st.mine[0].status = "cancelled";                                               // gone in the meantime
  page.once("dialog", (d) => d.accept());
  await row(page, 18).locator("[data-bkcancel]").click();
  await expect(page.locator("#msg")).toHaveText("That booking has already started or was cancelled.");
  await expect(row(page, 18)).toContainText("Free");
});

test("the Private switch on My bookings sends the choice; an organizer cancel shows its reason", async ({ page }) => {
  const b = backend({ mine: [{ id: "m1", starts: at(D, 18) },
    { id: "m3", starts: at("2026-11-12", 9), status: "cancelled", cancel_reason: "Court blocked: Resurfacing" }] });
  const { calls } = await open(page, b, { q: "?tab=mine" });
  await expect(page.locator('#bkMine li[data-bk="m3"]')).toContainText("Cancelled by the organizers. Time blocked: Resurfacing")   // an old-format row, worded the new way;
  await expect(page.locator('#bkMine li[data-bk="m3"] button, #bkMine li[data-bk="m3"] input')).toHaveCount(0);
  // UI review #5: Past's cancelled card (muted, a "Cancelled" chip), not an amber outline of its own
  const m3 = page.locator('#bkMine li[data-bk="m3"]');
  await expect(m3).toHaveClass(/slot-past/);
  await expect(m3.locator(".slotchip")).toHaveText("Cancelled");
  expect(await m3.evaluate((n) => getComputedStyle(n).borderTopColor)).not.toBe("rgb(242, 179, 60)");
  await page.locator('[data-bkpriv="m1"]').check();
  await expect(page.locator("#msg")).toHaveText("Now private: others see just \"Booked\".");
  expect(lastCall(calls, "jc_booking_privacy_set").args).toEqual({ p_booking: "m1", p_private: true });
  await expect(page.locator('#bkMine li[data-bk="m1"] .chip')).toHaveText("Private");
  await page.locator('[data-bkpriv="m1"]').uncheck();
  await expect(page.locator("#msg")).toHaveText("Others now see your home on this booking.");
  expect(lastCall(calls, "jc_booking_privacy_set").args).toEqual({ p_booking: "m1", p_private: false });
});

test("UI review #2: a free slot is one row (time, Free, Book); Book outlined green, 44 px; the notice on the court page", async ({ page }) => {
  await open(page, backend(), { q: "?court=" + C1 });
  const r = row(page, 14), t = await r.locator(".time").boundingBox(), bk = await r.locator("[data-bkbook]").boundingBox();
  await expect(r.locator(".slotchip")).toHaveText("Free");                          // the word stays: colour is never the only signal
  expect(Math.abs((bk.y + bk.height / 2) - (t.y + t.height / 2))).toBeLessThan(4);  // Book on the time's line
  expect((await r.boundingBox()).height).toBeLessThanOrEqual(64);
  expect(bk.height).toBeGreaterThanOrEqual(44);
  const look = await r.locator("[data-bkbook]").evaluate((b) => { const c = getComputedStyle(b), p = document.createElement("i");
    p.style.color = "var(--jc-accent)"; document.body.append(p); const accent = getComputedStyle(p).color; p.remove();
    return [c.color === accent, c.borderTopColor === accent, c.backgroundColor === accent]; });
  expect(look, "green words and edge, not filled").toEqual([true, true, false]);
  await noticeWorks(page, "en");
  await page.locator("#langBtn").click();
  await noticeWorks(page, "ar");
});

// RB3-d: today's finished slots wait under one line. What can still be booked, or is still running, never goes in.
const early = (page) => page.locator("#bkEarlyLine");
const freeAhead = async (page, from) => { for (let h = from; h < 22; h++) await expect(page.locator("#bkSlots li", { has: page.locator(`[data-bkbook="${h - 7}"]`) })).toHaveCount(1); };
test("Earlier today: finished slots fold; my booking, a neighbour's and a block still running stay out; it stays open", async ({ page }) => {
  await open(page, backend({ mine: [{ id: "m0", starts: at(D, 7) }], others: [{ starts: at(D, 8), home: V40 }],
    blocks: [{ starts: at(D, 9), ends: at(D, 10), reason: "Cleaning" }] }), { q: "?court=" + C1 });          // 10:30
  await expect(early(page)).toHaveText("Earlier today (4)");                         // 7, 8, 9 and the free 10:00 that has started
  expect((await early(page).boundingBox()).height).toBeGreaterThanOrEqual(44);
  await expect(page.locator("#bkOver")).toBeHidden();
  await expect(page.locator("#bkSlots .time").first()).toHaveText("⁦11:00–12:00⁩");
  await freeAhead(page, 11);
  await early(page).press("Enter");
  await expect(page.locator("#bkOver .slotchip")).toHaveText(["Your booking", "Booked", "Unavailable", "Over"]);
  await expect(page.locator("#bkOver")).toContainText("Villa 40 · Seef Al Jubail");
  await expect(page.locator("#bkOver")).toContainText("Cleaning");
  await page.locator("#bkWhy").click();
  await row(page, 13).locator("[data-bkbook]").click();                              // a redraw
  await expect(page.locator("#bkOver")).toBeVisible();
  await expect(page.locator("#bkPrecedence .help")).toBeVisible();                   // Why? stays open too
  await page.locator("#langBtn").click();
  await expect(early(page)).toHaveText("سابقًا اليوم (4)");
  await expect(page.locator("#bkOver")).toBeVisible();
  await page.locator('[data-day="2026-11-11"]').click();                             // another day: everything listed
  await expect(page.locator("#bkSlots li")).toHaveCount(15);
  await expect(page.locator("#bkEarly")).toHaveCount(0);
});
for (const [what, b, word] of [["my booking", { mine: [{ id: "m0", starts: at(D, 10) }] }, "Your booking"],
  ["a neighbour's booking", { others: [{ starts: at(D, 10), home: V40 }] }, "Booked"], ["a block", { blocks: [{ starts: at(D, 10), ends: at(D, 11), reason: "Cleaning" }] }, "Unavailable"]]) {
  test(`Earlier today: ${what} running now stays visible, and folds once it ends`, async ({ page }) => {
    await open(page, backend(b), { q: "?court=" + C1 });
    await expect(early(page)).toHaveText("Earlier today (3)");
    await expect(page.locator("#bkSlots li").first()).toContainText("10:00–11:00");
    await expect(page.locator("#bkSlots li").first().locator(".slotchip")).toHaveText(word);
    await freeAhead(page, 11);
    await page.clock.fastForward("01:40:00");                                        // 12:10
    await row(page, 14).locator("[data-bkbook]").click();                            // any redraw
    await expect(early(page)).toHaveText("Earlier today (6)");
    await expect(page.locator("#bkSlots .time").first()).toHaveText("⁦13:00–14:00⁩");
  });
}
for (const [lang, line, none] of [["en", "Earlier today (15)", "No times left today. Pick another day."], ["ar", "سابقًا اليوم (15)", "لا أوقات متبقية اليوم. اختر يومًا آخر."]]) {
  test(`Earlier today, every slot over (${lang}): the line, then a sentence, never an empty page`, async ({ page }) => {
    const now = Date.parse("2026-11-10T18:30:00Z");                                  // 22:30 in Dubai
    await open(page, backend({ now }), { now, lang, q: "?court=" + C1 });
    await expect(early(page)).toHaveText(line);
    await expect(page.locator("#bkNone")).toHaveText(none);
    await expect(page.locator("#bkSlots")).toHaveCount(0);
  });
}
test("the short notice takes at most two lines at 320 px, English and Arabic", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page, backend());
  await expect(page.locator("#bkCourts")).toBeVisible();   // loaded: the notice is drawn again when the courts arrive
  for (const lang of ["en", "ar"]) {
    await expect(page.locator("#bkWhy")).toHaveText(NOTICE[lang][0]);
    const lines = await page.locator("#bkWhy > span").evaluate((s) => s.getBoundingClientRect().height / parseFloat(getComputedStyle(s).lineHeight));
    expect(Math.round(lines)).toBeLessThanOrEqual(2);
    await page.locator("#langBtn").click();
  }
});

// RB3-a row 5: soft labels on tinted rows. An edge under 3:1 would let a label melt into its row
for (const light of [false, true]) test(`five kinds of slot, five looks, each label standing out from its row (${light ? "light" : "dark"})`, async ({ page }) => {
  if (light) await goLight(page);
  await open(page, backend({ mine: [{ id: "m1", starts: at(D, 15) }], others: [{ starts: at(D, 16), home: V40 }], blocks: [{ starts: at(D, 17), ends: at(D, 18), reason: "Cleaning" }] }), { q: "?court=" + C1 });
  await page.locator("#bkEarlyLine").click();
  const seen = [];
  for (const [h, word] of [[14, "Free"], [15, "Your booking"], [16, "Booked"], [17, "Unavailable"], [8, "Over"]]) {
    await expect(row(page, h).locator(".slotchip")).toHaveText(word);
    seen.push(await row(page, h).evaluate((li, w) => {
      const px = (c) => { const n = c.match(/[\d.]+/g).map(Number); return c.startsWith("color(") ? n.slice(0, 3).map((v) => v * 255) : n.slice(0, 3); };
      const lum = (c) => c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
      const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
      const c = getComputedStyle(li.querySelector(".slotchip")), r = getComputedStyle(li), edge = px(c.borderTopColor);
      const drawn = (c.borderTopColor.match(/[\d.]+/g).map(Number)[3] ?? 1) === 1;             // a see-through edge is no edge
      return { w, look: [c.color, c.borderTopColor, r.backgroundColor, r.borderTopColor, r.borderInlineStartColor].join(" "), wide: drawn ? parseFloat(c.borderTopWidth) : 0,
        onRow: ratio(edge, px(r.backgroundColor)), onFill: ratio(edge, px(c.backgroundColor)), all: r.borderTopColor === r.borderInlineStartColor };
    }, word));
  }
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/court-day-${light ? "light" : "dark"}.png`, fullPage: true });
  expect(new Set(seen.map((s) => s.look)).size).toBe(5);
  for (const s of seen.slice(0, 4)) { expect(s.wide, s.w).toBeGreaterThanOrEqual(1); expect(s.onRow, s.w + " edge on row").toBeGreaterThanOrEqual(3); expect(s.onFill, s.w + " edge on label").toBeGreaterThanOrEqual(3); }
  expect(seen.map((s) => s.all).slice(0, 2), "Yours is outlined all round, Free has only its bar").toEqual([false, true]);
});

test("a free slot that starts while the page is open turns Over on the next redraw (no Book on it)", async ({ page }) => {
  await open(page, backend(), { q: "?court=" + C1 });
  await expect(row(page, 11).locator("[data-bkbook]")).toHaveCount(1);
  await page.clock.fastForward("01:40:00");                                          // 10:30 → 12:10 in Dubai
  await row(page, 13).locator("[data-bkbook]").click();                              // any redraw
  await expect(row(page, 11)).toContainText("Over");
  await expect(row(page, 11).locator("[data-bkbook]")).toHaveCount(0);
  await expect(row(page, 12)).toContainText("Over");                                 // started 10 minutes ago: the server would refuse it
  await expect(row(page, 12).locator("[data-bkbook]")).toHaveCount(0);
});

test("a booking being played now: no Private switch, no Cancel (the server would refuse both)", async ({ page }) => {
  await open(page, backend({ mine: [{ id: "m0", starts: at(D, 10) }, { id: "m1", starts: at(D, 18) }] }), { q: "?tab=mine" });
  await expect(page.locator('#bkMine li[data-bk="m0"] input, #bkMine li[data-bk="m0"] button')).toHaveCount(0);
  await expect(page.locator('#bkMine li[data-bk="m1"] [data-bkcancel]')).toHaveCount(1);
});

test("a failed Private switch puts the tick back and says why", async ({ page }) => {
  const b = backend({ mine: [{ id: "m1", starts: at(D, 18) }] });
  b.rpc.jc_booking_privacy_set = () => raise("NETWORK_X");
  await open(page, b, { q: "?tab=mine" });
  // click(), not check(): the stub fails at once, so the page may untick the box before check() can confirm it
  // changed ("did not change its state" — the WebKit flake, 2026-11-13). The end state is what's asserted.
  await page.locator('[data-bkpriv="m1"]').click();
  await expect(page.locator("#msg")).toHaveClass(/err/);
  await expect(page.locator('[data-bkpriv="m1"]')).not.toBeChecked();
  await expect(page.locator('[data-bkpriv="m1"]')).toBeEnabled();
});

test("a slow day that lands after a newer one is dropped", async ({ page }) => {
  const b = backend({ others: [{ starts: at("2026-11-11", 9), home: V40 }] });      // only the 11th has a booking
  let release;
  const gate = new Promise((r) => { release = r; });
  const day = b.rpc.jc_facility_day;
  b.rpc.jc_facility_day = async (a, c) => { if (a.p_date === "2026-11-11") await gate; return day(a, c); };
  const { calls } = await open(page, b, { q: "?court=" + C1 });
  await expect(page.locator("#bkSlots")).toBeVisible();
  await page.locator('[data-day="2026-11-11"]').click();
  await expect.poll(() => calls.filter((c) => c.name === "jc_facility_day").length).toBe(2);
  await page.locator('[data-day="2026-11-12"]').click();
  await expect(page.locator("#bkSlots")).toBeVisible();
  release();
  await settle(page);
  await expect(page.locator('[data-day="2026-11-12"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#bkSlots li.s-booked")).toHaveCount(0);
});

test("code review M1: book, go straight back — My bookings shows the new booking even before the re-read lands", async ({ page }) => {
  const b = backend();
  let release;
  const gate = new Promise((r) => { release = r; });
  const my = b.rpc.jc_my_bookings;
  let slow = false;
  b.rpc.jc_my_bookings = async (a, c) => { if (slow) await gate; return my(a, c); };
  await open(page, b);
  await page.locator(`[data-open="${C1}"]`).click();
  slow = true;
  await row(page, 12).locator("[data-bkbook]").click();
  await page.locator("#bkGo").click();
  await expect(page.locator("#msg")).toContainText("Booked");
  slow = false;                                                                      // the list's own re-read is quick
  await page.locator("#jcBackBtn").click();
  await page.locator("#bktab-mine").click();
  await expect(page.locator("#bkMine li")).toHaveCount(1);
  await expect(page.locator("#bkMine li")).toContainText("⁦12:00–13:00⁩");
  release();
});

test("code review M: a late My Bookings re-read never rebuilds the Map under the resident (full screen kept)", async ({ page }) => {
  const b = backend();
  let release;
  const gate = new Promise((r) => { release = r; });
  const my = b.rpc.jc_my_bookings;
  let slow = false;
  b.rpc.jc_my_bookings = async (a, c) => { if (slow) await gate; return my(a, c); };
  await open(page, b, { q: "?court=" + C1 });
  await expect(page.locator("#bkSlots")).toBeVisible();                               // the page's own load is done
  slow = true;
  await row(page, 12).locator("[data-bkbook]").click();
  await page.locator("#bkGo").click();
  await expect(page.locator("#msg")).toContainText("Booked");
  slow = false;
  await page.locator("#jcBackBtn").click();
  await expect(page.locator("#bkCourts")).toBeVisible();
  await page.locator("#bktab-map").click();
  await page.locator("#fullBtn").click();
  await expect(page.locator(".evmapwrap")).toHaveClass(/full/);
  await page.evaluate(() => { document.getElementById("bkmap").dataset.mark = "same"; });
  release();
  await settle(page);
  await expect(page.locator(".evmapwrap")).toHaveClass(/full/);
  await expect(page.locator("#bkmap")).toHaveAttribute("data-mark", "same");
});

test("Find Me refused in Full Screen: the map steps out so the message shows", async ({ page, context }) => {
  await context.clearPermissions();
  await open(page, backend(), { q: "?tab=map" });
  await page.evaluate(() => { navigator.geolocation.getCurrentPosition = (ok, bad) => bad({ code: 1 }); });
  await page.locator("#fullBtn").click();
  await page.locator("#locateBtn").click();
  await expect(page.locator(".evmapwrap")).not.toHaveClass(/full/);
  await expect(page.locator("#msg")).toContainText("Location is off for this site");
});

test("Find Me failing late, after leaving the Map tab: no message on the List (kit jcFindMe, SA-2)", async ({ page }) => {
  await open(page, backend(), { q: "?tab=map" });
  await page.evaluate(() => { navigator.geolocation.getCurrentPosition = (ok, bad) => { window.lateFail = () => bad({ code: 1 }); }; });
  await page.locator("#locateBtn").click();
  await page.locator("#bktab-list").click();
  await page.evaluate(() => window.lateFail());
  await expect(page.locator("#bktab-list")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("[data-open]").first()).toBeVisible();
  await expect(page.locator("#msg")).toHaveText("");
});

test("a deep link to a court that's gone says so and drops the link", async ({ page }) => {
  await open(page, backend(), { q: "?court=99999999-aaaa-4aaa-8aaa-000000000009" });
  await expect(page.locator("#msg")).toHaveText("That place isn't available any more.");
  expect(page.url()).not.toContain("court=");
});

test("Map tab: like the event map — names on the pins, Streets / Full Screen / Find Me; a pin opens the court", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 24.531, longitude: 54.432 });
  await open(page, backend(), { q: "?tab=map" });
  await expect(page.locator("#bktab-map")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(".leaflet-tooltip.bklabel")).toHaveText(["Court 1"]);     // the walk-on court has no pin
  const h = await page.locator("#bkmap").evaluate((n) => n.getBoundingClientRect().height);
  expect(h).toBeGreaterThan(300);                                                    // fills the screen above the tab bar
  if (process.env.SHOT_DIR) await page.screenshot({ path: process.env.SHOT_DIR + "/bk-map.png" });
  await expect(page.locator("#layerBtn")).toHaveText("Street");
  await page.locator("#layerBtn").click();
  await expect(page.locator("#layerBtn")).toHaveText("Satellite");
  await page.locator("#fullBtn").click();
  await expect(page.locator(".evmapwrap")).toHaveClass(/full/);
  await expect(page.locator("#fullBtn")).toHaveText("Close Map");
  await page.keyboard.press("Escape");
  await expect(page.locator(".evmapwrap")).not.toHaveClass(/full/);
  await page.locator("#locateBtn").click();
  await expect(page.locator(".leaflet-interactive")).toHaveCount(2);                 // the court + you
  await tapWhenStill(page, page.locator(".leaflet-interactive").first());
  await expect(page.locator(".leaflet-popup")).toContainText("Tennis · ⁦07:00–22:00⁩");
  await expect(page.locator(".leaflet-popup .popacts a")).toHaveText("Directions");                // as on the event map
  await expect(page.locator(".leaflet-popup .popacts a")).toHaveAttribute("href", /google\.com\/maps\/dir\/.*destination=24\.5301%2C54\.4312/);
  await expect(page.locator(".leaflet-popup .popacts a")).toHaveAttribute("rel", "noopener noreferrer");   // the kit's link (SA-2)
  await page.locator("[data-popopen]").click();
  await expect(page.locator("#bkSlots")).toBeVisible();
  await page.locator("#jcBackBtn").click();
  await expect(page.locator("#bktab-map")).toHaveAttribute("aria-selected", "true");   // back to the tab it came from
});

test("Map tab with no pinned court says so", async ({ page }) => {
  await open(page, backend({ courts: [COURT({ lat: null, lng: null })] }), { q: "?tab=map" });
  await expect(page.locator("#bkNoPins")).toHaveText("No places are on the map yet. The List tab has them all.");
});

test("my own slot on the court's day has the Private switch too", async ({ page }) => {
  const b = backend({ mine: [{ id: "m1", starts: at(D, 18) }] });
  const { calls } = await open(page, b, { q: "?court=" + C1 });
  await expect(row(page, 18).locator(".chip")).toHaveText(["Your booking"]);
  await row(page, 18).locator('[data-bkpriv="m1"]').check();
  await expect(page.locator("#msg")).toHaveText("Now private: others see just \"Booked\".");
  expect(lastCall(calls, "jc_booking_privacy_set").args).toEqual({ p_booking: "m1", p_private: true });
  await expect(row(page, 18).locator(".chip")).toHaveText(["Your booking", "Private"]);
  await expect(page.locator("#bkPriv-m1")).toBeFocused();
  await row(page, 18).locator('[data-bkpriv="m1"]').uncheck();
  await expect(page.locator("#msg")).toHaveText("Others now see your home on this booking.");
  await expect(row(page, 18).locator(".chip")).toHaveText(["Your booking"]);
  if (process.env.SHOT_DIR) { await row(page, 18).scrollIntoViewIfNeeded(); await page.screenshot({ path: process.env.SHOT_DIR + "/bk-mine.png" }); }
});

test("spacing: the banner, the day strip and the slots never touch", async ({ page }) => {
  await open(page, backend(), { q: "?court=" + C1 });
  await expect(page.locator("#bkSlots")).toBeVisible();
  const gap = await page.evaluate(() => {
    const a = document.querySelector("#bkPrecedence").getBoundingClientRect(), b = document.querySelector("#bkDays").getBoundingClientRect();
    const c = document.querySelector("#bkSlots").getBoundingClientRect();
    return [b.top - a.bottom, c.top - b.bottom];
  });
  expect(gap[0]).toBeGreaterThanOrEqual(8);
  expect(gap[1]).toBeGreaterThanOrEqual(8);
  if (process.env.SHOT_DIR) {
    await page.screenshot({ path: process.env.SHOT_DIR + "/bk-court.png" });
    await page.locator("#jcBackBtn").click();
    await page.screenshot({ path: process.env.SHOT_DIR + "/bk-listtab.png" });
  }
});

// Same Leaflet timer as the events map: a tab switch mid-zoom must not throw.
test("a tab switch in the middle of a map zoom throws nothing", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await open(page, backend(), { q: "?tab=map" });
  await expect(page.locator(".leaflet-interactive")).not.toHaveCount(0);
  await page.evaluate(() => { map.setZoom(map.getZoom() - 1); document.getElementById("bktab-list").click(); });
  await expect(page.locator("#bktab-list")).toHaveAttribute("aria-selected", "true");
  await page.clock.runFor(500);
  await settle(page);
  expect(errors).toEqual([]);
});

// Zee 2026-11-09 (consistency between modules): the ? Help button and, for courts admins, Admin — as on Events.
test("Help on the list and on a court; Admin (to Organizer Tools) only for courts admins", async ({ page }) => {
  await open(page, backend());
  await expect(page.locator("#jcHelpBtn")).toHaveAttribute("href", /\/help\/bookings\/$/);   // HLF: a link, no sheet
  await expect(page.locator("#view .badge")).toHaveCount(0);                         // a resident: no Admin
  await page.locator(`[data-open="${C1}"]`).click();
  await expect(page.locator("#bkSlots")).toBeVisible();
  await expect(page.locator("#bkAdmin")).toHaveCount(0);
  await expect(page.locator("#jcHelpBtn")).toHaveAttribute("href", /\/help\/bookings\/#book$/);
});

for (const scope of ["community", "bookings", "events"]) {
  test(`Admin for a ${scope} admin: ${scope === "events" ? "none" : "on each card and the court page, into its day view"}`, async ({ page }) => {
    const shown = scope !== "events";
    await open(page, backend({ me: Object.assign({}, MEMBER, { admin_scopes: [scope] }) }));
    await expect(page.locator(`#bkCourts li[data-court="${C1}"] .badge`)).toHaveCount(shown ? 1 : 0);
    if (shown) {
      const badge = page.locator(`#bkCourts li[data-court="${C1}"] .badge`);
      await expect(badge).toHaveAttribute("href", "../admin/?tab=courts&court=" + C1);
      expect(await badge.evaluate((a) => { const r = a.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === a; }), "Admin sits above the card's tap").toBe(true);
    }
    await page.locator(`[data-open="${C1}"]`).click();
    await expect(page.locator("#bkSlots")).toBeVisible();
    await expect(page.locator("#bkAdmin")).toHaveCount(shown ? 1 : 0);
    if (shown) {
      await expect(page.locator("#bkAdmin")).toHaveText("Admin");
      const [a, h] = [await page.locator("#bkAdmin").boundingBox(), await page.locator("h1").boundingBox()];
      expect(Math.abs(a.y - h.y)).toBeLessThan(20);                                 // on the title's line, as on an event
      if (process.env.SHOT_DIR && scope === "community") await page.screenshot({ path: process.env.SHOT_DIR + "/bk-admin.png" });
    }
  });
}

test("no home: told to claim it first, no Book buttons, nothing asked of the day", async ({ page }) => {
  const b = backend({ me: MEMBER_NO_HOME });
  const { calls } = await open(page, b);
  await expect(page.locator("#bkNoHome")).toHaveText("Claim your home first to book.");
  await expect(page.locator('#view a[href="../home/"]')).toBeVisible();
  await expect(page.locator(`[data-court="${C1}"]`)).toContainText("Tennis");
  // UI review E4: the same no-home piece as Events, Courts and Pets — a filled Claim My Home to My Home
  const claim = page.getByRole("link", { name: "Claim My Home" });
  await expect(claim).toHaveAttribute("href", "../home/");
  await expect(claim).toHaveClass(/\bbtn\b/);
  await expect(claim).not.toHaveClass(/\bghost\b/);

  // UI review #1: no See times — the server refuses a day without a home, so the tap was a dead end
  await expect(page.locator("[data-open]")).toHaveCount(0);
  await page.locator(`[data-court="${C1}"]`).click();                                  // the card opens nothing either
  await expect(page.locator("#bkCourts")).toBeVisible();
  await expect(page.getByText("Claim your home first to book.")).toHaveCount(1);
  expect(calls.some((c) => c.name === "jc_facility_day" || c.name === "jc_booking_book")).toBe(false);
});

test("no home, by a court link: the server's NO_HOME takes it back to the list and says so once", async ({ page }) => {
  const b = backend({ me: MEMBER_NO_HOME });
  const { calls } = await open(page, b, { q: "?court=" + C1 });                        // See times is hidden, a link still gets here
  await expect(page.locator("#msg")).toHaveText("Claim your home first to book.");
  await expect(page.locator("#bkNoHome")).toBeVisible();
  await expect(page.locator("#bkSlots")).toHaveCount(0);
  expect(calls.some((c) => c.name === "jc_facility_day")).toBe(true);                // the server decided, not the page
});

test("Courts switched off: a plain page, nothing asked of the server", async ({ page }) => {
  for (const me of [MEMBER, MEMBER_NO_HOME]) {                                             // RB3-j row 7: no home yet, the same screen
    const { calls } = await open(page, backend({ enabled: false, me }));
    await expect(page.locator("#bkOff")).toHaveText("This section isn't open in your community right now.");   // RM Q1: name-free
    await expect(page.locator('#tabbar a[data-tab="bookings"]')).toHaveCount(0);           // flag off (Jubail today): no Courts tab
    expect(calls.some((c) => /^jc_(facilit|my_book|booking)/.test(c.name))).toBe(false);
    await page.locator("#offHome").click();
    await expect(page.locator("#bkOff")).toHaveCount(0);
    await expect(page).toHaveURL(/\/commons\/$/);
    await page.evaluate(() => localStorage.clear());                                       // the next one signs in afresh
    await page.unrouteAll({ behavior: "ignoreErrors" });
  }
});

test("a language switch keeps the open sheet and its Private tick", async ({ page }) => {
  await open(page, backend(), { q: "?court=" + C1 });
  await row(page, 12).locator("[data-bkbook]").click();
  await page.locator("#bkPrivate").check();
  await page.locator("#langBtn").click();
  await expect(page.locator("#bkPrivate")).toBeChecked();
  await expect(page.locator("#bkGo")).toHaveText("تأكيد الحجز");
  await expect(page.locator("h1")).toHaveText("ملعب ١");
});

test("hostile court names, notes, reasons and home numbers stay text", async ({ page }) => {
  const evil = '<img src=x onerror="window.__x=1">';
  const b = backend({ courts: [COURT({ name_en: evil, name_ar: null, location_note: evil })],
    others: [{ starts: at(D, 14), home: Object.assign({}, V40, { number: evil }) }],
    blocks: [{ starts: at(D, 18), ends: at(D, 19), reason: evil }] });
  await open(page, b);
  await expect(page.locator(`[data-court="${C1}"]`)).toContainText(evil);
  await page.locator(`[data-open="${C1}"]`).click();
  await expect(row(page, 14)).toContainText(evil);
  await expect(row(page, 18)).toContainText(evil);
  await expect(page.locator("#view img")).toHaveCount(0);
  expect(await page.evaluate(() => window.__x)).toBeUndefined();
});

for (const lang of ["en", "ar"]) {
  test(`axe ${lang}: each tab, then a day with the booking sheet open`, async ({ page }) => {
    await open(page, backend({ mine: [{ id: "m1", starts: at(D, 18) }], others: [{ starts: at(D, 14), home: V40 }] }), { lang });
    await expect(page.locator("#bkCourts")).toBeVisible();
    const axe = async () => {
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(r.violations.map((v) => v.id + ": " + v.nodes.map((n) => n.target).join(" "))).toEqual([]);
    };
    await axe();
    await page.locator("#bktab-map").click();
    await expect(page.locator("#bkmap")).toBeVisible();
    await axe();
    await page.locator("#bktab-mine").click();
    await axe();
    await page.locator("#bktab-list").click();
    await page.locator(`[data-open="${C1}"]`).click();
    await row(page, 12).locator("[data-bkbook]").click();
    await expect(page.locator("#bkSheet")).toBeVisible();
    await daysSayWhatTheyShow(page);
    await axe();
  });
}

// ---------- R4d: My Bookings → Past (jc_my_bookings_past; the server decides which rows — own home, since joining, 90 days) ----------
const PAST = [
  { id: "p2", facility_id: C1, facility: "Court 1", facility_ar: "ملعب ١", starts_at: at("2026-11-08", 18), ends_at: at("2026-11-08", 19), status: "cancelled", cancel_reason: "BLOCKED: Maintenance" },
  { id: "p1", facility_id: C1, facility: "Court 1", facility_ar: "ملعب ١", starts_at: at("2026-11-05", 9), ends_at: at("2026-11-05", 10), status: "booked", cancel_reason: null },
];

test("Past under Upcoming: Done / Cancelled with the organizers' reason, in the server's order; re-read on each visit", async ({ page }) => {
  const b = backend({ mine: [{ id: "m1", starts: at("2026-11-11", 18) }], past: PAST });
  const { calls } = await open(page, b, { q: "?tab=mine" });
  await expect(page.locator("#bkMine li")).toHaveCount(1);                              // Upcoming unchanged
  await expect(page.locator("#bkPastHead")).toHaveText("Past");
  const rows = page.locator("#bkPast li");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("Cancelled");
  await expect(rows.nth(0)).toContainText("Cancelled by the organizers. Time blocked: Maintenance");
  await expect(rows.nth(0)).toContainText("Sun 8 Nov · ⁦18:00–19:00⁩");                   // community time, phone in London
  await expect(rows.nth(1).locator(".chip")).toHaveText("Done");
  await expect(page.locator("#bkPastBox")).toContainText("Bookings are kept for 90 days.");
  await expect(rows.locator("button, input")).toHaveCount(0);                            // read-only
  if (process.env.SHOT_DIR) { await page.locator("#bkPastHead").scrollIntoViewIfNeeded(); await page.screenshot({ path: process.env.SHOT_DIR + "/bk-past.png", fullPage: true }); }
  const axe = await new AxeBuilder({ page }).include("#view").analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  const n = calls.filter((c) => c.name === "jc_my_bookings_past").length;
  expect(n).toBe(1);
  await page.locator("#bktab-list").click();
  await page.locator("#bktab-mine").click();
  await expect(page.locator("#bkPast li")).toHaveCount(2);
  expect(calls.filter((c) => c.name === "jc_my_bookings_past").length).toBe(n + 1);      // fresh each visit
  await page.locator("#langBtn").click();
  await expect(page.locator("#bkPastHead")).toHaveText("السابقة");
  await expect(page.locator("#bkPast li").nth(1).locator(".chip")).toHaveText("تم");
  await expect(page.locator("#bkPast li").nth(1)).toContainText("ملعب ١");
  expect(calls.filter((c) => c.name === "jc_my_bookings_past").length).toBe(n + 1);      // a language switch doesn't re-ask
});

test("Past: empty says so", async ({ page }) => {
  await open(page, backend({ past: [] }), { q: "?tab=mine" });
  await expect(page.locator("#bkPast")).toHaveText("No past bookings yet.");
});

test("Past: a failure there leaves Upcoming and offers Try Again", async ({ page }) => {
  const b = backend({ mine: [{ id: "m1", starts: at("2026-11-11", 18) }], pastError: "UNKNOWN" });
  await open(page, b, { q: "?tab=mine" });
  await expect(page.locator("#bkPastBox")).toContainText("Couldn't load past bookings.");
  await expect(page.locator("#bkMine li")).toHaveCount(1);
  b.st.pastError = null; b.st.past = PAST;
  await page.locator("#bkPastRetry").click();
  await expect(page.locator("#bkPast li")).toHaveCount(2);
});

test("Past: no home → never asked", async ({ page }) => {
  const { calls } = await open(page, backend({ me: MEMBER_NO_HOME }), { q: "?tab=mine" });
  await expect(page.locator("#bkNoHome")).toBeVisible();
  await expect(page.locator("#bkPastBox")).toHaveCount(0);
  expect(calls.some((c) => c.name === "jc_my_bookings_past")).toBe(false);
});

test("Past: hostile court names and reasons stay text", async ({ page }) => {
  const evil = "<img src=x onerror=window.__x=1>";
  await open(page, backend({ past: [Object.assign({}, PAST[0], { facility: evil, cancel_reason: evil })] }), { q: "?tab=mine" });
  await expect(page.locator("#bkPast li")).toContainText(evil);
  expect(await page.evaluate(() => window.__x)).toBeUndefined();
  await expect(page.locator("#bkPast img")).toHaveCount(0);
});

// R4d code review: an Upcoming action redraws only Upcoming — Past stays, not re-asked; Past's MODULE_OFF is the off page.
test("Past survives cancelling an upcoming booking; MODULE_OFF from Past shows the off page", async ({ page }) => {
  page.on("dialog", (d) => d.accept());
  const b = backend({ mine: [{ id: "m1", starts: at("2026-11-11", 18) }], past: PAST });
  const { calls } = await open(page, b, { q: "?tab=mine" });
  await expect(page.locator("#bkPast li")).toHaveCount(2);
  await page.locator('[data-bkcancel="m1"]').click();
  await expect(page.locator("#bkMine")).toHaveText("Your home's upcoming bookings show up here. Tap Book a Place to pick a court or pitch and a time.");   // FRM-a
  await expect(page.locator("#bkPast li")).toHaveCount(2);
  expect(calls.filter((c) => c.name === "jc_my_bookings_past").length).toBe(1);
  b.st.pastError = "MODULE_OFF";
  await page.locator("#bktab-list").click();
  await expect(page.locator('#tabbar a[data-tab="bookings"]')).toHaveCount(1);
  await page.locator("#bktab-mine").click();
  await expect(page.locator("#bkOff")).toBeVisible();
  // RB3-j: the page's own settings still said on. No way back into it, neither in the rows nor in the bar
  await expect(page.locator('#tabbar a[data-tab="bookings"]')).toHaveCount(0);
  await expect(page.locator(".jcplace a.setrow")).toHaveCount(0);
});

// ── NF-2: nearest first (docs/plans/nearest-first.md) ──
const C3 = "11111111-aaaa-4aaa-8aaa-000000000003";
const NF_COURTS = () => [
  COURT({ id: C2, name_en: "Hoops", name_ar: null, kind: "basketball", walk_on: true, lat: null, lng: null, location_note: null }),
  COURT({ id: C3, name_en: "Far Court", name_ar: null, lat: 24.5601, lng: 54.4601, village_key: "seef-al-jubail" }),
  COURT(),
];
const names = (page) => page.locator("#bkCourts li b");

// UI review E3 (option B, 2026-11-25): one row of choices — Nearest Home · Nearest Me — instead of "Sorted by" + a button.
const pressed = (page) => page.locator('.sortopts [aria-pressed="true"]');

test("NF-2 list: Nearest Home first, no-pin court last; village (or Whole community) and ≈ distance on each card; Nearest Me ↔ Nearest Home", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 24.5601, longitude: 54.4601 });   // standing on Far Court
  await open(page, backend({ courts: NF_COURTS() }));
  await expect(page.locator(".sortopts [data-sort]")).toHaveText(["Nearest Home", "Nearest Me"]);   // no house numbers on Courts
  await expect(pressed(page)).toHaveText("Nearest Home");
  await expect(page.locator("#bkSorted")).toHaveCount(0);                       // a home pin: nothing to explain
  await expect(names(page)).toHaveText(["Court 1", "Far Court", "Hoops"]);   // the server sent Hoops first: sorted on the phone
  await expect(page.locator(`#bkCourts li[data-court="${C1}"] .bkwhere`)).toHaveText("≈ 100 m · Whole community · By the beach park");
  await expect(page.locator(`#bkCourts li[data-court="${C3}"] .bkwhere`)).toHaveText(/^≈ [\d.]+ km · Seef Al Jubail · By the beach park$/);
  await expect(page.locator(`#bkCourts li[data-court="${C2}"] .bkwhere`)).toHaveText("Whole community");   // no pin: no distance
  await page.locator("#sortHere").click();
  await expect(pressed(page)).toHaveText("Nearest Me");
  await expect(names(page)).toHaveText(["Far Court", "Court 1", "Hoops"]);
  await expect(page.locator(`#bkCourts li[data-court="${C3}"] .bkwhere`)).toHaveText("≈ 0 m · Seef Al Jubail · By the beach park");
  // the position lasts the visit: the Map tab and back keep it, never re-asked
  await page.locator("#bktab-map").click();
  await page.locator("#bktab-list").click();
  await expect(pressed(page)).toHaveText("Nearest Me");
  await page.locator("#sortHome").click();
  await expect(pressed(page)).toHaveText("Nearest Home");
  await expect(names(page)).toHaveText(["Court 1", "Far Court", "Hoops"]);
});

test("NF-2 list: Find Me on the Map tab sorts the list from the phone too", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 24.5600, longitude: 54.4600 });
  await open(page, backend({ courts: NF_COURTS() }), { q: "?tab=map" });
  await page.locator("#locateBtn").click();
  await expect(page.locator("#bkmap path.leaflet-interactive")).toHaveCount(3);   // 2 court pins + the blue dot
  await page.locator("#bktab-list").click();
  await expect(pressed(page)).toHaveText("Nearest Me");
  await expect(names(page).first()).toHaveText("Far Court");
});

test("NF-2 list: no home pin → by name, Nearest Home off and said why; Nearest Me still works; Arabic", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 24.5601, longitude: 54.4601 });
  const noPin = Object.assign({}, MEMBER, { home: Object.assign({}, MEMBER.home, { lat: null, lng: null, pin_set_at: null }) });
  await open(page, backend({ me: noPin, courts: NF_COURTS() }));
  await expect(page.locator("#sortHome")).toBeDisabled();
  await expect(pressed(page)).toHaveCount(0);                                   // by name: neither distance choice
  await expect(page.locator("#bkSorted")).toHaveText("Sorted by: name. Pin your home on My Home to see the nearest first.");
  await expect(names(page)).toHaveText(["Court 1", "Far Court", "Hoops"]);
  await expect(page.locator("#bkCourts .bkwhere").first()).toHaveText("Whole community · By the beach park");   // no origin: no distances
  await page.locator("#langBtn").click();
  await expect(page.locator(`#bkCourts li[data-court="${C1}"] .bkwhere`)).toHaveText("المجتمع كله · By the beach park");
  await expect(page.locator(`[data-open="${C1}"]`)).toHaveText("الأوقات");
  await expect(page.locator(`[data-open="${C1}"] .chev`)).toHaveCSS("transform", "matrix(-1, 0, 0, 1, 0, 0)");   // the arrow points the way Arabic reads
  await expect(page.locator(`#bkCourts li[data-court="${C2}"] b`)).toHaveCSS("text-align", "right");   // an English name lines up with the Arabic
  await expect(page.locator(".sortopts [data-sort]")).toHaveText(["الأقرب لمنزلي", "الأقرب لي"]);
  await expect(page.locator("#bkSorted")).toHaveText("الترتيب: حسب الاسم. حدّد موقع منزلك في منزلي لترى الأقرب أولاً.");
  for (const t of ["map", "mine", "list"]) { await page.locator("#bktab-" + t).click(); await noticeWorks(page, "ar"); }   // RB3-d: the notice in Arabic on every tab
  await page.locator("#langBtn").click();
  await page.locator("#sortHere").click();
  await expect(pressed(page)).toHaveText("Nearest Me");
  await expect(names(page).first()).toHaveText("Far Court");
  await expect(page.locator("#bkSorted")).toHaveText("Pin your home on My Home to sort from it.");   // why Home is still off
});

test("NF-2 list: location refused → the message, the choice back; a late fix after leaving the List redraws nothing", async ({ page }) => {
  await open(page, backend({ courts: NF_COURTS() }));
  await page.evaluate(() => { navigator.geolocation.getCurrentPosition = (ok, bad) => { window.late = { ok, bad }; }; });
  await page.locator("#sortHere").click();
  await expect(page.locator("#sortHere")).toBeDisabled();
  await page.evaluate(() => window.late.bad({ code: 1 }));
  await expect(page.locator("#msg")).toContainText("Location is off for this site");
  await expect(page.locator("#sortHere")).toBeEnabled();
  await expect(page.locator("#sortHere")).toHaveText("Nearest Me");
  await expect(pressed(page)).toHaveText("Nearest Home");                       // nothing changed
  await expect(names(page)).toHaveText(["Court 1", "Far Court", "Hoops"]);      // the order neither
  // ask again, then leave for My Bookings before the phone answers
  await page.locator("#sortHere").click();
  await page.locator("#bktab-mine").click();
  await page.evaluate(() => window.late.ok({ coords: { latitude: 24.56, longitude: 54.46 } }));
  await expect(page.locator("#bktab-mine")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#bkCourts")).toHaveCount(0);
  // the fix is kept for the visit: back on the List it sorts from it
  await page.locator("#bktab-list").click();
  await expect(pressed(page)).toHaveText("Nearest Me");
});

test("code review L: Nearest Me asked, then Nearest Home picked before the phone answers → Home stands", async ({ page }) => {
  await open(page, backend({ courts: NF_COURTS() }));
  await page.evaluate(() => { navigator.geolocation.getCurrentPosition = (ok) => { window.fix = ok; }; });
  await page.locator("#sortHere").click();
  await page.locator("#sortHome").click();
  await page.evaluate(() => window.fix({ coords: { latitude: 24.5601, longitude: 54.4601 } }));   // on Far Court
  await expect(pressed(page)).toHaveText("Nearest Home");
  await expect(names(page)).toHaveText(["Court 1", "Far Court", "Hoops"]);
});

test("NF-2 list: two courts on the same spot keep the server's order (stable sort)", async ({ page }) => {
  await open(page, backend({ courts: [COURT({ id: C3, name_en: "Zed Court", name_ar: null }), COURT()] }));   // both at Court 1's pin
  await expect(names(page)).toHaveText(["Zed Court", "Court 1"]);
});

// B-1 (Zee 2026-11-16): Football is a kind of place (never "soccer"). The old label rule read every non-basketball
// kind as "Tennis"; now each kind has its own label, and a kind this page doesn't know reads "Other", never a wrong sport.
test("B-1: a football pitch reads Football (EN + AR), an unknown kind reads Other; Bookings, Book a Court or Pitch", async ({ page }) => {
  const C3 = "11111111-aaaa-4aaa-8aaa-000000000003";
  const C4 = "11111111-aaaa-4aaa-8aaa-000000000004";
  const courts = [COURT(), COURT({ id: C3, name_en: "Pitch", name_ar: "ملعب كرة", kind: "football" }),
                  COURT({ id: C4, name_en: "Mystery", name_ar: null, kind: "padel" })];
  await open(page, backend({ courts }));
  await expect(page.locator(`[data-court="${C1}"]`)).toContainText("Tennis · ⁦07:00–22:00⁩");
  await expect(page.locator(`[data-court="${C3}"]`)).toContainText("Football · ⁦07:00–22:00⁩");
  await expect(page.locator(`[data-court="${C4}"]`)).toContainText("Other · ⁦07:00–22:00⁩");
  await expect(page.locator(`[data-court="${C4}"]`)).not.toContainText("Tennis");
  await expect(page.locator('#tabbar a[data-tab="bookings"] span')).toHaveText("Bookings");
  await expect(page).toHaveTitle(/^Bookings — /);
  await page.locator(`[data-court="${C3}"] [data-open]`).click();
  await expect(page.locator("#view")).toContainText("Football · ⁦07:00–22:00⁩");      // the place's day view
});

test("B-1: Arabic — football is كرة قدم, the section is الحجوزات", async ({ page }) => {
  const C3 = "11111111-aaaa-4aaa-8aaa-000000000003";
  await open(page, backend({ courts: [COURT({ id: C3, name_en: "Pitch", name_ar: "ملعب كرة", kind: "football" })] }), { lang: "ar" });
  await expect(page.locator(`[data-court="${C3}"]`)).toContainText("كرة قدم");
  await expect(page.locator('#tabbar a[data-tab="bookings"] span')).toHaveText("الحجوزات");
});

// B-1 F1 (2026-11-17): the server writes cancel CODES (20261117120000_b1_reason_codes); the page words them in the
// reader's language. Old English rows read the same way; an organizer's own text is shown as typed.
const F1_R = { r1: "PLACE_RETIRED", r2: "PLACE_UNPUBLISHED", r3: "BLOCKED: Tournament", r4: "Household left",
              r5: "Court no longer available", r6: "Lights broken" };
const F1_WANT = {
    en: { r1: "Cancelled: this place is no longer available.", r2: "Cancelled: this place is temporarily unavailable.",
          r3: "Cancelled by the organizers. Time blocked: Tournament", r4: "Cancelled: your household left the home.",
          r5: "Cancelled: this place is no longer available.", r6: "Cancelled by the organizers: Lights broken" },
    ar: { r1: "أُلغي: هذا الملعب لم يعد متاحاً.", r2: "أُلغي: هذا الملعب غير متاح مؤقتاً.",
          r3: "ألغاه المنظمون. الوقت غير متاح: Tournament", r4: "أُلغي: غادرت أسرتك المنزل.",
          r5: "أُلغي: هذا الملعب لم يعد متاحاً.", r6: "ألغاه المنظمون: Lights broken" },
};
for (const lang of ["en", "ar"]) {
  test(`B-1 F1 (${lang}): cancel codes are worded; old rows too; an organizer's own reason as typed`, async ({ page }) => {
    const mine = Object.keys(F1_R).map((id, i) => ({ id, starts: at("2026-11-12", 8 + i), status: "cancelled", cancel_reason: F1_R[id] }));
    await open(page, backend({ mine }), { q: "?tab=mine", lang });
    for (const id of Object.keys(F1_R)) {
      const li = page.locator(`#bkMine li[data-bk="${id}"]`);
      await expect(li).toContainText(F1_WANT[lang][id]);
      await expect(li).not.toContainText(/PLACE_|BLOCKED|Court no longer/);
    }
  });
}

test("Map tab: the popup open button still works after Leaflet re-renders the popup without a new popupopen", async ({ page }) => {
  await open(page, backend(), { q: "?tab=map" });
  await tapWhenStill(page, page.locator(".leaflet-interactive").first());
  await expect(page.locator(".leaflet-popup [data-popopen]")).toBeVisible();
  // what Leaflet does on its own at times: new content in the open popup, no new "popupopen"
  await page.evaluate(() => { const p = window.map._popup; p.setContent(p.getContent()); });
  await page.locator(".leaflet-popup [data-popopen]").click();
  await expect(page.locator("#bkSlots")).toBeVisible();
});

test("Map tab: after several popups open and close, the open button runs its action exactly once", async ({ page }) => {
  await open(page, backend(), { q: "?tab=map" });
  await page.evaluate(() => { window.__opened = 0; const orig = window.openCourt; window.openCourt = function(f){ window.__opened++; return orig(f); }; });
  for (let i = 0; i < 3; i++) {
    await tapWhenStill(page, page.locator(".leaflet-interactive").first());
    await expect(page.locator(".leaflet-popup [data-popopen]")).toBeVisible();
    await page.locator(".leaflet-popup-close-button").click();
    await expect(page.locator(".leaflet-popup")).toHaveCount(0);
  }
  await tapWhenStill(page, page.locator(".leaflet-interactive").first());
  await page.locator(".leaflet-popup [data-popopen]").click();
  await expect(page.locator("#bkSlots")).toBeVisible();
  expect(await page.evaluate(() => window.__opened)).toBe(1);
});
