# NTK-a review: notification totals, database part (2027-01-01)

Scope: `20270105100000_ntk_push_totals.sql`, its undo, `s101`, and the lists it touches. Reviewed at `dd76eca8`; the three fixes below came after.
Reviewers: `database-reviewer` and `security-reviewer` (the security review also read the sender, `0109be81`). Both: safe to apply. Critical 0, High 0.

| # | Severity | Finding | Disposition |
|---|---|---|---|
| S-M1 | Medium | Totals hide who opened what inside the app, but the host's request log and the 7-day queue together could still show it to someone with project access | **Deferred** to the privacy text (contract row 19): no "anonymous", no "nobody can see"; check what the host's logs keep first. Inferred by the reviewer, not checked in a log |
| D-L1 | Low | Before 03:30 UTC yesterday has openings but no "sent" yet | **Fixed**: only counted days are summed (T80) |
| S-L1, D-L5 | Low | An unreadable key would stop all sending | **Fixed**: it reads as no key (T51, T52) |
| S note | Note | The key was read before the mark's shape was checked | **Fixed**: shape first |
| D-L2 | Low | Notifications sent before the sender adds marks count as sent, so "None opened in 7 days" can show wrongly for about a week | **Accepted**, before launch; the three parts go live close together |
| D-L3 | Low | A message queued again while it is being sent can be missing from "sent" | **Accepted**: rare; the fix would change `jc_push_done` |
| S-L2 | Low | A mark counts in the community of whoever opens it first | **Accepted**: totals only, one per notification really received |
| D-L4 | Low | Two taps at the same instant aren't tested | **Accepted**: the primary key decides; read and confirmed by both reviewers. The undo was run by the builder on the copy |
| S note | Note | A kind with a digit would never count | No change: `jc_push_kinds` refuses such a name |
