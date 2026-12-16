# WP — web push notifications (self-hosted) — plan

Asked by Zeeshan, 2026-12-15 (ROADMAP "Web push notifications (self-hosted)", build order step 7): "notifications
need to be prior to launch". Launch = Haq al Laila, ≈ Sat 23 Jan 2027, **Events only** switched on for Jubail.
Plan written by lane B (planning only: no app code, no SQL, no live changes, no browser runs in this lane).

Scope tier: **cross-layer** (new `jc_` tables + RPCs, a service worker, a new screen section, an Edge Function, Vault
secrets, a cron job, database triggers on `jc_events` / `jc_event_entries` / `jc_admin_notices`). Full protocol.
Manifest `LAST VERIFIED: 2026-12-15` (MK-WA-a apply, the same day): fresh. This lane re-queried nothing live; every
`[live]` number below is the manifest's and is re-read at each part's `/db-rehearse` step 1.

## The split (Step 4 rule: migrations + more than two layers → split and carry on)

| Part | What | Layers | Ships when | Visible to residents? |
|---|---|---|---|---|
| **WP-a** | Database: device subscriptions table, per-kind preferences table, 4 RPCs (subscribe, unsubscribe, status, preferences) | DB | first | No (nothing calls it yet) |
| **WP-b** | Service worker (push + click only, **no caching**) and the **Notifications** section on My Home → Account (Turn On Notifications, per-kind switches, iPhone guidance). Ops step: VAPID key pair generated on the Mac and stored in Vault | app + Vault | after WP-a live | Yes, but nothing is sent yet: the section says "you'll get these once they start" only while WP-c is not live (see WP-b) |
| **WP-c** | Sender: `jc_push_queue` outbox, claim / done RPCs, the `jc-push-send` Edge Function (nonce-gated, as `jc-photo-purge`), the `jc-push-send` cron (every minute, calls the function only when something is due), dead-subscription cleanup, App Health line + `jc_health` backlog flag, **Send Me a Test** (one RPC + one button) | DB + Edge Function + one button | after WP-b | Test push only |
| **WP-d** | The v1 Events kinds: database triggers that enqueue, quiet hours, coalescing, expiry; the hourly "starting soon" scan | DB | after WP-c | Yes: real pushes |

Decided (Claude): four parts, not three: WP-c (sender) and WP-d (Events triggers) are split because each needs its own migration and the sender must be proved end to end with a test push before any real kind can fire; a trigger bug and a sender bug then never ship in one apply.
Decided (Claude): WP-b ships before the sender so the subscribe path is proved on real devices (iPhone installed app, Android Chrome) with rows landing in the table, before anything depends on it.
Decided (Claude): the Send Me a Test button ships in WP-c, not WP-b, even though it touches the WP-b screen: it is one button and one RPC, it needs the sender to mean anything, and it is the manual device check for WP-c.

Each part gets its own contract (`docs/plans/WP-<x>-contract.md`) when it starts; only **WP-a's** is written now.

## Decided (Claude): the v1 Events push kinds

ROADMAP hint: "sign-up opens for an event, a change to an event you signed up for, organizer to-dos". Four kinds,
every one switchable per kind, **default ON at the first Turn On** (Zeeshan 2026-12-16, replaces "default OFF": "once I
click turn on notifications, all of the other notifications should default to on"), and every one repeats something the
app already shows (in-app first):

| Kind key | Who can turn it on | Fires when | In-app twin it repeats | Coalescing / expiry |
|---|---|---|---|---|
| `event_open` | any member | an event's sign-ups open (`jc_events.signups_open` false → true on a live event: publish, or a Coming Soon event opened) | the event card on Events + For You "events open for sign-up" | one per event per person; dropped if sign-ups close again before it is sent |
| `event_changed` | any member | the date or time of a live event your home is signed up for (`status = 'in'`) changes (`starts_at` / `ends_at`) | the event page and My Sign-Up show the new time | several edits to one event inside the hold window collapse to one push with the latest time; dropped if the event has started |
| `event_starting` | any member | about 2 hours before a dated live event your home is signed up for starts (hourly scan) | the event page's event-day view | once per event per person; expires at the start time |
| `event_todo` | community admins and Events admins (`jc_assert_admin('events')` scope) only | a new organizer notice for Events lands in `jc_admin_notices` (`over_cap`, `event_ended`, `autoclose_failed`) | Organizer Tools → App Health & Notices, For You organizer to-dos | per organizer: "3 new organizer to-dos" instead of three pushes |

Decided (Claude): `event_open` is allowed although it reaches many homes: it only reaches people who tapped Turn On Notifications themselves and can switch it off (default ON since 2026-12-16), so it is not "community-wide news pushed to everyone" (Email rule 8); organizer banners and announcements are still never pushed. If residents find it noisy, it is the first kind to default off again.
Decided (Claude): `event_changed` covers date / time only, not title, description or looks: those don't change what a household has to do, and every extra field is another way to spam people during an organizer's editing session.
Decided (Claude): `event_starting` is in v1 because Haq al Laila depends on households switching themselves "out" on the night, and it is the one push that arrives when it matters most; it is the first kind to cut if WP-d runs late.
Decided (Claude): "your home was marked out by an organizer" is not a v1 kind: it is rare, already shown on My Sign-Up, and an unwanted push about it reads as a reprimand.
Decided (Claude): `event_todo` covers Events notices only at launch; departures and pin flags (households) and stray reports (Pets) arrive as their own kinds when those modules switch on, each in its module's plan.
Decided (Claude): payloads carry the event title and a one-line generic sentence only (EN or AR by the device's saved language), never a home number, a name, a count of neighbours or any resident data; the tap opens the matching page, which shows the detail after sign-in.

## Rules carried over and how each is built

| Rule | Where | How |
|---|---|---|
| In-app first | WP-d | every kind's twin is listed above; no kind exists without one |
| Switchable per kind, default ON (Zeeshan 2026-12-16) | WP-a + app | `jc_push_prefs.kinds` starts empty; the first Turn On of an account that never chose kinds (no other device on) saves every kind the person may have; later Turn Ons keep the person's choice; switches shown right after Turn On. Known limit: someone who switched every kind off and then turned off their last device gets every kind back On at the next Turn On (looks the same as "never chose") |
| New kinds added later | each kind's own plan | a new kind starts ON for everyone who has notifications on: its migration adds it to every `jc_push_prefs` row of an account with a device, unless that plan says why not (Claude 2026-12-16, follows Zeeshan's default-on) |
| Community-wide news never pushed | WP-d | no trigger on banners / announcements; `event_open` justified above |
| Coalesce repeats | WP-d + WP-c | queue unique on (user, kind, ref) while unsent → an update, not a new row; the sender folds several due rows for one person into one push ("3 updates on Commons") and sets the notification `tag` so the phone replaces rather than stacks |
| Quiet hours | WP-d | fixed **22:00–07:00 community time (Asia/Dubai for Jubail)**: rows created then get `not_before` = 07:00; expired rows are dropped, not sent late |
| Ask for permission only after a tap | WP-b | `Notification.requestPermission()` only inside the Turn On tap handler; never on load (Safari refuses otherwise, per WebKit) |
| Dead subscriptions | WP-c | push service answers 404 or 410 → row deleted at once; any other failure → `fail_count + 1`, deleted at 5 in a row; daily retention deletes devices not seen for 90 days |
| Best effort | all | nothing important lives only in a push; the twin is always there |

Decided (Claude): quiet hours are fixed per community in v1, not a per-person setting: one less screen and one less column; a person who wants silence turns the kind off. Revisit if residents ask.
Decided (Claude): preferences are per account (all your devices get the same kinds), subscriptions are per device (up to 5 per account; the 6th replaces the oldest).
Decided (Claude): preferences get their own table, not a key in `jc_accounts.prefs`: `jc_prefs_set` replaces the whole object from the client (the bottom-bar settings write it), so a stale tab could silently wipe push choices (premortem #1); a dedicated RPC validates every kind server-side.

## iPhone (biggest risk)

- Verified (WebKit blog "Web Push for Web Apps on iOS and iPadOS", https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/): Web Push arrived in **iOS / iPadOS 16.4** for web apps **added to the Home Screen** whose manifest `display` is `standalone` or `fullscreen` (Commons' manifest: `standalone`, checked in `commons/manifest.webmanifest`), and permission may be requested only "in response to direct user interaction".
- WP-b detection, in this order, each with its own message in the Notifications section:
  1. iPhone / iPad Safari **not** opened from the Home Screen (`navigator.standalone !== true` and not `display-mode: standalone`) → "On iPhone, add Commons to your Home Screen first, then open it from there and come back here", with the existing `inst_iphone` steps (REUSE the Account install panel's strings).
  2. No `PushManager` / `serviceWorker` / `Notification` in the browser (older iOS, in-app browsers like WhatsApp's) → "This browser can't show notifications. Open commons.ae in Safari or Chrome."
  3. Permission `denied` → "Notifications are blocked for Commons. Turn them on in your phone's Settings → Notifications → Commons" (iPhone) / site settings (Android, desktop).
  4. Otherwise → the **Turn On Notifications** button.
- Expect partial uptake; the Help site (R7) and the launch invite tell iPhone users to Add to Home Screen. Everything stays visible in the app for people who don't.

## Service worker rule (no page caching)

- One file `commons/sw.js` at the site root (scope `/`; CSP `default-src 'self'` already allows a same-origin worker; checked in `commons/index.html` and `commons/account/index.html` meta CSP).
- **Only** `push` (show the notification) and `notificationclick` (focus an open Commons window or open the payload's same-origin URL) listeners. **No `fetch` listener, no `caches`, no `install`-time pre-caching**, so every page request still goes to the network and `update.js` stays the only update mechanism (R3 Decision 5 stands: no second cache).
- Registered **only** when a person taps Turn On (and re-checked on the Account section afterwards), with `updateViaCache: 'none'`. People who never opt in never get a service worker.
- Push subscriptions use `userVisibleOnly: true` (browsers require a visible notification for each push); every push shows one.
- Kill switch / rollback for the worker: deploy a `sw.js` whose only code is `self.registration.unregister()`; deleting the file is not enough (an installed worker survives a 404 on update). Unregistering also drops the subscription; residents re-opt in later.
- Proof it never caches: a node unit test over `commons/sw.js` (no browser) fails if the file contains a `fetch` listener, `caches.` or `importScripts`; Playwright keeps `serviceWorkers: "block"` (`tests/e2e/playwright.config.js:13`) so the stubbed suite is unaffected.

## WP-a — database (contract `docs/plans/WP-a-contract.md`)

- `jc_push_subs` — one row per device: `id`, `user_id` (→ `auth.users`, on delete cascade), `community_id`, `endpoint`
  (unique), `p256dh`, `auth`, `lang` (`en` | `ar`), `created_at`, `last_seen_at`, `fail_count`, `last_error`. RLS on,
  no policies, no table grants (RPC-only, as every `jc_` table).
- `jc_push_prefs` — one row per account: `user_id` (pk, cascade), `kinds text[]` (subset of the v1 list), `updated_at`.
- `jc_push_subscribe(p_endpoint, p_p256dh, p_auth, p_lang)`: signed-in member of a community (`jc_me`); endpoint must be
  `https://` on a known push service (`fcm.googleapis.com`, `updates.push.services.mozilla.com`, `web.push.apple.com`,
  or a host ending `.notify.windows.com`), ≤ 1024 characters; `p256dh` = 87 base64url characters, `auth` = 22; anything
  else → `BAD_SUBSCRIPTION`. Same endpoint again = refresh (`last_seen_at`, `lang`, keys); an endpoint held by another
  account moves to the caller (a shared device that changed hands); a 6th device removes the caller's oldest. Rate
  limit `jc_rate_take(user, 'push_subscribe', 20, 1 hour)`.
- `jc_push_unsubscribe(p_endpoint)`: removes the caller's own row for that endpoint; someone else's endpoint is a no-op.
- `jc_push_status(p_endpoint)`: `{ public_key, this_device, devices, kinds }`; `public_key` read from Vault secret
  `jc_push_vapid_public` (null until WP-b's ops step stores it, and WP-b hides Turn On while it is null); never
  returns an endpoint, key material of a subscription, or the private key.
- `jc_push_prefs_set(p_kinds text[])`: replaces the caller's kinds; unknown kind → `BAD_KIND`; `event_todo` only for a
  caller holding the Events admin scope (else `NOT_ADMIN`); nothing changes on an error.
- Grants: the 4 RPCs revoked from public / anon, granted to authenticated (callable authenticated +4, anon unchanged at 4 after JWC).
- Account deletion: both tables cascade from `auth.users`, so `jc_account_delete` and `jc_purge_orphan_users` clear them.
- Tests: new slice `tests/sql/s58_push_subs.test.sql` (s57 went to JWC)
  in its own test communities (`testville58`, `testville58b`), plus the `00_grants` callable list.
- Rollback: drop the 4 functions, drop both tables (no other object references them in WP-a).

Decided (Claude): the endpoint host allow-list lives in the database check, not only in the Edge Function: the sender POSTs to whatever is stored, so an arbitrary URL would turn it into a request-forger (SSRF); refusing at the door means a bad row can never exist. The list is re-checked against real subscriptions from each browser at WP-b's device check; a missing host is a `Re-agreed` contract line, not a quiet change.
Decided (Claude): both VAPID keys live in Vault (`jc_push_vapid_public`, `jc_push_vapid_private`), as the Resend key does; the public one is public by design but is still never committed (lead's rule: no VAPID keys in the repo). The Edge Function reads the private key through one `service_role`-only function added in WP-c.

## WP-b — service worker + Notifications section (outline; contract when WP-a is live)

- **Ops step first** (Zeeshan, click by click in the plan when WP-b starts): generate the VAPID pair on the Mac
  (`npx web-push generate-vapid-keys`; verify the command at the time), paste both into Supabase → Vault as
  `jc_push_vapid_public` / `jc_push_vapid_private`. Never in chat logs, the repo, or a pg_net header.
- `commons/sw.js` as above. A small shared helper `commons/assets/push.js` (support detection, register, subscribe,
  re-sync, unsubscribe) loaded by the Account page only.
- My Home → Account → new **Notifications** section, below the bottom-bar settings: state line (on this device /
  off / not available here + why), **Turn On Notifications** / **Turn Off on This Device**, then one switch row per kind
  the person can choose (organizer kind only for organizers), saved at once with a short "Saved" message, plus a
  disclosure line: "Your phone's maker (Apple, Google or your browser) delivers these; they can't read them. Turn them
  off here any time."
- Re-sync: on each visit to the Account page, an existing subscription is sent again (`jc_push_subscribe`) to refresh
  `lang` and `last_seen_at` and to pick up a rotated endpoint. If its `applicationServerKey` doesn't match the current
  public key, re-subscribe (key rotation, premortem #2b).
- Sign Out also removes this device's subscription (`jc_push_unsubscribe`) before signing out, so a shared phone stops
  getting the previous person's pushes.
- Strings: own pack `commons/assets/strings/wp.js` (EN + AR), loaded like the other packs.
- Until WP-c is live the section says pushes start soon; the line is removed by WP-c.
- **Push payload (agreed between WP-b and WP-c, 2026-12-16):** the decrypted push data is JSON
  `{"title": string, "body": string, "url": string, "tag": string}`. `url` is a same-origin path (e.g. `/events/?id=…`);
  `sw.js` refuses any URL that isn't same-origin (opens `/` instead). `sw.js` shows `title` / `body` with `tag` (a
  repeat replaces, never stacks) and icon `/assets/app-icons/icon-192.png`; a tap focuses an open Commons window or opens
  `url`. A missing or unparsable payload shows a generic "Commons" notification (every push must show one).

Prior art and screens to match (WP-b):

| Building block | Existing version | Decision |
|---|---|---|
| Section on My Home → Account with switch rows | bottom-bar settings `#shellSec` (`commons/home/home.js` `shellHtml`, `.section .panel`, `button.sw role=switch`) | REUSE classes and the switch pattern |
| iPhone / Android "save as an app" steps | `inst_iphone` / `inst_android` strings + `details.install` in the same section | REUSE strings; link to them, don't copy |
| RPC wrapper, errors, busy state | `rpc`, `busy`, `jcT` in `commons/assets/api.js` | REUSE |
| Service worker | none (`grep -rn serviceWorker commons` → none; R3 Decision 5) | NEW, push-only by rule |
| Strings pack per feature | `strings/pv2.js`, `strings/mk.js`, `strings/r6.js`, `strings/hv2.js` | REUSE pattern (`strings/wp.js`) |

| New / changed screen | Must look like | MATCH / DEPART |
|---|---|---|
| My Home → Account → Notifications | My Home → Account → bottom-bar settings section | MATCH (same panel, switch rows, help text, message line) |

## WP-c — sender (outline)

- `jc_push_queue`: `id`, `user_id`, `community_id`, `kind`, `ref` (event id or notice id), `n` (coalesced count),
  `created_at`, `not_before`, `expires_at`, `claimed_at`, `sent_at`, `error`; unique (user, kind, ref) where unsent.
- `jc_push_claim(p_limit)` (`service_role` only): due rows (`not_before <= now()`, not expired, kind still on for the
  person, member still in the community, Events still on), `for update skip locked`, grouped per person, with the
  person's devices; `jc_push_done(p_results)` records sent / gone / failed per device and writes `jc_maintenance_log`.
- `jc_private` or `service_role`-only reader of `jc_push_vapid_private` for the function.
- Edge Function `jc-push-send` (`verify_jwt=false`, gate = `x-jc-cron` single-use nonce, exactly as `jc-photo-purge`):
  claims ≤ 100 people, builds each payload (title, body, url, tag), encrypts and signs (RFC 8291 / 8292) with a Web Push
  library that runs on Supabase's Deno runtime (candidates to verify at build, none chosen here: `npm:web-push` under
  Node compatibility, or a Web Crypto-based Deno module), POSTs with `TTL` ≤ 12 h and `Urgency: normal`, and always
  ends in `jc_push_done`, first error included (handler observability invariant).
- **Push payload (agreed with WP-b's service worker, 2026-12-16; don't change one side alone):** the plaintext before
  encryption is JSON `{"title": string, "body": string, "url": string, "tag": string}`; `url` is a same-origin path;
  the text is built at send time from live rows (event title + a fixed sentence), never resident data (no home
  numbers, names or counts of neighbours), EN or AR by the device's `lang`. A `test` row: title "Commons", body
  "Test notification: it works." (AR twin), url `/home/`, tag `test`. Built in
  `supabase/commons/functions/jc-push-send/push.ts` (`buildPayload`).
- Cron `jc-push-send` every minute: the SQL command calls the function **only if** a due row exists (no invocation
  when idle).
- Retention (daily, with the other purge jobs): queue rows older than 7 days; devices not seen for 90 days.
- App Health (`jc_admin_report`): pushes sent per day by kind, devices removed as gone, oldest unsent due row.
  `jc_health`: `ok = false` when a due row has waited more than 30 minutes (the canary then emails).
- **Send Me a Test** button in the Notifications section → `jc_push_test()` (rate limit 5 / hour) queues a `test` row for
  the caller only, not subject to quiet hours.

## WP-d — Events kinds (outline)

- `AFTER UPDATE` triggers (no RPC signature changes, so cached pages keep working): `jc_events` (`signups_open`
  false → true on a live event → `event_open` for every member with the kind on, in the event's community;
  `starts_at` / `ends_at` changed on a live event → `event_changed` for members of homes with an `in` entry) and
  `AFTER INSERT` on `jc_admin_notices` for the three Events kinds → `event_todo` for that community's Events-scope
  admins with the kind on.
- Hourly `jc-push-starting` (or a step inside `jc-event-autoclose`'s hour, decided at build) enqueues `event_starting`
  for events starting in 1:30–2:30 h; unique (user, kind, ref) makes a rerun a no-op.
- Quiet hours and expiry set at enqueue; the claim re-checks them (an edit during the night is sent at 07:00 only if the
  event has not started).
- Enqueue runs inside the organizer's transaction: a trigger error must never block the organizer's save, so each
  trigger body catches its own errors and writes an `autoclose_failed`-style App Health notice instead (decided at
  build which notice kind; a new kind needs the notices check constraint widened).

## Step 1 — inventory (every manifest layer)

| Layer | Touched? | Check that ran (this lane, 2026-12-15) |
|---|---|---|
| Frontend (`commons/`) | WP-b: `sw.js` (new), `assets/push.js` (new), `home/home.js` Account tab, `strings/wp.js`; WP-c: one button | `grep -rn -i "serviceWorker\|PushManager\|Notification\.\|vapid\|sw\.js" commons supabase tests` → only `tests/e2e/playwright.config.js:13 serviceWorkers: "block"`; `ls commons commons/assets`; read `commons/home/home.js:311-420` (Account tab) |
| Database / API | WP-a: 2 tables + 4 RPCs; WP-c: queue + claim / done / test / key reader; WP-d: triggers | read `20261102180000_foundation.sql` (`jc_events`), `20261103120000_s1_identity_homes.sql` (`jc_accounts`, `jc_prefs_set`, `jc_account_delete`), publish / signups / announce / notice / withdraw bodies; `grep function public.jc_` lists |
| Auth & sessions | Read only: RPCs bind to `auth.uid()` via `jc_me`; Sign Out gains an unsubscribe (WP-b) | read `jc_me` use in `jc_entry_report`; no Auth setting changes |
| Storage | Not touched | manifest Storage layer (`docs/architecture.md:100-104`: only `pet-photos`) read against this design: no part writes or reads a bucket; the notification icon is the existing static `commons/assets/app-icons/icon-192.png` |
| Scheduled jobs + Edge Functions | WP-c: new function + minute cron + retention; WP-d: hourly scan | read `supabase/commons/functions/jc-photo-purge/index.ts` (nonce gate pattern) and the cron list in `docs/architecture.md:107` |
| Observability | WP-c: `jc_maintenance_log` rows, App Health line, `jc_health` backlog flag | read `docs/architecture.md:111-116` |
| Tests | new SQL slices (WP-a s57, WP-c, WP-d), node unit tests for `sw.js` and the sender's pure helpers, Playwright specs with stubbed `Notification` / `PushManager` for WP-b | `ls tests/sql`, `ls tests/e2e/specs`, read `tests/sql/s56_market_group.test.sql` (slice shape) |
| Hosting (Cloudflare Pages) | WP-b serves `sw.js` from the root; no `_headers` change planned (verify its cache headers at WP-b: `curl -sI https://commons.ae/sw.js`) | read `commons/_headers` (frame headers only) |
| CI / CD | Not touched: `repo-rules`, `design-guard`, `secret-scan` apply as they are; `secret-scan` is the backstop if a VAPID private key is ever pasted into a file | read `docs/architecture.md:134-150` |
| Secrets | WP-b ops: 2 new Vault secrets | read `docs/architecture.md:151-155` (Vault holds `jc_resend_api_key`, `jc_feedback_to`) |

## Step 2 — impact map

| Change | Behaviour change | Who else uses it | What could break | Assumption → how verified |
|---|---|---|---|---|
| WP-a tables + RPCs | none visible | `00_grants` callable list; `jc_account_delete`; `jc_purge_orphan_users` | grant count drift with other lanes; a cascade that blocks account deletion | counts read at rehearse time; slice deletes an account holding subscriptions |
| WP-b `sw.js` | a worker on devices that opt in | every page (scope `/`) | a worker that caches would serve old pages after a deploy | no `fetch` / `caches` (unit test); `update.js` unchanged |
| WP-b Account section | new section | Account tab (`home.js`), bottom-bar settings section | its re-render (`sec.outerHTML`) must not wipe a half-saved bar draft | the section is its own element; e2e: change bar draft, toggle a kind, draft intact |
| WP-b Sign Out | unsubscribes first | Sign Out on Account and home | an offline unsubscribe failure must not block sign-out | unsubscribe is fire-and-forget with a 3 s cap |
| WP-c Edge Function + cron | outbound HTTPS to push services | Supabase free-tier invocations; `jc_health` (canary) | invocation burn; a red canary from a stuck queue | call only when due; backlog threshold 30 min |
| WP-d triggers | enqueue on organizer actions | `jc_admin_event_publish`, `jc_admin_event_signups`, `jc_admin_event_save`, `jc_notice`, the autoclose job | a trigger error aborting an organizer's save; a trigger on a hot path slowing event night | exception-safe bodies; triggers fire on `jc_events` (few writes) and `jc_admin_notices`, never on `jc_event_entries` live-state writes |

## Step 3 — regression surface (must keep working)

- My Home → Account: bottom-bar settings (switches, order, start page, Save), install steps, name form, Sign Out.
- Every page auto-updates after a deploy (`update.js`): a person with the worker installed still gets the new version.
- Organizer publishes, opens / closes sign-ups, edits an event's time, and the hourly autoclose still closes events.
- Event night: households' live switch and supply gauge (`jc_entry_live_set`) unchanged and not slowed.
- Account deletion and the orphan purge still complete.
- The stubbed e2e suite (`serviceWorkers: "block"`) and the SQL suite stay green.

## Step 5 — premortem (§0.5)

| # | Mode | Exposed? | Mitigation |
|---|---|---|---|
| 1 | Silent data corruption (mitigation required) | Yes: wrong recipient (another community, a home that withdrew), push choices wiped by a whole-object prefs write | recipients computed in SQL with community + `status = 'in'` joins, each proved in WP-d's slice with a second community and a withdrawn home; own `jc_push_prefs` table (not `jc_accounts.prefs`); claim re-checks kind / membership / module at send time |
| 2 | Silent zero-output (mitigation required) | Yes: cron runs, nothing is sent (bad key, library break, all devices gone) | every run writes `jc_maintenance_log` with sent / gone / failed and the first error; `jc_health.ok = false` when a due row waits > 30 min → canary email; App Health "sent per day"; Send Me a Test for a person to check their own device |
| 2b | Out-of-band config drift (mitigation required) | Yes: subscriptions are frozen to the VAPID public key; the endpoint allow-list is a frozen copy of the browsers' push hosts | static-by-design note: keys are never rotated unless leaked; WP-b re-subscribes when the device's key differs from `jc_push_status.public_key`; host list re-checked at the WP-b device check, change = `Re-agreed` line; payload text built at send time from the live event row, never stored at enqueue |
| 3 | Cost blowout | Low: no paid layer | free-tier math below; call the function only when due; batch ≤ 100 people per run |
| 4 | Contract drift | Yes: push services' answers, the Web Push library | handle 201 / 404 / 410 / 413 / 429 / 5xx explicitly; pin the library version; first error logged |
| 5 | Race / ordering | Yes: overlapping cron runs, trigger + scan writing the same row | `for update skip locked` claim; unique (user, kind, ref) unsent; at-least-once delivery accepted, `tag` dedupes on the phone |
| 6 | Auth / RLS regression (mitigation required) | Yes: device endpoints are a per-device identifier; anyone able to read them could push to that device only with our private key, but they are still personal data | RPC-only tables, no policies, no table grants; no RPC returns an endpoint; status scoped to the caller; anon callable count stays 3 (`00_grants`); `jc_push_claim` / key reader `service_role` only, asserted in `00_grants` |
| 7 | Rollback | Yes | WP-a: drop functions + tables. WP-b: deploy the unregister-only `sw.js`, revert the section. WP-c: `cron.unschedule('jc-push-send')`, delete the function. WP-d: drop triggers. Each in its migration header |
| 8 | Visual drift | Yes (WP-b) | Screens to match table above; side-by-side screenshot EN + AR against the bottom-bar settings section |
| — | Users notice this behaves differently from email | Possible | ROADMAP Email rules adopted as written (opt-in per kind, default OFF, coalesce, quiet hours); email digest stays after launch |
| — | Prompt fatigue / Safari refuses the prompt | Yes | permission asked only in the Turn On tap; never on load |

## Free-tier check (verified 2026-12-15 from official Supabase docs)

- **Edge Function invocations, Free plan: 500,000 included**, no over-usage rate shown for Free ("You are only charged
  for usage exceeding your subscription plan's quota"). Source: https://supabase.com/docs/guides/functions/pricing and
  https://supabase.com/pricing (Edge Functions → Invocations: "500,000 included"). Neither page labels the quota as
  monthly in the text read; Supabase's quotas are billed per billing cycle (inferred, not confirmed on these pages).
- **Limits (Free):** 100 functions per project; wall clock 150 s; CPU time 2 s per request excluding async I/O; memory
  256 MB; request idle timeout 150 s. Source: https://supabase.com/docs/guides/functions/limits
- **Also on the pricing page:** "Free projects are paused after 1 week of inactivity" (already KG 8; R8 upgrades to Pro
  before resident data).
- **Our worst case:** the sender is invoked at most once a minute = 60 × 24 × 30 = **43,200 invocations a month
  (8.6 % of 500,000)**, and only in minutes when something is due, so real use is a small fraction of that. Sends per
  run are bounded by people with a kind on (~124 homes, a few hundred devices at most); each push is one outbound HTTPS
  request (async I/O, not CPU time). Encryption is the CPU cost: measure one 100-person batch at WP-c and keep the
  batch under the 2 s CPU limit (lower the batch if not). Push services (Apple, Google, Mozilla, Microsoft) charge
  nothing.
- **Cost impact: $0.** No paid layer is added.

## Privacy-policy note (for R8)

- The privacy policy names the push services that deliver notifications: **Apple** (iPhone / iPad / Safari),
  **Google** (Chrome / Android), **Mozilla** (Firefox), **Microsoft** (Edge on Windows). They see that a device received
  a message, when, and its size; the content is encrypted end to end (RFC 8291) and they can't read it.
- What Commons stores: per device, the push address the browser gives us, its two encryption keys and the language;
  per account, the kinds turned on. Collected only when someone taps Turn On, disclosed on that screen, deleted on Turn
  Off, Sign Out, account deletion, a "gone" answer, or after 90 days unseen. First-party: no OneSignal / Firebase SDK.
- Fits the "PII only when necessary" rule: opt-in, minimal, disclosed where collected, deleted when not needed.

## How each part is tested

| Part | Provable locally / in CI | Needs a manual device check |
|---|---|---|
| WP-a | SQL slice (dry run, rolls back): every RPC case, grants, cascade on account delete; live re-run after apply | nothing |
| WP-b | node unit test on `sw.js` (no fetch / caches; push shows title / body; click opens a same-origin URL and refuses others); Playwright with an init script that stubs `Notification`, `navigator.serviceWorker` and `PushManager` (the real worker stays blocked): each of the four states, Turn On → `jc_push_subscribe` called with the stubbed keys, kind switches save, Sign Out unsubscribes, side-by-side screenshots EN + AR | real subscribe on (1) iPhone iOS ≥ 16.4 from the Home Screen app, (2) iPhone Safari tab (must show the Add to Home Screen message), (3) Android Chrome, (4) desktop Chrome or Safari; a row lands in `jc_push_subs` for each (live query, only Zeeshan's own account) |
| WP-c | SQL slice: claim / done / retention / test rate limit / `service_role`-only grants; node unit tests for the sender's pure helpers (payload build, response-code handling: 404 / 410 delete, others count) with a fake push endpoint | Send Me a Test arrives on each of the four devices; a removed app's subscription gets deleted on the next send ("gone"); `jc_maintenance_log` row present |
| WP-d | SQL slice: each trigger enqueues for exactly the right people (second community, withdrawn home, kind off, non-organizer), coalescing, quiet-hours `not_before`, expiry, a failing enqueue never blocks the organizer's save | on the `e2e` community: publish a test event, change its time, see both pushes on Zeeshan's phone; a 23:00 change arrives at 07:00 |

Playwright stubs **cannot** exercise real push: no real push service, no real encryption, the worker is blocked, and
WebKit in CI is not iOS Safari. Delivery is proved only on devices.

## Open questions for Zeeshan

None that block WP-a. Every call above has a recommendation and is recorded as `Decided (Claude)`; veto any of them
before its part starts.
