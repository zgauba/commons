# HDR clean-up — contract

Status: agreed 2026-12-22 (Claude; intent check)
Zeeshan's words (2026-12-21), on the four HDR-c entries in `docs/plans/HDR-shared-changes.md`: "yes, approve all four
clean-up changes". Parent contract: `docs/plans/HDR-contract.md` (rows 7–8 are the behaviour this keeps).
A pure refactor: the code HDR-c added by re-assignment replaces the originals in place; nothing a user sees changes.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **The four approved shared changes are applied, and only they.** `commons/assets/nav.js`: the originals of `jcBarMax`, `jcShell` and `jcTabBar` are gone (each name defined once, as a function declaration); `jcShellSaved` returns `hdr` itself and the `hdrcSavedCore` wrapper is gone; `jcShell` uses `JC_BAR_MAX` directly; the header / `JC_DEST` comment and the comment above `jcShell` state the current rule (everyone chooses up to 4; Organizer is a choosable button, in an organizer's default bar). `commons/assets/landing.js`: `renderHub` itself draws the tiles in the order events, bookings, marketplace, borrow, pets, cats, community plus the Organizer tile for organizers, and the HDR-c wrapper is gone; the HDR-b lockup wrappers still wrap `renderHub` / `renderPicker`. No `HDR-c start` block remains in either file; nav.js's tab-bar and shell code sits before the NTB block, which still wraps `jcTabBar`. Each entry in `HDR-shared-changes.md` is marked applied with Zeeshan's approval recorded | `git diff origin/main -- commons/` read against the four entries; `grep -c "^function jcShell(\|^function jcTabBar(\|^function jcBarMax(" commons/assets/nav.js` = 3 and `grep -c "HDR-c start\|hdrcSavedCore\|hdrcHubCore" commons/assets/*.js` = 0; `node --check` on both files | |
| 2 | **No behaviour change.** The specs that cover the bottom bar, the hub tiles, the lockup and the bell pass unedited: `home-v2`, `shell`, `landing`, `hdr-lockup`, `ntb-bell`, `ntb-card`, `ntb-header`, `ntb2`; no file under `tests/` changes | Local Chromium (`mobile`) run of those specs once; WebKit run of the same specs once on the Mac mini; `git diff --stat origin/main -- tests/` empty | |
| 3 | **CI green.** Every check on the PR's head passes, the full e2e suite and `design-guard` included (baseline does not grow) | `gh pr checks <n>` on the final head | |
