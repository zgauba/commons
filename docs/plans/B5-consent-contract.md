# B5 — contract (Privacy Policy 1.1 and the consent version bump)
Status: agreed 2026-12-23 (Claude). Intent check c8805d0b: FIX on the existing-members limit → turned into the open question below; consent_current change and Terms decision ruled fine.
Plan: B5 lane, 2026-12-23. Source: `docs/plans/FBR-shared-changes.md` row B5, and Zeeshan's answer.

Zeeshan's words this contract answers (2026-12-23, to the main session):
- "yes, go with 1.1 and move the consent version but be mindful of the sequencing risk and move forward accordingly"
- The question he was answering is B5 in `FBR-shared-changes.md`: "Version 1.1 and the publish date, **your call**; and
  whether `JC_CNS_VERSION` (`api.js`, protected) moves so members are asked again".

Scope: one migration (JubailCommons `qrpxfssdeeuzmsmlbtbu`) + its SQL slice; `commons/legal/content-privacy.js` (EN + AR);
`docs/legal/privacy-policy-draft.md` header; `commons/assets/api.js` (the constant); `tests/e2e/specs/cns-consent.spec.js`;
one B5 status line in `FBR-shared-changes.md`. Tier: data / auth / PII (consent): full rigor.

## What the SQL allows today (read from the live function, 2026-12-23)

- `jc_consent_record(kind, version)` accepts any version listed in `jc_legal_versions` for that kind, whatever its
  `published` date; an unlisted one → `BAD_VERSION` (the page shows the generic "out of date" error, not the banner).
- `jc_private.consent_current(user, kind)` is true only when the account holds **exactly** the newest listed version
  with `published <= current_date`. The database runs in **UTC**, so a date flips at 04:00 Abu Dhabi time.
- So with that rule no `published` value is safe for both pages at once: published on or before today → the open old
  page (records `2026-12-18`) is refused at join / claim / invite accept until the new page is live; published later →
  the new page (records `2026-12-23`) is refused until that date. The merge needs Zeeshan's word (Supabase + `api.js`
  paths), so the gap between the live apply and the deploy is not ours to make short.

Decided (Claude): **"current" becomes "holds the newest published version, or a newer listed one"** (same
signature, body only; `jc_private`, not a signup-class RPC). Holding a newer version of the documents than the one in
force means the person agreed to documents at least as new. It adds no way in: an account could already record any
listed version itself. With it, the new rows are listed with `published = 2026-12-26` (00:00 UTC = 04:00 Abu Dhabi):

| Time | Old page (sends 2026-12-18) | New page (sends 2026-12-23) |
|---|---|---|
| Before the live apply | works (as today) | not served yet |
| Apply → merge/deploy (any time before 2026-12-26 04:00 Abu Dhabi) | works: 18 is still the version in force | works: 23 is listed (no BAD_VERSION) and newer than the one in force |
| From 2026-12-26 04:00 Abu Dhabi | refused → the existing update banner (CGT); reload gets the new page | works: 23 is in force |

No broken window as long as the merge happens before 2026-12-26 04:00 Abu Dhabi. The page says "Last updated: 23 December 2026" (the text's date); the database enforces it from 26 December (the rollout date): the label and the date it takes effect differ by three days, on purpose. If it lands later, old pages doing a
join / claim / invite accept between that time and the deploy see the update banner (no data written, no generic
error); pre-launch that is testers in `e2e` only.

## Done when

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **The new version is accepted.** `jc_legal_versions` lists `2026-12-23` for `join` and `home_location`; `jc_consent_record(kind, '2026-12-23')` records it for a signed-in account (both kinds), before and after its published date. | SQL slice `tests/sql/s72_b5_consent_bump.test.sql` B501–B502 in the `/db-rehearse` dry run, and the live re-run | |
| 2 | **No broken window: both pages work until the published date.** With the clock before 2026-12-26 (the real date of the run, rows as the migration lists them): an account holding only `2026-12-18` passes `jc_join_v2` / `jc_home_claim_v2` (old page) and an account holding only `2026-12-23` passes them too (new page). | s72 B503–B504 | |
| 3 | **Once published, a member holding only `2026-12-18` is not current; recording `2026-12-23` makes them current.** Proven by re-dating the rows to `current_date` inside the rolled-back test: the 18-only account is refused `CONSENT_REQUIRED` at join and at home claim; after `jc_consent_record(kind, '2026-12-23')` the same calls work. An unlisted / older-than-current version still never counts; a future-dated row is not "in force". | s72 B505–B508; s68 CG12e–h still pass | |
| 4 | **The page sends the new version.** `JC_CNS_VERSION = "2026-12-23"`; the join, claim and invite steps record `p_version: "2026-12-23"`. | `cns-consent.spec.js` row 1 / row 3 assertions | |
| 5 | **A member recorded at `2026-12-18` is asked again, EN + AR.** Stubbed server that holds a `2026-12-18` record and refuses `CONSENT_REQUIRED` unless the account holds `2026-12-23` (the server rule): the signed-in not-member sees the unticked join box again on the code step, and a member with only a `2026-12-18` home acknowledgement sees the unticked map box on the claim step; ticking records `2026-12-23` and the step succeeds. Both in English and in Arabic (rtl). | `cns-consent.spec.js` "B5: … asked again" loop (EN, AR) | |
| 6 | **Privacy Policy reads Version 1.1 · Last updated: 23 December 2026**, EN + AR, on `commons/legal/privacy/` and in the header of `docs/legal/privacy-policy-draft.md`. Terms: see the decision below. | `leg-pages.spec.js` (headings parity) + a grep of the three places; screenshot of the privacy page EN + AR looked at | |
| 7 | **Rehearsed, reviewed, applied, verified live.** Full SQL suite passes with the migration in a rolled-back dry run (parts 1 + 2, count ≥ before); nothing persisted; database-reviewer + security-reviewer 0 critical / 0 high, saved; applied in one transaction with its history row; live re-run passes; advisors show no new warning. | `docs/qa/b5-consent-review-2026-12-23.md` | |
| 8 | **Nothing else breaks.** Full e2e suite green twice (CI + the Mac mini); help pages checked (EN + AR). | CI run + Mac mini run, quoted in the review file | |

Decided (Claude): **Terms of Use stay "Version 1.0 · Last updated: 18 December 2026".** Their text did not change with
FBR-b (`git log commons/legal/content-terms.js`: last change CNS, 2026-12-18). Moving their date would claim an update
that did not happen. The recorded version is a label for the set of documents shown at the box (Privacy Policy of
23 December + Terms of 18 December), so the constant's comment says "the newer of the two 'Last updated' dates".

Decided (Claude): **both kinds get a `2026-12-23` row.** The page has one constant for both boxes; a `home_location`
row is needed or the claim and invite steps would hit `BAD_VERSION`. The map acknowledgement's wording did not change,
so members who already claimed a home are not affected (the gate is only at claim / invite accept).

**Open question for Zeeshan (intent check 2026-12-23: FIX → kept as a question, not decided by Claude).** The server
asks again only at the three gated steps (join, home claim, invite accept). A tester who already joined and has a home
is **not** shown the agreement on their next visit. The B5 recommendation he said yes to reads "each tester sees the
agreement prompt once more". His earlier decision (ROADMAP R8, 2026-12-19, "skip the catch-up screen") was about members
with **no** record; B5 is about members holding an **outdated** one, and his 2026-12-23 yes is the later, more specific
word, so it leans toward prompting them (intent check 2acde28e: ASK). Claude does not choose between the two readings, so this
contract does not build it. Everything above is needed either way; a next-visit prompt would be an addition on top
(a read-only "is my consent current" RPC + one shared screen), planned separately if he wants it.

Help pages: checked: Help → Getting Started says "Tick the box to say you have read the Privacy Policy and agree to the
Terms of Use" (EN + AR) and names no version or date, so no Help change.
