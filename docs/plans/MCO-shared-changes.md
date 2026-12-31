# MCO-a: changes to existing lines of a protected file

Lane MCO-a adds its own marked block to `commons/assets/api.js` (`/* === MCO … additions === */` to `/* === end MCO === */`). The changes below touch existing lines there, so they are in a commit of their own, for Zeeshan's review. No other protected file has an existing line changed.

**Status: applied on `feat/mco-a-switch`, waiting for review.** The added block does nothing useful without them, so the two commits ship together or not at all.

**For a resident** (nobody ever added a second community on the device) every one of them gives the same result as before: the same storage name, the same community, the same request, the same activity key. Proven by `account.spec.js`, "MCO a1".

## 1. `jcCommunity()`: one line added inside the function

After `if (app) return app;`:
```js
  if (window.JC_MCO && JC_MCO.c) return JC_MCO.c;   /* MCO: two communities signed in: the one this page is in */
```
Why: the stored `jc_community` is one value for the whole browser, so two tabs would overwrite each other. `JC_MCO.c` is empty unless a second community was added. Proving check: a2, a3 (`mco.spec.js`).

## 2. `createClient`: which sign-in this page opens

Before:
```js
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" }
```
After:
```js
  auth: Object.assign({ persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" }, jcMcoAuth())   /* MCO: which sign-in */
```
Why: `jcMcoAuth()` adds the storage name. For everyone without a second community it is the name supabase-js 2.118.0 gives by itself (`sb-<project>-auth-token`, read in the vendored file), so sign-ins from before the update are found, and old cached pages read the same one. Proving check: a1, a2, a13.

## 3. `jcState()`: every answer about "who am I" goes through the super admin check

Before: `return rpc("jc_me_get").then(function(me){`

After: `return rpc("jc_me_get").then(jcMcoSeen, jcMcoUnseen).then(function(me){   /* MCO: a second sign-in only for a super admin */`

Why: this is the one place every page learns who is signed in. `jcMcoSeen` passes a resident's answer on unchanged, and removes a second sign-in when the server doesn't say super admin. `jcMcoUnseen` passes every error on unchanged. Proving check: a5, a7, a8.

## 4. "Active today": one key per sign-in (three places)

`"jc_active_day"` becomes `jcMcoDayKey()` in the read and the write in `jcActiveMark()`, and in the sign-out listener under it.

Why: with one key, the second community would never be marked active. `jcMcoDayKey()` is `"jc_active_day"` for the original sign-in. Proving check: a11 (`metrics.spec.js`), and the existing activity tests.
