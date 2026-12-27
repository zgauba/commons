# BLK — shared changes (for Zeeshan's review)

Lane rule (`docs/plans/PARALLEL-lanes.md`). S1 to S6, S9 and S10 are needed for the contract to pass; together they are exactly
`docs/plans/BLK-shared-changes.patch` and are the "BLK shared changes" commits. S7 and S8 are
document lines, not applied. Tests named here are in `tests/e2e/specs/blk-wait.spec.js`.

## S1. `commons/assets/api.js`, `rpc()`: keep the answer's HTTP status on the error
Before:
```js
    if (res.error) throw jcErr(jcCode(res.error.message), res.error);
```
After:
```js
    if (res.error) {
      var e = jcErr(jcCode(res.error.message), res.error);
      e.status = res.status;                            /* BLK: 0 = no answer, 5xx = the server failed (jcUnreachable) */
      throw e;
    }
```
Why: the only way to tell "the server failed" from "the server said no" when the account read fails. Only adds a field.
Proof: "can't reach Commons" (the account 504 and offline parts).

## S2. `commons/assets/api.js`, `jcState()`: a failed renewal is not "signed out"
Before:
```js
    if (!session) return { status: "signed_out" };
```
After:
```js
    /* BLK: the renewal failed on the server's side or never got there: the saved sign-in is kept, so this isn't signed out */
    if (!session && r.error && r.error.name === "AuthRetryableFetchError") {
      var un = jcErr("NETWORK", r.error);
      un.status = r.error.status;
      throw un;
    }
    if (!session) return { status: "signed_out" };
```
Why: this is what sent a signed-in resident to Sign In. A refused renewal has another error name and is still signed out.
Proof: "can't reach Commons" (renewal 504 and offline) and "a sign-in the server refuses is signed out, as before".

## S3. `commons/admin/admin.js`, start-up
Before: `jcState().then(function(s){` · After: `jcPageState().then(function(s){`
Why: the shared wait, as on every other page. Proof: the Organizer Tools rows of the loop.

## S4. `commons/assets/landing.js`, start-up
Before: `jcState().then(function(s){` · After: `(mode ? jcState() : jcPageState()).then(function(s){`
Why: the wait shows only while nothing is decided; a signed-out visitor already has the page (`mode` is set).
Proof: the Commons home rows of the loop; "a signed-out visitor sees the Commons home at once".

## S5. `commons/assets/landing.js`, `setMode()`
Before:
```js
function setMode(m){
  mode = m;
```
After:
```js
function setMode(m){
  jcWaitDone();
  mode = m;
```
Why: the Commons home has no `#view` for the wait to watch. Proof: the Commons home rows (the wait is gone once open).

## S6. `commons/assets/landing.js`, `render()`
Before: `el("errbar").style.display = configFailed ? "block" : "none";`
After: `el("errbar").style.display = configFailed && mode ? "block" : "none";`
Why: with no connection, a language switch would add "showing defaults" above the new message, with nothing shown.
Proof: "Commons home: can't reach Commons" (the bar stays hidden after a language switch while offline).

## S7. `docs/architecture.md`: new line after the "My Home → App is a list of rows (MHA…" line (not applied)
```
- [repo] **Page wait (BLK, 2026-12-27):** every app page starts with `jcPageState()` (`commons/assets/wait.js`, `wait.css`, strings `strings/blk.js`): "Loading…" after half a second, Try Again after 10 s, and "Commons couldn't be reached. You're still signed in." when the sign-in renewal or `jc_me_get` gets a 5xx or no answer. `jcState()` rejects with `status` in that case instead of answering `signed_out`; a refused renewal is still `signed_out`.
```

## S8. `docs/plans/ROADMAP.md`: after the "**BLK: no blank page…" item (not applied)
```
  ✓ **Built 2026-12-27** (`docs/plans/BLK-contract.md`), and a sign-in renewal the server fails no longer signs anyone out.
```

## S9. `commons/assets/landing.js`, `forYouHtml()`: For You's failure box uses the shared one (code review, 2026-12-27)
Before:
```js
  var fail = failed.length ? '<div class="fyfail" role="alert"><p>' + esc(jcT("hv2_fy_fail")) + '</p>' +
    '<button class="btn ghost" type="button" id="fyRetry">' + esc(jcT("hv2_fy_retry")) + '</button></div>' : '';
```
After:
```js
  var fail = failed.length ? jcFailHtml("fyRetry", jcT("hv2_fy_fail"), ' role="alert"') : '';
```
Why: the same box was written out twice. The page shows exactly what it did. Proof: `home-v2.spec.js`, `inb.spec.js`.

## S10. `tests/e2e/specs/stub.js`: export `CORS` (code review, 2026-12-27)
Before: `module.exports = { stubBackend,` · After: `module.exports = { CORS, stubBackend,`
Why: `blk-wait.spec.js` had its own copy. Tests only. Proof: `blk-wait.spec.js`.
