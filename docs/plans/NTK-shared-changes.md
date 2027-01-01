# NTK: shared changes (lane rule: `docs/plans/PARALLEL-lanes.md`)
Status: brought up to date 2027-01-01 against `main` at `20444e77`. Zeeshan said to build it that day (`NTK-contract.md`, section 1). Plan: `docs/plans/NTK-contract.md`. **S1 was applied 2026-12-31; its "says whether to build" was updated 2027-01-01.** S2 goes with slice b, S3 and S4 with the close-out, S5 is no longer needed. S2's code is a sketch: the build writes and tests the final lines.

## S1. `docs/plans/ROADMAP.md`, the NTK entry (line 64)
Replace the text after `("yes add the tracking to the roadmap")` with:

> . Planned 2026-12-30 (`docs/plans/NTK-contract.md`), not built. **Totals only** (Zeeshan 2026-12-30: "Totals only"): sent and opened per kind, last 7 and 28 days, for the owner only, on Platform Metrics. No list of single notifications: in a small community its time can point to one person. **"Shown" is left out** (Zeeshan 2026-12-30: "Leave it out"): iPhones don't report it for our notifications, and asking them to could replace a real one with an empty "Commons" on some phones. So tracking can't explain a notification that never appeared. Waits until DIG-b3 and DIG-b4 are live (b3 changes the same `jc-push-send/push.ts`); then collisions, size and the intent check are redone, and he says whether to build. Needs Privacy Policy line P5 before residents join.

## S2. `commons/assets/api.js` (protected; slice b)
**a. New lines**, directly before the comment `/* Captured BEFORE createClient: …` (line 118). That is also before MCO picks the sign-in from the address (line 167) and before `JC_FIRST_PAGE` (line 128):

```js
/* NTK: a tapped notification's link carries ?jcn=<mark>. Out of the address before anything reads it (start page,
   way back after sign-in), and kept for this tab until it is reported. */
(function(){
  try {
    var q = new URLSearchParams(location.search), m = q.get("jcn");
    if (m === null) return;
    q.delete("jcn");
    history.replaceState(history.state, "", location.pathname + (q.toString() ? "?" + q.toString() : "") + location.hash);
    sessionStorage.setItem("jc_opened", m.slice(0, 200));
  } catch(e){}
})();
```

**b. New function** `jcOpenedMark()` after `jcActiveMark` (line 858): sends the kept mark with `jc_push_opened`, never awaited, and forgets it once the call succeeds. Any error is swallowed and the mark stays for the next page.

**c. One changed line** in `jcState` (line 689; it runs after MCO has settled which sign-in this is): before `jcActiveMark();` → after `jcActiveMark(); jcOpenedMark();`

Why: every page loads this file before its own script. Proof: contract rows 9 and 10.

## S3. `docs/architecture.md`
At close-out: the migration and function counts (115 migrations, 219 signed-in callable before NTK); two tables; `jc_push_opened` and `jc_push_numbers` (signed-in callable +2, signed-out unchanged); Vault name `jc_push_open_key`; what `jc-push-purge` now also does; the `jc-push-send` version.

## S4. `docs/plans/LAUNCH-legal-help.md` (not a protected file; listed here as asked)
**Privacy Policy, replace row P5:**

| # | Change | Facts | From |
|---|---|---|---|
| P5 | Notification totals | "When you tap a notification, Commons adds one to a daily total for that kind of notification. The total doesn't record who tapped." Kept: community, day, kind, number sent, number opened: 90 days. A random code that stops double counting, with its day: 8 days. The list of queued notifications stays at 7 days and doesn't record opening. Don't write "anonymous": in a small community a total of 1 can point to someone. Check first what the hosting company's request logs keep (contract section 12) | NTK |

**Help, new row:** Organizers → Platform Metrics, if that page has a Help section by then: what sent and opened mean, and that a phone can't tell us whether it showed one. Residents' Help: none, nothing they see changes.

## S5. No longer needed
It corrected NTK's line in `docs/plans/RB3-stage-3-plan.md`, a table of what could run beside stage 3. Stage 3 was complete on 2026-12-31.

## Not needed
`strings.js` and the module packs (`strings/met.js` isn't protected), `app.css`, `tokens.css`, `nav.js`, `landing.js`, `admin.js`, `admin.css`. `stub.js` and `backends.js`: the new stubs go into `metrics-backend.js` and `push-backend.js`.
