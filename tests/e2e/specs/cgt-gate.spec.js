// CGT — the page uses the gated RPCs, and an out-of-date answer shows the update banner (docs/plans/CGT-contract.md
// rows 6, 7, 8). The server side of the gate is tested in tests/sql/s68_cgt_gate.test.sql.
const path = require("path");
const { test, expect } = require("@playwright/test");
const { stubBackend, ok, raise, MEMBER_NO_HOME, HOME_V12 } = require("./stub");

const BANNER_EN = "A new version of Commons is ready. Tap to refresh.";
const BANNER_AR = "نسخة جديدة من كومنز جاهزة. اضغط للتحديث.";
const GENERIC = /Something went wrong|حدث خطأ ما/;
const OLD = ["jc_join", "jc_home_claim", "jc_invite_accept"];
const SHOTS = path.join(__dirname, "../../../docs/qa/cgt");

const ar = (page) => page.addInitScript(() => { try { localStorage.setItem("jc_lang", "ar"); } catch (e) {} });
const names = (calls, keep) => calls.map((c) => c.name).filter((n) => keep.includes(n));

function joinRpc(extra) {
  const st = { member: false };
  return Object.assign({
    jc_me_get: (a, ctx) => (!ctx.signedIn ? raise("NOT_SIGNED_IN") : st.member ? ok(MEMBER_NO_HOME) : raise("NOT_MEMBER")),
    jc_join_v2: () => { st.member = true; return ok(MEMBER_NO_HOME); },
    jc_display_name_set: () => ok(MEMBER_NO_HOME),
  }, extra || {});
}
function homeRpc(extra) {
  const st = { me: JSON.parse(JSON.stringify(MEMBER_NO_HOME)) };
  return Object.assign({
    jc_me_get: (a, ctx) => (ctx.signedIn ? ok(st.me) : raise("NOT_SIGNED_IN")),
    jc_home_claim_v2: (a) => { st.me = Object.assign({}, st.me, { home: Object.assign({}, HOME_V12, { lat: null, lng: null, pin_set_at: null, number: a.p_number }) }); return ok(st.me); },
    jc_invite_accept_v2: () => { st.me = Object.assign({}, st.me, { home: HOME_V12 }); return ok({ status: "joined", me: st.me }); },
  }, extra || {});
}
async function joinTicked(page) {
  await page.goto("account/?view=join");
  await page.locator("#code").fill("ABCD-EFGH-JK");
  await page.locator("#go").click();
  await page.locator("#email").fill("a@example.com");
  await page.locator("#dname").fill("Sam");
  await page.locator("#password").fill("long-enough-pw");
  await page.locator("#cnsJoin").check();
  await page.locator("#go").click();
}
async function signIn(page) {
  await page.goto("account/");
  await page.locator("#email").fill("a@example.com");
  await page.locator("#password").fill("correct-horse");
  await page.locator("#go").click();
  await expect(page).toHaveURL(/\/commons\/home\/$/);
}
async function claimTicked(page) {
  await signIn(page);
  await page.locator('[data-village="ain-al-maha"]').click();
  await page.locator('[data-type="villa"]').click();
  await page.locator("#number").fill("12");
  await page.locator("#cnsHome").check();
  await page.locator("#go").click();
}
async function inviteTicked(page) {
  await signIn(page);
  await page.goto("home/?invite=TOKEN_abcdefghijklmnop");
  await page.locator("#cnsHome").check();
  await page.locator("#inviteYes").click();
}

// ---------- row 6: the gated RPCs, never the old names ----------
test("row 6: join → signup, record, jc_join_v2; claim → record, jc_home_claim_v2; invite → record, jc_invite_accept_v2; no old names", async ({ page }) => {
  const r = await stubBackend(page, { rpc: joinRpc() });
  await joinTicked(page);
  await expect(page).toHaveURL(/\/commons\/home\/$/);
  expect(names(r.calls, ["signup", "jc_consent_record", "jc_join_v2"])).toEqual(["signup", "jc_consent_record", "jc_join_v2"]);
  expect(names(r.calls, OLD)).toEqual([]);
});

test("row 6: claim and invite use the gated RPCs after the record, never the old names", async ({ page }) => {
  const { calls } = await stubBackend(page, { rpc: homeRpc() });
  await claimTicked(page);
  await expect(page.locator("h1")).toHaveText("Pin Your Home");
  expect(names(calls, ["jc_consent_record", "jc_home_claim_v2"])).toEqual(["jc_consent_record", "jc_home_claim_v2"]);
  expect(names(calls, OLD)).toEqual([]);
});

test("row 6: invite accept → record, then jc_invite_accept_v2; no old name", async ({ page }) => {
  const { calls } = await stubBackend(page, { rpc: homeRpc() });
  await inviteTicked(page);
  await expect(page.locator("#msg")).toHaveText("You've joined Villa 12.");
  expect(names(calls, ["jc_consent_record", "jc_invite_accept_v2"])).toEqual(["jc_consent_record", "jc_invite_accept_v2"]);
  expect(names(calls, OLD)).toEqual([]);
});

// ---------- row 7: APP_OUTDATED / CONSENT_REQUIRED → the update banner, not a generic error ----------
for (const code of ["APP_OUTDATED", "CONSENT_REQUIRED"]) {
  test(`row 7: join answers ${code} → update banner, no generic error; tap reloads`, async ({ page }) => {
    await stubBackend(page, { rpc: joinRpc({ jc_join_v2: () => raise(code) }) });
    await joinTicked(page);
    const banner = page.locator("#jcUpdate");
    await expect(banner).toHaveText(BANNER_EN);
    await expect(page.locator("body")).not.toContainText(GENERIC);
    await Promise.all([page.waitForEvent("load"), banner.click()]);
    await expect(page.locator("#jcUpdate")).toHaveCount(0);   // a fresh page
  });

  test(`row 7: claim answers ${code} → update banner, no generic error`, async ({ page }) => {
    await stubBackend(page, { rpc: homeRpc({ jc_home_claim_v2: () => raise(code) }) });
    await claimTicked(page);
    await expect(page.locator("#jcUpdate")).toHaveText(BANNER_EN);
    await expect(page.locator("body")).not.toContainText(GENERIC);
    await expect(page.locator("#go")).toBeEnabled();
  });

  test(`row 7: invite accept answers ${code} → update banner, stays on the invite, no generic error`, async ({ page }) => {
    await stubBackend(page, { rpc: homeRpc({ jc_invite_accept_v2: () => raise(code) }) });
    await inviteTicked(page);
    await expect(page.locator("#jcUpdate")).toHaveText(BANNER_EN);
    await expect(page.locator("#inviteYes")).toBeVisible();
    await expect(page.locator("body")).not.toContainText(GENERIC);
    // the reload the banner does comes back to the same invite question (code review M1)
    await expect(page).toHaveURL(/[?&]invite=TOKEN_abcdefghijklmnop/);
    await Promise.all([page.waitForEvent("load"), page.locator("#jcUpdate").click()]);
    await expect(page.locator("#inviteYes")).toBeVisible();
  });
}

test("row 7: Arabic: join answers APP_OUTDATED → the Arabic update banner", async ({ page }) => {
  await ar(page);
  await stubBackend(page, { rpc: joinRpc({ jc_join_v2: () => raise("APP_OUTDATED") }) });
  await joinTicked(page);
  await expect(page.locator("#jcUpdate")).toHaveText(BANNER_AR);
  await expect(page.locator("body")).not.toContainText(GENERIC);
});

// ---------- row 8: the same banner a deploy shows ----------
// A "deploy" mid-form = the ETag a page script reports changes between update.js polls (as update.spec.js does).
for (const lang of ["en", "ar"]) {
  test(`row 8: the out-of-date banner is the deploy banner (${lang}) + screenshots`, async ({ page }) => {
    if (lang === "ar") await ar(page);
    await page.addInitScript(() => { window.JC_UPDATE_MS = 300; });
    await stubBackend(page, { rpc: joinRpc({ jc_join_v2: () => raise("APP_OUTDATED") }) });
    let deployed = false;
    await page.route("**/account/account.js", (route) => {
      if (route.request().method() !== "HEAD") return route.continue();
      return route.fulfill({ status: 200, headers: { etag: deployed ? '"v2"' : '"v1"' }, body: "" });
    });
    const isCheck = (r) => r.url().endsWith("/account/account.js") && r.request().method() === "HEAD";
    // deploy path: on the create-account step, typing; the baseline poll has run; then the deploy
    const baseline = page.waitForResponse(isCheck);
    await page.goto("account/?view=join");
    await page.locator("#code").fill("ABCD-EFGH-JK");
    await page.locator("#go").click();
    await page.locator("#email").fill("a@example.com");
    await baseline;
    deployed = true;
    const banner = page.locator("#jcUpdate");
    await expect(banner).toBeVisible({ timeout: 5000 });
    const read = (b) => ({ text: b.textContent, style: b.getAttribute("style"), tag: b.tagName, parent: b.parentElement.tagName });
    const deploy = await banner.evaluate(read);
    await page.screenshot({ path: path.join(SHOTS, `banner-${lang}-deploy.png`) });
    // out-of-date path: a fresh page (no deploy), the join answers APP_OUTDATED
    deployed = false;
    await joinTicked(page);
    await expect(banner).toBeVisible();
    const outdated = await banner.evaluate(read);
    await page.screenshot({ path: path.join(SHOTS, `banner-${lang}-outdated.png`) });
    expect(outdated).toEqual(deploy);
    expect(outdated.text).toBe(lang === "ar" ? BANNER_AR : BANNER_EN);
  });
}
