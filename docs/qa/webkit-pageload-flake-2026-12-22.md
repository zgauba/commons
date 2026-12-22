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

## Each failure in the family

| Failure | Where | Its own evidence | Fits the cause? |
|---|---|---|---|
| account.spec.js:455 (h1 not found) | CI 50861750444, e2e-webkit shard 1 | Trace: the last `home/` load's 16 scripts never answered; server log batches at 53.015 / 54.038 / 55.062 / 56.086 | yes |
| ahs-foryou.spec.js:51 (`#notifications` kept) | CI 50972857243, e2e-webkit shard 1 | Trace: one page's scripts answered after 1069, 2092, 3115, 4138, 5162 ms (1.02 s steps); `strings/ret.js` and later never answered | yes |
| update.spec.js:15 ("load" not fired in 5 s) | CI 50777196155, e2e-webkit shard 3 (found sweeping the last 12 failed runs) | Trace: 27 of 101 local requests took 1059 / 2084 / 3105 / 4128 ms | yes |
| community.spec.js:243 ("The network connection was lost" ×3) | Mac mini, 2026-12-21 | No server log kept. The old server on the mini resets 36 of 80 burst connects (`ECONNRESET`), the macOS form of the same overflow | inferred |
| shell.spec.js:118 (no `#email`) | Mac mini, evaluator run for #166 | No log kept | not shown |
| photo-viewer zoom (ar) | Mac mini | No log kept | not shown |

The other WebKit-only failure in that sweep, ntb-header row 8 (ع off-centre by 1.5 px, run 50783199943), is a layout
assertion, not a page load: not this family. The remaining failed runs failed in both engines (real bugs on their
branches). shell:118 and photo-viewer have the family's symptom but no surviving log; if either recurs after this fix,
it is a different cause and gets its own investigation.

## Gap counter (used for the shard rows; `gaps2.py`)
Run on a job log from `gh run view <run> --log-failed` or `gh run view --job <id> --log`:

```python
# Burst gaps (quiet >= 0.9 s, then >= 4 requests within 20 ms), split by whether a test finished inside the gap
# (idle between tests) or not (a page's requests resuming mid-test = dropped connections retried).
import sys
from datetime import datetime
from collections import defaultdict
for f in sys.argv[1:]:
    jobs = defaultdict(list)
    for line in open(f, encoding="utf-8-sig"):
        p = line.split("\t")
        if len(p) < 3: continue
        jobs[p[0]].append(p[2].lstrip("\ufeff"))
    for job, L in jobs.items():
        def T(l): return datetime.strptime(l[:26], "%Y-%m-%dT%H:%M:%S.%f").timestamp()
        idx = [k for k, l in enumerate(L) if "[WebServer]" in l and '"GET' in l]
        ts = [T(L[k]) for k in idx]
        mid, idle = [], []
        for i in range(1, len(idx)):
            g = ts[i] - ts[i - 1]
            if g < 0.9 or sum(1 for x in ts[i:i + 40] if x - ts[i] < 0.02) < 4: continue
            boundary = any(("✓" in l or "✘" in l) for l in L[idx[i - 1] + 1:idx[i]])
            (idle if boundary else mid).append(round(g, 2))
        if mid or idle: print(f, job, "mid-test:", len(mid), sorted(mid)[:8], "| between tests:", len(idle))
```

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

## After the fix (CI run 50982982020, head f1064c7)
- Server-log gap count per WebKit shard: 3, 1, 1 quiet gaps ≥ 0.9 s (before: 35–73). Read line by line, each is idle
  time between two tests (the next test's `account/` load follows a ✓ line), not a retry burst: none is a page's
  requests resuming after a stall.
- Mac mini, WebKit, the family's specs + test-server: 118 passed once, then `--repeat-each=3` 354 passed, 0 failed.
- One WebKit failure on that run, `hlp-help.spec.js:496` "keyboard focus stepping back up … (ar, 390px)": `r.top`
  −2111 vs edge 97 (focus went back to a link WebKit left scrolled far above). Its trace has no slow or unanswered
  request (39 local requests, all < 900 ms), so it is **not** this family. On the Mac mini the same test fails every
  time, on origin/main (b04b779) as well as this branch (`found`/`same` false, 2 of 2 and 5 of 5 repeats), so it is a
  pre-existing WebKit bug in the HLPC3 test (#158), not caused by this change. Left for its own fix.

## Final head (5cd8b10, CI run 50985152898)
All checks green; WebKit 565 + 564 + 559 passed, 0 failed. `gaps2.py` mid-test retry bursts per WebKit shard:
before (runs 50861750444 shard 1, 50972857243 shards 1 and 2) 66, 67, 34 → after 0, 0, 0 (only 1 / 3 / 5 idle gaps
between tests, which every engine has).
