// CNS — the join tick box and the home-location acknowledgement (docs/plans/CNS-contract.md rows 1-3).
// Each is required, recorded with its version right before the step's own call, and a failed record stops the step.
const { test, expect } = require("@playwright/test");
const { stubBackend, ok, raise, MEMBER_NO_HOME, HOME_V12 } = require("./stub");

// SGN (2026-12-19): Zeeshan's simpler wording and one short error for both boxes
const JOIN_TEXT = "I am 18 or over. I have read the Privacy Policy and agree to the Terms of Use";
const JOIN_TEXT_AR = "عمري 18 عاماً أو أكثر. قرأت سياسة الخصوصية وأوافق على شروط الاستخدام";
const HOME_TEXT = "I understand that neighbours will see my house number on the community map";
const HOME_TEXT_AR = "أفهم أن الجيران سيرون رقم منزلي على خريطة المجتمع";
const JOIN_ERR = "Please tick the box to continue.";
const HOME_ERR = "Please tick the box to continue.";

const VERSION = "2027-01-01";   // LGH: Privacy Policy 1.2, Terms 1.1 (JC_CNS_VERSION)

const ar = (page) => page.addInitScript(() => { try { localStorage.setItem("jc_lang", "ar"); } catch (e) {} });
const names = (calls, keep) => calls.map((c) => c.name).filter((n) => keep.includes(n));

// jc_me_get: NOT_MEMBER until jc_join_v2 works (the real server's behaviour)
function joinRpc(extra) {
  const st = { member: false };
  return Object.assign({
    jc_me_get: (a, ctx) => (!ctx.signedIn ? raise("NOT_SIGNED_IN") : st.member ? ok(MEMBER_NO_HOME) : raise("NOT_MEMBER")),
    jc_join_v2: () => { st.member = true; return ok(MEMBER_NO_HOME); },
    jc_display_name_set: () => ok(MEMBER_NO_HOME),
  }, extra || {});
}
async function toAccountStep(page) {
  await page.goto("account/?view=join");
  await page.locator("#code").fill("ABCD-EFGH-JK");
  await page.locator("#go").click();
  await page.locator("#email").fill("a@example.com");
  await page.locator("#dname").fill("Sam");
  await page.locator("#password").fill("long-enough-pw");
}

// ---------- row 1: the create-account step ----------
test("row 1: join box text + links; unticked → error and no sign-up; ticked → signup, record, jc_join_v2 in order", async ({ page }) => {
  const { calls } = await stubBackend(page, { rpc: joinRpc() });
  await toAccountStep(page);
  const box = page.locator("label.check:has(#cnsJoin)");
  await expect(box).toHaveText(JOIN_TEXT);
  await expect(page.locator("#cnsJoin")).not.toBeChecked();
  await expect(box.locator("a").nth(0)).toHaveAttribute("href", "../legal/privacy/");
  await expect(box.locator("a").nth(1)).toHaveAttribute("href", "../legal/terms/");
  await expect(box).not.toContainText(/Supabase|Cloudflare|Resend|India|United States/);   // refers to the policy only
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveText(JOIN_ERR);
  expect(calls.some((c) => c.name === "signup")).toBe(false);
  await page.locator("#cnsJoin").check();
  await page.locator("#go").click();
  await expect(page).toHaveURL(/\/commons\/home\/$/);
  expect(names(calls, ["signup", "jc_consent_record", "jc_join_v2"])).toEqual(["signup", "jc_consent_record", "jc_join_v2"]);
  expect(calls.find((c) => c.name === "jc_consent_record").args).toEqual({ p_kind: "join", p_version: VERSION });
});

test("row 1: the record fails after a successful sign-up → no jc_join_v2, error shown, box still ticked on the code step", async ({ page }) => {
  const { calls } = await stubBackend(page, { rpc: joinRpc({ jc_consent_record: () => raise("BAD_VERSION") }) });
  await toAccountStep(page);
  await page.locator("#cnsJoin").check();
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveText("This page is out of date. Reload it and try again.");
  expect(calls.some((c) => c.name === "signup")).toBe(true);
  expect(calls.some((c) => c.name === "jc_join_v2")).toBe(false);
  await expect(page.locator("#cnsJoin")).toBeChecked();       // signed in, not a member: the code step, box as ticked
  await expect(page).toHaveURL(/account\//);
});

test("row 1: Arabic, right-to-left: the same box and error", async ({ page }) => {
  await ar(page);
  const { calls } = await stubBackend(page, { rpc: joinRpc() });
  await toAccountStep(page);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("label.check:has(#cnsJoin)")).toHaveText(JOIN_TEXT_AR);
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveText("يرجى وضع علامة في المربع للمتابعة.");
  expect(calls.some((c) => c.name === "signup")).toBe(false);
});

// ---------- row 2: signed in, not a member yet (the join-code step) ----------
test("row 2: signed-in not-member: box required on the code step; record before jc_join_v2; a failed record → no jc_join_v2", async ({ page }) => {
  let fail = true;
  const { calls } = await stubBackend(page, { rpc: joinRpc({
    jc_consent_record: () => (fail ? raise("NETWORK_GLITCH") : ({ status: 204, body: null })) }) });
  await page.goto("account/");
  await page.locator("#email").fill("a@example.com");
  await page.locator("#password").fill("correct-horse");
  await page.locator("#go").click();
  await expect(page.locator("#cnsJoin")).toBeVisible();          // NOT_MEMBER → the code step, with the box
  await expect(page.locator("#cnsJoin")).not.toBeChecked();
  await page.locator("#code").fill("ABCD-EFGH-JK");
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveText(JOIN_ERR);
  expect(calls.some((c) => c.name === "jc_consent_record" || c.name === "jc_join_v2")).toBe(false);
  await page.locator("#cnsJoin").check();
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveText("Something went wrong. Try again in a moment.");
  expect(calls.some((c) => c.name === "jc_join_v2")).toBe(false);
  fail = false;
  await page.locator("#go").click();
  await expect(page).toHaveURL(/\/commons\/home\/$/);
  expect(names(calls, ["jc_consent_record", "jc_join_v2"])).toEqual(["jc_consent_record", "jc_consent_record", "jc_join_v2"]);
});

// ---------- row 3: the home-claim step and the invite ----------
function homeRpc(extra) {
  const st = { me: JSON.parse(JSON.stringify(MEMBER_NO_HOME)) };
  return Object.assign({
    jc_me_get: (a, ctx) => (ctx.signedIn ? ok(st.me) : raise("NOT_SIGNED_IN")),
    jc_home_claim_v2: (a) => { st.me = Object.assign({}, st.me, { home: Object.assign({}, HOME_V12, { lat: null, lng: null, pin_set_at: null, number: a.p_number }) }); return ok(st.me); },
    jc_invite_accept_v2: () => { st.me = Object.assign({}, st.me, { home: HOME_V12 }); return ok({ status: "joined", me: st.me }); },
  }, extra || {});
}
async function signIn(page) {
  await page.goto("account/");
  await page.locator("#email").fill("a@example.com");
  await page.locator("#password").fill("correct-horse");
  await page.locator("#go").click();
  await expect(page).toHaveURL(/\/commons\/home\/$/);
}
async function fillClaim(page) {
  await page.locator('[data-village="ain-al-maha"]').click();
  await page.locator('[data-type="villa"]').click();
  await page.locator("#number").fill("12");
}

test("row 3: claim: box required above Continue; unticked → error, no claim; ticked → record, then jc_home_claim_v2", async ({ page }) => {
  const { calls } = await stubBackend(page, { rpc: homeRpc() });
  await signIn(page);
  await fillClaim(page);
  await expect(page.locator("label.check:has(#cnsHome)")).toHaveText(HOME_TEXT);
  await expect(page.locator("#cnsHome")).not.toBeChecked();
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveText(HOME_ERR);
  expect(calls.some((c) => c.name === "jc_home_claim_v2" || c.name === "jc_consent_record")).toBe(false);
  await page.locator("#cnsHome").check();
  await page.locator("#go").click();
  await expect(page.locator("h1")).toHaveText("Pin Your Home");
  expect(names(calls, ["jc_consent_record", "jc_home_claim_v2"])).toEqual(["jc_consent_record", "jc_home_claim_v2"]);
  expect(calls.find((c) => c.name === "jc_consent_record").args).toEqual({ p_kind: "home_location", p_version: VERSION });
});

test("row 3: claim: a failed record → no jc_home_claim_v2, error shown", async ({ page }) => {
  const { calls } = await stubBackend(page, { rpc: homeRpc({ jc_consent_record: () => raise("NETWORK_GLITCH") }) });
  await signIn(page);
  await fillClaim(page);
  await page.locator("#cnsHome").check();
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveText("Something went wrong. Try again in a moment.");
  await expect(page.locator("#go")).toBeEnabled();
  expect(calls.some((c) => c.name === "jc_home_claim_v2")).toBe(false);
});

test("row 3: invite: box required; a failed record → no accept; then record before jc_invite_accept_v2", async ({ page }) => {
  let fail = true;
  const { calls } = await stubBackend(page, { rpc: homeRpc({
    jc_consent_record: () => (fail ? raise("NETWORK_GLITCH") : ({ status: 204, body: null })) }) });
  await signIn(page);
  await page.goto("home/?invite=TOKEN_abcdefghijklmnop");
  await expect(page.locator("label.check:has(#cnsHome)")).toHaveText(HOME_TEXT);
  await page.locator("#inviteYes").click();
  await expect(page.locator("#msg")).toHaveText(HOME_ERR);
  await page.locator("#cnsHome").check();
  await page.locator("#inviteYes").click();
  await expect(page.locator("#msg")).toHaveText("Something went wrong. Try again in a moment.");
  expect(calls.some((c) => c.name === "jc_invite_accept_v2")).toBe(false);
  fail = false;
  await page.locator("#inviteYes").click();
  await expect(page.locator("#msg")).toHaveText("You've joined Villa 12.");
  expect(names(calls, ["jc_consent_record", "jc_invite_accept_v2"])).toEqual(["jc_consent_record", "jc_consent_record", "jc_invite_accept_v2"]);
  expect(calls.filter((c) => c.name === "jc_consent_record").map((c) => c.args))
    .toEqual([{ p_kind: "home_location", p_version: VERSION }, { p_kind: "home_location", p_version: VERSION }]);
});

test("row 3: editing an existing home does not ask again", async ({ page }) => {
  const st = { me: Object.assign({}, MEMBER_NO_HOME, { home: HOME_V12 }) };
  const { calls } = await stubBackend(page, { rpc: {
    jc_me_get: (a, ctx) => (ctx.signedIn ? ok(st.me) : raise("NOT_SIGNED_IN")),
    jc_home_edit: (a) => { st.me = Object.assign({}, st.me, { home: Object.assign({}, st.me.home, { number: a.p_number }) }); return ok(st.me); } } });
  await page.goto("account/");
  await page.locator("#email").fill("a@example.com");
  await page.locator("#password").fill("correct-horse");
  await page.locator("#go").click();
  await expect(page).toHaveURL(/\/commons\/$/);
  await page.goto("home/");
  await page.locator("#toEdit").click();
  await expect(page.locator("h1")).toHaveText("Fix Your House Details");
  await expect(page.locator("#cnsHome")).toHaveCount(0);
  await page.locator("#number").fill("14");
  await page.locator("#go").click();                                   // save the edit: no acknowledgement asked or recorded
  await expect(page.locator(".homehead b")).toHaveText("Villa 14");
  expect(calls.some((c) => c.name === "jc_consent_record")).toBe(false);
  expect(calls.some((c) => c.name === "jc_home_edit")).toBe(true);
});

// SGN row 7: the invite question shows the same short box, in Arabic too
test("SGN row 7: Arabic invite question: the map box text", async ({ page }) => {
  await ar(page);
  await stubBackend(page, { rpc: homeRpc() });
  await signIn(page);
  await page.goto("home/?invite=TOKEN_abcdefghijklmnop");
  await expect(page.locator("#inviteYes")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("label.check:has(#cnsHome)")).toHaveText(HOME_TEXT_AR);
});

test("row 3: Arabic, right-to-left: the claim box and its error", async ({ page }) => {
  await ar(page);
  const { calls } = await stubBackend(page, { rpc: homeRpc() });
  await signIn(page);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("label.check:has(#cnsHome)")).toHaveText(HOME_TEXT_AR);
  await fillClaim(page);
  await page.locator("#go").click();
  await expect(page.locator("#msg")).toHaveText("يرجى وضع علامة في المربع للمتابعة.");
  expect(calls.some((c) => c.name === "jc_home_claim_v2")).toBe(false);
});

// ---------- B5 (docs/plans/B5-consent-contract.md row 5): a record at the version before is no longer enough ----------
// The stub holds the account's records and answers like the server once VERSION is in force: the gated step
// refuses CONSENT_REQUIRED unless the account holds VERSION for that kind.
const BEFORE = "2026-12-23";
function bumpedServer(held, extra) {
  const st = { held: Object.assign({}, held), member: false, me: JSON.parse(JSON.stringify(MEMBER_NO_HOME)) };
  const gate = (kind, then) => (st.held[kind] === VERSION ? then() : raise("CONSENT_REQUIRED"));
  return Object.assign({
    jc_consent_record: (a) => { st.held[a.p_kind] = a.p_version; return { status: 204, body: null }; },
    jc_join_v2: () => gate("join", () => { st.member = true; return ok(MEMBER_NO_HOME); }),
    jc_home_claim_v2: (a) => gate("home_location", () => {
      st.me = Object.assign({}, st.me, { home: Object.assign({}, HOME_V12, { lat: null, lng: null, pin_set_at: null, number: a.p_number }) });
      return ok(st.me); }),
  }, extra ? extra(st) : {});
}
for (const lang of ["en", "ar"]) {
  test(`B5 (${lang}): a signed-in not-member recorded at ${BEFORE} is asked again; ticking records ${VERSION} and joins`, async ({ page }) => {
    if (lang === "ar") await ar(page);
    const { calls } = await stubBackend(page, { rpc: bumpedServer({ join: BEFORE }, (st) => ({
      jc_me_get: (a, ctx) => (!ctx.signedIn ? raise("NOT_SIGNED_IN") : st.member ? ok(MEMBER_NO_HOME) : raise("NOT_MEMBER")),
      jc_display_name_set: () => ok(MEMBER_NO_HOME) })) });
    await page.goto("account/");
    await page.locator("#email").fill("a@example.com");
    await page.locator("#password").fill("correct-horse");
    await page.locator("#go").click();
    await expect(page.locator("label.check:has(#cnsJoin)")).toHaveText(lang === "ar" ? JOIN_TEXT_AR : JOIN_TEXT);
    await expect(page.locator("#cnsJoin")).not.toBeChecked();          // asked again: the box is not pre-ticked
    if (lang === "ar") await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await page.locator("#code").fill("ABCD-EFGH-JK");
    await page.locator("#cnsJoin").check();
    await page.locator("#go").click();
    await expect(page).toHaveURL(/\/commons\/home\/$/);               // the gated join passed: VERSION is held
    expect(names(calls, ["jc_consent_record", "jc_join_v2"])).toEqual(["jc_consent_record", "jc_join_v2"]);
    expect(calls.find((c) => c.name === "jc_consent_record").args).toEqual({ p_kind: "join", p_version: VERSION });
  });

  test(`B5 (${lang}): a member with only a ${BEFORE} map acknowledgement is asked again at the claim; ticking records ${VERSION}`, async ({ page }) => {
    if (lang === "ar") await ar(page);
    const { calls } = await stubBackend(page, { rpc: bumpedServer({ join: VERSION, home_location: BEFORE }, (st) => ({
      jc_me_get: (a, ctx) => (ctx.signedIn ? ok(st.me) : raise("NOT_SIGNED_IN")) })) });
    await signIn(page);
    await fillClaim(page);
    await expect(page.locator("label.check:has(#cnsHome)")).toHaveText(lang === "ar" ? HOME_TEXT_AR : HOME_TEXT);
    await expect(page.locator("#cnsHome")).not.toBeChecked();
    await page.locator("#cnsHome").check();
    await page.locator("#go").click();
    await expect(page.locator("#cnsHome")).toHaveCount(0);              // on to the pin step: the gated claim passed
    await expect(page.locator("#jcUpdate")).toHaveCount(0);             // never the out-of-date banner
    expect(names(calls, ["jc_consent_record", "jc_home_claim_v2"])).toEqual(["jc_consent_record", "jc_home_claim_v2"]);
    expect(calls.find((c) => c.name === "jc_consent_record").args).toEqual({ p_kind: "home_location", p_version: VERSION });
  });
}
