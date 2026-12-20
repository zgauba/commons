# EVL plan — review note (2026-12-20)

Plan-only PR (`docs/plans/EVL-contract.md`, `EVL-plan.md`, `EVL-shared-changes.md`); no code, no `commons/` or `supabase/` changes.

- **Intent check** (`intent-check` agent, fresh context, against Zeeshan's ROADMAP words on the EVL and FBR lines): FIX, FIX, then **PASS** on round 3 (contract 35c0d36c). No ASK questions.
  - Round 1: rows changed to mockup B's look exactly (dot icon, name + one-liner, arrow) via a shared explainer piece.
  - Round 2: organizers must be able to see the contact way of a "Yes, I'd like to organize it" request (row 4).
  - Round 3 note for the record: a "Yes" request carries a contact way that Events organizers can read (data/PII, by design).
- **DB change:** none of EVL's own; depends on FBR's request storage and organizer read access (build after FBR's DB part).
- Code review: not applicable (no code). Review at build time per `/ship-pr`.
