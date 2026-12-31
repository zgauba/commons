# DIG-b5, part 1: lines for shared files
Applied at integration, after the live steps. Go by the words, not the line numbers. ⟨…⟩ is filled in then. The contract calls this file `DIG-b5-shared-changes.md`; the coordinator named it so on 2026-12-31.

## `docs/architecture.md`
| Where | Change |
|---|---|
| `LAST VERIFIED`, in front of the newest closeout | **Closeout DIG-b5 part 1, ⟨date⟩, only what its live apply re-read**: **⟨111⟩ migrations = ⟨111⟩ files**, live = the copy (⟨n⟩ items, ⟨n⟩ known differences, 0 unexplained), SQL suite **9710 checks** on the copy, service_role +1, signed in and anon unchanged, **20 cron jobs**. Before: |
| "**110 migrations applied = 110 files**" | Put in front: **⟨111⟩ migrations applied = ⟨111⟩ files** (⟨date⟩: + `20261231150000 digb5_gaps` (DIG-b5), server key only: `jc_digest_run_last(bigint, text)`, who may still get the digest just before Send; `jc_digest_run_open` also says in which languages a switched-off community still has readers). Before it, |
| `jc-push-send` | "version 9" → "version ⟨10⟩, ⟨date⟩: the alarm `count` has words of its own (DIG-b5); before," |
| `jc-email-send` | "version 3, ACTIVE, deployed and re-read 2026-12-31" → "version ⟨4⟩, ACTIVE, deployed and re-read ⟨date⟩"; after "last check," add "one more look at who may still get it," |
| Tests | "106 digest email tests" → 118 |

## `docs/plans/ROADMAP.md`
| Where | Change |
|---|---|
| "**Before the digest is switched on, two gaps of DIG-b4 row 19:** …" | Put in front: ✓ **closed ⟨date⟩ (#⟨n⟩, `DIG-b5-gaps-contract.md`)**. The end, "Also before residents: the alarm `count` gets words of its own", is done too |
| "next b5, the first real digest" | "✓ b5 part 1, the two gaps (#⟨n⟩) · next b5 part 2, the key and the first real digest" |

## `docs/plans/PARALLEL-lanes.md`
Version `20261231150000` and SQL slice `s98` are used by DIG-b5. `s97` is the map lane's (CMP-c1).
