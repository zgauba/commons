# WP-c — shared changes (protected files, applied at integration)

**Status:** approved by Zeeshan 2026-12-16 and applied in `feat/wp-c-followup` (items 1–3; item 2's count wording adjusted, see the contract's Re-agreed line). The report fixture is `tests/e2e/specs/backends.js` `healthReport` (not `stub.js`).

Lane C does not edit protected files. Each entry: file, location, exact before → after, why, proving test.
Apply after the WP-c migration is live (the `push` key only exists from `20261216120000`).

## 1. App Health: the Notifications line — `commons/admin/admin.js`, `healthChecks(r)`

Location: right after the `["orphan_users", "photo_purge"].forEach(...)` block (ends `    else unknown(label);\n  });`),
before the comment `/* whole-platform numbers (storage, wrong codes, join lockouts) ...`.

Before:
```js
    else unknown(label);
  });

  /* whole-platform numbers (storage, wrong codes, join lockouts): the platform owner only (Zee, 2026-11-06);
```
After:
```js
    else unknown(label);
  });

  /* WP-c: web push for this community (jc_admin_report().push); last_error is the owner's only (server strips it) */
  var pu = hObj(r.push);
  if (!pu || !hObj(pu.sent_24h) || !hNum(pu.gone_24h) || typeof pu.backlog !== "boolean") unknown("adm_h_push");
  else {
    var sent = Object.keys(pu.sent_24h).reduce(function(s, k){ return s + (hNum(pu.sent_24h[k]) ? pu.sent_24h[k] : 0); }, 0);
    var pnote = owner && pu.last_error ? String(pu.last_error) : "";
    if (pu.backlog) row("adm_h_push", "bad", jcFmt("adm_h_push_backlog", { m: hNum(pu.oldest_due_minutes) ? pu.oldest_due_minutes : "?" }), pnote);
    else if (pu.last_run_failed === true) row("adm_h_push", "warn", jcFmt("adm_h_push_failed", { t: hAgo(pu.last_run_at) || "?", n: sent, g: pu.gone_24h }), pnote);
    else row("adm_h_push", "ok", jcFmt("adm_h_push_ok", { n: sent, g: pu.gone_24h }));
  }

  /* whole-platform numbers (storage, wrong codes, join lockouts): the platform owner only (Zee, 2026-11-06);
```
Why: the WP plan's App Health line (premortem #2: a silent zero-output sender must be visible to organizers);
the server data is proved by s59 W74–W79. Matches the existing rows' pattern (`row`, `unknown`, `hObj`, `hNum`, `hAgo`).

## 2. Strings — `commons/assets/strings/admin.js` (EN object, after `adm_h_job_ok`; AR twin after its `adm_h_job_ok`)

EN, add after `    adm_h_job_ok: "Last ran {t} · {n} removed.",`:
```js
    adm_h_push: "Notifications",
    adm_h_push_ok: "{n} sent in the last 24 hours · {g} phones removed (app deleted).",
    adm_h_push_failed: "Last send had a problem {t} · {n} sent in 24 hours · {g} phones removed.",
    adm_h_push_backlog: "Stuck: a notification has waited {m} minutes. The platform owner will be emailed.",
```
AR, add after `    adm_h_job_ok: "آخر تشغيل {t} · حُذف {n}.",`:
```js
    adm_h_push: "الإشعارات",
    adm_h_push_ok: "أُرسل {n} خلال آخر 24 ساعة · أُزيل {g} هاتف (حُذف التطبيق).",
    adm_h_push_failed: "واجه آخر إرسال مشكلة {t} · أُرسل {n} خلال 24 ساعة · أُزيل {g} هاتف.",
    adm_h_push_backlog: "متوقف: إشعار ينتظر منذ {m} دقيقة. سيُبلَّغ مالك المنصة بالبريد.",
```
Why: the line's labels, EN + AR (protected module pack). "The platform owner will be emailed" holds once the
canary's next 6-hourly run sees `jc_health.ok = false` (push_ok false).
Proving test: contract row 11 (Post-merge): App Health screenshots EN + AR after apply; plus an e2e stub of
`jc_admin_report` with a `push` object in `tests/e2e/specs/stub.js` (protected: add the `push` key to the stubbed
report in the integration commit) asserting the row text for ok / failed / backlog.

## 3. Manifest closeout — `docs/architecture.md` (after the live apply)

- LAST VERIFIED: add "**WP-c apply** (date): `20261216120000 wpc_push_send` applied with its history row; Edge Function
  `jc-push-send` (verify_jwt=false) deployed; anon 4, authenticated 176; live suite part 1 + part 2 counts."
- SCHEDULED JOBS layer: add `jc-push-send` `* * * * *` → `net.http_post` to the function only when `jc_push_due()`;
  `jc-push-purge` `30 3 * * *` → `jc_push_retention()` (logged `push_purge`). Cron job count 9 → 11.
- Edge Functions: add `jc-push-send` (`verify_jwt=false`, nonce gate as `jc-photo-purge`, library
  `npm:@block65/webcrypto-web-push@2.0.0`, VAPID `sub` `https://commons.ae`).
- Database layer: `jc_push_queue` (outbox), `jc_push_gone` (per-community gone counts); `jc_` tables +2.
- Observability: `jc_health.push_ok` (due row waiting > 30 min), `jc_admin_report().push`.
- Secrets: the function reads `jc_push_vapid_public` / `jc_push_vapid_private` (WP-b's ops step) via
  `jc_push_vapid()` (service_role only).
