# SLA: shared changes (lane rule: `docs/plans/PARALLEL-lanes.md`)
Status: proposed 2026-12-25. Applied at integration, **after migration `20261225120000` is live**. Find each place by its text.

## Help and Privacy Policy
No change. The review quotes the texts that were checked.

## `docs/architecture.md` (at the closeout, once applied)
- Applied migrations: `20261225120000_sla_no_answers_in_log`, one new body for `jc_event_signup(uuid, jsonb)`, same
  signature and grants; md5 `cb80ac50…` before, `f8b62269…` after; old `signup` values in `jc_state_log` overwritten.
  No new table or function.
- SQL suite: + 14 checks, slice `s77_sla_log_answers`. Recount on live after the apply.
- The `jc_state_log` line ("entry/booking/pet state changes"): add "a `signup` row's value is only `"in"`; sign-up answers
  live in `jc_event_entries` alone (SLA, 2026-12-25)".

## `docs/plans/ROADMAP.md`
- Add with the finished pre-launch items: "**SLA, no sign-up answers in the activity log** (Zeeshan 2026-12-25) · DB ·
  `20261225120000`, `docs/plans/SLA-contract.md`".
