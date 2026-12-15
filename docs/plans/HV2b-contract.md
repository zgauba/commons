# HV2b — contract (Commons home v2: Cats volunteers' read-only Reports view)
Status: agreed 2026-12-15 (Claude; intent check below)
Plan: `docs/plans/HV2-plan.md` (H3 by Zeeshan; Q1 default; §3.2 "Cats → Reports for a volunteer"; §6 row 6). Server side:
HV2a (live 2026-12-15: volunteers get the open cat reports without the number or the reporter's home).

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | A Cats volunteer (`cats_vol`) sees a **Reports** tab on the Cats page, with the open count ("Reports (2)"), and `cats/?tab=reports` opens it. Each card shows its date, photo (opens the viewer), note, place and the map link; it shows **no** reporter line ("From …"), **no** WhatsApp link, **no** Add as New Cat / Already Known / Not a Stray buttons and **no** Waiting / Closed chips (so the volunteer never asks for the closed list), and a line says a coordinator follows up and closes each report. | `cats-reports.spec.js` "a volunteer: the read-only Reports tab …" (hrefs, counts, absent controls, calls: only `p_show: "open"`, no `jc_cat_report_close`) | |
| 2 | A resident still gets no Reports tab and never calls `jc_cat_reports_list`, also with `?tab=reports`; a coordinator's tab is unchanged (every existing coordinator case in `cats-reports.spec.js` passes untouched). | `cats-reports.spec.js` "a resident never gets the Reports tab …" + the existing coordinator cases | |
| 3 | The report form tells residents the truth after HV2a: the privacy line, the photo line and the photo confirmation say Cats volunteers see the report and its photo while it is open, and never the reporter's home or number (EN and AR). The change to `strings/cats.js` (protected) is written up in `HV2-shared-changes.md` (S7) and applied on this branch because the spec asserts it. | `cats-reports.spec.js` "the report form says volunteers see the open report, never your home or number" (EN + AR text asserts) | |
| 4 | New strings live in the new pack `commons/assets/strings/hv2.js` (EN + AR twins), loaded by every page after `strings/r6.js`. | `strings-parity.spec.js` | |
| 5 | EN and AR screenshots of the volunteer's Reports tab, side by side with the coordinator's tab (the reference screen), are saved in `docs/qa/hv2b/`. | screenshots + review file | |

Decided (Claude): the volunteer's tab sits where the coordinator's does (after Activity), so both roles see the same tab order.
Decided (Claude): the volunteer's card reuses the coordinator's card (`rqBodyHtml`, the shared dated-entry list) minus the reporter line and every action; no new component.
