# MET-b review, 2026-12-18 (code-reviewer + security-reviewer on f9da642)

Tier: screen logic + PII-adjacent.

## code-reviewer: APPROVE, 0 critical / 0 high
| # | Finding | Disposition |
|---|---|---|
| M1 | 500 test baseline could race the sign-in pages' in-flight marks | Fixed: waits for network idle before reading the baseline |
| L2 | `networkidle` in `settled()` | Kept: it only waits for the page to go quiet before counting; no sleep or retry |
| L3 | Sources show 0 for a missing key | Kept: no joins from a source is a true zero, the server omits empty keys |
| L4 | "Last 12 weeks" assumes dense daily rows | Kept: MET-a's nightly run refills missing days; a gap only shifts a label by a day |
| L5 | Invalid `cfg.tz` could throw in `toLocaleString` | Fixed: wrapped, shows "?" |
| L6 | Retention size fallback untested | Accepted |

## security-reviewer: 0 critical / 0 high / 0 medium
| # | Finding | Disposition |
|---|---|---|
| L1 | `jc_active_day` not cleared on sign-out (shared phone undercount) | Fixed: cleared on SIGNED_OUT (MET block, api.js) |
| L2 | `jc_src` written before an account exists | Accepted (contract row 16 allows); R8 policy should name `jc_src` and `jc_active_day`: for Zeeshan |
| L3 | Source tag can be forged | Accepted: totals only, indicative |
| I4 | Metrics page CSP wider than needed | Kept: same CSP as admin by rule |
| Server | `jc_hit_v2` unlimited (as `jc_hit`); activity rows 13-month purge already in MET-a | No app change |
