# ISI — shared changes (protected files) for Zeeshan's review
Contract `docs/plans/ISI-contract.md`, "Protected files". Everything else in the lane adds lines inside its own `ISI (install icons)` block (`nav.js`, `app.css`) or is in files no other lane shares.
These changes go on the branch as one separate, last commit, "ISI: shared changes (for review)". The one-line-buttons change edits the same two files and merges first: re-apply these on top of it.

**Approved by Zeeshan 2026-12-28** ("Approve", after seeing the picture sheets and the wording changes): S1–S4, N1, N2, B1–B6.

## `commons/assets/strings.js` (protected)
My Home's "Save Commons as an app" still gives the old steps: no way to a hidden Share button, no Open as Web App, and Chrome's old menu names. Same words as the shared steps in `strings/ahs.js`.

Proof: `hlf-help.spec.js` "My Home install steps are bullets with sub-bullets (EN + AR)"; `strings-parity.spec.js` (same icons in both languages)

**S1** (`inst_iphone`, EN)
```
before: - Open commons.ae in Safari.\n- Tap **Share**.\n- Tap **Add to Home Screen**.",
after:  - Open commons.ae in Safari.\n- In Safari, tap **Share** {share}.\n- No Share button? Tap the menu beside the address first: three lines {lines} or three dots {dots}.\n- Scroll down and tap **Add to Home Screen** {add}. On iPad, tap **View More** first.\n- Keep **Open as Web App** on, then tap **Add**.",
```
**S2** (`inst_android`, EN)
```
before: - Open commons.ae in Chrome.\n- Tap the **⋮** menu.\n- Tap **Install app** or **Add to Home screen**.",
after:  - Open commons.ae in Chrome.\n- Tap **More** {more} beside the address.\n- Tap **Install and create shortcut** {install}, then **Install**.\n- On older versions: **Add to Home screen** or **Install app**.\n- Then open Commons from its new icon {app}.",
```
**S3** (`inst_iphone`, AR)
```
before: - افتح commons.ae في سفاري.\n- اضغط **مشاركة**.\n- اضغط **إضافة إلى الشاشة الرئيسية**.",
after:  - افتح commons.ae في سفاري.\n- في سفاري اضغط **مشاركة** {share}.\n- لا ترى زر المشاركة؟ اضغط أولاً القائمة بجانب العنوان: ثلاثة خطوط {lines} أو ثلاث نقاط {dots}.\n- مرّر إلى الأسفل واضغط **إضافة إلى الشاشة الرئيسية** {add}. على iPad اضغط **عرض المزيد** أولاً.\n- أبقِ **فتح كتطبيق ويب** مفعّلاً، ثم اضغط **إضافة**.",
```
**S4** (`inst_android`, AR)
```
before: - افتح commons.ae في كروم.\n- اضغط القائمة **⋮**.\n- اضغط **تثبيت التطبيق** أو **إضافة إلى الشاشة الرئيسية**.",
after:  - افتح commons.ae في كروم.\n- اضغط **المزيد** {more} بجانب العنوان.\n- اضغط **التثبيت وإنشاء اختصار** {install}، ثم **تثبيت**.\n- في الإصدارات الأقدم: **إضافة إلى الشاشة الرئيسية** أو **تثبيت التطبيق**.\n- ثم افتح كومنز من أيقونته الجديدة {app}.",
```

## `commons/assets/nav.js` (protected)
The bell's window prints its lines as plain text, so it can't show an icon. `jcStepHtml()` (added in the ISI block) still escapes the text. Lines without an icon come out exactly as before.

Proof: `ntb-bell.spec.js` row 7, all four reasons, EN and AR

**N1** (`ntbSteps()`, a step on its own line)
```
before: if (!Array.isArray(x)) return '<li dir="auto">' + esc(jcT(x)) + '</li>';
after:  if (!Array.isArray(x)) return '<li dir="auto">' + jcStepHtml(jcT(x)) + '</li>';
```
**N2** (`ntbSteps()`, a sub-bullet)
```
before: return '<li dir="auto">' + esc(jcT(y)) + '</li>';
after:  return '<li dir="auto">' + jcStepHtml(jcT(y)) + '</li>';
```

## `commons/assets/strings/ntb.js` (not protected)
Listed here because these lines only work together with N1 and N2: without them the window would show `{share}` as text. They belong in the same commit.

Proof: `ntb-bell.spec.js` row 7, iPhone, EN and AR

**B1** (EN)
```
before: ntb_ios_1a: "In Safari, tap Share (the square with an arrow).",
after:  ntb_ios_1a: "In Safari, tap Share {share}. No Share button? Tap the menu beside the address first: three lines {lines} or three dots {dots}.",
```
**B2** (EN)
```
before: ntb_ios_1b: "Tap Add to Home Screen, then Add.",
after:  ntb_ios_1b: "Tap Add to Home Screen {add} (on iPad, View More first). Keep Open as Web App on, then tap Add.",
```
**B3** (EN)
```
before: ntb_ios_2: "Open Commons from the new icon and sign in",
after:  ntb_ios_2: "Open Commons from the new icon {app} and sign in",
```
**B4** (AR)
```
before: ntb_ios_1a: "في سفاري، اضغط مشاركة (المربع الذي يخرج منه سهم).",
after:  ntb_ios_1a: "في سفاري، اضغط مشاركة {share}. لا ترى زر المشاركة؟ اضغط أولاً القائمة بجانب العنوان: ثلاثة خطوط {lines} أو ثلاث نقاط {dots}.",
```
**B5** (AR)
```
before: ntb_ios_1b: "اضغط إضافة إلى الشاشة الرئيسية، ثم إضافة.",
after:  ntb_ios_1b: "اضغط إضافة إلى الشاشة الرئيسية {add} (على iPad اضغط عرض المزيد أولاً). أبقِ فتح كتطبيق ويب مفعّلاً، ثم اضغط إضافة.",
```
**B6** (AR)
```
before: ntb_ios_2: "افتح كومنز من الأيقونة الجديدة وسجّل الدخول",
after:  ntb_ios_2: "افتح كومنز من الأيقونة الجديدة {app} وسجّل الدخول",
```
