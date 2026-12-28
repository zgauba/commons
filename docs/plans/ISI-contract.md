# ISI — contract
Status: agreed 2026-12-28 (intent check PASS)
Plan: build lane ISI, 2026-12-28. App only, no database change. Tier: screen logic.
Base: `fix/one-line-buttons` merges first. This lane then rebases on `main` and keeps its rule that a button label never wraps (it touches `nav.js`, `strings.js`, `app.css` and `docs/design.md` too).

Zeeshan's words:
- 2026-12-28: "can you borrow from this so that pwa save to homescreen can have some icons to better guide people?" (His reference picture didn't arrive; the lane goes ahead without it.)
- 2026-12-19, still in force: "remove the drawings within help". So these are small icons in the line of text, never illustrations or pictures of a phone.

Today the steps are words only. The check below also found that some of them name a button that people on a current phone don't see first. An icon beside the wrong button would misguide, so the words are corrected in the same change.
After: each step that names something to tap shows its small icon beside the word, and the step about the new icon shows the real Commons app icon. The same icons appear everywhere the steps do.

## What the phones show now (checked 2026-12-28)
| Phone | The maker's own page says | Our words today | Result |
|---|---|---|---|
| iPhone, iOS 27 (27.3.1 is the newest, 21 Dec 2026, [Apple security releases](https://support.apple.com/en-us/100100)) | [Turn a website into an app](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios) (iOS 27 edition): tap the Page Menu button, then **Share**. With the Bottom or Top tab layout, tap the Share button directly. Scroll down, **Add to Home Screen**, turn on **Open as Web App**, **Add**. The Page Menu button is three lines, the last one shorter, [on the left side of the search field](https://support.apple.com/guide/iphone/customize-your-safari-settings-iphb3100d149/ios) | "tap Share (the square with an arrow)", Add to Home Screen, Add | **Out of date** for the Compact layout: the menu step is missing. Open as Web App is missing in every layout |
| iPhone, iOS 26 | [Same page, iOS 26 edition](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/26/ios/26): the same, but the first button is **More** (three dots in a circle) | same | **Out of date**, same reason |
| iPhone, iOS 18 | [Bookmark a website](https://support.apple.com/guide/iphone/bookmark-a-website-iph42ab2f3a7/18.0/ios/18.0): Share in the menu bar, scroll, Add to Home Screen | same | Right |
| iPad (gets the iPhone steps) | [iPad guide](https://support.apple.com/guide/ipad/bookmark-a-website-ipadc602b75b/ipados): Share, **View More**, Add to Home Screen, Add | no View More | **Out of date** |
| Android, Chrome | [Use web apps](https://support.google.com/chrome/answer/9658361?hl=en&co=GENIE.Platform%3DAndroid): **More** at the right of the address bar, **Install and create shortcut**, **Install** | "⋮ menu", then "Add to Home screen or Install app" | **Out of date** against Google's page: both names changed |
| Samsung's browser | [Use the Samsung Browser app](https://www.samsung.com/us/support/answer/ANS10001594/) (Galaxy S26): the menu is "the Tools icon (three vertical dots)", and the app is now called Samsung Browser | "☰ menu", Add page to, Home screen | **Menu icon out of date** on newer phones. **"Add page to → Home screen" can't be confirmed**: no Samsung support page found that gives it. Samsung's undated, older [developer page](https://samsunginternet.github.io/docs/homescreen) says a plus icon in the address bar, or menu → "Add to homescreen" |
| Computer, Chrome | [Same Google page, computer](https://support.google.com/chrome/answer/9658361?hl=en&co=GENIE.Platform%3DDesktop): Install at the right of the address bar, on some websites | "the install icon at the end of the address bar" | Right |

Not verified:
- Google's and Samsung's pages carry no date; "current" means as served on 2026-12-28. Apple's pages carry an iOS version but no date.
- Which iPhone layout is on when nobody has changed it: Apple's page doesn't say. A web search summary says Compact since iOS 26.
- "Keep Open as Web App on" relies on it being on by default: [WebKit's Safari 26 notes](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/) say so for iOS 26; not re-checked for iOS 27.
- Nothing here was tried on a real phone. Edge on a computer was not checked.
- Arabic button names: Apple's [Arabic page](https://support.apple.com/ar-ae/guide/iphone/iphea86e5236/ios) gives مشاركة, إضافة إلى الشاشة الرئيسية, فتح كتطبيق ويب, إضافة. Google's [Arabic page](https://support.google.com/chrome/answer/9658361?hl=ar&co=GENIE.Platform%3DAndroid) gives التثبيت وإنشاء اختصار, تثبيت. Samsung's Arabic was not found.

## The steps after this change
Square brackets mark where an icon goes. Arabic says the same, with the makers' Arabic names above.

**A. The shared steps** (`strings/ahs.js`): the install page, the sign-up "Stay in the loop" step, and My Home → App → Notifications. The install page shows any phone's steps; the other two show this phone's.

| Phone | Steps |
|---|---|
| iPhone | **1. Add to Home Screen** · In Safari, tap **Share** [share]. · No Share button? Tap the menu beside the address first: three lines [lines] or three dots [dots]. · Scroll down and tap **Add to Home Screen** [plus in a square]. On iPad, tap **View More** first. · Keep **Open as Web App** on, then tap **Add**. **2. Open Commons from the new icon** [Commons app icon] · sign in again, as today. **3. Turn On Notifications** · as today |
| Android, Chrome | Tap **More** [three upright dots] beside the address. · Tap **Install and create shortcut** [install], then **Install**. · On older versions: **Add to Home screen** or **Install app**. · Then open Commons from its new icon [Commons app icon] |
| Samsung | Tap the menu: three dots [three upright dots] or three lines [lines]. · Tap **Add page to**, then **Home screen**. · On some versions: **Add to Home screen**. · Then open Commons from its new icon [Commons app icon] |
| Computer | As today, with [install] beside "install icon" |

**B. The two places with their own wording**

| Place | Steps |
|---|---|
| The bell's window, iPhone and iPad only (`ntb_ios_1a`, `1b`, `2`): shorter, but with every iPhone correction | In Safari, tap Share [share]. No Share button? Tap the menu beside the address first: three lines [lines] or three dots [dots]. · Tap Add to Home Screen [plus in a square] (on iPad, View More first). Keep Open as Web App on, then tap Add. · Open Commons from the new icon [Commons app icon] and sign in |
| My Home → App → Bottom Bar & Start Page, "Save Commons as an app": iPhone (`inst_iphone`) | Open commons.ae in Safari. · Then the four lines of iPhone step 1 in table A, same words and icons |
| Same place: Android (`inst_android`) | Open commons.ae in Chrome. · Then the Android lines in table A, same words and icons |

The bell's window shows no Android or Samsung menu steps today, and gains none.

## Checks
| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | Every step that names Share, the browser menu, Add to Home Screen or Install shows that thing's icon right beside the words, and the "new icon" step shows the real Commons app icon: on the install page for iPhone, Android and Samsung, and in the computer step ("install icon"), EN and AR | `ahs-install.spec.js`: the existing "every phone (EN + AR)" loop, extended with the exact icons each phone's steps must show and the word each one follows, and with the computer (opened with the desktop browser the file already fakes, "This Device" tab). Its "no image" line becomes "the only image is the Commons app icon, and it loads" | Pass: `ahs-install.spec.js`, EN and AR, four devices |
| 2 | The corrected words are in every place that has its own wording, EN and AR. iPhone, in all three (shared steps, bell window, My Home): Share in view, how to reach a hidden Share, iPad View More, Add to Home Screen, Open as Web App, Add. Android, in the shared steps and My Home: Install and create shortcut → Install, with the older names second. Samsung, in the shared steps: three dots or three lines. No place still has only the old words | One list of required words per phone, EN and AR (today's `NAMED` in `ahs-install.spec.js`, moved to a small shared test file), read by three existing loops: the install page loop; `ntb-bell.spec.js` row 7, iPhone; `hlf-help.spec.js` "My Home install steps" (its fixed count of 3 lines per step changes to match table B). `docs/qa/hlp/install-pictures-research.md` gets a dated ISI section with the links | Pass: the shared word list in `ahs-install`, `ntb-bell` and `hlf-help`; research page has the ISI section |
| 3 | Every icon that a place's steps call for in tables A and B is there, beside its word, EN and AR: the install page; the sign-up "Stay in the loop" step; My Home → App → Notifications; the bell's window on iPhone; "Save Commons as an app" in My Home | The same shared list also names each phone's icons, all of them, and one helper checks a place against it. Called in EN and AR from the existing tests: `ahs-install.spec.js` (install page loop; the Notifications tests for iPhone, Android, Samsung and computer), `ahs-signup.spec.js` (its iPhone, Android and computer tests; Samsung added to them), `ntb-bell.spec.js` row 7, `hlf-help.spec.js`. One copy of each drawing, found by search | Pass: `ahs-install`, `ahs-signup`, `ntb-bell`, `hlf-help`; one copy of the drawings, in `nav.js` |
| 4 | Someone using a screen reader hears complete steps: every icon is hidden from it, the app icon has empty alt text, and each step still makes sense with the icons taken away | The row 3 helper, in every place: every icon is `aria-hidden` or `alt=""`, and the words in row 2 are read from text only. `a11y.spec.js` and `hlp-help.spec.js` axe checks still pass | Pass: the shared helper in every place |
| 5 | Icons are clear in light and dark: the line icons take the text's colour, and the app icon's edge shows on both backgrounds | Pictures of each place, light and dark, EN and AR, in `docs/qa/isi/`, looked at. `theme-colours.spec.js` still passes | Pass: three picture sheets in `docs/qa/isi/`, looked at |
| 6 | At 320 px nothing is cut off or scrolls sideways, an icon never drops to a new line without its word, and steps keep their spacing | `ahs-install.spec.js` loop at 320 px, EN and AR: no sideways scroll, icon and word on one line. Existing spacing tests in `hlp-help.spec.js` and `ntb-bell.spec.js` unchanged | Pass: `ahs-install.spec.js` at 320 px; with the keep-together rule removed, 6 tests fail |
| 7 | In Arabic the steps read right to left with the icon after its word, and the drawings are not mirrored | Row 6's check in Arabic, and the pictures looked at | Pass: same tests in Arabic, and the pictures |
| 8 | Help pages agree: no Help line describes the old steps, EN and AR | Search of `commons/help/content*.js`, listed in the review. Today they only link to the install page, so no change is expected | Pass: search listed in the review; nothing to change |
| 9 | Nothing else changes: phone detection, the Install Commons button, the WhatsApp lines, the For You card, Turn On, and the phone tabs | The existing assertions on those pass unchanged. The only existing assertions that change are about the steps themselves, each named in the review: in `ahs-install.spec.js` and `ahs-signup.spec.js`, those that look for (or rule out) the ⋮ and ☰ characters now look for the matching icon and words, so "no Android steps on iPhone" is still checked, by "Install and create shortcut"; the "no image" line in `ahs-install.spec.js` (row 1); and the line count in `hlf-help.spec.js` (row 2). GitHub's full `e2e` and `e2e-webkit` runs on the PR | Pass: `e2e` and `e2e-webkit` green on 5407e6cb |

## Prior art
| Piece | Existing version | Decision |
|---|---|---|
| Step list and its bullets | `jcInstallItem()`, `jcInstallStepsHtml()` in `commons/assets/install.js` | EXTEND: a marker in the text, such as `{share}`, becomes the icon. My Home's details already use `jcInstallItem()` |
| Bell window's steps | `ntbSteps()` in `commons/assets/nav.js`, with its own shorter words in `strings/ntb.js` | EXTEND with the same markers. Still shorter than the shared steps, but corrected: it carries every iPhone correction in row 2, including how to reach a hidden Share |
| Small line drawings | `NTB_INFO`, `NTB_BELL` in `commons/assets/nav.js` (24-unit box, round line ends, text colour) | SAME STYLE. The dots-only family in `icons.js` is for modules; a dotted Share would not be recognised |
| Commons app icon | `commons/assets/app-icons/icon-192.png`, the file phones install | REUSE, shown small with rounded corners |
| Same marker in EN and AR | `strings-parity.spec.js` compares `{placeholders}` | REUSE: a missing Arabic icon fails it |

Screens to match: the install page, sign-up step, Notifications, bell window and My Home details → themselves today, with icons added in the line: MATCH.
Cost: none.

## Protected files
Written up in `docs/plans/ISI-shared-changes.md` when building starts, and applied at integration.
- `commons/assets/nav.js`: add the drawings and the marker function in the lane's block; **change** `ntbSteps()` to use it.
- `commons/assets/strings.js` (My Home's wording): **change** `inst_iphone` and `inst_android`, EN and AR.
- `commons/assets/app.css`: add the icon rules in the lane's block.

Decided (Claude): correct the out-of-date words in the same change. Icons alone would point people at a Share button many of them can't see.
Decided (Claude): iPhone keeps Share as the first line and gives the menu as the fallback. It is right for every layout and every iOS version, and nobody has to know theirs. The page can't tell the layout.
Decided (Claude): Android and Samsung keep the older names as a second choice, because phones update at different times.
Decided (Claude): own drawings, about the height of the text, no box around them. A box looks like a button to tap.
Decided (Claude): the drawings live in `nav.js`, the one shared script every page with these steps already loads. `icons.js` isn't on the install page and `install.js` isn't on most pages with the bell.
Decided (Claude): the ⋮ and ☰ characters become drawings with words beside them ("three dots", "three lines"). The assertions in `ahs-install.spec.js` and `ahs-signup.spec.js` that look for the characters look for the icon and the words instead (row 9).
Decided (Claude): the For You card gets no icons: it has no steps, only a link to them.
Main risk: Samsung's wording. "Add page to → Home screen" stays because third-party guides give it, with Samsung's older "Add to Home screen" as the second choice; neither is confirmed for today's phones. A screenshot from a neighbour with a Samsung phone would settle it.
