// FBR-b (docs/plans/FBR-contract.md rows 1, 4, 5, 7 app half, 8): the one feedback form with its reason drop-down and
// contact permission; every entry point opens it with its reason picked; event requests (EVL's interface); Organizer
// Tools → Requests for area admins (contact only for named admins: the server's contact_hidden, M2); the owner's inbox
// fields; the footer link. FCB (docs/plans/FCB-contract.md): Email, WhatsApp or both. Stubbed backend, every module on unless a test says otherwise.
const { test, expect } = require("@playwright/test");
const { readable } = require("./contrast");
const path = require("path");
const { stubBackend, ok, raise, CONFIG, MEMBER, MEMBER_NO_HOME } = require("./stub");
const { signIn, adminBackend, eventsBackend, courtsBackend, communityBackend, hubBackend, HUB_ALL_ON, CM_CONFIG } = require("./backends");
const { loadStrings } = require("./strings-load");

const S = loadStrings();
const ALL_ON = Object.assign({}, CONFIG, { tz: "Asia/Dubai", modules: HUB_ALL_ON });
// screenshots only on purpose (SHOT_DIR=<folder>), never into tracked files on a plain run
const SHOTS = process.env.SHOT_DIR;
const t = (lang, k) => S[lang][k];
const sends = (calls) => calls.filter((c) => c.name === "jc_feedback_send_v2");
// which contact buttons are on, as [No, Email, WhatsApp] (FCB)
const pressed = (page) => page.locator("[data-fbcontact]").evaluateAll((bs) => bs.map((b) => b.getAttribute("aria-pressed") === "true"));
const setLang = (page, lang) => page.addInitScript((l) => { try { localStorage.setItem("jc_lang", l); } catch (e) {} }, lang);

// the base every resident test runs on: the hub (signIn lands there), all modules on, sends recorded
function base(extra = {}, opts = {}) {
  return Object.assign({}, hubBackend({ modules: (opts.config || ALL_ON).modules }).rpc, {
    jc_config_get: () => ok(opts.config || ALL_ON),
    jc_me_get: (a, c) => (c.signedIn ? ok(opts.me || MEMBER) : raise("NOT_SIGNED_IN")),
    jc_my_history: () => ok([]),
    jc_feedback_send_v2: (a) => ok({ ok: true, area: { place_request: "bookings", event_request: "events", info_suggest: "community", cats_volunteer: "cats" }[a.p_kind] || null }),
  }, extra);
}

// ---------- row 1: contact permission (My Home → App), EN + AR ----------
for (const lang of ["en", "ar"]) {
  test(`contact permission (${lang}): No by default; Email shows the account email; WhatsApp needs the country code; who reads it`, async ({ page }) => {
    await setLang(page, lang);
    const { calls } = await stubBackend(page, { rpc: base() });
    await signIn(page);
    await page.goto("home/?tab=app#feedback");
    const q = page.locator("#fbContact legend");
    await expect(q).toHaveText(t(lang, "fbr_ask_contact"));
    for (const [c, k] of [["none", "fbr_contact_none"], ["email", "fbr_contact_email"], ["whatsapp", "fbr_contact_whatsapp"]]) {
      await expect(page.locator(`[data-fbcontact="${c}"]`)).toHaveText(t(lang, k));
      await expect(page.locator(`[data-fbcontact="${c}"]`)).toHaveAttribute("aria-pressed", String(c === "none"));
    }
    // the line under the form: with the home, the owner reads it; never "Only the person who runs Commons"
    await expect(page.locator("#fbDisc")).toHaveText(t(lang, "fbr_disc_home").replace("{h}", t(lang, "home_villa").replace("{n}", "12")) + " " + t(lang, "fbr_who_owner"));
    await expect(page.locator("#fbSec")).not.toContainText(lang === "ar" ? "لا يقرؤها إلا" : "Only the person who runs Commons");
    // No → sent with no contact at all
    await page.locator("#fbBody").fill("Dog park please");
    await page.locator("#fbSend").click();
    await expect(page.locator("#fbMsg")).toHaveText(t(lang, "fb_sent"));
    expect(sends(calls).pop().args).toEqual({ p_kind: "idea", p_body: "Dog park please", p_page: "home", p_contact: null });
    // Email → the account's own email shown, nothing to type; no number sent
    await page.locator('[data-fbcontact="email"]').click();
    await expect(page.locator("#fbEmailLine")).toContainText("a@example.com");
    await expect(page.locator("#fbWa")).toHaveCount(0);
    await page.locator("#fbReason").selectOption("place_request");
    await expect(page.locator("#fbDisc")).toContainText(t(lang, "fbr_who_bookings"));     // a request says which admins see it
    await page.locator("#fbBody").fill("Padel court by Seef");
    await page.locator("#fbSend").click();
    await expect(page.locator("#fbMsg")).toHaveText(t(lang, "fb_sent"));
    expect(sends(calls).pop().args).toEqual({ p_kind: "place_request", p_body: "Padel court by Seef", p_page: "home", p_contact: "email" });
    await expect(page.locator('[data-fbcontact="none"]')).toHaveAttribute("aria-pressed", "true");   // asked again per message
    // WhatsApp → the number box (the Cats "Report a stray" example); no country code → an error and nothing sent
    await page.locator('[data-fbcontact="whatsapp"]').click();
    await expect(page.locator("#fbWa")).toHaveAttribute("placeholder", "+971 50 123 4567");
    await expect(page.locator("#fbWa")).toBeFocused();
    await page.locator("#fbBody").fill("Call me about the map");
    await page.locator("#fbWa").fill("0501234567");
    const before = sends(calls).length;
    await page.locator("#fbSend").click();
    await expect(page.locator("#fbMsg")).toHaveText(t(lang, "fbr_err_BAD_PHONE"));
    expect(sends(calls)).toHaveLength(before);
    await page.locator("#fbWa").fill("+971 50 123-4567");
    await page.locator("#fbSend").click();
    await expect(page.locator("#fbMsg")).toHaveText(t(lang, "fb_sent"));
    expect(sends(calls).pop().args).toEqual({ p_kind: "place_request", p_body: "Call me about the map", p_page: "home",
      p_contact: "whatsapp", p_whatsapp: "+971501234567" });
    // FCB row 1: Email and WhatsApp go on and off on their own; No clears both, and comes back when the last one goes off
    const no = page.locator('[data-fbcontact="none"]'), mail = page.locator('[data-fbcontact="email"]'), wa = page.locator('[data-fbcontact="whatsapp"]');
    await expect(page.locator("#fbContactHelp")).toHaveText(t(lang, "fbr_ask_contact_help"));
    await expect(page.locator("#fbContact [role=group]")).toHaveAccessibleDescription(t(lang, "fbr_ask_contact_help"));
    expect(await pressed(page)).toEqual([true, false, false]);
    await expect(page.locator("#fbEmailLine, #fbWa")).toHaveCount(0);
    await mail.click();
    expect(await pressed(page)).toEqual([false, true, false]);
    await expect(mail).toBeFocused();
    await wa.click();
    expect(await pressed(page)).toEqual([false, true, true]);
    await expect(page.locator("#fbEmailLine")).toContainText("a@example.com");
    await expect(page.locator("#fbWa")).toHaveValue("");
    // and the other way round: Email off leaves WhatsApp on; Email off last goes back to No
    await mail.click();
    expect(await pressed(page)).toEqual([false, false, true]);
    await wa.click();
    expect(await pressed(page)).toEqual([true, false, false]);
    await mail.click();
    await mail.click();
    expect(await pressed(page)).toEqual([true, false, false]);
    await mail.click();
    await wa.click();
    expect(await pressed(page)).toEqual([false, true, true]);
    // row 2: both on, no number or no country code → the message, nothing sent
    await page.locator("#fbBody").fill("Reach me either way");
    const n = sends(calls).length;
    await page.locator("#fbSend").click();
    await expect(page.locator("#fbMsg")).toHaveText(t(lang, "fbr_err_BAD_PHONE"));
    await page.locator("#fbWa").fill("0501234567");
    await page.locator("#fbMsg").evaluate((m) => { m.textContent = ""; });               // so the same message has to come again
    await page.locator("#fbSend").click();
    await expect(page.locator("#fbMsg")).toHaveText(t(lang, "fbr_err_BAD_PHONE"));
    expect(sends(calls)).toHaveLength(n);
    // a number typed before WhatsApp goes off is not sent, and is there again when it comes back on
    await page.locator("#fbWa").fill("+971 50 123-4567");
    await wa.click();
    expect(await pressed(page)).toEqual([false, true, false]);
    await expect(page.locator("#fbWa")).toHaveCount(0);
    await page.locator("#fbSend").click();
    await expect(page.locator("#fbMsg")).toHaveText(t(lang, "fb_sent"));
    expect(sends(calls).pop().args).toEqual({ p_kind: "place_request", p_body: "Reach me either way", p_page: "home", p_contact: "email" });
    await wa.click();
    await page.locator("#fbWa").fill("+971 50 123-4567");
    await wa.click();
    expect(await pressed(page)).toEqual([true, false, false]);                            // the last one off → No
    await wa.click();
    await expect(page.locator("#fbWa")).toHaveValue("+971 50 123-4567");
    await mail.click();
    await no.click();
    expect(await pressed(page)).toEqual([true, false, false]);
    await no.click();
    expect(await pressed(page)).toEqual([true, false, false]);
    // both, sent
    await mail.click();
    await wa.click();
    await page.locator("#fbWa").fill("+971 50 123-4567");
    if (SHOTS) await page.locator("#fbSec").screenshot({ path: path.join(SHOTS, `form-both-${lang}.png`) });
    await page.locator("#fbBody").fill("Either way is fine");
    await page.locator("#fbSend").click();
    await expect(page.locator("#fbMsg")).toHaveText(t(lang, "fb_sent"));
    expect(sends(calls).pop().args).toEqual({ p_kind: "place_request", p_body: "Either way is fine", p_page: "home",
      p_contact: "both", p_whatsapp: "+971501234567" });
    expect(await pressed(page)).toEqual([true, false, false]);
    await wa.click();
    await expect(page.locator("#fbWa")).toHaveValue("");
    await no.click();
    // the form for the side-by-side (row 8): WhatsApp picked, a request
    await page.locator('[data-fbcontact="whatsapp"]').click();
    await page.locator("#fbWa").fill("+971 50 123 4567");
    if (SHOTS) await page.locator("#fbSec").screenshot({ path: path.join(SHOTS, `form-${lang}.png`) });
  });
}

// FCB row 10: this page on a database that doesn't know "both" yet
test("contact permission: both refused by an older database keeps the text, both choices and the number; Email alone then sends", async ({ page }) => {
  const { calls } = await stubBackend(page, { rpc: base({
    jc_feedback_send_v2: (a) => (["none", "email", "whatsapp", null].includes(a.p_contact) ? ok({ ok: true, area: null }) : raise("BAD_CONTACT")) }) });
  await signIn(page);
  await page.goto("home/?tab=app#feedback");
  await page.locator('[data-fbcontact="email"]').click();
  await page.locator('[data-fbcontact="whatsapp"]').click();
  await page.locator("#fbWa").fill("+971 50 123 4567");
  await page.locator("#fbBody").fill("Dog park please");
  await page.locator("#fbSend").click();
  await expect(page.locator("#fbMsg")).toHaveText("Choose how we can reach you again.");
  expect(sends(calls).pop().args.p_contact).toBe("both");
  await expect(page.locator("#fbBody")).toHaveValue("Dog park please");
  expect(await pressed(page)).toEqual([false, true, true]);
  await expect(page.locator("#fbWa")).toHaveValue("+971 50 123 4567");
  await page.locator('[data-fbcontact="whatsapp"]').click();
  await page.locator("#fbSend").click();
  await expect(page.locator("#fbMsg")).toHaveText("Thank you — sent.");
  expect(sends(calls).pop().args).toEqual({ p_kind: "idea", p_body: "Dog park please", p_page: "home", p_contact: "email" });
});

// ---------- rows 1 + 5: event requests (EVL's interface), on the Events page ----------
// EVL row 3 (docs/plans/EVL-contract.md): opened from the Events list's own entry points, a kind row and Request an Event
const KINDS = ["halloween", "haq_al_laila", "gathering", "market", "yard_sale", "holiday_lights"];
for (const lang of ["en", "ar"]) {
  test(`event request (${lang}): kinds with the asked one picked; the organizer question is required; Yes needs a contact way`, async ({ page }) => {
    await setLang(page, lang);
    const { calls } = await stubBackend(page, { rpc: base(eventsBackend().rpc) });
    await signIn(page);
    await page.goto("events/");
    await expect(page.locator(".evcard, #view h1").first()).toBeVisible();
    await page.locator('#evKinds [data-kind="market"]').click();                       // EVL: a kind row
    const win = page.locator("dialog#fbWin");
    await expect(win).toBeVisible();
    await expect(win.locator(".sheethead h2")).toHaveText(t(lang, "fbr_window_title"));
    await expect(page.locator("#fbReason")).toHaveValue("event_request");
    await expect(page.locator("#fbTopic option")).toHaveText([t(lang, "fbr_topic_pick"), ...KINDS.map((k) => t(lang, "tpl_" + k)), t(lang, "fbr_topic_other")]);
    await expect(page.locator("#fbTopic")).toHaveValue("market");
    await expect(page.locator("#fbVol legend")).toHaveText(t(lang, "fbr_vol_q"));
    await expect(page.locator('input[name="fbVol"]:checked')).toHaveCount(0);           // nothing picked at first
    await expect(page.locator("#fbVol label.check")).toHaveText([t(lang, "fbr_vol_yes"), t(lang, "fbr_vol_no")]);
    await expect(page.locator("#fbVolFollow")).toBeHidden();
    await page.locator("#fbBody").fill("  A Diwali market  ");                           // sent trimmed (EVL row 3)
    await page.locator("#fbSend").click();
    await expect(page.locator("#fbMsg")).toHaveText(t(lang, "fbr_err_VOLUNTEER_REQUIRED"));
    await page.locator('input[name="fbVol"][value="yes"]').check();
    await expect(page.locator("#fbVolFollow")).toHaveText(t(lang, "fbr_vol_follow"));
    await page.locator("#fbSend").click();
    await expect(page.locator("#fbMsg")).toHaveText(t(lang, "fbr_err_CONTACT_REQUIRED"));
    expect(sends(calls)).toHaveLength(0);
    if (SHOTS) await page.locator("dialog#fbWin").screenshot({ path: path.join(SHOTS, `window-event-${lang}.png`) });
    // typed text survives closing and reopening the window on the same page
    await page.locator("#fbWinClose").click();
    await expect(win).toBeHidden();
    await page.locator("#evRequest").click();                                            // EVL: Request an Event
    await expect(page.locator("#fbBody")).toHaveValue("  A Diwali market  ");
    await expect(page.locator("#fbTopic")).toHaveValue("");                              // the button, not a kind row: none picked
    await page.locator("#fbSend").click();
    await expect(page.locator("#fbMsg")).toHaveText(t(lang, "fbr_err_TOPIC_REQUIRED"));
    await page.locator("#fbTopic").selectOption("market");
    expect(sends(calls)).toHaveLength(0);
    await page.locator('[data-fbcontact="email"]').click();
    await page.locator("#fbSend").click();
    await expect(page.locator("#fbMsg")).toHaveText(t(lang, "fb_sent"));
    expect(sends(calls)).toHaveLength(1);
    expect(sends(calls)[0].args).toEqual({ p_kind: "event_request", p_body: "A Diwali market", p_page: "events", p_contact: "email",
      p_topic: "market", p_volunteer: true });
    // cleared: no text, kind or answer; Something Else + No + no contact is sent as "other", false, null
    await expect(page.locator("#fbBody")).toHaveValue("");
    await expect(page.locator("#fbTopic")).toHaveValue("");
    await expect(page.locator('input[name="fbVol"]:checked')).toHaveCount(0);
    // EVL row 3: reopened after the send, the form is empty: no text, kind, answer or contact way
    await page.locator("#fbWinClose").click();
    await expect(win).toBeHidden();
    await page.locator("#evRequest").click();
    await expect(win).toBeVisible();
    await expect(page.locator("#fbBody")).toHaveValue("");
    await expect(page.locator("#fbTopic")).toHaveValue("");
    await expect(page.locator('input[name="fbVol"]:checked')).toHaveCount(0);
    await expect(page.locator('[data-fbcontact="none"]')).toHaveAttribute("aria-pressed", "true");
    await page.locator("#fbTopic").selectOption("other");
    await page.locator('input[name="fbVol"][value="no"]').check();
    await page.locator("#fbBody").fill("Something new");
    await page.locator("#fbSend").click();
    await expect(page.locator("#fbMsg")).toHaveText(t(lang, "fb_sent"));
    expect(sends(calls).pop().args).toEqual({ p_kind: "event_request", p_body: "Something new", p_page: "events", p_contact: null,
      p_topic: "other", p_volunteer: false });
    // FCB row 3: Yes with both ways
    await page.locator("#fbTopic").selectOption("market");
    await page.locator('input[name="fbVol"][value="yes"]').check();
    await page.locator('[data-fbcontact="email"]').click();
    await page.locator('[data-fbcontact="whatsapp"]').click();
    await page.locator("#fbWa").fill("00971501234567");
    await page.locator("#fbBody").fill("I can run it");
    if (SHOTS) await page.locator("dialog#fbWin").screenshot({ path: path.join(SHOTS, `window-event-both-${lang}.png`) });
    await page.locator("#fbSend").click();
    await expect(page.locator("#fbMsg")).toHaveText(t(lang, "fb_sent"));
    expect(sends(calls).pop().args).toEqual({ p_kind: "event_request", p_body: "I can run it", p_page: "events", p_contact: "both",
      p_whatsapp: "+971501234567", p_topic: "market", p_volunteer: true });
  });
}

test("event request from the My Home drop-down (no kinds offered) is sent as Something Else", async ({ page }) => {
  const { calls } = await stubBackend(page, { rpc: base() });
  await signIn(page);
  await page.goto("home/?tab=app#feedback");
  await expect(page.locator("#fbReason option")).toHaveText(["Idea", "Something's Wrong", "Request a Place", "Request an Event",
    "Suggest Info", "Volunteer for Cats", "Help Question", "Other"]);
  await page.locator("#fbReason").selectOption("event_request");
  await expect(page.locator("#fbTopic")).toHaveCount(0);
  await page.locator('input[name="fbVol"][value="no"]').check();
  await page.locator("#fbBody").fill("Movie night");
  await page.locator("#fbSend").click();
  await expect(page.locator("#fbMsg")).toHaveText("Thank you — sent.");
  expect(sends(calls).pop().args).toEqual({ p_kind: "event_request", p_body: "Movie night", p_page: "home", p_contact: null,
    p_topic: "other", p_volunteer: false });
});

// ---------- row 5: every entry point opens the same form with its reason picked, and sends that reason + page ----------
const ENTRY = [
  { name: "Bookings: Missing a Court or Pitch? Request It", url: "bookings/", rpc: () => courtsBackend().rpc, tap: "#bkRequest",
    label: "Missing a Court or Pitch? Request It", kind: "place_request", pg: "bookings", above: "#bkCourts" },
  { name: "The Community → Info: Suggest Info", url: "community/?tab=info", rpc: () => communityBackend({ config: ALL_ON }).rpc, tap: "#cmSuggest",
    label: "Suggest Info", kind: "info_suggest", pg: "community/info", above: "#cmInfo", go: async (page) => page.locator("#cmTab_info").click() },
  { name: "The Community → Info, nothing there yet: Suggest Info", url: "community/", rpc: () => communityBackend({ config: ALL_ON, pages: [] }).rpc,
    tap: "#cmSuggest", label: "Suggest Info", kind: "info_suggest", pg: "community/info",
    go: async (page) => { await page.locator("#cmTab_info").click(); await expect(page.locator("#cmInfoEmpty")).toBeVisible(); } },
  { name: "The Community → Info: Something out of date? Tell us", url: "community/", rpc: () => communityBackend({ config: ALL_ON }).rpc, tap: "#cmTellUs",
    label: "Tell us", kind: "info_suggest", pg: "community/info", go: async (page) => page.locator("#cmTab_info").click() },
  { name: "Cats (a resident): Volunteer", url: "cats/", tap: "#caVolunteer", label: "Volunteer", kind: "cats_volunteer", pg: "cats",
    rpc: () => ({ jc_cat_places: () => ok({ areas: [], stations: [] }), jc_cats_public: () => ok({ cats: [] }), jc_stray_reports_mine: () => ok([]),
                  jc_cat_programme: () => raise("NOT_ADMIN"), jc_cat_register: () => raise("NOT_ADMIN") }) },
  { name: "Help → Bookings: Didn't Find Your Answer? Ask Us", url: "help/bookings/", tap: "#helpAsk", label: "Didn't Find Your Answer? Ask Us",
    kind: "help_question", pg: "help/bookings" },
  { name: "Help search with no results: Ask Us", url: "help/", tap: "#helpAskNone", label: "Didn't Find Your Answer? Ask Us", kind: "help_question", pg: "help",
    go: async (page) => { await page.locator("#helpQ").fill("zzqqxx"); await expect(page.locator("#helpNone")).toBeVisible();
                                await expect(page.locator("#helpAsk")).toBeHidden(); } },   // one Ask Us, not two
  { name: "Sign-up, Your Home: My Village Isn't Listed", url: "home/", me: MEMBER_NO_HOME, tap: "#villageMissing", label: "My Village Isn't Listed",
    kind: "problem", pg: "signup/village", text: "My village isn't in the list: Marsa",
    go: async (page) => {                                                            // quiet underlined text, still a full tap target (RB3-h2)
      await expect(page.locator("#villageMissing")).toBeVisible();
      expect(await page.locator("#villageMissing").evaluate((b) => { const s = getComputedStyle(b);
        return [b.offsetHeight >= 44, s.backgroundColor, s.borderTopStyle === "none" || s.borderTopWidth === "0px" || s.borderTopColor === "rgba(0, 0, 0, 0)", s.textDecorationLine]; }))
        .toEqual([true, "rgba(0, 0, 0, 0)", true, "underline"]);
    } },
];
for (const e of ENTRY) {
  test(`entry point — ${e.name}`, async ({ page }) => {
    const { calls } = await stubBackend(page, { rpc: base(e.rpc ? e.rpc() : {}, { me: e.me }) });
    await signIn(page);
    await page.goto(e.url);
    if (e.go) await e.go(page);
    await expect(page.locator(e.tap)).toHaveText(e.label);
    if (e.above) {                                                                     // RQT: no scrolling past the list to find it
      const [b, l] = [await page.locator(e.tap).boundingBox(), await page.locator(e.above).boundingBox()];
      expect(b.y + b.height + 8, "above the list, with a gap").toBeLessThanOrEqual(l.y);
    }
    await page.locator(e.tap).click();
    await expect(page.locator("dialog#fbWin")).toBeVisible();
    await expect(page.locator("#fbReason")).toHaveValue(e.kind);
    await expect(page.locator("#fbBody")).toBeFocused();
    if (e.text) await page.locator("#fbBody").pressSequentially("Marsa");             // the line starts with the reason
    else await page.locator("#fbBody").fill("Please add this");
    await page.locator("#fbSend").click();
    await expect(page.locator("#fbMsg")).toHaveText("Thank you — sent.");
    expect(sends(calls).pop().args).toEqual({ p_kind: e.kind, p_body: e.text || "Please add this", p_page: e.pg, p_contact: null });
  });
}

test("Help Ask Us, signed out: the window asks to sign in first and comes back to that Help page", async ({ page }) => {
  const { calls } = await stubBackend(page, { rpc: { jc_config_get: () => ok(ALL_ON) } });
  await page.goto("help/bookings/");
  await page.locator("#helpAsk").click();
  await expect(page.locator("dialog#fbWin .sheethead h2")).toHaveText("Sign in to ask");
  await expect(page.locator("#fbSignIn")).toHaveAttribute("href", /\/account\/\?next=\.\.%2Fhelp%2Fbookings%2F$/);
  await expect(page.locator("#fbForm")).toHaveCount(0);
  expect(sends(calls)).toHaveLength(0);
});

test("module off: no Volunteer button and no Cats / Bookings reason when those sections are off", async ({ page }) => {
  const OFF = Object.assign({}, ALL_ON, { modules: Object.assign({}, HUB_ALL_ON, { cats: { enabled: false }, bookings: { enabled: false } }) });
  await stubBackend(page, { rpc: base({ jc_cat_places: () => ok({ areas: [], stations: [] }) }, { config: OFF }) });
  await signIn(page);
  await page.goto("home/?tab=app#feedback");
  await expect(page.locator("#fbReason option")).toHaveText(["Idea", "Something's Wrong", "Request an Event", "Suggest Info", "Help Question", "Other"]);
  await page.goto("cats/");
  await expect(page.locator("#caOff")).toBeVisible();
  await expect(page.locator("#caVolunteer")).toHaveCount(0);
});

test("footer link: Ideas & Feedback from another page opens the form", async ({ page }) => {
  await stubBackend(page, { rpc: base(courtsBackend().rpc) });
  await signIn(page);
  await page.goto("bookings/");
  await expect(page.locator("#fbLink")).toHaveAttribute("href", "../home/?tab=app#feedback");
  await page.locator("#fbLink").click();
  await expect(page.locator("#fbForm")).toBeVisible();
  await expect(page.locator("#fbBody")).toBeFocused();
});

// ---------- row 4: Organizer Tools → Requests ----------
const RQ = [
  { id: "r1", community: "jubail", kind: "place_request", area: "bookings", home: "Villa 12 · Ain Al Maha", body: "A padel court by Seef?", page: "bookings",
    topic: null, volunteer: null, created_at: "2026-12-20T10:00:00Z", read: false, done: false, contact_hidden: false,
    contact: { via: "email", email: "a@example.com" } },
  { id: "r2", community: "jubail", kind: "event_request", area: "events", home: "Villa 40 · Seef Al Jubail", body: "A Diwali market", page: "events",
    topic: "market", volunteer: true, created_at: "2026-12-21T10:00:00Z", read: false, done: false, contact_hidden: false,
    contact: { via: "whatsapp", whatsapp: "+971501234567" } },
  { id: "r3", community: "jubail", kind: "event_request", area: "events", home: "Villa 41 · Seef Al Jubail", body: "Something new", page: "events",
    topic: "other", volunteer: false, created_at: "2026-12-19T10:00:00Z", read: false, done: false, contact_hidden: false, contact: null },
  // EVL row 4: a gathering, Yes, by email
  { id: "r5", community: "jubail", kind: "event_request", area: "events", home: "Villa 42 · Seef Al Jubail", body: "A neighbours' iftar", page: "events",
    topic: "gathering", volunteer: true, created_at: "2026-12-20T12:00:00Z", read: false, done: false, contact_hidden: false,
    contact: { via: "email", email: "b@example.com" } },
  // FCB: both ways; the server says via "email" for pages cached before FCB
  { id: "r6", community: "jubail", kind: "event_request", area: "events", home: "Villa 43 · Seef Al Jubail", body: "A quiz night", page: "events",
    topic: "gathering", volunteer: true, created_at: "2026-12-19T12:00:00Z", read: false, done: false, contact_hidden: false,
    contact: { via: "email", email: "c@example.com", whatsapp: "+971501112233" } },
  { id: "r4", community: "jubail", kind: "cats_volunteer", area: "cats", home: "Villa 12 · Ain Al Maha", body: "Weekends, Souk", page: "cats",
    topic: null, volunteer: null, created_at: "2026-12-18T10:00:00Z", read: false, done: false, contact_hidden: false, contact: null },
];
// the server's rules (jc_feedback_area_list / _done): the caller's areas only (community admins: all four), open first, newest
// first; a code-only holder gets no contact and contact_hidden where one was given (M2)
function rqBackend(scopes, { codeOnly = false, emails = {} } = {}) {
  const ab = adminBackend({ scopes });
  const items = RQ.map((x) => Object.assign({}, x, emails[x.id] ? { contact: { via: "email", email: emails[x.id] } } : null));
  const areas = ["bookings", "cats", "community", "events"].filter((a) => scopes.includes(a) || scopes.includes("community"));
  const view = () => {
    const mine = items.filter((x) => areas.includes(x.area))
      .sort((a, b) => (a.done - b.done) || b.created_at.localeCompare(a.created_at))
      .map((x) => (codeOnly ? Object.assign({}, x, { contact: null, contact_hidden: !!x.contact }) : x));
    return { areas, open: mine.filter((x) => !x.done).length, items: mine };
  };
  const rpc = Object.assign({}, ab.rpc, {
    jc_config_get: () => ok(ALL_ON),
    jc_feedback_area_list: () => (areas.length ? ok(view()) : raise("NOT_ADMIN")),
    jc_feedback_area_done: (a) => {
      const x = items.find((i) => i.id === a.p_id && areas.includes(i.area));
      if (!x) return raise("NOT_FOUND");
      x.done = a.p_done !== false;
      return ok(view());
    },
  });
  return { rpc };
}

for (const lang of ["en", "ar"]) {
  test(`area requests (${lang}): a Bookings admin sees only Bookings requests, with a tappable email; Mark Done / Not Done`, async ({ page }) => {
    await setLang(page, lang);
    const { calls } = await stubBackend(page, { rpc: rqBackend(["bookings"]).rpc });
    await signIn(page);
    await page.goto("admin/?tab=community");
    await expect(page.locator("#rqOpen b")).toHaveText(t(lang, "fbr_rq_title"));
    await expect(page.locator("#rqOpen small")).toHaveText(t(lang, "fbr_rq_open").replace("{n}", "1"));
    await expect(page.locator("#rqOpen")).toHaveClass(/hot/);
    await page.locator("#rqOpen").click();
    await expect(page.locator("h1")).toHaveText(t(lang, "fbr_rq_title"));
    await expect(page.locator("#rqList > li")).toHaveCount(1);
    const li = page.locator('[data-rqitem="r1"]');
    await expect(li.locator(".fbkind")).toHaveText(t(lang, "fbr_reason_place_request"));
    await expect(li.locator(".fbhead small")).toContainText("Villa 12 · Ain Al Maha");
    await expect(li.locator(".fbbody")).toHaveText("A padel court by Seef?");
    await expect(li.locator(".fbpage").first()).toHaveText("bookings");
    await expect(li.locator("a.fbcontact")).toHaveAttribute("href", "mailto:a@example.com");
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `requests-bookings-${lang}.png`), fullPage: true });
    await li.locator("[data-rq]").click();
    await expect(page.locator(".sub")).toHaveText(t(lang, "fbr_rq_open").replace("{n}", "0"));
    await expect(li.locator("[data-rq]")).toHaveText(t(lang, "fbr_rq_undone"));
    await expect(li).toHaveClass(/read/);
    expect(calls.filter((c) => c.name === "jc_feedback_area_done").pop().args).toEqual({ p_id: "r1", p_done: true });
    await li.locator("[data-rq]").click();
    await expect(page.locator(".sub")).toHaveText(t(lang, "fbr_rq_open").replace("{n}", "1"));
    expect(calls.filter((c) => c.name === "jc_feedback_area_done").pop().args).toEqual({ p_id: "r1", p_done: false });
    await page.locator("#jcBackBtn").click();
    await expect(page.locator("#rqOpen small")).toHaveText(t(lang, "fbr_rq_open").replace("{n}", "1"));
  });

  test(`area requests (${lang}): an Events organizer sees the kind, the organizer answer and the contact; done ones go below`, async ({ page }) => {
    await setLang(page, lang);
    await stubBackend(page, { rpc: rqBackend(["events"]).rpc });
    await signIn(page);
    await page.goto("admin/?tab=community");
    await page.locator("#rqOpen").click();
    await expect(page.locator("#rqList > li")).toHaveCount(4);
    // FCB row 5: both → an email link and a WhatsApp link, one under the other with a gap; one contact → one link
    const links = page.locator('[data-rqitem="r6"] a.fbcontact');
    await expect(links).toHaveText([t(lang, "fbr_rq_email").replace("{e}", "c@example.com"), t(lang, "fbr_rq_wa").replace("{n}", "+971501112233")]);
    await expect(links.nth(0)).toHaveAttribute("href", "mailto:c@example.com");
    await expect(links.nth(1)).toHaveAttribute("href", "https://wa.me/971501112233");
    const [b0, b1] = [await links.nth(0).boundingBox(), await links.nth(1).boundingBox()];
    expect(b1.y - (b0.y + b0.height)).toBeGreaterThanOrEqual(6);
    for (const id of ["r2", "r5"]) await expect(page.locator(`[data-rqitem="${id}"] a.fbcontact`)).toHaveCount(1);
    const r2 = page.locator('[data-rqitem="r2"]'), r3 = page.locator('[data-rqitem="r3"]'), r5 = page.locator('[data-rqitem="r5"]');
    // EVL row 4: the gathering / Yes / email request: kind, answer, home, text and a tappable email
    await expect(r5).toContainText(t(lang, "fbr_rq_kind").replace("{k}", t(lang, "tpl_gathering")));
    await expect(r5).toContainText(t(lang, "fbr_rq_vol_yes"));
    await expect(r5.locator(".fbhead small")).toContainText("Villa 42 · Seef Al Jubail");
    await expect(r5.locator(".fbbody")).toHaveText("A neighbours' iftar");
    await expect(r5.locator("a.fbcontact")).toHaveAttribute("href", "mailto:b@example.com");
    await expect(r2.locator(".fbhead small")).toContainText("Villa 40 · Seef Al Jubail");
    await expect(r2.locator(".fbbody")).toHaveText("A Diwali market");
    await expect(r2.locator(".fbkind")).toHaveText(t(lang, "fbr_reason_event_request"));
    await expect(r2).toContainText(t(lang, "fbr_rq_kind").replace("{k}", t(lang, "tpl_market")));
    await expect(r2).toContainText(t(lang, "fbr_rq_vol_yes"));
    await expect(r2.locator("a.fbcontact")).toHaveAttribute("href", "https://wa.me/971501234567");
    await expect(r3).toContainText(t(lang, "fbr_rq_kind").replace("{k}", t(lang, "fbr_topic_other")));
    await expect(r3).toContainText(t(lang, "fbr_rq_vol_no"));
    await expect(r3.locator(".fbcontact")).toHaveText(t(lang, "fbr_rq_no_contact"));
    await expect(page.locator("#rqList > li").first()).toHaveAttribute("data-rqitem", "r2");   // newest open first
    await r2.locator("[data-rq]").click();
    await expect(page.locator("#rqList > li").last()).toHaveAttribute("data-rqitem", "r2");    // done → below the open ones
    await readable(page, "#rqList > li.read");
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `requests-events-${lang}.png`), fullPage: true });
  });

  test(`code holder (${lang}): a community admin by the shared code sees every request but no contact`, async ({ page }) => {
    await setLang(page, lang);
    await stubBackend(page, { rpc: rqBackend(["community"], { codeOnly: true }).rpc });
    await signIn(page);
    await page.goto("admin/?tab=community");
    await page.locator("#rqOpen").click();
    await expect(page.locator("#rqList > li")).toHaveCount(6);
    await expect(page.locator("a.fbcontact")).toHaveCount(0);
    await expect(page.locator("#rqList")).not.toContainText("a@example.com");
    await expect(page.locator("#rqList")).not.toContainText("971501234567");
    await expect(page.locator("#rqList")).not.toContainText("c@example.com");
    await expect(page.locator("#rqList")).not.toContainText("971501112233");
    for (const id of ["r1", "r2", "r5", "r6"]) await expect(page.locator(`[data-rqitem="${id}"] .fbcontact`)).toHaveText(t(lang, "fbr_rq_hidden"));
    for (const id of ["r3", "r4"]) await expect(page.locator(`[data-rqitem="${id}"] .fbcontact`)).toHaveText(t(lang, "fbr_rq_no_contact"));
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `requests-codeholder-${lang}.png`), fullPage: true });
  });
}

test("area requests: a Cats coordinator gets from the Cats page to Organizer Tools → Requests (Volunteer for Cats only)", async ({ page }) => {
  const r = rqBackend(["cats"]);
  await stubBackend(page, { rpc: Object.assign({}, r.rpc, {
    jc_me_get: (a, c) => (c.signedIn ? ok(Object.assign({}, MEMBER, { admin_scopes: ["cats"], admin_events: [] })) : raise("NOT_SIGNED_IN")),
    jc_cat_places: () => ok({ areas: [], stations: [] }), jc_cats_public: () => ok({ cats: [] }), jc_stray_reports_mine: () => ok([]),
    jc_cat_programme: () => ok({ can_edit: true, areas: [], stations: [], people: [] }), jc_cat_register: () => ok({ cats: [] }),
    jc_cat_reports_list: () => ok([]) }) });
  await signIn(page);
  await page.goto("cats/");
  await page.locator("#caTab_areas").click();
  await page.locator("#caRequests a").click();
  await expect(page).toHaveURL(/\/admin\/\?open=requests$/);
  await expect(page.locator("h1")).toHaveText("Requests");
  await expect(page.locator("#rqList > li")).toHaveCount(1);
  await expect(page.locator('[data-rqitem="r4"] .fbkind')).toHaveText("Volunteer for Cats");
  await page.locator("#jcBackBtn").click();
  await expect(page.locator("#rqOpen small")).toHaveText("1 open");
});

test("area requests: a resident has no Requests row and asks for none", async ({ page }) => {
  const { calls } = await stubBackend(page, { rpc: rqBackend([]).rpc });
  await signIn(page);
  await page.goto("admin/");
  await expect(page.locator("#code")).toBeVisible();
  await expect(page.locator("#rqOpen")).toHaveCount(0);
  expect(calls.filter((c) => c.name === "jc_feedback_area_list")).toHaveLength(0);
});

test("owner inbox fields: the owner's Ideas & Feedback also shows the kind, the organizer answer and the contact", async ({ page }) => {
  const fb = [Object.assign({}, RQ[1], { community_name: "Jubail Commons" }), Object.assign({}, RQ[0], { community_name: "Jubail Commons", read: true }),
    Object.assign({}, RQ.find((x) => x.id === "r6"), { community_name: "Jubail Commons", read: true })];
  const ab = adminBackend({ owner: true, feedback: fb });
  await stubBackend(page, { rpc: Object.assign({}, ab.rpc, { jc_config_get: () => ok(ALL_ON) }) });
  await signIn(page);
  await page.goto("admin/");
  await page.locator("#fbOpen").click();
  const first = page.locator(".fblist li").first();
  await expect(first.locator(".fbkind")).toHaveText("Request an Event");
  await expect(first).toContainText("Kind: Market");
  await expect(first).toContainText("Wants to organize it: Yes");
  await expect(first.locator("a.fbcontact")).toHaveAttribute("href", "https://wa.me/971501234567");
  await expect(page.locator(".fblist li").nth(1).locator("a.fbcontact")).toHaveAttribute("href", "mailto:a@example.com");
  const both = page.locator(".fblist li", { hasText: "A quiz night" }).locator("a.fbcontact");                 // FCB row 5
  await expect(both).toHaveCount(2);
  await expect(both.nth(0)).toHaveAttribute("href", "mailto:c@example.com");
  await expect(both.nth(1)).toHaveAttribute("href", "https://wa.me/971501112233");
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "owner-inbox-en.png"), fullPage: true });
});

// EML: a %-encoded comma would add a second recipient, so such an address is text, never a mailto: link
test("owner inbox: an email with % gets no mailto link and stays readable; a normal one keeps its link", async ({ page }) => {
  const odd = "firstnamemiddlenamelastname%2Cotherperson@communitydomain.com";   // long, with nowhere to break: the picture shows it wraps
  const fb = [["r1", "a+b@example.com"], ["r5", odd]].map(([id, email]) => Object.assign({}, RQ.find((x) => x.id === id),
    { community_name: "Jubail Commons", read: true, contact: { via: "email", email } }));
  const ab = adminBackend({ owner: true, feedback: fb });
  await stubBackend(page, { rpc: Object.assign({}, ab.rpc, { jc_config_get: () => ok(ALL_ON) }) });
  await signIn(page);
  await page.goto("admin/");
  await page.locator("#fbOpen").click();
  const items = page.locator(".fblist li");
  await expect(items.filter({ hasText: "A padel court" }).locator("a.fbcontact")).toHaveAttribute("href", "mailto:a+b@example.com");   // "+" is ordinary: it keeps its link
  const bad = items.filter({ hasText: "iftar" });
  await expect(bad.locator(".fbcontact")).toHaveText(t("en", "fbr_rq_email").replace("{e}", odd));
  await expect(bad.locator('a[href^="mailto:"]')).toHaveCount(0);
  const card = await bad.boundingBox(), txt = await bad.locator(".fbcontact").boundingBox();
  expect(txt.x + txt.width).toBeLessThanOrEqual(card.x + card.width);   // the long address wraps inside its card
  if (SHOTS) await bad.screenshot({ path: path.join(SHOTS, "owner-inbox-odd-email-en.png") });   // the card alone: the tab bar covers part of a full page
});

test("area requests: an email with % gets no mailto link and stays readable; a normal one keeps its link", async ({ page }) => {
  const odd = "firstnamemiddlenamelastname%2Cotherperson@communitydomain.com";
  await stubBackend(page, { rpc: rqBackend(["events"], { emails: { r5: odd } }).rpc });
  await signIn(page);
  await page.goto("admin/?tab=community");
  await page.locator("#rqOpen").click();
  const bad = page.locator('[data-rqitem="r5"]');
  await expect(bad.locator(".fbcontact")).toHaveText(t("en", "fbr_rq_email").replace("{e}", odd));
  await expect(bad.locator('a[href^="mailto:"]')).toHaveCount(0);
  await expect(page.locator('[data-rqitem="r6"] a.fbcontact').first()).toHaveAttribute("href", "mailto:c@example.com");
  const card = await bad.boundingBox(), txt = await bad.locator(".fbcontact").boundingBox();
  expect(txt.x + txt.width).toBeLessThanOrEqual(card.x + card.width);
  if (SHOTS) await bad.screenshot({ path: path.join(SHOTS, "requests-odd-email-en.png") });   // the card alone: the tab bar covers part of a full page
});
