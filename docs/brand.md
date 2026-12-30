# Jubail Commons — brand decisions

Ratified 2026-11-02. This is the durable record of the brand direction; the
visual review doc lived as a Claude artifact. Scope here is brand only —
product architecture (identity model, IA screens) lives in wireframes and
plans, not this file.

> ⚠️ **Arabic pending native review.** The Arabic name, module names and every
> string flagged `ar_draft` in `commons/assets/strings.js` rest on model
> language knowledge, not a native speaker. Nothing Arabic is final until an
> Emirati neighbor has reviewed it. Same for the village etymologies (below).

## Positioning

**Deliberately unofficial.** Commons must never be mistakable for JIIC, LEAD
or JICM — trust (it is run by the people who live here), compliance (the Courts
module's "official JICM bookings take precedence" disclaimer), and the repo's
standing rule all depend on it. Warm and handmade beats luxury-gloss. No
imitation of the developer's branding, ever.

## Naming

- Platform: **Commons**. Deployment: **⟨Community⟩ Commons** (Jubail Commons
  today; Yas/Saadiyat Commons unchanged tomorrow).
- Arabic: platform **«كومنز»**, deployment **«كومنز الجبيل»**. Replaces the
  2026-11-02 *sāḥa* name. `ar_draft` until reviewed.
- Tagline (Zeeshan, 2026-12-23): **"Everything your community has in common."**
  / **«كل ما يجمع مجتمعنا»**. No second line under it.
- Front-door footer: **"Run by the people who live here."** (2026-12-23) /
  **«يديره أهل المكان»** (2026-12-25). In the app, the signed-out front door only. Emails are the
  exception: see Email.
- Modules — **nouns in the nav, verbs on the buttons**:

  | Nav (noun) | Primary action (verb) | Arabic (ar_draft) |
  |---|---|---|
  | Events | Sign your home up | الفعاليات |
  | Courts | Book a court | الملاعب |
  | Pets (module title stays "Pets of Jubail") | Add a pet | الحيوانات الأليفة |

## The mark

A circle of small dots around a center — the dots are homes, the center is
the commons; it also reads as a map pin-cluster. Inline SVG only, no asset
pipeline. **Two cuts, always:**

- **Full** — 8 dots r5.5 + center r9 (viewBox 96): ≥24px.
- **Reduced** — 6 dots r9 + center r15: favicon, map clusters, anything <24px.

Colorways: on sand/light — center `#1C6B52`, dots `#3E9B76`; on dark — center
`#6FCF8F`, dots `#3E9B76`.

**Icon family:** every icon is only dots (loose 5×5 rhythm, shared radii, no
strokes). The accented anchor dot appears **only where the form earns it**
(paw pad, key bow) — never forced; the mark is the only place the center-dot
motif is required. Each icon needs a chunkier reduced cut below ~20px.
Water is texture, never color — blue stays out of the palette.

## The wordmark (RBR, Zeeshan 2026-12-25)

The name is a drawing, one per language, each chosen on its own:

| | Typeface | Why |
|---|---|---|
| "Commons" | Rubik, weight 800 | Heavy, soft corners that suit the ring |
| «كومنز» | Baloo Bhaijaan 2, weight 800 | Its round dots repeat the ring's dots; same weight and soft ends as Rubik |

- One copy: `JC_WORDMARK` in `commons/assets/nav.js` (SVG outlines). No font
  file ships; interface text stays each phone's own font, Arabic included.
- Colour: `--jc-wordmark` (`#6FCF8F` on dark, the ring's centre dot; `#1C6B52`
  on light). The whole logo, ring and name, is green on
  every page, event pages with their own look included (Zeeshan 2026-12-28).
- Licence: both fonts are SIL Open Font License 1.1, which allows use in a logo.
  Rubik: © 2015 The Rubik Project Authors (github.com/googlefonts/rubik).
  Baloo Bhaijaan 2: © 2019 The Baloo 2 Project Authors (github.com/EkType/Baloo2).

## Email

Mail apps drop inline SVG and recolour backgrounds but not pictures, so email is the one place the mark is a picture
(FBM, 2026-12-25; the approved digest look):

- `commons/assets/email/`: `ring.png` (56 px), `wordmark-en.png` (146 × 22), `icon-tools.png` (18), drawn at 2x from
  `JC_RING`, `JC_WORDMARK.en` and `JC_ICONS.tools`, all in `#3E9B76`, which reads on both sand and dark. Sent emails
  keep pointing at these addresses: never rename or delete one; a changed drawing gets a new file name.
  The digest (DIG-b1) adds `wordmark-ar.png` (71 × 27) and `icon-{home,events,bookings,pets,marketplace,borrow,cats,organizer}.png`
  (26 px), drawn the same way from `JC_WORDMARK.ar` and `JC_ICONS`.
- Ring over wordmark, centred; then the date, the heading, white cards on sand. Colours are the light and dark
  palette below; dark is asked for with `prefers-color-scheme` (some mail apps ignore it).
- Footer, under a thin rule: **"Run by the people who live here."** in bold, then why you get this email and how often.
  It is in the digest look Zeeshan approved on 2026-12-24. An Arabic email uses the front door's Arabic line (Naming).
- No tagline. System font only. Tables and inline styles. The wordmark's alt text is "Commons"; decorative pictures
  have empty alt text, so the email reads the same with pictures blocked.
- Always a plain-text part with the same words. Escape every value that comes from data.
- Sender "Commons", from an address that says what it is (`feedback@commons.ae`), never `noreply@`.

## Palette

Deep mangrove green on warm sand neutrals. Commons follows the phone, light or dark, unless someone picks one in
My Home → App → Light or Dark (LGT, 2026-12-28). To turn light mode off for everyone, revert zgauba/commons#245.

| Token | Dark | Light |
|---|---|---|
| `--jc-bg` | `#141210` | `#FBF7EF` |
| `--jc-surface` | `#1F1C17` | `#FFFFFF` |
| `--jc-surface-2` | `#2A2620` | `#F4EEE2` |
| `--jc-line` | `#3B352C` | `#E2D8C6` |
| `--jc-ink` | `#F6F2E9` | `#1B1A16` |
| `--jc-muted` | `#A9A294` | `#6A6456` |
| `--jc-faint` | `#9A9384` (R3c; was `#878072`) | `#736548` (LGT-a; was `#7A6C50`) |
| `--jc-accent` | `#3E9B76` | `#1C6B52` |
| `--jc-accent-ink` | `#06231B` | `#FBF7EF` |
| `--jc-brand-deep` | `#14453A` | (same) |

**The three greens are deliberate:** brand green is deep and sits still
(`#14453A`, chrome and the mark — never on an interactive element it doesn't
own); accent green moves (`#3E9B76`, the primary action); signal green means
available/confirmed (`#6FCF8F`, unchanged from Halloween). Value carries the
distinction, and availability is always also encoded in **form** (fill/glyph),
never hue alone. Sand is a neutral, not a signal.

## Locked semantics — no override, ever

| Token | Dark | Light | Meaning |
|---|---|---|---|
| `--jc-info` | `#58C4D4` | `#0F6B7A` | teal — informational / **allergy-friendly** (reserved since teal-pumpkin) |
| `--jc-danger` | `#EF7B7B` | `#B3322F` | red — alert, errors, missing pets |
| `--jc-warn` | `#F2B33C` | `#8A5A00` | amber — warning (nudged from `#F0C060`, too close to sand) |
| `--jc-good` | `#6FCF8F` | `#1D7440` | green — available / confirmed |

Only the platform sets these: its own dark palette and its own light one
(`[data-theme="light"]`), with the values above. A community (`[data-community]`)
or an event look (`[data-look]`) may restyle brand and surface tokens but
**never these four**, nor `--jc-danger-ink`, the text on red. The config loader
drops those keys rather than trusting the row (`applyBrandTokens` in
`commons/assets/landing.js`).

A community's own colours (`jc_config` tokens) are written straight onto the page, so one value would show in both
modes. No live community has any (checked 2026-12-28). Before the first one does, each colour needs a light and a dark
value, and the loader has to apply the one for the mode shown.

## Type and voice

- **System stack only** (the wordmark is a drawing) — one stack serves EN and AR
  (`-apple-system … "Noto Sans Arabic", "Geeza Pro"`). No webfonts: Manrope
  belongs to the personal pages and has no Arabic coverage. Display weight
  comes from weight and tracking.
- Contrast (WCAG AA, 2026-11-02 check): the proposal's faint values failed
  for fine print and were adjusted (dark `#7A7365`→`#878072`, light
  `#8A7A5C`→`#7A6C50`); `#06231B` fails on the light theme's deep-green
  accent, so light sets `--jc-accent-ink:#FBF7EF`. R3c (2026-11-08): faint
  text was in fact used on both surfaces (help lines in panels, Settings), so
  the dark value moved again `#878072`→`#9A9384`: 6.12 / 5.56 / 4.93:1 on
  bg / surface / surface-2, and ≥ 4.85:1 on every event look's surfaces.
- Voice: plain, warm, bilingual-first; signed **"your neighbor in Ain Al
  Maha"**.
- Never place `·` directly after Arabic-Indic digits (reads as `٠`); use
  `،` or parentheses. All Commons CSS uses logical properties so RTL flows
  from `dir`.

## Hierarchy rules (brand-adjacent, ratified)

- **One green action per screen** — the accent appears exactly once at most.
- **State lives in content, never chrome** — semantic colors only on slots,
  pins and pills.
- **No tab bar until two modules are live.**
- Admin mode: pinned `--jc-brand-deep` band naming the scope, dot badge on
  admin controls, type-to-confirm for destructive actions. No new colors.

## Unverified — do not publish

Village etymologies (Ain Al Maha ≈ "spring of the oryx", Seef ≈ shore,
Marfaa ≈ harbor) could not be confirmed by research. Village *characters*
are safe to design against (Souk connective hub, Ain Al Maha secluded/nature,
Seef wellness, Marfaa marina-social, Nad Al Dhabi family). Etymology copy
ships only after the same native review as the Arabic strings.
