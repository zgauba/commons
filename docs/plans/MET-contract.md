# MET — contract
Status: agreed 2026-12-17 (Claude; intent check)
Plan: /plan-change in session, 2026-12-17 (lane MET, planning half). Source: ROADMAP "Platform metrics (investor-grade,
first-party)" (#95). Zeeshan 2026-12-17: "make sure I have enough analytics being captured that would be important for
an investor to know if we ever want to commercialize this"; then "yes Option A for the metrics" (Option A = one row per
account per active day, no pages, no actions; raw rows deleted after 13 months, aggregates kept; named in the Privacy
Policy). Must be live before launch: launch week is cohort 1, and retention cannot be rebuilt later.

Scope tier: **cross-layer** (new tables, RLS, a scheduled job, changes to the snapshot job and the anon hit counter,
shared `api.js`, an owner-only screen). Split into two PRs (see Decided lines): **MET-a database** (migration
`20261217140000_met_a_metrics.sql`, the reserved version) then **MET-b app**. Rows say which PR proves them.

## What gets recorded (and what doesn't)

| Signal | Personal? | How it is captured | Kept |
|---|---|---|---|
| Account active on a day (Option A) | Yes: account id + date | `jc_active_mark()` once per device per Asia/Dubai day, when a signed-in member's page loads (`jcState`), fire-and-forget | Raw rows 13 months; daily / cohort aggregates kept |
| Page visit, installed vs browser | No | `jc_hit_v2(community, page, installed)`: page × hour × mode totals in `jc_hits` | As today |
| How someone found Commons (invite / WhatsApp link / direct) | No: totals only | `jc_join_source_note(source)` once after a successful join; community × month × source counter | Kept |
| Module usage (Marketplace, Borrow, The Community, push, invites) | No: counts | Hourly `jc_snapshot_run` | As today |
| Funnel (landing → sign-up → home → first action ≤ 7 days → notifications on; installed share) | No: counts | Nightly aggregation from existing tables; nothing new captured | Kept |

## Done when

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **(a) One row per account per active day.** A member who calls `jc_active_mark()` 5 times on one Asia/Dubai day gets exactly 1 row in `jc_activity_days`; a call on the next Dubai day adds a 2nd. The day is the Dubai date: a call at 20:30 UTC on 2027-01-31 is recorded as 2027-02-01. A signed-in non-member and anon get NOT_MEMBER / permission denied and write nothing. The row holds only account, community and date (no time, no page, no action). anon and authenticated can't select, insert, update or delete the table (RLS on, no policies, no grants) | SQL slice `tests/sql/s6x_met_activity.test.sql` cases MA01–MA05 + `00_grants` allowlist/structural checks, run in `tests/sql/build_dryrun.sh` (rolled back) | Pass: s62 MA01–MA05 + 00_grants G01–G08 (MET allowlist block), dry run 2026-12-17 part 2 ALL_TESTS_PASSED (1928), part 1 (1494) |
| 2 | **(a) Deleting an account deletes its activity.** After `jc_account_delete('DELETE')`, that account's `jc_activity_days` rows are gone; so are the rows of an account removed by `jc_purge_orphan_users` or by deleting its `jc_accounts` row; another account's rows in the same community survive | SQL slice MA06–MA08 | Pass: s62 MA06–MA08, same dry run |
| 3 | **(a) Retention math is right at month and time-zone edges.** Fixture accounts: A joins 2026-12-31 19:30 UTC (= 23:30 Dubai, cohort Dec); B joins 2026-12-31 20:30 UTC (= 2027-01-01 00:30 Dubai, cohort Jan); A active on Dubai day 2027-01-01 → A counts as month-1 retained for Dec; C (Dec cohort) deleted in February → counts as **not retained** (the cohort size is frozen at the end of the join month + 1 day, so deletions never raise retention); D active only in its join month → month 0 only. `jc_metrics_cohorts` rows for months 0, 1, 3 and 6 match these hand-computed values; a row whose month ended more than 1 day ago is frozen and does not change after a re-run | SQL slice MA09–MA14 | Pass: s62 MA09–MA14 + MA10b (not frozen on 1 Jan), same dry run; mutation (freeze one day early) fails MA10b |
| 4 | **(a) Active users and the 13-month purge.** The nightly run writes one `jc_metrics_daily` row per community for the previous Dubai day with daily, 7-day and 30-day active counts equal to the fixture's hand count, and re-running it changes nothing (idempotent; it also refills any of the last 7 days that are missing). It deletes activity rows dated more than 13 months before today (Dubai) and keeps the row dated exactly 13 months ago. It writes a `jc_maintenance_log` row `metrics` with the purged count; `jc_maintenance_status()` lists `metrics`, so a run missing for 36 h shows stale in App Health and turns `jc_health.maintenance_ok` false. A failing aggregation logs its error and never touches `jc_activity_days` writes | SQL slice MA15–MA20 | Pass: s62 MA15–MA20 + MA16d (a failing community no longer stops the others), same dry run |
| 5 | **(a) Snapshots cover every module.** `jc_snapshot_run` writes 12 rows per community per hour (was 7): new `market` (enabled, open sale / free / borrow listings, created_24h), `borrow` (requested, active, returned_7d), `community` (info pages, updated_7d), `push` (devices, accounts with push on), `invites` (created_24h, used_24h, open, homes joined via invite). Each equals the fixture's counts; the 7 existing rows keep every key and value they had (s6, s32, s34, s35, s39 still pass) | Extended `tests/sql/s6_snapshots.test.sql` N01 (12 rows) + slice MA21–MA25; the existing snapshot slices unchanged and passing | Pass: s63 MA21–MA25 + s6 N01/N04 (12 rows), same dry run |
| 6 | **(a) Visits: installed vs browser, and Bookings counted.** `jc_hit_v2('<c>', 'events', true)` and `(…, false)` land in separate `installed` / `browser` rows of the same page × hour; the old `jc_hit(text, text)` keeps its signature and still counts (mode `unknown`), so cached pages keep working; page `bookings` is accepted (live today: 0 bookings or courts hits in 60 days, because the page check rejects `bookings`); the snapshot's `traffic.pages` sums every mode per page, so App Health's hits-vs-accounts check reads the same totals | SQL slice MA26–MA30 + existing s2 / s32 / s53 hit checks passing | Pass: s63 MA26–MA30 + s2 / s32 / s53 hit checks, same dry run |
| 7 | **(a) Growth source, totals only.** `jc_join_source_note('whatsapp')` by a member who joined within the last 24 h adds 1 to `jc_join_sources` (community × join month × source); a 2nd call by the same account adds nothing (REUSE `jc_rate_take`, bucket `join_source`, limit 1); a member who joined > 24 h ago, a non-member, and a value outside `invite` / `whatsapp` / `direct` are refused and add nothing; `jc_join_sources` has no account column | SQL slice MA31–MA35 | Pass: s63 MA31–MA35 (TOO_LATE at exactly 24 h), same dry run |
| 8 | **(a) Owner only, no person in the output.** `jc_platform_metrics()` answers the platform owner (`jc_is_owner()`) with, per community and a platform total: homes and penetration (homes with ≥ 1 member ÷ homes), accounts, daily / weekly / monthly active (last 12 weeks), retention by join month (months 1 / 3 / 6), the funnel by month, sources, and the latest per-module snapshot. A community admin gets NOT_OWNER, anon gets permission denied. The returned JSON contains no `user_id`, email, name or home key (checked by walking every key). The platform total leaves out communities marked `metrics_exclude` (the migration marks `e2e`) | SQL slice MA36–MA40 | Pass: s63 MA36–MA40 + s62 MA48 (cohort, active and total values in the owner output), same dry run |
| 9 | **(b) Recording costs one call a day and can't break a page.** e2e: a signed-in member opening Commons home, then Events, then home again on the same day sends `jc_active_mark` exactly once; after the stored day changes it sends it once more; signed-out and not-member visits send none; when `jc_active_mark` answers 500 the page still renders and shows no error; `jc_hit_v2` is sent with `p_installed: true` under a standalone display-mode emulation and `false` in a browser tab | New `tests/e2e/specs/metrics.spec.js` (stubs in its own `metrics-backend.js`) | MET-b PR (app; not part of MET-a) |
| 10 | **(b) Join source reaches the counter once.** e2e: opening `/?s=wa`, then signing up and joining sends `jc_join_source_note` with `whatsapp`; joining with a pending `?invite=` sends `invite`; a plain join sends `direct`; a 2nd page load after joining sends nothing more; a later `?s=wa` visit by an existing member records nothing | `metrics.spec.js` cases | MET-b PR (app; not part of MET-a) |
| 11 | **(b) The owner's Platform metrics screen.** The platform owner sees a "Platform metrics" row in Organizer Tools that opens the screen with sections Penetration, Active users, Retention, Funnel, Sources, Modules, numbers from the stubbed `jc_platform_metrics`; a community admin who is not the owner sees no row, and opening the page directly shows the not-allowed message. It is laid out like App Health & Notices (same page shell, group labels, `dl.facts` / `ul.care` rows, no bulleted lists, no raw colours): side-by-side screenshots of the new screen next to App Health & Notices, EN and AR (RTL) | `metrics.spec.js` + `/shot` side-by-side PNGs saved under `docs/qa/met/` | MET-b PR (app; not part of MET-a) |
| 12 | **(a+b) Nothing that works today breaks.** Full SQL suite (`build_dryrun.sh`) and full e2e suite pass on each PR; App Health & Notices (`admin-health.spec.js`), landing, account sign-up / join (`account.spec.js`) and every module page's hit still pass unchanged | CI e2e (Chromium) + SQL dry run output saved in the PR | MET-a: SQL dry run on main 2fd37f4 + this migration, part 1 ALL_TESTS_PASSED (1494), part 2 (1937); e2e: CI on the MET-a PR (no app file changed). MET-b: its own PR |
| 14 | **(a) Funnel and penetration values are right.** In a fixture community with 10 homes, 4 of them with ≥ 1 member, penetration is reported as 4 / 10 = 40 %. For one fixture join month the nightly run stores, and `jc_platform_metrics()` returns, each funnel stage equal to its hand count: landing page views (sum of `landing` hits in the month, every mode), sign-ups (accounts joined that Dubai month), homes claimed (of those, accounts with a home), first action within 7 days (by the Decided definition: an account whose only action is 6 days 23 h after joining counts; one whose only action is 7 days 1 h after joining does not; an event sign-up by the account's home counts), notifications on (of those, accounts with ≥ 1 push device), and the installed share (installed ÷ (installed + browser) visits that month, `unknown` left out) | SQL slice MA41–MA47 | Pass: s62 MA41–MA47 + MA49 (funnel not final on 8 Apr, final on 9 Apr), same dry run |
| 15 | **(a) The Privacy Policy names it.** On MET-a's PR branch (shared change A7 applied at integration, before merge), `docs/plans/ROADMAP.md`'s R8 Privacy Policy item lists the three MET paragraphs (activity record, visit counts, how you found Commons) with a pointer to this file's wording, and the "Platform metrics" entry records Option A as decided | `grep -n "MET-contract" docs/plans/ROADMAP.md` on the MET-a PR branch shows the R8 Privacy Policy line and the Platform metrics entry | At integration: shared change A7 is applied on this branch before merge (lane rule), then grep |
| 16 | **(a+b) First-party only.** MET adds no third-party script, beacon, cookie or origin: no `<script src>` or CSP `connect-src` / `script-src` origin in any `commons/**/index.html` other than those on `main` before MET, and no Cloudflare Web Analytics snippet (`static.cloudflareinsights.com` / `beacon.min.js`) anywhere under `commons/`; every MET request goes to the Supabase project already in the CSP | `git diff origin/main -- 'commons/**/index.html'` shows only the `strings/met.js` line and the new metrics page (same CSP as `admin/index.html`); `grep -rn "cloudflareinsights\|beacon.min.js" commons` returns nothing | MET-a: Pass: `git diff origin/main --stat` shows no file under `commons/`; `grep -rn "cloudflareinsights\|beacon.min.js" commons` returns nothing. MET-b: its own PR |
| 13 | **Post-merge: the first live nightly run.** The morning after MET-a's live apply, `jc_maintenance_log` has a `metrics` row with no error, `jc_metrics_daily` has a row for yesterday (Dubai) for `jubail`, and `cron.job` lists `jc-metrics-nightly` `20 20 * * *` active (13 jobs) | Live SELECTs, pasted into the decision log | |

Agreed 2026-12-17 (Claude; intent check PASS on contract d01ad357, first committed as 7129bef, now f70317b after rebasing on `main`; content unchanged).
Re-agreed 2026-12-17 (self): #1–#8, #14: the SQL proofs live in `tests/sql/s62_met_activity.test.sql` (rows 1–4, 14)
and `tests/sql/s63_met_platform.test.sql` (rows 5–8), not one `s6x_met_activity` file; case ids unchanged. Equivalent.
Re-agreed 2026-12-17 (self): #3, #4, #8, #14 gained cases from the database review (MA10b freeze boundary, MA16d one
failing community doesn't stop the others, MA48 owner-output values, MA49 funnel freeze boundary) and #7 tests the 24 h
edge exactly. Tighter.
Re-agreed 2026-12-17 (self): #4: the 13-month purge now runs before the aggregation, in its own block per community
(database + security review M1), so an aggregation error can no longer keep raw rows past 13 months. Tighter.
Note for Zeeshan 2026-12-17: the Privacy Policy wording below was edited after the intent check for accuracy (security
review M2, L1, L2): "totals that do not identify anyone" → "totals, which are not tied to any account or name" (a cohort
of one is visible to the owner); "no IP addresses" → "we do not store IP addresses with them" (hosting providers see
IPs); a sentence on backups added. No Done-when row changed.
Updated 2026-12-18 (BKP-c): the backups sentence now says "within 14 days", matching the nightly backup on the operator's Mac (14 kept; BKP-b #112), replacing "on their normal schedule", which assumed Supabase Pro backups.

## Privacy Policy wording (for the R8 legal pack)

> **Activity record.** When you open Commons while signed in, we record that your account was active on that day: the
> date only, not the time, the pages you opened or what you did. We use these records to count how many residents use
> Commons each day, week and month, and how many keep using it in the months after they join. Each record is deleted
> 13 months after its date; after that we keep only totals, which are not tied to any account or name. If you delete your account,
> its activity records are deleted with it. Deleted records leave our backups as those backups expire: within 14 days.
>
> **Visit counts.** We count visits to each page per hour, and whether Commons was opened from your Home Screen or in
> a browser, as totals only. These counts use no cookies, we do not store IP addresses with them, and they are not linked to you or your
> account.
>
> **How you found Commons.** When you join, we add one to a count of how new members arrived (a household invite, a
> link shared on WhatsApp, or directly). Only the count is kept; it is not stored with your account.
>
> These records are stored with our database provider (Supabase), with the rest of your Commons data.

## Decided (Claude)

- Decided (Claude): **Split into MET-a (database) and MET-b (app), in that order**: the change touches > 2 layers and
  needs a migration; MET-b only calls RPCs MET-a creates. Rows 1–8, 13, 14 and 15 belong to MET-a, rows 9–11 to MET-b, rows 12 and 16
  to both. Each PR's evaluator judges its own rows; this one file stays the contract (rows are labelled).
- Decided (Claude): **Activity is recorded by a separate `jc_active_mark()` call, once per device per Dubai day,
  guarded by a `localStorage` day key, not inside `jc_me_get`**: `jc_me_get` is called several times per page, also
  returned by writes (`jc_invite_accept`), and has been redefined in 5 migrations by other lanes; a write folded into
  it would be silently dropped the next time a lane redefines it. One call a day is not "a call on every tap". The
  server decides the day (`jc_communities.tz`, Asia/Dubai for both live communities); a cleared `localStorage` only
  costs a repeat call that inserts nothing (`on conflict do nothing`).
- Decided (Claude): **Retention is conservative**: the cohort is the accounts that joined in a Dubai calendar month,
  sized at the end of that month + 1 day; an account deleted later counts as not retained. Month-N rows freeze 1 day
  after month N ends, so the 13-month purge and later deletions never change a reported number. Cohorts from before
  the month MET-b goes live are left out of the screen (no activity history exists for them).
- Decided (Claude): **"First action within 7 days"** = within 7 days of joining, the account (or, for event sign-ups,
  which belong to a home, its home) did one of: an event sign-up, a court booking (`booked_by`), a pet added
  (`created_by`), a listing posted (`poster`), a borrow request (`borrower`), a cat visit logged (`logged_by`).
  Computed nightly from those tables; only counts are stored.
- Decided (Claude): **Landing in the funnel is page views, labelled as such**, not people: no visitor id exists and
  adding one would be a tracker. Installed vs browser is a share of visits, not per account (anonymous by design).
- Decided (Claude): **Growth source**: `invite` when a household invite token is pending at join, `whatsapp` when the
  first page this browser opened carried `?s=wa` (kept in `localStorage` as `jc_src`, first touch only), else
  `direct`. Totals only. The WhatsApp count is only as good as the links shared: launch messages must use
  `commons.ae/?s=wa` (named in MET-b's PR and the launch checklist). Homes joined via invite are also counted
  server-side (`jc_home_members.via = 'invite'`) as a cross-check.
- Decided (Claude): **`jc_hits` gains `mode` (`unknown` / `browser` / `installed`) in its primary key** and a new anon
  RPC `jc_hit_v2`, instead of changing `jc_hit`'s signature (cached pages; PostgREST overloads). The same migration
  widens the page check with `bookings`, which `bookings.js` has been sending and the server rejecting.
- Decided (Claude): **The owner screen is its own page, `commons/admin/metrics/`** (new `index.html` + `metrics.js`,
  strings pack `commons/assets/strings/met.js`), reached from one owner-only row in Organizer Tools (a shared change to
  `admin.js`). Keeps the lane out of the 4,188-line protected `admin.js` and out of its planned split.
- Decided (Claude): **Test communities are left out of platform totals** with `jc_communities.metrics_exclude boolean
  not null default false`, set for `e2e` by the migration; per-community figures still show it, labelled.
- Decided (Claude): **Nightly job `jc-metrics-nightly` at `20 20 * * *` UTC (00:20 Dubai)** → `jc_metrics_run()`
  (aggregate, then purge), logged to `jc_maintenance_log` (`metrics`) and listed in `jc_maintenance_status()`. Runs
  inside Postgres: no Edge Function call. Free-tier cost: one extra cron job; table growth about 124 homes × ~2
  accounts × 365 days ≈ 90k small rows a year.
- Decided (Claude): **Before replacing any live function body** (`jc_snapshot_run`, `jc_hit`, `jc_maintenance_status`),
  MET-a copies the live body from `pg_get_functiondef` at build time, not from the newest migration file, and the
  dry run proves the result against live (other batch-2 lanes may change them first).

## Premortem (main risks)

| Mode | Risk | Mitigation |
|---|---|---|
| #1 silent data loss | Retention numbers wrong at month or day edges (UTC vs Dubai), or rewritten later by deletions or the purge | Day and month always from `jc_communities.tz`; edge fixtures in row 3; rows freeze; conservative denominator |
| #2 breaks a working flow | The activity write or new hit RPC fails and takes a page down | Fire-and-forget with `.catch`, never awaited by rendering; row 9 forces a 500 and checks the page |
| #2 | Changing the `jc_hits` primary key breaks `jc_hit`'s upsert or App Health's hit totals | `jc_hit` body updated in the same migration (signature unchanged); row 6 + existing hit slices |
| #2b config drift | Another lane redefines `jc_snapshot_run` / `jc_maintenance_status` first and MET-a overwrites it | Build from the live body (Decided line above); integration rebases and re-runs the dry run |
| #6 data exposure | Activity rows readable through the API, or a community admin sees platform metrics | RLS on, no policies, no grants (00_grants checks); `jc_platform_metrics` checks `jc_is_owner()`; output scanned for person keys (row 8) |
| #3 cost / limits | Nightly job too slow or one more cron job causes trouble | Set-based SQL over ≤ 13 months of small rows; logged run time; no Edge Function invocations |
| #4 / #7 honesty | Investors misread page views as people, or WhatsApp counts as complete | Labels on screen say "page views"; the Decided lines record the link-tagging limit |
| #8 visual drift | The metrics page looks unlike the other organizer screens | Matches App Health & Notices; side-by-side screenshots (row 11) |
