# EVL plan — review note (2026-12-20)

Plan-only PR (`docs/plans/EVL-contract.md`, `EVL-plan.md`, `EVL-shared-changes.md`); no code, no `commons/` or `supabase/` changes.

- **Intent check** (`intent-check` agent, fresh context, against Zeeshan's ROADMAP words on the EVL and FBR lines): FIX, FIX, then **PASS** on round 3 (contract 35c0d36c). No ASK questions.
  - Round 1: rows changed to mockup B's look exactly (dot icon, name + one-liner, arrow) via a shared explainer piece.
  - Round 2: organizers must be able to see the contact way of a "Yes, I'd like to organize it" request (row 4).
  - Round 3 note for the record: a "Yes" request carries a contact way that Events organizers can read (data/PII, by design).
- **DB change:** none of EVL's own; depends on FBR's request storage and organizer read access (build after FBR's DB part).
- Code review: not applicable (no code). Review at build time per `/ship-pr`.

## Alignment with FBR's plan (#153), 2026-12-20
- **Ownership (coordinator decision):** FBR owns the shared request form window, the volunteer question and its rules (no default, required, contact required on Yes, "Choose how the organizers can reach you.", server `VOLUNTEER_REQUIRED` / `CONTACT_REQUIRED`), storage and Organizer Tools → Requests. EVL owns the Events list (kinds box, Request an Event button, Past fold in `events/events.js`) and Help → Events, and calls `jcFeedbackOpen({ reason: "event_request", page: "events", topics, topic })`. EVL builds after FBR-b.
- **Contract:** rows 2–4 and 8 re-agreed (self) with every difference listed under the table; placeholder names replaced with FBR's (`jc_feedback_send_v2`, `p_topic`, `p_volunteer`, `jc_feedback_area_list`, "Something Else"). Proofs now run against FBR's pieces. Nothing dropped or lowered; row 2 gains a check that the language button can't be reached while the window is open, row 3 the server refusals and who builds them.
- **Intent check:** FIX (0d42f85b: exact texts, the Yes notice and clearing had dropped, row 4 labels, full change list), then **PASS** (129b6467).
- **Open for the build:** the volunteer question wording differs between the lanes. EVL row 3 asserts "Would you like to run this event yourself (be the organizer)?" with "Yes, I'd like to organize it" / "No, just suggesting it"; FBR's contract says "Would you like to organize it?". Agree it before FBR-b is built (EVL's is closer to Zeeshan's words). Any rule FBR's merged pieces lack is added by EVL before it ships; a server refusal added that way would be an EVL migration (then data/PII rigor applies).
