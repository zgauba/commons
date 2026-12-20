# SGN — contract (sign-up order, step counter, simpler copy)
Status: agreed 2026-12-19 (intent check PASS, contract 1edb035a, session d66c4df4)
Plan: /plan-change in lane SGN, 2026-12-19. Source: Zeeshan's feedback after testing sign-up on e2e on his iPhone,
and his question-box answers the same day (relayed by the main session).

## Zeeshan's words this contract answers (2026-12-19, verbatim)

"- When signing up, the name requirement should have an asteriks and the explaination below should start with an
asteriks... the required explaination ir too wordy. Not sure we need to explain it at all... Just have all fields as
required with an asteriks and a "*Required" at the bottom.... dont think we need to explain it...
-- The error for not ticking the box is too wordy and not professional
-- The copy next to the box is too wordy. Keep it simple "I have read the Privacy Policy and Terms of Use"
- The next step shows the stay in the loop page ... it should be last step in the sign up process after house has been
pinned... and it should show Step n of n
-- Also, it says "See the steps" when the steps are right there
- The next screen is the Your Home screen which should come right after signing up and before the stay in the loop
page...
-- It shows Step 2 of 3... what is the third step?
-- I do not like the copy next to the checkbox... again it should be simple wording as to not cause alarm..."

His answers (question box, 2026-12-19):
- Terms checkbox: "Read + agree (Recommended)" → **"I have read the Privacy Policy and agree to the Terms of Use"**
  (both names stay links). Replaces the 2026-12-16 wording "(what we keep, who processes it, including outside the UAE)".
- Unticked error: "Please tick the box (Recommended)" → **"Please tick the box to continue."**, shown under the box.
- Your Home checkbox: "My home shows on the map (Recommended)" → **"My home will show on the community map"**.
- Required fields: "Yes, * + '*Required' (Recommended)" → every create-account field marked * ("Email*",
  "Password (8+ characters)*", "Your name*"), one "*Required" line at the bottom of the form; the name explanation
  ("Required, so admins and neighbours know who you are…") removed entirely.
- Order, with a step counter on each screen: **Step 1 of 4 Create Your Account → Step 2 of 4 Your Home → Step 3 of 4
  Pin your home → Step 4 of 4 Stay in the loop**. "Stay in the loop" (AHS #98) stays but moves to last, after the pin;
  its "See the steps" link goes.
- Arabic: every changed string gets its AR twin (same meaning, simple wording).

Scope: app only (`commons/account/`, `commons/home/`, `commons/assets/strings/cns.js`, an SGN block in the protected
`commons/assets/strings.js`) + e2e specs. No RPC, no call order, no schema, no `jc_legal_versions` change; the CGT
calls stay (`jc_consent_record` → `jc_join_v2` / `jc_home_claim_v2` / `jc_invite_accept_v2`). Tier: **screen logic**
(code review).

## Done when

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | **New order, with the counter on every screen (EN + AR).** A new person: join code → **Create Your Account** shows "Step 1 of 4" → **Your Home** (claim) "Step 2 of 4 — village, type, number" → **Pin Your Home** "Step 3 of 4 — your home on the map" → **Stay in the loop** "Step 4 of 4" → My Home. "Stay in the loop" never shows between Create Account and Your Home (the account page goes straight on after the join). In Arabic: "الخطوة 1 من 4" … "الخطوة 4 من 4". | Playwright `tests/e2e/specs/sgn-signup.spec.js`: one run through all four screens asserting `#sgnStep` text on each and `h1` order, URL after Create Account is `home/` with the claim (no `#loop`); AR run asserting the four AR counters || PASS: `sgn-signup.spec.js` row 1 EN + AR (4 counters, `home/` with no `#loop` after Create Account), Chromium mobile, 2026-12-19 |
| 2 | **Step 4 is shown once, at the end, with the same content as today minus the link.** After the first pin save: "Stay in the loop" with the why line, this phone's steps / Turn On / blocked / unsupported content exactly as AHS row 4, **no "See the steps" link** (`a[href$="help/install/"]` count 0) in any phone context; Later (and Continue after Turn On) → My Home (or `next` when the pin was opened with one). Turn On still makes one `jc_push_subscribe` + one `jc_push_prefs_set` with every member kind. A reload after step 4 never shows it again; changing an existing pin never shows it. | `sgn-signup.spec.js` + the moved `ahs-signup.spec.js` (now driving claim → pin → step 4): iPhone Safari, iPhone Home Screen app, Android Chrome (Turn On calls), desktop, Firefox Android, no push API, blocked, failed status read; link count 0 in each; Later → My Home; reload → no `#loop`; pin change on a pinned home → no `#loop` || PASS: `ahs-signup.spec.js` 14/14 (link count 0 in every phone context, Later/Continue → My Home, reload → no `#loop`) + `sgn-signup.spec.js` row 2 (pin change → no `#loop`) |
| 3 | **Step 4 skip rule, and the counter never promises a step that won't come.** Step 4 is skipped only when this device already gets this account's notifications (`this_device` and permission granted) or the server has no push key; the home page reads `jc_push_status` **before** drawing the first onboarding screen (Your Home, Pin, or the invite question), so then Your Home says "Step 2 of 3", Pin "Step 3 of 3" and the pin save goes straight to My Home. A failed status read shows step 4 (no Turn On) and counts 4. | `sgn-signup.spec.js`: device already on → claim "Step 2 of 3", pin "Step 3 of 3", no `#loop` after the pin; no key → same; status read 500 → "Step 2 of 4" … step 4 shown without `#loopOn` || PASS: `sgn-signup.spec.js` row 3 (already on → 2 of 3 / 3 of 3; no key → same; status 500 → 4 of 4 without Turn On; status read that never answers → 4 s cut-off, code review M1) |
| 4 | **Every entry follows the same order.** (a) Join retry (signed in, not a member, joins from the code screen) → Your Home "Step 2 of 4" → Pin → step 4. (b) An existing member with no home who signs in → Your Home "Step 2 of 4" → Pin → step 4. (c) An invitee: Create Your Account says "Step 1 of 3", "Join this home?" says "Step 2 of 3", a joined accept → step 4 "Step 3 of 3" → My Home → Household with the joined message; a declined invite → Your Home "Step 2 of 4". (d) An existing member signing in with a pinned home never sees a counter or step 4. | `sgn-signup.spec.js` one test per entry (a)–(d) || PASS: `sgn-signup.spec.js` row 4a, 4b, 4c (accept + Not Now), 4d |
| 5 | **Create Your Account form copy (EN + AR).** Labels "Email*", "Password (8+ characters)*", "Your name*" (the * in an `aria-hidden` span, the input keeps `required`); no name explanation (`#dnameHelp` count 0, text "Required, so admins" absent); one `*Required` line as the last line of the form; the box reads "I have read the Privacy Policy and agree to the Terms of Use" with both names links (`../legal/privacy/`, `../legal/terms/`). AR: "البريد الإلكتروني*" etc., "*مطلوب", "قرأت سياسة الخصوصية وأوافق على شروط الاستخدام". The SN-2 name screen loses the same explanation and gets the same * + "*Required". | `sgn-signup.spec.js` text asserts EN + AR; updated `cns-consent.spec.js` JOIN_TEXT / AR text; `account.spec.js` name-help asserts changed to "absent" || PASS: `sgn-signup.spec.js` row 5 EN + AR; `cns-consent.spec.js` and `account.spec.js` updated and passing |
| 6 | **Unticked error is short and sits under the box.** Create Account with the box unticked → "Please tick the box to continue." (AR "يرجى وضع علامة في المربع للمتابعة.") in `#msg`, which comes after `label.check` in the form; no sign-up call. The same wording for the Your Home / invite box (one error voice). | `sgn-signup.spec.js`: text EN + AR + DOM order (`#msg` follows `#cnsJoin`'s label); updated `cns-consent.spec.js` JOIN_ERR / HOME_ERR (no `auth/v1/signup` call stays asserted there) || PASS: `sgn-signup.spec.js` row 6 EN + AR (DOM order, no `signup` call); `cns-consent.spec.js` JOIN_ERR / HOME_ERR |
| 7 | **Your Home box copy (EN + AR).** "My home will show on the community map" / "سيظهر منزلي على خريطة المجتمع", on the claim screen and the invite question; recorded as today (`home_location`) before the claim / accept. | updated `cns-consent.spec.js` HOME_TEXT / HOME_TEXT_AR (claim EN + AR; invite EN, and "SGN row 7: Arabic invite question: the map box text"); `cgt-gate.spec.js` call order unchanged and passing || PASS: `cns-consent.spec.js` HOME_TEXT EN + AR (claim + invite); `cgt-gate.spec.js` passing |
| 8 | **Looks right on a phone, EN + AR.** Screens at iPhone 13 size, EN and AR, of the four steps + the unticked error: counters under the `h1` like today's claim line (`p.sub`), asterisks next to the label text, "*Required" under the button, nothing touches (12px), RTL mirrored. | Screenshots in `docs/qa/sgn/` (`step1-account`, `step1-error`, `step2-home`, `step3-pin`, `step4-loop`, each `-en` / `-ar`), looked at; `button-case.spec.js`, `a11y.spec.js` pass || PASS: 12 screenshots in `docs/qa/sgn/` looked at (first round showed the star on its own line; fixed and reshot); `button-case.spec.js`, `a11y.spec.js` pass |
| 9 | **Nothing else breaks; lane rules kept.** Sign-in, join retry, wrong code, elsewhere, name screen, CNS/CGT order and banner, claim / edit / pin / invite, My Home, metrics, strings parity pass; protected files only gain lines (new `sgn_*` keys in `strings.js`) except the shared change S1 that Zeeshan approved (the six `claim_step`, `pin_step`, `join_name_help` lines, EN + AR, removed at integration from `docs/plans/SGN-shared-changes.patch`); no change to `commons/assets/install.js` or `commons/assets/strings/ahs.js`; `commons/help/**` changes only as row 10 says (Getting started). | `account.spec.js`, `home.spec.js`, `ahs-signup.spec.js`, `ahs-foryou.spec.js`, `cns-consent.spec.js`, `cgt-gate.spec.js`, `metrics.spec.js`, `push.spec.js`, `strings-parity.spec.js`, `button-case.spec.js`, `a11y.spec.js` (Chromium mobile); `git diff --stat origin/main -- commons/assets/install.js commons/assets/strings/ahs.js` empty; `git diff origin/main -- commons/assets/strings.js` = the 8 `sgn_*` lines added + the 6 S1 lines removed, nothing else; `git diff --stat origin/main -- commons/help` = `content-start.js` only || PASS: the 12 listed specs 240/240 after the review fixes; full suite 1451 passed (Chromium mobile, after rebase on bad5c10); protected-file diff vs origin/main: 0 removed lines, only the two SGN blocks in `strings.js`; HLB files diff empty; `git apply --check` OK |
| 10 | **Help pages follow the change (EN + AR).** Help → Getting started: Create your account no longer says Stay in the loop comes next; Pin your home quotes the new box ("My home will show on the community map" / «سيظهر منزلي على خريطة المجتمع») and ends with Stay in the loop as the last, optional step; no "neighbours see your home's location". | `sgn-signup.spec.js` "SGN: Help → Getting started follows the new order" (en, ar), Chromium + WebKit: Stay in the loop is in Pin your home, is its last top-level item and is called optional; fails on main's Help text and on the order with "To move the pin later" last | Pass |
| 11 | **Step 4 has its own ? (EN + AR).** On My Home's Stay in the loop, the ? and the footer Help go to Notifications → Turn on (`notifications/#turn-on`), not the My Home section. | `ahs-signup.spec.js` "HLF: the ? on Stay in the loop lands on its Help section" (helpLands, EN + AR), Chromium + WebKit; fails without the `home.js` helpKey change | Pass |

Re-agreed 2026-12-20 (self): #8: the same screenshots can now be re-taken by anyone with `tests/e2e/specs/sgn-screens.spec.js` (writes the ten pictures to its test output folder and fails if a screen scrolls sideways); the committed copies in `docs/qa/sgn/` come from that spec. Check unchanged.
Re-agreed 2026-12-20 (self): #9: the list of string keys to remove no longer names `ahs_see_steps`, because `commons/assets/install.js:85` still uses it (removing it would break the install steps). Every other key and every other part of the check is unchanged.
Re-agreed 2026-12-20 (Zeeshan): #1, #8: the pin counter reads "Step 3 of 4 — your home on the map" (AR «… — منزلك على الخريطة»), not "so neighbors can find you": Zeeshan 2026-12-20, "when we say a neighbor's home, we imply a name... scan the site and ensure anywhere you think it could imply or seem like it, then we need to change it".
Re-agreed 2026-12-20 (Zeeshan): #10: new row, Zeeshan 2026-12-20: "any changes edits i'm asking for, you have to make it a rule to check the help files and see what needs to be edited -- ALWAYS".
Re-agreed 2026-12-20 (Zeeshan): #11: new row, Zeeshan 2026-12-20: "we need to be consistent where the \"?\" shows up... so if its not someplace where it should be then put it there" (HLF #136 merged before this PR; step 4 moved to My Home here).
Re-agreed 2026-12-20 (Zeeshan): #9: the lane rule becomes the integration rule: S1 applied as Zeeshan approved ("yes you may remove claim_step, pin_step and join_name_help"); Help changed only per row 10 ("check the help files and see what needs to be edited -- ALWAYS"); install.js / ahs.js still untouched, proven by diff.
Re-agreed 2026-12-20 (self): #7, #10: proofs added after evaluator round 2 (Arabic invite box; loop step last and optional). Tighter.

## Decisions

- Decided (Claude): **the code screen ("Join Your Community") is not counted.** It is the community's gate before
  sign-up, not one of the four steps Zeeshan named; Step 1 is Create Your Account.
- Decided (Claude): **step 4 lives on the My Home page now** (moved from `account/account.js` to `home/home.js`, same
  view, same ids `#loop`, `#loopWhy`, `#loopState`, `#loopOn`, `#loopLater`, `#loopNext`), shown right after the
  **first** pin save of a home (the pin had no `pin_set_at`), or after an invite accept that joined a household for
  someone who had no home. "Shown once" = page memory, as AHS decided: no storage, no server field. A person who
  leaves their home and claims again sees it again unless this device is already on (it is the end of a claim).
- Decided (Claude): **skip rule = AHS's two cases, decided before the counter is drawn** (row 3). A brand-new account
  can never be in the "already on" case (`jc_push_status.this_device` needs the account's own subscription), so the
  "Step 1 of 4" on Create Your Account, said before the account exists, is true whenever the server has its push key
  (live and e2e have it since WP-a). If the server ever lost its key, Step 1 would say "of 4" and the next screens "of
  3": accepted (server misconfiguration only; the home page screens are always right).
- Decided (Claude): **Later / Continue on step 4 → My Home** (where the first pin save lands today), or `next` when the
  pin was opened with one (an event's sign-up); for an invitee → My Home → Household with the "joined" message.
- Decided (Claude): **invitees count 3 steps** (Create Your Account → Join this home? → Stay in the loop): their "home"
  step is the invite question; the account page knows from `next=…?invite=`.
- Decided (Claude): **"See the steps" is removed from every state of step 4**, including the "open in Chrome / Safari
  first" state, where that line already says what to do. The link stays on My Home → Notifications and the For You
  card (not part of this feedback). `install.js` is untouched (HLB lane); step 4 just stops calling
  `jcInstallLinkHtml`.
- Decided (Claude): **the Your Home / invite box's error gets the same short wording** ("Please tick the box to
  continue."): Zeeshan called the sign-up box's error "too wordy and not professional"; the home one was written the
  same way, so one voice for both.
- Decided (Claude): **the tick box itself is not starred.** His answer named the fields (email, password, name); the
  box has its own error.
- Decided (Claude): **the SN-2 name screen** (a member who still owes a name) loses the same explanation and is
  marked the same way (* + "*Required"): "remove … entirely".
- Decided (Claude): **the error line moves under the box** on Create Your Account (the box goes before `#msg`, as on
  the code screen, Your Home and the invite question); the EMAIL_TAKEN Sign In button stays right under the message.
- Decided (Claude): **new keys go in an SGN block in `strings.js`** (`sgn_step`, `sgn_step_claim`, `sgn_step_pin`,
  `sgn_required`), not a new pack: a new pack must be loaded by every page, including `commons/help/**` (HLB lane).
  The old `claim_step` / `pin_step` / `join_name_help` lines are left in place unused; their removal is a shared
  change. `cns.js` is not protected, so its four strings are edited in place.
- The iPhone install list inside step 4 still numbers its own lines "Step 1 / 2 / 3" (`install.js`, `ahs.js`, HLB
  lane). Under a "Step 4 of 4" counter that may read oddly; proposed in `SGN-shared-changes.md`, not changed here.

## Prior Art (Step 1b)

| Building block | Existing version | Decision |
|---|---|---|
| Step counter | `p.sub` under the `h1` with `claim_step` / `pin_step` ("Step 2 of 3 — …", `home/home.js`) | REUSE the look; text from one `sgn_step*` set with `{n}` / `{t}` |
| Required tick box | `jcConsentBoxHtml(kind, root, checked)` (`assets/api.js`, `label.check.cns`) | REUSE unchanged (copy only, `strings/cns.js`) |
| Error under a field | `jcMsgBox()` + `jcShowErr(code)` (`assets/api.js`), box-before-msg order as on the code screen / claim | REUSE |
| Field + help | `label` + `p.help` (design §Forms) | REUSE (`p.help#reqNote` for "*Required") |
| Stay in the loop step | `VIEWS.loop`, `loopOrNext`, `doLoopOn` (`account/account.js`, AHS) | MOVE to `home/home.js` (its only caller now) |
| Push status / Turn On | `jcPushStatus`, `jcPushState`, `jcPushTurnOnFirst`, `jcPushKindList` (`assets/push.js`) | REUSE |
| Install steps | `jcInstallStepsHtml`, `jcInstallWaHtml`, `jcInstallPlatform`, `jcInstallWire`, `jcInstallOnChange` (`assets/install.js`) | REUSE (minus `jcInstallLinkHtml`) |

## Screens to match

| New / changed screen | Existing screen it must look like | MATCH / DEPART |
|---|---|---|
| Create Your Account (counter, *, *Required, box, error) | Create Your Account today | MATCH (copy and order only) |
| Your Home / Pin Your Home counters | today's `claim_step` / `pin_step` lines | MATCH |
| Stay in the loop on My Home | Stay in the loop on the account page today (AHS `docs/qa/ahs/`) | MATCH (minus the link, plus the counter) |

## Premortem

| # | Mode | Exposed? | Mitigation |
|---|---|---|---|
| 1 | Counter lies | Yes: the account page can't ask the server before the account exists | Row 3 decision; home page decides before drawing; tests for already-on / no-key / failed read |
| 2 | Step 4 lost for someone | A new person who closes the tab after the pin and never returns | Same as AHS Later: the For You card stays until notifications are on |
| 3 | Extra read slows the claim | One `jc_push_status` read, in parallel with the config read, only when onboarding | Done in parallel; a failed read never blocks the claim |
| 4 | Lane collision | `strings.js` protected; HLB edits `install.js` / `ahs.js` / `help/**` | SGN blocks only; untouched files checked in row 9 |
| 5 | Invite path regresses | The accept now passes through step 4 | Row 4(c) asserts the household tab + joined message after step 4 |
Accepted 2026-12-20 (Zeeshan): #9 re-agreement: "Yes accept keeping ahs_see_steps".
