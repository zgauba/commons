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
| Technical upkeep | Pin the exact `supabase-js` version in the older functions too: `jc-push-send` and `jc-photo-purge` say `@2`, which takes whatever is newest at the next deploy. b2's two say `2.121.0` |

## `docs/plans/LAUNCH-legal-help.md`
| Row | Add |
|---|---|
| P3 | Resend tells Commons when a reader unsubscribes, an email to them comes back, or they report one as spam. Commons uses the address in that message to find the reader and doesn't store it again; it keeps the email's id for 32 days |
| H1 | The three links under each email open a small page that works signed out: Stop These Emails, Get This Weekly Instead (daily readers), and the other language. Nothing changes until a button is pressed. The mail app's own Unsubscribe stops it too; the setting in My Home follows |

## `tests/sql/copy/run.sh`
| Where | Change | Why |
|---|---|---|
| `MIN_CHECKS=8350` | The total of the rehearsal after both lanes are in, ⟨n⟩. This lane alone, on `709e3393` with the `s88` clock fix: 8,414 | The join-request fix raises the same line, so it is set once, at integration. This lane adds 64: 61 in `s89`, 3 in `s85` |

## Order of the branches
| What | Why |
|---|---|
| Rebase this branch on the Cats redesign before its merge | `/email/` uses `.btn.wide`, which Cats moves from `pets.css` to `app.css`. That commit (`6e363560`) is cherry-picked here so that the pictures are true; it drops out at the rebase |
| The same for the `s88` clock fix | Cherry-picked from the join-request lane (`29a7cb34`); it drops out once that lane is on main |

## The GitHub job for `tests/email/` (b1 row 17, zgauba/commons#268)
Its path list should be `supabase/commons/functions/jc-email-*/**`, not only `jc-email-send`, so it also starts for the two functions of b2.

## For the b3 plan
- **Code emails count towards the hold for everyone:** they go from the digest's address, and three bounces within 30 days hold everyone when they are at least 3% of what was sent (always so while little is sent). So b3 must check that three accounts made with dead addresses can't stop everybody's digest on purpose.

## After going live
- **No limit on calls** to the two open functions (security review L4, accepted): look at the number of calls in Supabase now and then, first a week after the webhook is on.
