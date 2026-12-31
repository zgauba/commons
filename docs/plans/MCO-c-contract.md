# MCO-c — contract: the digest's links name their community
Status: agreed 2026-12-31 (Claude; intent check)
Plan: `docs/plans/MCO-plan.md`, "MCO-c" and its row c1. Tier 3: one database function and the email sender. The digest is off everywhere and stays off.

Zeeshan's words (2026-12-31):
- "yes", to the plan whose part c is "Community in the digest's links", "before the digest is switched on" (`MCO-plan.md`, `ROADMAP.md`).
- "well as a super admin, i need to be allowed to be in multiple communities at one time".

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | Every link in a digest, in the email and in its plain text, names the reader's own community: each line's link, Open Commons, and the footer's | `tests/email`, "MCO-c": every kind of line, English and Arabic, daily and weekly | Pass |
| 2 | For the super admin a digest link opens in the community it names, also when the other one was used last. For a resident it opens the same page as without the name | `mco.spec.js`, "MCO-c": every page a digest links to, both cases | Pass |
| 3 | Apart from the name in the links, the emails are word for word what they were | `tests/email`: all earlier expected texts, compared with only the name taken out | Pass |
| 4 | The sender gets each reader's community from Commons, and a reader whose community is missing or malformed gets no email rather than a link to the wrong place | `s88` G74 and G75 (two communities in one morning); `tests/email`, "MCO-c" | Pass |
| 5 | Nothing else changes in the database: no function's name, parameters or permissions, all earlier checks pass, live is the same as the repository before and after, and the undo puts it back exactly | `tests/sql/rehearse.sh`; `tests/sql/compare_live.sh` before and after, and with the undo | Pass, 2026-12-31: REHEARSAL PASS, 9,986 checks; live comparison 2,494 the same before, after and with the undo, 0 unexplained each time |
| 6 | The live sender is the one in the repository, and still nothing is sent: the digest is off in every community | The deployed function downloaded and compared; a read-only query after the deploy | Pass, 2026-12-31, 16:43 UTC: version 5, downloaded again, the same 7 files; digest on in 0 communities before and after, 0 runs ever |
| 7 | A database review and a security review find nothing critical and nothing high, before anything goes live; every other finding is fixed or has a written reason | `docs/qa/mco-c-review-2026-12-31.md` | Pass, 2026-12-31: 0 critical, 0 high left; one high (a browser test that would not load) fixed before the apply |

Decided (Claude): **the footer's Stop, Weekly and Language links name it too**, so "back to Commons" from that page opens the same community. They still work for someone who isn't signed in.
Decided (Claude): **the plan said "a few lines in the email sender"; it also needs one database function**, because the sender was never told which community a reader is in. `jc_digest_run_give` gives one more field, `community`.
Order when it goes live: the database first, then the sender. The sender of today ignores the new field; the new sender without it would send nothing.

**What could go wrong:** a link broken by the added part (rows 1 to 3 read every link) · a community name in an email address line or log (it is only in links, and it is public already).
**Privacy:** the community's short name (`jubail`) is in the links of an email sent to a resident of it. No new personal data.
