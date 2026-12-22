# WebKit page-load flake — investigation (2026-12-22)

Contract: `docs/plans/WKF-contract.md`. Tier 2 (test harness only: `tests/e2e/serve.py`, `tests/e2e/port.js`, a new
Node-only spec, the port unit test; no app code).

## Question and "Answered when"
Why does a WebKit page sometimes never finish drawing in e2e (`account.spec.js:455` h1 missing, `community.spec.js:243`
"The network connection was lost" on three scripts, `shell.spec.js:118` no `#email`, `ahs-foryou.spec.js:51` hash
hand-off not done, photo-viewer zoom (ar))?
**Answered when:** a failing run's own trace and server log show where the page's requests stalled and why, and a
reproduction fails on the old harness and passes on the fixed one.

## Evidence
1. **The failing page load never got its last scripts.** CI run 50861750444 (`e2e-webkit shard 1`, account:455), trace
   `1-trace.network`: the final `home/` load starts ~35 script/CSS requests within ~6 ms (WebKit opens a connection per
   request). The first 22 answer; the last 16 (`strings/fym.js` … `home/home.js`, `nav.js`, `api.js`, `update.js`)
   have no response at all (status −1, no timings) until the test's 5 s `h1` wait ends. Without `nav.js`/`home.js` the
   page draws no `h1`.
2. **The server log shows TCP retries, not a slow server.** Same run, server log 18:26:52.009 → 56.1: after a burst
   the server goes quiet and then serves requests in batches at 53.015, 54.038, 55.062, 56.086, exactly ~1.02 s apart.
   That spacing is TCP's retransmission timer (1 s initial RTO on Linux): connections the kernel dropped at the listen
   queue being retried. The BrokenPipeError at 57.12 is the server finally writing a late answer to a page the test
   had already closed.
3. **The listen queue is 5.** `python3 -m http.server` uses `socketserver.TCPServer.request_queue_size = 5`
   (`listen(5)`), checked on Python 3.9 (MacBook) and 3.11 (mini); CI's Python is the same class. Two workers each
   opening ~35 connections at once overflow it.
4. **Only WebKit does this.** Counting, per CI job, moments the server went quiet ≥ 0.9 s and then took ≥ 4 requests
   within 20 ms (`scratch gaps.py` over the job logs):

   | Job | Requests | Quiet-then-burst gaps | Clustered at |
   |---|---|---|---|
   | 50861750444 e2e-webkit shard 1 (failed, account:455) | 62,577 | 71 | 1.02 s (37 of 71 at 1.02, almost all 1.00–1.06) |
   | 50972857243 e2e-webkit shard 1 (failed, ahs-foryou:51) | 65,284 | 73 | 1.02 s (28), 1.00–1.05 |
   | 50972857243 e2e-webkit shard 2 (passed) | 78,698 | 35 | 1.00–1.05 |
   | 50972857243 e2e shard 1 (Chromium, passed) | 95,657 | 3 | 1.11, 1.48, 2.49 (ordinary idle) |

   Every WebKit shard hits the dropped-connection retry dozens of times a run; usually the 1 s delay is absorbed by the
   test's wait, sometimes (1 s + 2 s retries, a busy runner) it is not, and whichever test was loading a page fails.
   Chromium opens at most 6 connections per host, so it never overflows a queue of 5.
5. **macOS (the mini) overflows too, as resets.** The burst spec on the mini with the old server: 36 of 80 connects
   refused with `ECONNRESET`. A reset connection is what WebKit on macOS reports as "The network connection was lost",
   the error on community:243's three scripts. (No server-side trace of that run was kept, so that link is strong
   inference, not proof.)

## Reproduction (before → after)
`tests/e2e/specs/test-server.spec.js`: Node only, opens 80 connections at once to the test server (two WebKit page
loads), each must answer in < 900 ms (a dropped-and-retried connection takes ≥ 1 s).

| Server | Where | Result |
|---|---|---|
| `python3 -m http.server` (old) | MacBook, mobile project, 1 run | FAIL: 30+ fetches at 1068–2030 ms |
| old | MacBook, `--repeat-each=5` | 4 failed, 1 passed |
| old | CI Linux, commit 1 of this PR (test only), dispatch run 50980605049 | FAIL in both projects: 9 (WebKit shard 3) and 10 (Chromium shard 2) of 80 connections "no answer in 15 s" |
| old | Mac mini (macOS, Python 3.11), WebKit project, 3 repeats + 1 | 4 of 4 FAIL: 36 of 80 connects `ECONNRESET` (the reset WebKit reports as "The network connection was lost", as on community:243) |
| `tests/e2e/serve.py` (new, queue 1024) | MacBook, `--repeat-each=10` | 10 passed |
| new | CI Linux, PR head | see PR |

Raw-socket burst client (scratch, 10 rounds each): old server 80-wide → 14 connect failures + 62 slow (worst 7.78 s);
120-wide → 72 failures + 147 slow. New server 80-wide, three sets of 10 rounds → 0 failed, 0 slow (one earlier set on
the loaded MacBook, load average ~10, had 2 of 800 at 2.02 s; not seen again).

## Fix
`tests/e2e/serve.py`: `http.server`'s `ThreadingHTTPServer` + `SimpleHTTPRequestHandler`, same directory, bound to
127.0.0.1, with `request_queue_size = 1024` (the kernel caps it: Linux somaxconn 4096, macOS 128, both well above a page
load). `tests/e2e/port.js` runs it instead of `python3 -m http.server`; the "port is taken" message is unchanged.
`tests/ci/e2e-port.test.mjs` asserts the new command and that serve.py binds 127.0.0.1 with a queue ≥ 128 (a queue of 5
fails it). No waits, retries or skips added; no spec changed except the new one.

## Not explained by this
- admin-pets search (fixed by #165): a different cause, the bell's `jc_push_status` read.
- photo-viewer zoom (ar): no trace was kept; it is in the same "page load stalls" family only by symptom. If it recurs
  after this fix, it is something else.

## Confidence
0.85 that the dropped connections at the queue of 5 cause the page-load family on CI (trace + 1.02 s server-log
signature + Chromium/WebKit contrast + reproduction). The remaining doubt: one cannot prove from a past run that no
second cause also exists; the post-fix CI runs below are the check.
