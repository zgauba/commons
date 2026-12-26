# NTAP — a tapped notification opens its page when Commons is already open: contract
Status: agreed 2026-12-26 (Claude; intent check)
Plan: "/plan-change in session, 2026-12-26", from Zeeshan's phone check of NTF-a: "I got the notification but when I clicked it, it opened commons but stayed on homepage"

Cause: with Commons open in the background, iPhone brought it forward but ignored the worker's instruction to change page (`focus()` then `navigate()` in `commons/sw.js`); the live logs show no page load after the tap. WebKit bugs 263687 and 252544 describe the same calls failing there.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | With a Commons window open, a tap asks that page to go to the notification's page before anything else is tried; the page goes there itself, in one step (Back returns to where the person was). An automatic update that is waiting can't cancel it. A message that reaches the page more than 30 seconds after the tap is ignored, so nobody is moved out of the blue | `sw.spec.js`: message first, no second navigation when the page answers; the real worker with a real page in Chromium. `update.spec.js`: goes to the page, and Back returns; a waiting update; 30 seconds exactly and just over | Pass |
| 2 | One failing step never stops the next: focus refused, the page not answering within half a second, navigate refused or doing nothing. The last resort is opening the page in a new window. Focus refused always goes to a new window, even when the page answered, because nobody would see that page. With no Commons window open, the page opens as before | `sw.spec.js`: one test per case | Pass |
| 3 | Something half done is kept: with typed text, the pin map, an open organizer form or an open dropdown, the page stays and a banner says "Tap to open your notification. Anything unsaved here will be lost." (EN and AR). The newest notification wins, and an automatic update never reloads the page from under the banner | `update.spec.js`: half-typed form, EN and AR; pin map or organizer form; dropdown; update under the banner | Pass |
| 4 | Only a page of Commons itself can be opened: another site, `javascript:`, `data:` or a broken link moves nothing | `sw.spec.js` and `update.spec.js` refusal tests | Pass |
| 5 | Already on that page: it loads again, so "has been found" never sits on a page still saying "missing", and adds no step to Back. The 30 seconds and the waiting update of row 1 hold here too | `update.spec.js`: already there | Pass |
| 6 | The worker still caches nothing, has no fetch listener and only its two listeners, and a new version of it takes over at once. Pages still update themselves after a deploy, and still wait for a half-typed form | `sw.spec.js` source checks and take-over test; `update.spec.js` deploy tests, unchanged | Pass |
| 7 | On Zeeshan's iPhone, in the branch's preview saved to the Home Screen as its own app, with the app left open in the background on the Commons homepage, tapping Send Me a Test opens My Home | Zeeshan's check before merge | Pass: Zeeshan, 2026-12-26, "it works" (preview built from `2279a39`) |
| 8 | Post-merge: the same on commons.ae | Zeeshan's check | |

## Screens to match
| New | Must look like | |
|---|---|---|
| Banner for something half done | The "A new version of Commons is ready" banner | MATCH (same code) |

Help pages: Notifications says a tap opens the item, and now also what happens in the middle of something (EN and AR).
Privacy: nothing new is kept or sent. Database: none. Cost: none.

Decided (Claude): the page answers the worker, and the worker calls `navigate()` only when there is no answer: one navigation instead of two, and a half-typed form isn't thrown away by the worker.
Decided (Claude): a page the phone has frozen can't answer in time. The worker then tries `navigate()` as before, and the message is still waiting for the page when it wakes, if iPhone keeps it. One that arrives while the page is loading is delivered once the page listens.
Decided (Claude): known limit: if a page takes longer than half a second to answer, on Android or a computer, the browser's own navigation may still replace a half-typed form, as it does today.
Decided (Claude): input that isn't typed text (ticked boxes, picked photos) isn't noticed, the same limit automatic updates already have. The banner stays until it is tapped.
Decided (Claude): if focus is refused and a new window is refused too, a page that didn't answer is still moved, so it is right when the person next looks at it.
Decided (Claude): a text field that is only focused, with nothing typed, doesn't hold a tap back (it still holds back an automatic update).
Decided (Claude): `self.skipWaiting()`: the worker keeps no cache, so taking over at once can't mix versions; without it, an app that is never fully closed keeps the old worker.
Decided (Claude): known limit: when the browser refuses to bring Commons forward, the notification opens in a new window at once. On a computer that can leave two windows on the same page; on an iPhone it might replace a page with something half-typed.

## Main risks
| Risk | Answer |
|---|---|
| iPhone also drops the message | Only a real iPhone shows it: row 7. Next step then: the page asks the worker for the last tapped link when it comes back into view |
| The first tap after this goes live still uses the old worker or an old page | Open Commons once after the deploy before the check |
