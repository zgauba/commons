# HCR: help-copy review for the Events launch (2026-12-25)

Scope: Help pages and in-screen help for Events and the shared screens, English and Arabic, read against the code on
`main` at `49455d4`. **Findings only: no app or help file was changed.** Method: reading the code and the migrations in
the repo. No browser, no tests, no live database.

"At launch" means only Events is switched on (ROADMAP build order, step 9).

## Result

| Severity | Count | Meaning |
|---|---|---|
| wrong | 23 | the text says something the app doesn't do, names a control that isn't there, or is untrue at launch |
| missing | 14 | a step or limit the reader needs isn't there |
| unclear | 9 | true, but likely to mislead |

**Mechanical checks, all passed:** every `JC_HELP_PAGE` target and every `[[page#section]]` link exists; every
`{{key}}` in Help exists in both languages; Help sections, lists and links have the same shape in EN and AR; no string
is missing in either language, and the placeholders match.

**House style:** no bold-studded instruction paragraphs and no "no third parties" / "no ads" promises found in scope.

## Decisions for Zeeshan

| # | Question | Findings | Recommendation |
|---|---|---|---|
| D1 | "What You Can Do Here" on the Commons home tells residents to book, add pets and find a home while those sections are off. Show only the sections that are on? | HCR-08 | **Yes: list only sections that are on.** The tiles already say Coming Soon. Needs a small change in `landing.js` (protected). |
| D2 | The signed-out front page lists all seven sections as things you can do. Keep that at an Events-only launch? | HCR-08 | **Mark the ones that are off as Coming Soon**, or list only Events. It was built under the pre-launch rule "show everything that is built". |
| D3 | The shared privacy page and the name help mention pets, bookings, Marketplace and Cats, which are off. | HCR-42 | **Keep them.** They are true once a section is on; add one line that says so. |
| D4 | A sign-up's short typed answers are sent to every member's phone with the event, though no screen shows them (`jc_event_get` returns the whole `payload`; `events/events.js:843` leaves text answers out). Not a copy problem, but it decides what HCR-01 may promise. | HCR-01 | **Stop sending them to neighbours** in a small migration. Until then the copy must say neighbours see "your answers", which the Privacy Policy already does (`legal/content-privacy.js:123`). |

## Findings

How to read the table:
- **Protected** is per `docs/plans/PARALLEL-lanes.md`. "Yes" means the edit goes through a shared-changes file.
- Replacements use Help's own markup: `{{key}}` is an app label, `[[page#id]]` a link.
- Paths are under `commons/` unless they start with `supabase/`. Migrations are named by their file's date prefix.
- `start` = `help/content-start.js`, `org` = `help/content-organizers.js`, `sect` = `help/content-sections.js`.

### Wrong

| ID | Where | What it says | What the app does | Replacement | Protected |
|---|---|---|---|---|---|
| HCR-01 | `assets/strings/events.js:64` / `314` (`ev_note_help`); `sect:26` / `99`; `start:503-504` / `560-561` | Your note is seen by "everyone signed up". The privacy page doesn't say answers are visible. | Every member who opens the event gets the note and the answers, signed up or not (`supabase` 20261111160000, lines 166-185; popup `events/events.js:856-859`, list `1037-1041`). The Privacy Policy says the same (`legal/content-privacy.js:123`). | `ev_note_help` EN: "Up to 280 characters. Everyone in your community can see it."<br>AR: «حتى 280 حرفاً. يراها كل أعضاء مجتمعك.»<br>`sect` EN: "Up to 280 characters; everyone in your community can see it."<br>AR: «حتى 280 حرفاً؛ يراها كل أعضاء مجتمعك.»<br>`start` EN: "Signing your home up shows your home, your answers and your optional note to everyone in your community who opens that event." / "For an event in one place, neighbours see only how many households are coming."<br>AR: «تسجيل منزلك يُظهر منزلك وإجاباتك وملاحظتك الاختيارية لكل من يفتح الفعالية في مجتمعك.» / «في فعالية تُقام في مكان واحد، يرى الجيران عدد المنازل الحاضرة فقط.» | strings: yes. Help: no |
| HCR-02 | `assets/strings/admin.js:109` / `508` (`adm_close_help`); `org:292-293` / `363-364` | Closing an event: "nothing is deleted". | Neighbours' reports are deleted at close; answers, notes and event-only pins are cleared 30 days later (`supabase` 20261217150000, lines 77-83 and 133). The policy says so (`legal/content-privacy.js:174-175`). | String EN: "Closing ends the event: sign-ups stop and the numbers are kept under Past. Answers and notes are cleared after 30 days. Type {slug} to confirm."<br>AR: «الإغلاق ينهي الفعالية: يتوقف التسجيل وتُحفظ الأرقام ضمن السابقة. تُمسح الإجابات والملاحظات بعد 30 يوماً. اكتب {slug} للتأكيد.»<br>Help sub-bullet EN: "Answers and notes are cleared 30 days later, so download the sign-ups before then if you need them."<br>AR: «تُمسح الإجابات والملاحظات بعد 30 يوماً، فنزّل التسجيلات قبل ذلك إن احتجتها.» | string: yes. Help: no |
| HCR-03 | `start:45-46` / `125-126`, and `32-38` / `112-118` | The box "My home will show on the community map" is on the pin step. | It is on the claim step, and Continue refuses without it (`home/home.js:317`, `357`). The pin step has no box (`home/home.js:75-87`). | Delete the bullet and its sub-bullet from `pin-home`. In `claim-home`, before "Tap {{claim_continue}}":<br>EN: ["Tick “{{cns_home_ack}}”.", ["Neighbours see your house number, nothing else."]]<br>AR: ["ضع علامة على «{{cns_home_ack}}».", ["يرى الجيران رقم منزلك فقط ولا شيء غيره."]] | no |
| HCR-04 | `sect:20-27` / `93-100` | Open Sign Up, answer the questions, add a note, then tap the button with your home's name. | The order is reversed: the button with your home's name opens the form, and {{ev_save}} sends it (`events/events.js:478`, `485-488`, `512-531`). | After "Open the event and tap {{ev_tab_signup}}", add EN: "Tap the button with your home's name."<br>AR: «اضغط الزر الذي يحمل اسم منزلك.»<br>Replace the last bullet with EN: "Tap {{ev_save}} to sign up."<br>AR: «اضغط {{ev_save}} للتسجيل.» | no |
| HCR-05 | `sect:19`, `33-38`, `39-46` / `92`, `106-111`, `112-119` | Your home must be pinned first; every signed-up home is on the map; there is a List. | True only for events across homes. A one-place event needs no pin, shows only the place and a household count, and has no List tab (`events/events.js:27`, `469-471`, `909-926`; `supabase` 20261107090000, lines 189-196). | Note EN: "Your home must be claimed first. For an event where homes are the stops, it must be pinned on the map too."<br>AR: «يجب أن يكون منزلك مسجلاً أولاً. وفي الفعاليات التي تكون المنازل محطاتها، يجب أن يكون مثبتاً على الخريطة أيضاً.»<br>First map bullet EN: ["Every signed-up home is on the map.", ["An event in one place shows only that place and how many households are coming, and has no {{ev_tab_list}}."]]<br>AR: ["كل منزل مسجّل على الخريطة.", ["الفعالية في مكان واحد تعرض ذلك المكان وعدد المنازل الحاضرة فقط، وليس فيها {{ev_tab_list}}."]] | no |
| HCR-06 | `org:49-53` / `159-163` | To add an admin: "Tap {{adm_ad_add_title}}", type the email, tick the roles, tap Give Access. | "Add an Admin" is a heading, not a button. The roles appear only after tapping {{adm_ad_add_find}} (`admin/admins.js:67-85`). | EN: "Under {{adm_ad_add_title}}, type the email they sign in with." / "Tap {{adm_ad_add_find}}." / "Tick the roles." / "Tap {{adm_ad_add_give}}."<br>AR: «تحت {{adm_ad_add_title}} اكتب البريد الذي يسجّل به الدخول.» / «اضغط {{adm_ad_add_find}}.» / «ضع علامة على الأدوار.» / «اضغط {{adm_ad_add_give}}.» | no |
| HCR-07 | `start:201` / `295` | "{{mh_fix}} corrects your house number or village." | The button shows only while you are the only member (`home/home.js:129`); after that a community admin does it (`strings.js:206`; `supabase` 20261103120000, lines 546-547). | EN: ["{{mh_fix}} corrects your house number or village.", ["You see it only while you are the one member of the home. After that, ask a community admin."]]<br>AR: ["يصحّح {{mh_fix}} رقم منزلك أو قريتك.", ["يظهر فقط ما دمت العضو الوحيد في المنزل. بعد ذلك اطلب من مشرف المجتمع."]] | no |
| HCR-08 | `assets/landing.js:377` with `assets/strings/hv2.js:40-43` / `80-83`; `assets/landing.js:108-114` with `strings.js:55-56` | Commons home: "Book a court or pitch in a few taps", "Add your pet", "Find a home in the community". Front page: all seven sections. | Bookings, Pets and The Community are listed whether on or off (`assets/landing.js:366-368`), but their tiles are Coming Soon and can't be opened (`184-188`). | Decisions D1 and D2. The words are right once a section is on; the list should follow the switches. | landing.js: yes. hv2.js: no |
| HCR-09 | `assets/strings/hv2.js:28` / `70` (`hv2_fy_empty_m`); `start:180` / `274` | An empty For You promises "your next booking and missing pets nearby". | Shown whatever is on (`assets/landing.js:325-327`); with only Events on, neither can appear (`supabase` 20261218120000, lines 130-208). | String EN: "Event sign-ups and other news for your home show up here."<br>AR: «يظهر هنا فتح التسجيل في الفعاليات وكل جديد يخص منزلك.»<br>Help EN: "News from the sections your community has switched on, such as sign-ups that opened."<br>AR: «جديد الأقسام التي فعّلها مجتمعك، مثل فتح التسجيل في فعالية.» | no |
| HCR-10 | `start:183` / `277`; `org:421` / `510`; `assets/strings/admin.js:385` / `784` (`adm_md_sub`), `388` / `787` (`adm_md_off_q`) | Explore has a tile only for sections that are on; residents see only sections that are on and "won't see" one you switch off. | Events, Bookings, Pets and The Community stay on the Commons home as Coming Soon tiles while off; Cats, Marketplace and Borrow disappear (`assets/landing.js:181-188`, `366-368`). | `start` EN: "{{hv2_explore}} has a tile for each section. {{coming_soon}} marks one your community hasn't switched on yet."<br>AR: «في {{hv2_explore}} بطاقة لكل قسم. وتعني {{coming_soon}} أن مجتمعك لم يفعّل القسم بعد.»<br>`org` and first sentence of `adm_md_sub` EN: "Residents can open only the sections that are on. Some that are off show as Coming Soon on the Commons home."<br>AR: «لا يفتح السكان إلا الأقسام المشغّلة. وتظهر بعض الأقسام المتوقفة بعلامة «قريباً» في الصفحة الرئيسية.»<br>`adm_md_off_q` EN: "Switch {m} off? Residents can't open it until you switch it back on. Nothing is deleted."<br>AR: «إيقاف {m}؟ لن يتمكن السكان من فتحه حتى تعيد تشغيله. لن يُحذف أي شيء.» | admin.js: yes. Help: no |
| HCR-11 | `assets/strings.js:81` / `395` (`acct_no_home`) | "Next step: claim your home. That screen arrives with the next update." | The claim screen exists (`home/home.js:72`). Shown on the Account page to a member with no home (`account/account.js:232`). | EN: "Next step: claim your home."<br>AR: «الخطوة التالية: سجّل منزلك.» | yes |
| HCR-12 | `org:450-453` / `539-542` | Community admins read the {{adm_fb_title}}. | Only the person who runs Commons gets that row (`admin/core.js:592`; `admin/views.js:388`). Community admins get {{fbr_rq_title}}. | EN: "Only the person who runs Commons sees this." / "Ideas and problems go there. What residents ask your sections for is under {{fbr_rq_title}}, above."<br>AR: «لا يرى هذا إلا من يدير كومنز.» / «تصل إليه الأفكار والمشكلات. أما ما يطلبه السكان من أقسامك فتجده تحت {{fbr_rq_title}} أعلاه.» | no |
| HCR-13 | `org:19` / `129` | "You can hide the bottom-bar button in Settings". | There is no Settings screen; the section is {{set_title}} in My Home → App (`home/home.js:419`). | EN: "You can hide the bottom-bar button in {{tab_my_home}} → {{mh_tab_app}} → {{set_title}}; the tile stays."<br>AR: «يمكنك إخفاء زر الشريط السفلي من {{tab_my_home}} ← {{mh_tab_app}} ← {{set_title}}؛ وتبقى البطاقة.» | no |
| HCR-14 | `org:433` / `522` | "Use {{adm_ci_hidden}} to hide one." | "Hidden" is the tag on a page already hidden; the button is {{adm_ci_hide}} (`admin/info.js:62`, `69`). | EN: "Use {{adm_ci_hide}} to hide one, and {{adm_ci_show}} to bring it back."<br>AR: «استخدم {{adm_ci_hide}} لإخفاء صفحة، و{{adm_ci_show}} لإعادتها.» | no |
| HCR-15 | `start:414` / `478` | A news card "stays there until you tap {{inb_seen}}". | It also leaves by itself: a sign-ups-open card goes once your home signs up, or the event fills, pauses or ends (`supabase` 20261218120000, lines 257-263). | EN: "The card stays until you tap {{inb_seen}}, or until it no longer applies, for example once your home has signed up."<br>AR: «تبقى البطاقة حتى تضغط {{inb_seen}}، أو حتى ينتهي سببها، مثلاً بعد تسجيل منزلك.» | no |
| HCR-16 | `sect:32`, `org:104` / `sect:105`, `org:214` | After leaving or being removed, you "can sign up again before the event ends". | Only while sign-ups are open: a paused event refuses (`supabase` 20261107090000, line 186; `events/events.js:465-466`). | `sect` EN: "You can sign up again while sign-ups are open."<br>AR: «يمكنك التسجيل مجدداً ما دام التسجيل مفتوحاً.»<br>`org` EN: "There is no Undo, but the household can sign up again while sign-ups are open."<br>AR: «لا يوجد تراجع، لكن يمكن لأهل المنزل التسجيل مجدداً ما دام التسجيل مفتوحاً.» | no |
| HCR-17 | `assets/strings/admin.js:276` / `675` (`adm_h_n_departure`); `org:69`, `410` / `179`, `499` | "A household left." | The notice is raised when any one member leaves, even if others still live there (`supabase` 20261103180000, lines 353-356). | String EN: "Someone left this home. If they knew the community code, consider changing it."<br>AR: «غادر أحد الأعضاء هذا المنزل. إن كان يعرف رمز المجتمع، فكّر في تغييره.»<br>`org:69` EN: "{{adm_h_open}} tells you when someone leaves a home."<br>AR: «يخبرك {{adm_h_open}} عندما يغادر أحد منزلاً.»<br>`org:410` EN: "Someone left a home."<br>AR: «غادر أحد منزلاً.» | string: yes. Help: no |
| HCR-18 | `assets/strings/admin.js:12` / `412` (`adm_publish_note`); `assets/strings/frm.js:6` / `75` (`frm_adm_ev_ro`) | "A community admin publishes it." / "A community admin creates them." | Event organizers do both (`admin/core.js:252`, `532`; `admin/rows.js:72`). | `adm_publish_note` EN: "An event organizer or a community admin publishes it."<br>AR: «ينشرها منظّم فعاليات أو مشرف مجتمع.»<br>`frm_adm_ev_ro` EN: "Events you manage show up here. An event organizer or a community admin creates them."<br>AR: «تظهر هنا الفعاليات التي تديرها. ينشئها منظّم فعاليات أو مشرف مجتمع.» | admin.js: yes. frm.js: no |
| HCR-19 | **AR only.** `org:127, 157, 170, 181, 186, 203, 304, 526`; `start:279, 324, 337`; `assets/strings/admin.js:683`, `fbr.js:143`, `frm.js:85` | Organizer Tools is called «أدوات المنظّم». | The button and the screen title say «أدوات المنظمين» (`strings.js:548`; `strings/admin.js:405`). | AR: «أدوات المنظمين» in each place; in Help use `{{adm_title}}` so it can't drift. Out of scope but the same: `sect:257, 478, 479, 543`. | admin.js: yes. Others: no |
| HCR-20 | **AR only.** (a) `org:363`; (b) `start:463`; (c) `assets/strings/ntb.js:61`; (d) `assets/strings/r6.js:154` | (a) closed events are under «الماضية»; (b) For You is «لك»; (c) phone settings show «كومنز»; (d) Modules is «الأقسام». | (a) the filter says «السابقة» (`strings/admin.js:480`); (b) the section is «يخصّك» (`strings/hv2.js:52`); (c) the installed app is named "Commons" (`manifest.webmanifest:3-4`, `index.html:28`); (d) the screen is «تشغيل الأقسام» (`adm_md_title`). | (a) «يتوقف التسجيل وتبقى الأرقام تحت {{adm_ev_past}}.»<br>(b) heading «{{hv2_fy}} والإشعارات»<br>(c) «افتح الإعدادات ← الإشعارات ← Commons في هاتفك»<br>(d) «لن يرى السكان هذه الصفحات حتى يُفعَّل قسم المجتمع في «تشغيل الأقسام».» | no |
| HCR-43 | `org:380` / `469`; `assets/strings/admin.js:26` / `426` (`adm_ad_sub`) | "Remove anyone with one tap." | The app asks to confirm first (`admin/admins.js`, the `data-adrm` handler). | Help EN: "Remove anyone; the app asks you to confirm first."<br>AR: «أزل أي شخص؛ يطلب منك التطبيق التأكيد أولاً.»<br>String EN: "Everyone who helps run the community, by name. Add a member by their email, or send a one-time invite link. Removing someone asks you to confirm first."<br>AR: «كل من يساعد في إدارة المجتمع، بالاسم. أضف عضواً ببريده الإلكتروني، أو أرسل رابط دعوة يُستخدم مرة واحدة. وعند إزالة أي شخص يُطلب منك التأكيد أولاً.» | string: yes. Help: no |
| HCR-44 | `account/account.js:243`; `home/home.js:59-60`; `assets/api.js:483-489` | The `?` on Create Your Account and Your Name opens "Join with the community code"; on Already in Another Community, "Signing in"; on Household Invite and the result after answering one, "My Home". | The sections that describe them are `getting-started/#account` (the first three) and `home/#household` (the last two); both exist. The invite screen also opens without setting its own `?` (`home/home.js`, `acceptInvite`). | Not a wording change. Two new `JC_HELP_PAGE` entries, `account: "getting-started/#account"` and `invite: "home/#household"`, used by the five screens | api.js: yes. account.js, home.js: no |
| HCR-46 | `assets/strings/fbr.js:66` / `143` (`fbr_ca_requests`) | "Organizer Tools → Requests". | The Requests row is under the Community tab (`admin/core.js:590`). | EN: "Volunteer requests are in Organizer Tools → Community → Requests."<br>AR: «طلبات التطوع في أدوات المنظمين ← المجتمع ← الطلبات.» | no |

### Missing

| ID | Where | What it says | What the app does | Replacement | Protected |
|---|---|---|---|---|---|
| HCR-21 | `start:209-212` / `303-306` | The invited person opens the link, signs in or joins, taps Join. | A new person needs the community code first, and Join refuses without the map box (`home/home.js:819`, `713`, `720`). | EN: ["Signs in or joins.", ["A new member also needs the community code, so send it with the link."]] / "Ticks “{{cns_home_ack}}”." / "Taps {{invite_yes}} on {{invite_title}}."<br>AR: ["يسجّل الدخول أو ينضم.", ["يحتاج العضو الجديد أيضاً إلى رمز المجتمع، فأرسله مع الرابط."]] / «يضع علامة على «{{cns_home_ack}}».» / «يضغط {{invite_yes}} في {{invite_title}}.» | no |
| HCR-22 | `org:271` / `342`; `start:522` / `579`; `assets/strings/admin.js:207` / `606` (`adm_csv_help`) | The sign-ups file has unit numbers, answers and notes. | It also has each home's pin location, sign-up times, open reports, and homes that withdrew (`admin/events.js`, `downloadCsv`; columns `strings/events.js:215-220`). | `adm_csv_help` EN: "The file has unit numbers, map locations, answers, notes and sign-up times, including homes that withdrew. Share it only with the people running the event."<br>AR: «يحتوي الملف على أرقام الوحدات ومواقعها على الخريطة والإجابات والملاحظات وأوقات التسجيل، ومنها المنازل المنسحبة. شاركه فقط مع منظّمي الفعالية.»<br>`org` EN: "{{adm_csv}} downloads unit numbers, map locations, answers, notes and sign-up times, including homes that withdrew."<br>AR: «{{adm_csv}} ينزّل أرقام الوحدات ومواقعها والإجابات والملاحظات وأوقات التسجيل، ومنها المنازل المنسحبة.»<br>`start` EN: "They can download the sign-ups as a file with unit numbers, map locations, answers, notes and sign-up times."<br>AR: «يمكنه تنزيل التسجيلات في ملف يحوي أرقام الوحدات ومواقعها والإجابات والملاحظات وأوقات التسجيل.» | string: yes. Help: no |
| HCR-23 | `org:81-85`, `266` / `191-195`, `337` | {{adm_su_move_pin}} changes the pin for that event only. | It then asks: {{adm_pm_event}} or {{adm_pm_home}}, and the second moves the home's own pin on every map (`admin/views.js:785-786`). A home with no pin shows {{adm_hh_pin_set}} instead of {{adm_hh_pin_fix}} (`admin/households.js:72`). | `org:83` EN: "Then tap {{adm_pm_event}}. {{adm_pm_home}} moves the home's own pin on every map."<br>AR: «ثم اضغط {{adm_pm_event}}. أما {{adm_pm_home}} فينقل دبوس المنزل نفسه على كل الخرائط.»<br>`org:266` EN: "{{adm_su_move_pin}}, for this event or everywhere."<br>AR: «{{adm_su_move_pin}}، لهذه الفعالية أو في كل مكان.»<br>`org:84` EN: tap "{{adm_hh_pin_fix}} (or {{adm_hh_pin_set}} if it has none)"<br>AR: «{{adm_hh_pin_fix}} (أو {{adm_hh_pin_set}} إن لم يكن له دبوس)» | no |
| HCR-24 | `sect:62-68` / `135-141` | Tap a pin, then tap They're Done. | The link shows only if the organizers switched on neighbour reports, from 2 hours before the start until the end (`events/events.js:587-600`, `732-735`). | Bullet under "Tap {{ev_report}}…" EN: "You see it only if the organizers turned it on, from 2 hours before the start until the event ends."<br>AR: «يظهر فقط إذا فعّله المنظّمون، من ساعتين قبل البداية حتى نهاية الفعالية.» | no |
| HCR-25 | `sect:57-60` / `130-133`; `org:281`, `90-92` / `352`, `200-202` | Homes mark themselves open or done; an organizer can tap Mark Done. | A household sees the switch from 2 hours before the start until the end; organizers have theirs from the same time until the event is closed, and only if the event's switch is on (`events/events.js:594-600`; `admin/events.js:95`, `112-118`). Treat nights say {{ev_live_on_treats}}, {{ev_live_off_treats}} and {{adm_su_mark_open_treats}}. | `sect:57-58` EN: "From 2 hours before the start, if the organizers turned it on, use {{ev_tab_mine}} to say:" / "Whether your home is {{ev_live_on}} or {{ev_live_off}} ({{ev_live_on_treats}} or {{ev_live_off_treats}} on a treats event)."<br>AR: «من ساعتين قبل البداية، إذا فعّل المنظّمون ذلك، استخدم {{ev_tab_mine}} لتحدد:» / «هل منزلك {{ev_live_on}} أو {{ev_live_off}} ({{ev_live_on_treats}} أو {{ev_live_off_treats}} في فعالية الحلوى).»<br>`org:92` EN: "{{adm_su_mark_open}} (or {{adm_su_mark_open_treats}}) puts it back." / "These buttons show only if the event has the switch on, from 2 hours before the start until you close it."<br>AR: «يعيده {{adm_su_mark_open}} (أو {{adm_su_mark_open_treats}}).» / «تظهر هذه الأزرار فقط إذا كان المفتاح مفعّلاً في الفعالية، من ساعتين قبل البداية حتى تغلقها.» | no |
| HCR-26 | `org:231-240` / `302-311` | How to start an event, with nothing on the switches Help describes for the night. | The editor has {{ed_features}} (three switches), {{ed_safety}}, and for one place {{ed_capacity}} and numbered spots (`admin/views.js:242-258`). | Add EN: ["Under {{ed_features}}, choose what homes and neighbours can do on the night.", ["The Halloween and Haq al Laila templates switch all three on."]] / "Under {{ed_safety}}, add the security number and a meeting point for a lost child." / "For one place, you can set {{ed_capacity}} and give out numbered spots."<br>AR: ["تحت {{ed_features}} اختر ما يمكن للمنازل والجيران فعله في ليلة الفعالية.", ["يشغّل قالبا الهالوين وحق الليلة الثلاثة كلها."]] / «تحت {{ed_safety}} أضف رقم الأمن ونقطة لقاء لطفل تائه.» / «للمكان الواحد يمكنك تحديد {{ed_capacity}} وتوزيع أماكن مرقّمة.» | no |
| HCR-27 | `org:74-79` / `184-189` | Open the event and go to {{adm_admins}}. | Only community admins see that button (`admin/rows.js:83`; `supabase` 20261105070000, line 104). An event organizer would look for it in vain. | First bullet EN: "Only a community admin can do this. Event organizers: ask one."<br>AR: «لا يستطيع ذلك إلا مشرف مجتمع. إن كنت منظّم فعاليات فاطلب منه.» | no |
| HCR-28 | `start:384-391` / `448-455` | Under Notifications, each section has a switch. | The switches appear only once notifications are on on at least one of your devices (`home/home.js:556`). {{wp_test}} shows only on a device where they are on (`home/home.js:575`). | First bullet EN: "Turn notifications on first: the choices appear after that."<br>AR: «فعّل الإشعارات أولاً: تظهر الخيارات بعد ذلك.» | no |
| HCR-29 | `start:241` / `335` | Choose which buttons appear and their order. | At most 4, plus My Home (`assets/nav.js:23`; `home/home.js:409`). | EN: "Under {{set_title}}, choose up to 4 buttons for the bar at the bottom, and their order."<br>AR: «تحت {{set_title}} اختر حتى 4 أزرار للشريط أسفل الشاشة، وترتيبها.» | no |
| HCR-30 | `start:237` / `331`; `org:438-443` / `528-532` | A request can be about a place, an event, Info or helping with Cats. | The form lists a request only if its section is on, so only {{fbr_reason_event_request}} at launch (`assets/feedback.js:16-22`). | `start` EN: "A request, such as {{fbr_reason_event_request}}, also reaches the admins of that section. You can ask only about sections that are on."<br>AR: «الطلب، مثل {{fbr_reason_event_request}}، يصل أيضاً إلى مشرفي ذلك القسم. ولا يمكنك الطلب إلا من الأقسام المفعّلة.»<br>`org`, extra bullet EN: "Residents can send a request only for a section that is on."<br>AR: «لا يستطيع السكان إرسال طلب إلا لقسم مفعّل.» | no |
| HCR-31 | `org:46-64` / `156-174` | How to give someone a role; nothing on what they see. | The person gets a note on the Commons home with {{hub_role_ok}} and {{hub_role_leave}} (`assets/landing.js:138-146`). | After the first list EN: "A member you add by email sees a note on the Commons home. They tap {{hub_role_ok}}, or {{hub_role_leave}} to give the role up."<br>AR: «يرى العضو الذي تضيفه بالبريد ملاحظة في الصفحة الرئيسية لكومنز. يضغط {{hub_role_ok}}، أو {{hub_role_leave}} للتخلي عن الدور.» | no |
| HCR-32 | `org:449` / `538`; `start:541` / `598` | Contact details go 90 days after the request is handled. | Also 180 days after sending if nobody handled it (`supabase` 20261221100000, lines 317-322). | `org` EN: "Contact details are removed 90 days after you mark a request done, or 180 days after it was sent."<br>AR: «تُحذف بيانات التواصل بعد 90 يوماً من تمييز الطلب كمنجز، أو بعد 180 يوماً من إرساله.»<br>`start` EN: "Your contact details are removed 90 days after the request is handled, or 180 days after you sent it, and at once if you delete your account."<br>AR: «تُحذف بيانات التواصل بعد 90 يوماً من إنجاز الطلب، أو بعد 180 يوماً من إرساله، وفوراً إذا حذفت حسابك.» | no |
| HCR-33 | **AR only.** `assets/strings.js:171` / `483` (`invite_pending`) | AR leaves out "You'll get in once they do." | EN tells the person what happens next. | AR: «في هذا المنزل 4 أعضاء بالفعل، لذا يلزم أن يوافق مشرف المجتمع على انضمامك. ستدخل فور موافقته.» | yes |
| HCR-45 | `start:191-201` / `285-295` | Help doesn't mention {{mh_history}}, the last part of the Household tab. | It lists the events the home is signed up for, live or closed, newest first, with the year; a tap opens the event. It stays hidden while Events is off (`home/home.js:142`, `375-387`; `supabase` 20261103180000, lines 578-593). | Added at the end of `my-home` EN: ["{{mh_history}}, at the end of {{mh_tab_household}}, lists the events your home is signed up for.", ["Newest first, with the year. Tap one to open it.", "It shows only while Events is switched on."]]<br>AR: ["يعرض {{mh_history}} في آخر {{mh_tab_household}} الفعاليات التي سُجّل فيها منزلك.", ["الأحدث أولاً مع السنة. اضغط فعالية لفتحها.", "يظهر فقط عندما يكون قسم الفعاليات مفعّلاً."]] | no |

### Unclear

| ID | Where | What it says | What the app does | Replacement | Protected |
|---|---|---|---|---|---|
| HCR-34 | `org:294` / `365` | "An event closes by itself after it ends." | 24 hours after the end; with no end time, the end counts as 6 hours after the start; with no date it never closes (`supabase` 20261106120000, lines 31-35 and 714-717). | EN: "If you forget, an event closes by itself a day after it ends. One with no start date never does."<br>AR: «إن نسيت فإن الفعالية تُغلق تلقائياً بعد يوم من انتهائها. والفعالية بلا تاريخ بداية لا تُغلق وحدها.» | no |
| HCR-35 | `start:200` / `294` | Put the pin "at your door". | The pin step and {{mh_pin_btn}} both say to put the ring on your roof (`strings.js:115` / `429`; `start:43`). | EN: "Your pin is where visitors are sent, so keep it on your own roof."<br>AR: «الدبوس هو المكان الذي يُرسَل إليه الزوار، فأبقِه على سطح منزلك.» | no |
| HCR-36 | `start:215-217` / `309-311`; `assets/strings.js:162` / `474` (`mh_leave_confirm`) | Tap Leave This Home; to come back you need an invite. | The button is on the Account tab, not Household (`home/home.js:171-174`). If nobody lives there any more, anyone can claim the home again (`supabase` 20261103120000, lines 513-516). | Help EN: "To leave your home, open {{mh_tab_account}} and tap {{mh_leave}}." / "To come back you need an invite from someone still living there. If nobody is, claim it again."<br>AR: «للخروج من منزلك افتح {{mh_tab_account}} واضغط {{mh_leave}}.» / «للعودة تحتاج دعوة ممن بقي فيه. وإن لم يبقَ أحد فسجّله من جديد.»<br>String EN: "Leave {h}? If others still live there, you'll need an invite from one of them to rejoin."<br>AR: «مغادرة {h}؟ إن بقي فيه أحد فستحتاج إلى دعوة منه للعودة.» | string: yes. Help: no |
| HCR-37 | `org:60-61`, `95-97` / `170-171`, `205-207` | The code unlocks for 60 days; enter it "under {{adm_unlock}}". | Each use starts the 60 days again, and changing the code ends it at once (`supabase` 20261214100000, lines 107-113 and 131). {{adm_unlock}} is the button; the box is {{adm_code}} (`admin/views.js:7-9`). | `org:60-61` EN: "It unlocks {{adm_title}} on your account until you haven't used them for 60 days, or the code is changed." / "Type it under {{adm_code}} and tap {{adm_unlock}}."<br>AR: «يفتح {{adm_title}} على حسابك حتى تمرّ 60 يوماً دون استخدامها أو يتغير الرمز.» / «اكتبه تحت {{adm_code}} واضغط {{adm_unlock}}.»<br>`org:95` EN: "Your unlock has ended: 60 days without use, or the code was changed."<br>AR: «انتهى فتحك: مرّت 60 يوماً دون استخدام أو تغيّر الرمز.»<br>`org:97` EN: "Enter the community admin code again and tap {{adm_unlock}}."<br>AR: «أدخل رمز مشرف المجتمع مرة أخرى واضغط {{adm_unlock}}.» | no |
| HCR-38 | `org:278` / `349`, and `399-403` / `488-492` | "Take it down when the event closes." The Community tab page also lists the announcement. | You can pick a live event under {{adm_banner_tie}} and it goes by itself (`admin/events.js`, `bannerTieHtml`). The announcement has its own tab, last in the row (`admin/core.js:152`). | `org:278` EN: "To have it go by itself, pick a live event under {{adm_banner_tie}}." / "Or take it down any time with {{adm_banner_clear}}."<br>AR: «ليُزال وحده اختر فعالية منشورة تحت {{adm_banner_tie}}.» / «أو أزله في أي وقت بـ{{adm_banner_clear}}.»<br>First bullet at `org:401` EN: "It has its own tab in Organizer Tools: {{adm_tab_banner}}."<br>AR: «له تبويب خاص في أدوات المنظمين: {{adm_tab_banner}}.» | no |
| HCR-39 | `sect:41-45` / `114-118` | The list shows "your village first". | Only when sorted by {{sort_home}}, the default. {{sort_here}} puts the nearest village first and {{ev_sort_number}} uses the usual village order (`events/events.js:1020-1028`). | EN: "The same homes, by village." and "{{sort_home}}: your village first, then the nearest. The list opens this way."<br>AR: «المنازل نفسها حسب القرية.» و«{{sort_home}}: قريتك أولاً ثم الأقرب. هكذا تُفتح القائمة.» | no |
| HCR-40 | `assets/strings/evl.js:7` / `17` (`evl_kind_halloween`) | "Treats, which gate, the giant switch." | Residents never see "giant switch"; the switch says {{ev_live_off_treats}} (`strings/events.js`, `ev_live_*_treats`). | EN: "Treats, which gate, and a switch for when you run out."<br>AR: «الحلوى، والبوابة، ومفتاح لوقت نفاد الحلوى.» | no |
| HCR-41 | `assets/strings/admin.js:27` / `427` (`adm_ad_warn_two`), `129` / `528` (`adm_rotate_confirm`) | Counts or keeps admins "added by invite". | Admins added by email count and are kept too (`supabase` 20261210120000, lines 159-161; `admin/admins.js`, `via`). | `adm_ad_warn_two` EN: "Fewer than two community admins are added by name. Add a second one from a different household, so the community is never left without an admin."<br>AR: «أقل من مشرفَين للمجتمع مضافان بالاسم. أضف مشرفاً ثانياً من منزل آخر، حتى لا يبقى المجتمع بلا مشرف أبداً.»<br>`adm_rotate_confirm`, last sentence EN: "Admins added by email or invite keep theirs."<br>AR: «يحتفظ المشرفون المضافون بالبريد أو بدعوة بصلاحياتهم.» | yes |
| HCR-42 | `start:505-509`, `517-518`, `537` / `562-566`, `574-575`, `594`; `assets/strings.js:150` / `462` (`mh_name_help`); `org:459` / `548` | The privacy page and the name help describe pets, bookings, Marketplace and Cats. The Community tab page links to The Community's Help page. | Those sections are off at launch. Shared Help pages don't read the switches (`help/help.js:16`, `182`), so nothing is hidden and that link opens "This section isn't switched on in your community". | Decision D3. If kept, first bullet of `neighbours` EN: "Some of this is about sections your community may not have switched on yet."<br>AR: «بعض ما يلي عن أقسام ربما لم يفعّلها مجتمعك بعد.»<br>Remove `"community"` from `related` at `org:459` and `548` until The Community is on. | string: yes. Help: no |

## Former low-priority notes

The four notes first listed here are now findings, in the tables above: HCR-43 (remove with one tap), HCR-44 (the `?`,
now on five screens), HCR-45 (Our Year) and HCR-46 (the path to Requests).

## Could not confirm

- **Live settings.** Which sections are on, and whether every migration in the repo is applied, was read from the repo only.
- **Phone screens outside the app.** iPhone, Chrome and Samsung menu names in the install steps, and Help opening in
  Safari from the iPhone app (iOS 17 or later), need a real phone.
- **Reset links.** That they open in Safari on iPhone, and how long they last, depends on the phone and the sign-in service.
- **Appearance.** No page was opened in a browser, so nothing here covers layout or wrapping.

## Coverage

| Checked, EN and AR | Findings |
|---|---|
| Help: index and shared words (`help/content.js`, `help/help.js`) | none |
| Where each screen's `?` goes (`JC_HELP_PAGE`, `account.js`, `home.js`) | 44 |
| Help: Install (`help/install/page.js`, `strings/ahs.js`, `assets/install.js`) | none in the code; see "Could not confirm" |
| Help: Getting started: code, account, sign-in, forgot password, first visit, app, terms change | none |
| Help: Getting started: claim, pin | 03 |
| Help: Home and My Home | 07, 09, 10, 19, 21, 29, 30, 35, 36, 45 |
| Help: Notifications | 15, 20, 28 |
| Help: Who sees what | 01, 22, 32, 42 |
| Help: Events | 01, 04, 05, 16, 24, 25, 39 |
| Help: Organizers (levels) | 06, 13, 16, 17, 19, 23, 25, 27, 31, 37 |
| Help: Organizers, run an event | 02, 19, 20, 22, 23, 25, 26, 34, 38 |
| Help: Organizers, the Community tab | 10, 12, 14, 17, 19, 30, 32, 38, 42, 43 |
| `strings.js` (core: joining, home, My Home, errors) | 08, 11, 33, 36, 42 |
| `strings/events.js` | 01 |
| `strings/admin.js` (Events, Community, codes, health, households, admins, modules) | 02, 10, 17, 18, 19, 22, 41, 43 |
| `strings/hv2.js` (Commons home) | 08, 09 |
| `strings/evl.js` (kinds of events) | 40 |
| `strings/frm.js` (first-run messages) | 18, 19 |
| `strings/fbr.js` (feedback and requests) | 19, 46 |
| `strings/ntb.js` (bell and card) | 20 |
| `strings/r6.js` (Info Pages in Organizer Tools) | 20 |
| `strings/` cns, leg (consent, legal names), wp (notifications), inb, fym (For You), hlp, jwc, ret, met, h26 | none |

**Not covered, by scope:** Help pages for Bookings, Pets, Cats, The Community and Marketplace, and the packs bookings,
pets, cats, mk and pv2 (each is reviewed when its section switches on); Arabic style; the Privacy Policy and Terms, used only to
cross-check claims.


---

# Build evidence (2026-12-25)

All 46 findings are closed on this branch. Zeeshan answered D1 to D3 and the shared changes on 2026-12-25 (last section).
Contract: `docs/plans/HCR-contract.md`. The intent check passed blob `a6fa98df`; row 14's answers, two `Re-agreed`
notes (#11) and the results in the Pass/Fail column were added since; no Check or Proof changed (now blob `ddea722b`).

The sections below up to "Zeeshan's answers" are the record of the first build and its code review, before those answers.

## Row 2: the table fails on the old text

`node tests/e2e/specs/hcr-rows.js <commons at 49455d4>`: **154 entries, 154 fail, 0 pass** (148 in the first build; HCR-08
and HCR-42 added six). Every entry that failed, one line per finding, half and place:

| ID | Half | Place | Languages |
|---|---|---|---|
| HCR-01 | help | events#sign-up | EN, AR |
| HCR-01 | help | privacy#neighbours | EN, AR |
| HCR-01 | shared | ev_note_help | EN, AR |
| HCR-02 | help | organizers/events#close | EN, AR |
| HCR-02 | shared | adm_close_help | EN, AR |
| HCR-03 | help | getting-started#pin-home | EN, AR |
| HCR-03 | help | getting-started#claim-home | EN, AR |
| HCR-04 | help | events#sign-up | EN, AR |
| HCR-05 | help | events#sign-up | EN, AR |
| HCR-05 | help | events#map | EN, AR |
| HCR-06 | help | organizers#get-access | EN, AR |
| HCR-07 | help | home#my-home | EN, AR |
| HCR-08 | help | home#commons-home | EN, AR |
| HCR-09 | help | home#commons-home | EN, AR |
| HCR-09 | pack | hv2_fy_empty_m | EN, AR |
| HCR-10 | help | home#commons-home | EN, AR |
| HCR-10 | help | organizers/community#modules | EN, AR |
| HCR-10 | shared | adm_md_sub | EN, AR |
| HCR-10 | shared | adm_md_off_q | EN, AR |
| HCR-11 | shared | acct_no_home | EN, AR |
| HCR-12 | help | organizers/community#feedback | EN, AR |
| HCR-13 | help | organizers#levels | EN, AR |
| HCR-14 | help | organizers/community#info-pages | EN, AR |
| HCR-15 | help | notifications#for-you | EN, AR |
| HCR-16 | help | events#sign-up | EN, AR |
| HCR-16 | help | organizers#s-remove-signup | EN, AR |
| HCR-17 | help | organizers#s-member-left | EN, AR |
| HCR-17 | help | organizers/community#health | EN, AR |
| HCR-17 | shared | adm_h_n_departure | EN, AR |
| HCR-18 | pack | frm_adm_ev_ro | EN, AR |
| HCR-18 | shared | adm_publish_note | EN, AR |
| HCR-19 | help | home#commons-home | AR |
| HCR-19 | help | home#app | AR |
| HCR-19 | help | home#bottom-bar | AR |
| HCR-19 | help | organizers#levels | AR |
| HCR-19 | help | organizers#get-access | AR |
| HCR-19 | help | organizers#s-member-left | AR |
| HCR-19 | help | organizers#s-helper | AR |
| HCR-19 | help | organizers#s-locked | AR |
| HCR-19 | help | organizers/events#new-event | AR |
| HCR-19 | help | organizers/community#requests | AR |
| HCR-19 | pack | fbr_ca_requests | AR |
| HCR-19 | pack | frm_log | AR |
| HCR-19 | shared | adm_h_n_autoclose_failed | AR |
| HCR-20 | help | organizers/events#close | AR |
| HCR-20 | help | notifications#for-you | AR |
| HCR-20 | pack | ntb_denied_1_ios | AR |
| HCR-20 | pack | adm_ci_off | AR |
| HCR-21 | help | home#household | EN, AR |
| HCR-22 | help | organizers/events#sign-ups | EN, AR |
| HCR-22 | help | privacy#organizers | EN, AR |
| HCR-22 | shared | adm_csv_help | EN, AR |
| HCR-23 | help | organizers#s-wrong-pin | EN, AR |
| HCR-23 | help | organizers/events#sign-ups | EN, AR |
| HCR-24 | help | events#reports | EN, AR |
| HCR-25 | help | events#event-night | EN, AR |
| HCR-25 | help | organizers#s-out-of-treats | EN, AR |
| HCR-25 | help | organizers/events#event-night | EN, AR |
| HCR-26 | help | organizers/events#new-event | EN, AR |
| HCR-27 | help | organizers#s-helper | EN, AR |
| HCR-28 | help | notifications#sections | EN, AR |
| HCR-29 | help | home#bottom-bar | EN, AR |
| HCR-30 | help | home#app | EN, AR |
| HCR-30 | help | organizers/community#requests | EN, AR |
| HCR-31 | help | organizers#get-access | EN, AR |
| HCR-32 | help | organizers/community#requests | EN, AR |
| HCR-32 | help | privacy#your-data | EN, AR |
| HCR-33 | shared | invite_pending | AR |
| HCR-34 | help | organizers/events#close | EN, AR |
| HCR-35 | help | home#my-home | EN, AR |
| HCR-36 | help | home#household | EN, AR |
| HCR-36 | shared | mh_leave_confirm | EN, AR |
| HCR-37 | help | organizers#get-access | EN, AR |
| HCR-37 | help | organizers#s-locked | EN, AR |
| HCR-38 | help | organizers/events#announcement | EN, AR |
| HCR-38 | help | organizers/community#announcement | EN, AR |
| HCR-39 | help | events#homes-list | EN, AR |
| HCR-40 | pack | evl_kind_halloween | EN, AR |
| HCR-41 | shared | adm_ad_warn_two | EN, AR |
| HCR-41 | shared | adm_rotate_confirm | EN, AR |
| HCR-42 | help | privacy#neighbours | EN, AR |
| HCR-42 | help | organizers/community#related | EN, AR |
| HCR-43 | help | organizers/community#admins | EN, AR |
| HCR-43 | shared | adm_ad_sub | EN, AR |
| HCR-45 | help | home#my-home | EN, AR |
| HCR-46 | pack | fbr_ca_requests | EN, AR |

Before the shared changes went in: 122 pass, 26 fail, all 26 "shared" entries. Now, with them in and six entries added for
HCR-08 and HCR-42: **154 entries, 154 pass** on this branch, and all 154 fail at `49455d4`.

## Row 6: the "?" sweeps

The evaluator found that the first version of these sweeps stopped at the 30-second limit on the old app: each wrong screen was
polled for 5 seconds, so the last screens were never reached. Now each language and group of screens is its own test, each screen is
a named step, and once the screen shows its "?" is read once. No time limit was raised. The event tabs, the My Home tabs and
the language are also checked on screen.

Run against the `49455d4` app files (a scratch copy: that commit's `commons/`, this branch's tests), in Chromium and in WebKit:

`PLAYWRIGHT_LIST_PRINT_STEPS=1 npx playwright test hlf-help -g "every app screen|every account step" --workers=2`

Both browsers gave the same result, below: every screen the run printed, with the target each failure reported. The five wrong
screens fail in both languages (the invite result in both its forms) and every other screen passes.

```
✓ every app screen has the ? (en): Commons home, Events, My Home, Organizer Tools
    pass  Commons home: home/#commons-home
    pass  Events list: events/
    pass  an event: Map: events/#map
    pass  back on Events: events/
    pass  an event: List: events/#map
    pass  an event: Sign Up: events/#map
    pass  My Home: Household: home/#my-home
    pass  My Home: Account: home/#my-home
    pass  My Home: App: home/#app
    pass  Fix House Details: getting-started/#claim-home
    pass  Organizer Tools: locked: organizers/#get-access
    pass  Organizer Tools: unlocked: organizers/
    pass  Account: already signed in: getting-started/#sign-in
✓ every app screen has the ? (en): Bookings, Pets, The Community, Marketplace
    pass  Bookings list: bookings/
    pass  a place: bookings/#book
    pass  Pets list: pets/
    pass  a pet: pets/#report-seeing
    pass  adding a pet: pets/#add-pet
    pass  editing a pet: pets/#add-pet
    pass  The Community: community/
    pass  a Community info page: community/#info
    pass  Marketplace: marketplace/#buy-sell
    pass  a sale listing: marketplace/#buy-sell
    pass  Borrow: marketplace/#borrow
    pass  My Listings: marketplace/#my-listings
    pass  Buy & Sell, by its tab: marketplace/#buy-sell
    pass  Borrow, by its tab: marketplace/#borrow
    pass  a borrow listing: marketplace/#borrow
    pass  a new listing: marketplace/#post-listing
✘ every app screen has the ? (en): claim, household invite, pin, Stay in the Loop
    pass  Claim Your Home: getting-started/#claim-home
    FAIL  Household Invite: expected home/#household, opens home/#my-home
    FAIL  invite result: waiting for approval: expected home/#household, opens home/#my-home
    FAIL  invite result: an error: expected home/#household, opens home/#my-home
    pass  Pin Your Home: getting-started/#pin-home
    pass  Stay in the Loop: notifications/#turn-on
✘ every account step has the ? (en): signed out
    pass  Commons, signed out: getting-started/
    pass  Sign In: getting-started/#sign-in
    pass  Forgot password: getting-started/#forgot-password
    pass  Join: community code: getting-started/#code
    FAIL  Join: Create Your Account: expected getting-started/#account, opens getting-started/#code
✘ every account step has the ? (en): steps a member is sent back to
    FAIL  Your Name: expected getting-started/#account, opens getting-started/#code
    FAIL  Already in Another Community: expected getting-started/#account, opens getting-started/#sign-in
    pass  the terms changed: getting-started/#terms-change
✓ every account step has the ? (en): a new password from a reset link
    pass  new password: getting-started/#forgot-password
✓ every app screen has the ? (ar): Bookings, Pets, The Community, Marketplace
    pass  Bookings list: bookings/
    pass  a place: bookings/#book
    pass  Pets list: pets/
    pass  a pet: pets/#report-seeing
    pass  adding a pet: pets/#add-pet
    pass  editing a pet: pets/#add-pet
    pass  The Community: community/
    pass  a Community info page: community/#info
    pass  Marketplace: marketplace/#buy-sell
    pass  a sale listing: marketplace/#buy-sell
    pass  Borrow: marketplace/#borrow
    pass  My Listings: marketplace/#my-listings
    pass  Buy & Sell, by its tab: marketplace/#buy-sell
    pass  Borrow, by its tab: marketplace/#borrow
    pass  a borrow listing: marketplace/#borrow
    pass  a new listing: marketplace/#post-listing
✓ every app screen has the ? (ar): Commons home, Events, My Home, Organizer Tools
    pass  Commons home: home/#commons-home
    pass  Events list: events/
    pass  an event: Map: events/#map
    pass  back on Events: events/
    pass  an event: List: events/#map
    pass  an event: Sign Up: events/#map
    pass  My Home: Household: home/#my-home
    pass  My Home: Account: home/#my-home
    pass  My Home: App: home/#app
    pass  Fix House Details: getting-started/#claim-home
    pass  Organizer Tools: locked: organizers/#get-access
    pass  Organizer Tools: unlocked: organizers/
    pass  Account: already signed in: getting-started/#sign-in
✘ every app screen has the ? (ar): claim, household invite, pin, Stay in the Loop
    pass  Claim Your Home: getting-started/#claim-home
    FAIL  Household Invite: expected home/#household, opens home/#my-home
    FAIL  invite result: waiting for approval: expected home/#household, opens home/#my-home
    FAIL  invite result: an error: expected home/#household, opens home/#my-home
    pass  Pin Your Home: getting-started/#pin-home
    pass  Stay in the Loop: notifications/#turn-on
✘ every account step has the ? (ar): signed out
    pass  Commons, signed out: getting-started/
    pass  Sign In: getting-started/#sign-in
    pass  Forgot password: getting-started/#forgot-password
    pass  Join: community code: getting-started/#code
    FAIL  Join: Create Your Account: expected getting-started/#account, opens getting-started/#code
✘ every account step has the ? (ar): steps a member is sent back to
    FAIL  Your Name: expected getting-started/#account, opens getting-started/#code
    FAIL  Already in Another Community: expected getting-started/#account, opens getting-started/#sign-in
    pass  the terms changed: getting-started/#terms-change
✓ every account step has the ? (ar): a new password from a reset link
    pass  new password: getting-started/#forgot-password
88 screens reached, 76 pass, 12 fail  ·  Chromium: 6 failed, 6 passed (6.4s)  ·  WebKit: 6 failed, 6 passed (10.7s)
```

"Every map entry reaches a real page" also fails on the old app, because the two new keys aren't there. On this branch every
sweep passes.

## Rows 3, 4, 5 and 8

- **Row 3, search:** "everyone signed up" and «كل المسجّلين» in `commons/`: no hits, now that
  shared change 1 is in. `jc_event_get`
  (`20261111160000_hh_remove_home_hiding.sql`) sends answers and notes to every member for a homes event, and no entries at
  all for a one-place event, only the household count.
- **Row 4, order of steps against the code:**

| Steps | Code |
|---|---|
| Sign-up: home button, questions, note, Save | `events/events.js:478` (button), `:510-528` (questions), `:529` (note), `:531` (Save) |
| Claim: tick box, then Continue; none on the pin step | `home/home.js:317` (box), `:321` (Continue) |
| Add an admin: email, Find, roles, Give Access | `admin/admins.js:70`, `:72`, `:81`, `:84` |
| Household invite: tick box, then Join | `home/home.js:713` (box), `:714` (Join); a new member gives the community code first, when joining |

- **Row 5, hand check of changed lines:** every path (→ / ←) in a changed Help line is made of `{{keys}}`, except the
  iPhone Settings path. "Commons" there equals `short_name` in `manifest.webmanifest`.
- **Row 8, search for promises in changed lines** ("third part", "no ads", "first-party", «طرف ثالث», «أطراف ثالثة»):
  no hits.

## Row 12: screenshots looked at (phone width, stubbed backend)

All eight changed pages, EN and AR (16 pictures): nothing clipped, no sideways scroll, sub-bullets indented, Arabic right to
left. Saved in `docs/qa/hcr/`, each page cut into columns: `events`, `home`, `getting-started`, `privacy`,
`organizers-events`, each `-en.png` and `-ar.png`. Looked at but not saved: notifications, organizers, organizers/community.

## Code review of the build (35264ab): 0 critical, 2 high, 3 medium, 2 low

| # | Severity | Finding | Disposition |
|---|---|---|---|
| 1 | High | Help › Events didn't say neighbours can see your answers | **Fixed**, EN + AR, with the one-place exception. The table checks both sentences and their order |
| 2 | High | "A tile for each section" is false: Marketplace, Borrow and Cats have none while off | **Fixed**: names the four that always have a tile (`assets/landing.js:366-368`). No other page or shared text claims it |
| 3 | Medium | "Neighbours see your house number, nothing else" contradicts event answers and notes | **Fixed**: limited to the community map |
| 4 | Medium | Tab names typed by hand on changed lines | **Fixed**: four EN and four AR lines use `{{adm_tab_community}}` / `{{adm_tab_events}}` |
| 5 | Medium | The row 10 test passed on a half-made shared edit | **Fixed**: each waiting string must equal today's text exactly (`WAITING`). Proved by changing one word in a scratch copy: the test fails and names HCR-01 |
| 6 | Low | A third copy of the string and Help loaders | **Fixed**: `strings-load.js` has `loadStrings(root)` and `loadHelp(root)`; both specs use them |
| 7 | Low | The table pins wording and reads a plan document | **Accepted**: contract rows 1 and 2 ask for both. The contract is now found by name anywhere under `docs/`, so moving it doesn't break the test |

Also from the review: the sign-ups file has no map locations for a one-place event (`admin/events.js:324`). Both Help pages now
say so. Shared text 9 is unchanged, with the exact wording noted as a suggestion.

## Found while proving the patch

- **`account.spec.js` had two more lines with the old "?" targets** (the account step and the name step), which failed three
  tests with the patch applied. Both are now in the shared changes and the patch.
- **`sgn-signup.spec.js` asserted finding HCR-03 itself**, that the map tick box is on the pin step, so it failed on this branch.
  It now expects the box in the claim section and not in the pin section.

## Tests (local, 2 workers, one run at a time)

| Where | Run | Result |
|---|---|---|
| Branch | hlp-help, hlf-help, strings-parity, home-v2 (Chromium + WebKit) | 325 passed |
| Branch | the same four plus sgn-signup (Chromium + WebKit) | 363 passed |
| Branch | every other spec (Chromium) | 1788 passed |
| Scratch copy, patch applied | hlp-help, hlf-help, strings-parity, home-v2 (Chromium + WebKit) | 325 passed |
| Scratch copy, patch applied | account, admin, modules, home, help, sign-up, consent, events and landing specs (Chromium) | 924 passed, 2 failed: the sgn-signup test above. After its fix, sgn-signup: 19 passed |

`bash .claude/verify.sh`: green. Full suite on both browsers: GitHub, on the PR.

---

# Zeeshan's answers applied (2026-12-25)

| Question | Answer | What changed |
|---|---|---|
| 15 shared text fixes | "Agree with all" | All applied, as written in `HCR-shared-changes.md` |
| D1, "What You Can Do Here" | "Maybe have a coming soon badge next to those?" | Every row stays. A row whose section is off has the tiles' Coming Soon badge after its text, and dims like the tile |
| D2, signed-out front page | "No because that page exists for other communities in the future too. So list all without coming soon." | Nothing. Closed as decided |
| D3, privacy Help page | "Agree" | Text kept, one bullet added first under "What neighbours see". The related link to The Community is gone from Organizers › Community, because shared Help pages don't read the section switches |

**Badge evidence**
- The new `home-v2.spec.js` test (EN and AR) failed on the old code (no badge) and passes now. It checks which rows have
  the badge, that row and tile agree, that a screen reader gets the text and then "Coming Soon", that nothing is tappable, that
  the badge has the tile badge's computed look, that 320, 375 and 390 px have no overflow and keep the badge on one line, and that
  switching Bookings on removes its badge.
- Pictures looked at beside the Explore tiles: `docs/qa/hcr/badge-home-390-375-320-en.png` and `-ar.png`. Same badge, inline
  after the text, right to left in Arabic, no broken text. `home` and `privacy` pictures retaken.

**The badge's look, asked for the same day.** Asked whether they accept that the badge also changed the shared file that draws the
box and the one that styles it, Zeeshan answered: "Yes on the badge but it needs to be in line with the latest branding".
- Both Coming Soon badges on the signed-in home, tiles and rows, now take the rebrand's neutral label from one rule,
  `.chip.soon` in `home.css`: 12 px, bold, padding 3 px 9 px, the theme's muted text and line colours. The shared `.chip` and the
  front page's "Opens Soon" are unchanged; the other labels follow in RBR stage 3.
- The HCR-08 test now checks those values in both places. It failed on the code before this change (`b30079c`: 11.5 px, regular
  weight, no vertical padding) and passes now, EN and AR.
- Fit, checked by the test and looked at in the two retaken `badge-home` pictures: one line at 390, 375 and 320 px, nothing clipped or
  touching, no sideways scroll. At 320 px in English the tile's badge used to break into two lines; it now sits under the icon.

**Row 11, code changes read line by line:** `account/account.js`, `home/home.js` and `assets/api.js` (the "?" targets only);
`assets/landing.js`, `assets/blocks.js` and `assets/home.css` (the badge only, allowed by the `Re-agreed` line).

**Tests**

| Run | Where | Result |
|---|---|---|
| Affected specs, Chromium | MacBook, 2 workers | 1169 passed, 0 failed |
| Affected specs, WebKit | Mac mini, 2 workers, same files (checksums compared) | 1149 passed, 1 failed (not from this branch, see below) |
| `.claude/verify.sh` | MacBook | green (rule checks) |

WebKit was first tried on the MacBook, after Chromium in the same run: 226 passed, then 36 in a row hit the 30-second limit while
the Mac was overloaded (load 40, 12 GB of swap in use). That run was stopped and all of WebKit was run again on the Mac mini.

**The one WebKit failure** is `rcn.spec.js:231`, row 10 in Arabic. It fails the same way on the Mac mini with untouched `main`
code (`49455d4`), run alone. The test expects the date "1 يناير 2099" and the page shows "1 يناير، 2099". The mini runs macOS
27.2 and the MacBook 26.4, so a newer system date format is the likely cause; that is not confirmed. The same failure also reports an
empty reply for `api.js` in the test's own route; its cause wasn't looked into. Not changed here.

**Row 6 test fix and badge look, final files**

| Run | Where | Result |
|---|---|---|
| hlf-help, home-v2, hlp-help and -links, evl, frm, landing, hds, a11y, section-names, Chromium | MacBook, 2 workers | 378 passed |
| The same specs, WebKit | Mac mini, 2 workers | 369 passed |
| The "?" sweeps five times over, Chromium | MacBook, 2 workers | 60 passed |
| `.claude/verify.sh` | MacBook | green (rule checks) |

Full suite on both browsers: GitHub, on the PR.

## Code review (code-reviewer, at 84ed4f4): 0 critical, 0 high, 1 medium, 2 low
Both highs from the review at 35264ab are confirmed fixed, EN and AR. Static table re-run by the reviewer: 154/154 pass here, 154/154
fail on `49455d4`.

| Severity | Finding | Disposition |
|---|---|---|
| Medium | The sign-up form's note line says everyone in the community can see the note; at a one-place event neighbours never get it (`strings/events.js:64`, `:314`) | **Accepted by Zeeshan**: told that text 1 overstates this for one-place events, he answered "Agree with all". It warns about more than is shared; Help explains the exception |
| Low | The privacy page's list of what the organizers' download holds leaves out homes that withdrew (`content-start.js:545`, `:603`) | **Deferred** to TAP's PR, which edits the same Help pages right after this one |
| Low | Other empty "For You" lines still promise sections that may be off (`hv2.js:29-31`, `:71-73`) | **Deferred**: not reachable with only Events on; ROADMAP line in TAP's PR |
| Merge order | "can see your answers" is broader than the live rule for typed answers | TAP's PR adds the exact lines right after this one |

## Plan conformance
| Plan row | Plan said | FOLLOWED / NOT FOLLOWED | Evidence |
|---|---|---|---|
| Screen → Help table | Five screens fixed, the rest unchanged | FOLLOWED | `account.js:241-244`, `home.js:59-61,710`, `api.js:488` |
| 1, 2 | Every finding fixed EN + AR; every entry fails on the old text | FOLLOWED | `hcr-rows.js`: 154/154 pass here, 154/154 fail on `49455d4` |
| 3 | Who sees a sign-up | FOLLOWED | `content-sections.js:26,29,104,107` |
| 4, 5 | Steps in app order; labels exact | FOLLOWED | Order and label entries in `hcr-rows.js` |
| 6 | "?" targets | FOLLOWED | `hlf-help.spec.js` sweeps |
| 7, 8 | EN and AR same shape; house style, no privacy promise | FOLLOWED | `hlp-help.spec.js`, `strings-parity.spec.js` |
| 9, 10 | Shared changes written up and applied as approved | FOLLOWED | All 15 match `HCR-shared-changes.md` |
| 11 | Only the listed files | FOLLOWED | File list; badge files under `Re-agreed` |
| 12, 13 | Phone pictures; full suite | FOLLOWED | `docs/qa/hcr/`; GitHub on the PR |
| 14 | HCR-08 and HCR-42 closed | FOLLOWED | Answers quoted in the contract |

Duplication: none found. The badge reuses `.chip`, the tiles' dimming rule and the shared `jcExplainHtml`.

## GitHub, on the pull request (at 5d49250, with main merged in)
Run 51776417833: `e2e` (2 shards) and `e2e-webkit` (3 shards) green. The run before it, on 10843a0, had no failed test: shard 2 hit the job's
15-minute limit on a slow machine after 807 passed.

**At b61eaa7 (badge look and split "?" sweeps):** run 51782553300, every check green. `e2e` 934 + 933 passed, `e2e-webkit` 608 + 608 + 608
passed, no failed or flaky test. WebKit shard 1 needed a second attempt: in the first, "Install WebKit" hung until the job's 20-minute limit
and no test ran, so only that shard was started again, on the same commit.

## Code review of the badge and "?" sweep round (code-reviewer, at b61eaa7): 0 critical, 0 high, 0 medium, 2 low
Zeeshan saw the retaken badge pictures and approved the commit. All contract rows FOLLOWED, except row 13, which waited for GitHub.
No duplication found. `chipHtml` has one caller that passes it, and the label is escaped there.

| Severity | Finding | Disposition |
|---|---|---|
| Low | At 320 px in English the badge sits under the icon, so titles in one tile row don't line up (`home.css:99`) | **Accepted**: only on the narrowest phones; it replaces a badge broken over two lines. RBR stage 3 redraws the tiles |
| Low | A screen that never renders still stops the screens after it in its own group (`hlf-x.js:44-46`) | **Accepted**: the test fails either way. A wrong "?" target, which row 6 is about, no longer hides the next screen |

## Evaluator
Round 1 (final), HEAD b30079c, contract 63bf86a6: **NOT READY**. Row 6 is fixed in b61eaa7 (see "Row 6: the "?" sweeps"); row 11 was
answered by Zeeshan and is quoted in the contract.

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Every Help / pack finding fixed, EN + AR | PASS | Local Playwright run (Chromium): "172 passed", with "HCR row 1: every fix in Help and the string packs is in, EN + AR, and the list matches the contract" in the output. New test, read: it checks gone / now / order / labels per finding and compares its IDs with the contract's map. `node tests/e2e/specs/hcr-rows.js commons` → "154 entries, 0 fail, 154 pass" |
| 2 | The table catches each finding on the old text | PASS | I ran the table on `commons/` extracted from `49455d4` → "154 entries, 154 fail, 0 pass", shared halves included. The review note's list has no lines for HCR-08 and HCR-42, which were added later. It only says all 154 fail, which I confirmed |
| 3 | Who sees a sign-up | PASS | HCR-01 entries pass. A search for "everyone signed up" / «كل المسجّلين» in `commons/` finds nothing. My pictures of Events and Who Sees What show the answers + note wording and the household-count line for one-place events. **Caveat:** see note A |
| 4 | Steps in app order | PASS | Order entries for HCR-03, 04, 06 and 21 pass. I compared them with the code: `events.js` (home button, then fields, note, Save), `home.js` claim form (box before Continue), `admins.js` (email, Find, roles, Give Access), `home.js` `acceptInvite` (box before Join) |
| 5 | Labels exact, keys used | PASS | "every {{key}} in the guide is a real app string …" is green and the label entries pass. `manifest.webmanifest` `short_name` is "Commons". My scan of added Help lines found one typed section name, "only while Events is switched on". I read it as a mention of the section, not a quoted button |
| 6 | "?" opens the right section on every listed screen | **FAIL** | **The Check holds on this branch, but one named proof does not.** On HEAD, "every app screen has the ?", "every account step has the ?" and "every map entry …" are green. No section id changed (102 sections compared). Against the `49455d4` app, both sweeps stop at "Test timeout of 30000ms exceeded", because each wrong screen waits 5 s. Never reached in Arabic: the invite error result, Pin Your Home, Stay in the Loop, the changed terms. Never reached in EN or AR: the new-password step. Two extra "one ?" errors also appear, at the point of the timeout. So the run does not show "pass on every other", and "each screen is checked even when an earlier one fails" is not true of the test as committed. The review note gives a summary, not the output |
| 7 | EN and AR same shape | PASS | The 13 "`<page>`: EN has its topics …" tests, the strings-parity tests and the new same-{{keys}} comparison are green. My own comparison of 102 sections found no difference in ids or nesting |
| 8 | House style, no privacy promise | PASS | "HLB: instructions are bullets …", "HLB: no Help page has a long paragraph …" and "HLB review 10 …" are green. No promise wording (EN or AR) in the added lines under `commons/` |
| 9 | Shared-changes file is exact | PASS | By script: all 43 "before" blocks appear exactly once in the files as they were before the changes went in. All 13 shared IDs are present, plus HCR-08 and HCR-42 in the ROADMAP entry. Reasons, tests and old-word tests are listed |
| 10 | Approved shared changes applied | PASS | "HCR row 10: the shared fixes are all in, EN + AR" is green. The script finds every string and "?" edit in HEAD. "Agree with all" is quoted in the contract, and I found it in his message in the session log (09:01 UTC). See note B |
| 11 | Nothing outside the scope changes | **HUMAN** | weaker re-agreement: the allowed files grew by `assets/blocks.js` and `assets/home.css` (`landing.js` was already foreseen); new proof: PASS. The file list has nothing else under `commons/` and no migration. The diffs of `account.js`, `home.js` and `api.js` are exactly the edits described. The three badge files hold only the Coming Soon badge and its dimming |
| 12 | Changed Help pages read well on a phone | PASS | I took and opened 16 full-page pictures (8 pages, EN + AR): nothing clipped, sub-bullets indented, Arabic right to left. Main has no app-check flow for Help pages, so I used main's app-check command with each page's path and judged only against the Check. "no page scrolls sideways …" and the axe tests are green locally and in CI |
| 13 | Full browser suite green | PASS | CI run 51776417833, built from `5d49250`. `e2e`: success, 929 + 928 passed. `e2e-webkit`: success, 605 + 605 + 604 passed. No failed or flaky lines. `5d49250` is an ancestor of HEAD, and only two `docs/` files changed since. No `.github/` changes on the branch |
| 14 | HCR-08 and HCR-42 closed | PASS | Both have passing table entries, and his answers to D1, D2 and D3 are quoted (found in the session log). Neither ID is in the ROADMAP. "HCR-08: What You Can Do Here …" is green, EN + AR. My picture of the Commons home shows the badges on Bookings, Pets and The Community and none on Events |

PASS 12 · FAIL 1 · DEFERRED 0 · HUMAN 1 · CI-LATER 0 → NOT READY

Round 2 (final), HEAD 71aa15a, contract ddea722b: 13 PASS, row 11 HUMAN (its answer is Zeeshan's to give at the merge).

| # | Check (short) | Verdict | Evidence |
|---|---|---|---|
| 1 | Every Help / pack finding fixed, EN + AR | PASS | Local Playwright run (Chromium): "182 passed", 0 failed. "HCR row 1: every fix in Help and the string packs is in, EN + AR, and the list matches the contract" is in the output. The test is new. I read it: it checks gone / now / order / labels per finding and compares its IDs with the contract's map. `node tests/e2e/specs/hcr-rows.js commons` → "154 entries, 0 fail, 154 pass" |
| 2 | The table catches each finding on the old text | PASS | I ran the table on `commons/` extracted from `49455d4` → "154 entries, 154 fail, 0 pass", shared halves included. The review note now lists every ID, half and place, including HCR-08 and HCR-42 |
| 3 | Who sees a sign-up | PASS | HCR-01 entries pass. A search for "everyone signed up" / «كل المسجّلين» in `commons/` finds nothing. My pictures of Events and Who Sees What show the answers + note wording and the one-place household count. **Caveat:** note A |
| 4 | Steps in app order | PASS | Order entries for HCR-03, 04, 06 and 21 pass. Compared with the code: `events.js` (home button, questions, note, Save), `home.js` claim form (box before Continue), `admins.js` (email, Find, roles, Give Access), `home.js` invite (box before Join) |
| 5 | Labels exact, keys used | PASS | "every {{key}} in the guide is a real app string …" is green and the label entries pass. `manifest.webmanifest` `short_name` is "Commons". I read every added Help line: the only typed section name is "only while Events is switched on", a mention of the section and not a quoted button |
| 6 | "?" opens the right section on every listed screen | PASS | HEAD: all 12 "every app screen has the ?" / "every account step has the ?" tests, "every map entry …" and "every link on every Help page resolves …" are green. Old app (`49455d4` `commons/`, checked identical, with this branch's tests): 6 failed, 6 passed in 6.2 s, no timeout. The 12 failures are Create Your Account, Your Name, Already in Another Community, Household Invite and both invite results, each in EN and AR. Every other listed screen was reached and passed, including those after a failure (Pin Your Home, Stay in the Loop, terms changed, new password). The note now has the per-screen output. Section ids are the same in old and new (102 sections). `account.spec.js` target changes follow the contract |
| 7 | EN and AR same shape | PASS | The 13 "`<page>`: EN has its topics …" tests, 8 strings-parity tests and the same-{{keys}} comparison are green. My own comparison of 102 sections: 0 differences in ids or nesting |
| 8 | House style, no privacy promise | PASS | "HLB: instructions are bullets …", "HLB: no Help page has a long paragraph …" and "HLB review 10 …" are green. No promise wording (EN or AR) in the added lines under `commons/` |
| 9 | Shared-changes file is exact | PASS | By script: all 41 blocks before the ROADMAP section have a "before" that appears exactly once in the files at `4f6a0ff`, just before they were applied. All 13 shared IDs are present, plus HCR-08 and HCR-42 in the ROADMAP entry. Reasons, tests and old-word tests are listed |
| 10 | Approved shared changes applied | PASS | "HCR row 10: the shared fixes are all in, EN + AR" is green. The script finds every app-string and "?" edit in HEAD, and HCR-44 passes in row 6. "Agree with all" is quoted in the contract. **Caveat:** note A |
| 11 | Nothing outside the scope changes | **HUMAN** | weaker re-agreement: the allowed files grew by `assets/blocks.js` and `assets/home.css` (`landing.js` was already foreseen), and the existing tile badge's look changed too; new proof: PASS. The 18 files under `commons/` are all on the agreed or re-agreed list, with no migration. The `account.js`, `home.js` and `api.js` diffs are exactly the edits described. The three badge files hold only the Coming Soon badge, its dimming and a tile top line that may wrap. The second `Re-agreed` line says Zeeshan accepted this. I can't verify who agreed, so the row stays HUMAN |
| 12 | Changed Help pages read well on a phone | PASS | I took and opened 16 full-page pictures (8 pages, EN + AR) in `/private/tmp/claude-501/s/094358194664/scratchpad/app-check-r2/`. Nothing clipped, sub-bullets indented, Arabic right to left. Main has no app-check flow for Help pages, so I used main's app-check command with each page's path and judged only against the Check. "no page scrolls sideways …" is green locally, and the full suite, axe tests included, is green in CI |
| 13 | Full browser suite green | PASS | CI run 51782553300, built from `b61eaa7`, merged with current main `d04ffb5`. `e2e`: success, 934 + 933 passed. `e2e-webkit`: success, 608 + 608 + 608 passed. No failed or flaky lines. `b61eaa7` is an ancestor of HEAD and only `docs/qa/hcr-help-review-2026-12-25.md` changed since. No `.github/` changes on the branch. See note B on the second attempt |
| 14 | HCR-08 and HCR-42 closed | PASS | Both have passing table entries, and the answers to D1, D2 and D3 are quoted in the contract. Neither ID is in the ROADMAP. "HCR-08: What You Can Do Here …" is green, EN + AR. My pictures of the Commons home show the badge on Bookings, Pets and The Community, tile and row, and none on Events |

**For row 11 to be settled:** Zeeshan himself accepts the wider file list. No proof I can run changes that verdict.

**Note A (rows 3 and 10):** the contract's D4 says typed answers have not been sent to neighbours since 2026-12-25. Help on this branch says everyone who opens the event "can see your answers", which is too broad for typed answers if that change is live. I did not check the live database. Row 3 asks for exactly this wording and forbids saying typed answers are hidden, so it passes as written. The correction is promised for TAP's PR. No TAP PR is open yet, and the local TAP branch has no edits under `commons/help/` so far. Until it lands, Help overstates what neighbours see.

**Note B (row 13):** WebKit shard 1 needed a second attempt. In attempt 1 the "Install WebKit" step was cancelled after 20 minutes and the test step was skipped. No test had run, so this is not a retry of a failed test.

**Note C:** HEAD 71aa15a is not pushed. GitHub's PR head is still `b61eaa7`.

**Intent check:** PASS on record for a6fa98df (the contract as added in a48ffee), repo zgauba/commons. No Check or Proof cell has changed since; only the results, the map entries for HCR-08 and HCR-42, the answers and two `Re-agreed` lines.

**Existing tests:** reviewed for weakening. Expected words changed only to the agreed new words. The rewritten "?" sweeps cover more screens than before, and each target is now read once instead of polled.

PASS 13 · FAIL 0 · DEFERRED 0 · HUMAN 1 · CI-LATER 0 → NOT READY

## Merge evidence
TIER: 2
EVALUATOR: NOT READY head=71aa15a5815db2efb164b278e0dca49a39fa8828 contract=ddea722b
CODE-REVIEW: critical=0 high=0 head=b61eaa7f279e8e88ee9c8b4732d9e52a41581a44
