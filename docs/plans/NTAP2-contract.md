# NTAP2: a tapped notification opens its page on an iPhone with Commons still open: contract
Status: agreed 2026-12-26 (Claude; intent check)
Plan: "/plan-change in session, 2026-12-26". NTAP's check on the live app failed. Zeeshan: "It stays on the homepage... tested it twice", and again after turning notifications off and on: "It stayed on homepage".

Cause: with Commons open in the background, iPhone brings it forward and nothing the background program (`sw.js`) asks for afterwards happens. The logs show no page load after the tap. His phone runs a recent iOS (Safari 27.2 in the logs).
Change: Apple's own format (Declarative Web Push, iOS 18.4 and later) puts the link in the notification, and iPhone opens it itself. Only the sender changes. First for Send Me a Test alone, tried on his iPhone; then for every notification.

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | Step 1, Send Me a Test only: on Zeeshan's iPhone, on commons.ae, with Commons left open in the background on the homepage, tapping it within 2 minutes of sending opens My Home. The same with Commons fully closed | Zeeshan's check, before step 2; the logs show the send time and My Home loading after the tap. Open in the background: sent 22:34:03, loaded 22:34:13 (2026-12-26). Fully closed: sent 04:17:03, loaded 04:17:08 (2026-12-27), "Test successful" | Pass |
| 2 | Step 2: every notification kind carries its own link this way to iPhones, EN and AR, with the same words and the same link as today | `tests/push/push.test.mjs`: each kind, exact content. Ran: 15 of 15 | Pass |
| 3 | An older iPhone, Android and computers get what they get today: the four fields `sw.js` reads are unchanged, and only Apple's push service gets the new part | `tests/push/push.test.mjs`; `sw.spec.js` shows the new message as before. Ran: both, 2026-12-27 | Pass |
| 4 | Nothing new about residents is in a notification: the new part repeats the same title, text and link | `tests/push/push.test.mjs`: exact content. Ran: 15 of 15 | Pass |
| 5 | Before the merge: on Zeeshan's iPhone, a missing-pet notification, tapped within 2 minutes with Commons left open in the background on the homepage, opens that pet's page | Zeeshan's check, with the step 2 sender live. Sent 11:52:04 Dubai time (2026-12-27), sample cat Mishmish in e2e: "it opened Mishmish's page" | Pass |
| 6 | Something half typed is kept: with text typed in a form and not saved, tapping a notification on his iPhone doesn't lose it without asking. If iPhone does open the page over it, step 2 goes ahead only if Zeeshan, told exactly that, says yes, and Help stops promising that Commons asks first | Zeeshan's check in step 1, before step 2. Done 2026-12-27: his typed feedback was lost; told exactly what is lost, he said "accepting the catch"; Help changed, EN and AR | Pass |
| 7 | Already on the notification's page: tapping loads it again, so it never shows old news. On his iPhone: with My Home left open, the test notification loads My Home again | Zeeshan's check in step 1; the logs show the load. Sent 04:05:05, My Home loaded again 04:05:12 (2026-12-27); asked whether Commons was swiped away or left open: "I left commons" | Pass |

## Screens to match
No screen changes.

Help pages: Notifications, only if row 6 ends that way (EN and AR).
Privacy: nothing new is kept or sent. Database: none. Cost: none.

Decided (Claude): this replaces NTAP's fallback idea (the page asking for the last tapped link when it comes back), because it doesn't depend on the background program that failed.
Decided (Claude): step 1 goes live from the branch, before the merge: it changes only the test notification a person sends to their own phone, and only a real iPhone can prove it. Going back is deploying the previous sender again.
Decided (Claude): Apple's push service only. Other browsers don't read the format.

Not in this plan: notifications that didn't appear after turning them off and on. Tracked separately; not closed by this.

## Main risks
| Risk | Answer |
|---|---|
| Apple doesn't say what happens when the app is already open | Row 1, before anything else changes |
| iPhone opens the page over something half typed | Row 6: his answer is needed before step 2 |
| iPhone refuses the new message and shows nothing | Row 1 shows it at once; only the test is affected |
