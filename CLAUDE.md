# commons — Jubail Commons — agent bootstrap

If you're a Claude Code session starting work in this repo, read this file first.

## What this repo is

**Jubail Commons**: community-run events, facility booking, pet directory and community cats for Jubail Island, Abu Dhabi. Platform name "Commons"; multi-community pattern is "⟨Community⟩ Commons". The app lives in `commons/` and is served at **commons.ae** by Cloudflare Pages (build output directory `commons/`, no build command).

Split out of `zgauba/zgauba.github.io` on 2026-11-26 (full history kept; plan `docs/plans/SPLIT-commons-repo-contract.md`). That repo keeps Zeeshan's personal page, the `/jubail/` redirect, the legacy Halloween site and its SignalPost (`jh_`) migrations. It went private on 2026-12-11, so old `zgauba.github.io/…` links (Halloween, `/jubail/`, `/commons/`) return 404 by decision (HCL). PR numbers up to #226 in docs and commit messages refer to that repo (`zgauba.github.io#NNN`).

Backend: dedicated Supabase project **JubailCommons** (`qrpxfssdeeuzmsmlbtbu`, ap-south-1). Never put `jc_` tables in SignalPost (`hrdmhifeynnokzjqtlsa`). Schema SQL: `supabase/commons/migrations/`.

## How to work in this repo

1. **Read `~/.claude/docs/BUILDING_APPS_WITH_AI.md`**: universal operating protocols.
2. **Read `docs/architecture.md`**: the Stack Manifest. If LAST VERIFIED is stale, run `/manifest` first.
3. The authoritative backlog + ops context live in the private Claude project doc "Jubail Trick-or-Treat Site — Ops Reference" (project "Jubail Villa"), never in this public repo.

## Workflow rules

- **Reviews are saved in the repo, on the PR branch, before merge.** Every reviewer agent's report → `docs/qa/<name>-review-<YYYY-MM-DD>.md` (findings + disposition). CI (`review-saved.yml`) fails any PR touching `commons/` or `supabase/` without one; label `review-not-needed` only for trivial copy changes.
- **PR bodies carry the plan headings** (DS-5, 2026-11-19): a PR touching `commons/` needs `## Done when` (Check | Proof | Pass/Fail table), `## Screens to match` (or "No screen changes") and `## Plan conformance` (or "No plan: <reason>"); `supabase/`-only needs `## Done when`. CI `plan-followed.yml` enforces; label `plan-not-needed` only for copy-only changes. `/ship-pr` writes them.
- **A contract row's proof extends an existing sweep or loop** (Zeeshan 2026-12-22, TRIM): a proof for a contract row extends an existing sweep or loop when one exists, and a new per-screen test is added only when none does. Per-row proof tests never folded into the sweeps were most of the ~18% padding found in the suite on 2026-12-22 (`docs/plans/test-trim-findings.md`).
- **Verification is tiered** (see `/ship-pr` step 1b). Cosmetic changes under `commons/` still save a short review note to `docs/qa/<name>-review-<YYYY-MM-DD>.md` (what changed, screenshots looked at, test counts) so `review-saved.yml` passes without a reviewer agent.
- **Branches + PRs, even solo**: standing exception: live-event-day hotfixes go straight to `main` (commons.ae deploys in ~1 min).
- **Live infra wins over docs.** Update the doc when they disagree.
- **This repo is PUBLIC** (until the R8 launch-gate step makes it private). Never commit: organizer/admin codes, sign-up passcodes, service-role keys, resident data. Supabase publishable (anon) keys in HTML are public by design.
- **PII only when necessary** (Zeeshan 2026-12-16; replaces the 2026-11-16 rule): collect personal data only when a feature needs it, never "just in case"; minimal, deleted once no longer needed. The **Privacy Policy** (R8) says what is kept and who processes it; app copy makes **no privacy promises** ("no third parties", "first-party only", "no ads") so commercialization stays open. Screens may still say what *neighbours* see (e.g. "Neighbors see your house number on the map"). Never a silent schema change.
- **Never change a `jc_` signup-class RPC's signature once live** (cached pages + PostgREST overload ambiguity). Follow-up RPCs instead.
- **GitHub Pages stays OFF in this repo**: a project site named `commons` would claim `zgauba.github.io/commons/`.

## App rules (`commons/`)

Per-community config (villages, map center, branding, WhatsApp links) + per-module feature flags (events / bookings / pets — flags are also the compliance kill switch for the booking module). EN/AR strings dictionary + RTL. Identity model: full accounts; any further PII is per-feature and only when necessary. Booking module carries "official JICM bookings take precedence" on the booking screen (MCD §15.10). **Design system:** read `docs/design.md` before building or restyling any screen; every new screen names the existing screen it must match. Module CSS never restyles bare elements (`select`, `input`, `textarea`, `label`, `button`); use the shared classes. CI `design-guard.yml` enforces this and blocks copied rule bodies; `tests/ci/design-guard-baseline.txt` lists today's offenders and may only shrink (delete a line when you fix it, never add one).

## Conventions

- No package manager, no build step. Deploy = push to `main` → Cloudflare Pages → commons.ae in ~1 min (other branches get preview URLs).
- Local verification: Playwright with stubbed RPCs (CORS headers + OPTIONS 204 on stubs; chainable-Proxy `window.L` shim when the Leaflet CDN is unreachable).
- **Local verify gate (VGL, 2026-12-23):** `.claude/verify.sh` runs the fast checks on every stop (repo-rules, design-guard, the port test) and names the browser specs a change touches, without running them: GitHub's `e2e` / `e2e-webkit` run the full suite on the PR. It still runs them locally on `main` (a direct hotfix push gets no GitHub browser run) and with `VERIFY_E2E=1 bash .claude/verify.sh`. Local Playwright runs use 2 workers; one local run at a time.
- Supabase changes via migrations; mirror each into `supabase/commons/migrations/` (every migration's header comment names its target project ref).
- **Rehearse migrations on the copy, never on live** (RHC): `tests/sql/rehearse.sh <migration.sql>`, then `tests/sql/compare_live.sh` before and after the apply. Steps: `docs/rehearsals.md`.

## Where docs live

- `docs/plans/ROADMAP.md`: **the plan of record**: phases to launch (launch only when the full app is built)
- `docs/architecture.md`: Stack Manifest (refresh via `/manifest`)
- `docs/qa/`, `docs/incidents/`, `docs/plans/`: audits, incidents, multi-PR plans
