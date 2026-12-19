/* Help site text: Start here (HLP). Format: see content.js. EN first, then the AR draft. */
Object.assign(JC_HELP.text, {
  "install": {
    en: { title: "Save Commons as an app and turn on notifications", lede: "Steps for your phone: iPhone, Android Chrome and Samsung Internet. On iPhone, notifications need Commons on your Home Screen first." },
    ar: { title: "احفظ كومنز كتطبيق وفعّل الإشعارات", lede: "خطوات لهاتفك: آيفون، وأندرويد كروم، ومتصفح سامسونج. على الآيفون تحتاج الإشعارات أولاً إلى إضافة كومنز إلى الشاشة الرئيسية." }
  },

  "getting-started": {
    en: {
      title: "Getting started",
      lede: "How to join your community, make your account and claim your home.",
      sections: [
        { id: "code", h: "Join with the community code", b: [
          "Residents get the community code in the community WhatsApp group. On the Commons start page, tap {{community_join}} on your community, type the code under {{join_code_label}} and tap {{join_continue}}.",
          ["note", "A code is for residents only. Don't share it outside the community."] ] },
        { id: "account", h: "Create your account", b: [
          "Under {{join_account_title}}, enter your email, a password (8 or more characters) and your name. Your name is required so organizers and neighbours know who you are: your household, the organizers and the people in a programme you join can see it (see [[privacy]]).",
          "Tick the box to say you have read the {{leg_privacy_title}} and agree to the {{leg_terms_title}}, then tap {{join_create_btn}}.",
          "One email belongs to one community at a time. If it is already in another community, Commons says so and offers {{elsewhere_other}}.",
          "Next comes {{ahs_loop_title}}: an optional step about adding Commons to your Home Screen and notifications. Tap {{ahs_loop_later}} to skip it; you can do it any time ([[install]])." ] },
        { id: "claim-home", h: "Claim your home", b: [
          "On {{claim_title}}, choose your village, the type of home (Villa, Townhouse or Apartment) and your house number (for an apartment, the building and the apartment number), then tap {{claim_continue}}.",
          "If your home already has residents, you can't claim it again. Ask someone who lives there for an invite ([[home#household]])." ] },
        { id: "pin-home", h: "Pin your home on the map", b: [
          "Move the map until the ring sits on your roof, then tap {{pin_save}}. {{pin_locate}} centres the map on where you are.",
          "Tick the box to confirm you understand that neighbours see your home's location on the community map. They see your house number, nothing else.",
          "You can move the pin later in {{tab_my_home}} → {{mh_tab_home}} with {{mh_pin_btn}}." ] },
        { id: "sign-in", h: "Signing in", b: [
          "Use {{nav_sign_in}} with the email and password you joined with. The Commons app on your Home Screen keeps its own sign-in, so sign in once inside it too." ] },
        { id: "forgot-password", h: "If you forget your password", b: [
          "Tap {{acct_forgot}}, enter your email and open the reset link we send you in the same browser, then choose a new password and tap {{recover_btn}}. Links expire after a while; ask for a new one if yours has.",
          "On iPhone, reset links open in Safari, not in the app. Ask for the reset in Safari, set the new password there, then sign in inside the app." ] },
        { id: "app", h: "Save Commons as an app", b: [
          "Commons works in your browser, and works better as an app on your Home Screen: it gets its own icon and opens like an app. On iPhone, notifications only work from the app. The steps for your phone are on [[install]]." ] }
      ],
      related: ["home", "notifications", "privacy"]
    },
    ar: {
      title: "البدء",
      lede: "كيف تنضم إلى مجتمعك وتنشئ حسابك وتسجّل منزلك.",
      sections: [
        { id: "code", h: "الانضمام برمز المجتمع", b: [
          "يحصل السكان على رمز المجتمع في مجموعة واتساب الخاصة بالمجتمع. في صفحة كومنز الرئيسية اضغط {{community_join}} على مجتمعك، واكتب الرمز تحت {{join_code_label}}، ثم اضغط {{join_continue}}.",
          ["note", "الرمز للسكان فقط. لا تشاركه خارج المجتمع."] ] },
        { id: "account", h: "إنشاء حسابك", b: [
          "تحت {{join_account_title}} أدخل بريدك الإلكتروني وكلمة مرور (8 أحرف أو أكثر) واسمك. الاسم مطلوب ليعرف المنظّمون والجيران من أنت: يراه أهل منزلك والمنظّمون والمشاركون في أي برنامج تنضم إليه (انظر [[privacy]]).",
          "ضع علامة في المربع لتؤكد أنك قرأت {{leg_privacy_title}} وتوافق على {{leg_terms_title}}، ثم اضغط {{join_create_btn}}.",
          "البريد الواحد ينتمي إلى مجتمع واحد في كل مرة. إن كان مسجلاً في مجتمع آخر فسيخبرك كومنز بذلك ويعرض {{elsewhere_other}}.",
          "بعدها تظهر خطوة {{ahs_loop_title}}: خطوة اختيارية عن إضافة كومنز إلى الشاشة الرئيسية والإشعارات. اضغط {{ahs_loop_later}} لتخطّيها، ويمكنك فعل ذلك في أي وقت ([[install]])." ] },
        { id: "claim-home", h: "تسجيل منزلك", b: [
          "في {{claim_title}} اختر القرية ونوع المنزل (فيلا أو تاون هاوس أو شقة) ورقم المنزل (وللشقة المبنى ورقم الشقة)، ثم اضغط {{claim_continue}}.",
          "إن كان في منزلك سكان بالفعل فلا يمكنك تسجيله مرة أخرى. اطلب دعوة ممن يسكن فيه ([[home#household]])." ] },
        { id: "pin-home", h: "تثبيت منزلك على الخريطة", b: [
          "حرّك الخريطة حتى تستقر الحلقة على سطح منزلك، ثم اضغط {{pin_save}}. يضع {{pin_locate}} الخريطة على مكانك الحالي.",
          "ضع علامة في المربع لتؤكد أنك تفهم أن الجيران يرون موقع منزلك على خريطة المجتمع. يرون رقم منزلك فقط ولا شيء غيره.",
          "يمكنك نقل الدبوس لاحقاً من {{tab_my_home}} ← {{mh_tab_home}} عبر {{mh_pin_btn}}." ] },
        { id: "sign-in", h: "تسجيل الدخول", b: [
          "استخدم {{nav_sign_in}} بالبريد وكلمة المرور اللذين انضممت بهما. تطبيق كومنز على شاشتك الرئيسية له تسجيل دخول خاص به، فسجّل الدخول مرة داخله أيضاً." ] },
        { id: "forgot-password", h: "إذا نسيت كلمة المرور", b: [
          "اضغط {{acct_forgot}} وأدخل بريدك وافتح رابط إعادة التعيين الذي نرسله إليك في المتصفح نفسه، ثم اختر كلمة مرور جديدة واضغط {{recover_btn}}. تنتهي صلاحية الروابط بعد فترة، فاطلب رابطاً جديداً إن انتهت صلاحية رابطك.",
          "على الآيفون تُفتح روابط إعادة التعيين في سفاري وليس في التطبيق. اطلب إعادة التعيين في سفاري وعيّن كلمة المرور هناك، ثم سجّل الدخول داخل التطبيق." ] },
        { id: "app", h: "احفظ كومنز كتطبيق", b: [
          "يعمل كومنز في المتصفح، ويعمل بشكل أفضل كتطبيق على شاشتك الرئيسية: له أيقونته الخاصة ويُفتح كأي تطبيق. وعلى الآيفون لا تعمل الإشعارات إلا من التطبيق. خطوات هاتفك في [[install]]." ] }
      ],
      related: ["home", "notifications", "privacy"]
    }
  },

  "home": {
    en: {
      title: "Commons home and My Home",
      lede: "What you see when you open Commons, and where to manage your home, your household and your account.",
      sections: [
        { id: "commons-home", h: "The Commons home", b: [
          "{{hv2_fy}} shows what needs you or is new: your to-dos (such as claiming your home or turning on notifications), a booking coming up, a missing pet nearby, sign-ups that opened. A to-do card goes away when you've done it. A news card has {{inb_seen}}: tap it once you've seen it and it is gone, and it comes back only if the thing changes.",
          "{{hv2_explore}} has a tile for each section your community has switched on. Tap a tile to open the section.",
          "The bar at the bottom of the screen takes you between sections and {{tab_my_home}}." ] },
        { id: "my-home", h: "My Home", b: [
          "{{tab_my_home}} has three tabs: {{mh_tab_home}} (your home, its pin and details), {{mh_tab_household}} (the people in your home) and {{mh_tab_account}} (you).",
          "In {{mh_tab_home}}, {{mh_pin_btn}} moves your pin and {{mh_fix}} corrects your house number or village. Your pin is where visitors are sent, so put it at your door." ] },
        { id: "household", h: "Your household and invites", b: [
          "Everyone who lives at your address shares one home. To add someone, open {{mh_tab_household}} and tap {{mh_invite}}. That makes a link to send to the person yourself with {{mh_copy}} or {{mh_share}}. The link works once and expires on the date shown.",
          "The person opens the link, signs in or joins, and taps {{invite_yes}} on {{invite_title}}. A home holds up to 4 members; when it is full, a community admin has to approve the new person and they get in once approved.",
          "To leave your home, tap {{mh_leave}}. You leave, not the home; to come back you need an invite from someone still living there." ] },
        { id: "account", h: "Your account", b: [
          "In {{mh_tab_account}} you can change your name ({{mh_name}}), turn on notifications ({{wp_title}}, see [[notifications]]), choose your bottom bar, send {{fb_title}} to the person who runs Commons, and delete your account.",
          "Your name is required, so organizers and neighbours know who you are. See [[privacy]] for who sees it." ] },
        { id: "bottom-bar", h: "Your bottom bar", b: [
          "Under {{set_title}} you choose which buttons appear in the bar at the bottom, and their order. {{tab_my_home}} is always there, last. Tap {{set_save}} to keep your choice." ] },
        { id: "start-page", h: "Your start page", b: [
          "{{set_start}} sets which page Commons opens on. A link to an event still opens that event, and the Commons button always shows the Commons home." ] },
        { id: "language", h: "English and Arabic", b: [
          "The language button at the top right of every page switches between English and Arabic. Arabic reads right to left. Your choice is remembered on that device." ] },
        { id: "leave-delete", h: "Leaving and deleting", b: [
          "{{mh_leave}} takes you out of your home and keeps your account. {{mh_delete_btn}} deletes your account for good: type DELETE to confirm. Your home and its history stay with the house. You can do either at any time." ] }
      ],
      related: ["getting-started", "notifications", "privacy"]
    },
    ar: {
      title: "الصفحة الرئيسية ومنزلي",
      lede: "ما تراه عند فتح كومنز، وأين تدير منزلك وأسرتك وحسابك.",
      sections: [
        { id: "commons-home", h: "الصفحة الرئيسية لكومنز", b: [
          "يعرض {{hv2_fy}} ما يحتاجك أو ما هو جديد: مهامك (مثل تسجيل منزلك أو تفعيل الإشعارات) وحجزاً قادماً وحيواناً مفقوداً قريباً وفتح التسجيل. تختفي بطاقة المهمة عندما تنجزها. وفي بطاقة الأخبار زر {{inb_seen}}: اضغطه بعد أن ترى الخبر فيختفي، ولا يعود إلا إذا تغيّر الأمر.",
          "في {{hv2_explore}} بطاقة لكل قسم فعّله مجتمعك. اضغط البطاقة لفتح القسم.",
          "الشريط أسفل الشاشة ينقلك بين الأقسام و{{tab_my_home}}." ] },
        { id: "my-home", h: "منزلي", b: [
          "في {{tab_my_home}} ثلاث تبويبات: {{mh_tab_home}} (منزلك ودبوسه وتفاصيله) و{{mh_tab_household}} (من يعيش في منزلك) و{{mh_tab_account}} (أنت).",
          "في {{mh_tab_home}} يحرّك {{mh_pin_btn}} الدبوس ويصحّح {{mh_fix}} رقم منزلك أو قريتك. الدبوس هو المكان الذي يُرسَل إليه الزوار، فضعه عند بابك." ] },
        { id: "household", h: "أسرتك والدعوات", b: [
          "كل من يسكن عنوانك يشارك منزلاً واحداً. لإضافة شخص افتح {{mh_tab_household}} واضغط {{mh_invite}}. يُنشأ رابط ترسله بنفسك إلى الشخص عبر {{mh_copy}} أو {{mh_share}}. يعمل الرابط مرة واحدة وتنتهي صلاحيته في التاريخ المعروض.",
          "يفتح الشخص الرابط ويسجّل الدخول أو ينضم، ثم يضغط {{invite_yes}} في {{invite_title}}. يتسع المنزل لأربعة أعضاء؛ وإذا امتلأ فيجب أن يوافق مشرف المجتمع على الشخص الجديد، ويدخل عند الموافقة.",
          "للخروج من منزلك اضغط {{mh_leave}}. تخرج أنت لا المنزل؛ وللعودة تحتاج دعوة ممن بقي فيه." ] },
        { id: "account", h: "حسابك", b: [
          "في {{mh_tab_account}} يمكنك تغيير اسمك ({{mh_name}}) وتفعيل الإشعارات ({{wp_title}}، انظر [[notifications]]) واختيار شريطك السفلي وإرسال {{fb_title}} إلى من يدير كومنز وحذف حسابك.",
          "اسمك مطلوب ليعرف المنظّمون والجيران من أنت. انظر [[privacy]] لمعرفة من يراه." ] },
        { id: "bottom-bar", h: "شريطك السفلي", b: [
          "تحت {{set_title}} تختار الأزرار التي تظهر في الشريط أسفل الشاشة وترتيبها. يبقى {{tab_my_home}} دائماً في آخرها. اضغط {{set_save}} لحفظ اختيارك." ] },
        { id: "start-page", h: "صفحة البداية", b: [
          "{{set_start}} يحدد الصفحة التي يفتح عليها كومنز. الرابط إلى فعالية يفتح الفعالية دائماً، وزر كومنز يعرض دائماً الصفحة الرئيسية." ] },
        { id: "language", h: "الإنجليزية والعربية", b: [
          "زر اللغة في أعلى كل صفحة يبدّل بين الإنجليزية والعربية. العربية تُقرأ من اليمين إلى اليسار. ويُحفظ اختيارك على ذلك الجهاز." ] },
        { id: "leave-delete", h: "الخروج والحذف", b: [
          "{{mh_leave}} يخرجك من منزلك ويُبقي حسابك. أما {{mh_delete_btn}} فيحذف حسابك نهائياً: اكتب DELETE للتأكيد. يبقى منزلك وسجله مع البيت. يمكنك فعل أيٍّ منهما في أي وقت." ] }
      ],
      related: ["getting-started", "notifications", "privacy"]
    }
  },

  "notifications": {
    en: {
      title: "Notifications",
      lede: "What Commons tells you about, and how to turn it on or off.",
      sections: [
        { id: "kinds", h: "What you are notified about", b: [
          "Today, Events sends these notifications:",
          ["ul", ["{{wp_kind_event_open}}", "{{wp_kind_event_changed}}", "{{wp_kind_event_starting}}", "{{wp_kind_event_todo}} (only for organizers)"]],
          "Each section lists its own notifications under its name as they arrive." ] },
        { id: "turn-on", h: "Turn them on", b: [
          "Go to {{tab_my_home}} → {{mh_tab_account}} → {{wp_title}} and tap {{wp_turn_on}}. Your phone then asks for permission: tap Allow.",
          "On iPhone, notifications only work from the Commons app on your Home Screen, so add Commons to your Home Screen first, open it from the icon, sign in again and then turn them on. The steps are on [[install]]. On Android they work in the browser, and adding Commons to your Home Screen is recommended, not required." ] },
        { id: "sections", h: "Choose what you get", b: [
          "Under {{wp_title}} the notifications are grouped by section. Each section has one switch that turns all of its notifications on or off; it shows {{wp_some_on}} when only some are on. You can also switch single notifications. Organizer notifications show only to organizers.",
          "{{wp_test}} sends a test to your devices." ] },
        { id: "blocked", h: "If notifications are blocked", b: [
          "If you tapped Don't Allow, the phone blocks Commons and the screen says so. On iPhone, open Settings → Notifications → Commons and allow them. In a browser, open the site settings for commons.ae and allow notifications. Then come back and tap {{wp_turn_on}}." ] },
        { id: "for-you", h: "For You and notifications", b: [
          "If notifications are off on your phone, {{hv2_fy}} on the Commons home shows a to-do card that takes you to the steps. When something new arrives it also appears in {{hv2_fy}} as a news card; tapping a notification opens the item, and it stays there until you tap {{inb_seen}}." ] },
        { id: "turn-off", h: "Turn them off", b: [
          "Tap {{wp_turn_off}} in the same place. This turns notifications off on this device only; your other devices keep theirs." ] }
      ],
      related: ["install", "home", "events"]
    },
    ar: {
      title: "الإشعارات",
      lede: "ما الذي يخبرك به كومنز، وكيف تشغّل الإشعارات أو توقفها.",
      sections: [
        { id: "kinds", h: "ما الذي تُشعَر به", b: [
          "اليوم يرسل قسم الفعاليات هذه الإشعارات:",
          ["ul", ["{{wp_kind_event_open}}", "{{wp_kind_event_changed}}", "{{wp_kind_event_starting}}", "{{wp_kind_event_todo}} (للمنظّمين فقط)"]],
          "كل قسم يعرض إشعاراته تحت اسمه عند وصولها." ] },
        { id: "turn-on", h: "تشغيل الإشعارات", b: [
          "اذهب إلى {{tab_my_home}} ← {{mh_tab_account}} ← {{wp_title}} واضغط {{wp_turn_on}}. سيطلب هاتفك الإذن: اضغط السماح.",
          "على الآيفون لا تعمل الإشعارات إلا من تطبيق كومنز على الشاشة الرئيسية، لذا أضف كومنز إلى الشاشة الرئيسية أولاً، ثم افتحه من الأيقونة وسجّل الدخول مرة أخرى وفعّل الإشعارات. الخطوات في [[install]]. وعلى أندرويد تعمل الإشعارات في المتصفح، وإضافة كومنز إلى الشاشة الرئيسية يُنصح بها وليست شرطاً." ] },
        { id: "sections", h: "اختر ما يصلك", b: [
          "تحت {{wp_title}} تُجمَع الإشعارات حسب القسم. لكل قسم مفتاح واحد يشغّل كل إشعاراته أو يوقفها؛ ويعرض {{wp_some_on}} عندما يكون بعضها فقط مفعّلاً. ويمكنك تبديل كل إشعار على حدة. تظهر إشعارات المنظّمين للمنظّمين فقط.",
          "{{wp_test}} يرسل تجربة إلى أجهزتك." ] },
        { id: "blocked", h: "إذا كانت الإشعارات محظورة", b: [
          "إذا ضغطت عدم السماح فسيحظر الهاتف كومنز وستخبرك الشاشة بذلك. على الآيفون افتح الإعدادات ← الإشعارات ← Commons وفعّلها. وفي المتصفح افتح إعدادات الموقع لـ commons.ae واسمح بالإشعارات. ثم عد واضغط {{wp_turn_on}}." ] },
        { id: "for-you", h: "لك والإشعارات", b: [
          "إذا كانت الإشعارات متوقفة على هاتفك فستعرض {{hv2_fy}} في الصفحة الرئيسية بطاقة مهمة تأخذك إلى الخطوات. وعند وصول جديد يظهر أيضاً في {{hv2_fy}} كبطاقة خبر؛ والضغط على الإشعار يفتح العنصر، ويبقى هناك حتى تضغط {{inb_seen}}." ] },
        { id: "turn-off", h: "إيقاف الإشعارات", b: [
          "اضغط {{wp_turn_off}} في المكان نفسه. يوقف هذا الإشعارات على هذا الجهاز فقط؛ وتحتفظ أجهزتك الأخرى بإشعاراتها." ] }
      ],
      related: ["install", "home", "events"]
    }
  },

  "privacy": {
    en: {
      title: "Who sees what",
      lede: "What neighbours, your household, organizers and admins can see, in plain words. The Privacy Policy is the full and binding text.",
      sections: [
        { id: "neighbours", h: "What neighbours see", b: [
          "Neighbours see your house number on the community map, and nothing else. Your name is not shown on the map.",
          "Signing your home up for an event shows your home to everyone who looks at that event, and the optional note you write is visible to everyone signed up. A pet you add is shown with your home.",
          "A booking shows your home to neighbours unless you tick {{bk_private}}; then they only see {{bk_st_booked}}. A Marketplace or Borrow listing shows your home, never your name, and members who open it see the WhatsApp number you gave." ] },
        { id: "household", h: "What your household sees", b: [
          "The people in your home see each other's names. A note an organizer adds to your home's event sign-up is shown to your household and nobody else." ] },
        { id: "organizers", h: "What organizers see", b: [
          "Your name is required so organizers and neighbours know who you are. Your household, the community's organizers and the people in a programme you join (for example Cats feeders) can see it; it is never shown on bookings.",
          "An event organizer sees each signed-up home's house number, its map pin and its answers and notes. They can download the sign-ups as a file with unit numbers, answers and notes; they are asked to share it only with the people running the event." ] },
        { id: "admins", h: "What community admins see", b: [
          "Community admins see the list of homes and their members, with names or masked emails, and can fix an address or a pin. What organizers do is recorded in the {{adm_log_title}}. {{fb_title}} you send is read only by the person who runs Commons, together with your home so they can follow up." ] },
        { id: "your-data", h: "Your choices", b: [
          "You can delete your account at any time with {{mh_delete_btn}}; your home and its history stay with the house. Closing a Marketplace listing deletes the number you gave. {{sort_here}} uses your location only on your phone; it is never saved." ] },
        { id: "policy", h: "The full policy", b: [
          "This page only summarises. What Commons keeps, who processes it and for how long are in the {{leg_privacy_title}}, and the rules for using Commons are in the {{leg_terms_title}}. If this page and the policy ever differ, the policy is the one that counts." ] }
      ],
      related: ["home", "getting-started"]
    },
    ar: {
      title: "من يرى ماذا",
      lede: "ما الذي يراه الجيران وأسرتك والمنظّمون والمشرفون، بكلمات بسيطة. سياسة الخصوصية هي النص الكامل والملزم.",
      sections: [
        { id: "neighbours", h: "ما يراه الجيران", b: [
          "يرى الجيران رقم منزلك على خريطة المجتمع ولا شيء غيره. لا يظهر اسمك على الخريطة.",
          "تسجيل منزلك في فعالية يُظهر منزلك لكل من يطّلع على الفعالية، والملاحظة الاختيارية التي تكتبها يراها كل المسجّلين. والحيوان الذي تضيفه يُعرض مع منزلك.",
          "يُظهر الحجز منزلك للجيران إلا إذا وضعت علامة {{bk_private}}؛ عندها يرون {{bk_st_booked}} فقط. وإعلان السوق أو الاستعارة يُظهر منزلك ولا يُظهر اسمك أبداً، ويرى الأعضاء الذين يفتحونه رقم واتساب الذي أعطيته." ] },
        { id: "household", h: "ما تراه أسرتك", b: [
          "يرى من في منزلك أسماء بعضهم بعضاً. والملاحظة التي يضيفها المنظّم على تسجيل منزلك في فعالية تُعرض لأسرتك ولا يراها أحد غيرها." ] },
        { id: "organizers", h: "ما يراه المنظّمون", b: [
          "اسمك مطلوب ليعرف المنظّمون والجيران من أنت. يراه أهل منزلك ومنظّمو المجتمع والمشاركون في أي برنامج تنضم إليه (مثل مغذّي القطط)؛ ولا يظهر أبداً في الحجوزات.",
          "يرى منظّم الفعالية رقم كل منزل مسجّل ودبوسه على الخريطة وإجاباته وملاحظاته. ويمكنه تنزيل التسجيلات في ملف يحوي أرقام الوحدات والإجابات والملاحظات؛ ويُطلب منه ألا يشاركه إلا مع من ينظّمون الفعالية." ] },
        { id: "admins", h: "ما يراه مشرفو المجتمع", b: [
          "يرى مشرفو المجتمع قائمة المنازل وأعضاءها بالأسماء أو بالبريد المخفي جزئياً، ويمكنهم تصحيح عنوان أو دبوس. ويُسجَّل ما يفعله المنظّمون في {{adm_log_title}}. أما {{fb_title}} الذي ترسله فلا يقرؤه إلا من يدير كومنز، مع منزلك ليتمكن من المتابعة." ] },
        { id: "your-data", h: "خياراتك", b: [
          "يمكنك حذف حسابك في أي وقت بـ{{mh_delete_btn}}؛ ويبقى منزلك وسجله مع البيت. وإغلاق إعلان في السوق يحذف الرقم الذي أعطيته. و{{sort_here}} يستخدم موقعك على هاتفك فقط ولا يُحفظ أبداً." ] },
        { id: "policy", h: "السياسة الكاملة", b: [
          "هذه الصفحة تلخّص فقط. ما يحتفظ به كومنز ومن يعالجه ولمدة كم موجود في {{leg_privacy_title}}، وقواعد الاستخدام في {{leg_terms_title}}. وإذا اختلفت هذه الصفحة عن السياسة فالسياسة هي المعتمدة." ] }
      ],
      related: ["home", "getting-started"]
    }
  }
});
