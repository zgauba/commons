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
| Frontend: shared request form | **Consumed** (FBR builds it); EVL adds the event fields | today's form: `commons/home/home.js` `wireFeedback` (640–690), `jc_feedback_send(p_kind, p_body, p_page)` |
| Frontend: Organizer Tools | **Yes, two lines** on FBR's request card (kind, "Wants to organize") | `commons/admin/views.js` 355–380 (`VIEWS.feedback`, owner inbox today), `admin/core.js` `TEMPLATES` 189–234 |
| Frontend: strings | **Yes**: new pack `commons/assets/strings/evl.js`; reuses `tpl_<id>` names from `strings/events.js` | `grep tpl_ commons/assets/strings/events.js` |
| Frontend: Help | **Yes**: `commons/help/content-sections.js` "events" → "list"; `content-organizers.js` events | read `content-sections.js` 1–75 |
| Database / API | **Not by EVL** (FBR's DB part carries kind + volunteer) | `supabase/commons/migrations/20261105090000_t5_3_feedback.sql` (kind check `idea/problem/other`, no detail columns) |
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
| Request form, reasons, contact choice, storage | FBR lane (shared feedback form) | REUSE (consume, see interface below) |
| Kind question in the form | Choice pills (design.md "Choosing a control for a choice": 7 options → dropdown or pills per its rule) | REUSE whichever control design.md's rule picks for 7 options |
| Volunteer yes/no | Choice pills with `aria-pressed` (today's feedback kind buttons, `home.js` `[data-fbkind]`) | REUSE |
| Past Events fold | `details.more` › `summary` (design.md "Tap-to-open line", `app.css` line 58) | REUSE |
| Past cards | `events.js` `row(e)` archived branch | REUSE unchanged |
| Organizer request card lines | FBR's request card in Organizer Tools | REUSE, add two lines |
| Error / sent message | `showErr` / `showOk` message line (design.md "Message line") | REUSE |

**Screens to match**
| New / changed screen | Existing screen it must look like | MATCH / DEPART |
|---|---|---|
| Events list with Kinds of Events + button + Past Events line | Mockup B (`B-en.png`, `B-ar.png`, `B-ar-past-open.png`) | MATCH (only difference: the button Zeeshan asked for in place of B's link) |
| Commons home "What You Can Do Here" (now via the shared piece) | itself on `main` | MATCH (before / after screenshots) |
| Request form, event variant | FBR's shared form (not built yet); today's My Home → Ideas & Feedback | MATCH |
| Organizer request card | FBR's request card | MATCH |

## Step 2 — impact map
| Change | Behaviour | Other consumers | What could break | Assumption → how verified |
|---|---|---|---|---|
| Kinds box + button in `VIEWS.list` | new section after upcoming | none: list view only | layout under "Nothing planned"; focus keep on redraw (`jcFocusKeep`) | redraw on language switch keeps the page usable → `evl.spec.js` |
| Past → `details` | past cards hidden until opened | `events.spec.js`, `events-audit.spec.js` assert `h2.group` "Past" | those specs (updated in the PR); a just-ended event on event night is one tap further | ended-first order kept → row 5 |
| Kind / volunteer fields in FBR's form | event-request variant only | every other FBR entry point (Bookings, Community, Cats, Help, My Home) | fields leaking into other reasons | `evl.spec.js` opens My Home's form: no kind / volunteer fields |
| Two lines on the organizer card | organizers see kind + volunteer | owner inbox (FBR) | owner view gets them too (fine) | stub with both personas |
| `ev_past` unused | — | none (grep: only `events.js:270`) | none | shared change S2 |

## Step 3 — regression surface
- Events list: upcoming soonest first; whole card opens; Sign Up only when open + not in + not full; Admin badge for
  organizers and the event's own admins; Coming soon badge; one-place "at <place> · N households coming" / Full.
- Past cards: ended-but-not-closed first, "N homes in · you took part", "See the numbers ›", opens the numbers page.
- My Home → Ideas & Feedback still sends idea / problem / other with no event fields.
- Events **?** opens Help → Events; footer Ideas & Feedback link unchanged.
- Events module off → the off screen.

## FBR interface EVL assumes (dependency: EVL builds after FBR's DB part merges)
Names are placeholders until FBR's contract lands; EVL maps them at build, the contract rows don't change.
1. **Reason** `event_request` in FBR's one reason list (label "Request an event" / AR twin).
2. **Send**: FBR's send RPC (a new or follow-up RPC: `jc_feedback_send(text, text, text)` keeps its live signature)
   accepts, for `event_request` only, `event_kind` ∈ {`halloween`, `haq_al_laila`, `gathering`, `market`, `yard_sale`,
   `holiday_lights`, `other`} and `volunteer` boolean, both required for that reason and rejected (null) for others;
   plus FBR's contact choice (email = account email, nothing stored; WhatsApp = typed number on that row only).
   Stored on the request row, deleted with it (same retention as feedback).
3. **Who reads**: `event_request` rows readable by members of the same community with admin scope `events` or
   `community`, and by the platform owner; FBR's list RPC returns `event_kind`, `volunteer` and the contact way (the account email when email was chosen, the typed WhatsApp number when WhatsApp was chosen) per item, to those readers only. Security
   definer, pinned `search_path`, RLS on with zero policies, as every `jc_` table.
4. **Opener**: one client function callable from any module page, e.g. `jcFeedbackOpen({ reason: "event_request",
   event_kind: "<id>|other" | null, page: "events" })`, that opens the one form with the reason (and kind) preset and
   keeps typed text across a language switch. If FBR ships a URL instead (e.g. `home/?tab=account&fb=event_request&kind=market#feedback`),
   EVL links to it.
5. **Volunteer → contact**: FBR's form lets a reason require a contact way (EVL turns it on when volunteer = yes).
6. **No access by itself**: reading or sending a request creates no admin role, code or grant.

If 2 or 3 is missing from FBR's final design: FBR adds it (preferred, same table), or EVL writes a follow-up RPC + columns
in its own migration (rehearsed only; reserved version in `PARALLEL-lanes.md`).

## Step 4 — proposal
- On the Events list, after upcoming events: `h2.group` "Kinds of Events" + the shared explainer box (tappable variant) of
  the six kinds (events dot icon, name from `tpl_<id>`, line from `evl_kind_<id>`, end arrow), then `.btn.ghost` "Request an Event". A row tap → the opener with that kind;
  the button → the opener with no kind.
- Past events: `details.more` › `summary` "Past Events (n)" › the existing `ul.evlist` of past cards.
- In FBR's form, the `event_request` variant: "Which kind?" (six + Something else) and the volunteer question; Yes →
  contact required + "The organizers will contact you to follow up."
- Organizer request card: kind name + "Wants to organize: Yes / No".
- Help: Events → "The events list" bullets; For Organizers → Events requests bullet (EN + AR).
- **Cost:** none (no paid layer; one extra RPC call only when someone sends a request).
- **Diff budget:** app ~170 lines (events.js ~70, evl.js ~60 EN+AR, form fields ~25, organizer card ~10, help ~20) +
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
| 4 | Contract drift | Yes: FBR's names differ from the assumed interface | Build starts after FBR's DB part merges; first build step maps names from FBR's contract; contract rows are name-free |
| 5 | Race / ordering | Low: double-tap Send | Send button busy while sending (today's `busy()` pattern); row 3 counts exactly 1 call |
| 6 | Auth / RLS | Yes: event requests readable by more than organizers, or a "Yes" granting access | Row 4 (server slice: member and other-community organizer refused; no admin-role row on send) |
| 7 | Rollback | Git revert of the EVL PR restores today's list; requests already sent stay in FBR's table with their kind / volunteer | — |
| 8 | Visual drift | Yes: new section on an existing screen, and the home page's box now drawn by a shared piece | Row 7 side-by-side vs mockup B and home before / after; only shared pieces (promoted explainer, `.btn.ghost`, `details.more`, `h2.group`) |
| + | Users notice it behaves differently | Past events now one tap away; on event night a just-ended event is inside the fold | Count in the label; ended-first order kept; Help says where past events are |
| + | Volunteer unreachable | "Yes" with no contact way → organizers can't follow up | Yes requires a contact way (row 3) |

**Top 3 risks:** (1) FBR's interface lands without kind / volunteer storage or organizer read access, leaving EVL's
rows 3–4 unprovable; (2) the kinds list drifts from the organizer templates; (3) past events (incl. a just-ended event on
event night) become harder to find.

## Files the build touches (and other lanes that may too)
| File | EVL change | Also touched by |
|---|---|---|
| `commons/events/events.js`, `events/events.css` | kinds box, button, Past fold | — (FBR must not add the button here) |
| `commons/assets/strings/evl.js` (new) + every page's `index.html` (one `<script>` line) | new keys | NTB, FBR, CMP each add their own pack line to every `index.html` |
| FBR's form file (today `commons/home/home.js` `wireFeedback`; FBR may move it to a shared `assets/*.js`) | event fields | **FBR** (owns it); APP moves Ideas & Feedback within My Home |
| Organizer Tools request card (`commons/admin/views.js` or FBR's new view) | two lines | **FBR**; CMP (places admin in Organizer Tools) |
| `commons/assets/home.css` | delete the `.explain` rules (moved to `app.css`) | **NTB** (edits `home.css`) |
| `commons/assets/app.css` (protected) | EVL marker block: explainer CSS + tappable variant | NTB, FBR, CMP blocks |
| `commons/assets/blocks.js` | new `jcExplainHtml` | — |
| `commons/assets/landing.js` (protected) | none on branch; S4 switches `explainHtml` to `jcExplainHtml` at integration | NTB (For You card) |
| `docs/design.md` | explainer entry → Shared | any lane adding a design entry |
| `commons/help/content-sections.js` (events), `content-organizers.js` (events) | bullets | **FBR** (Help "Ask Us", organizer requests), **CMP** (The Community section), HLF |
| `tests/e2e/specs/stub.js`, `backends.js` (protected) | EVL marker blocks | NTB, FBR, CMP |
| `tests/e2e/specs/events.spec.js`, `events-audit.spec.js` | Past assertions open the fold first | — |
| `commons/assets/strings/events.js` (protected) | none on branch; S2 deletes `ev_past` at integration | — |
