// T5.2 PR 6 — App health (community admins): jc_admin_report in plain words + open notices.
// The rule under test: a missing / odd value is "couldn't check" — never a green tick.
const { test, expect } = require("@playwright/test");
const { readable } = require("./contrast");
const { stubBackend, ok, raise } = require("./stub");
const { adminBackend, signIn, healthReport, digestHealth } = require("./backends");
const { ORDER } = require("./push-backend");

async function openHealth(page, opts = {}) {
  const ab = adminBackend(Object.assign({ scopes: ["community"], owner: true }, opts));   // the owner sees every row
  const sb = await stubBackend(page, { rpc: ab.rpc });
  await signIn(page);
  await page.goto("admin/?tab=community");
  await page.locator("#healthOpen").click();
  await expect(page.locator("h1")).toHaveText("App Health");
  await expect(page.locator(".hsum")).toBeVisible();
  return { ab, calls: sb.calls };
}
const row = (page, label) => page.locator(".hrow", { hasText: label });

test("all healthy: one ✅ summary, every check in words, notices listed by home label", async ({ page }) => {
  await openHealth(page);
  await expect(page.locator(".hsum")).toHaveText("✅ All good.");
  await expect(row(page, "Hourly backup copy")).toContainText("Last copy 12 min ago.");
  await expect(row(page, "Hourly backup copy")).toHaveClass(/\bok\b/);
  await expect(row(page, "Backup schedule")).toContainText("Last ran 12 min ago.");
  await expect(row(page, "unused accounts")).toContainText("Last ran 10 h ago · 0 removed.");
  await expect(row(page, "expired photos")).toContainText("2 removed");
  await expect(row(page, "Storage (whole platform)")).toContainText(/3\.2 MB\u2069? of \u2066?1 GB\u2069? used \(0\.3%\)\./);
  await expect(row(page, "Page views")).toContainText("412 page views.");
  await expect(row(page, "Locked out right now")).toContainText("Nobody.");
  await expect(row(page, "Wrong codes (whole platform)")).toContainText("3 wrong admin codes · 7 wrong join codes since");
  await expect(row(page, "Activity")).toContainText("14 switch flips · 3 neighbour reports · 2 sign-up changes");
  await expect(row(page, "Notifications")).toContainText("5 sent in the last 24 hours · phones removed (app deleted): 1.");   // WP-c
  await expect(row(page, "Notifications")).toHaveClass(/\bok\b/);
  await expect(page.locator(".hrow")).toHaveCount(11);   // DIG-c3 added the digest
  // notices: the home's label + village, never the account stored in `detail`
  await expect(page.locator("h2", { hasText: "Notices" })).toHaveText("Notices (2)");
  await expect(page.locator(".fblist li").nth(0)).toContainText("Villa 7 · Ain Al Maha");
  await expect(page.locator(".fblist li").nth(0)).toContainText("Someone left this home");
  await expect(page.locator(".fblist li").nth(1)).toContainText("Seef Al Jubail");
  await expect(page.locator(".fblist li").nth(1)).toContainText("pin looks far");
  await expect(page.locator("#view")).not.toContainText("u-secret-123");
  await readable(page, ".fblist li.read");
});

test("problems are named, not hidden: stale backup, failed job, storage near full, broken counter, lockouts", async ({ page }) => {
  const r = healthReport();
  r.snapshot = { last_at: new Date(Date.now() - 300 * 60000).toISOString(), age_minutes: 300, stale: true };
  r.cron = Object.assign({}, r.cron, { last_status: "failed", last_failure: { at: r.cron.last_run_at, message: "ERROR: permission denied <b>x</b>" } });
  r.maintenance.photo_purge = { last_at: r.maintenance.photo_purge.last_at, affected: 0, error: "bucket missing", stale: false, never_run: false };
  r.storage = Object.assign({}, r.storage, { bytes: 900 * 1048576, alert: true });
  r.traffic = { hits_24h: 0, counter_suspect: true };
  r.rate_limited_now = { admin_unlock: 1, join_pre_membership: 2 };
  await openHealth(page, { report: r });
  await expect(page.locator(".hsum")).toHaveText("⚠️ 6 things need a look.");
  await expect(row(page, "Hourly backup copy")).toHaveClass(/\bbad\b/);
  await expect(row(page, "Hourly backup copy")).toContainText("Last copy 5 h ago — it should be hourly.");
  await expect(row(page, "Backup schedule")).toHaveClass(/\bbad\b/);
  await expect(row(page, "Backup schedule").locator("small")).toHaveText("ERROR: permission denied <b>x</b>");   // text, not HTML
  await expect(row(page, "expired photos")).toHaveClass(/\bbad\b/);
  await expect(row(page, "expired photos").locator("small")).toHaveText("bucket missing");
  await expect(row(page, "Storage")).toHaveClass(/\bwarn\b/);
  await expect(row(page, "Page views")).toContainText("the counter may be broken");
  await expect(row(page, "Locked out")).toContainText("1 here after wrong admin codes · 2 on the platform");
});

test("missing or odd values are 'couldn't check', never ✅", async ({ page }) => {
  const r = healthReport();
  r.snapshot = { last_at: "garbage", age_minutes: "x", stale: "no" };
  r.cron = { job_present: true, active: "yes", last_status: "succeeded", last_run_at: "garbage" };
  r.maintenance = { orphan_users: { last_at: "not a date", stale: false } };
  r.storage = { bytes: "lots", limit_bytes: 1073741824 };
  r.traffic = null;
  r.rate_limited_now = { admin_unlock: 0 };
  await openHealth(page, { report: r });
  for (const label of ["Hourly backup copy", "Backup schedule", "unused accounts", "expired photos", "Storage", "Page views", "Locked out"]) {
    await expect(row(page, label)).toHaveClass(/\bunknown\b/);
    await expect(row(page, label)).toContainText("Couldn't check this one.");
    await expect(row(page, label).locator(".hic")).toHaveAttribute("aria-label", "Couldn't check");
  }
  await expect(page.locator(".hsum")).toHaveText("⚠️ 7 things need a look.");
  // the icon is a character in the text colour: the white ❔ all but vanished on a light card (DNB)
  const icon = row(page, "Storage").locator(".hic");
  await expect(icon).toHaveText("?");
  const contrast = () => icon.evaluate((n) => {
    const lum = (c) => { const [r, g, b] = c.match(/[\d.]+/g).map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const ink = lum(getComputedStyle(n).color), card = lum(getComputedStyle(n.closest(".hrow")).backgroundColor);
    return { ratio: (Math.max(ink, card) + 0.05) / (Math.min(ink, card) + 0.05), card: card > 0.5 ? "light" : "dark" };
  });
  for (const mode of ["light", "dark"]) {
    await page.evaluate((m) => { const d = document.documentElement; if (m === "light") d.setAttribute("data-theme", m); else d.removeAttribute("data-theme"); }, mode);
    const c = await contrast();
    expect(c.card).toBe(mode);
    expect(c.ratio, mode).toBeGreaterThanOrEqual(4.5);
  }
});

test("the report failing says so (no rows, no ✅); the notices still load", async ({ page }) => {
  await openHealth(page, { rpc: { jc_admin_report: () => raise("UNKNOWN") } });
  await expect(page.locator(".hsum")).toHaveClass(/\bbad\b/);
  await expect(page.locator(".hsum")).toContainText("Couldn't run the checks.");
  await expect(page.locator(".hrow")).toHaveCount(0);
  await expect(page.locator(".fblist li")).toHaveCount(2);
});

test("Mark Resolved removes the notice; Check Again re-runs the report", async ({ page }) => {
  const { ab, calls } = await openHealth(page);
  await page.locator("[data-notice='11']").click();
  await expect(page.locator(".fblist li")).toHaveCount(1);
  await expect(page.locator("h2", { hasText: "Notices" })).toHaveText("Notices (1)");
  await expect(page.locator("#msg")).toHaveText("Marked resolved.");
  expect(calls.filter((c) => c.name === "jc_admin_notice_resolve").map((c) => c.args)).toEqual([{ p_id: 11 }]);
  const n = calls.filter((c) => c.name === "jc_admin_report").length;
  ab.st.report = healthReport({ traffic: { hits_24h: 0, counter_suspect: true } });   // something changed meanwhile
  await page.locator("#healthRefresh").click();
  await expect.poll(() => calls.filter((c) => c.name === "jc_admin_report").length).toBe(n + 1);
  await expect(page.locator(".hsum")).toHaveText("⚠️ 1 thing needs a look.");
});

test("a flag the server always sends, missing, is 'couldn't check' — not ✅ (broken counter, job error)", async ({ page }) => {
  const r = healthReport({ traffic: { hits_24h: 0 } });
  r.maintenance.orphan_users = { last_at: r.maintenance.orphan_users.last_at, affected: 0, stale: false, never_run: false };   // no `error`
  await openHealth(page, { report: r });
  await expect(row(page, "Page views")).toHaveClass(/\bunknown\b/);
  await expect(row(page, "unused accounts")).toHaveClass(/\bunknown\b/);
});

test("an empty report: ten 'couldn't check' (WP-c added Notifications), no ✅ anywhere", async ({ page }) => {
  await openHealth(page, { report: {} });
  await expect(page.locator(".hrow.unknown")).toHaveCount(10);
  await expect(page.locator(".hsum")).toHaveText("⚠️ 10 things need a look.");
  await expect(page.locator(".hrow.ok")).toHaveCount(0);
});

test("a time in the future (wrong clock somewhere) is not 'fresh'", async ({ page }) => {
  const r = healthReport();
  r.snapshot = { last_at: new Date(Date.now() + 3 * 3600e3).toISOString(), age_minutes: 0, stale: false };
  await openHealth(page, { report: r });
  await expect(row(page, "Hourly backup copy")).toHaveClass(/\bunknown\b/);
});

test("notices that fail to load: the summary is not 'All good'", async ({ page }) => {
  await openHealth(page, { rpc: { jc_admin_notices_list: () => raise("UNKNOWN") } });
  await expect(page.locator(".hsum")).toHaveText("⚠️ 1 thing needs a look.");
  await expect(page.locator("#view")).toContainText("Couldn't load the notices.");
});

test("a bad row in the notices is skipped, the screen still draws", async ({ page }) => {
  const { NOTICES } = require("./backends");
  await openHealth(page, { notices: [null, { kind: "departure" }, NOTICES[0]] });
  await expect(page.locator(".fblist li")).toHaveCount(1);
  await expect(page.locator(".hsum")).toHaveText("✅ All good.");
});

test("resolving a notice someone else already resolved reloads the list", async ({ page }) => {
  const { ab, calls } = await openHealth(page);
  ab.st.notices = ab.st.notices.filter((n) => n.id !== 11);   // another admin got there first
  await page.locator("[data-notice='11']").click();
  await expect(page.locator(".fblist li")).toHaveCount(1);
  await expect(page.locator("h2", { hasText: "Notices" })).toHaveText("Notices (1)");
  expect(calls.filter((c) => c.name === "jc_admin_notices_list").length).toBeGreaterThan(1);
});

test("the grant expired meanwhile (NOT_ADMIN): back to the lock, nothing half-drawn", async ({ page }) => {
  const ab = adminBackend({ scopes: ["community"] });
  await stubBackend(page, { rpc: Object.assign({}, ab.rpc, {
    jc_admin_report: () => { ab.st.scopes = []; return raise("NOT_ADMIN"); } }) });
  await signIn(page);
  await page.goto("admin/?tab=community");
  await page.locator("#healthOpen").click();
  await expect(page.locator("#code")).toBeVisible();
  await expect(page.locator(".hrow")).toHaveCount(0);
});

test("only community admins get the button; back returns to Organizer Tools", async ({ page }) => {
  const ab = adminBackend({ scopes: ["events"] });
  await stubBackend(page, { rpc: ab.rpc });
  await signIn(page);
  await page.goto("admin/");
  await expect(page.locator("#newEv")).toBeVisible();
  await expect(page.locator("#healthOpen")).toHaveCount(0);
});

test("back from App Health returns to Organizer Tools; Arabic labels", async ({ page }) => {
  await openHealth(page);
  await page.locator("#langBtn").click();
  await expect(page.locator("h1")).toHaveText("صحة التطبيق");
  await expect(row(page, "نسخة احتياطية كل ساعة")).toBeVisible();
  await page.locator("#langBtn").click();
  await page.locator("#jcBackBtn").click();
  await expect(page.locator("h1")).toHaveText("Organizer Tools");
});

test("a community admin who isn't the platform owner: no whole-platform rows; lockouts count only this community", async ({ page }) => {
  // the server's non-owner shape (T5.2 hardening): no platform keys; cleanups as ran / stale / failed only
  const r = healthReport({ rate_limited_now: { admin_unlock: 1 } });
  delete r.storage; delete r.failures_since_baseline;
  r.maintenance = {
    orphan_users: { last_at: r.maintenance.orphan_users.last_at, stale: false, never_run: false, failed: false },
    photo_purge: { last_at: r.maintenance.photo_purge.last_at, stale: false, never_run: false, failed: true },
  };
  await openHealth(page, { owner: false, report: r });
  await expect(row(page, "unused accounts")).toHaveClass(/\bok\b/);
  await expect(row(page, "unused accounts")).toContainText("Last ran 10 h ago.");
  await expect(row(page, "expired photos")).toHaveClass(/\bbad\b/);
  await expect(page.locator(".hrow")).toHaveCount(8);
  await expect(row(page, "Storage")).toHaveCount(0);
  await expect(row(page, "Wrong codes")).toHaveCount(0);
  await expect(row(page, "Locked out")).toContainText("1 after wrong admin codes.");
  await expect(page.locator("#view")).not.toContainText("on the platform");
});

test("soft archive: a moderation_spike notice reads as Pets moderation with its counts (community-wide, no home)", async ({ page }) => {
  await openHealth(page, { notices: [{ id: 9, kind: "moderation_spike", home: null, created_at: new Date().toISOString(),
                                       detail: { archives: 9, restores: 2, hides: 3, unhides: "x" } }] });
  await expect(page.locator(".fblist li")).toHaveCount(1);
  await expect(page.locator(".fblist li .fbkind")).toHaveText("Pets moderation");
  await expect(page.locator(".fblist li .fbbody")).toHaveText("A lot of moderation in the last 24 hours: 9 animals archived, 2 restored, 3 sightings hidden, 0 shown again. Check the admin log and talk to the Pets organizers if it looks wrong.");
  await expect(page.locator(".fblist li [data-nhome]")).toHaveCount(0);
});

// ---------- WP-c: the Notifications line (jc_admin_report().push) ----------
const ago = (min) => new Date(Date.now() - min * 60000).toISOString();
const pushReport = (p) => healthReport({ push: Object.assign({ sent_24h: {}, gone_24h: 0, oldest_due_minutes: null, backlog: false,
                                                               last_run_at: null, last_run_failed: false, last_error: null }, p) });

test("WP-c Notifications: stuck queue is red with the minutes; the owner sees the error text", async ({ page }) => {
  await openHealth(page, { report: pushReport({ backlog: true, oldest_due_minutes: 42, last_run_at: ago(41), last_run_failed: true,
                                                last_error: "VAPID_KEY_MISSING" }) });
  await expect(row(page, "Notifications")).toHaveClass(/\bbad\b/);
  await expect(row(page, "Notifications")).toContainText("Stuck: a notification has waited 42 minutes. The platform owner will be emailed.");
  await expect(row(page, "Notifications")).toContainText("VAPID_KEY_MISSING");
  await expect(page.locator(".hsum")).not.toHaveText("✅ All good.");
});

test("WP-c Notifications: a failed last send is amber with counts; a non-owner never sees error text", async ({ page }) => {
  const r = pushReport({ sent_24h: { test: 1 }, gone_24h: 2, last_run_at: ago(3), last_run_failed: true });   // server strips last_error
  delete r.storage; delete r.failures_since_baseline;
  await openHealth(page, { owner: false, report: r });
  await expect(row(page, "Notifications")).toHaveClass(/\bwarn\b/);
  await expect(row(page, "Notifications")).toContainText("Last send had a problem 3 min ago · 1 sent in 24 hours · phones removed: 2.");
});

test("WP-c Notifications: nothing sent yet is green; an odd shape is 'couldn't check', never green; Arabic", async ({ page }) => {
  await openHealth(page, { report: pushReport({}) });
  await expect(row(page, "Notifications")).toHaveClass(/\bok\b/);
  await expect(row(page, "Notifications")).toContainText("0 sent in the last 24 hours · phones removed (app deleted): 0.");
  await page.locator("#langBtn").click();
  await expect(row(page, "الإشعارات")).toContainText("أُرسل 0 خلال آخر 24 ساعة");
});

for (const [name, push] of [
  ["no push block", undefined],
  ["sent_24h not an object", { sent_24h: "x" }],
  ["a non-number count inside sent_24h", { sent_24h: { test: "x" } }],
  ["gone_24h missing", { gone_24h: undefined }],
  ["backlog not a boolean", { backlog: "false" }],
  ["last_run_failed missing", { last_run_failed: undefined }],
]) {
  test("WP-c Notifications: " + name + " is 'couldn't check', never green", async ({ page }) => {
    const r = push === undefined ? healthReport() : pushReport(push);
    if (push === undefined) delete r.push;
    await openHealth(page, { report: r });
    await expect(row(page, "Notifications")).toHaveClass(/\bunknown\b/);
  });
}

test("WP-c Notifications: a non-owner never sees error text, even if a report carried it", async ({ page }) => {
  const r = pushReport({ last_run_at: ago(3), last_run_failed: true, last_error: "SECRET_DETAIL" });
  delete r.storage; delete r.failures_since_baseline;
  await openHealth(page, { owner: false, report: r });
  await expect(row(page, "Notifications")).toHaveClass(/\bwarn\b/);
  await expect(page.locator("#view")).not.toContainText("SECRET_DETAIL");
});

// NTF-c row 6: a notification that couldn't be queued is listed under its own section's name, for every kind there is
for (const lang of ["en", "ar"]) {
  test(`a notification that couldn't be queued names its section, whichever kind it is (${lang})`, async ({ page }) => {
    const NAMES = { booking: ["Bookings", "الحجوزات"], pet: ["Pets", "الحيوانات الأليفة"], parcel: ["The Community", "المجتمع"], market: ["Marketplace", "السوق"], borrow: ["Borrow", "استعارة"],
      home: ["Your Home", "منزلك"], cat: ["Cats", "القطط"], admin: ["Organizer Tools", "أدوات المنظمين"] };
    const kinds = ORDER.filter((k) => !k.startsWith("event_"));
    expect(kinds.slice(-10)).toEqual(["home_member", "cat_report", "cat_vet_due", "cat_incident", "cat_problem", "admin_pin", "admin_left", "admin_reports", "admin_moderation", "admin_full"]);
    await openHealth(page, { notices: kinds.map((k, i) => ({ id: 100 + i, kind: "push_failed", created_at: "2026-12-28T05:00:00Z", home: null, detail: { kind: k, error: "42P01" } })) });
    if (lang === "ar") await page.locator("#langBtn").click();
    const at = lang === "en" ? 0 : 1;
    await expect(page.locator(".fblist li .fbkind")).toHaveText(kinds.map((k) => NAMES[k.split("_")[0]][at]));
  });
}

// ── DIG-c3 (docs/plans/DIG-c3-contract.md): the digest email, for the platform owner ──
const fs = require("fs"), path = require("path");
const DAY = new Date(Date.now() - 86400000).toISOString();
const ON = { hold: null, alarms: [], communities_on: 2, readers: { daily: 12, weekly: 30 }, last_run: { day: "2026-12-30", over: true, sent: 40, failed: 1, nothing: 3 },
  week: { sent: 250, failed: 4, bounced: 3, reported: 1, stopped: 2, confirmed: 9 }, codes: { today: 5, resend_today: 41, full: false, over: null }, accepted_at: DAY, blocked: 2 };
const alarm = (id, what, why = null) => ({ id, what, why, at: DAY });
const KINDS = (() => {       // the kinds of alarm the database allows: the last migration that says so
  const dir = path.join(__dirname, "../../../supabase/commons/migrations");
  let last;
  for (const f of fs.readdirSync(dir).sort()) for (const m of fs.readFileSync(path.join(dir, f), "utf8").matchAll(/jc_digest_alarms_what_check check \(what in \(([^)]*)\)/g)) last = m[1];
  return [...last.matchAll(/'(\w+)'/g)].map((m) => m[1]);
})();
const asks = (page, yes = true) => { const said = []; page.on("dialog", (d) => { said.push(d.message()); return yes ? d.accept() : d.dismiss(); }); return said; };
const digRow = (page) => page.locator(".hrow").filter({ has: page.locator("b", { hasText: /^(Email digest|النشرة البريدية)$/ }) });

test("DIG-c3: only the platform owner sees the digest; nobody else's App Health asks for it", async ({ page }) => {
  const { calls } = await openHealth(page, { owner: false });
  await expect(page.locator("#view")).not.toContainText("digest");
  expect(calls.filter((c) => /digest/.test(c.name || c.fn || JSON.stringify(c)))).toEqual([]);
});

test("DIG-c3: the numbers, in English and Arabic", async ({ page }) => {
  await openHealth(page, { dig: digestHealth(ON) });
  await expect(digRow(page)).toHaveClass(/\bok\b/);
  await expect(digRow(page)).toContainText("Running.");
  const n = page.locator("#dghNumbers li");
  await expect(n.nth(0)).toHaveText("Communities with the digest: 2");
  await expect(n.nth(1)).toContainText("12 Daily, 30 Weekly");
  await expect(n.nth(2)).toContainText(/Wed,? 30 Dec: 40 sent, 1 failed, 3 with nothing to say/);
  await expect(n.nth(3)).toHaveText("Digests in the last 7 days: 250 sent, 4 failed, 3 came back, 1 marked as spam");
  await expect(n.nth(4)).toHaveText("People in the last 7 days: 9 confirmed, 2 turned it off");
  await expect(n.nth(5)).toHaveText("Code emails today: 5. Resend counts 41 emails. They stop for the day when either reaches 70.");
  await expect(n.nth(6)).toContainText("Resend last accepted a digest or a code:");
  await expect(page.locator("#dgh h3", { hasText: "Blocked addresses: 2" })).toBeVisible();
  await expect(page.locator("#dghBlocked li")).toHaveCount(6);
  await expect(page.locator("#dghBlocked")).toContainText("came back");
  await expect(page.locator("#dghAlarms, #dghCodes, #dghSeen, #dghResume")).toHaveCount(0);
  await page.locator("#langBtn").click();
  await expect(digRow(page)).toContainText("تعمل.");
  await expect(page.locator("#dghBlocked li")).toHaveCount(6);
  await expect(page.locator("#dgh")).not.toContainText("adm_dg_");
});

for (const [name, over, st, text] of [
  ["a hold Commons set", { hold: { id: 1, by_hand: false, at: DAY }, alarms: [alarm(1, "bounces")], red: ["hold", "alarms"] }, "bad", "Commons stopped it by itself. There are new warnings."],
  ["a hold Commons set, should the server not call it red", { hold: { id: 1, by_hand: false, at: DAY }, alarms: [alarm(1, "bounces")] }, "bad", "Commons stopped it by itself."],
  ["a run that never started", { red: ["no_run"] }, "bad", "This morning's digest never started."],
  ["a run that never finished", { red: ["run_open"] }, "bad", "never finished"],
  ["a warning not read", { red: ["alarms"], alarms: [alarm(3, "webhook")] }, "bad", "There are new warnings."],
  ["codes stopped", { red: ["codes"], codes: { today: 1, resend_today: 1, full: false, over: "codes" } }, "bad", "Codes have stopped."],
  ["the watch silent", { red: ["watch"] }, "bad", "isn't running"],
  ["a problem this app has no words for", { red: ["new_thing"] }, "bad", "Something is wrong."],
  ["stopped by hand, and then a reason of Commons' own", { hold: { id: 4, by_hand: true, at: DAY }, alarms: [alarm(5, "bounces"), alarm(4, "by_hand")], red: ["hold", "alarms"] }, "bad", "Stopped by hand, and Commons now has its own reason to keep it stopped. There are new warnings."],
  ["on hold by hand", { hold: { id: 4, by_hand: true, at: DAY }, alarms: [alarm(4, "by_hand")] }, "info", "Stopped by hand. Nobody gets a digest."],
  ["on in no community", { communities_on: 0 }, "info", "Not on in any community yet."],
  ["both", { hold: { id: 4, by_hand: true, at: DAY }, alarms: [alarm(4, "by_hand")], communities_on: 0 }, "info", "Stopped by hand, and not on in any community yet."],
]) test("DIG-c3: the row's state: " + name, async ({ page }) => {
  await openHealth(page, { dig: digestHealth(Object.assign({}, ON, over)) });
  await expect(digRow(page)).toHaveClass(new RegExp("\\b" + st + "\\b"));
  await expect(digRow(page)).toContainText(text);
  await expect(page.locator(".hsum")).toHaveText(st === "bad" ? "⚠️ 1 thing needs a look." : "✅ All good.");
});

test("DIG-c3: each field left out or odd in turn is 'couldn't check', without buttons, never OK", async ({ page }) => {
  const { ab } = await openHealth(page, { dig: digestHealth(ON) });
  await expect(digRow(page)).toHaveClass(/\bok\b/);
  const paths = (o, at = []) => Object.entries(o).flatMap(([k, v]) => [[...at, k], ...(v && typeof v === "object" && !Array.isArray(v) ? paths(v, [...at, k]) : [])]);
  const full = digestHealth(Object.assign({}, ON, { hold: { id: 4, by_hand: true, at: DAY }, alarms: [alarm(4, "by_hand")] }));
  const wrong = await page.evaluate(([f, ps]) => {
    const bad = [];
    for (const p of ps) for (const how of ["out", "odd"]) {
      const d = JSON.parse(JSON.stringify(f)); let o = d;
      for (const k of p.slice(0, -1)) o = o[k];
      if (how === "out") delete o[p[p.length - 1]]; else o[p[p.length - 1]] = { x: "odd" };
      health.dig = { d };
      if (dghRow().st !== "unknown" || dghHtml().includes("<button")) bad.push(how + " " + p.join("."));
    }
    for (const a of [null, {}, { id: 1 }, { id: "1", what: "x", at: f.generated_at }]) { health.dig = { d: Object.assign({}, f, { alarms: [a] }) }; if (dghRow().st !== "unknown") bad.push("alarm " + JSON.stringify(a)); }
    for (const x of [null, [], "x", 1]) { health.dig = { d: x }; if (dghRow().st !== "unknown") bad.push(JSON.stringify(x)); }
    health.dig = { d: f }; if (dghRow().st !== "info") bad.push("the whole answer isn't read");
    return bad;
  }, [full, paths(full)]);
  expect(wrong).toEqual([]);
  ab.st.dig = {}; await page.locator("#healthRefresh").click();
  await expect(digRow(page)).toHaveClass(/\bunknown\b/);
  await expect(page.locator("#dghFailed")).toBeVisible();
  await expect(page.locator(".hsum")).toHaveText("⚠️ 1 thing needs a look.");
});

test("DIG-c3: every alarm the database can raise has its own sentence, in English and Arabic", async ({ page }) => {
  expect(KINDS.length).toBeGreaterThan(18);
  await openHealth(page);
  for (const lang of ["en", "ar"]) {
    if (lang === "ar") await page.locator("#langBtn").click();
    const said = await page.evaluate((ks) => { const all = ks.map((what) => dghAlarm({ what })).concat(["key", "limit", "domain", "closed"].map((why) => dghAlarm({ what: "refused", why }))); return { all, other: dghAlarm({ what: "zzz" }) }; }, KINDS);
    expect(new Set(said.all).size, lang).toBe(KINDS.length + 4);
    expect(said.all).not.toContain(said.other);
    for (const s of said.all) expect(s).not.toMatch(/adm_dg_/);
  }
});

test("DIG-c3: in Arabic no number is pulled to the wrong side of a Latin name", async ({ page }) => {
  await openHealth(page, { dig: digestHealth(ON) });
  await page.locator("#langBtn").click();
  await expect(page.locator("#dghNumbers li")).toHaveCount(7);
  // "Resend: 31" is read as one left-to-right piece, unless a right-to-left mark stands between them
  for (const s of await page.locator("#dgh li").allTextContents()) expect(s).not.toMatch(/[A-Za-z][^\p{L}\u200f]*\d/u);
});

test("DIG-c3: Stop asks once; a No does nothing", async ({ page }) => {
  const { ab } = await openHealth(page, { dig: digestHealth(ON) });
  page.once("dialog", (d) => d.dismiss()); await page.locator("#dghStop").click();
  await expect(page.locator("#dghStop")).toBeEnabled(); expect(ab.st.dig.hold).toBe(null);
  let said; page.once("dialog", (d) => { said = d.message(); return d.accept(); }); await page.locator("#dghStop").click();
  await expect(page.locator("#msg")).toHaveText("Stopped. Nobody gets a digest.");
  expect(said).toContain("for everyone, in every community");
  await expect(digRow(page)).toHaveClass(/\binfo\b/);
  await expect(page.locator("#dghStop")).toHaveCount(0);
  await expect(page.locator("#dghResume")).toBeVisible();
});

test("DIG-c3: Resume shows why it stopped; something new in between is shown, not wiped", async ({ page }) => {
  const held = { hold: { id: 7, by_hand: false, at: DAY }, red: ["hold", "alarms"], alarms: [alarm(8, "refused", "key"), alarm(7, "bounces")] };
  const { ab } = await openHealth(page, { dig: digestHealth(Object.assign({}, ON, held)) });
  await expect(page.locator("#dghAlarms li")).toHaveCount(2);
  await expect(page.locator("#dghAlarms")).toContainText("Resend refused us: the key.");
  const said = asks(page);
  ab.st.dig = Object.assign({}, ab.st.dig, { alarms: [alarm(9, "reports"), ...ab.st.dig.alarms] });
  await page.locator("#dghResume").click();
  await expect(page.locator("#msg")).toContainText("Something new came in, so nothing was changed.");
  expect(said[0]).toContain("Too many digests came back."); expect(said[0]).toContain("Resend refused us: the key.");
  await expect(page.locator("#dghAlarms li")).toHaveCount(3);
  await expect(page.locator("#dghAlarms")).toContainText("marked as spam more than once");
  expect(ab.st.dig.hold.id).toBe(7);
  await page.locator("#dghResume").click();
  await expect(page.locator("#msg")).toHaveText("Resumed.");
  expect(said[1]).toContain("marked as spam more than once");
  await expect(digRow(page)).toHaveClass(/\bok\b/);
  await expect(page.locator("#dghAlarms")).toHaveCount(0);
});

test("DIG-c3: codes again, and warnings marked as read, each with its own question", async ({ page }) => {
  await openHealth(page, { dig: digestHealth(Object.assign({}, ON, { red: ["codes", "alarms"], alarms: [alarm(6, "webhook"), alarm(5, "code_report")], codes: { today: 9, resend_today: 9, full: false, over: "code_report" } })) });
  await expect(page.locator("#dghNumbers")).toContainText("They have stopped until you start them again.");
  const said = asks(page);
  await page.locator("#dghCodes").click();
  await expect(page.locator("#msg")).toHaveText("Codes go out again.");
  expect(said[0]).toContain("Resend still counts it"); expect(said[0]).toContain("A code was marked as spam");
  await expect(page.locator("#dghAlarms li")).toHaveCount(1);
  await page.locator("#dghSeen").click();
  await expect(page.locator("#msg")).toHaveText("Marked as read.");
  expect(said[1]).toContain("Nothing else changes");
  await expect(page.locator("#dghAlarms, #dghSeen, #dghCodes")).toHaveCount(0);
});

test("DIG-c3: an answer that got lost: the state is read again, so a stop that arrived is shown", async ({ page }) => {
  let st;
  ({ ab: { st } } = await openHealth(page, { dig: digestHealth(ON), rpc: { jc_digest_pause: () => { st.dig = digestHealth({ communities_on: 2 }); return raise("UNKNOWN"); } } }));
  asks(page);
  await page.locator("#dghStop").click();
  await expect(page.locator("#msg")).toHaveClass(/\berr\b/);
  await expect(page.locator("#dghResume")).toBeVisible();
  await expect(page.locator("#dghResume")).toBeEnabled();
});

test("DIG-c3: marking as read in a stop by Commons: its reason stays, the button goes", async ({ page }) => {
  await openHealth(page, { dig: digestHealth(Object.assign({}, ON, { hold: { id: 7, by_hand: false, at: DAY }, red: ["hold", "alarms"], alarms: [alarm(9, "webhook"), alarm(7, "bounces")] })) });
  asks(page);
  await page.locator("#dghSeen").click();
  await expect(page.locator("#msg")).toHaveText("Marked as read.");
  await expect(page.locator("#dghAlarms li")).toHaveCount(1);
  await expect(page.locator("#dghAlarms")).toContainText("Too many digests came back.");
  await expect(page.locator("#dghSeen")).toHaveCount(0);
  await expect(page.locator("#dghResume")).toBeVisible();
});

for (const [name, over, says] of [
  ["a stop by Commons stops codes too", { hold: { id: 7, by_hand: false, at: DAY }, red: ["hold"], alarms: [alarm(7, "bounces")] }, "They have stopped until you resume sending."],
  ["a stop by hand doesn't", { hold: { id: 4, by_hand: true, at: DAY }, alarms: [alarm(4, "by_hand")] }, "They stop for the day when either reaches 70."],
  ["the day is full", { codes: { today: 70, resend_today: 70, full: true, over: null } }, "They have stopped until tomorrow."],
  ["the day is full and they were stopped: tomorrow won't help", { red: ["codes"], codes: { today: 70, resend_today: 70, full: true, over: "codes" } }, "They have stopped until you start them again."],
]) test("DIG-c3: what is said about codes: " + name, async ({ page }) => {
  await openHealth(page, { dig: digestHealth(Object.assign({}, ON, over)) });
  await expect(page.locator("#dghNumbers li").nth(5)).toContainText(says);
  await expect(page.locator("#dghNumbers li").nth(5)).toHaveText(/^[^.]+\.[^.]+\.[^.]+\.$/);                 // one sentence about it, not two
});

for (const [name, over, says] of [
  ["during a stop by Commons", { hold: { id: 7, by_hand: false, at: DAY }, red: ["hold", "codes"], alarms: [alarm(7, "reports")], codes: { today: 1, resend_today: 1, full: false, over: "codes" } }, "Done. Codes go out once you resume sending."],
  ["on a full day", { red: ["codes"], codes: { today: 70, resend_today: 70, full: true, over: "codes" } }, "Done. Codes go out again from tomorrow."],
]) test("DIG-c3: codes again doesn't say they go out when they don't: " + name, async ({ page }) => {
  await openHealth(page, { dig: digestHealth(Object.assign({}, ON, over)) });
  asks(page);
  await page.locator("#dghCodes").click();
  await expect(page.locator("#msg")).toHaveText(says);
});

test("DIG-c3: a stop that fails after they left App Health is said by name", async ({ page }) => {
  let go; const held = new Promise((r) => { go = r; });
  await openHealth(page, { dig: digestHealth(ON), rpc: { jc_digest_pause: async () => { await held; return raise("UNKNOWN"); } } });
  asks(page);
  await page.locator("#dghStop").click(); await page.locator("#jcBackBtn").click();
  await expect(page.locator("#healthOpen")).toBeVisible(); go();
  await expect(page.locator("#msg")).toHaveText("The change to the email digest may not have worked. Check it in App Health.");
});

test("DIG-c3: the question leads with why it stopped, and has no empty list; codes again is refused when something new came in", async ({ page }) => {
  const many = [...Array(9)].map((_, i) => alarm(20 - i, "code_lost"));
  const { ab } = await openHealth(page, { dig: digestHealth(Object.assign({}, ON, { hold: { id: 7, by_hand: false, at: DAY }, red: ["hold", "alarms"], alarms: [...many, alarm(7, "bounces")] })) });
  const said = asks(page, false);
  await page.locator("#dghResume").click();
  expect(said[0]).toMatch(/Open warnings:\n\u2022 Too many digests came back\./); expect(said[0]).toContain("And 2 more.");
  ab.st.dig = digestHealth(Object.assign({}, ON, { red: ["codes"], codes: { today: 1, resend_today: 1, full: false, over: "codes" } }));
  await page.locator("#healthRefresh").click(); await page.locator("#dghCodes").click();
  expect(said[1]).toMatch(/Resend still counts it\.$/);
  page.removeAllListeners("dialog"); asks(page);
  ab.st.dig = Object.assign({}, ab.st.dig, { red: ["codes", "alarms"], alarms: [alarm(30, "code_report")] });
  await page.locator("#dghCodes").click();
  await expect(page.locator("#msg")).toContainText("Something new came in, so nothing was changed.");
  await expect(page.locator("#dghAlarms")).toContainText("A code was marked as spam");
});

for (const fails of [false, true]) test("DIG-c3: pressed twice, left and opened again while it runs: one write, and the screen shows how it ended" + (fails ? " (it failed)" : ""), async ({ page }) => {
  let go, n = 0, st; const held = new Promise((r) => { go = r; });
  ({ ab: { st } } = await openHealth(page, { dig: digestHealth(ON), rpc: { jc_digest_pause: async () => { n++; await held; if (fails) return raise("UNKNOWN"); st.dig = digestHealth({ communities_on: 2 }); return ok(st.dig); } } }));
  asks(page);
  await page.evaluate(() => { const b = document.getElementById("dghStop"); b.click(); b.click(); });
  await expect.poll(() => n).toBe(1);
  await page.locator("#jcBackBtn").click();
  await page.locator("#healthOpen").click();
  await expect(page.locator("#dghStop")).toBeVisible();                    // read before the write arrived
  await page.locator("#dghStop").click();
  go();
  if (fails) { await expect(page.locator("#msg")).toHaveClass(/\berr\b/); await expect(page.locator("#dghStop")).toBeEnabled(); }
  else await expect(page.locator("#dghResume")).toBeEnabled();
  expect(n).toBe(1);
});
