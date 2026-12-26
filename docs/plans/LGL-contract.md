# LGL — contract

Status: agreed 2026-12-26 (Claude; intent check)
Plan: ROADMAP R7 "Empty For You lines name sections that may be off"; R8 "Photo screens" and R8 "Email" (backup failure email); /plan-change in session, 2026-12-26. No database change.

Zeeshan's words:
- 2026-12-26: "Yes start My Home → App and the launch-gate leftovers as two build lanes". The leftovers named to him just before: "photo wording, backup failure email, "For You" lines that mention sections that are off"

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | Every screen where a photo is added in Pets, Community Cats (a cat's photos, a report, any other picker there), Marketplace and Borrow says, before a photo is chosen: no children's names or faces, no one else without their consent, and no house numbers or car plates. One shared sentence, the same words everywhere, EN and AR | A test that opens each picker and reads the sentence, EN and AR; the list of every `type="file"` in `commons/` in the review, each marked covered or why not | |
| 2 | The sentence stays on screen after a photo is chosen and while it is being made smaller. What each screen already said (who sees the photo, up to 4 photos, location data removed) is still there | Same test, before, during and after choosing a photo | |
| 3 | The sentence sits in the existing help style and touches nothing around it, at 320 and 375 px, EN and AR | Pictures of each screen in `docs/qa/lgl/`, next to the same screen today | |
| 4 | The empty For You line on the Commons home never names a section that is off: event sign-ups only while Events is on, bookings only while Bookings is on, missing pets only while Pets is on, listings only while Marketplace or Borrow is on. With every section off it names none of them and still reads as a full sentence. With every section on it says what it says today | `home-v2.spec.js`: every section on; every section off; Events only; Events off; Bookings off; Pets off; Marketplace and Borrow off; with and without Cats to-dos; EN and AR | |
| 5 | The backup failure email is sent from `Commons <backup@commons.ae>`. Nothing else in the backup script changes, and `onboarding@resend.dev` is no longer used by any running code | `ops/backup/test-local.sh`, with a check of the sender that fails on today's script; `git grep onboarding@resend.dev` finds only old migrations and documents | |
| 6 | Before merge: a real failure email, sent by this branch's script from the Mac mini with the mini's own Resend key, goes out from `backup@commons.ae` and arrives | Only the forced-failure command of `ops/backup/test-mini.sh` step 3, run on the mini against a separate copy of this branch's script (not the whole test script, which reinstalls); the installed script's checksum is the same before and after; the log line "alert sent (HTTP 2xx)" in the review; Zeeshan says the email arrived | |
| 7 | Post-merge: the new script is installed on the Mac mini (checksum equals the repo's) and the next nightly backup succeeds | Checksum and the backup's own success line in the review | |
| 8 | Help pages: any Help line about adding photos agrees with the new sentence, EN and AR, or the review says none exists | A search of `commons/help/content*.js` for photo lines, listed in the review | |

Decided (Claude): the sentence follows the Terms of Use, so Pets' stricter "keep people out" becomes "no one else without their consent".
Decided (Claude): the wording changes to lines in protected files are written up in `docs/plans/LGL-shared-changes.md` for Zeeshan, as the lane rule asks.
Not included (the other open launch-gate items need Zeeshan or come last): the sign-in email limit, the private repo switch, fresh codes, removing test data, the manual run-through.
