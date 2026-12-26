# LGL — shared changes (protected files, for Zeeshan's review)

S1–S3 are applied on the branch as one separate commit, "LGL shared changes (for Zeeshan's review)", so the tests run
on the finished result; that commit can be dropped alone (the rest of LGL still passes without it). S4–S8 are status
edits to documents: written here only, applied at integration.

## Applied in the separate commit

### S1. `commons/assets/strings/pets.js`, `pt_photo_who` (EN line 119, AR line 312)
| | Before | After |
|---|---|---|
| EN | Neighbours in your community can see this photo. Keep people, faces, house numbers and car plates out of it. | Neighbours in your community can see this photo. |
| AR | يمكن لجيرانك في مجتمعك رؤية هذه الصورة. أبقِ الأشخاص والوجوه وأرقام المنازل ولوحات السيارات خارجها. | يمكن لجيرانك في مجتمعك رؤية هذه الصورة. |

**Why:** the shared sentence (`leg_photo_rule`) now follows on the next line and says the rest; without this change Pets
gives two rules that disagree ("keep people out" and "no one else without their consent").
**Test:** `pets.spec.js` "says who sees the photo" (its expected text changes with it); `photo-rule.spec.js` (pets, EN and AR).

### S2. `commons/assets/landing.js`, `forYouHtml()` (lines 331–333): the empty For You line
Before:
```js
  var todo = !!(fy.d && fy.d.cat_reports && typeof fy.d.cat_reports === "object"), mk = fyOn("marketplace") || fyOn("borrow");
  …
    esc(jcT("hv2_fy_empty_m" + (todo ? "_todo" : "") + (mk ? "_mk" : ""))) + '</p></div></div>';
```
After: the first line is deleted, the second is `esc(fyEmptyLine()) + '</p></div></div>';`, and a new function follows:
```js
/* LGL: what can show up here, naming only the sections that are on */
function fyEmptyLine(){
  var on = ["events", "bookings", "pets"].filter(fyOn);
  if (fy.d && fy.d.cat_reports && typeof fy.d.cat_reports === "object") on.push("todo");
  if (fyOn("marketplace") || fyOn("borrow")) on.push("listings");
  if (!on.length) return jcT("hv2_fy_empty_none");
  if (on.length === 1 && on[0] === "events") return jcT("hv2_fy_empty_m");
  if (on.length === 1) on.push("other");
  return jcT("hv2_fy_open_" + on[0]) + on.slice(1).map(function(k, i, rest){
    return jcT(i === rest.length - 1 ? "hv2_fy_and" : "hv2_fy_sep") + jcT("hv2_fy_then_" + k);
  }).join("") + jcT("hv2_fy_end");
}
```
What people read:
| Sections on | EN | AR |
|---|---|---|
| All (as today) | Event sign-ups, your next booking, missing pets nearby and your listings show up here. | تظهر هنا الفعاليات المفتوحة للتسجيل وحجزك القادم والحيوانات المفقودة بالقرب منك وإعلاناتك. |
| All, with Cats to-dos (as today) | Event sign-ups, your next booking, missing pets nearby, your to-dos and your listings show up here. | تظهر هنا الفعاليات المفتوحة للتسجيل وحجزك القادم والحيوانات المفقودة بالقرب منك ومهامك وإعلاناتك. |
| Events only (as today) | Event sign-ups and other news for your home show up here. | يظهر هنا فتح التسجيل في الفعاليات وكل جديد يخص منزلك. |
| None | News for your home shows up here. | يظهر هنا كل جديد يخص منزلك. |
| Events off | Your next booking, missing pets nearby and your listings show up here. | يظهر هنا حجزك القادم والحيوانات المفقودة بالقرب منك وإعلاناتك. |
| Bookings off | Event sign-ups, missing pets nearby and your listings show up here. | تظهر هنا الفعاليات المفتوحة للتسجيل والحيوانات المفقودة بالقرب منك وإعلاناتك. |
| Pets off, with Cats to-dos | Event sign-ups, your next booking, your to-dos and your listings show up here. | تظهر هنا الفعاليات المفتوحة للتسجيل وحجزك القادم ومهامك وإعلاناتك. |
| Marketplace and Borrow off | Event sign-ups, your next booking and missing pets nearby show up here. | تظهر هنا الفعاليات المفتوحة للتسجيل وحجزك القادم والحيوانات المفقودة بالقرب منك. |
| Bookings only | Your next booking and other news for your home show up here. | يظهر هنا حجزك القادم وكل جديد يخص منزلك. |
| Pets only | Missing pets nearby and other news for your home show up here. | تظهر هنا الحيوانات المفقودة بالقرب منك وكل جديد يخص منزلك. |
| Cats only, with to-dos | Your to-dos and other news for your home show up here. | تظهر هنا مهامك وكل جديد يخص منزلك. |
| Marketplace or Borrow only | Your listings and other news for your home show up here. | تظهر هنا إعلاناتك وكل جديد يخص منزلك. |

**Why:** the old lines promised bookings and missing pets while those sections were off.
**Test:** `home-v2.spec.js`, the 12 "an empty answer" cases, one per row, EN and AR, and "every module the read covers is off".

### S3. `commons/assets/strings/hv2.js` (not protected; in this commit because S2 needs it)
New keys `hv2_fy_open_*`, `hv2_fy_then_*`, `hv2_fy_sep`, `hv2_fy_and`, `hv2_fy_end`, `hv2_fy_empty_none`, EN and AR. Deleted,
no longer used: `hv2_fy_empty_m_todo`, `hv2_fy_empty_m_mk`, `hv2_fy_empty_m_todo_mk`. `hv2_fy_empty_m` is unchanged.
**Test:** `strings-parity.spec.js`, `home-v2.spec.js`.

## Status edits at integration

S4, S5 and S8 applied 2026-12-26 at integration. S6 and S7 wait for rows 6 and 7 (the real backup email, after the merge).

| # | File, location | Before | After |
|---|---|---|---|
| S4 | `docs/plans/ROADMAP.md`, "Empty For You lines name sections that may be off" | `app only  ·  open, to fix **before a second section is switched on**  ·` | `app only  ·  ✓ done (LGL, docs/plans/LGL-contract.md): the line is built from the sections that are on  ·` |
| S5 | `docs/plans/ROADMAP.md`, R8 "Photo screens" | `**Checked 2026-12-25: partly done, still open.** Pets (…) carry no such line.` | `✓ **Done (LGL):** one shared sentence (leg_photo_rule) on every photo picker: Pets, the cat editor, the cat report, Marketplace, Borrow.` |
| S6 | `docs/plans/ROADMAP.md`, R8 "Email" | `Still` ⏎ `to do: the backup failure email, on onboarding@resend.dev, which only delivers to the account owner.` | `✓ Backup failure email from` ⏎ `Commons <backup@commons.ae> (LGL).` Only once contract rows 6 and 7 pass |
| S7 | `docs/plans/ROADMAP.md`, "Sender addresses" | `Still on onboarding@resend.dev: the backup failure email …` | `Backup failure email from Commons <backup@commons.ae> (LGL).` Only once rows 6 and 7 pass |
| S8 | `docs/architecture.md`, "Commons home v2 (HV2c…)" | `a friendly empty card` | `a friendly empty card that names only the sections that are on (LGL)` |
