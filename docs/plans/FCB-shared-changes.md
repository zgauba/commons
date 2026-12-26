# FCB: shared changes (lane rule: `docs/plans/PARALLEL-lanes.md`)
Status: **applied 2026-12-25**, after migration `20261226100000` went live. ROADMAP: the existing entry for this idea was ticked instead of adding a new one. Find each place by its text.
No other protected file changes: the strings are in FBR's own pack, and the test data is in `fbr.spec.js`.

## `docs/architecture.md`
- Applied migrations: `20261226100000_fcb_contact_both`: `jc_feedback.contact_via` also takes `both` (two CHECKs replaced), new bodies for
  `jc_feedback_send_v2` and `jc_private.feedback_item`, same signatures and grants. No new table or function.
- SQL suite: + 21 checks, slice `s78_fcb_contact_both`. Recount on live after the apply.
- The "Feedback form (FBR-b, #181, 2026-12-22)" line, add at its end: "Contact is No, Email, WhatsApp or both (FCB, 2026-12-25); a `both`
  item is sent to the inboxes as `via: "email"` with both details, so a page cached before FCB still shows the email link."

## `docs/plans/ROADMAP.md`
- Add with the finished pre-launch items: "**FCB, feedback form: contact by email, WhatsApp or both** (Zeeshan 2026-12-25) · DB + app ·
  `20261226100000`, `docs/plans/FCB-contract.md`".
- Add to the later, small items: "**Email links in the inboxes: refuse `%` in an address** · app · an encoded comma could add a second
  recipient when an admin taps the link; check first whether sign-up accepts such an address (FCB security review, 2026-12-25)".
