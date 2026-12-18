# MET-b code review, 2026-12-18

PR zgauba/commons#118, head a0c9fb3f8262dbf1c8ab78751a605956d54ad624 (feat/met-b-integrate). Reviewer: code-reviewer agent.
Scope: folded A1-A5, commons/admin/metrics/, metrics.spec.js; server side read from supabase/commons/migrations/20261217140000_met_a_metrics.sql.

Result: 0 critical, 0 high, 1 medium, 3 low.

## Findings

### Medium
**M1. The join flow awaits the source-note call.** commons/account/account.js:322 and commons/assets/api.js jcJoinSourceNote (rpc(...).then(noop, noop)).
The chain `.then(jcJoinSourceNote(NEXT)).then(afterAuth)` waits for `jc_join_source_note` to settle. The call has no timeout and no keepalive.
Scenario: the network stalls right after jc_join succeeds. The account is already joined, but the join button stays busy and afterAuth (the redirect) waits until the request fails or times out.
Contract row 16 says a metrics call never holds up the page; this one can delay the join flow.
The rejection is swallowed, so it cannot fail the join. The wrapper version behaved the same, so this is not a regression.
Fix: do not return the promise, i.e. `.then(function(){ jcJoinSourceNote(NEXT); })`. Beware that location.href after join may abort an in-flight non-keepalive fetch. Passing keepalive via fetch would need a jcAnon-style call, but the RPC needs the session, so the simple fix is to fire it without returning it. Any total lost to an abort is acceptable by the contract.
Also: the sync-throw path is covered only by the try around localStorage. `rpc()` calling `jcDb.rpc` could in principle throw synchronously, which would reach the join `.catch` and show an error after a successful join. This is unlikely, but wrapping the call in try/catch makes the "never fails the join" comment true.

### Low
**L1. jcActiveAsked is per page, not per account.** api.js jcActiveMark. If one page signs out and signs in as another account without a reload, the second account is not marked until the next page load. SIGNED_OUT clears the stored day, but the in-memory flag stays true. Same as the wrapper; very small effect on a counter. Optional: reset `jcActiveAsked = false` in the SIGNED_OUT handler.

**L2. Extra blank lines where the MET marker blocks were removed.** api.js (before the INB marker), admin.js (before `el("langBtn")`), stub.js (before the INB marker) each now have two blank lines. No empty MET marker blocks remain (grep of "=== MET" over commons/ and tests/ finds none). The INB blocks belong to another lane; correctly untouched. Cosmetic.

**L3. Stale comment.** api.js jcHit comment says the counter is caught by the admin report; fine. But the comment above jcAnon still names `jc_hit` as the anon-only example (api.js:389). Cosmetic.

## Focus answers

1. **Parity and ordering of jcActiveMark.** Not a double count, not for a non-member, not before a valid session.
   - It sits after `jc_me_get` succeeded. A non-member's jc_me_get rejects with NOT_MEMBER and goes to the rejection handler, which does not mark. A signed-out device returns before the RPC. So it runs only for a validated member.
   - Double count: jcActiveAsked plus the stored day make it once per page and once per device-day. The server is idempotent anyway (jc_active_mark: `on conflict (user_id, day) do nothing`, member-only via jc_me()). A repeat can never inflate DAU.
   - Behaviour change vs the wrapper: for a member who owes a name (name_needed), jcState never resolved (`new Promise(function(){})`), so the wrapper never marked. Now the mark is sent before the redirect. The fetch may be aborted by location.replace; then the day stays unstored and the account page's own jcState retries (jcActiveAsked is per page, so it is false on the new page). Net effect: such members are now counted, which is correct (they are members).
   - The mark is not in the `jcState` rejection path, so a jc_me_get failure other than the two handled codes does not mark. Correct.
2. **Await / throw / block.** jcHit: try plus .catch, fire-and-forget. jcActiveMark: whole body in try, `.then(ok, noop)`, never returned or awaited by jcState. The SIGNED_OUT listener is in try. ?s=wa IIFE is in try. The one awaited path is the join source note (M1). No path breaks page load.
3. **Owner check.** Server-enforced: jc_platform_metrics raises NOT_OWNER unless jc_is_owner() (migration line ~468); it is security definer, so a client cannot widen it. The client's `owner` / `state.me.is_owner` only decides whether to show the row and call the RPC. A non-owner who types /admin/metrics/ sees "metDenied" and no call is made; if they forced the call, the server refuses. The page is noindex. The output is counts only. Nothing trusted client-side. Pass.
4. **Dead code.** None found from the removed overrides: no `jcStateBeforeMet`, no `jcHit =` reassignment, no empty MET blocks. The old `jc_hit` stub remains in stub.js deliberately (cached pages); metrics.spec asserts the new code never calls it.
5. **Other.**
   - ?s=wa regex `[?&]s=wa(&|$)` is anchored to the query string; ok. First touch only; cleared after join regardless of note success (so a failed note loses the source, acceptable).
   - jcJoinSourceNote classifies "invite" by regexp on NEXT, which jcSafeNext has already restricted. Server only accepts joins < 24 h old, once per account.
   - The p_installed value is a plain boolean from jcStandalone; jc_hit_v2 is anon-callable and writes only counts (page check enforced by the table constraint). Abuse = count inflation only, same as jc_hit.
   - Time zone: client day is Asia/Dubai; server day is the community tz. The client's once-a-day gate and the server day can disagree for a non-Dubai community, giving at worst a skipped or duplicate attempt (idempotent). Fine for now; relevant only when another community is added.
   - metrics.js renders every value through esc() or numeric checks; no innerHTML of unescaped data (community names escaped via row()).

CODE-REVIEW: critical=0 high=0 head=a0c9fb3f8262dbf1c8ab78751a605956d54ad624

## Disposition (coordinator, 2026-12-18)

| Finding | Disposition |
|---|---|
| M1 join waits on the source note | **Fixed.** `jcJoinSourceNote` races the call against 3 s and catches a synchronous throw; the join still waits briefly so the note is sent before the page moves on. New test `metrics.spec.js` "a stalled note holds the join for at most 3 seconds" (note stalls 20 s): fails on the previous `api.js` (URL never reaches home/ in 8 s), passes now. `metrics.spec` + `account.spec`: 66/66 Chromium mobile. |
| L1 per-page once flag after an in-page account switch | Accepted: same as the approved wrapper; the next page load marks the second account. |
| L2 blank lines where marker blocks were | Accepted: cosmetic. |
| L3 comment names `jc_hit` | **Fixed** (`jc_hit_v2`). |
| Behaviour change: members who still owe a name are now marked active | Accepted: they are signed-in members using the app that day; the server ignores repeats. |
