# NTF-c: shared changes (lane rule: `docs/plans/PARALLEL-lanes.md`)
Status: proposed 2026-12-28, for Zeeshan to review. The same changes are in `NTF-c-shared-changes.patch` and are one separate commit, `726931c2` "NTF-c: shared changes (for review)". Review fixes follow it, in files that aren't shared.
Four files, all code. Everything else NTF-c needs is in its own files. No existing line of `strings.js`, `nav.js`, `app.css`, `backends.js` or `stub.js` changes.

## A1: `commons/assets/api.js`, `jcSafeNext`
After signing in, Commons only goes on to addresses on this list. The new notifications open addresses that weren't on it, so someone who had signed out would land on the Commons home instead.

| Before | After |
|---|---|
| `/^\.\.\/cats\/\?(report=1\|tab=reports)$/.test(next)))` | `/^\.\.\/cats\/\?(report=1\|tab=(reports\|cats\|log(&kind=incident)?)\|cat=<id>)$/.test(next) \|\|`, where `<id>` is the same 36-character pattern the pet link uses |
| (nothing) | `/^\.\.\/(admin\/\?open=health\|marketplace\/\?tab=reports)$/.test(next)))` |

Still refused: another site, any extra parameter, any other `tab=`, `kind=` or `open=`.
Proof: `home.spec.js` "jcSafeNext admits exactly the Cats links…" (8 admitted, 15 refused); `push.spec.js` "the tap opens its screen, after signing in first".

## A2: `commons/admin/core.js`, a link to App Health
| Where | Before | After |
|---|---|---|
| After `OPEN_ADMINS` | (nothing) | `var OPEN_HEALTH = new URLSearchParams(location.search).get("open") === "health";` and its comment |

Same pattern as `?open=requests` and `?open=admins`. Proof: with A4 and A5.

## A3: `commons/admin/core.js`, `noticeHead`
When a notification can't be queued, App Health names the section it belongs to. Until now it knew only Bookings and Pets, so the Marketplace, Borrow and parcel ones said "An event".

| Before | After |
|---|---|
| `var mod = n.kind !== "push_failed" ? null : /^booking_/.test(d.kind) ? "bookings" : /^pet_/.test(d.kind) ? "pets" : null;` `if (mod) return jcModName(mod);` | For `push_failed`, the part of the kind before `_` picks the section: booking, pet, parcel, market, borrow, cat. `home_` says "Your Home", `admin_` says "Organizer Tools". Event ones go on to name the event, as before |

Proof: `admin-health.spec.js` "a notification that couldn't be queued names its section, whichever kind it is" (every kind, EN and AR); `events-audit.spec.js` WP-d test unchanged.

## A4: `commons/admin/events.js`, `homeView`
| Before | After |
|---|---|
| (nothing, after the `OPEN_ADMINS` line) | `if (OPEN_HEALTH && has("community")) { OPEN_HEALTH = false; return show("health"); }` |
| Comment above: `or Requests / Admins once … (?open=requests, ?open=admins)` | `or Requests / Admins / App Health once … (?open=requests, ?open=admins, ?open=health)` |

Only a community admin gets App Health; anyone else sees the page as it is today. Proof: `push.spec.js` "a pin, someone who left, or Pets moderation" and "the tap when the role has ended: admin/?open=health" and "the App Health link for a former community admin who still runs Events".

## A5: `commons/admin/admin.js`, the way back after signing in
| Before | After |
|---|---|
| `var back = "../admin/";` | `var back = "../admin/" + (OPEN_HEALTH ? "?open=health" : "");` |

Proof: `push.spec.js` "after signing in first: a pin, someone who left, or Pets moderation".

## D1: closeout lines, written at integration once live has been re-read
- `docs/plans/ROADMAP.md`, NTF "Proposed parts": `NTF-c Cats + home + admins` → `NTF-c Cats + home + admins ✓ built 2026-12-28 (docs/plans/NTF-c-contract.md)`.
- `docs/architecture.md`: one more migration (`20261228150000 ntfc_cats_home_admin_push`), one more cron job (`jc-push-cats` `*/15 * * * *`), eight more notification kinds, the new `jc-push-send` version, the SQL suite's new number of checks. Numbers to be read from live, not from here.
