# HCR: shared changes, approved by Zeeshan and applied

Status: **applied 2026-12-25.** Zeeshan on the 15 fixes: "Agree with all". His answers to D1 to D3 are in
`HCR-contract.md`; D1 also needed a small edit in `landing.js`, the last section below. What follows is what he was shown.
`HCR-shared-changes.patch` is the record of the 15 as applied; it can't be applied again. The `SHARED_APPLIED` switch below was
removed once it was on: the tests now simply require every shared fix.

## For Zeeshan: what changes on screen

**Question: OK to apply all of these? Recommended: yes, all.** They correct sentences that are wrong today. Some have a
matching Help page that is already corrected on this branch, so leaving one out would make the app and Help disagree.
If you want different words for one, name its number and only that one changes.

| # | Who reads it, and where | Today | Instead | Why |
|---|---|---|---|---|
| 1 | On the sign-up form, under the note (HCR-01) | Up to 280 characters. Everyone signed up can see it.<br><br>«حتى 280 حرفاً. يراها جميع المشاركين.» | Up to 280 characters. Everyone in your community can see it.<br><br>«حتى 280 حرفاً. يراها كل أعضاء مجتمعك.» | Every member who opens the event can see the note, not only people who signed up. |
| 2 | Organizers, before closing an event (HCR-02) | Closing ends the event: sign-ups stop, the numbers are kept under Past, and nothing is deleted. Type {slug} to confirm.<br><br>«الإغلاق ينهي الفعالية: يتوقف التسجيل، وتُحفظ الأرقام ضمن السابقة، ولا يُحذف شيء. اكتب {slug} للتأكيد.» | Closing ends the event: sign-ups stop and the numbers are kept under Past. Answers and notes are cleared after 30 days. Type {slug} to confirm.<br><br>«الإغلاق ينهي الفعالية: يتوقف التسجيل وتُحفظ الأرقام ضمن السابقة. تُمسح الإجابات والملاحظات بعد 30 يوماً. اكتب {slug} للتأكيد.» | Answers and notes are deleted 30 days after closing, so "nothing is deleted" is untrue. |
| 3 | Community admins, top of the Modules screen (HCR-10) | Residents see only the sections that are on. Switching one off deletes nothing; switch it back on and everything is still there.<br><br>«يرى السكان الأقسام المشغّلة فقط. إيقاف قسم لا يحذف شيئًا؛ أعد تشغيله وستجد كل شيء كما كان.» | Residents can open only the sections that are on. Some that are off show as Coming Soon on the Commons home. Switching one off deletes nothing; switch it back on and everything is still there.<br><br>«لا يفتح السكان إلا الأقسام المشغّلة. وتظهر بعض الأقسام المتوقفة بعلامة «قريباً» في الصفحة الرئيسية. إيقاف قسم لا يحذف شيئًا؛ أعد تشغيله وستجد كل شيء كما كان.» | Some sections that are off still show on the Commons home, marked Coming Soon. |
| 4 | Community admins, when switching a section off (HCR-10) | Switch {m} off? Residents won't see it until you switch it back on. Nothing is deleted.<br><br>«إيقاف {m}؟ لن يراه السكان حتى تعيد تشغيله. لن يُحذف أي شيء.» | Switch {m} off? Residents can't open it until you switch it back on. Nothing is deleted.<br><br>«إيقاف {m}؟ لن يتمكن السكان من فتحه حتى تعيد تشغيله. لن يُحذف أي شيء.» | Same: residents may still see it, but can't open it. |
| 5 | Residents with no home yet, on the Account page (HCR-11) | Next step: claim your home. That screen arrives with the next update.<br><br>«الخطوة التالية: سجّل منزلك. تصل هذه الشاشة مع التحديث القادم.» | Next step: claim your home.<br><br>«الخطوة التالية: سجّل منزلك.» | That screen already exists. |
| 6 | Community admins, in App Health & Notices (HCR-17) | A household left. If they knew the community code, consider changing it.<br><br>«غادرت أسرة. إن كانت تعرف رمز المجتمع، فكّر في تغييره.» | Someone left this home. If they knew the community code, consider changing it.<br><br>«غادر أحد الأعضاء هذا المنزل. إن كان يعرف رمز المجتمع، فكّر في تغييره.» | It appears when one person leaves, even if others still live there. |
| 7 | Helpers of one event, on a draft (HCR-18) | A community admin publishes it.<br><br>«ينشرها مشرف المجتمع.» | An event organizer or a community admin publishes it.<br><br>«ينشرها منظّم فعاليات أو مشرف مجتمع.» | Event organizers can publish too. |
| 8 | Community admins, in notices (Arabic only) (HCR-19) | «تعذّر إغلاقها تلقائيًا. أغلقها من أدوات المنظّم ← الفعاليات.» | «تعذّر إغلاقها تلقائيًا. أغلقها من أدوات المنظمين ← الفعاليات.» | The Arabic name of Organizer Tools didn't match the button. |
| 9 | Organizers, before downloading sign-ups (HCR-22) | The file has unit numbers, answers and notes. Share it only with the people running the event.<br><br>«يحتوي الملف على أرقام الوحدات والإجابات والملاحظات. شاركه فقط مع منظّمي الفعالية.» | The file has unit numbers, map locations, answers, notes and sign-up times, including homes that withdrew. Share it only with the people running the event.<br><br>«يحتوي الملف على أرقام الوحدات ومواقعها على الخريطة والإجابات والملاحظات وأوقات التسجيل، ومنها المنازل المنسحبة. شاركه فقط مع منظّمي الفعالية.» | The file also holds map locations and times, and people should know before sharing it. |
| 10 | Someone joining a full home (Arabic only) (HCR-33) | «في هذا المنزل 4 أعضاء بالفعل، لذا يلزم أن يوافق مشرف المجتمع على انضمامك.» | «في هذا المنزل 4 أعضاء بالفعل، لذا يلزم أن يوافق مشرف المجتمع على انضمامك. ستدخل فور موافقته.» | The Arabic left out the last sentence, "You'll get in once they do." |
| 11 | Residents, before leaving their home (HCR-36) | Leave {h}? You'll need an invite from someone still living there to rejoin.<br><br>«مغادرة {h}؟ ستحتاج إلى دعوة من أحد سكانه للعودة.» | Leave {h}? If others still live there, you'll need an invite from one of them to rejoin.<br><br>«مغادرة {h}؟ إن بقي فيه أحد فستحتاج إلى دعوة منه للعودة.» | If nobody is left there, they can claim it again without an invite. |
| 12 | Community admins, on the Admins screen (HCR-41) | Fewer than two community admins were added by invite. Invite a second one from a different household, so the community is never left without an admin.<br><br>«أقل من مشرفَين للمجتمع أُضيفا بدعوة. ادعُ مشرفاً ثانياً من منزل آخر، حتى لا يبقى المجتمع بلا مشرف أبداً.» | Fewer than two community admins are added by name. Add a second one from a different household, so the community is never left without an admin.<br><br>«أقل من مشرفَين للمجتمع مضافان بالاسم. أضف مشرفاً ثانياً من منزل آخر، حتى لا يبقى المجتمع بلا مشرف أبداً.» | Admins added by email count too, not only those invited by link. |
| 13 | Community admins, before changing a code (HCR-41) | Change the {s}? The old code stops working now, and everyone who unlocked with it loses access. Admins added by invite keep theirs.<br><br>«تغيير {s}؟ سيتوقف الرمز القديم الآن، وسيفقد كل من فتح به صلاحيته. يحتفظ المشرفون المضافون بدعوة بصلاحياتهم.» | Change the {s}? The old code stops working now, and everyone who unlocked with it loses access. Admins added by email or invite keep theirs.<br><br>«تغيير {s}؟ سيتوقف الرمز القديم الآن، وسيفقد كل من فتح به صلاحيته. يحتفظ المشرفون المضافون بالبريد أو بدعوة بصلاحياتهم.» | Same: admins added by email keep their access. |
| 14 | Community admins, top of the Admins screen (HCR-43) | Everyone who helps run the community, by name. Add a member by their email, or send a one-time invite link; remove anyone with one tap.<br><br>«كل من يساعد في إدارة المجتمع، بالاسم. أضف عضواً ببريده الإلكتروني، أو أرسل رابط دعوة يُستخدم مرة واحدة، وأزل أي شخص بلمسة واحدة.» | Everyone who helps run the community, by name. Add a member by their email, or send a one-time invite link. Removing someone asks you to confirm first.<br><br>«كل من يساعد في إدارة المجتمع، بالاسم. أضف عضواً ببريده الإلكتروني، أو أرسل رابط دعوة يُستخدم مرة واحدة. وعند إزالة أي شخص يُطلب منك التأكيد أولاً.» | The app asks to confirm; it isn't one tap. |
| 15 | Everyone, the "?" at the top of five screens (HCR-44) | Create Your Account and Your Name open Help at "Join with the community code". Already in Another Community opens "Signing in". A household invite, and the screen after answering it, open "My Home" | The first three open "Create your account". The last two open "Your household and invites". Same in Arabic | Each "?" should open the part about the screen you are on |

`{h}`, `{m}`, `{s}` and `{slug}` are filled in by the app: a home, a section, a code's name, an event's short name.

**Not in this list:** D1 to D3, asked separately and answered the same day (`HCR-contract.md`).

**Suggestion for number 9, not applied and not part of the question:** an event in one place has no map locations in its
file. The Help pages now say so. The wording above is not wrong for the other events, so it can stay; if you'd like the
exact version: "The file has unit numbers, map locations (not for an event in one place), answers, notes and sign-up times,
including homes that withdrew. Share it only with the people running the event." «يحتوي الملف على أرقام الوحدات ومواقعها على
الخريطة (إلا في فعالية تُقام في مكان واحد) والإجابات والملاحظات وأوقات التسجيل، ومنها المنازل المنسحبة. شاركه فقط مع منظّمي
الفعالية.»

---

## For the build session: how to apply

`docs/plans/HCR-shared-changes.patch` makes every edit below except the ROADMAP one, in one go (from the repo root, with git's
apply command). It also switches `SHARED_APPLIED` to `true` in `tests/e2e/specs/hcr-rows.js`: from then on the tests require
all of them. If Zeeshan turns one down, leave out its lines and re-agree its row in the contract.

- Every "before" was checked to appear exactly once in its file on this branch.
- Test for the strings: `hlp-help.spec.js` "HCR row 10 …". Test for HCR-44: `hlf-help.spec.js` "every app screen has the ?",
  "every account step has the ?", "every map entry …" and "Join (? and footer)".

### Strings

**HCR-01** · `commons/assets/strings/events.js`

```diff
- ev_note_help: "Up to 280 characters. Everyone signed up can see it."
+ ev_note_help: "Up to 280 characters. Everyone in your community can see it."
```

**HCR-01** · `commons/assets/strings/events.js`

```diff
- ev_note_help: "حتى 280 حرفاً. يراها جميع المشاركين."
+ ev_note_help: "حتى 280 حرفاً. يراها كل أعضاء مجتمعك."
```

**HCR-02** · `commons/assets/strings/admin.js`

```diff
- adm_close_help: "Closing ends the event: sign-ups stop, the numbers are kept under Past, and nothing is deleted. Type {slug} to confirm."
+ adm_close_help: "Closing ends the event: sign-ups stop and the numbers are kept under Past. Answers and notes are cleared after 30 days. Type {slug} to confirm."
```

**HCR-02** · `commons/assets/strings/admin.js`

```diff
- adm_close_help: "الإغلاق ينهي الفعالية: يتوقف التسجيل، وتُحفظ الأرقام ضمن السابقة، ولا يُحذف شيء. اكتب {slug} للتأكيد."
+ adm_close_help: "الإغلاق ينهي الفعالية: يتوقف التسجيل وتُحفظ الأرقام ضمن السابقة. تُمسح الإجابات والملاحظات بعد 30 يوماً. اكتب {slug} للتأكيد."
```

**HCR-10** · `commons/assets/strings/admin.js`

```diff
- adm_md_sub: "Residents see only the sections that are on. Switching one off deletes nothing; switch it back on and everything is still there."
+ adm_md_sub: "Residents can open only the sections that are on. Some that are off show as Coming Soon on the Commons home. Switching one off deletes nothing; switch it back on and everything is still there."
```

**HCR-10** · `commons/assets/strings/admin.js`

```diff
- adm_md_sub: "يرى السكان الأقسام المشغّلة فقط. إيقاف قسم لا يحذف شيئًا؛ أعد تشغيله وستجد كل شيء كما كان."
+ adm_md_sub: "لا يفتح السكان إلا الأقسام المشغّلة. وتظهر بعض الأقسام المتوقفة بعلامة «قريباً» في الصفحة الرئيسية. إيقاف قسم لا يحذف شيئًا؛ أعد تشغيله وستجد كل شيء كما كان."
```

**HCR-10** · `commons/assets/strings/admin.js`

```diff
- adm_md_off_q: "Switch {m} off? Residents won't see it until you switch it back on. Nothing is deleted."
+ adm_md_off_q: "Switch {m} off? Residents can't open it until you switch it back on. Nothing is deleted."
```

**HCR-10** · `commons/assets/strings/admin.js`

```diff
- adm_md_off_q: "إيقاف {m}؟ لن يراه السكان حتى تعيد تشغيله. لن يُحذف أي شيء."
+ adm_md_off_q: "إيقاف {m}؟ لن يتمكن السكان من فتحه حتى تعيد تشغيله. لن يُحذف أي شيء."
```

**HCR-11** · `commons/assets/strings.js`

```diff
- acct_no_home: "Next step: claim your home. That screen arrives with the next update."
+ acct_no_home: "Next step: claim your home."
```

**HCR-11** · `commons/assets/strings.js`

```diff
- acct_no_home: "الخطوة التالية: سجّل منزلك. تصل هذه الشاشة مع التحديث القادم."
+ acct_no_home: "الخطوة التالية: سجّل منزلك."
```

**HCR-17** · `commons/assets/strings/admin.js`

```diff
- adm_h_n_departure: "A household left. If they knew the community code, consider changing it."
+ adm_h_n_departure: "Someone left this home. If they knew the community code, consider changing it."
```

**HCR-17** · `commons/assets/strings/admin.js`

```diff
- adm_h_n_departure: "غادرت أسرة. إن كانت تعرف رمز المجتمع، فكّر في تغييره."
+ adm_h_n_departure: "غادر أحد الأعضاء هذا المنزل. إن كان يعرف رمز المجتمع، فكّر في تغييره."
```

**HCR-18** · `commons/assets/strings/admin.js`

```diff
- adm_publish_note: "A community admin publishes it."
+ adm_publish_note: "An event organizer or a community admin publishes it."
```

**HCR-18** · `commons/assets/strings/admin.js`

```diff
- adm_publish_note: "ينشرها مشرف المجتمع."
+ adm_publish_note: "ينشرها منظّم فعاليات أو مشرف مجتمع."
```

**HCR-19** · `commons/assets/strings/admin.js`

```diff
- adm_h_n_autoclose_failed: "تعذّر إغلاقها تلقائيًا. أغلقها من أدوات المنظّم ← الفعاليات."
+ adm_h_n_autoclose_failed: "تعذّر إغلاقها تلقائيًا. أغلقها من أدوات المنظمين ← الفعاليات."
```

**HCR-22** · `commons/assets/strings/admin.js`

```diff
- adm_csv_help: "The file has unit numbers, answers and notes. Share it only with the people running the event."
+ adm_csv_help: "The file has unit numbers, map locations, answers, notes and sign-up times, including homes that withdrew. Share it only with the people running the event."
```

**HCR-22** · `commons/assets/strings/admin.js`

```diff
- adm_csv_help: "يحتوي الملف على أرقام الوحدات والإجابات والملاحظات. شاركه فقط مع منظّمي الفعالية."
+ adm_csv_help: "يحتوي الملف على أرقام الوحدات ومواقعها على الخريطة والإجابات والملاحظات وأوقات التسجيل، ومنها المنازل المنسحبة. شاركه فقط مع منظّمي الفعالية."
```

**HCR-33** · `commons/assets/strings.js`

```diff
- invite_pending: "في هذا المنزل 4 أعضاء بالفعل، لذا يلزم أن يوافق مشرف المجتمع على انضمامك."
+ invite_pending: "في هذا المنزل 4 أعضاء بالفعل، لذا يلزم أن يوافق مشرف المجتمع على انضمامك. ستدخل فور موافقته."
```

**HCR-36** · `commons/assets/strings.js`

```diff
- mh_leave_confirm: "Leave {h}? You'll need an invite from someone still living there to rejoin."
+ mh_leave_confirm: "Leave {h}? If others still live there, you'll need an invite from one of them to rejoin."
```

**HCR-36** · `commons/assets/strings.js`

```diff
- mh_leave_confirm: "مغادرة {h}؟ ستحتاج إلى دعوة من أحد سكانه للعودة."
+ mh_leave_confirm: "مغادرة {h}؟ إن بقي فيه أحد فستحتاج إلى دعوة منه للعودة."
```

**HCR-41** · `commons/assets/strings/admin.js`

```diff
- adm_ad_warn_two: "Fewer than two community admins were added by invite. Invite a second one from a different household, so the community is never left without an admin."
+ adm_ad_warn_two: "Fewer than two community admins are added by name. Add a second one from a different household, so the community is never left without an admin."
```

**HCR-41** · `commons/assets/strings/admin.js`

```diff
- adm_ad_warn_two: "أقل من مشرفَين للمجتمع أُضيفا بدعوة. ادعُ مشرفاً ثانياً من منزل آخر، حتى لا يبقى المجتمع بلا مشرف أبداً."
+ adm_ad_warn_two: "أقل من مشرفَين للمجتمع مضافان بالاسم. أضف مشرفاً ثانياً من منزل آخر، حتى لا يبقى المجتمع بلا مشرف أبداً."
```

**HCR-41** · `commons/assets/strings/admin.js`

```diff
- adm_rotate_confirm: "Change the {s}? The old code stops working now, and everyone who unlocked with it loses access. Admins added by invite keep theirs."
+ adm_rotate_confirm: "Change the {s}? The old code stops working now, and everyone who unlocked with it loses access. Admins added by email or invite keep theirs."
```

**HCR-41** · `commons/assets/strings/admin.js`

```diff
- adm_rotate_confirm: "تغيير {s}؟ سيتوقف الرمز القديم الآن، وسيفقد كل من فتح به صلاحيته. يحتفظ المشرفون المضافون بدعوة بصلاحياتهم."
+ adm_rotate_confirm: "تغيير {s}؟ سيتوقف الرمز القديم الآن، وسيفقد كل من فتح به صلاحيته. يحتفظ المشرفون المضافون بالبريد أو بدعوة بصلاحياتهم."
```

**HCR-43** · `commons/assets/strings/admin.js`

```diff
- adm_ad_sub: "Everyone who helps run the community, by name. Add a member by their email, or send a one-time invite link; remove anyone with one tap."
+ adm_ad_sub: "Everyone who helps run the community, by name. Add a member by their email, or send a one-time invite link. Removing someone asks you to confirm first."
```

**HCR-43** · `commons/assets/strings/admin.js`

```diff
- adm_ad_sub: "كل من يساعد في إدارة المجتمع، بالاسم. أضف عضواً ببريده الإلكتروني، أو أرسل رابط دعوة يُستخدم مرة واحدة، وأزل أي شخص بلمسة واحدة."
+ adm_ad_sub: "كل من يساعد في إدارة المجتمع، بالاسم. أضف عضواً ببريده الإلكتروني، أو أرسل رابط دعوة يُستخدم مرة واحدة. وعند إزالة أي شخص يُطلب منك التأكيد أولاً."
```

### Where the "?" goes (HCR-44)

`account.js` and `home.js` are not protected, but their two names (`account`, `invite`) exist only once `api.js` has them.
Applied alone they would send the "?" to the Help index, so they wait here and go in together.

**HCR-44** · `commons/assets/api.js`

```diff
-   adminlock: "organizers/#get-access", catreport:
+   account: "getting-started/#account", invite: "home/#household",
+   adminlock: "organizers/#get-access", catreport:
```

**HCR-44** · `commons/account/account.js`

```diff
- /* "?" help per step (D): sign-in, joining (code + account), password reset (forgot + new password), Stay in the loop,
-    and the other steps (already a member, signed in elsewhere) → sign-in */
- var HELP = { signin: "signin", code: "join", account: "join", name: "join", forgot:
+ /* "?" help per step (D): sign-in (and already a member), the community code, your account (creating it, your name, already
+    in another community), password reset (forgot + new password), Stay in the loop */
+ var HELP = { signin: "signin", code: "join", account: "account", name: "account", forgot:
```

**HCR-44** · `commons/account/account.js`

```diff
- elsewhere: "signin", member:
+ elsewhere: "account", member:
```

**HCR-44** · `commons/home/home.js`

```diff
- : current === "loop" ? "loop"
-   : current === "myhome"
+ : current === "loop" ? "loop"
+   : current === "invite" || current === "notice" ? "invite"   /* HCR-44: the invite's question, and its answer */
+   : current === "myhome"
```

**HCR-44** · `commons/home/home.js`

```diff
-   current = "invite";
-   el("view")
+   current = "invite";
+   jcHelp(helpKey());
+   el("view")
```

### Tests that assert the old words or targets

`hlf-help.spec.js` needs no edit: its lines for Create Your Account, the key list and the other four screens already follow
`SHARED_APPLIED`.

**HCR-10** · `tests/e2e/specs/modules.spec.js`

```diff
- Switch Events off? Residents won't see it until
+ Switch Events off? Residents can't open it until
```

**HCR-17** · `tests/e2e/specs/admin-health.spec.js`

```diff
- .toContainText("A household left");
+ .toContainText("Someone left this home");
```

**HCR-18** · `tests/e2e/specs/admin.spec.js`

```diff
- await expect(row).toContainText("A community admin publishes it.");
+ await expect(row).toContainText("An event organizer or a community admin publishes it.");
```

**HCR-18** · `tests/e2e/specs/admin.spec.js`

```diff
- sees Edit and 'a community admin publishes it' — no Publish
+ sees Edit and 'an event organizer or a community admin publishes it' — no Publish
```

**HCR-41** · `tests/e2e/specs/admin-admins.spec.js`

```diff
- "Fewer than two community admins were added by invite"
+ "Fewer than two community admins are added by name"
```

**HCR-41** · `tests/e2e/specs/admin-admins.spec.js`

```diff
- loses access. Admins added by invite keep theirs.
+ loses access. Admins added by email or invite keep theirs.
```

**HCR-44** · `tests/e2e/specs/account.spec.js`

```diff
- /\/help\/getting-started\/#sign-in$/);   // HLF 1b/5
+ /\/help\/getting-started\/#account$/);   // HLF 1b/5, HCR-44
```

**HCR-44** · `tests/e2e/specs/account.spec.js`

```diff
- toHaveText("Create Your Account");
-   await target(/\/help\/getting-started\/#code$/);
-   await page.goto("account/");
+ toHaveText("Create Your Account");
+   await target(/\/help\/getting-started\/#account$/);
+   await page.goto("account/");
```

**HCR-44** · `tests/e2e/specs/account.spec.js`

```diff
- toHaveAttribute("href", /\/help\/getting-started\/#code$/);
+ toHaveAttribute("href", /\/help\/getting-started\/#account$/);
```

**all** · `tests/e2e/specs/hcr-rows.js`

```diff
- const SHARED_APPLIED = false;
+ const SHARED_APPLIED = true;
```

### ROADMAP: HCR-08 and HCR-42 (contract row 14): not used

Zeeshan answered D1 to D3 before the merge, so this text did **not** go into the ROADMAP. Kept for the record.

Only if D1 to D3 are still open at merge. Under R7, "**Re-review all help copy**", after its last line. Not in the patch. If
Zeeshan answers one first, its part is applied in this PR instead and its entry is left out.

**HCR-08, HCR-42** · `docs/plans/ROADMAP.md`

```diff
-   After the last feature (Commons home v2) so it's reviewed once, against the final app.
+   After the last feature (Commons home v2) so it's reviewed once, against the final app.
+   Events + the shared screens: reviewed and fixed 2026-12-25 (HCR, `docs/plans/HCR-contract.md`). Still open, before launch:
+   - [ ] **HCR-08**: "What You Can Do Here" on the Commons home, and the signed-out front page, describe sections that are
+     off as if they can be used. Waits for Zeeshan's D1 (list only the sections that are on?) and D2 (mark the off ones
+     Coming Soon on the front page?).
+   - [ ] **HCR-42**: the shared privacy Help page, the name help and one related link mention pets, bookings, Marketplace,
+     Cats and The Community while they are off. Waits for Zeeshan's D3 (keep them, with a line saying so?).
```

### The Coming Soon badge in "What You Can Do Here" (HCR-08, D1)

Zeeshan: "The coming soon on the boxes is fine. I like that there's explanation in the what you can do section because it
tells the user what eventually will be available. Maybe have a coming soon badge next to those?" That answer is the approval
for the protected file. Test: `home-v2.spec.js` "HCR-08: What You Can Do Here …", EN and AR.

**HCR-08** · `commons/assets/landing.js` (protected), and the comment above it

```diff
- function explainHtml(keys){
-   return jcExplainHtml(keys.map(function(k){ return { icon: k, b: jcT("hv2_x_" + k + "_b"), t: jcT("hv2_x_" + k), attr: { "data-x": k } }; }), {
+ function explainHtml(keys){
+   return jcExplainHtml(keys.map(function(k){
+     var on = fyOn(k);
+     return { icon: k, b: jcT("hv2_x_" + k + "_b"), t: jcT("hv2_x_" + k), chipHtml: on ? "" : soonHtml(),
+       attr: on ? { "data-x": k } : { "data-x": k, "class": "off" } };
+   }), {
+ function soonHtml(){ return '<span class="chip soon">' + esc(jcT("coming_soon")) + '</span>'; }
  function tileHtml(key, enabled){
-   ... (enabled ? '' : '<span class="chip">' + esc(jcT("coming_soon")) + '</span>') ...
+   ... (enabled ? '' : soonHtml()) ...
```

Two unprotected files go with it: `assets/blocks.js` (`jcExplainHtml` draws a row's optional `chipHtml` after its text) and
`assets/home.css` (the tiles' dimming rule also covers `.explain li.off`; `.chip.soon` gives both badges the rebrand's label
style, asked for by Zeeshan the same day; a tile's top line may wrap, so at 320 px the badge sits under the icon).
