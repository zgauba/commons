# Footer credit → zeeshangauba.com: review note (2026-11-30)

**Change:** the shared footer credit ("made by Zeeshan", `commons/assets/api.js` `#credit`, on every Commons page)
links to `https://zeeshangauba.com/` instead of `https://zgauba.github.io/`. Zee's ask, 2026-11-30.
**Tier:** cosmetic (one link). No reviewer agent.

## Pre-checks
- zeeshangauba.com live: DNS → Vercel 76.76.21.21 (local, 1.1.1.1, 8.8.8.8 agree), HTTPS 200, valid certificate;
  `www.` forwards to the apex. (An earlier check the same day hit the registrar's parking server: propagation.)
- The only credit link in `commons/`. Other `zgauba.github.io` mentions are the old-host forwarder (`canonical.js`),
  test fixtures and docs, not credit links.

## Tests
- `landing.spec.js` + `shell.spec.js` (mobile): 35 / 35 pass; both assert the new href.
- `tests/ci/repo-rules.test.mjs`: 28 / 28 pass (new case: a zeeshangauba.com credit passes R7).
- `node tests/ci/repo-rules.mjs`: OK (R1–R9). R7 wording updated; the rule itself (never `/jubail/`) unchanged.
