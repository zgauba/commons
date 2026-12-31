# Small app fixes (2026-12-31)
Tier 1: wording and one style rule, no logic, no data. No reviewer agent, as agreed for this tier.

| Change | Why |
|---|---|
| The box on the home step of joining: "My home will show on the community map" → "I understand that neighbours will see my house number on the community map", English and Arabic | Zeeshan, 2026-12-31: "weirdly worded", then "yes make that change". It is required, but read like a setting |
| The admin log has words for records and courts loaded by script (`cat_import`, `cat_import_undo`, `facility_import`) | They showed as code names. From `CC-6-shared-changes.md`; only new lines in the shared files |
| The shared search box keeps its room for the × on the ×'s side, whatever is typed, and in Arabic its hint and text start on the right (`app.css`, one existing line replaced by two) | Zeeshan, 2026-12-31: "Yes". The box follows the direction of the text, so a number in Arabic sat under the ×, and so did Arabic text in English. It covers every page with this box |
| The picture tool no longer reports a missing answer for `jc_home_waiting` | It called every picture of My Home a failure |

Looked at: the home step at phone size, English and Arabic; the longer text wraps onto two lines beside the box. It wasn't looked at on a 320 px phone.

The search box was looked at 320 px wide, both directions, empty, with a number, Arabic and English text.

The shared × check (`hlf-x.js`, used by each module) now types a number and an Arabic word: it failed on the old style in 5 tests, and all 20 search box tests pass with the new one, Chromium and WebKit.

Tests on this Mac (Chromium): `admin-info`, `strings-parity`, `cns-consent`, `sgn-signup`: 82 passed. GitHub runs the full suite.
