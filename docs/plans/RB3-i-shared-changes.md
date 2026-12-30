# RB3-i — changes to shared files, for review

**Applied on this branch, 2026-12-30**, as written below. Still to fill in: the PR number in the ROADMAP line (`#<PR>`), once there is one.

Line numbers are main at `114e7c6c`.

## `commons/assets/strings/admin.js`: delete, now unused
| Lines (English, Arabic) | Key |
|---|---|
| 85, 485 | `adm_status_open` |
| 86, 486 | `adm_status_paused` |
| 97, 497 | `adm_status_soon` |
| 98, 498 | `adm_status_ended` |

Why: an event's status is labels now. The words are in `strings/evl.js` (`evl_st_…`) and the shared `coming_soon`. `adm_status_draft` and `adm_status_archived` stay: they are the labels' words.
Proof: `grep -rnE "adm_status_(open|paused|soon|ended)" commons` finds only these eight lines; `strings-parity.spec.js`.

## `docs/plans/LAUNCH-legal-help.md`, Help table, next free number
| H13 | Organizers → Publish and open sign-ups | In Organizer Tools → Events an event's status is now labels: Draft, Coming Soon, Live with Sign-ups open or Sign-ups paused, Ended, Closed. Nothing there is untrue today; check each step still names what is on screen | Rebrand stage 3, Organizer Tools |

## `docs/plans/ROADMAP.md`, RBR stage 3, "Progress" (line 938)
Before: `next: i Organizer Tools and Platform Metrics.`
After: `✓ i Organizer Tools and Platform Metrics (#<PR>, RB3-i-contract.md) · next: j section switched off, page not found.`

## Nothing else
`docs/architecture.md`, Privacy Policy and Terms: nothing they describe changes.
