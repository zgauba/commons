# FBM — shared changes (protected files, applied at integration after Zeeshan's review)

FBM needs no marker block and changes no protected app file. S1–S4 are documentation, applied after the live apply
(they say "live"); S5 is an addition.

| # | File, location | Before | After | Why |
|---|---|---|---|---|
| S1 | `docs/plans/ROADMAP.md`, "Hide check on entries whose author deleted their account", heading | `### Hide check on entries whose author deleted their account  ·  DB  ·  found 2026-12-08 (IM-3 code review CR-M1)` | `### Hide check on entries whose author deleted their account  ·  DB  ·  found 2026-12-08 (IM-3 code review CR-M1)  ·  ✓ **done 2026-12-25** (FBM, `20261225100000`, `docs/plans/FBM-contract.md`)` | status |
| S2 | `docs/plans/ROADMAP.md`, "Sender addresses" | ``Still on `onboarding@resend.dev`: the feedback email (`t5_3_feedback`, BKP-b) until it is moved to a `commons.ae` address.`` | ``Feedback email from `Commons <feedback@commons.ae>` with Reply-To `hello@commons.ae`, in the digest's look ✓ 2026-12-25 (FBM). Still on `onboarding@resend.dev`: the backup failure email (BKP-b, `ops/backup/commons-backup.sh`).`` | The feedback email moved. The old line reads as if BKP-b were part of it; BKP-b's failure email is a separate sender |
| S3 | `docs/plans/ROADMAP.md`, R8 "Email" | ``  - ✓ Verify **commons.ae in Resend** (done 2026-12-23). Still to do: move the feedback email off the test sender`` ⏎ ``    `onboarding@resend.dev`, which only delivers to the account owner.`` | ``  - ✓ Verify **commons.ae in Resend** (done 2026-12-23). ✓ Feedback email moved off the test sender (FBM, 2026-12-25). Still`` ⏎ ``    to do: the backup failure email, on `onboarding@resend.dev`, which only delivers to the account owner.`` | status |
| S4 | `docs/architecture.md`, T5.3 line, "**Owner email:**" | ``at most one email an hour via Resend (`net.http_post`; counts + home labels, never the text);`` | ``at most one email an hour via Resend (`net.http_post`; from `Commons <feedback@commons.ae>`, Reply-To `hello@commons.ae`, HTML in the digest look + plain text since FBM 2026-12-25, pictures from `commons/assets/email/`; counts + home labels, never the text);`` | manifest closeout |
| S5 | `docs/plans/ROADMAP.md`, new entry after the "Hide check …" entry | (nothing) | The block below | A follow-up from FBM's review |

S5 text:

```
### Feedback email: wait longer after a rejected send  ·  DB  ·  from FBM's review (2026-12-25), older than FBM
- `jc_private.feedback_notify` sends a failed batch again on its next run, every 10 minutes, for as long as Resend refuses
  it (a wrong key or sender, say). Accepted as it is: nothing is lost, and each failure is in `jc_maintenance_log`.
  Later: wait longer after each refusal in a row, and show it in App Health. Data tier, `/db-rehearse`.
```

Manifest closeout, `docs/architecture.md` (after the live apply; re-query, don't copy):
- LAST VERIFIED line and the "migrations applied" line: + `20261225100000 fbm_feedback_email_hide_fix` (86 → 87 files if
  no other lane applied first). Four function bodies (`jc_private.feedback_notify`, `jc_cat_log_hide`, `jc_cat_log_json`,
  `jc_market_get`), same signatures and grants; function, table, grant, policy and cron counts unchanged.
- SQL suite: 3993 checks (1869 + 2124) in FBM's dry run, slice `s75`; re-count at integration if another lane added tests.
