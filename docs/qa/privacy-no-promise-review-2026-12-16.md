# Privacy promise removed from app copy — review note (2026-12-16)

Tier: copy (cosmetic) + one rule change. No reviewer agent (copy-only screen change; no data, auth or schema change).

**Asked by Zeeshan 2026-12-16:** "We should remove that promise … Why do we even want to say what we keep? That can be in
the privacy policy" and "I am changing that rule … we should update claude.md accordingly … I agree with your
recommendations."

What changed:
- Join screen (Create Your Account): the "We keep … No ads, no trackers." line and the "What we keep" panel are gone
  (`commons/account/account.js`); keys `join_privacy_short`, `join_privacy_more`, `join_privacy` deleted, EN + AR.
- Joining help: `help_join_3` keeps only "You can delete your account any time in My Home." (EN + AR).
- Kept on purpose: what *neighbours* see (`join_name_help` under the name field, `pin_privacy` on the map).
  Lost with the panel: "never shown on bookings" (name); the Privacy Policy (R8) covers it.
- `CLAUDE.md` rule "PII only when necessary" rewritten: no privacy promises in app copy; the Privacy Policy says what is
  kept and who processes it.
- ROADMAP R8: Privacy Policy page item rewritten; "no third parties vs map tiles" closed; map tile provider = keep
  today's setup (Zeeshan 2026-12-16). `backlog.md` item closed.

Tests: `account.spec.js` (join screen asserts no promise and no "third parties" / "First-party" text; SN-2 copy test
no longer reads the removed panel), `help.spec.js`, `strings-parity.spec.js`: 54 passed, Chromium mobile, 2026-12-16.
Screenshots: not taken; the step loses two lines and the Create Account button stays on the first screen (asserted).
