#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# PROJECT VERIFY CONTRACT (harness-autonomy-plan B2, 2026-11-23)
# Run by the verify gate (~/.claude/scripts/hooks/verify-gate.js) when Claude tries to finish a turn with
# uncommitted changes here. exit 0 = green, Claude may finish; anything else = Claude must fix and re-check
# (after 3 red rounds the gate hands back to Zeeshan).
#
# LOCAL ONLY: never the live Supabase projects, never paid APIs, never a deploy. The browser tests run
# against stubs (tests/e2e/specs/stub.js).
#
#   1. repo-rules (R1–R9), design-guard and the port.js unit test — about a second, always
#   2. which mobile (Chromium) Playwright specs cover the change (tests/ci/affected-specs.mjs, no browser): printed,
#      not run. GitHub runs the full Chromium and WebKit suites on the PR (commons-e2e.yml), so stops on a branch
#      start no browser (VGL, 2026-12-23: parallel sessions' local runs stacked up and locked this 16 GB Mac).
#      Two cases still run them here: VERIFY_E2E=1 (on purpose, one local run at a time) and the branch `main`
#      (a direct push — the event-day hotfix route — gets no GitHub browser run). Local runs use 2 workers
#      (tests/e2e/playwright.config.js).
# Run it yourself: bash .claude/verify.sh   ·   with the browser specs: VERIFY_E2E=1 bash .claude/verify.sh
# ─────────────────────────────────────────────────────────────────────────────
set -uo pipefail
cd "$(git rev-parse --show-toplevel)" || exit 1

fail=0
node tests/ci/repo-rules.mjs || fail=1
node tests/ci/design-guard.mjs || fail=1
# the test server's per-checkout port (tests/e2e/port.js); not in a CI workflow, so this is where it runs
node --test --test-reporter=dot tests/ci/e2e-port.test.mjs >/dev/null 2>&1 \
  || { echo "e2e-port: FAILED — run: node --test tests/ci/e2e-port.test.mjs"; fail=1; }
# fast checks first: don't spend a minute on browsers when a rule already failed
[ "$fail" = 0 ] || { echo "verify: red (rule checks)"; exit 1; }

# everything this branch changes: committed since main, uncommitted, and new files
if ! base=$(git merge-base HEAD origin/main 2>/dev/null); then
  echo "verify: no origin/main here — checking uncommitted changes only"; base=$(git rev-parse HEAD) || exit 1
fi
# quotepath off: "café.js" would otherwise print quoted and escaped, and match nothing; no renames: a file moved out of
# commons/ must still count as a commons/ change (code review 2026-11-23)
changed=$( { git -c core.quotepath=false diff --name-only --no-renames "$base" &&
             git -c core.quotepath=false ls-files --others --exclude-standard; } | sort -u) || exit 1
sel=$(printf '%s\n' "$changed" | node tests/ci/affected-specs.mjs) || { echo "verify: red (affected-specs failed)"; exit 1; }
if [ "$sel" = NONE ]; then echo "verify: green (no app or e2e files changed — no browser tests needed)"; exit 0; fi

branch=$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo "")
if [ "${VERIFY_E2E:-}" != 1 ] && [ "$branch" != main ]; then
  if [ "$sel" = ALL ]; then specs="all of them (a shared or test file changed)"; else specs="${sel//$'\n'/ }"; fi
  echo "verify: green (rule checks). Browser specs not run here: GitHub's e2e and e2e-webkit checks run the full suite on the PR."
  echo "  specs covering this change: $specs"
  echo "  to run them here on purpose (one local run at a time): VERIFY_E2E=1 bash .claude/verify.sh"
  exit 0
fi
[ "$branch" = main ] && [ "${VERIFY_E2E:-}" != 1 ] && echo "verify: on main — a direct push gets no GitHub browser run, so the specs run here"

if [ ! -d tests/e2e/node_modules/@playwright/test ]; then
  echo "verify: red — Playwright isn't installed. Run: (cd tests/e2e && npm ci && npx playwright install chromium)"; exit 1
fi
args=()
if [ "$sel" != ALL ]; then
  # spec names → anchored file patterns (Playwright treats them as regular expressions)
  while IFS= read -r s; do [ -n "$s" ] && args+=("/${s//./\\.}\$"); done <<<"$sel"
fi
echo "verify: browser tests — ${sel//$'\n'/ }"
# stop after 5 failures (a broken module otherwise waits out every timeout, ~3.5 min); the test server's request log
# is dropped: the gate shows Claude only the last 4000 characters, which must be the failures
(cd tests/e2e && npx --no-install playwright test --project=mobile --reporter=line --max-failures=5 ${args[@]+"${args[@]}"}) 2>&1 \
  | grep -v -e '^\[WebServer\]' -e '^[[:space:]]*$'
rc=${PIPESTATUS[0]}
if [ "$rc" = 0 ]; then
  echo "verify: green"
else
  port=$(node -p "require('./tests/e2e/port.js').port" 2>/dev/null || echo "?")
  echo "verify: red (browser tests) — test server port $port (this checkout's; E2E_PORT overrides). \"already used\" = another run holds it"
  exit 1
fi
