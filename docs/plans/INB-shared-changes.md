# INB: changes to protected files (for Zeeshan's review)

Approved by Zeeshan 2026-12-18: L1–L6, A1, R1, R2. Applied at integration.

Lane rule (docs/plans/PARALLEL-lanes.md): a lane does not change or delete existing lines in a protected file, or add
outside its own marked block, without this review. The INB branch carries these edits so the tests can run; **INB-b
does not merge until Zeeshan approves L1–L6, A1 and R1–R2.** Everything else INB adds goes inside its own
`/* === INB (For You as the notification inbox) additions === */` blocks (`landing.js`: `inbOn`, `inbCards`,
`inbTodo`, `inbSeenHtml`, `inbWire`, the dismiss call; `stub.js`: a default `jc_inbox_dismiss`; `backends.js`:
`inbBackend` with server-side dismiss state shared across browser contexts).

| # | File, where (by text) | Before → After | Why | Proof |
|---|---|---|---|---|
| L1 | `commons/assets/landing.js`, `forYouCards`, the line `var mi = d.missing;` and the line `var out = fyList(d.seen_out).filter(…)` | insert before the missing-tier comment: `if (inbOn(d)) inbCards(d, "pets", card, failed);` · `var mi = d.missing;` → `var mi = inbOn(d) ? null : d.missing;` · `var out = fyList(d.seen_out)…` → `var out = inbOn(d) ? [] : fyList(d.seen_out)…` | with a v2 answer the missing / found / seen-out cards come per item from `news` (dismissable); a v1 answer keeps today's cards | `inb.spec.js` rows 6–7; `home-v2.spec.js` (v1 answer) unchanged |
| L2 | `landing.js`, `forYouCards`, after the `cat_reports` card block (before `var mk = …`) | insert `inbTodo(d, card);` | Events organizer to-dos (the `event_todo` push's twin) sit in the to-do tier | `inb.spec.js` "organizer to-dos card" (row 4) |
| L3 | `landing.js`, `forYouCards`, the line `var ev = d.event;` | insert before it: `if (inbOn(d)) inbCards(d, "events", card, failed);` · `var ev = d.event;` → `var ev = inbOn(d) ? null : d.event;` | sign-ups open / new time / starting soon per event from `news`, same deadline-tier position | `inb.spec.js` rows 4, 6 |
| L4 | `landing.js`, `fyCardHtml`, the `return '<li><a class="fy' …` expression | `'<li><a class="fy'` → `'<li' + (c.inb ? ' class="fynews"' : '') + '><a class="fy'`; `FY_CHEV + '</a></li>'` → `FY_CHEV + '</a>' + (c.inb ? inbSeenHtml(c) : '') + '</li>'` | Seen ✕ is its own button beside the link (a button inside `<a>` is invalid and would open the item) | `inb.spec.js` row 6 (button outside the link; tap sends one call, no navigation) |
| L5 | `landing.js`, `forYouHtml`, `h.replace("<li>", "<li hidden>")` | → `h.replace("<li", "<li hidden")` | a News card's `<li class="fynews">` would otherwise never be hidden behind Show N More | `fym.spec.js` row 1 + `inb.spec.js` "dismiss behind Show N More" |
| L6 | `landing.js`, `renderForYou`, after the `if (moreBtn) { … }` block | insert `inbWire(box);` | wires the Seen ✕ buttons after every redraw; focus moves to the next card after a dismiss | `inb.spec.js` row 6 (focus) |
| A1 | `docs/architecture.md`, Supabase section + LAST VERIFIED | add at the live apply: table `jc_inbox_seen`; columns `jc_pets.found_at`, `jc_events.time_changed_at` (+ BEFORE UPDATE triggers); `jc_home_for_me` v2 (`news`, `org_todo`); `jc_inbox_dismiss`; `records_retention` step d; authenticated 180 → 181 | the manifest must match live (live infra wins over docs) | live queries at apply (`/db-rehearse` step 6) |
| R1 | `docs/plans/ROADMAP.md`, entry "For You as the notification inbox, with dismiss" | prefix `✅ … DONE <date> (#<PR a>, #<PR b>, docs/plans/INB-contract.md)` at integration | ROADMAP is the plan of record | grep after merge |
| R2 | `docs/plans/ROADMAP.md`, entry "Privacy Policy page" (the "(MET 2026-12-17: add the three MET paragraphs …)" sentence) | add after it: "(INB 2026-12-17: For You "seen" marks: person, item, time; deleted when the item ends or the account goes.)" | a new kind of personal data must be named in the policy's retention table (PII rule 2026-12-16) | grep after merge |
| R3 | `docs/plans/ROADMAP.md`, post-launch cleanup | add the entry: "Remove the v1 For You path in `landing.js` (the `inbOn(d) ? … : old-card` branches from L1/L3) once `jc_home_for_me` v2 has been live for a release." | after the live apply every answer is v2, so the v1 branch is dead code | grep for `inbOn` in `landing.js` after the cleanup |

Not protected, edited directly: `commons/assets/home.css` (Seen ✕ placement on the card, RTL), `commons/assets/strings/inb.js`
(lane pack), `tests/e2e/specs/inb.spec.js` (new), `docs/design.md` (For You entry: News / To do, Seen ✕; the stale
"cut to 4"), `supabase/commons/migrations/20261218120000_inb_inbox.sql`, `tests/sql/s65_inb_inbox.test.sql`.
