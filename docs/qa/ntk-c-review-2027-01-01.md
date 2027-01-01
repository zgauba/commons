# NTK-c review: notification totals, sender part (2027-01-01)

Scope: `git diff 3857336e..0109be81` (`jc-push-send` and its tests). `code-reviewer`: approve. `security-reviewer`: safe to deploy (with the database part, `ntk-a-review-2027-01-01.md`). Critical 0, High 0, Medium 0.
Tests: `tests/push` 31 of 31, `tests/email` 122 of 122. Nine faults planted by the reviewer, all caught.
Order: deploy only once the app part (NTK-b) is served.

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | Low | A mark that can't be made shows as "Last send had a problem" in App Health although everything was delivered | **Accepted**: contract row 1 asks for it to be logged; App Health's overall state stays green |
| 2 | Low | Sends without a mark still count as sent | **Accepted**: see D-L2 in the database review |
