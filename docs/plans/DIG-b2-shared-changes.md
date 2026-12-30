# DIG-b2: lines for shared files, applied at integration

The lane edits none of these files itself. Numbers marked ⟨…⟩ are filled in from the rehearsal and the live read.

## `docs/architecture.md`
| Where | Add | Proof |
|---|---|---|
| `LAST VERIFIED` | Closeout DIG-b2, only what its live apply re-read: migrations ⟨n⟩ = files ⟨n⟩, live = the copy, SQL suite ⟨n⟩ checks, service_role +2, anon and authenticated unchanged, no new cron job | `compare_live.sh` before and after |
| Edge Functions | `jc-email-link` (open to the internet; POST only; the reader's code in the body) and `jc-email-hook` (open to the internet; Resend's signature checked before anything is read). Both deployed with `verify_jwt=false`. Neither sends anything | The deployed versions, read back |
| Pages | `/email/`: signed out, no call before a press, not counted in visits | `email-page.spec.js` |
| Secrets | Vault: `jc_resend_hook_secret`, the webhook's signing secret, read only through a server-key function | Row 10 of the contract |
| External services, Resend | One webhook (the free plan's only one) to `jc-email-hook`: contact updated, bounced, complained, suppressed | Row 14 |

## `docs/plans/ROADMAP.md`
| Where | Add |
|---|---|
| Email / digest, after the DIG-a lines | ✓ DIG-b1 the look (#267; row 17 when its job is live) · ✓ DIG-b2 stopping (#⟨n⟩); next is b3, codes and telling the owner |

## `docs/plans/LAUNCH-legal-help.md`
| Row | Add |
|---|---|
| P3 | Resend tells Commons when a reader unsubscribes, an email to them comes back, or they report one as spam. Commons uses the address in that message to find the reader and doesn't store it again; it keeps the email's id for 32 days |
| H1 | The three links under each email open a small page that works signed out: Stop These Emails, Get This Weekly Instead (daily readers), and the other language. Nothing changes until a button is pressed. The mail app's own Unsubscribe stops it too; the setting in My Home follows |

## `tests/sql/copy/run.sh`
| Where | Change | Why |
|---|---|---|
| `MIN_CHECKS=8350` | The total of the rehearsal after both lanes are in, ⟨n⟩ | The join-request fix raises the same line, so it is set once, at integration. `s89` adds ⟨n⟩ checks |

## Order of the branches
| What | Why |
|---|---|
| Rebase this branch on the Cats redesign before its pictures and its merge | `/email/` uses `.btn.wide`, which stands only in `pets.css` until Cats moves it to `app.css`. This branch neither copies nor edits it |

## The GitHub job for `tests/email/` (b1 row 17, zgauba/commons#268)
Its path list should be `supabase/commons/functions/jc-email-*/**`, not only `jc-email-send`, so it also starts for the two functions of b2.
