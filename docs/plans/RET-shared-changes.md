# RET — shared changes (for Zeeshan's review, applied at integration)

Lane RET (retention jobs: the five build rows of the Privacy Policy's retention table). Everything else RET needs is
in a file it owns (its migration `20261217150000_ret_retention.sql`, SQL slice `tests/sql/s62_ret_retention.test.sql`,
`commons/cats/log.js` (not protected), and its own pack `commons/assets/strings/ret.js`) or listed here.

## 1. `docs/plans/PARALLEL-lanes.md`: batch 2 lanes table, new row
- **Location:** table "Lanes (batch 2, set 2026-12-17)", after the last row.
- **Add:** `| RET | Retention jobs: the five build rows of the Privacy Policy's retention table (event answers 30 days
  after close, "out of treats" reports at close, archived pets at 30 days, organizer log 24 months / notices and
  status changes 12 months, "Former volunteer" on account deletion) | `feat/ret-*` | `20261217150000` |`
- **Why:** the version is reserved for this lane; the table is the record of reservations.

## 2. Pack file `commons/assets/strings/ret.js`, loaded by every page (DONE in this branch)
- **Location:** every page's script list, after the other lane packs, in the order `commons/index.html` lists them
  (the markers-PR step of "Before any lane of a batch starts").
- **Add:** `<script src="assets/strings/ret.js"></script>` (relative path, as `strings/h26.js` in `commons/index.html` line 97).
- **Done:** the 10 pages that load `strings/h26.js` load `strings/ret.js` right after it (pages are not protected files). Conflict risk only with another lane adding its pack line at the same spot.
- **Why:** the "Former volunteer" key (EN "Former volunteer", AR "متطوع سابق": Arabic draft) must not go into the
  protected Cats pack.
- **Proof:** `RET-contract.md` row 6 screenshot (EN + AR).

## 3. `docs/plans/ROADMAP.md`: item "Account deletion leaves names on Cats entries"
- **Location:** heading `### Account deletion leaves names on Cats entries  ·  DB  ·  found 2026-12-08`.
- **Change:** mark done: `**Done (RET, <PR>, <date>):** deleting an account blanks the stored name on that person's
  visits, sightings and vet visits; the app shows "Former volunteer". Leavers who keep an account keep their name.`
- **Why:** RET row 5 is this item.
- **Proof:** `RET-contract.md` row 5.

## 4. `docs/architecture.md` (at the live apply)
- **LAST VERIFIED (line 7):** prepend the RET apply: migration `20261217150000`, history count = file count; cron
  jobs 13 → 14 (`jc-records-purge` `20 3 * * *` → `jc_private.records_retention()`, job `records_purge`);
  `jc_private` functions +2 (`records_retention`, `account_forget`); bodies replaced: `event_close_core`,
  `jc_pets_retention`, `jc_account_delete`, `jc_purge_orphan_users`, `jc_admin_member_remove`, `jc_cat_log_json`, `jc_maintenance_status`;
  `jc_maintenance_log` job CHECK + `records_purge`
  (signatures unchanged; callable counts unchanged).
- **Jobs line (line ~108):** add `jc-records-purge` to the list, and the pets job's new step (archived pet rows deleted
  30 days after archive once their photos are purged).
- **Known gap to record:** an account deleted by hand in the Supabase dashboard skips `account_forget`
  (its Cats name and organizer-log target id stay); use `jc_account_delete` or the orphan purge.

## 5. Overlap with MET on `jc_maintenance_status` (integration order)
- MET-a (`20261217140000`) is applied live and merged (#99); its body of `jc_maintenance_status` lists
  `metrics`. RET's migration rebuilds the function from the **live** body (read with `pg_get_functiondef` at build
  time) and adds `records_purge`, so it keeps `metrics`. RET takes no MET object as input.
- **At integration:** if MET's PR changes `jc_maintenance_status` again, or MET is rolled back, re-read the live body
  and rebuild RET's copy before the apply. Proof: the dry run's `jc_maintenance_status()` keys = live keys +
  `records_purge`.

## 6. The drafts: Privacy Policy and Terms of Use (outside the repo until this lane's PR)
- Both drafts (`docs/legal/privacy-policy-draft.md`, `docs/legal/terms-of-use-draft.md`) are committed in this lane's
  PR once their markers are gone (the policy session's reply, relayed by Zeeshan 2026-12-17: "commit the drafts in the
  same pull request as the retention lane, when the markers disappear"). The policy's five `[[BUILD: …]]` markers go
  when this lane is live. Proof and the "markers still present" path: `RET-contract.md` row 9. Not edited by this
  lane before then.
