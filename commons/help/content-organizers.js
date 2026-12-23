/* Help site text: Organizers (HLP). Format: see content.js. */
Object.assign(JC_HELP.text, {
  "organizers": {
    en: {
      title: "Organizers: what each level can do", crumb: "Organizers",
      lede: "Who can do what, and how to get access.",
      sections: [
        { id: "levels", h: "The levels", b: [
          "Commons has four kinds of organizer, from widest to narrowest:",
          ["ol", [
            "Community admins.",
            "Module admins (events, bookings, pets, marketplace).",
            "Per-event admins.",
            "Programme roles in Cats." ]],
          ["ul", [
            "Everyone is a resident first; a role adds tools.",
            ["Organizer Tools is the {{tab_admin}} button in the bottom bar and the {{tab_admin}} tile on the Commons home.", [
              "It is also the {{mh_organizer}} button in {{tab_my_home}} → {{mh_tab_app}}.",
              "You can hide the bottom-bar button in Settings; the tile stays.",
              "It shows only what your role allows." ]] ]] ] },
        { id: "community-admin", h: "Community admins", b: [
          ["say", "adm_ad_can_community"] ] },
        { id: "event-organizers", h: "Event organizers", b: [
          ["say", "adm_ad_can_events"],
          "See [[organizers/events]]." ] },
        { id: "event-admins", h: "Per-event admins", b: [
          "A per-event admin helps run one event.",
          ["ul", [
            ["They can:", [
              "Edit the event and its questions.",
              "Open or pause sign-ups.",
              "Fix map pins.",
              "Post an announcement while it is live.",
              "Close it." ]],
            "They can't publish: an event organizer or a community admin does that.",
            "They see each signed-up home's house number, map pin and answers.",
            "They get access by opening a one-time link ({{adm_admins_link}}) and tapping {{acc_yes}}." ]],
          ["note", "Their access ends 5 days after the event closes, or when a community admin removes them."] ] },
        { id: "module-admins", h: "Module admins", b: [
          ["say", "adm_ad_can_bookings"],
          ["say", "adm_ad_can_pets"],
          ["say", "adm_ad_can_marketplace"] ] },
        { id: "programmes", h: "Programme roles: Cats", b: [
          ["say", "adm_ad_can_cats"],
          ["say", "adm_ad_can_cats_vol"] ] },
        { id: "get-access", h: "How someone gets access", b: [
          "A community admin opens Organizer Tools → Community → {{adm_ad_open}}, then:",
          ["ul", [
            ["To add a member who already has an account:", [
              "Tap {{adm_ad_add_title}}.",
              "Type the email they sign in with.",
              "Tick the roles.",
              "Tap {{adm_ad_add_give}}." ]],
            ["Or invite one person by link:", [
              "Tap {{adm_ad_make}} and send the link to that person yourself.",
              "It works once, for 3 days (24 hours for a community admin link).",
              "Whoever opens it first gets the role." ]] ]],
          "The community admin code:",
          ["ul", [
            "It unlocks Organizer Tools on your account for 60 days.",
            "Enter it under {{adm_unlock}}.",
            "To get there with no role yet: {{tab_my_home}} → {{mh_tab_app}} → {{mh_have_code}}",
            "Event organizers and other helpers don't need a code; a community admin adds them by email.",
            "Adding admins, by email or by link, needs a community admin added by name. With the code alone, Commons says “Only admins added by name can add admins.”" ]],
          ["note", "Keep at least two community admins, from different households, so the community is never left without one."] ] },
        { id: "scenarios", h: "What to do when…", b: [] },
        { id: "s-member-left", h: "A household member left", b: [
          ["ul", [
            "{{adm_h_open}} may tell you that a household left.",
            ["If they knew the join code, consider changing it.", [
              "Go to Organizer Tools → Community → {{adm_codes}}.",
              "The old code stops at once.",
              "The new one is shown only once, so copy it before you leave the page." ]] ]] ] },
        { id: "s-helper", h: "Someone wants to help with one event", b: [
          ["ul", [
            "Open the event in Organizer Tools → Events.",
            "Go to {{adm_admins}} and tap {{adm_admins_link}}.",
            ["Send the link to that one person.", [
              "It works once, for 3 days." ]] ]] ] },
        { id: "s-wrong-pin", h: "A pin is in the wrong place", b: [
          ["ul", [
            ["For one event: open its {{adm_signups}} and tap {{adm_su_move_pin}}.", [
              "The pin changes for that event only." ]],
            ["On every map: go to Community → {{adm_hh_open}} and tap {{adm_hh_pin_fix}}.", [
              "This fixes the home's own pin." ]] ]] ] },
        { id: "s-out-of-treats", h: "Neighbours say a home is done", b: [
          "The household is asked first, and the map changes only after 3 neighbours report. If you need to act yourself:",
          ["ul", [
            "Open {{adm_signups}} and find the home.",
            ["Tap {{adm_su_mark_done}} (or {{adm_su_mark_done_treats}}).", [
              "The household is told an organizer changed it." ]],
            "{{adm_su_mark_open}} puts it back." ]] ] },
        { id: "s-locked", h: "Organizer Tools say they are locked", b: [
          ["ul", [
            "Your unlock has ended (it lasts 60 days).",
            ["Either:", [
              "Enter the community admin code again under {{adm_unlock}}.",
              "Or ask a community admin to add you by email, which needs no code." ]] ]] ] },
        { id: "s-remove-signup", h: "A sign-up was made by mistake", b: [
          ["ul", [
            "Open {{adm_signups}} and find the home.",
            ["Tap {{adm_su_withdraw}}.", [
              "Its place is freed and the household is told an organizer removed it." ]],
            "There is no Undo, but the household can sign up again before the event ends." ]] ] },
        { id: "s-link-stops", h: "An event admin's link stopped working", b: [
          ["ul", [
            ["An event-admin link made by a community admin who holds only the community code stops working when:", [
              "That code is changed.",
              "Or that admin's unlock goes 60 days unused." ]],
            "Make the link again from an admin who is added by email or invite." ]] ] }
      ],
      related: ["organizers/events", "organizers/community", "privacy"]
    },
    ar: {
      title: "المنظّمون: ما يستطيع كل مستوى فعله", crumb: "المنظّمون",
      lede: "من يفعل ماذا، وكيف تحصل على الصلاحية.",
      sections: [
        { id: "levels", h: "المستويات", b: [
          "في كومنز أربعة أنواع من المنظّمين، من الأوسع إلى الأضيق:",
          ["ol", [
            "مشرفو المجتمع.",
            "مشرفو الأقسام (الفعاليات والحجوزات والحيوانات والسوق).",
            "مشرفو الفعالية الواحدة.",
            "أدوار البرنامج في القطط." ]],
          ["ul", [
            "الكل ساكن أولاً؛ والدور يضيف أدوات.",
            ["أدوات المنظّم هي زر {{tab_admin}} في الشريط السفلي وبطاقة {{tab_admin}} في الصفحة الرئيسية لكومنز.", [
              "وهي أيضاً زر {{mh_organizer}} في {{tab_my_home}} ← {{mh_tab_app}}.",
              "يمكنك إخفاء زر الشريط السفلي من الإعدادات؛ وتبقى البطاقة.",
              "تعرض ما يسمح به دورك فقط." ]] ]] ] },
        { id: "community-admin", h: "مشرفو المجتمع", b: [
          ["say", "adm_ad_can_community"] ] },
        { id: "event-organizers", h: "منظّمو الفعاليات", b: [
          ["say", "adm_ad_can_events"],
          "انظر [[organizers/events]]." ] },
        { id: "event-admins", h: "مشرفو الفعالية الواحدة", b: [
          "يساعد مشرف الفعالية في تنظيم فعالية واحدة.",
          ["ul", [
            ["يمكنه:", [
              "تعديل الفعالية وأسئلتها.",
              "فتح التسجيل أو إيقافه.",
              "تصحيح دبابيس الخريطة.",
              "نشر إعلان أثناء الفعالية.",
              "إغلاقها." ]],
            "لا يستطيع النشر؛ ينشر منظّم فعاليات أو مشرف مجتمع.",
            "يرى رقم كل منزل مسجّل ودبوسه وإجاباته.",
            "يحصل على الصلاحية بفتح رابط يعمل مرة واحدة ({{adm_admins_link}}) ثم الضغط على {{acc_yes}}." ]],
          ["note", "تنتهي صلاحيته بعد 5 أيام من إغلاق الفعالية، أو عندما يزيله مشرف المجتمع."] ] },
        { id: "module-admins", h: "مشرفو الأقسام", b: [
          ["say", "adm_ad_can_bookings"],
          ["say", "adm_ad_can_pets"],
          ["say", "adm_ad_can_marketplace"] ] },
        { id: "programmes", h: "أدوار البرنامج: القطط", b: [
          ["say", "adm_ad_can_cats"],
          ["say", "adm_ad_can_cats_vol"] ] },
        { id: "get-access", h: "كيف يحصل شخص على الصلاحية", b: [
          "يفتح مشرف المجتمع أدوات المنظّم ← المجتمع ← {{adm_ad_open}}، ثم:",
          ["ul", [
            ["لإضافة عضو لديه حساب:", [
              "اضغط {{adm_ad_add_title}}.",
              "اكتب البريد الذي يسجّل به الدخول.",
              "ضع علامة على الأدوار.",
              "اضغط {{adm_ad_add_give}}." ]],
            ["أو ادعُ شخصاً واحداً برابط:", [
              "اضغط {{adm_ad_make}} وأرسل الرابط بنفسك إلى ذلك الشخص.",
              "يعمل مرة واحدة لمدة 3 أيام (24 ساعة لرابط مشرف المجتمع).",
              "من يفتحه أولاً يحصل على الدور." ]] ]],
          "رمز مشرف المجتمع:",
          ["ul", [
            "يفتح أدوات المنظّم على حسابك لمدة 60 يوماً.",
            "أدخله تحت {{adm_unlock}}.",
            "للوصول إليه قبل أن يكون لديك دور: {{tab_my_home}} ← {{mh_tab_app}} ← {{mh_have_code}}",
            "منظّمو الفعاليات وغيرهم من المساعدين لا يحتاجون رمزاً؛ يضيفهم مشرف المجتمع بالبريد.",
            "إضافة المشرفين، بالبريد أو برابط، تحتاج مشرف مجتمع مضافاً بالاسم. بالرمز وحده يقول كومنز: «لا يضيف المشرفين إلا المشرفون المضافون بالاسم.»" ]],
          ["note", "احرص على وجود مشرفَي مجتمع على الأقل من منزلين مختلفين كي لا يبقى المجتمع بلا مشرف."] ] },
        { id: "scenarios", h: "ماذا تفعل عندما…", b: [] },
        { id: "s-member-left", h: "غادر أحد أفراد أسرة", b: [
          ["ul", [
            "قد يخبرك {{adm_h_open}} بأن أسرة غادرت.",
            ["إن كانوا يعرفون رمز الانضمام ففكّر في تغييره.", [
              "اذهب إلى أدوات المنظّم ← المجتمع ← {{adm_codes}}.",
              "يتوقف الرمز القديم فوراً.",
              "يظهر الجديد مرة واحدة فقط، فانسخه قبل مغادرة الصفحة." ]] ]] ] },
        { id: "s-helper", h: "شخص يريد المساعدة في فعالية واحدة", b: [
          ["ul", [
            "افتح الفعالية في أدوات المنظّم ← الفعاليات.",
            "اذهب إلى {{adm_admins}} واضغط {{adm_admins_link}}.",
            ["أرسل الرابط إلى ذلك الشخص وحده.", [
              "يعمل مرة واحدة لمدة 3 أيام." ]] ]] ] },
        { id: "s-wrong-pin", h: "دبوس في غير مكانه", b: [
          ["ul", [
            ["لفعالية واحدة: افتح {{adm_signups}} واضغط {{adm_su_move_pin}}.", [
              "يتغير الدبوس لتلك الفعالية فقط." ]],
            ["على كل الخرائط: اذهب إلى المجتمع ← {{adm_hh_open}} واضغط {{adm_hh_pin_fix}}.", [
              "يصحّح هذا دبوس المنزل نفسه." ]] ]] ] },
        { id: "s-out-of-treats", h: "يقول الجيران إن منزلاً انتهى", b: [
          "يُسأل أهل المنزل أولاً، ولا تتغير الخريطة إلا بعد أن يبلّغ 3 جيران. وإذا احتجت إلى التصرف بنفسك:",
          ["ul", [
            "افتح {{adm_signups}} وابحث عن المنزل.",
            ["اضغط {{adm_su_mark_done}} (أو {{adm_su_mark_done_treats}}).", [
              "يُبلَّغ أهل المنزل بأن منظّماً غيّر ذلك." ]],
            "يعيده {{adm_su_mark_open}}." ]] ] },
        { id: "s-locked", h: "تقول أدوات المنظّم إنها مقفلة", b: [
          ["ul", [
            "انتهى فتحك (يدوم 60 يوماً).",
            ["إما:", [
              "أدخل رمز مشرف المجتمع مرة أخرى تحت {{adm_unlock}}.",
              "أو اطلب من مشرف مجتمع أن يضيفك بالبريد، ولا يحتاج ذلك رمزاً." ]] ]] ] },
        { id: "s-remove-signup", h: "تم تسجيل بالخطأ", b: [
          ["ul", [
            "افتح {{adm_signups}} وابحث عن المنزل.",
            ["اضغط {{adm_su_withdraw}}.", [
              "يتحرر مكانه ويُبلَّغ أهل المنزل بأن منظّماً أزاله." ]],
            "لا يوجد تراجع، لكن يمكن لأهل المنزل التسجيل مجدداً قبل انتهاء الفعالية." ]] ] },
        { id: "s-link-stops", h: "توقف رابط مشرف فعالية", b: [
          ["ul", [
            ["رابط مشرف الفعالية الذي أنشأه مشرف مجتمع يملك رمز المجتمع فقط يتوقف عن العمل عندما:", [
              "يتغير ذلك الرمز.",
              "أو يمرّ 60 يوماً على فتح ذلك المشرف دون استخدام." ]],
            "أنشئ الرابط من جديد عن طريق مشرف مضاف بالبريد أو بالدعوة." ]] ] }
      ],
      related: ["organizers/events", "organizers/community", "privacy"]
    }
  },

  "organizers/events": {
    en: {
      title: "Organizers: run an event", crumb: "Run an event",
      lede: "From a new event to closing it.",
      sections: [
        { id: "new-event", h: "Start an event", b: [
          ["ul", [
            "Open Organizer Tools → Events and tap {{adm_new}}.",
            ["Start from a template, and change anything after:", [
              "{{tpl_haq_al_laila}}, {{tpl_halloween}}, {{tpl_gathering}}, {{tpl_market}}, {{tpl_yard_sale}}, {{tpl_holiday_lights}} or {{tpl_blank}}." ]],
            "Give it a title in English (and Arabic if you like).",
            "Set its start and end.",
            ["Decide the kind:", [
              "{{ed_kind_homes}}: each signed-up home is a stop.",
              "{{ed_kind_venue}}." ]] ]],
          ["note", "A one-place event needs approval from community management (JICM) first, so get it before you publish."] ] },
        { id: "questions", h: "Sign-up questions", b: [
          ["ul", [
            "Under {{ed_questions}}, tap {{ed_q_add}}.",
            ["Each question is {{ed_q_t_enum}}, {{ed_q_t_bool}} or {{ed_q_t_text}}.", [
              "It can be {{ed_q_req}}.",
              "It can set the pin's ring colour or icon on the map." ]],
            ["Ask only what the event needs.", [
              "Avoid names, phone numbers or children's ages: Commons already knows the home." ]] ]],
          ["note", "Questions lock once a home signs up, so finish them before you open sign-ups."] ] },
        { id: "publish", h: "Publish and open sign-ups", b: [
          ["ul", [
            "{{adm_announce}} shows the event to residents as coming soon, with nobody able to sign up yet.",
            "{{adm_publish_open}} publishes it and opens sign-ups straight away.",
            "If something required is missing, Commons lists what to add first.",
            "A per-event admin can't publish; an event organizer or a community admin does that." ]],
          "After publishing:",
          ["ul", [
            "{{adm_pause_signups}} and {{adm_open_signups}} stop and restart sign-ups at any time.",
            "{{ev_share}} writes a message in English and Arabic to send on WhatsApp." ]] ] },
        { id: "sign-ups", h: "Looking after the sign-ups", b: [
          "{{adm_signups}} lists every signed-up home with its answers. For each home you can:",
          ["ul", [
            ["{{adm_su_hide}} it from the map and list.", [
              "It keeps its place." ]],
            "{{adm_su_move_pin}} for this event.",
            "{{adm_su_spot_set}}, on events with numbered spots.",
            "Add a note only that household sees ({{adm_su_note}}).",
            "{{adm_su_withdraw}}." ]],
          ["ul", [
            ["{{adm_csv}} downloads the unit numbers, answers and notes.", [
              "Share the file only with the people running the event." ]] ]] ] },
        { id: "announcement", h: "{{adm_tab_banner}}", b: [
          ["ul", [
            ["One line at the top of every page, for every member.", [
              "Road works, event news, reminders (up to 280 characters)." ]],
            "Tap {{adm_banner_post}}.",
            "Take it down when the event closes, or remove it any time with {{adm_banner_clear}}." ]] ] },
        { id: "event-night", h: "On the night", b: [
          ["ul", [
            ["If the event has the on-the-day switches:", [
              "Homes mark themselves open or done and show how much is left.",
              "Neighbours can report a home that looks done. The household is asked first, and the map changes only after 3 neighbours report." ]],
            "You can also change a home yourself under {{adm_signups}}.",
            "Pause sign-ups if you need to.",
            "The event page refreshes every 2 minutes." ]] ] },
        { id: "close", h: "Close the event", b: [
          ["ul", [
            "When it is over, tap {{adm_close}}.",
            "Type the event's short name to confirm.",
            "Tap {{adm_close_go}}.",
            ["Sign-ups stop and the numbers are kept under Past.", [
              "Nothing is deleted." ]] ]],
          ["note", "If you forget, an event closes by itself after it ends."] ] }
      ],
      related: ["organizers", "events"]
    },
    ar: {
      title: "المنظّمون: إدارة فعالية", crumb: "إدارة فعالية",
      lede: "من فعالية جديدة إلى إغلاقها.",
      sections: [
        { id: "new-event", h: "ابدأ فعالية", b: [
          ["ul", [
            "افتح أدوات المنظّم ← الفعاليات واضغط {{adm_new}}.",
            ["ابدأ من قالب، وغيّر ما تشاء بعدها:", [
              "{{tpl_haq_al_laila}} أو {{tpl_halloween}} أو {{tpl_gathering}} أو {{tpl_market}} أو {{tpl_yard_sale}} أو {{tpl_holiday_lights}} أو {{tpl_blank}}." ]],
            "أعطها عنواناً بالإنجليزية (وبالعربية إن شئت).",
            "حدّد تاريخي البداية والنهاية.",
            ["حدّد النوع:", [
              "{{ed_kind_homes}}: كل منزل مسجّل محطة.",
              "{{ed_kind_venue}}." ]] ]],
          ["note", "الفعالية في مكان واحد تحتاج إلى موافقة إدارة المجتمع (JICM) أولاً، فاحصل عليها قبل النشر."] ] },
        { id: "questions", h: "أسئلة التسجيل", b: [
          ["ul", [
            "تحت {{ed_questions}} اضغط {{ed_q_add}}.",
            ["كل سؤال هو {{ed_q_t_enum}} أو {{ed_q_t_bool}} أو {{ed_q_t_text}}.", [
              "يمكن أن يكون {{ed_q_req}}.",
              "يمكن أن يحدد لون حلقة الدبوس أو أيقونته على الخريطة." ]],
            ["اسأل عما تحتاجه الفعالية فقط.", [
              "تجنّب الأسماء وأرقام الهواتف وأعمار الأطفال: كومنز يعرف المنزل أصلاً." ]] ]],
          ["note", "تُقفل الأسئلة عندما يسجّل أول منزل، فأنهِها قبل فتح التسجيل."] ] },
        { id: "publish", h: "النشر وفتح التسجيل", b: [
          ["ul", [
            "{{adm_announce}} يعرض الفعالية للسكان على أنها قريباً دون أن يتمكن أحد من التسجيل بعد.",
            "{{adm_publish_open}} ينشرها ويفتح التسجيل فوراً.",
            "إن كان ينقص أمر مطلوب فسيعرض كومنز ما يجب إضافته أولاً.",
            "لا يستطيع مشرف الفعالية الواحدة النشر؛ ينشرها منظّم فعاليات أو مشرف مجتمع." ]],
          "بعد النشر:",
          ["ul", [
            "{{adm_pause_signups}} و{{adm_open_signups}} يوقفان التسجيل ويعيدانه في أي وقت.",
            "يكتب {{ev_share}} رسالة بالإنجليزية والعربية لترسلها على واتساب." ]] ] },
        { id: "sign-ups", h: "متابعة التسجيلات", b: [
          "يعرض {{adm_signups}} كل منزل مسجّل مع إجاباته. ولكل منزل يمكنك:",
          ["ul", [
            ["{{adm_su_hide}} من الخريطة والقائمة.", [
              "يحتفظ بمكانه." ]],
            "{{adm_su_move_pin}} لهذه الفعالية.",
            "{{adm_su_spot_set}}، في الفعاليات ذات الأماكن المرقّمة.",
            "إضافة ملاحظة لا يراها إلا أهل ذلك المنزل ({{adm_su_note}}).",
            "{{adm_su_withdraw}}." ]],
          ["ul", [
            ["{{adm_csv}} ينزّل أرقام الوحدات والإجابات والملاحظات.", [
              "لا تشارك الملف إلا مع من ينظّمون الفعالية." ]] ]] ] },
        { id: "announcement", h: "{{adm_tab_banner}}", b: [
          ["ul", [
            ["سطر واحد في أعلى كل صفحة، لكل عضو.", [
              "أعمال طرق أو أخبار فعالية أو تذكيرات (حتى 280 حرفاً)." ]],
            "اضغط {{adm_banner_post}}.",
            "أنزله عند إغلاق الفعالية، أو أزله في أي وقت بـ{{adm_banner_clear}}." ]] ] },
        { id: "event-night", h: "في ليلة الفعالية", b: [
          ["ul", [
            ["إذا كانت للفعالية مفاتيح يوم الفعالية:", [
              "تعلّم المنازل نفسها مفتوحة أو منتهية وتبيّن كم تبقى لديها.",
              "يمكن للجيران الإبلاغ عن منزل يبدو أنه انتهى. يُسأل أهل المنزل أولاً، ولا تتغير الخريطة إلا بعد أن يبلّغ 3 جيران." ]],
            "يمكنك أيضاً تغيير حالة منزل بنفسك تحت {{adm_signups}}.",
            "أوقف التسجيل إن احتجت.",
            "تتجدد صفحة الفعالية كل دقيقتين." ]] ] },
        { id: "close", h: "إغلاق الفعالية", b: [
          ["ul", [
            "عندما تنتهي اضغط {{adm_close}}.",
            "اكتب الاسم المختصر للفعالية للتأكيد.",
            "اضغط {{adm_close_go}}.",
            ["يتوقف التسجيل وتبقى الأرقام تحت الماضية.", [
              "لا يُحذف شيء." ]] ]],
          ["note", "إن نسيت فإن الفعالية تُغلق تلقائياً بعد انتهائها."] ] }
      ],
      related: ["organizers", "events"]
    }
  },

  "organizers/community": {
    en: {
      title: "Organizers: the Community tab", crumb: "The Community tab",
      lede: "What community admins can do there.",
      sections: [
        { id: "admins", h: "{{adm_ad_open}}", b: [
          ["ul", [
            "See everyone who helps run the community, by name, for each level.",
            "Add a member by email, or send a one-time invite link.",
            "Remove anyone with one tap.",
            "See [[organizers#get-access]]." ]] ] },
        { id: "households", h: "{{adm_hh_open}}", b: [
          ["ul", [
            "See every home by village, with its members and map pin.",
            "Search by number, village or name.",
            ["When someone asks to join a home that is already at its member limit, you see them under {{adm_hh_pending}}.", [
              "{{adm_hh_approve}} or {{adm_hh_decline}}." ]],
            ["You can also:", [
              "Fix an address ({{adm_hh_edit}}).",
              "Fix a home's pin ({{adm_hh_pin_fix}}); it changes on every map.",
              "Clear a member's name ({{adm_hh_clearname}}).",
              "Remove a member." ]] ]] ] },
        { id: "codes", h: "{{adm_codes}}", b: [
          ["ul", [
            "Two codes live here: the {{adm_code_join}} and the {{adm_code_community}}.",
            "Change a code if someone who knew it leaves.",
            "Changing a code stops the old one at once." ]],
          ["note", "The new code is shown only once, so copy it before you leave the page."] ] },
        { id: "announcement", h: "{{adm_tab_banner}}", b: [
          ["ul", [
            "One line at the top of every page, for every member.",
            "Post it with {{adm_banner_post}}.",
            "Take it down with {{adm_banner_clear}}." ]] ] },
        { id: "health", h: "{{adm_h_open}}", b: [
          "What it shows:",
          ["ul", [
            "Whether backups and cleanups are running.",
            "Whether notifications went out.",
            ["Notices that need you:", [
              "A household left.",
              "A pin looks far from its village.",
              "An event has ended." ]],
            "Tap {{adm_h_again}} to check again." ]] ] },
        { id: "section-names", h: "{{adm_mn_open}}", b: [
          ["ul", [
            ["say", "adm_row_names_d"],
            "A community that renames a section keeps its own name everywhere, including in help pages that mention it by its usual name." ]] ] },
        { id: "modules", h: "{{adm_md_open}}", b: [
          ["ul", [
            ["say", "adm_row_modules_d"],
            "Residents see only the sections that are on.",
            ["Switching one off deletes nothing.", [
              "Switch it back on and everything is still there." ]],
            "The Help pages for a section that is off are hidden too." ]] ] },
        { id: "info-pages", h: "{{adm_ci_title}}", b: [
          "The pages residents read under The Community → {{cm_tab_info}}, in the order you set.",
          ["ul", [
            ["{{adm_ci_add}}, then give it:", [
              "A name in English (and Arabic).",
              "A short line and text.",
              "Optionally, rows with up to two buttons (Call, Email, Directions or Link)." ]],
            "Use {{adm_ci_up}} and {{adm_ci_down}} to order them.",
            "Use {{adm_ci_hidden}} to hide one.",
            "Residents won't see these pages until The Community is switched on in {{adm_md_title}}." ]],
          ["note", "No personal phone numbers or names of residents: organisations only."] ] },
        { id: "requests", h: "{{fbr_rq_title}}", b: [
          "What residents ask your sections for, in Organizer Tools → Community → {{fbr_rq_title}}:",
          ["ul", [
            ["Who sees which:", [
              "Bookings admins: {{fbr_reason_place_request}}.",
              "Events organizers: {{fbr_reason_event_request}}, with the kind and whether the person wants to organize it.",
              "Community admins: {{fbr_reason_info_suggest}}, and all of the others.",
              "Cats coordinators: {{fbr_reason_cats_volunteer}}." ]],
            "Each shows the home, the text and the page it was sent from. Open ones come first, newest first.",
            ["The contact the person chose is a link you can tap: their account email, or their WhatsApp number.", [
              "Only admins added by name see it. With the community code alone you see {{fbr_rq_hidden}}." ]],
            "Tap {{fbr_rq_done}} when it's handled; {{fbr_rq_undone}} undoes it. The row shows how many are still open.",
            "Saying yes to organizing gives no access by itself: add them the usual way ({{adm_ad_open}})." ]],
          ["note", "Contact details are removed 90 days after you mark a request done."] ] },
        { id: "feedback", h: "{{adm_fb_title}}", b: [
          ["ul", [
            "The ideas and problems residents send.",
            "Each comes with the home it came from, so you can follow up." ]] ] },
        { id: "admin-log", h: "{{adm_log_title}}", b: [
          ["ul", [
            "The last 100 organizer actions, newest first.",
            "Who changed what, such as fixing an address, moving a pin, changing a code or publishing an event." ]] ] }
      ],
      related: ["organizers", "organizers/events", "community"]
    },
    ar: {
      title: "المنظّمون: تبويب المجتمع", crumb: "تبويب المجتمع",
      lede: "ما يمكن لمشرفي المجتمع فعله هناك.",
      sections: [
        { id: "admins", h: "{{adm_ad_open}}", b: [
          ["ul", [
            "اطّلع على كل من يساعد في إدارة المجتمع بالاسم لكل مستوى.",
            "أضف عضواً بالبريد أو أرسل رابط دعوة يعمل مرة واحدة.",
            "أزل أي شخص بلمسة.",
            "انظر [[organizers#get-access]]." ]] ] },
        { id: "households", h: "{{adm_hh_open}}", b: [
          ["ul", [
            "اطّلع على كل منزل حسب القرية مع أعضائه ودبوسه.",
            "ابحث برقم أو قرية أو اسم.",
            ["عندما يطلب أحد الانضمام إلى منزل بلغ حدّ الأعضاء فسترى طلبه تحت {{adm_hh_pending}}.", [
              "{{adm_hh_approve}} أو {{adm_hh_decline}}." ]],
            ["ويمكنك أيضاً:", [
              "تصحيح عنوان ({{adm_hh_edit}}).",
              "تصحيح دبوس منزل ({{adm_hh_pin_fix}})؛ يتغير على كل الخرائط.",
              "مسح اسم عضو ({{adm_hh_clearname}}).",
              "إزالة عضو." ]] ]] ] },
        { id: "codes", h: "{{adm_codes}}", b: [
          ["ul", [
            "هنا رمزان: {{adm_code_join}} و{{adm_code_community}}.",
            "غيّر الرمز إذا غادر من كان يعرفه.",
            "تغيير الرمز يوقف القديم فوراً." ]],
          ["note", "يظهر الرمز الجديد مرة واحدة فقط، فانسخه قبل مغادرة الصفحة."] ] },
        { id: "announcement", h: "{{adm_tab_banner}}", b: [
          ["ul", [
            "سطر واحد في أعلى كل صفحة، لكل عضو.",
            "انشره بـ{{adm_banner_post}}.",
            "أنزله بـ{{adm_banner_clear}}." ]] ] },
        { id: "health", h: "{{adm_h_open}}", b: [
          "ما يعرضه:",
          ["ul", [
            "هل تعمل النسخ الاحتياطية وعمليات التنظيف.",
            "هل خرجت الإشعارات.",
            ["التنبيهات التي تحتاجك:", [
              "أسرة غادرت.",
              "دبوس يبدو بعيداً عن قريته.",
              "فعالية انتهت." ]],
            "اضغط {{adm_h_again}} للفحص من جديد." ]] ] },
        { id: "section-names", h: "{{adm_mn_open}}", b: [
          ["ul", [
            ["say", "adm_row_names_d"],
            "المجتمع الذي يغيّر اسم قسم يحتفظ باسمه الخاص في كل مكان، ومنه صفحات المساعدة التي تذكره باسمه المعتاد." ]] ] },
        { id: "modules", h: "{{adm_md_open}}", b: [
          ["ul", [
            ["say", "adm_row_modules_d"],
            "يرى السكان الأقسام المفعّلة فقط.",
            ["إيقاف قسم لا يحذف شيئاً.", [
              "أعد تفعيله وسيبقى كل شيء." ]],
            "تُخفى أيضاً صفحات المساعدة الخاصة بقسم متوقف." ]] ] },
        { id: "info-pages", h: "{{adm_ci_title}}", b: [
          "الصفحات التي يقرؤها السكان تحت المجتمع ← {{cm_tab_info}} بالترتيب الذي تحدده.",
          ["ul", [
            ["{{adm_ci_add}} ثم أعطها:", [
              "اسماً بالإنجليزية (والعربية).",
              "سطراً قصيراً ونصاً.",
              "واختيارياً صفوفاً بزرّين كحد أقصى (اتصال أو بريد أو اتجاهات أو رابط)." ]],
            "استخدم {{adm_ci_up}} و{{adm_ci_down}} للترتيب.",
            "استخدم {{adm_ci_hidden}} للإخفاء.",
            "لن يرى السكان هذه الصفحات حتى يُفعَّل المجتمع في {{adm_md_title}}." ]],
          ["note", "لا أرقام هواتف شخصية ولا أسماء سكان: جهات رسمية فقط."] ] },
        { id: "requests", h: "{{fbr_rq_title}}", b: [
          "ما يطلبه السكان من أقسامك، في أدوات المنظّم ← المجتمع ← {{fbr_rq_title}}:",
          ["ul", [
            ["من يرى ماذا:", [
              "مشرفو الحجوزات: {{fbr_reason_place_request}}.",
              "منظّمو الفعاليات: {{fbr_reason_event_request}}، مع النوع وهل يودّ الشخص تنظيمها.",
              "مشرفو المجتمع: {{fbr_reason_info_suggest}}، وكل ما سبق.",
              "منسّقو القطط: {{fbr_reason_cats_volunteer}}." ]],
            "يظهر لكل طلب المنزل والنص والصفحة التي أُرسل منها. المفتوحة أولاً، والأحدث أولاً.",
            ["طريقة التواصل التي اختارها الشخص رابط يمكنك الضغط عليه: بريد حسابه أو رقم واتساب.", [
              "لا يراها إلا المشرفون المضافون بالاسم. برمز المجتمع وحده ترى {{fbr_rq_hidden}}." ]],
            "اضغط {{fbr_rq_done}} عند الانتهاء منه؛ و{{fbr_rq_undone}} يتراجع عن ذلك. يعرض الصف عدد المفتوحة.",
            "قول نعم للتنظيم لا يعطي أي صلاحية بحد ذاته: أضفه بالطريقة المعتادة ({{adm_ad_open}})." ]],
          ["note", "تُحذف بيانات التواصل بعد 90 يوماً من تمييز الطلب كمنجز."] ] },
        { id: "feedback", h: "{{adm_fb_title}}", b: [
          ["ul", [
            "الأفكار والمشكلات التي يرسلها السكان.",
            "يأتي كل منها مع المنزل الذي أرسله لتتمكن من المتابعة." ]] ] },
        { id: "admin-log", h: "{{adm_log_title}}", b: [
          ["ul", [
            "آخر 100 إجراء للمنظّمين، الأحدث أولاً.",
            "من غيّر ماذا، مثل تصحيح عنوان أو نقل دبوس أو تغيير رمز أو نشر فعالية." ]] ] }
      ],
      related: ["organizers", "organizers/events", "community"]
    }
  }
});
