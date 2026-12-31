# RMV and WFA, app part: shared changes (lane rule: `docs/plans/PARALLEL-lanes.md`)
Status: 2026-12-31, applied on `feat/rmv-wfa-app`, in a commit of their own. No shared CSS, no `api.js`.

| File | Change | Existing line changed? |
|---|---|---|
| `commons/assets/strings/admin.js` | `adm_hh_remove_q` (the question) and `adm_hh_removed` (the message afterwards), English and Arabic | **Yes**, these two in both languages |
| the same | New: `adm_hh_remove_last`, `adm_hh_remove_code` | No |
| `commons/assets/strings.js` | New: `err_RUNS_COMMONS`, `err_NOT_MEMBER`, `acct_delete_link`, `acct_delete_help`, and for the waiting card `mh_wait_label`, `_text`, `_ends_1`, `_ends`, `_btn` | No |
| `docs/plans/ROADMAP.md` | Tick on "The claim form gives the same wrong advice" | One line |

`err_NOT_MEMBER` is a shared message: every screen that used to say "Something went wrong" for that answer now says the new sentence.

`ROADMAP.md` also: RMV and WFA ticked as built, three lines. After the live step, in the next pull request (digest b4b): `jc_home_waiting`, `RUNS_COMMONS`, what Remove deletes and the new counts in `architecture.md`; rows 20 to 24 of `SMF-contract.md` closed.
