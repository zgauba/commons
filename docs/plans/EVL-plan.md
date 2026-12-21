# EVL — Events list: kinds of events, past events folded, Request an Event, volunteer to organize — plan

`/plan-change` 2026-12-20, planning lane (branch `plan/evl`, from `origin/main` ea84a89). Contract:
`docs/plans/EVL-contract.md`. Source: ROADMAP R7 "EVL" and FBR "Events, request an event". Mockup (layout B picked):
https://claude.ai/artifact/H2mMJBUvaaiQy5MobmWB3S.

## Step 0 — scope and manifest
- **Tier: cross-layer** (consumes a shared contract: FBR's request form, reasons and storage; touches Organizer Tools
  and Help). App only for EVL itself.
- **Manifest:** LAST VERIFIED 2026-12-20 (CGT apply, counts re-queried): fresh. EVL touches no `[live]` layer
  (no migration, no RPC of its own), so nothing re-queried.

## Step 1 — inventory
| Layer | Touched? | Check that ran |
|---|---|---|
| Frontend: Events list | **Yes**: `commons/events/events.js` `VIEWS.list` (lines ~214–276) builds live + "Past" (`h2.group` + `ul.evlist`) | read `events.js` 186–300 |
| Frontend: shared request form | **Consumed, not built**: FBR-b's `assets/feedback.js` `jcFeedbackOpen` (window, reason, kinds, volunteer question, contact) | `git show origin/plan/fbr:docs/plans/FBR-contract.md` ("The shared request interface") |
| Frontend: Organizer Tools | **Not touched by EVL**: FBR-b's Organizer Tools → Requests shows kind, organize answer, contact | FBR contract row 4 |
| Frontend: strings | **Yes**: new pack `commons/assets/strings/evl.js`; reuses `tpl_<id>` names from `strings/events.js` | `grep tpl_ commons/assets/strings/events.js` |
| Frontend: Help | **Yes**: `commons/help/content-sections.js` "events" → "list"; `content-organizers.js` events | read `content-sections.js` 1–75 |
| Database / API | **Not by EVL** (FBR-a's `jc_feedback_send_v2` stores `p_topic` + `p_volunteer`); EVL adds a test-only SQL check `s70_evl_requests` | FBR contract rows 2–3, draft migration `20261221100000_fbr_feedback_requests.sql` on `plan/fbr` |
| Auth & sessions | Not touched: Events already redirects signed-out / non-members (`events.js` boot, `jcState`) | read `events.js` 1055–1072 |
| Storage | Not touched: no files or photos | grep `storage` in `events.js`: none |
| Scheduled jobs / Edge Functions | Not touched: FBR decides whether event requests notify anyone | `grep -n feedback_notify supabase/commons/migrations/*.sql`: only T5.3's owner email |
| Hosting / CI | Not touched: no build step; `design-guard.yml`, `review-saved.yml`, `plan-followed.yml` apply as usual | `ls .github/workflows` |
| Secrets | Not touched | no new keys |

## Step 1b — prior art
Design doc read: `docs/design.md` (Group label, Settings rows, Tap-to-open line, Commons home explainer, Choice pills).

| Building block | Existing version | Decision |
|---|---|---|
| Section heading "Kinds of Events" | `h2.group` (design.md "Group label"; events list "Past") | REUSE |
| Kind rows (dot icon, bold name + line beside it, arrow, tappable) | Commons home "What You Can Do Here": `.explain` CSS in `assets/home.css` 95–104 (page-only), markup `landing.js` `explainHtml` 183–188; mockup B draws exactly these rows | EXTRACT (2nd use): CSS → `app.css` EVL block, `home.css` copy deleted; markup → `assets/blocks.js` `jcExplainHtml(rows, opts)` with a tappable variant (row = `button`, end arrow); `landing.js` switches to it via shared change S4. Considered and rejected: `jcSetRowHtml` settings rows (name above its line, no icon: not B's look, intent check FIX 2026-12-20) |
| Kind names EN/AR | `tpl_<id>` in `strings/events.js` (organizer template picker) | REUSE |
| Kind one-liners for residents | `tpl_<id>_help` is organizer wording ("Homes on a map: …") | NEW keys in `strings/evl.js` (mockup B wording) |
| Kind list / order | `admin/core.js` `TEMPLATES` (not loaded on Events); `events.js` `LOOK_MARKS` keys = the same six | REUSE `LOOK_MARKS` key order on the page; test pins it equal to `TEMPLATES` minus `blank` |
| Request an Event button | `.btn.ghost` (shared button) | REUSE |
| Request form, reasons, contact choice, volunteer question, storage | FBR's `jcFeedbackOpen` (FBR-b) | REUSE (consume, see interface below) |
| Kind question in the form | Choice pills (design.md "Choosing a control for a choice": 7 options → dropdown or pills per its rule) | REUSE whichever control design.md's rule picks for 7 options |
| Volunteer yes/no | Choice pills with `aria-pressed` (today's feedback kind buttons, `home.js` `[data-fbkind]`) | REUSE |
| Past Events fold | `details.more` › `summary` (design.md "Tap-to-open line", `app.css` line 58) | REUSE |
| Past cards | `events.js` `row(e)` archived branch | REUSE unchanged |
| Organizer request view | FBR's Organizer Tools → Requests | REUSE as-is (EVL adds nothing) |
| Error / sent message | `showErr` / `showOk` message line (design.md "Message line") | REUSE |

**Screens to match**
| New / changed screen | Existing screen it must look like | MATCH / DEPART |
|---|---|---|
| Events list with Kinds of Events + button + Past Events line | Mockup B (`B-en.png`, `B-ar.png`, `B-ar-past-open.png`) | MATCH (only difference: the button Zeeshan asked for in place of B's link) |
| Commons home "What You Can Do Here" (now via the shared piece) | itself on `main` | MATCH (before / after screenshots) |
| Request form, event variant | FBR's window (matches Events "Share to WhatsApp" window, FBR row 8) | MATCH (FBR's) |
| Organizer Tools → Requests | FBR's (matches the Ideas & Feedback inbox) | MATCH (FBR's) |

## Step 2 — impact map
| Change | Behaviour | Other consumers | What could break | Assumption → how verified |
|---|---|---|---|---|
| Kinds box + button in `VIEWS.list` | new section after upcoming | none: list view only | layout under "Nothing planned"; focus keep on redraw (`jcFocusKeep`) | redraw on language switch keeps the page usable → `evl.spec.js` |
| Past → `details` | past cards hidden until opened | `events.spec.js`, `events-audit.spec.js` assert `h2.group` "Past" | those specs (updated in the PR); a just-ended event on event night is one tap further | ended-first order kept → row 5 |
| Events list calls `jcFeedbackOpen` with topics | event-request window with kinds | every other FBR entry point | none from EVL (topics passed only from Events) | FBR row 5 covers the other entry points |
| (none: organizer view is FBR's) | — | — | — | — |
| `ev_past` unused | — | none (grep: only `events.js:270`) | none | shared change S2 |

## Step 3 — regression surface
- Events list: upcoming soonest first; whole card opens; Sign Up only when open + not in + not full; Admin badge for
  organizers and the event's own admins; Coming soon badge; one-place "at <place> · N households coming" / Full.
- Past cards: ended-but-not-closed first, "N homes in · you took part", "See the numbers ›", opens the numbers page.
- My Home → Ideas & Feedback still sends idea / problem / other with no event fields.
- Events **?** opens Help → Events; footer Ideas & Feedback link unchanged.
- Events module off → the off screen.

## FBR interface EVL consumes (dependency: EVL builds after FBR-b merges)
Source: `docs/plans/FBR-contract.md` (PR #153, "The shared request interface"); coordinator decision 2026-12-20.
1. **Front end** (FBR-b, `commons/assets/feedback.js`, loaded on `events/index.html` by FBR in an FBR block):
   `jcFeedbackOpen({ reason: "event_request", page: "events", topics: [{ key, label }, …], topic })`. EVL passes the six
   kinds as `topics` (keys `halloween`, `haq_al_laila`, `gathering`, `market`, `yard_sale`, `holiday_lights`; labels =
   `tpl_<key>` in the viewer's language) and `topic` = the tapped kind or nothing. FBR adds "Something Else" (`other`).
   Topic keys match `^[a-z0-9_]{1,40}$` (else `BAD_TOPIC`).
2. **The window and its rules are FBR's**: reason preset, kinds, "would you like to organize it?" Yes / No with no
   default and required, contact required on Yes ("Choose how the organizers can reach you."), typed text kept across
   close / reopen on the same page.
3. **Server** (FBR-a): `jc_feedback_send_v2(p_kind, p_body, p_page, p_contact, p_whatsapp, p_topic, p_volunteer)` →
   `{ok, area}`; refuses `VOLUNTEER_REQUIRED`, `CONTACT_REQUIRED`, `BAD_TOPIC`, `MODULE_OFF`. The area is fixed by the
   reason on the server (event_request → events; gate `jc_admin_has('events')`, so community admins too).
4. **Who reads**: Organizer Tools → Requests (`jc_feedback_area_list`, FBR-b) shows reason, home, text, page, kind,
   "Wants to organize it", contact as mailto / WhatsApp link; the platform owner's inbox shows the same.
5. **No access by itself**: a Yes creates no admin role or code (FBR Decided; EVL's `s70_evl_requests` pins it).

**Still to confirm with FBR (coordinator):** FBR's agreed contract (#153) doesn't yet state these EVL rows rely on:
- the kind is required when `topics` are given (error, nothing sent);
- the exact texts: "Would you like to run this event yourself (be the organizer)?", "Yes, I'd like to organize it",
  "No, just suggesting it", "The organizers will contact you to follow up.", "Choose how the organizers can reach you.",
  "Wants to organize it: Yes / No", "No contact given" (EN + AR twins);
- the form clears after a send (reopening shows it empty);
- server refusals `VOLUNTEER_REQUIRED`, `CONTACT_REQUIRED` with s69 cases.
Contract row 3 settles it either way: anything FBR's merged pieces lack when EVL builds, EVL adds before it ships (form
rules in EVL's block; a server refusal by a rehearsed EVL follow-up migration + `s70_evl_requests` cases).

## Step 4 — proposal
- On the Events list, after upcoming events: `h2.group` "Kinds of Events" + the shared explainer box (tappable variant) of
  the six kinds (events dot icon, name from `tpl_<id>`, line from `evl_kind_<id>`, end arrow), then `.btn.ghost` "Request an Event". A row tap → the opener with that kind;
  the button → the opener with no kind.
- Past events: `details.more` › `summary` "Past Events (n)" › the existing `ul.evlist` of past cards.
- FBR's window does the rest: kinds + Something Else, the volunteer question, contact required on Yes.
- Organizer Tools → Requests: FBR's, unchanged by EVL.
- Help: Events → "The events list" bullets (EVL's); the Organizers line about event requests on FBR's Requests help, added by EVL only if FBR-b's text lacks it (EN + AR).
- **Cost:** none (no paid layer; one extra RPC call only when someone sends a request).
- **Diff budget:** app ~150 lines (events.js ~70, evl.js ~60 EN+AR, help ~20) + shared explainer move +
  tests ~220. Over 200 with tests; not split: every part is one screen's flow and its proof.
- **Migration / re-seed / cache:** none from EVL. Pages are no-cache via `_headers`; `sw.js` caches no pages.
- **Markers needed (markers PR before the build):** EVL block in `tests/e2e/specs/stub.js` (default stubs for FBR's
  RPCs if FBR hasn't added them) and `backends.js` (an organizer persona's event requests); pack `strings/evl.js` loaded
  by every page after the newest pack; EVL block in `commons/assets/app.css` (the promoted explainer CSS + tappable variant).

## Step 5 — premortem (§0.5)
| # | Mode | Exposed? | Mitigation |
|---|---|---|---|
| 1 | Silent data corruption | Yes: a request saved without kind / volunteer, or with the wrong kind id | Row 3 asserts the exact payload; FBR's RPC rejects a missing / unknown kind for `event_request` (interface 2) |
| 2 | Silent zero-output | Yes: a request "sent" but no organizer ever sees it (routed only to the owner) | Row 4: organizer persona sees it in the UI + FBR's SQL slice proves organizer read access |
| 2b | Out-of-band drift | Yes: kinds list is a copy of the organizer templates (`admin/core.js`) | Row 1's "kinds = templates" test fails when a template is added without its kind row |
| 3 | Cost | No | — |
| 4 | Contract drift | Yes: FBR's names differ from the assumed interface | Names now taken from FBR's contract (#153); build starts after FBR-b merges and re-reads FBR's merged contract; contract rows are name-free |
| 5 | Race / ordering | Low: double-tap Send | Send button busy while sending (today's `busy()` pattern); row 3 counts exactly 1 call |
| 6 | Auth / RLS | Yes: event requests readable by more than organizers, or a "Yes" granting access | Row 4 (server slice: member and other-community organizer refused; no admin-role row on send) |
| 7 | Rollback | Git revert of the EVL PR restores today's list; requests already sent stay in FBR's table with their kind / volunteer | — |
| 8 | Visual drift | Yes: new section on an existing screen, and the home page's box now drawn by a shared piece | Row 7 side-by-side vs mockup B and home before / after; only shared pieces (promoted explainer, `.btn.ghost`, `details.more`, `h2.group`) |
| + | Users notice it behaves differently | Past events now one tap away; on event night a just-ended event is inside the fold | Count in the label; ended-first order kept; Help says where past events are |
| + | Volunteer unreachable | "Yes" with no contact way → organizers can't follow up | Yes requires a contact way (row 3) |

**Top 3 risks:** (1) FBR-b's merged form differs from its contract (e.g. a kind not required, or the volunteer rules
loosened), leaving EVL's rows 2–4 unprovable on FBR's pieces; (2) the kinds list drifts from the organizer templates; (3) past events (incl. a just-ended event on
event night) become harder to find.

## Files the build touches (and other lanes that may too)
| File | EVL change | Also touched by |
|---|---|---|
| `commons/events/events.js`, `events/events.css` | kinds box, button, Past fold | — (FBR does not edit `events.js`) |
| `commons/events/index.html` | `strings/evl.js` line | **FBR** (FBR block: `feedback.js`, `strings/fbr.js`, `blocks.js`) |
| `commons/assets/strings/evl.js` (new) + every page's `index.html` (one `<script>` line) | new keys | NTB, FBR, CMP each add their own pack line to every `index.html` |
| `commons/assets/home.css` | delete the `.explain` rules (moved to `app.css`) | **NTB** (edits `home.css`) |
| `commons/assets/app.css` (protected) | EVL marker block: explainer CSS + tappable variant | NTB, FBR, CMP blocks |
| `commons/assets/blocks.js` | new `jcExplainHtml` | — |
| `commons/assets/landing.js` (protected) | none on branch; S4 switches `explainHtml` to `jcExplainHtml` at integration | NTB (For You card) |
| `docs/design.md` | explainer entry → Shared | any lane adding a design entry |
| `commons/help/content-sections.js` (events), `content-organizers.js` (events) | bullets | **FBR** (Help "Ask Us", organizer requests), **CMP** (The Community section), HLF |
| `tests/e2e/specs/stub.js`, `backends.js` (protected) | EVL marker blocks | NTB, FBR, CMP |
| `tests/e2e/specs/events.spec.js`, `events-audit.spec.js` | Past assertions open the fold first | — |
| `commons/assets/strings/events.js` (protected) | none on branch; S2 deletes `ev_past` at integration | — |
