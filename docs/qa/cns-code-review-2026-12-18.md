# CNS — code review, 2026-12-18

Reviewer: `code-reviewer` on `feat/cns-consent` at 16e37cc (read-only). Verdict: APPROVE. Critical 0 · High 0 · Medium 0 · Low 4.

| # | Severity | Finding | Disposition |
|---|---|---|---|
| C1 | Low | "editing does not ask again" only asserted `#cnsHome` count 0 (would pass with the feature removed) | **Fixed**: the test now saves the edit and asserts 0 `jc_consent_record` calls and 1 `jc_home_edit` call |
| C2 | Low | version `2026-12-18` = the pages' Last updated date, not bumped although the wording changed today | Accepted: nothing is live; `CNS-shared-changes.md` notes the first live apply carries the final wording and every later text change gets a version bump |
| C3 | Low | Privacy §3 / §8 rows say a little more than contract row 5 names | Accepted: accurate, and the drafts match |
| C4 | Low | `homeAgreed` is shared by claim and invite within one visit | Accepted: the same acknowledgement |

Verified by the reviewer: `joinAgreed` survives re-renders and is cleared on sign-out; sign-up blocks before any `signUp`
call; `doJoin` records, then joins, and a failed record lands on the code step with the box still ticked; claim and invite
record first and unbusy on failure; the stub.js wrapper is sound (function binding reassigned before `module.exports`);
the specs fail without the feature and use no sleeps; existing-spec edits are added `.check()` lines only.

Tests run (Chromium mobile): full suite once, 1345 passed (before the C1 change); after the fixes `cns-consent.spec.js`
9 passed. Screenshots: `docs/qa/cns/*-before-after.png` (create-account and claim steps, EN + AR, main vs this branch),
looked at: shared `label.check`, nothing touches, AR right-to-left. `node tests/ci/design-guard.mjs`: OK (baseline only).
