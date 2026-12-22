# WKF — WebKit page-load flake — contract
Status: written by the builder (no /plan-change: a test-harness fix; no app change)
Plan: none — investigate the recurring WebKit e2e flake family (a page never finishes drawing: account:455, community:243, shell:118, ahs-foryou:51, photo-viewer zoom), root cause first, no sleeps/retries/skips. Investigation: `docs/qa/webkit-pageload-flake-2026-12-22.md`.

**Root cause.** The test web server was `python3 -m http.server`, which listens with a queue of 5 (`socketserver.TCPServer.request_queue_size`). WebKit opens a connection per script at once (~35 per Commons page; two workers can load pages together). Connections past the queue are dropped by the kernel and retried by TCP after 1 s, then 2 s more, so a page's last scripts can arrive seconds late and the test's 5 s wait runs out with no `h1`, no form, or a hand-off not done. Chromium opens at most 6 connections per host, so it never fills the queue.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | The cause is shown in the evidence, not guessed | CI run 50861750444 trace: the failing `home/` load has 16 scripts with no response at all (status −1) for the whole 5 s; its server log goes quiet then serves requests in batches exactly ~1.02 s apart (TCP's first retry); every failed WebKit shard log shows ~70 such quiet-then-burst gaps clustered at 1.02 s, a passing WebKit shard 35, a Chromium shard 0 at that value | |
| 2 | A reproduction that fails before the fix and passes after | `tests/e2e/specs/test-server.spec.js` (80 connections opened at once, each must answer in < 900 ms): fails on `python3 -m http.server` (locally on macOS and on CI Linux, commit before the fix), passes with `tests/e2e/serve.py` | |
| 3 | The server keeps its old behaviour otherwise | Same files from the repo root, bound to 127.0.0.1, per-checkout port, "port is taken" message: `tests/ci/e2e-port.test.mjs` (command + serve.py binds 127.0.0.1, queue ≥ 128) passes; mutation queue = 5 fails it | |
| 4 | The WebKit flake specs pass on the fixed server | Mac mini, WebKit, account + community + shell + ahs-foryou + photo-viewer specs, 0 failed | |
| 5 | CI green on the PR head | `gh pr checks <n>`: every check passes | |
