# RIL: the residents' road-incident list as one-line rows: review note
2027-01-01. Tier 1, look and feel: no logic, data or wording change, so no reviewer agent. Contract: `docs/plans/RIL-contract.md`.

**Change:** `incListHtml` in `commons/cats/maplayers.js` draws the shared record rows (`ul.care`) instead of dated cards. Outcome in bold, then the day. No new CSS. Zeeshan chose it from three pictures on 2027-01-01.

**Pictures looked at** (made-up incidents, stubbed backend, Chromium, not kept in the repo): today's cards, the new rows and rows by month at 375, English, light; the new rows in Arabic at 375 and 320, in dark at 375, and at 320 in English. One line per row, nothing touching or cut off, Arabic mirrored with dates in the right order. Six incidents take 314 px instead of 533.

**Accepted:** "Killed" in bold stands out more than before. The list has no limit on its length, as before.

**Tests:** `cats.spec.js`, "IM-4 residents": 3 passed (phone project). One expectation changed: the day is now in `.st` of `ul.care`. Full suite: GitHub's `e2e` and `e2e-webkit` on the pull request.

**Seen on the way, older, not changed:** at 320 px the map's credit line wraps to two lines and covers the bottom edge of Full Screen and Find Me.

Also in this pull request: `ROADMAP.md`, this item closed and the cat playbook added as a proposal.

## Merge evidence
TIER: 1
