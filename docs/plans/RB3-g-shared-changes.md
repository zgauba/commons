# RB3-g — changes to shared files, applied at integration

**Reviewed by Zeeshan 2026-12-30 ("Yes to both (Recommended)") and applied on this branch the same day.**

Not edited by this lane. Each line is applied on the merge branch, one lane at a time.

## `commons/assets/strings/cats.js`
Delete `ca_rp_cta_h` in both languages ("Seen a stray cat?" · «رأيت قطة ضالّة؟»): once the heading goes, nothing uses it (`grep -rn ca_rp_cta_h commons tests` must find only these two lines). Proof: `strings-parity` spec.

## `docs/plans/LAUNCH-legal-help.md`, Help table, next free number (H10 when this was written)
| H10 | Community Cats → Report a stray cat | "Report a Stray Cat" is one wide button straight after the list, with its explanation under it (no "Seen a stray cat?" heading any more). A cat with no photo shows a cat's head, not a paw. Nothing there is untrue today; check each step still names what is on screen | Rebrand stage 3, Community Cats |

## `docs/plans/ROADMAP.md`, RBR stage 3, "Progress"
Only the part about g; f Pets is handled in zgauba/commons#268. After f, add: `· ✓ g Community Cats (#<PR>, RB3-g-contract.md) · next: h My Home, sign in and sign up.`

## `docs/architecture.md`
Nothing: no live layer changes.
