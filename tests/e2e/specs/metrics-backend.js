// MET-b — a stubbed jc_platform_metrics (the shape MET-a's migration returns: counts only, no person) for the
// Platform Metrics screen. Lane-owned file (not backends.js, which is protected).
const { ok, raise } = require("./stub");

// 21 days of activity ending 2026-12-17; the latest day is dau 20 / wau 35 / mau 44
function activeDays() {
  const out = [];
  for (let i = 0; i < 21; i++) {
    const d = new Date(Date.UTC(2026, 11, 17 - (20 - i))).toISOString().slice(0, 10);
    out.push({ day: d, accounts: 52, dau: i, wau: 15 + i, mau: 24 + i });
  }
  return out;
}
const DAYS = activeDays();

const SNAP = {
  events: { enabled: true, live_events: 2, entries_in: 31 },
  bookings: { enabled: true, upcoming: 5, next_24h: 1, created_24h: 3 },
  pets: { enabled: true, owned: 40, missing: 1 },
  cats: { enabled: false, cats: 0, visits_7d: 0 },
  market: { enabled: true, open_sale: 7, open_free: 3, open_borrow: 2, created_24h: 4 },
  borrow: { enabled: true, requested: 1, active: 2, returned_7d: 5 },
  community: { enabled: true, pages: 6, updated_7d: 2 },
  push: { devices: 22, accounts_on: 19 },
  invites: { created_24h: 1, used_24h: 0, open: 3, homes_via_invite: 9 },
};

const PLATFORM = {
  generated_at: "2026-12-18T06:20:00Z",
  total: {
    homes: 124, occupied: 31, accounts: 52, penetration_pct: 25.0,
    active: DAYS.map((r) => ({ day: r.day, dau: r.dau, wau: r.wau, mau: r.mau })),
    cohorts: [
      { month: "2026-10-01", month_n: 0, size: 20, active: 20 },
      { month: "2026-10-01", month_n: 1, size: 20, active: 14 },
      { month: "2026-11-01", month_n: 0, size: 12, active: 12 },
      { month: "2026-11-01", month_n: 1, size: 12, active: 6 },
    ],
    funnel: [
      { month: "2026-11-01", landing_views: 480, signups: 12, homes_claimed: 10, acted_7d: 6, push_on: 5, installed_views: 30, browser_views: 90 },
    ],
    sources: { invite: 4, whatsapp: 6, direct: 2 },
  },
  communities: [
    { id: "e2e", name_en: "End-to-End Test", excluded: true, metrics_since: "2026-12-01",
      homes: { total: 10, occupied: 4, penetration_pct: 40.0 }, accounts: 5, active: [], cohorts: [], funnel: [], sources: [],
      homes_via_invite: 1, modules: {}, traffic_30d: { pages: {}, modes: {} } },
    { id: "jubail", name_en: "Jubail Commons", excluded: false, metrics_since: "2026-10-01",
      homes: { total: 124, occupied: 31, penetration_pct: 25.0 }, accounts: 47, active: DAYS, cohorts: [], funnel: [], sources: [],
      homes_via_invite: 9, modules: SNAP, traffic_30d: { pages: { landing: 480 }, modes: { installed: 30, browser: 90 } } },
  ],
};

// NTK: jc_push_numbers (docs/plans/NTK-contract.md, section 8): totals per community and kind, never a person
const kind = (k, s7, o7, s28, o28) => ({ kind: k, sent_7: s7, opened_7: o7, sent_28: s28, opened_28: o28 });
const PUSH = {
  to: "2026-12-17",
  communities: [
    { id: "e2e", kinds: [] },
    { id: "jubail", kinds: [kind("parcel", 9, 6, 31, 22), kind("pet_missing", 14, 3, 14, 3), kind("event_open", 0, 0, 40, 12), kind("cat_report", 0, 0, 0, 0),
      kind("test", 2, 1, 5, 4), kind("digest_alarm", 1, 0, 1, 0), kind("updates", 3, 2, 8, 5), kind("new_kind", 1, 1, 1, 1)] },
  ],
};
// the same with these kinds for Jubail
const pushWith = (...kinds) => ({ to: PUSH.to, communities: [PUSH.communities[0], { id: "jubail", kinds }] });

// the screen's rpc stubs: the owner gets the numbers, anyone else NOT_OWNER (the server's own rule)
function metricsRpc(opts = {}) {
  const calls = { n: 0, push: 0 };
  return {
    calls,
    rpc: {
      jc_platform_metrics: () => {
        calls.n++;
        if (opts.fail) return { status: 500, body: { message: "down" } };
        return opts.owner === false ? raise("NOT_OWNER") : ok(opts.data || PLATFORM);
      },
      jc_push_numbers: () => {
        calls.push++;
        if (opts.pushFail) return { status: 500, body: { message: "down" } };
        return opts.owner === false ? raise("NOT_OWNER") : ok(opts.push || PUSH);
      },
    },
  };
}

module.exports = { PLATFORM, SNAP, PUSH, kind, pushWith, metricsRpc };
