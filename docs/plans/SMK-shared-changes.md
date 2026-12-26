# SMK — shared changes (for review; applied at integration)

ROADMAP.md is edited directly in this lane (allowed for this batch). One other protected file needs a change:

## S1 — `docs/architecture.md`, "Nightly backup" entry (line 168 on 49455d4)
Before:
> Review fixes R1–R4 are in `fix/bkp-c-scripts` (open until merged).

After:
> Review fixes R1–R4 merged 2026-12-18 (#114) and installed on the mini the same day (#119).

Why: the manifest carries the same stale status the ROADMAP did. Proof: both PRs are merged; #119's body records the
installed script's checksum matching the repo and the next backup succeeding. No test: wording only.
