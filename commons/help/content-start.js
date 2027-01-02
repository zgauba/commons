/* Help site text: Start here (HLP). Format: see content.js. EN first, then the AR draft. */
Object.assign(JC_HELP.text, {
  "install": {
    en: { title: "Install and notifications", lede: "Add to Home Screen, turn on notifications." },
    ar: { title: "التثبيت والإشعارات", lede: "أضفه إلى الشاشة الرئيسية وفعّل الإشعارات." }
  },

  "getting-started": {
    en: {
      title: "Getting started",
      lede: "Join and claim your home.",
      sections: [
        { id: "code", h: "Join with the community code", b: [
          "Residents get the community code in the community WhatsApp group.",
          ["ul", [
            "On the Commons start page, tap {{community_join}} on your community.",
            "Type the code under {{join_code_label}}.",
            "Tap {{join_continue}}." ]],
          ["note", "A code is for residents only. Don't share it outside the community."] ] },
        { id: "account", h: "Create your account", b: [
          ["ul", [
            ["Under {{join_account_title}}, enter:", [
              "Your email.",
              "A password (8 or more characters).",
              "Your name. It is required so your household and the organizers know who you are." ]],
            ["Your household, the organizers and the people in a programme you join can see your name.", [
              "See also: [[privacy]]." ]],
            "Tick the box to say you are 18 or over, have read the {{leg_privacy_title}} and agree to the {{leg_terms_title}}.",
            "Tap {{join_create_btn}}.",
            "Next: claim your home, then pin it on the map." ]],
          ["note", "One email belongs to one community at a time. If yours is in another one, Commons offers {{elsewhere_other}}."] ] },
        { id: "claim-home", h: "Claim your home", b: [
          ["ul", [
            ["On {{claim_title}}, choose:", [
              "Your village.",
              "The type of home: Villa, Townhouse or Apartment.",
              "Your house number (for an apartment, the building and the apartment number)." ]],
            ["Tick “{{cns_home_ack}}”.", [
              "On the community map, neighbours see your house number." ]],
            "Tap {{claim_continue}}." ]],
          ["note", "If your home already has residents, you can't claim it again. Ask someone who lives there for an invite."],
          ["ul", [ "See also: [[home#household]]." ]] ] },
        { id: "pin-home", h: "Pin your home on the map", b: [
          ["ul", [
            ["Move the map until the ring sits on your roof.", [
              "{{pin_locate}} centres the map on where you are." ]],
            "Tap {{pin_save}}.",
            "To move the pin later: {{tab_my_home}} → {{mh_tab_household}} → {{mh_pin_btn}}.",
            ["Last comes {{ahs_loop_title}}, an optional step about adding Commons to your Home Screen, notifications, a digest by email where your community has one, and light or dark.", [
              "Tap {{ahs_loop_later}} to skip it.",
              "You can do it any time: [[install]].",
              "Then the Commons home opens, with {{frmd_k}} cards in {{hv2_fy}} to help you get going." ]] ]] ] },
        { id: "sign-in", h: "Signing in", b: [
          ["ul", [
            "Tap {{nav_sign_in}}.",
            "Use the email and password you joined with.",
            ["The Commons app on your Home Screen keeps its own sign-in.", [
              "Sign in once inside it too." ]] ]] ] },
        { id: "forgot-password", h: "If you forget your password", b: [
          ["ul", [
            "Tap {{acct_forgot}} and enter your email.",
            ["Open the reset link we send you, in the same browser.", [
              "Links expire after a while. Ask for a new one if yours has." ]],
            "Choose a new password and tap {{recover_btn}}." ]],
          "On iPhone, reset links open in Safari, not in the app:",
          ["ul", [
            "Ask for the reset in Safari.",
            "Set the new password there.",
            "Then sign in inside the app." ]] ] },
        { id: "first-visit", h: "Your first time in a section", b: [
          ["ul", [
            "A short box at the top says what you can do there.",
            "Tap {{frm_in_ok}} to hide it on this phone." ]] ] },
        { id: "app", h: "Save Commons as an app", b: [
          ["ul", [
            "Commons works in your browser, and works better as an app on your Home Screen.",
            "Commons isn't in the App Store or Google Play. You save it from your browser.",
            ["As an app:", [
              "It gets its own icon and opens like an app.",
              "On iPhone, notifications only work from the app." ]],
            "The steps for your phone are on [[install]]." ]] ] },
        { id: "terms-change", h: "When the terms change", b: [
          ["ul", [
            "When the Privacy Policy or Terms of Use change in a way that matters, Commons tells you in the app before the change, and asks you to agree again.",
            ["If you don't agree, you can delete your account.", [
              "See also: [[home#leave-delete]]." ]] ]] ] }
      ],
      related: ["home", "notifications", "privacy"]
    },
    ar: {
      title: "البدء",
      lede: "انضم وسجّل منزلك.",
      sections: [
        { id: "code", h: "الانضمام برمز المجتمع", b: [
          "يحصل السكان على رمز المجتمع في مجموعة واتساب الخاصة بالمجتمع.",
          ["ul", [
            "في صفحة كومنز الرئيسية اضغط {{community_join}} على مجتمعك.",
            "اكتب الرمز تحت {{join_code_label}}.",
            "اضغط {{join_continue}}." ]],
          ["note", "الرمز للسكان فقط. لا تشاركه خارج المجتمع."] ] },
        { id: "account", h: "إنشاء حسابك", b: [
          ["ul", [
            ["تحت {{join_account_title}} أدخل:", [
              "بريدك الإلكتروني.",
              "كلمة مرور (8 أحرف أو أكثر).",
              "اسمك. الاسم مطلوب ليعرف أهل منزلك والمنظّمون من أنت." ]],
            ["يرى اسمك أهل منزلك والمنظّمون والمشاركون في أي برنامج تنضم إليه.", [
              "انظر أيضاً: [[privacy]]." ]],
            "ضع علامة في المربع لتؤكد أن عمرك 18 عاماً أو أكثر، وأنك قرأت {{leg_privacy_title}} وتوافق على {{leg_terms_title}}.",
            "اضغط {{join_create_btn}}.",
            "بعدها: سجّل منزلك، ثم ثبّته على الخريطة." ]],
          ["note", "البريد الواحد ينتمي إلى مجتمع واحد في كل مرة. إن كان بريدك في مجتمع آخر فسيعرض كومنز {{elsewhere_other}}."] ] },
        { id: "claim-home", h: "تسجيل منزلك", b: [
          ["ul", [
            ["في {{claim_title}} اختر:", [
              "القرية.",
              "نوع المنزل: فيلا أو تاون هاوس أو شقة.",
              "رقم المنزل (وللشقة المبنى ورقم الشقة)." ]],
            ["ضع علامة على «{{cns_home_ack}}».", [
              "على خريطة المجتمع، يرى الجيران رقم منزلك." ]],
            "اضغط {{claim_continue}}." ]],
          ["note", "إن كان في منزلك سكان بالفعل فلا يمكنك تسجيله مرة أخرى. اطلب دعوة ممن يسكن فيه."],
          ["ul", [ "انظر أيضاً: [[home#household]]." ]] ] },
        { id: "pin-home", h: "تثبيت منزلك على الخريطة", b: [
          ["ul", [
            ["حرّك الخريطة حتى تستقر الحلقة على سطح منزلك.", [
              "يضع {{pin_locate}} الخريطة على مكانك الحالي." ]],
            "اضغط {{pin_save}}.",
            "لنقل الدبوس لاحقاً: {{tab_my_home}} ← {{mh_tab_household}} ← {{mh_pin_btn}}.",
            ["في النهاية تظهر خطوة {{ahs_loop_title}}، وهي خطوة اختيارية عن إضافة كومنز إلى الشاشة الرئيسية والإشعارات والملخص بالبريد إن كان متاحاً في مجتمعك والمظهر الفاتح أو الداكن.", [
              "اضغط {{ahs_loop_later}} لتخطّيها.",
              "يمكنك فعل ذلك في أي وقت: [[install]].",
              "بعدها تُفتح الصفحة الرئيسية لكومنز، وفي {{hv2_fy}} بطاقات {{frmd_k}} لتساعدك على البدء." ]] ]] ] },
        { id: "sign-in", h: "تسجيل الدخول", b: [
          ["ul", [
            "اضغط {{nav_sign_in}}.",
            "استخدم البريد وكلمة المرور اللذين انضممت بهما.",
            ["تطبيق كومنز على شاشتك الرئيسية له تسجيل دخول خاص به.", [
              "سجّل الدخول مرة داخله أيضاً." ]] ]] ] },
        { id: "forgot-password", h: "إذا نسيت كلمة المرور", b: [
          ["ul", [
            "اضغط {{acct_forgot}} وأدخل بريدك.",
            ["افتح رابط إعادة التعيين الذي نرسله إليك في المتصفح نفسه.", [
              "تنتهي صلاحية الروابط بعد فترة. اطلب رابطاً جديداً إن انتهت صلاحية رابطك." ]],
            "اختر كلمة مرور جديدة واضغط {{recover_btn}}." ]],
          "على الآيفون تُفتح روابط إعادة التعيين في سفاري وليس في التطبيق:",
          ["ul", [
            "اطلب إعادة التعيين في سفاري.",
            "عيّن كلمة المرور الجديدة هناك.",
            "ثم سجّل الدخول داخل التطبيق." ]] ] },
        { id: "first-visit", h: "أول زيارة لأي قسم", b: [
          ["ul", [
            "يظهر في أعلى الصفحة مربع قصير يوضح ما يمكنك فعله فيها.",
            "اضغط «{{frm_in_ok}}» لإخفائه على هذا الهاتف." ]] ] },
        { id: "app", h: "احفظ كومنز كتطبيق", b: [
          ["ul", [
            "يعمل كومنز في المتصفح، ويعمل بشكل أفضل كتطبيق على شاشتك الرئيسية.",
            "كومنز غير موجود في App Store أو Google Play. تحفظه من متصفحك.",
            ["كتطبيق:", [
              "له أيقونته الخاصة ويُفتح كأي تطبيق.",
              "على الآيفون لا تعمل الإشعارات إلا من التطبيق." ]],
            "خطوات هاتفك في [[install]]." ]] ] },
        { id: "terms-change", h: "عندما تتغير الشروط", b: [
          ["ul", [
            "عندما تتغير سياسة الخصوصية أو شروط الاستخدام تغييرًا مهمًا، يخبرك كومنز في التطبيق قبل التغيير، ويطلب منك الموافقة مجددًا.",
            ["إذا لم توافق، يمكنك حذف حسابك.", [
              "انظر أيضاً: [[home#leave-delete]]." ]] ]] ] }
      ],
      related: ["home", "notifications", "privacy"]
    }
  },

  "home": {
    en: {
      title: "Home and My Home",
      lede: "Your home, household and account.",
      sections: [
        { id: "commons-home", h: "The Commons home", b: [
          ["ul", [
            ["{{hv2_fy}} shows what needs you or is new:", [
              "Your to-dos, such as claiming your home or turning on notifications. A to-do card goes away when you've done it.",
              "News from the sections your community has switched on, such as sign-ups that opened.",
              "A news card has {{inb_seen}}: tap it once you've seen it and it is gone. It comes back only if the thing changes.",
              "In your first two weeks, {{frmd_k}} cards help you get going: [[notifications#for-you]]." ]],
            ["{{hv2_explore}} always has a tile for {{ev_title}}, {{module_bookings}}, {{module_pets}} and {{module_community}}.", [
              "{{coming_soon}} marks one your community hasn't switched on yet. It doesn't open until then.",
              "Other sections get a tile only once they are switched on.",
              "Tap any other tile to open its section.",
              "Organizers also get an {{tab_admin}} tile, last, that opens {{adm_title}}." ]],
            ["{{hv2_explain}} says what each of those sections is for.", [
              "{{coming_soon}} there also means it isn't switched on yet." ]],
            "The bar at the bottom of the screen takes you between sections and {{tab_my_home}}.",
            ["The ? at the top of every screen opens Help at the part about that screen.", [
              "The Help link at the foot of the page goes to the same place.",
              "Help opens in its own tab, so the screen you were on stays as it was.",
              "In the app saved to your iPhone Home Screen (iOS 17 or later), Help opens in Safari." ]] ]] ] },
        { id: "my-home", h: "{{tab_my_home}}", b: [
          "Three tabs:",
          ["ul", [
            "{{mh_tab_household}}: your home, its pin and details, the people in it, and {{mh_invite}}.",
            "{{mh_tab_app}}: the app: {{mh_organizer}}, notifications, {{dig_title}}, your bottom bar and start page, {{fb_title}}.",
            "{{mh_tab_account}}: you." ]],
          "In {{mh_tab_household}}, at the top:",
          ["ul", [
            ["{{mh_pin_btn}} moves your pin.", [
              "Your pin is where visitors are sent, so keep it on your own roof." ]],
            ["{{mh_fix}} corrects your house number or village.", [
              "You see it only while you are the one member of the home. After that, ask a community admin." ]] ]],
          ["ul", [
            ["{{mh_history}}, at the end of {{mh_tab_household}}, lists the events your home is signed up for.", [
              "Newest first, with the year. Tap one to open it.",
              "It shows only while Events is switched on." ]] ]] ] },
        { id: "household", h: "Your household and invites", b: [
          "Everyone who lives at your address shares one home.",
          ["ul", [
            ["To add someone:", [
              "Open {{mh_tab_household}} and tap {{mh_invite}}.",
              "Send the link to the person yourself with {{mh_copy}} or {{mh_share}}.",
              "The link works once and expires on the date shown." ]],
            ["The person:", [
              "Opens the link.",
              "Signs in or joins. A new member also needs the community code, so send it with the link.",
              "Ticks “{{cns_home_ack}}”.",
              "Taps {{invite_yes}} on {{invite_title}}." ]],
            ["A home holds up to 4 members.", [
              "When it is full, a community admin has to approve the new person. They get in once approved.",
              "Until then, their {{tab_my_home}} says {{mh_wait_label}}. If they claim another home with {{mh_wait_btn}}, the request ends." ]],
            "Everyone already in the home can get a notification when someone joins: {{wp_kind_home_member}}. See [[notifications#kinds]].",
            ["To leave your home, open {{mh_tab_account}} and tap {{mh_leave}}.", [
              "You leave, not the home.",
              "To come back you need an invite from someone still living there. If nobody is, claim it again." ]] ]] ] },
        { id: "account", h: "Your account", b: [
          "In {{mh_tab_account}} you can:",
          ["ul", [
            ["Change your name ({{mh_name}}).", [
              "Your name is required, so your household and the organizers know who you are.",
              "See also: [[privacy]]." ]],
            "{{acct_sign_out}}.",
            "Leave your home ({{mh_leave}}).",
            ["Delete your account ({{mh_delete_btn}}).", [
              "The last community admin is asked to add another admin first.",
              "You can still delete: tap {{mh_delete_anyway}}." ]] ]] ] },
        { id: "app", h: "The app", b: [
          "In {{mh_tab_app}}, each row opens its own screen, and Back returns to the list:",
          ["ul", [
            ["{{mh_organizer}} (only if you have an organizer role) opens {{adm_title}}.", [
              "Given a community admin code? Tap {{mh_have_code}} at the bottom of {{mh_tab_app}}." ]],
            ["{{wp_title}}: turn notifications on or off on this phone, and choose which ones.", [ "See also: [[notifications]]." ]],
            ["{{dig_title}}: one short email, daily or weekly, if your community has it.", [ "See also: [[notifications#digest]]." ]],
            ["{{mha_bar}}: choose the buttons in your bottom bar and the page Commons opens on.", [
              "{{inst_title}} is inside it." ]],
            ["{{mha_theme}}: how Commons looks.", [
              "{{mha_pick_phone}} is the usual setting: Commons is light when your phone is light, and dark when it is dark.",
              "{{mha_pick_light}} or {{mha_pick_dark}} keeps it that way whatever your phone does.",
              "Your choice is saved on that device only.",
              "The pages of some evening events, such as Halloween, are always dark." ]],
            ["{{fb_title}}: send an idea, a problem, a request or a question.", [
              "Pick what it is about in {{fbr_reason}}.",
              "A request, such as {{fbr_reason_event_request}}, also reaches the admins of that section. You can ask only about sections that are on.",
              "Choose whether you may be contacted ({{fbr_ask_contact}}): No, your account email, a WhatsApp number with the country code, or both." ]] ]] ] },
        { id: "bottom-bar", h: "Your bottom bar", b: [
          ["ul", [
            "In {{tab_my_home}} → {{mh_tab_app}} → {{mha_bar}}, choose up to 4 buttons for the bar at the bottom, and their order.",
            "{{tab_my_home}} is the only button that is always there, last.",
            "Organizers can hide or move {{tab_admin}} like any other button. It is on by default, and the {{tab_admin}} tile on the Commons home always opens {{adm_title}}.",
            "Tap {{set_save}} to keep your choice." ]] ] },
        { id: "start-page", h: "Your start page", b: [
          ["ul", [
            "{{set_start}}, on the same screen as your bottom bar, sets which page Commons opens on.",
            ["It doesn't change:", [
              "A link to an event still opens that event.",
              "The Commons button always shows the Commons home." ]] ]] ] },
        { id: "language", h: "English and Arabic", b: [
          ["ul", [
            "The language button at the top right of every page switches between English and Arabic.",
            "Arabic reads right to left.",
            "Your choice is remembered on that device." ]] ] },
        { id: "leave-delete", h: "Leaving and deleting", b: [
          "You can do either at any time.",
          ["ul", [
            "{{mh_leave}} takes you out of your home and keeps your account. You are still in Commons.",
            ["{{mh_delete_btn}} deletes your account for good.", [
              "Type DELETE to confirm.",
              "Your home and its history stay with the house." ]],
            "Signed in, but not in a community? The join screen has {{acct_sign_out_link}} and {{acct_delete_link}}." ]] ] }
      ],
      related: ["getting-started", "notifications", "privacy"]
    },
    ar: {
      title: "الرئيسية ومنزلي",
      lede: "منزلك وأسرتك وحسابك.",
      sections: [
        { id: "commons-home", h: "الصفحة الرئيسية لكومنز", b: [
          ["ul", [
            ["يعرض {{hv2_fy}} ما يحتاجك أو ما هو جديد:", [
              "مهامك، مثل تسجيل منزلك أو تفعيل الإشعارات. تختفي بطاقة المهمة عندما تنجزها.",
              "جديد الأقسام التي فعّلها مجتمعك، مثل فتح التسجيل في فعالية.",
              "في بطاقة الأخبار زر {{inb_seen}}: اضغطه بعد أن ترى الخبر فيختفي. ولا يعود إلا إذا تغيّر الأمر.",
              "في أول أسبوعين لك، تساعدك بطاقات {{frmd_k}} على البدء: [[notifications#for-you]]." ]],
            ["في {{hv2_explore}} دائماً بطاقات {{ev_title}} و{{module_bookings}} و{{module_pets}} و{{module_community}}.", [
              "تعني {{coming_soon}} أن مجتمعك لم يفعّل القسم بعد، ولا يُفتح قبل ذلك.",
              "أما الأقسام الأخرى فلا تظهر بطاقاتها إلا بعد تفعيلها.",
              "اضغط أي بطاقة أخرى لفتح قسمها.",
              "ويجد المنظّمون أيضاً بطاقة {{tab_admin}} في آخرها تفتح {{adm_title}}." ]],
            ["يوضح {{hv2_explain}} فائدة كل قسم من هذه الأقسام.", [
              "وتعني {{coming_soon}} هناك أيضاً أن القسم لم يُفعَّل بعد." ]],
            "الشريط أسفل الشاشة ينقلك بين الأقسام و{{tab_my_home}}.",
            ["علامة ? أعلى كل شاشة تفتح المساعدة عند الجزء الخاص بتلك الشاشة.", [
              "رابط المساعدة أسفل الصفحة يأخذك إلى المكان نفسه.",
              "تُفتح المساعدة في علامة تبويب خاصة بها، فتبقى الشاشة التي كنت فيها كما هي.",
              "في التطبيق المحفوظ على الشاشة الرئيسية لجهاز iPhone (iOS 17 أو أحدث)، تُفتح المساعدة في Safari." ]] ]] ] },
        { id: "my-home", h: "{{tab_my_home}}", b: [
          "ثلاث تبويبات:",
          ["ul", [
            "{{mh_tab_household}}: منزلك ودبوسه وتفاصيله، ومن يعيش فيه، و{{mh_invite}}.",
            "{{mh_tab_app}}: {{mh_organizer}} والإشعارات و{{dig_title}} وشريطك السفلي وصفحة البداية و{{fb_title}}.",
            "{{mh_tab_account}}: أنت." ]],
          "في {{mh_tab_household}}، في الأعلى:",
          ["ul", [
            ["يحرّك {{mh_pin_btn}} الدبوس.", [
              "الدبوس هو المكان الذي يُرسَل إليه الزوار، فأبقِه على سطح منزلك." ]],
            ["يصحّح {{mh_fix}} رقم منزلك أو قريتك.", [
              "يظهر فقط ما دمت العضو الوحيد في المنزل. بعد ذلك اطلب من مشرف المجتمع." ]] ]],
          ["ul", [
            ["يعرض {{mh_history}} في آخر {{mh_tab_household}} الفعاليات التي سُجّل فيها منزلك.", [
              "الأحدث أولاً مع السنة. اضغط فعالية لفتحها.",
              "يظهر فقط عندما يكون قسم الفعاليات مفعّلاً." ]] ]] ] },
        { id: "household", h: "أسرتك والدعوات", b: [
          "كل من يسكن عنوانك يشارك منزلاً واحداً.",
          ["ul", [
            ["لإضافة شخص:", [
              "افتح {{mh_tab_household}} واضغط {{mh_invite}}.",
              "أرسل الرابط بنفسك إلى الشخص عبر {{mh_copy}} أو {{mh_share}}.",
              "يعمل الرابط مرة واحدة وتنتهي صلاحيته في التاريخ المعروض." ]],
            ["الشخص:", [
              "يفتح الرابط.",
              "يسجّل الدخول أو ينضم. يحتاج العضو الجديد أيضاً إلى رمز المجتمع، فأرسله مع الرابط.",
              "يضع علامة على «{{cns_home_ack}}».",
              "يضغط {{invite_yes}} في {{invite_title}}." ]],
            ["يتسع المنزل لأربعة أعضاء.", [
              "إذا امتلأ فيجب أن يوافق مشرف المجتمع على الشخص الجديد، ويدخل عند الموافقة.",
              "حتى ذلك الحين يعرض {{tab_my_home}} لديه {{mh_wait_label}}. وإذا سجّل منزلاً آخر عبر {{mh_wait_btn}} ينتهي الطلب." ]],
            "يمكن أن يصل إشعار إلى كل من في المنزل عند انضمام شخص: {{wp_kind_home_member}}. انظر [[notifications#kinds]].",
            ["للخروج من منزلك افتح {{mh_tab_account}} واضغط {{mh_leave}}.", [
              "تخرج أنت لا المنزل.",
              "للعودة تحتاج دعوة ممن بقي فيه. وإن لم يبقَ أحد فسجّله من جديد." ]] ]] ] },
        { id: "account", h: "حسابك", b: [
          "في {{mh_tab_account}} يمكنك:",
          ["ul", [
            ["تغيير اسمك ({{mh_name}}).", [
              "اسمك مطلوب ليعرف أهل منزلك والمنظّمون من أنت.",
              "انظر أيضاً: [[privacy]]." ]],
            "{{acct_sign_out}}.",
            "مغادرة منزلك ({{mh_leave}}).",
            ["حذف حسابك ({{mh_delete_btn}}).", [
              "يُطلب من آخر مشرف للمجتمع أن يضيف مشرفاً آخر أولاً.",
              "ويمكنك مع ذلك الحذف: اضغط {{mh_delete_anyway}}." ]] ]] ] },
        { id: "app", h: "التطبيق", b: [
          "في {{mh_tab_app}}، يفتح كل صف شاشته الخاصة، وزر الرجوع يعيدك إلى القائمة:",
          ["ul", [
            ["{{mh_organizer}} (إن كان لديك دور منظّم) يفتح {{adm_title}}.", [
              "لديك رمز مشرف المجتمع؟ اضغط {{mh_have_code}} أسفل {{mh_tab_app}}." ]],
            ["{{wp_title}}: شغّل الإشعارات أو أوقفها على هذا الهاتف واختر أنواعها.", [ "انظر أيضاً: [[notifications]]." ]],
            ["{{dig_title}}: رسالة قصيرة واحدة، يومية أو أسبوعية، إن كان الملخص متاحاً في مجتمعك.", [ "انظر أيضاً: [[notifications#digest]]." ]],
            ["{{mha_bar}}: اختر أزرار شريطك السفلي والصفحة التي يفتح عليها كومنز.", [
              "{{inst_title}} موجود بداخله." ]],
            ["{{mha_theme}}: مظهر كومنز.", [
              "{{mha_pick_phone}} هو الإعداد المعتاد: يكون كومنز فاتحاً عندما يكون هاتفك فاتحاً، وداكناً عندما يكون داكناً.",
              "{{mha_pick_light}} أو {{mha_pick_dark}} يثبّت المظهر مهما كان إعداد هاتفك.",
              "يُحفظ اختيارك على ذلك الجهاز فقط.",
              "صفحات بعض الفعاليات المسائية، مثل الهالوين، داكنة دائماً." ]],
            ["{{fb_title}}: أرسل فكرة أو مشكلة أو طلباً أو سؤالاً.", [
              "اختر موضوعها في {{fbr_reason}}.",
              "الطلب، مثل {{fbr_reason_event_request}}، يصل أيضاً إلى مشرفي ذلك القسم. ولا يمكنك الطلب إلا من الأقسام المفعّلة.",
              "اختر هل يمكن التواصل معك ({{fbr_ask_contact}}): لا، أو بريد حسابك، أو رقم واتساب مع رمز الدولة، أو كلاهما." ]] ]] ] },
        { id: "bottom-bar", h: "شريطك السفلي", b: [
          ["ul", [
            "في {{tab_my_home}} ← {{mh_tab_app}} ← {{mha_bar}}، اختر حتى 4 أزرار للشريط أسفل الشاشة، وترتيبها.",
            "{{tab_my_home}} هو الزر الوحيد الذي يظهر دائماً، في آخرها.",
            "يستطيع المنظّمون إخفاء {{tab_admin}} أو نقله كأي زر آخر. وهو ظاهر افتراضياً، وبطاقة {{tab_admin}} في الصفحة الرئيسية لكومنز تفتح {{adm_title}} دائماً.",
            "اضغط {{set_save}} لحفظ اختيارك." ]] ] },
        { id: "start-page", h: "صفحة البداية", b: [
          ["ul", [
            "{{set_start}}، في شاشة شريطك السفلي نفسها، يحدد الصفحة التي يفتح عليها كومنز.",
            ["لا يغيّر:", [
              "الرابط إلى فعالية يفتح الفعالية دائماً.",
              "زر كومنز يعرض دائماً الصفحة الرئيسية." ]] ]] ] },
        { id: "language", h: "الإنجليزية والعربية", b: [
          ["ul", [
            "زر اللغة في أعلى كل صفحة يبدّل بين الإنجليزية والعربية.",
            "العربية تُقرأ من اليمين إلى اليسار.",
            "يُحفظ اختيارك على ذلك الجهاز." ]] ] },
        { id: "leave-delete", h: "الخروج والحذف", b: [
          "يمكنك فعل أيٍّ منهما في أي وقت.",
          ["ul", [
            "{{mh_leave}} يخرجك من منزلك ويُبقي حسابك. وتبقى في كومنز.",
            ["{{mh_delete_btn}} يحذف حسابك نهائياً.", [
              "اكتب DELETE للتأكيد.",
              "يبقى منزلك وسجله مع البيت." ]],
            "سجّلت الدخول ولست في أي مجتمع؟ في شاشة الانضمام {{acct_sign_out_link}} و{{acct_delete_link}}." ]] ] }
      ],
      related: ["getting-started", "notifications", "privacy"]
    }
  },

  "notifications": {
    en: {
      title: "Notifications",
      lede: "What you get, and how to turn it on or off.",
      sections: [
        { id: "kinds", h: "What you are notified about", b: [
          "What each section sends, and when:",
          ["ul", [
            ["{{module_events}}:", [
              "{{wp_kind_event_open}}: About 5 minutes after sign-ups open.",
              "{{wp_kind_event_changed}}: About 10 minutes after the change, if your home is signed up.",
              "{{wp_kind_event_starting}}: About 2 hours before, if your home is signed up.",
              "{{wp_kind_event_todo}} (only for organizers): About 10 minutes after something needs an organizer." ]],
            ["{{module_bookings}}:", [
              "{{wp_kind_booking_cancelled}}: Within a few minutes, when an organizer cancels it or closes the court. Not when your household cancels.",
              "{{wp_kind_booking_soon}}: About 1 hour before. No reminder if you booked less than 90 minutes ahead, or if it starts from 23:00 up to and including 07:00." ]],
            ["{{feat_pets}}:", [
              "{{wp_kind_pet_missing}}: About 5 minutes after a neighbour marks their pet missing. At most once a day for each pet, and two pets a day from one home.",
              "{{wp_kind_pet_seen}}: About 5 minutes after a neighbour sends a sighting.",
              "{{wp_kind_pet_found}}: About 5 minutes after, if you were alerted in the last 7 days." ]],
            ["{{module_community}}:", [
              "{{wp_kind_parcel}}: About a minute after a neighbour says they have your parcel." ]],
            ["{{module_marketplace}}:", [
              "{{wp_kind_market_check}}: Every 15 days after you post it or last answered. Without an answer, it is hidden 7 days later.",
              "{{wp_kind_market_ended}}: When its 90 days are up." ]],
            ["{{module_borrow}}:", [
              "{{wp_kind_borrow_request}}: About 5 minutes after they ask. Requests that come close together arrive as one. If someone withdraws and asks again within 24 hours, you are told once.",
              "{{wp_kind_borrow_accepted}}: About 5 minutes after the lender accepts.",
              "{{wp_kind_borrow_declined}}: About 5 minutes after the lender says no or lends it to someone else. If nobody answers in 3 days, the request ends without a notification.",
              "{{wp_kind_borrow_due}}: At about 09:00 the day before the return date, if the date was set before then.",
              "{{wp_kind_borrow_overdue}}: At about 09:00 the day after the return date, once.",
              "{{wp_kind_borrow_check}}: Every 6 months. Without an answer, the item is hidden 14 days later." ]],
            ["{{wp_mod_home}}:", [
              "{{wp_kind_home_member}}: About 5 minutes after they join." ]],
            ["{{feat_cats}}:", [
              "{{wp_kind_cat_report}} (only for the Cats programme and community admins): About 5 minutes after a neighbour reports a cat. At most one an hour: later reports arrive together.",
              "{{wp_kind_cat_vet_due}} (only for the Cats programme and community admins): At about 09:00, a week before a date in the vet log and again on the day. Coordinators: every cat. Volunteers: cats at the stations you are on.",
              "{{wp_kind_cat_incident}} (only for the Cats programme and community admins): About 5 minutes after someone logs one from the last 48 hours. At most one an hour.",
              "{{wp_kind_cat_problem}} (only for Cats coordinators and community admins): About 5 minutes after someone flags a problem on a feeding visit. At most one an hour." ]],
            ["{{mh_organizer}}:", [
              "{{wp_kind_admin_pin}} (only for community admins): About 5 minutes after a pin is flagged. Not again for the same home until its notice is resolved. At most one an hour.",
              "{{wp_kind_admin_left}} (only for community admins): About 5 minutes after. Not again for the same home until its notice is resolved. At most one an hour.",
              "{{wp_kind_admin_reports}} (only for community admins): About 5 minutes after the 5th report about listings within an hour. At most once in 24 hours.",
              "{{wp_kind_admin_moderation}} (only for community admins): The morning after 10 or more pets are removed or restored, or 20 or more sightings are hidden or shown again, in 24 hours. Not again until its notice is resolved.",
              "{{wp_kind_admin_full}} (only for community admins): About 5 minutes after someone accepts an invite to a home that already has 4 people. At most one every 6 hours: later requests arrive together." ]] ]],
          "At night:",
          ["ul", [
            ["say", "wp_quiet"],
            "A test you send yourself comes right away.",
            ["You only get notifications from sections your community has switched on.", [
              "{{wp_mod_home}} and {{mh_organizer}} don't depend on that. Only {{wp_kind_admin_reports}} does: it needs {{module_marketplace}} or {{module_borrow}} on." ]] ]] ] },
        { id: "turn-on", h: "Turn them on", b: [
          ["ul", [
            "Go to {{tab_my_home}} → {{mh_tab_app}} → {{wp_title}}.",
            "Tap {{wp_turn_on}}.",
            "Your phone asks for permission: tap Allow." ]],
          "On iPhone, notifications only work from the Commons app on your Home Screen:",
          ["ul", [
            ["Add Commons to your Home Screen first.", [
              "The steps are on [[install]]." ]],
            "Open it from the icon.",
            "Sign in again.",
            "Then turn notifications on." ]],
          ["note", "On Android, notifications work in the browser. Adding Commons to your Home Screen is recommended, not required."] ] },
        { id: "sections", h: "Choose what you get", b: [
          "Under {{wp_title}}, notifications are grouped by section.",
          ["ul", [
            "Tap a section to see its notifications.",
            ["Turn notifications on first: the switches appear after that.", [
              "You can read the list before." ]],
            ["Each section has one switch that turns all of its notifications on or off.", [
              "The line under the section's name says how many are on." ]],
            "You can also switch single notifications.",
            "Organizer notifications show only to organizers, and Cats notifications only to the Cats programme and community admins.",
            "If you are given a role later, its notifications are switched on for you then, if notifications are on for one of your devices and you haven't switched everything off.",
            "{{wp_test}} sends a test to your devices." ]] ] },
        { id: "blocked", h: "If notifications are blocked", b: [
          "If you tapped Don't Allow, the phone blocks Commons and the screen says so.",
          ["ul", [
            ["Allow them again:", [
              "On iPhone: open Settings → Notifications → Commons and allow them.",
              "In a browser: open the site settings for commons.ae and allow notifications." ]],
            "Then come back and tap {{wp_turn_on}}." ]] ] },
        { id: "for-you", h: "{{hv2_fy}} and notifications", b: [
          ["ul", [
            ["If notifications are off on your phone, {{hv2_fy}} on the Commons home shows a to-do card that takes you to the steps.", [
              "The card says in one line why notifications won't work yet. Tap it to open the steps:",
              "On iPhone, or in a browser that can't do notifications: Save Commons as an app, on [[install]].",
              "If notifications are blocked: the steps under If notifications are blocked, above.",
              "If they are switched off: {{tab_my_home}} → {{mh_tab_app}} → {{wp_title}}.",
              "Tap {{ntb_dismiss}} to close it. A window warns that notifications won't work, and {{ntb_warn_go}} hides the card for good on this phone.",
              "On iPhone, Safari and the Home Screen app keep their own settings, so a card dismissed in Safari shows once more in the Home Screen app.",
              "In Safari on iPhone, if notifications are already on for another of your devices, the card says they go to the Commons app there. Tap it for the steps to add it to this device too." ]],
            ["While notifications are off on this device, a red bell with a slash shows at the top of the app's main screens, just before the ? and language buttons, with the card or without it.", [
              "Tap it to see why notifications are off and where the steps are.",
              "The bell goes away when you turn notifications on." ]],
            ["News about an event or a pet also appears in {{hv2_fy}} as a news card.", [
              "Tapping a notification opens the item.",
              "If you are in the middle of something in Commons, save or send it before you tap. Opening the notification can lose it.",
              "The card stays until you tap {{inb_seen}}, or until it no longer applies, for example once your home has signed up." ]],
            ["In your first two weeks, {{hv2_fy}} also shows {{frmd_k}} cards, right after the to-do cards:", [
              "{{frmd_ev_t}} opens the events list, when your community has Events. Once you've tapped it, the card goes.",
              "{{frmd_pin_t}} shows whenever your home has no pin on the map, at any time. It goes once the home is pinned.",
              "Tap {{frmd_dismiss}} to hide a card on this phone. Your other devices still show it." ]] ]] ] },
        { id: "turn-off", h: "Turn them off", b: [
          ["ul", [
            "Tap {{wp_turn_off}} in the same place.",
            ["This turns notifications off on this device only.", [
              "Your other devices keep theirs." ]] ]] ] },
        { id: "digest", h: "{{dig_title}}", b: [
          "One short email with what's coming up and what's waiting for you. It is off until you turn it on, and the row shows only if your community has it.",
          ["ul", [
            ["To turn it on:", [
              "Go to {{tab_my_home}} → {{mh_tab_app}} → {{dig_title}}.",
              "Choose {{dig_how_daily}} or {{dig_how_weekly}}, the language, and what's in it.",
              "Tap {{dig_code_btn}}.",
              "Type the code from the email, then tap {{dig_code_ok}}." ]],
            ["The code shows that the inbox is yours.", [
              "It works for 24 hours.",
              "No email? Look in your spam folder and check the address in {{mh_tab_account}}. Then tap {{dig_code_new}}.",
              "You can ask for 3 codes in 24 hours. On a busy day, the code comes the next morning.",
              "Still no code? Write to hello@commons.ae." ]] ]],
          "When it comes:",
          ["ul", [
            ["say", "dig_when_daily"],
            ["say", "dig_when_weekly"],
            ["say", "dig_when_hours"],
            ["say", "dig_when_none"],
            ["say", "dig_when_urgent"],
            "In the first weeks you may wait for a place. The screen tells you." ]],
          "What's in it:",
          ["ul", [
            "Only the sections you left on, and at most 5 lines for each. After that it says how many more there are.",
            "{{dig_how_daily}} has what is new, and today and tomorrow. {{dig_how_weekly}} has all that is waiting, and the next 7 days.",
            "It leaves out neighbours' names, home numbers, phone numbers, notes, messages and locations. Open Commons to see those." ]],
          "Change it or stop it:",
          ["ul", [
            "You can switch between {{dig_how_daily}} and {{dig_how_weekly}} on the same screen, without a new code.",
            "{{dig_off}} on the same screen stops it. Turning it on again needs a new code.",
            ["Or use “Stop These Emails” at the end of any digest.", [
              "It opens a small page that works without signing in.",
              "Nothing changes until you tap the button there." ]],
            "If your mail app shows its own Unsubscribe button, usually near the sender's name, that stops it too.",
            "If an email comes back, is reported as spam, or your address changes, the digest pauses. A new code starts it again." ]] ] }
      ],
      related: ["install", "home", "events"]
    },
    ar: {
      title: "الإشعارات",
      lede: "ما يصلك، وكيف تشغّله أو توقفه.",
      sections: [
        { id: "kinds", h: "ما الذي تُشعَر به", b: [
          "ما يرسله كل قسم، ومتى:",
          ["ul", [
            ["{{module_events}}:", [
              "{{wp_kind_event_open}}: بعد فتح التسجيل بنحو 5 دقائق.",
              "{{wp_kind_event_changed}}: بعد التغيير بنحو 10 دقائق، إن كان منزلك مسجّلاً.",
              "{{wp_kind_event_starting}}: قبل البداية بساعتين تقريباً، إن كان منزلك مسجّلاً.",
              "{{wp_kind_event_todo}} (للمنظّمين فقط): بعد نحو 10 دقائق من ظهور أمر يحتاج إلى منظّم." ]],
            ["{{module_bookings}}:", [
              "{{wp_kind_booking_cancelled}}: خلال دقائق قليلة، عندما يلغيه أحد المنظّمين أو يغلق الملعب. ولا يُرسَل عندما يلغي أهل منزلك الحجز.",
              "{{wp_kind_booking_soon}}: قبل البداية بساعة تقريباً. لا تذكير إذا حجزت قبل الموعد بأقل من 90 دقيقة، أو إذا كان الموعد يبدأ من 23:00 حتى 07:00 ضمناً." ]],
            ["{{feat_pets}}:", [
              "{{wp_kind_pet_missing}}: بعد نحو 5 دقائق من إعلان أحد الجيران فقدان حيوانه. مرة واحدة في اليوم على الأكثر لكل حيوان، وحيوانان في اليوم من المنزل الواحد.",
              "{{wp_kind_pet_seen}}: بعد نحو 5 دقائق من إرسال أحد الجيران مشاهدة.",
              "{{wp_kind_pet_found}}: بعد العثور عليه بنحو 5 دقائق، إن وصلك تنبيه عنه خلال آخر 7 أيام." ]],
            ["{{module_community}}:", [
              "{{wp_kind_parcel}}: بعد نحو دقيقة من إبلاغ أحد الجيران أن طردك لديه." ]],
            ["{{module_marketplace}}:", [
              "{{wp_kind_market_check}}: كل 15 يوماً بعد نشره أو بعد آخر رد منك. وإن لم ترد، يُخفى بعد 7 أيام.",
              "{{wp_kind_market_ended}}: عند انتهاء مدته البالغة 90 يوماً." ]],
            ["{{module_borrow}}:", [
              "{{wp_kind_borrow_request}}: بعد الطلب بنحو 5 دقائق. والطلبات المتقاربة تصل في إشعار واحد. وسحب الطلب ثم تكراره خلال 24 ساعة لا يرسل إشعاراً ثانياً.",
              "{{wp_kind_borrow_accepted}}: بعد موافقة المُعير بنحو 5 دقائق.",
              "{{wp_kind_borrow_declined}}: بعد نحو 5 دقائق من رفض المُعير أو إعارته لشخص آخر. وإن لم يرد أحد خلال 3 أيام، ينتهي الطلب دون إشعار.",
              "{{wp_kind_borrow_due}}: نحو الساعة 09:00 في اليوم السابق لموعد الإعادة، إن حُدد الموعد قبل ذلك.",
              "{{wp_kind_borrow_overdue}}: نحو الساعة 09:00 في اليوم التالي لموعد الإعادة، مرة واحدة.",
              "{{wp_kind_borrow_check}}: كل 6 أشهر. وإن لم ترد، يُخفى الغرض بعد 14 يوماً." ]],
            ["{{wp_mod_home}}:", [
              "{{wp_kind_home_member}}: بعد انضمامه بنحو 5 دقائق." ]],
            ["{{feat_cats}}:", [
              "{{wp_kind_cat_report}} (لبرنامج القطط ومشرفي المجتمع فقط): بعد نحو 5 دقائق من إرسال أحد الجيران بلاغاً عن قطة. إشعار واحد في الساعة على الأكثر، والبلاغات اللاحقة تصل معاً.",
              "{{wp_kind_cat_vet_due}} (لبرنامج القطط ومشرفي المجتمع فقط): نحو الساعة 09:00، قبل أسبوع من الموعد المسجّل في السجل البيطري، ومرة أخرى في اليوم نفسه. للمنسّقين: كل القطط. للمتطوعين: قطط المحطات المسندة إليك.",
              "{{wp_kind_cat_incident}} (لبرنامج القطط ومشرفي المجتمع فقط): بعد نحو 5 دقائق من تسجيل حادث وقع خلال آخر 48 ساعة. إشعار واحد في الساعة على الأكثر.",
              "{{wp_kind_cat_problem}} (لمنسّقي القطط ومشرفي المجتمع فقط): بعد نحو 5 دقائق من الإبلاغ عن مشكلة في زيارة إطعام. إشعار واحد في الساعة على الأكثر." ]],
            ["{{mh_organizer}}:", [
              "{{wp_kind_admin_pin}} (لمشرفي المجتمع فقط): بعد نحو 5 دقائق من ظهور تنبيه على دبوس. ولا يتكرر للمنزل نفسه حتى يُغلق تنبيهه. إشعار واحد في الساعة على الأكثر.",
              "{{wp_kind_admin_left}} (لمشرفي المجتمع فقط): بعد المغادرة بنحو 5 دقائق. ولا يتكرر للمنزل نفسه حتى يُغلق تنبيهه. إشعار واحد في الساعة على الأكثر.",
              "{{wp_kind_admin_reports}} (لمشرفي المجتمع فقط): بعد نحو 5 دقائق من البلاغ الخامس عن إعلانات خلال ساعة. مرة واحدة كل 24 ساعة على الأكثر.",
              "{{wp_kind_admin_moderation}} (لمشرفي المجتمع فقط): في الصباح التالي لإزالة أو استعادة 10 حيوانات أو أكثر، أو إخفاء أو إظهار 20 مشاهدة أو أكثر، خلال 24 ساعة. ولا يتكرر حتى يُغلق تنبيهه.",
              "{{wp_kind_admin_full}} (لمشرفي المجتمع فقط): بعد نحو 5 دقائق من قبول شخص دعوة إلى منزل فيه 4 أفراد. إشعار واحد كل 6 ساعات على الأكثر، والطلبات اللاحقة تصل معاً." ]] ]],
          "في الليل:",
          ["ul", [
            ["say", "wp_quiet"],
            "الإشعار التجريبي الذي ترسله لنفسك يصل فوراً.",
            ["تصلك إشعارات الأقسام المفعّلة في مجتمعك فقط.", [
              "أما {{wp_mod_home}} و{{mh_organizer}} فلا يعتمدان على ذلك، باستثناء {{wp_kind_admin_reports}}: لا يصل إلا إذا كان {{module_marketplace}} أو {{module_borrow}} مفعّلاً." ]] ]] ] },
        { id: "turn-on", h: "تشغيل الإشعارات", b: [
          ["ul", [
            "اذهب إلى {{tab_my_home}} ← {{mh_tab_app}} ← {{wp_title}}.",
            "اضغط {{wp_turn_on}}.",
            "سيطلب هاتفك الإذن: اضغط السماح." ]],
          "على الآيفون لا تعمل الإشعارات إلا من تطبيق كومنز على الشاشة الرئيسية:",
          ["ul", [
            ["أضف كومنز إلى الشاشة الرئيسية أولاً.", [
              "الخطوات في [[install]]." ]],
            "افتحه من الأيقونة.",
            "سجّل الدخول مرة أخرى.",
            "ثم فعّل الإشعارات." ]],
          ["note", "على أندرويد تعمل الإشعارات في المتصفح. وإضافة كومنز إلى الشاشة الرئيسية يُنصح بها وليست شرطاً."] ] },
        { id: "sections", h: "اختر ما يصلك", b: [
          "تحت {{wp_title}} تُجمَع الإشعارات حسب القسم.",
          ["ul", [
            "اضغط قسماً لترى إشعاراته.",
            ["فعّل الإشعارات أولاً: تظهر المفاتيح بعد ذلك.", [
              "يمكنك قراءة القائمة قبل ذلك." ]],
            ["لكل قسم مفتاح واحد يشغّل كل إشعاراته أو يوقفها.", [
              "السطر تحت اسم القسم يبيّن كم إشعاراً منها مفعّل." ]],
            "ويمكنك تبديل كل إشعار على حدة.",
            "تظهر إشعارات المنظّمين للمنظّمين فقط، وإشعارات القطط لبرنامج القطط ومشرفي المجتمع فقط.",
            "إذا أُعطيت دوراً لاحقاً، تُفعَّل إشعاراته لك حينها، إذا كانت الإشعارات مفعّلة على أحد أجهزتك ولم تكن قد أوقفت كل الإشعارات.",
            "{{wp_test}} يرسل تجربة إلى أجهزتك." ]] ] },
        { id: "blocked", h: "إذا كانت الإشعارات محظورة", b: [
          "إذا ضغطت عدم السماح فسيحظر الهاتف كومنز وستخبرك الشاشة بذلك.",
          ["ul", [
            ["اسمح بها من جديد:", [
              "على الآيفون: افتح الإعدادات ← الإشعارات ← Commons وفعّلها.",
              "في المتصفح: افتح إعدادات الموقع لـ commons.ae واسمح بالإشعارات." ]],
            "ثم عد واضغط {{wp_turn_on}}." ]] ] },
        { id: "for-you", h: "{{hv2_fy}} والإشعارات", b: [
          ["ul", [
            ["إذا كانت الإشعارات متوقفة على هاتفك فستعرض {{hv2_fy}} في الصفحة الرئيسية بطاقة مهمة تأخذك إلى الخطوات.", [
              "تقول البطاقة في سطر واحد لماذا لا تعمل الإشعارات بعد. اضغط عليها لتفتح الخطوات:",
              "على الآيفون، أو في متصفح لا يدعم الإشعارات: احفظ كومنز كتطبيق، في [[install]].",
              "إذا كانت الإشعارات محظورة: الخطوات في قسم إذا كانت الإشعارات محظورة، أعلاه.",
              "إذا كانت متوقفة: {{tab_my_home}} ← {{mh_tab_app}} ← {{wp_title}}.",
              "اضغط {{ntb_dismiss}} لإغلاقها. تظهر نافذة تحذّر من أن الإشعارات لن تعمل، ثم يخفي {{ntb_warn_go}} البطاقة نهائياً على هذا الهاتف.",
              "على الآيفون، لكل من سفاري وتطبيق الشاشة الرئيسية إعداداته الخاصة، لذا تظهر البطاقة التي تجاهلتها في سفاري مرة أخرى في تطبيق الشاشة الرئيسية.",
              "في سفاري على الآيفون، إذا كانت الإشعارات مفعّلة على جهاز آخر لك، تخبرك البطاقة أنها تصل إلى تطبيق كومنز هناك. اضغط عليها لترى خطوات إضافته إلى هذا الجهاز أيضًا." ]],
            ["ما دامت الإشعارات متوقفة على هذا الجهاز، يظهر في أعلى الشاشات الرئيسية للتطبيق جرس أحمر عليه خط مائل قبل زرّي ? واللغة، مع البطاقة أو من دونها.", [
              "اضغط عليه لتعرف سبب توقف الإشعارات وأين الخطوات.",
              "يختفي الجرس عندما تفعّل الإشعارات." ]],
            ["تظهر أخبار الفعاليات والحيوانات الأليفة أيضاً في {{hv2_fy}} كبطاقة خبر.", [
              "الضغط على الإشعار يفتح العنصر.",
              "إذا كنت في منتصف أمر ما في كومنز، فاحفظه أو أرسله قبل الضغط. فقد يضيع عند فتح الإشعار.",
              "تبقى البطاقة حتى تضغط {{inb_seen}}، أو حتى ينتهي سببها، مثلاً بعد تسجيل منزلك." ]],
            ["في أول أسبوعين لك، يعرض {{hv2_fy}} أيضاً بطاقات {{frmd_k}}، بعد بطاقات المهام مباشرة:", [
              "تفتح {{frmd_ev_t}} قائمة الفعاليات، إن كانت الفعاليات مفعّلة في مجتمعك. بعد أن تضغطها تختفي البطاقة.",
              "تظهر {{frmd_pin_t}} ما دام منزلك بلا دبوس على الخريطة، في أي وقت. وتختفي بعد تثبيت دبوس المنزل.",
              "اضغط {{frmd_dismiss}} لإخفاء بطاقة على هذا الهاتف. تبقى ظاهرة على أجهزتك الأخرى." ]] ]] ] },
        { id: "turn-off", h: "إيقاف الإشعارات", b: [
          ["ul", [
            "اضغط {{wp_turn_off}} في المكان نفسه.",
            ["يوقف هذا الإشعارات على هذا الجهاز فقط.", [
              "تحتفظ أجهزتك الأخرى بإشعاراتها." ]] ]] ] },
        { id: "digest", h: "{{dig_title}}", b: [
          "رسالة قصيرة واحدة بما هو قادم وما ينتظرك. يبقى الملخص متوقفاً حتى تفعّله، ولا يظهر صفه إلا إن كان متاحاً في مجتمعك.",
          ["ul", [
            ["لتفعيله:", [
              "اذهب إلى {{tab_my_home}} ← {{mh_tab_app}} ← {{dig_title}}.",
              "اختر {{dig_how_daily}} أو {{dig_how_weekly}}، واللغة، وما يتضمنه.",
              "اضغط {{dig_code_btn}}.",
              "اكتب الرمز الذي وصلك في الرسالة، ثم اضغط {{dig_code_ok}}." ]],
            ["يؤكد الرمز أن البريد لك.", [
              "يعمل الرمز لمدة 24 ساعة.",
              "لم تصلك رسالة؟ ابحث في الرسائل غير المرغوب فيها وتحقق من العنوان في {{mh_tab_account}}. ثم اضغط {{dig_code_new}}.",
              "يمكنك طلب 3 رموز خلال 24 ساعة. وفي الأيام المزدحمة يصل الرمز في صباح اليوم التالي.",
              "ما زال الرمز لا يصلك؟ اكتب إلى hello@commons.ae." ]] ]],
          "متى يصل:",
          ["ul", [
            ["say", "dig_when_daily"],
            ["say", "dig_when_weekly"],
            ["say", "dig_when_hours"],
            ["say", "dig_when_none"],
            ["say", "dig_when_urgent"],
            "في الأسابيع الأولى قد تنتظر حتى يتوفر لك مكان. وتخبرك الشاشة بذلك." ]],
          "ما يتضمنه:",
          ["ul", [
            "الأقسام التي أبقيتها مفعّلة فقط، و5 أسطر على الأكثر لكل منها. بعدها يذكر عدد ما تبقى.",
            "في {{dig_how_daily}} ما هو جديد وما يخص اليوم والغد. وفي {{dig_how_weekly}} كل ما ينتظرك والأيام السبعة القادمة.",
            "لا يتضمن أسماء الجيران ولا أرقام المنازل أو الهواتف ولا الملاحظات أو الرسائل أو المواقع. افتح كومنز لتراها." ]],
          "تغييره أو إيقافه:",
          ["ul", [
            "يمكنك التبديل بين {{dig_how_daily}} و{{dig_how_weekly}} في الشاشة نفسها، من دون رمز جديد.",
            "يوقفه {{dig_off}} في الشاشة نفسها. ويحتاج تفعيله مرة أخرى إلى رمز جديد.",
            ["أو استخدم «أوقف هذه الرسائل» في آخر أي ملخص.", [
              "يفتح صفحة صغيرة تعمل من دون تسجيل الدخول.",
              "لا يتغير شيء حتى تضغط الزر هناك." ]],
            "إن أظهر تطبيق بريدك زر إلغاء الاشتراك الخاص به، وعادةً ما يكون قرب اسم المرسل، فهو يوقفه أيضاً.",
            "إذا تعذّر تسليم رسالة، أو أُبلغ عنها كرسالة مزعجة، أو تغيّر عنوانك، يتوقف الملخص مؤقتاً. ويعيده رمز جديد." ]] ] }
      ],
      related: ["install", "home", "events"]
    }
  },

  "privacy": {
    en: {
      title: "Who sees what",
      lede: "What others can see about you.",
      sections: [
        { id: "neighbours", h: "What neighbours see", b: [
          ["ul", [
            "Some of this is about sections your community may not have switched on yet.",
            ["On the community map and the homes list: your home's village, type, building and number, and its pin.", [
              "Never your name." ]],
            ["Event sign-ups:", [
              "Signing your home up shows your home, what you pick from a list, your yes or no answers and your optional note to everyone in your community who opens that event.",
              "An answer you type is seen only by your household and the organizers.",
              "For an event in one place, neighbours see only how many households are coming." ]],
            "A pet you add is shown with your home.",
            ["Bookings: your booking shows your home to neighbours.", [
              "Tick {{bk_private}} and they only see {{bk_st_booked}}." ]],
            ["Marketplace and Borrow listings show your home, never your name.", [
              "Members who open a listing see the WhatsApp number you gave." ]],
            "Reports on places: neighbours see how many homes said the same and when, never which home." ]] ] },
        { id: "household", h: "What your household sees", b: [
          ["ul", [
            "The people in your home see each other's names.",
            "A note an organizer adds to your home's event sign-up is shown to your household and the event's organizers, never to neighbours." ]] ] },
        { id: "organizers", h: "What organizers see", b: [
          ["ul", [
            ["Your name is required so your household and the organizers know who you are.", [
              "Your household, the community's organizers and the people in a programme you join (for example Cats feeders) can see it.",
              "It is never shown on bookings." ]],
            ["An event organizer sees each signed-up home's:", [
              "House number and map pin.",
              "Answers and notes." ]],
            ["They can download the sign-ups as a file with unit numbers, map locations (not for an event in one place), answers, notes and sign-up times, including homes that withdrew.", [
              "They are asked to share it only with the people running the event." ]] ]] ] },
        { id: "admins", h: "What community admins see", b: [
          ["ul", [
            "Community admins see the list of homes and their members, with names or masked emails.",
            "They can fix an address or a pin.",
            "They can remove someone from Commons. See [[organizers/community#households]].",
            "When a home reports on a place, they see the note and the suggested pin, never which home sent it.",
            "What organizers do is recorded in the {{adm_log_title}}.",
            ["{{fb_title}} you send goes with your home, so it can be followed up.", [
              "The person who runs Commons reads all of it.",
              "A request also reaches that section's admins: Bookings admins (a place), events organizers (an event), community admins (Info) and Cats coordinators (helping with Cats). Community admins see all four.",
              "The contact you chose goes only to admins added by name, never to someone who only holds the community code." ]] ]] ] },
        { id: "your-data", h: "Your choices", b: [
          ["ul", [
            ["You can delete your account at any time with {{mh_delete_btn}}.", [
              "Your home and its history stay with the house." ]],
            "Closing a Marketplace listing deletes the number you gave.",
            "{{sort_here}} uses your location only on your phone; it is never saved.",
            "{{dig_title}} is off until you turn it on, and you can stop it at any time. See [[notifications#digest]].",
            ["Being contacted about {{fb_title}} is your choice, each time you send.", [
              "No is picked unless you change it.",
              "Your contact details are removed 90 days after the request is handled, or 180 days after you sent it, and at once if you delete your account." ]] ]] ] },
        { id: "policy", h: "The full policy", b: [
          "This page only summarises.",
          ["ul", [
            "What Commons keeps, who processes it and for how long: the {{leg_privacy_title}}.",
            "The rules for using Commons: the {{leg_terms_title}}." ]],
          ["note", "If this page and the policy ever differ, the policy is the one that counts."] ] }
      ],
      related: ["home", "getting-started"]
    },
    ar: {
      title: "من يرى ماذا",
      lede: "ما يراه الآخرون عنك.",
      sections: [
        { id: "neighbours", h: "ما يراه الجيران", b: [
          ["ul", [
            "بعض ما يلي عن أقسام ربما لم يفعّلها مجتمعك بعد.",
            ["على خريطة المجتمع وقائمة المنازل: قرية منزلك ونوعه ومبناه ورقمه، ودبوسه.", [
              "ولا يظهر اسمك أبداً." ]],
            ["التسجيل في الفعاليات:", [
              "تسجيل منزلك يُظهر منزلك وما تختاره من قائمة وإجاباتك بنعم أو لا وملاحظتك الاختيارية لكل من يفتح الفعالية في مجتمعك.",
              "الإجابة التي تكتبها بنفسك لا يراها إلا أهل منزلك والمنظّمون.",
              "في فعالية تُقام في مكان واحد، يرى الجيران عدد المنازل الحاضرة فقط." ]],
            "الحيوان الذي تضيفه يُعرض مع منزلك.",
            ["الحجوزات: يُظهر حجزك منزلك للجيران.", [
              "ضع علامة {{bk_private}} وعندها يرون {{bk_st_booked}} فقط." ]],
            ["إعلانات السوق والاستعارة تُظهر منزلك ولا تُظهر اسمك أبداً.", [
              "يرى الأعضاء الذين يفتحون الإعلان رقم واتساب الذي أعطيته." ]],
            "البلاغات عن الأماكن: يرى الجيران كم منزلاً قال الشيء نفسه ومتى، ولا يرون أبداً أي منزل." ]] ] },
        { id: "household", h: "ما تراه أسرتك", b: [
          ["ul", [
            "يرى من في منزلك أسماء بعضهم بعضاً.",
            "الملاحظة التي يضيفها المنظّم على تسجيل منزلك في فعالية تُعرض لأسرتك ولمنظّمي الفعالية، ولا يراها الجيران أبداً." ]] ] },
        { id: "organizers", h: "ما يراه المنظّمون", b: [
          ["ul", [
            ["اسمك مطلوب ليعرف أهل منزلك والمنظّمون من أنت.", [
              "يراه أهل منزلك ومنظّمو المجتمع والمشاركون في أي برنامج تنضم إليه (مثل مغذّي القطط).",
              "لا يظهر أبداً في الحجوزات." ]],
            ["يرى منظّم الفعالية لكل منزل مسجّل:", [
              "رقمه ودبوسه على الخريطة.",
              "إجاباته وملاحظاته." ]],
            ["يمكنه تنزيل التسجيلات في ملف يحوي أرقام الوحدات ومواقعها (إلا في فعالية تُقام في مكان واحد) والإجابات والملاحظات وأوقات التسجيل، ومنها المنازل المنسحبة.", [
              "يُطلب منه ألا يشاركه إلا مع من ينظّمون الفعالية." ]] ]] ] },
        { id: "admins", h: "ما يراه مشرفو المجتمع", b: [
          ["ul", [
            "يرى مشرفو المجتمع قائمة المنازل وأعضاءها بالأسماء أو بالبريد المخفي جزئياً.",
            "يمكنهم تصحيح عنوان أو دبوس.",
            "يمكنهم إزالة شخص من كومنز. انظر [[organizers/community#households]].",
            "عندما يبلّغ منزل عن مكان، يرون الملاحظة والدبوس المقترح، ولا يرون أبداً أي منزل أرسله.",
            "يُسجَّل ما يفعله المنظّمون في {{adm_log_title}}.",
            ["{{fb_title}} الذي ترسله يذهب مع منزلك لتمكن متابعته.", [
              "يقرأ من يدير كومنز كل ما يُرسل.",
              "الطلب يصل أيضاً إلى مشرفي القسم: مشرفو الحجوزات (مكان)، منظّمو الفعاليات (فعالية)، مشرفو المجتمع (معلومة)، منسّقو القطط (المساعدة في القطط). ويرى مشرفو المجتمع الأربعة كلها.",
              "طريقة التواصل التي اخترتها تذهب فقط إلى المشرفين المضافين بالاسم، ولا تذهب أبداً إلى من يحمل رمز المجتمع فقط." ]] ]] ] },
        { id: "your-data", h: "خياراتك", b: [
          ["ul", [
            ["يمكنك حذف حسابك في أي وقت بـ{{mh_delete_btn}}.", [
              "يبقى منزلك وسجله مع البيت." ]],
            "إغلاق إعلان في السوق يحذف الرقم الذي أعطيته.",
            "{{sort_here}} يستخدم موقعك على هاتفك فقط ولا يُحفظ أبداً.",
            "يبقى {{dig_title}} متوقفاً حتى تفعّله، ويمكنك إيقافه في أي وقت. انظر [[notifications#digest]].",
            ["التواصل معك بشأن {{fb_title}} خيارك، في كل مرة ترسل فيها.", [
              "يبقى الاختيار «لا» ما لم تغيّره.",
              "تُحذف بيانات التواصل بعد 90 يوماً من إنجاز الطلب، أو بعد 180 يوماً من إرساله، وفوراً إذا حذفت حسابك." ]] ]] ] },
        { id: "policy", h: "السياسة الكاملة", b: [
          "هذه الصفحة تلخّص فقط.",
          ["ul", [
            "ما يحتفظ به كومنز ومن يعالجه ولمدة كم: {{leg_privacy_title}}.",
            "قواعد استخدام كومنز: {{leg_terms_title}}." ]],
          ["note", "إذا اختلفت هذه الصفحة عن السياسة فالسياسة هي المعتمدة."] ] }
      ],
      related: ["home", "getting-started"]
    }
  }
});
