# CC-8a — contract: the database for the Protocols tab in Community Cats
Status: proposed
Building starts only once zgauba/commons#270 (Community Cats) is merged **and** this contract has passed the check against Zeeshan's words. That is the condition he agreed to on 2026-12-30.
Plan: `docs/plans/CC-8-plan.md`, part a of three. Database only: nothing on any screen changes, and no page is written.
Migration `20261230160000_cc8a_cat_protocols.sql`, SQL slice `s91` (both reserved). Merges after the digest's stopping lane (DIG-b2, `s89`).

Zeeshan's words:
- 2026-12-19 (`ROADMAP.md:463`): "yes i like that solution for protocols". The solution, in the roadmap's words: "a Protocols tab in Cats on the Info-page model, pages written by Cats coordinators (Claude can help draft), each page shown to everyone or programme only".
- 2026-12-30, question box, may a page show a coordinator's own phone number to every neighbour: "Yes, if that person agreed (Recommended)". Nothing extra is needed here: a page's buttons already hold a number or a WhatsApp link. The reminder to ask first is part of CC-8c.
- 2026-12-30, question box: "Can I start building round 2 as soon as Community Cats is merged and each plan has passed its check against your words? […] Beside it, the Cats Protocols tab, which coordinators write and mark Everyone or Programme Only." His answer: "Yes, both (Recommended)".

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **(a) Who reads what.** With Cats on, a resident gets only the pages for everyone that aren't hidden, and nothing shows that others exist. A volunteer also gets programme-only pages, but no hidden ones. A coordinator and a community admin get all of them. A Pets, Events, Bookings or Marketplace admin counts as a resident. Nobody gets another community's pages. Signed out: refused. A page a coordinator saves comes back complete and unchanged to everyone allowed to read it: name, line and text in English and in Arabic, its rows in order, and their buttons, among them a Call number, a `wa.me` link, an email address and a Directions spot | New SQL slice `tests/sql/s91_cat_protocols.test.sql`, built like `s52_community`: one check per role, one per kind of page, a second community; and one full page for everyone and one for the programme, saved through `jc_cat_protocol_save` as a coordinator, then read back through both read functions as a resident, a volunteer and a coordinator, every field compared with what was saved. `00_grants` extended with the five functions | |
| 2 | **(a) Who writes, and what is refused.** Only coordinators and community admins can add, change, hide, show or move a page; a volunteer and a resident get `NOT_ADMIN`. A page without the choice "everyone" or "programme" is refused. So are a missing English name, text over 4,000 characters, a 31st page, a 41st row, a third button in a row and a link that isn't `https`. Saving over someone else's newer version is refused (`STALE`). With Cats off, all five functions answer `MODULE_OFF` | Same slice | |
| 3 | **(a) Safe to apply and to undo.** The migration only adds: one table, five functions callable by signed-in people, and at most internal helpers. It replaces no existing function and touches no existing row. No signed-in or signed-out role can read the table directly. The whole SQL suite passes on the copy with more checks than `MIN_CHECKS` on `main` at that moment (8371 today, higher once the digest's stopping lane is in), and `MIN_CHECKS` is raised to the new count. The rollback file removes everything it added | `tests/sql/rehearse.sh` with `20261230160000_cc8a_cat_protocols.sql` ends in `REHEARSAL PASS`; the rollback run on the copy, then compared with the schema before; database and security reviews saved in `docs/qa/` | |
| 4 | **(a) The live apply, from the branch, before the merge.** Just before it: live is exactly the repo without this migration. Straight after it: live is exactly the repo with it, the history row for `20261230160000` is there, and no protocol page exists in any community | Before: `tests/sql/compare_live.sh --without <migration>` ends in `COMPARISON PASS`. After: `tests/sql/compare_live.sh` ends in `COMPARISON PASS`; read-only queries for the history row and for the page count (0). All saved in the review, with times | |

Decided (Claude): a table of its own, `jc_cat_protocols`, with the Info page's fields plus `audience` (`everyone` / `programme`, required, no default), not two more columns on `jc_info_pages`: sharing would replace five live functions, and one missed filter would show programme pages on The Community.
Decided (Claude): five functions: `jc_cat_protocols_public()`, `jc_cat_protocols_programme()`, `jc_cat_protocol_save(p_id, p_page, p_seen, p_mark)`, `jc_cat_protocol_hide(p_id, p_hidden)`, `jc_cat_protocol_move(p_id, p_up)`. Residents and the programme have separate read functions, as everywhere in Cats. Signatures are fixed once live.
Decided (Claude): community admins can write too, because they can do everything a coordinator can in Cats.
Decided (Claude): the existing checks on text and buttons (`jc_info_text`, `jc_info_rows_check`) are used as they are, not copied.
Decided (Claude): the table doesn't store who wrote a page; the organizer log records each save and hide, without the text. No deleting: hide a page or overwrite it.
Decided (Claude): full rigor: rehearsal on the copy, database and security review, then the live apply.

**Jubail:** its pages can be entered only after Cats is switched on there (R8), because every one of these functions refuses while Cats is off (row 2). So they are entered between the switch-on and inviting residents; this change leaves Jubail with none.

Not touched: every existing table and function, `commons/`, the cat import (CC-6), notifications, scheduled jobs.
Cost: none.
Going back: `tests/sql/rollback/20261230160000_cc8a_cat_protocols.down.sql`. It deletes any pages written, so save them first.
Main risks: a programme-only page reaches a resident (rows 1, 2); a volunteer can write (row 2).
