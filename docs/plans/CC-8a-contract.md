# CC-8a — contract: the database for the Protocols tab in Community Cats
Status: proposed
Plan: `docs/plans/CC-8-plan.md`, part a of three. Database only: nothing on any screen changes, and no page is written.
Migration `20261230160000_cc8a_cat_protocols.sql`, SQL slice `s91` (both reserved). Merges after the digest's stopping lane (DIG-b2, `s89`).

Zeeshan's words:
- 2026-12-19 (`ROADMAP.md:463`): "yes i like that solution for protocols". The solution, in the roadmap's words: "a Protocols tab in Cats on the Info-page model, pages written by Cats coordinators (Claude can help draft), each page shown to everyone or programme only".
- 2026-12-30, question box, may a page show a coordinator's own phone number to every neighbour: "Yes, if that person agreed (Recommended)". Nothing extra is needed here: a page's buttons already hold a number or a WhatsApp link. The reminder to ask first is part of CC-8c.
- 2026-12-30, question box, building it beside My Home and sign-up: "Yes, both (Recommended)".

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **(a) Who reads what.** With Cats on, a resident gets only the pages for everyone that aren't hidden, and nothing shows that others exist. A volunteer also gets programme-only pages, but no hidden ones. A coordinator and a community admin get all of them. A Pets, Events, Bookings or Marketplace admin counts as a resident. Nobody gets another community's pages. Signed out: refused | New SQL slice `tests/sql/s91_cat_protocols.test.sql`, built like `s52_community`: one check per role, one per kind of page, a second community. `00_grants` extended with the five functions | |
| 2 | **(a) Who writes, and what is refused.** Only coordinators and community admins can add, change, hide, show or move a page; a volunteer and a resident get `NOT_ADMIN`. A page without the choice "everyone" or "programme" is refused. So are a missing English name, text over 4,000 characters, a 31st page, a 41st row, a third button in a row and a link that isn't `https`. Saving over someone else's newer version is refused (`STALE`). With Cats off, all five functions answer `MODULE_OFF` | Same slice | |
| 3 | **(a) Safe to apply and to undo.** The migration only adds: one table, five functions callable by signed-in people, and at most internal helpers. It replaces no existing function and touches no existing row. No signed-in or signed-out role can read the table directly. The whole SQL suite passes on the copy with more checks than `MIN_CHECKS` on `main` at that moment (8371 with RJR, higher once the digest's stopping lane is in), and `MIN_CHECKS` is raised to the new count. The rollback file removes everything it added | `tests/sql/rehearse.sh` with `20261230160000_cc8a_cat_protocols.sql` ends in `REHEARSAL PASS`; the rollback run on the copy, then compared with the schema before; database and security reviews saved in `docs/qa/` | |
| 4 | Post-merge: **(a)** live is exactly the repo, and no page exists in any community | `tests/sql/compare_live.sh` ends in `COMPARISON PASS` after the apply; a read-only count of the new table = 0 | |

Decided (Claude): a table of its own, `jc_cat_protocols`, with the Info page's fields plus `audience` (`everyone` / `programme`, required, no default), not two more columns on `jc_info_pages`: sharing would replace five live functions, and one missed filter would show programme pages on The Community.
Decided (Claude): five functions: `jc_cat_protocols_public()`, `jc_cat_protocols_programme()`, `jc_cat_protocol_save(p_id, p_page, p_seen, p_mark)`, `jc_cat_protocol_hide(p_id, p_hidden)`, `jc_cat_protocol_move(p_id, p_up)`. Residents and the programme have separate read functions, as everywhere in Cats. Signatures are fixed once live.
Decided (Claude): community admins can write too, because they can do everything a coordinator can in Cats.
Decided (Claude): the existing checks on text and buttons (`jc_info_text`, `jc_info_rows_check`) are used as they are, not copied.
Decided (Claude): the table doesn't store who wrote a page; the organizer log records each save and hide, without the text. No deleting: hide a page or overwrite it.
Decided (Claude): full rigor: rehearsal on the copy, database and security review, then the live apply.

Not touched: every existing table and function, `commons/`, the cat import (CC-6), notifications, scheduled jobs.
Cost: none.
Going back: `tests/sql/rollback/20261230160000_cc8a_cat_protocols.down.sql`. It deletes any pages written, so save them first.
Main risks: a programme-only page reaches a resident (rows 1, 2); a volunteer can write (row 2).
