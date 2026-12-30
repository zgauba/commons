# RB3-h — changes to shared files, for review

Not edited by the planning lane. Each block is applied on its own part's branch (h1 or h2, see `RB3-h-contract.md`). Line numbers are main at `caa7ead8`.

## h1

### `commons/assets/strings.js`
| Line | Key | Before | After |
|---|---|---|---|
| 134 | `mh_pin_set` | "Pinned on the map" | "On the map" |
| 449 | `mh_pin_set` | «محدّد على الخريطة» | «على الخريطة» |
| 164 | `mh_delete_help` | "This deletes your account for good. Your home and its history stay with the house. Type DELETE to confirm." | "This deletes your account for good. Your home and its history stay with the house." |
| 479 | `mh_delete_help` | «يُحذف حسابك نهائياً. يبقى منزلك وسجله مع المنزل. اكتب DELETE للتأكيد.» | «يُحذف حسابك نهائياً. يبقى منزلك وسجله مع المنزل.» |

Why: the green label is short, and the caption on the box now says "Type DELETE to confirm". Both keys are used only in `commons/home/home.js`. Proof: `home.spec.js`, `strings-parity.spec.js`.

New keys go in My Home's own pack, `commons/assets/strings/mha.js` (not protected): `mh_lives` "Who Lives Here" · «من يسكن هنا»; `mh_leaving` "Leaving" · «المغادرة»; `mh_delete_label` "Type DELETE to confirm" · «اكتب DELETE للتأكيد».

### `commons/assets/app.css`
After the `.setrow` rules (line 259), add the rule that `community/community.css` line 3 and `help/help.css` line 3 each hold today, and delete those two copies:
`a.setrow, a.setrow:visited{color:var(--jc-ink); text-decoration:none}`
Why: My Home would be the third copy. Check first that both pages load `app.css`. Proof: the pictures of Help and The Community → Info, identical to main.

### `docs/plans/LAUNCH-legal-help.md`, Help table, next free number (H11 once RB3-g is merged)
| H11 | My Home → Household, Account | A pinned home shows a green "On the map" label; "Who Lives Here" stands above the people; Our Year is a list of rows with the event's date; Sign Out is beside your email; "Leaving" stands above Leave This Home and Delete My Account, and the box says "Type DELETE to confirm". Nothing there is untrue today; check each step still names what is on screen | Rebrand stage 3, My Home |

### `docs/plans/ROADMAP.md`
- RBR stage 3, "Progress": after g, replace "next: h My Home, sign in and sign up" with `✓ h1 My Home (#<PR>, RB3-h1-contract.md) · next: h2 sign up.`
- New line, low priority, needs `/plan-change`: `**Waiting for approval, said again** · DB + app · someone whose invite needs an admin's approval (home already has 4 members) is told once; opening My Home later shows Your Home as if nothing had been asked. The app isn't told they are waiting. Found while planning RB3-h, 2026-12-30.`

## h2

### `commons/assets/api.js`, at the end
Add one function that draws the step bar from two numbers, the step and the total. It is hidden from screen readers. The account page and My Home call it right after their step line, with the same numbers. It goes here because the account page doesn't load `blocks.js`. No existing line changes. Proof: `sgn-signup.spec.js`.

### `commons/assets/app.css`, after `.sub` (line 26)
Add the bar's rule: equal parts in one row, 4 px high with a gap; a filled part `--jc-accent`, the others `--jc-line`; the space under the step line moves under the bar. No existing rule changes, so screens with a `.sub` line and no bar stay as they are.

### `docs/plans/LAUNCH-legal-help.md`, Help table, next free number
| H12 | Getting started (create your account, claim your home, pin it) | A bar under "Step 2 of 4" shows how far you are; "My Village Isn't Listed" is underlined text under the villages; a village that isn't ready says when it is coming. Steps and names are unchanged; check each step still names what is on screen | Rebrand stage 3, sign up |

### `docs/plans/ROADMAP.md`, RBR stage 3, "Progress"
After h1: `✓ h2 sign up (#<PR>, RB3-h2-contract.md) · next: i Organizer Tools and Platform Metrics.`

## Both
`docs/architecture.md`: nothing, no live layer changes. Privacy Policy and Terms: nothing, no data or wording they describe changes.
