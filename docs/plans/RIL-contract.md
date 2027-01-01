# RIL: the residents' road-incident list as one-line rows
Status: written 2027-01-01. Tier: look and feel. Zeeshan saw three pictures (A today's cards, B one line each, C by month) and said yes to B, 2027-01-01.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **Under the Stations map, residents see each road incident on one line: outcome, then the day,** in English and Arabic, light and dark, on 375 and 320 wide phones, nothing touching or cut off | `docs/qa/ril-review-2027-01-01.md`: seven pictures, looked at | Pass |
| 2 | **Nothing else is shown:** still only the outcome and the day, newest first; empty and failed states as before | `cats.spec.js`, the IM-4 resident tests: 3 passed on the phone project; the full suite on GitHub | Pass |

Prior art: record rows `ul.care` (`docs/design.md`, "Record rows"): REUSE, no new CSS. Screen it matches: Status History on a cat's page. Help pages: none, the list's place and words don't change.
