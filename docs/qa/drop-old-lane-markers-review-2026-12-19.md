# Drop old lane markers: review note, 2026-12-19

Tier: cosmetic (comment lines only). No reviewer agent.

Batches 2-4 have all merged (batch 4's last lane, ADS #123, today), so per `docs/plans/PARALLEL-lanes.md` the leftover
marker comments go: AHS (`app.css`, `landing.js`), H26 (`backends.js`), JWC (`api.js`, `stub.js`, `00_grants`), and
the other `/* <ID> lane start|end */` pairs in `tests/sql/00_grants.test.sql`. 18 comment lines removed, no code.

Checks: grep finds no marker left; landing + home-v2 + inb + strings-parity specs 81 passed; `api.js` and
`landing.js` parse.
