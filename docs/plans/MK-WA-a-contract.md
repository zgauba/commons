# MK-WA-a — Marketplace classifieds group link (database) — contract
Status: agreed 2026-12-15 (Claude; intent check)
Plan: docs/plans/MK-WA-plan.md

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | A Marketplace admin or a community admin saves a WhatsApp group invite link (`https://chat.whatsapp.com/` + 16–40 letters or digits, spaces around it trimmed) for their own community; a blank save clears it | SQL test slice (dry-run suite): set, read back, clear, stored value checked | PASS: s56 WA01–WA05 (dry run with the migration and live re-run) |
| 2 | Anything else is refused with `BAD_LINK` and nothing is stored: `http://` links, `wa.me` links, a valid link with extra text after it, more than 200 characters | SQL test slice: each case raises `BAD_LINK`; the stored value is unchanged | PASS: s56 WA10–WA16 (+ WA17/WA18: 16 and 40 accepted), WA14 unchanged |
| 3 | A resident who is neither a Marketplace admin nor a community admin is refused (`NOT_ADMIN`) and the link is unchanged | SQL test slice | PASS: s56 WA20 (resident), WA21 (Pets admin), WA21b unchanged |
| 4 | A signed-in member of the community reads the link while Marketplace is switched on; a member of another community gets only their own community's link (none); with Marketplace switched off the read is refused (`MODULE_OFF`); signed-out visitors (anon) can call neither function | SQL test slice + `00_grants` (callable by authenticated 168 → 170, by anon still 3) | PASS: s56 WA30–WA35; 00_grants G01/G02 green; live 170 / 3 |
| 5 | Every save or clear writes one admin-log row `market_group_set` saying whether a link is set and an 8-character fingerprint, never the link itself | SQL test slice: log row present, `ref` is 8 characters, the link text appears nowhere in the row | PASS: s56 WA40–WA43 |
| 6 | The Pets group link is untouched: setting the Marketplace link never changes the Pets link and the other way round | SQL test slice (set both, read both) + the whole SQL suite green in the dry run | PASS: s56 WA50–WA52; dry run 1324 + 1797 checks |
| 7 | Applied live to JubailCommons with its history row; the live database then has the column and both functions, callable by authenticated 170, by anon 3 | Live query after apply (`/db-rehearse` step 5) | PASS: applied 2026-12-15 with history row `20261215200000 mkwa_a_market_group`; live: column + check + 2 functions, authenticated 170, anon 3; live suite 1324 + 1797 checks |

Decided (Claude): split into MK-WA-a (database, this contract) and MK-WA-b (app, its own contract once this is live): a migration plus more than two layers.
Decided (Claude): the link gets its own column with a database format check and its own admin-log action, the same as the Pets group link, not a key inside `jc_communities.links`.
Decided (Claude): Marketplace admins and community admins can set it (the same rule as Pets); any signed-in member reads it only while Marketplace is switched on (For Sale and Free belong to Marketplace, not Borrow).
Decided (Claude): MK-WA-b puts the admin field on the Marketplace page's Reports tab, not Organizer Tools, because Marketplace admins have no Organizer Tools door; it matches the Pets group screen's look.
Decided (Claude): MK-WA-b offers the share to the poster only, on their own open For Sale or Free listing; the message carries title, price and a Commons link, never the poster's number.
