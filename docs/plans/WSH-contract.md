# WSH — contract
Status: agreed 2026-12-11 (Claude; intent check)
Plan: /plan-change in session, 2026-12-11 (ROADMAP build order step 5; "Email" rule 8: "Community-wide = never email … an organizer **Share to WhatsApp** button that pre-fills the announcement (EN + AR) for the community group")

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | On an event that hasn't ended, an organizer (events scope), a community admin (community scope) and an admin of that one event each see a **Share** button beside Admin on the event's title line; tapping it opens a window titled **Share to WhatsApp** that shows the message | e2e `events-share.spec.js` "organizers and event admins see Share …" (all three roles) | |
| 2 | The message is English, a blank line, then Arabic. Each part is the event title in that language (the English title when there is no Arabic one) · the date in that language, then one line that matches the event: sign-ups open → "Sign-ups are open on Commons: <link>"; coming soon → "Coming soon on Commons: <link>"; sign-ups closed → "Details on Commons: <link>" (Arabic: the same three lines in Arabic). The link is `<site>/events/?id=<event id>&tab=mine` while sign-ups are open, else `&tab=map` | e2e `events-share.spec.js` asserting the exact message for all three states | |
| 3 | **Send on WhatsApp** in that window links to `https://wa.me/?text=<the message, URL-encoded>`, opens in a new tab, with rel `noopener noreferrer` | e2e `events-share.spec.js` attribute checks | |
| 3b | When the community's configured WhatsApp link (`links.whatsapp`) is a WhatsApp group invite (`https://chat.whatsapp.com/<code>`, the same check Pets uses), the window also shows **Tell the Community Group**, first: it links to that group, opens in a new tab with rel `noopener noreferrer`, and tapping it copies the message and says "Message copied. Paste it into the group." (as Pets does). With no link, or a link that is not a group invite (e.g. `wa.me/<number>`), that button is absent and Send on WhatsApp remains | e2e `events-share.spec.js`: group link set → button href + rel + clipboard holds the message + the confirmation; `wa.me` link and no link → button count 0 | |
| 4 | A resident with no admin role sees no Share button on any event; nobody sees it on an ended or archived event | e2e `events-share.spec.js` (resident on a live event; organizer on an ended and on an archived event) | |
| 5 | Someone signed out, or signed in but not yet a member, who opens a shared event link is sent to sign in / join with `next=../events/?id=<id>&tab=<tab>` (mine or map, as in the link), so they land on that event afterwards, not on the Events list; the sign-in allow-list is unchanged and accepts it | e2e `events-share.spec.js` asserting both redirect URLs, plus a check that `jcSafeNext` returns that `next` unchanged | |
| 6 | Pets' and Cats' WhatsApp blocks work exactly as before after moving to one shared piece: every existing WhatsApp test in `pets.spec.js` and `cats-reports.spec.js` passes unedited; and Cats' message now sits in the same dashed box as Pets' (it had no box: the style lived only in Pets' CSS) | `pets.spec.js` + `cats-reports.spec.js` runs; a new assert that `#rpWaText` has a dashed border; side-by-side screenshots of the Cats thank-you screen before / after and the Pets share block before / after | |
| 7 | Visual: the event page with Share beside Admin, EN and AR at phone width, next to today's event page: the title is not cut off and the map still fits on the screen; the Share window next to the Map Labels window it copies | side-by-side screenshots (event page EN + AR before / after; Share window vs Map Labels window); `events.spec.js` "the whole map fits between the tabs and the tab bar" passes | |
| 8 | Regression: the Map Labels window on Events and on Cats still opens with the title "Map Labels" and a Close button (the shared window function gains a title option) | existing Events / Cats labels tests pass + a new assert on the Events window title | |

Decided (Claude): **The group button follows the existing config link** (row 3b). The config already holds `links.whatsapp`, which the Events page treats as "the community's WhatsApp group"; when it is a group invite the Share window gets Pets' copy-then-open-the-group button, as rule 8's prior art says. Send on WhatsApp (WhatsApp's own chat list) stays as the fallback for every case. Jubail's config has no link today (its `links` is `{}` since HCL), so organizers there get Send on WhatsApp until one is set.
Decided (Claude): **English and Arabic in one message** (rule 8 says "EN + AR"), so one send reaches both readers in a mixed group.
Decided (Claude): **Share sits on the title line beside Admin and opens a window**, so the map stays above the fold (Zee 2026-11-04 / 2026-11-07). Not in Organizer Tools: that file is in use by the parallel `#eventadmin=` lane today; a Share button there can follow.
Decided (Claude): **Event screens only.** Rule 8 also names news screens; no news screen exists yet (Commons home v2), so they get the shared piece when they are built.
Decided (Claude): **Not on ended or archived events** — nothing left to announce.
Decided (Claude): **The share block is promoted to shared (EXTRACT, design §10)** in this PR: its 3rd use. The CSS moves to `app.css`, the markup to `assets/blocks.js`; Pets and Cats switch to it with their element ids unchanged. This also fixes Cats' unstyled message box.
Decided (Claude): **Fix the signed-out deep link in the same PR** (row 5): without it a shared link opened signed out loses the event and lands on the Events list. Events page only; `api.js` (the allow-list) is not touched — it already accepts `../events/?id=<id>&tab=<tab>`.

## Prior art

| Building block | Existing version | Decision |
|---|---|---|
| WhatsApp message box + buttons | Pets `shareLinksHtml` / `wireShareLinks` (`pets/pets.js` ~489), Cats thank-you (`cats/report.js` ~173), `.wamsg` in `pets/pets.css` only | EXTRACT → `jcWaShareHtml` / `jcWaShareWire` (`assets/blocks.js`), `.wamsg` → `app.css` |
| `wa.me/?text=` link set as an attribute, never markup | Pets, Cats | REUSE (inside the shared piece) |
| Group link check + copy-then-open | `jcWaGroupOk` (`assets/api.js` ~175), Pets `wireShareLinks` | REUSE (inside the shared piece) |
| Window (sheet) with a title + Close | `jcKeySheet` (`assets/map.js` ~314), Events / Cats Map Labels | REUSE, with an optional title key (default stays "Map Labels") |
| Button beside the title | Admin `a.lang.adminbtn` in `.evtitle` (`events/events.js` ~273; design.md Page title) | REUSE the same class |
| Who counts as an organizer on the event | `canAdmin` (`events/events.js` ~266) | REUSE |
| Strings in a fixed language | `jcT` / `jcFmt` (`assets/strings.js` ~3428) | REUSE, with an optional language argument |
| Sign-in `next` for an event | `jcSafeNext` event + tab rule (`assets/api.js` ~266) | REUSE unchanged |

## Screens to match

| New / changed screen | Existing screen it must look like | MATCH / DEPART |
|---|---|---|
| Event page title line (organizer) | Today's event page with Admin (`events/events.js` detail) | MATCH: Share is a second button in the Admin style |
| Share to WhatsApp window | Map Labels window (`jcKeySheet`) holding the Pets share block | MATCH |
| Cats report thank-you screen | Pets share block | MATCH (gains Pets' dashed box) |
