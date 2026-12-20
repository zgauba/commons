# CMP plan — review note (2026-12-20)

Plan-only PR (`docs/plans/CMP-plan.md`, `docs/plans/CMP-contract.md`); no code, no `commons/` or `supabase/` changes.

- **Intent check** (`intent-check` agent, fresh context, against Zeeshan's ROADMAP words on the CMP and CIN lines): five rounds.
  1. FIX (01b61b2f): developer listings start Not confirmed; 6-month places in Places to Check; all 8 groups on by default; colours from design tokens.
  2. FIX (0edcacd9): an icon per kind and the kinds he named tested; "Temporarily closed" on every status; new row 12 (no real place data).
  3. ASK (4a2ffb7b): two homes' "It's open" → Open, and no downgrade by age, were "Recommended, awaiting his OK".
     Answered by Zeeshan 2026-12-20 in the question box: "2 homes (Recommended)", "Never from age (Recommended)". No row changed; the two Decided lines now cite his answer.
  4. FIX (7a39bbfd): the filters proved by what the map draws; Drop a Pin on an unpinned place stays a suggestion.
  5. **PASS (b0714ba4)**, committed in 31fe6ba.
- **DB change:** planned in CMP-a (new `jc_places`, `jc_place_reports`, RPC-only with RLS on and zero policies; replaced bodies of `jc_directory_list` and `jc_private.records_retention`). Not drafted or rehearsed in this PR; CMP-a writes it, rehearses it with `/db-rehearse`, and the live apply runs at integration, one lane at a time.
- **No real place data:** the research brief and place list stay in Claude.ai; nothing from them is in this PR.
- Code review: not applicable (no code). Review at build time per `/ship-pr`.
