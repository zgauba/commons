/* Help site text: Organizers (HLP). Format: see content.js. */
Object.assign(JC_HELP.text, {
  "organizers": {
    en: {
      title: "Organizer levels", crumb: "Organizers",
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
            ["{{adm_title}} is the {{tab_admin}} button in the bottom bar and the {{tab_admin}} tile on the Commons home.", [
              "It is also the {{mh_organizer}} row in {{tab_my_home}} → {{mh_tab_app}}.",
              "You can hide the bottom-bar button in {{tab_my_home}} → {{mh_tab_app}} → {{mha_bar}}; the tile stays.",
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
          ["note", "Once the event closes they can only read and download its sign-ups, for 5 days. Then their access ends. A community admin can remove them sooner."] ] },
        { id: "module-admins", h: "Module admins", b: [
          ["say", "adm_ad_can_bookings"],
          ["say", "adm_ad_can_pets"],
          ["say", "adm_ad_can_marketplace"] ] },
        { id: "programmes", h: "Programme roles: Cats", b: [
          ["say", "adm_ad_can_cats"],
          ["say", "adm_ad_can_cats_vol"] ] },
        { id: "get-access", h: "How someone gets access", b: [
          "A community admin opens {{adm_title}} → {{adm_tab_community}} → {{adm_ad_open}}, then:",
          ["ul", [
            ["To add a member who already has an account:", [
              "Under {{adm_ad_add_title}}, type the email they sign in with.",
              "Tap {{adm_ad_add_find}}.",
              "Tick the roles.",
              "Tap {{adm_ad_add_give}}." ]],
            ["A member you add by email sees a note on the Commons home.", [
              "{{hub_role_ok}} closes it.",
              "{{hub_role_leave}} gives the role up." ]],
            ["Or invite one person by link:", [
              "Tap {{adm_ad_make}} and send the link to that person yourself.",
              "It works once, for 3 days (24 hours for a community admin link).",
              "Whoever opens it first gets the role." ]] ]],
          "The community admin code:",
          ["ul", [
            "It unlocks {{adm_title}} on your account until you haven't used them for 60 days, or the code is changed.",
            "Type it under {{adm_code}} and tap {{adm_unlock}}.",
            "To get there with no role yet: {{tab_my_home}} → {{mh_tab_app}} → {{mh_have_code}}",
            "Event organizers and other helpers don't need a code; a community admin adds them by email.",
            "Adding admins, by email or by link, needs a community admin added by name. With the code alone, Commons says “Only admins added by name can add admins.”" ]],
          ["note", "Keep at least two community admins, from different households, so the community is never left without one."],
          ["ul", [
            ["The last community admin who tries to delete their account is asked to add another admin first.", [
              "They can still delete: {{mh_delete_anyway}}." ]],
            ["If a community is left with no community admin, Commons tells the people who run Commons.", [
              "They change the community code and give the new one to the person who should run the community." ]] ]] ] },
        { id: "scenarios", h: "What to do when…", b: [] },
        { id: "s-member-left", h: "A household member left", b: [
          ["ul", [
            "{{adm_h_open}} tells you when someone leaves a home.",
            "Someone who should no longer be in Commons? You can remove them: [[organizers/community#households]].",
            ["If they knew the join code, consider changing it.", [
              "Go to {{adm_title}} → {{adm_tab_community}} → {{adm_codes}}.",
              "The old code stops at once.",
              "The new one is shown only once, so copy it before you leave the page." ]] ]] ] },
        { id: "s-helper", h: "Add a helper for one event", b: [
          ["ul", [
            "Only a community admin can do this. Event organizers: ask one.",
            "Open the event in {{adm_title}} → {{adm_tab_events}}.",
            "Go to {{adm_admins}} and tap {{adm_admins_link}}.",
            ["Send the link to that one person.", [
              "It works once, for 3 days." ]] ]] ] },
        { id: "s-wrong-pin", h: "A pin is in the wrong place", b: [
          ["ul", [
            ["For one event: open its {{adm_signups}} and tap {{adm_su_move_pin}}.", [
              "Then tap {{adm_pm_event}}. {{adm_pm_home}} moves the home's own pin on every map." ]],
            ["On every map: go to {{adm_tab_community}} → {{adm_hh_open}} and tap {{adm_hh_pin_fix}} (or {{adm_hh_pin_set}} if it has none).", [
              "This fixes the home's own pin." ]] ]] ] },
        { id: "s-out-of-treats", h: "Homes reported as done", b: [
          "The household is asked first, and the map changes only after 3 neighbours report. If you need to act yourself:",
          ["ul", [
            "Open {{adm_signups}} and find the home.",
            ["Tap {{adm_su_mark_done}} (or {{adm_su_mark_done_treats}}).", [
              "The household is told an organizer changed it." ]],
            "{{adm_su_mark_open}} (or {{adm_su_mark_open_treats}}) puts it back.",
            "These buttons show only if the event has the switch on, from 2 hours before the start until you close it." ]] ] },
        { id: "s-locked", h: "{{adm_title}} are locked", b: [
          ["ul", [
            "Your unlock has ended: 60 days without use, or the code was changed.",
            ["Either:", [
              "Enter the community admin code again and tap {{adm_unlock}}.",
              "Or ask a community admin to add you by email, which needs no code." ]] ]] ] },
        { id: "s-remove-signup", h: "Remove a mistaken sign-up", b: [
          ["ul", [
            "Open {{adm_signups}} and find the home.",
            ["Tap {{adm_su_withdraw}}.", [
              "Its place is freed and the household is told an organizer removed it." ]],
            "There is no Undo, but the household can sign up again while sign-ups are open." ]] ] },
        { id: "s-link-stops", h: "Admin link not working", b: [
          ["ul", [
            ["An event-admin link made by a community admin who holds only the community code stops working when:", [
              "That code is changed.",
              "Or that admin's unlock goes 60 days unused." ]],
            "Make the link again from an admin who is added by email or invite." ]] ] }
      ],
      related: ["organizers/events", "organizers/community", "privacy"]
    },
    ar: {
      title: "مستويات المنظّمين", crumb: "المنظّمون",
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
            ["{{adm_title}} هي زر {{tab_admin}} في الشريط السفلي وبطاقة {{tab_admin}} في الصفحة الرئيسية لكومنز.", [
              "وهي أيضاً صف {{mh_organizer}} في {{tab_my_home}} ← {{mh_tab_app}}.",
              "يمكنك إخفاء زر الشريط السفلي من {{tab_my_home}} ← {{mh_tab_app}} ← {{mha_bar}}؛ وتبقى البطاقة.",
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
          ["note", "بعد إغلاق الفعالية يمكنه قراءة تسجيلاتها وتنزيلها فقط لمدة 5 أيام، ثم تنتهي صلاحيته. ويمكن لمشرف المجتمع إزالته قبل ذلك."] ] },
        { id: "module-admins", h: "مشرفو الأقسام", b: [
          ["say", "adm_ad_can_bookings"],
          ["say", "adm_ad_can_pets"],
          ["say", "adm_ad_can_marketplace"] ] },
        { id: "programmes", h: "أدوار البرنامج: القطط", b: [
          ["say", "adm_ad_can_cats"],
          ["say", "adm_ad_can_cats_vol"] ] },
        { id: "get-access", h: "كيف يحصل شخص على الصلاحية", b: [
          "يفتح مشرف المجتمع {{adm_title}} ← {{adm_tab_community}} ← {{adm_ad_open}}، ثم:",
          ["ul", [
            ["لإضافة عضو لديه حساب:", [
              "تحت {{adm_ad_add_title}} اكتب البريد الذي يسجّل به الدخول.",
              "اضغط {{adm_ad_add_find}}.",
              "ضع علامة على الأدوار.",
              "اضغط {{adm_ad_add_give}}." ]],
            ["يرى العضو الذي تضيفه بالبريد ملاحظة في الصفحة الرئيسية لكومنز.", [
              "{{hub_role_ok}} يغلقها.",
              "{{hub_role_leave}} يتخلى عن الدور." ]],
            ["أو ادعُ شخصاً واحداً برابط:", [
              "اضغط {{adm_ad_make}} وأرسل الرابط بنفسك إلى ذلك الشخص.",
              "يعمل مرة واحدة لمدة 3 أيام (24 ساعة لرابط مشرف المجتمع).",
              "من يفتحه أولاً يحصل على الدور." ]] ]],
          "رمز مشرف المجتمع:",
          ["ul", [
            "يفتح {{adm_title}} على حسابك حتى تمرّ 60 يوماً دون استخدامها أو يتغير الرمز.",
            "اكتبه تحت {{adm_code}} واضغط {{adm_unlock}}.",
            "للوصول إليه قبل أن يكون لديك دور: {{tab_my_home}} ← {{mh_tab_app}} ← {{mh_have_code}}",
            "منظّمو الفعاليات وغيرهم من المساعدين لا يحتاجون رمزاً؛ يضيفهم مشرف المجتمع بالبريد.",
            "إضافة المشرفين، بالبريد أو برابط، تحتاج مشرف مجتمع مضافاً بالاسم. بالرمز وحده يقول كومنز: «لا يضيف المشرفين إلا المشرفون المضافون بالاسم.»" ]],
          ["note", "احرص على وجود مشرفَي مجتمع على الأقل من منزلين مختلفين كي لا يبقى المجتمع بلا مشرف."],
          ["ul", [
            ["عندما يحاول آخر مشرف للمجتمع حذف حسابه يُطلب منه أن يضيف مشرفاً آخر أولاً.", [
              "ويمكنه مع ذلك الحذف: {{mh_delete_anyway}}." ]],
            ["إذا بقي المجتمع بلا مشرف مجتمع، يُبلِّغ كومنز القائمين على تشغيل كومنز.", [
              "يغيّرون رمز المجتمع ويعطون الرمز الجديد لمن ينبغي أن يدير المجتمع." ]] ]] ] },
        { id: "scenarios", h: "ماذا تفعل عندما…", b: [] },
        { id: "s-member-left", h: "غادر أحد أفراد أسرة", b: [
          ["ul", [
            "يخبرك {{adm_h_open}} عندما يغادر أحد منزلاً.",
            "شخص لم يعد ينبغي أن يكون في كومنز؟ يمكنك إزالته: [[organizers/community#households]].",
            ["إن كانوا يعرفون رمز الانضمام ففكّر في تغييره.", [
              "اذهب إلى {{adm_title}} ← {{adm_tab_community}} ← {{adm_codes}}.",
              "يتوقف الرمز القديم فوراً.",
              "يظهر الجديد مرة واحدة فقط، فانسخه قبل مغادرة الصفحة." ]] ]] ] },
        { id: "s-helper", h: "مساعد لفعالية واحدة", b: [
          ["ul", [
            "لا يستطيع ذلك إلا مشرف مجتمع. إن كنت منظّم فعاليات فاطلب منه.",
            "افتح الفعالية في {{adm_title}} ← {{adm_tab_events}}.",
            "اذهب إلى {{adm_admins}} واضغط {{adm_admins_link}}.",
            ["أرسل الرابط إلى ذلك الشخص وحده.", [
              "يعمل مرة واحدة لمدة 3 أيام." ]] ]] ] },
        { id: "s-wrong-pin", h: "دبوس في غير مكانه", b: [
          ["ul", [
            ["لفعالية واحدة: افتح {{adm_signups}} واضغط {{adm_su_move_pin}}.", [
              "ثم اضغط {{adm_pm_event}}. أما {{adm_pm_home}} فينقل دبوس المنزل نفسه على كل الخرائط." ]],
            ["على كل الخرائط: اذهب إلى {{adm_tab_community}} ← {{adm_hh_open}} واضغط {{adm_hh_pin_fix}} (أو {{adm_hh_pin_set}} إن لم يكن له دبوس).", [
              "يصحّح هذا دبوس المنزل نفسه." ]] ]] ] },
        { id: "s-out-of-treats", h: "يقول الجيران إن منزلاً انتهى", b: [
          "يُسأل أهل المنزل أولاً، ولا تتغير الخريطة إلا بعد أن يبلّغ 3 جيران. وإذا احتجت إلى التصرف بنفسك:",
          ["ul", [
            "افتح {{adm_signups}} وابحث عن المنزل.",
            ["اضغط {{adm_su_mark_done}} (أو {{adm_su_mark_done_treats}}).", [
              "يُبلَّغ أهل المنزل بأن منظّماً غيّر ذلك." ]],
            "يعيده {{adm_su_mark_open}} (أو {{adm_su_mark_open_treats}}).",
            "تظهر هذه الأزرار فقط إذا كان المفتاح مفعّلاً في الفعالية، من ساعتين قبل البداية حتى تغلقها." ]] ] },
        { id: "s-locked", h: "تقول {{adm_title}} إنها مقفلة", b: [
          ["ul", [
            "انتهى فتحك: مرّت 60 يوماً دون استخدام أو تغيّر الرمز.",
            ["إما:", [
              "أدخل رمز مشرف المجتمع مرة أخرى واضغط {{adm_unlock}}.",
              "أو اطلب من مشرف مجتمع أن يضيفك بالبريد، ولا يحتاج ذلك رمزاً." ]] ]] ] },
        { id: "s-remove-signup", h: "تم تسجيل بالخطأ", b: [
          ["ul", [
            "افتح {{adm_signups}} وابحث عن المنزل.",
            ["اضغط {{adm_su_withdraw}}.", [
              "يتحرر مكانه ويُبلَّغ أهل المنزل بأن منظّماً أزاله." ]],
            "لا يوجد تراجع، لكن يمكن لأهل المنزل التسجيل مجدداً ما دام التسجيل مفتوحاً." ]] ] },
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
            "Open {{adm_title}} → {{adm_tab_events}} and tap {{adm_new}}.",
            ["Start from a template, and change anything after:", [
              "{{tpl_haq_al_laila}}, {{tpl_halloween}}, {{tpl_gathering}}, {{tpl_market}}, {{tpl_yard_sale}}, {{tpl_holiday_lights}} or {{tpl_blank}}." ]],
            "Give it a title in English (and Arabic if you like).",
            "Set its start and end.",
            ["Decide the kind:", [
              "{{ed_kind_homes}}: each signed-up home is a stop.",
              "{{ed_kind_venue}}." ]],
            ["Under {{ed_features}}, choose what homes and neighbours can do on the night.", [
              "The {{tpl_halloween}} and {{tpl_haq_al_laila}} templates switch all three on." ]],
            "Under {{ed_safety}}, add the security number and a meeting point for a lost child.",
            "For one place, you can set {{ed_capacity}} and give out numbered spots." ]],
          ["note", "A one-place event needs approval from community management (JICM) first, so get it before you publish."] ] },
        { id: "questions", h: "Sign-up questions", b: [
          ["ul", [
            "Under {{ed_questions}}, tap {{ed_q_add}}.",
            ["Each question is {{ed_q_t_enum}}, {{ed_q_t_bool}} or {{ed_q_t_text}}.", [
              "It can be {{ed_q_req}}.",
              "A {{ed_q_t_enum}} question can set the pin's ring colour or icon on the map.",
              "At an event held at homes, neighbours can see {{ed_q_t_enum}} and {{ed_q_t_bool}} answers.",
              "Only the organizers and the home itself see a {{ed_q_t_text}}." ]],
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
            "{{adm_su_move_pin}}, for this event or everywhere (not for an event in one place).",
            "{{adm_su_spot_set}}, on events with numbered spots.",
            "Add a note for that household ({{adm_su_note}}). Only they and the event's organizers see it.",
            "{{adm_su_withdraw}}." ]],
          ["ul", [
            ["{{adm_csv}} downloads unit numbers, map locations (not for an event in one place), answers, notes and sign-up times, including homes that withdrew.", [
              "Share the file only with the people running the event." ]] ]] ] },
        { id: "announcement", h: "{{adm_tab_banner}}", b: [
          ["ul", [
            ["One line at the top of every page, for every member.", [
              "Road works, event news, reminders (up to 280 characters)." ]],
            "Tap {{adm_banner_post}}.",
            "To have it go by itself, pick a live event under {{adm_banner_tie}}.",
            "Or take it down any time with {{adm_banner_clear}}." ]] ] },
        { id: "event-night", h: "On the night", b: [
          ["ul", [
            ["If the event has the on-the-day switches, from 2 hours before the start:", [
              "Homes mark themselves open or done and show how much is left.",
              "Neighbours can report a home that looks done. The household is asked first, and the map changes only after 3 neighbours report." ]],
            "You can also change a home yourself under {{adm_signups}}.",
            "Pause sign-ups if you need to.",
            "From 2 hours before the start until the end, the event page refreshes every 2 minutes. An event in one place doesn't." ]] ] },
        { id: "close", h: "Close the event", b: [
          ["ul", [
            "When it is over, tap {{adm_close}}.",
            "Type the event's short name to confirm.",
            "Tap {{adm_close_go}}.",
            ["Sign-ups stop and the numbers are kept under {{adm_ev_past}}.", [
              "Answers and notes are cleared 30 days later, so download the sign-ups before then if you need them." ]] ]],
          ["note", "If you forget, an event closes by itself a day after it ends. One with no start date never does."] ] }
      ],
      related: ["organizers", "events"]
    },
    ar: {
      title: "المنظّمون: إدارة فعالية", crumb: "إدارة فعالية",
      lede: "من فعالية جديدة إلى إغلاقها.",
      sections: [
        { id: "new-event", h: "ابدأ فعالية", b: [
          ["ul", [
            "افتح {{adm_title}} ← {{adm_tab_events}} واضغط {{adm_new}}.",
            ["ابدأ من قالب، وغيّر ما تشاء بعدها:", [
              "{{tpl_haq_al_laila}} أو {{tpl_halloween}} أو {{tpl_gathering}} أو {{tpl_market}} أو {{tpl_yard_sale}} أو {{tpl_holiday_lights}} أو {{tpl_blank}}." ]],
            "أعطها عنواناً بالإنجليزية (وبالعربية إن شئت).",
            "حدّد تاريخي البداية والنهاية.",
            ["حدّد النوع:", [
              "{{ed_kind_homes}}: كل منزل مسجّل محطة.",
              "{{ed_kind_venue}}." ]],
            ["تحت {{ed_features}} اختر ما يمكن للمنازل والجيران فعله في ليلة الفعالية.", [
              "يشغّل قالبا {{tpl_halloween}} و{{tpl_haq_al_laila}} الثلاثة كلها." ]],
            "تحت {{ed_safety}} أضف رقم الأمن ونقطة لقاء لطفل تائه.",
            "للمكان الواحد يمكنك تحديد {{ed_capacity}} وتوزيع أماكن مرقّمة." ]],
          ["note", "الفعالية في مكان واحد تحتاج إلى موافقة إدارة المجتمع (JICM) أولاً، فاحصل عليها قبل النشر."] ] },
        { id: "questions", h: "أسئلة التسجيل", b: [
          ["ul", [
            "تحت {{ed_questions}} اضغط {{ed_q_add}}.",
            ["كل سؤال هو {{ed_q_t_enum}} أو {{ed_q_t_bool}} أو {{ed_q_t_text}}.", [
              "يمكن أن يكون {{ed_q_req}}.",
              "سؤال {{ed_q_t_enum}} يمكن أن يحدد لون حلقة الدبوس أو أيقونته على الخريطة.",
              "في الفعاليات التي تقام في المنازل، يرى الجيران إجابات {{ed_q_t_enum}} و{{ed_q_t_bool}}.",
              "أما إجابات {{ed_q_t_text}} فلا يراها إلا المنظّمون وأهل المنزل." ]],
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
            "{{adm_su_move_pin}}، لهذه الفعالية أو في كل مكان (ليس في فعالية تُقام في مكان واحد).",
            "{{adm_su_spot_set}}، في الفعاليات ذات الأماكن المرقّمة.",
            "إضافة ملاحظة لأهل ذلك المنزل ({{adm_su_note}}). لا يراها إلا هم ومنظّمو الفعالية.",
            "{{adm_su_withdraw}}." ]],
          ["ul", [
            ["{{adm_csv}} ينزّل أرقام الوحدات ومواقعها (إلا في فعالية تُقام في مكان واحد) والإجابات والملاحظات وأوقات التسجيل، ومنها المنازل المنسحبة.", [
              "لا تشارك الملف إلا مع من ينظّمون الفعالية." ]] ]] ] },
        { id: "announcement", h: "{{adm_tab_banner}}", b: [
          ["ul", [
            ["سطر واحد في أعلى كل صفحة، لكل عضو.", [
              "أعمال طرق أو أخبار فعالية أو تذكيرات (حتى 280 حرفاً)." ]],
            "اضغط {{adm_banner_post}}.",
            "ليُزال وحده اختر فعالية منشورة تحت {{adm_banner_tie}}.",
            "أو أزله في أي وقت بـ{{adm_banner_clear}}." ]] ] },
        { id: "event-night", h: "في ليلة الفعالية", b: [
          ["ul", [
            ["إذا كانت للفعالية مفاتيح يوم الفعالية، من ساعتين قبل البداية:", [
              "تعلّم المنازل نفسها مفتوحة أو منتهية وتبيّن كم تبقى لديها.",
              "يمكن للجيران الإبلاغ عن منزل يبدو أنه انتهى. يُسأل أهل المنزل أولاً، ولا تتغير الخريطة إلا بعد أن يبلّغ 3 جيران." ]],
            "يمكنك أيضاً تغيير حالة منزل بنفسك تحت {{adm_signups}}.",
            "أوقف التسجيل إن احتجت.",
            "من ساعتين قبل البداية حتى النهاية تتجدد صفحة الفعالية كل دقيقتين، إلا في فعالية تُقام في مكان واحد." ]] ] },
        { id: "close", h: "إغلاق الفعالية", b: [
          ["ul", [
            "عندما تنتهي اضغط {{adm_close}}.",
            "اكتب الاسم المختصر للفعالية للتأكيد.",
            "اضغط {{adm_close_go}}.",
            ["يتوقف التسجيل وتبقى الأرقام تحت {{adm_ev_past}}.", [
              "تُمسح الإجابات والملاحظات بعد 30 يوماً، فنزّل التسجيلات قبل ذلك إن احتجتها." ]] ]],
          ["note", "إن نسيت فإن الفعالية تُغلق تلقائياً بعد يوم من انتهائها. والفعالية بلا تاريخ بداية لا تُغلق وحدها."] ] }
      ],
      related: ["organizers", "events"]
    }
  },

  "organizers/community": {
    en: {
      title: "Organizers: Community", crumb: "The Community tab",
      lede: "What community admins can do there.",
      sections: [
        { id: "admins", h: "{{adm_ad_open}}", b: [
          ["ul", [
            "See everyone who helps run the community, by name, for each level.",
            "Add a member by email, or send a one-time invite link.",
            "Remove anyone; the app asks you to confirm first.",
            "See [[organizers#get-access]]." ]] ] },
        { id: "households", h: "{{adm_hh_open}}", b: [
          ["ul", [
            "See every home by village, with its members and map pin.",
            "Search by number, village or name.",
            ["When someone asks to join a home that is already at its member limit, you see them under {{adm_hh_pending}}.", [
              "{{adm_hh_approve}} or {{adm_hh_decline}}.",
              "Commons can notify you: {{wp_kind_admin_full}}. See [[notifications#kinds]]." ]],
            ["You can also:", [
              "Fix an address ({{adm_hh_edit}}).",
              "Fix a home's pin ({{adm_hh_pin_fix}}); it changes on every map.",
              "Clear a member's name ({{adm_hh_clearname}})." ]],
            ["{{adm_hh_remove}} takes a person out of their home and out of Commons.", [
              "They lose what members see, and any role they have here.",
              "If nobody else lives there, the home's pets, bookings and event sign-ups go too.",
              "To come back they need the join code. If they know it, change it under {{adm_codes}}.",
              "The person who runs Commons can't be removed." ]] ]] ] },
        { id: "codes", h: "{{adm_codes}}", b: [
          ["ul", [
            "Two codes live here: the {{adm_code_join}} and the {{adm_code_community}}.",
            "Change a code if someone who knew it leaves.",
            "Changing a code stops the old one at once." ]],
          ["note", "The new code is shown only once, so copy it before you leave the page."] ] },
        { id: "announcement", h: "{{adm_tab_banner}}", b: [
          ["ul", [
            "It has its own tab in {{adm_title}}: {{adm_tab_banner}}.",
            "One line at the top of every page, for every member.",
            "Post it with {{adm_banner_post}}.",
            "Take it down with {{adm_banner_clear}}." ]] ] },
        { id: "health", h: "{{adm_h_open}}", b: [
          "What it shows:",
          ["ul", [
            "Whether backups and cleanups are running.",
            "Whether notifications went out.",
            ["Notices that need you:", [
              "Someone left a home.",
              "A pin looks far from its village.",
              "Unusually many pets or sightings were moderated in a day.",
              "An event has ended." ]],
            ["Commons can notify you about these: [[notifications#kinds]].", [
              "{{wp_kind_admin_pin}}, {{wp_kind_admin_left}}, {{wp_kind_admin_moderation}}." ]],
            "Tap {{adm_h_again}} to check again." ]] ] },
        { id: "section-names", h: "{{adm_mn_open}}", b: [
          ["ul", [
            ["say", "adm_row_names_d"],
            "If your community renames a section, the new name shows in the app. These help pages keep the usual name." ]] ] },
        { id: "modules", h: "{{adm_md_open}}", b: [
          ["ul", [
            ["say", "adm_row_modules_d"],
            "Residents can open only the sections that are on. Some that are off show as {{coming_soon}} on the Commons home.",
            ["Someone who opens a link to a section that is off sees which ones are open.", [
              "Community admins also get {{off_admin_btn}} there." ]],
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
            "Use {{adm_ci_hide}} to hide one, and {{adm_ci_show}} to bring it back.",
            "Residents won't see these pages until The Community is switched on in {{adm_md_title}}." ]],
          ["note", "No personal phone numbers or names of residents: organisations only."] ] },
        { id: "places", h: "{{adm_pl_open}}", b: [
          "The shops, parks and other places residents see in The Community:",
          ["ul", [
            ["{{adm_pl_t_check}} holds the reports that need you.", [
              "For a suggested pin, tap {{adm_pl_both}}, then {{adm_pl_use_pin}} or {{adm_pl_keep_pin}}.",
              "If the place has no pin yet: {{adm_pl_see_spot}}, then {{adm_pl_use_pin}} or {{adm_pl_dismiss}}.",
              "You see what was reported, never which home sent it." ]],
            "{{adm_pl_t_all}} lists every place, and {{adm_pl_t_nopin}} those without a pin.",
            ["{{adm_pl_add}} adds one. {{adm_ci_edit}} on a place changes its details or status.", [
              "{{adm_pl_remove}}, in the same form, takes it away with the reports about it.",
              "A court has {{adm_pl_set_status}} instead, and can't be removed here." ]],
            ["{{adm_pl_import}} adds many at once, from a .csv or .geojson file of up to 500 rows.", [
              "Give each place its own ref. The same ref again updates that place.",
              "Only its names and notes change, unless you choose {{adm_pl_imp_replace}}." ]],
            "A new place from a developer's listing can't start as {{cm_s_open}}: it is saved as {{cm_s_unconfirmed}}.",
            "Courts come from Bookings. Change a court's name or pin there, with {{adm_pl_to_bookings}}.",
            "{{adm_pl_homes}} off: residents see places only, and no homes." ]],
          ["note", "Don't copy pins from Google Maps. Place them yourself, or use a source that allows it."] ] },
        { id: "requests", h: "{{fbr_rq_title}}", b: [
          "What residents ask your sections for, in {{adm_title}} → {{adm_tab_community}} → {{fbr_rq_title}}:",
          ["ul", [
            ["Who sees which:", [
              "Bookings admins: {{fbr_reason_place_request}}.",
              "Events organizers: {{fbr_reason_event_request}}, with the kind and whether the person wants to organize it.",
              "Community admins: {{fbr_reason_info_suggest}}, and all of the others.",
              "Cats coordinators: {{fbr_reason_cats_volunteer}}." ]],
            "Residents can send a request only for a section that is on.",
            "Each shows the home, the text and the page it was sent from. Open ones come first, newest first.",
            ["Each contact the person chose is shown: their account email, their WhatsApp number, or both. Tap one to write to them.", [
              "Only admins added by name see it. With the community code alone you see {{fbr_rq_hidden}}.",
              "An email address with unusual characters, such as %, is shown as text to copy, not as a link." ]],
            "Tap {{fbr_rq_done}} when it's handled; {{fbr_rq_undone}} undoes it. The row shows how many are still open.",
            "Saying yes to organizing gives no access by itself: add them the usual way ({{adm_ad_open}})." ]],
          ["note", "Contact details are removed 90 days after you mark a request done, or 180 days after it was sent."] ] },
        { id: "feedback", h: "{{adm_fb_title}}", b: [
          ["ul", [
            "Only the person who runs Commons sees this.",
            "Ideas and problems go there. What residents ask your sections for is under {{fbr_rq_title}}, above." ]] ] },
        { id: "admin-log", h: "{{adm_log_title}}", b: [
          ["ul", [
            "The last 100 organizer actions, newest first.",
            "Who changed what, such as fixing an address, moving a pin, changing a code or publishing an event." ]] ] }
      ],
      related: ["organizers", "organizers/events"]
    },
    ar: {
      title: "المنظّمون: تبويب المجتمع", crumb: "تبويب المجتمع",
      lede: "ما يمكن لمشرفي المجتمع فعله هناك.",
      sections: [
        { id: "admins", h: "{{adm_ad_open}}", b: [
          ["ul", [
            "اطّلع على كل من يساعد في إدارة المجتمع بالاسم لكل مستوى.",
            "أضف عضواً بالبريد أو أرسل رابط دعوة يعمل مرة واحدة.",
            "أزل أي شخص؛ يطلب منك التطبيق التأكيد أولاً.",
            "انظر [[organizers#get-access]]." ]] ] },
        { id: "households", h: "{{adm_hh_open}}", b: [
          ["ul", [
            "اطّلع على كل منزل حسب القرية مع أعضائه ودبوسه.",
            "ابحث برقم أو قرية أو اسم.",
            ["عندما يطلب أحد الانضمام إلى منزل بلغ حدّ الأعضاء فسترى طلبه تحت {{adm_hh_pending}}.", [
              "{{adm_hh_approve}} أو {{adm_hh_decline}}.",
              "يمكن أن يرسل لك كومنز إشعاراً: {{wp_kind_admin_full}}. انظر [[notifications#kinds]]." ]],
            ["ويمكنك أيضاً:", [
              "تصحيح عنوان ({{adm_hh_edit}}).",
              "تصحيح دبوس منزل ({{adm_hh_pin_fix}})؛ يتغير على كل الخرائط.",
              "مسح اسم عضو ({{adm_hh_clearname}})." ]],
            ["يُخرج {{adm_hh_remove}} الشخص من منزله ومن كومنز.", [
              "لن يرى ما يراه الأعضاء، وتنتهي أي صلاحية له هنا.",
              "إذا لم يكن يسكن هناك أحد غيره، تُزال أيضاً حيوانات المنزل وحجوزاته وتسجيلاته في الفعاليات.",
              "للعودة يحتاج إلى رمز الانضمام. وإذا كان يعرفه، فغيّره من {{adm_codes}}.",
              "لا يمكن إزالة من يدير كومنز." ]] ]] ] },
        { id: "codes", h: "{{adm_codes}}", b: [
          ["ul", [
            "هنا رمزان: {{adm_code_join}} و{{adm_code_community}}.",
            "غيّر الرمز إذا غادر من كان يعرفه.",
            "تغيير الرمز يوقف القديم فوراً." ]],
          ["note", "يظهر الرمز الجديد مرة واحدة فقط، فانسخه قبل مغادرة الصفحة."] ] },
        { id: "announcement", h: "{{adm_tab_banner}}", b: [
          ["ul", [
            "له تبويب خاص في {{adm_title}}: {{adm_tab_banner}}.",
            "سطر واحد في أعلى كل صفحة، لكل عضو.",
            "انشره بـ{{adm_banner_post}}.",
            "أنزله بـ{{adm_banner_clear}}." ]] ] },
        { id: "health", h: "{{adm_h_open}}", b: [
          "ما يعرضه:",
          ["ul", [
            "هل تعمل النسخ الاحتياطية وعمليات التنظيف.",
            "هل خرجت الإشعارات.",
            ["التنبيهات التي تحتاجك:", [
              "غادر أحد منزلاً.",
              "دبوس يبدو بعيداً عن قريته.",
              "إشراف كثير على الحيوانات الأليفة أو المشاهدات في يوم واحد.",
              "فعالية انتهت." ]],
            ["يمكن أن يرسل لك كومنز إشعاراً عن هذه: [[notifications#kinds]].", [
              "{{wp_kind_admin_pin}}، {{wp_kind_admin_left}}، {{wp_kind_admin_moderation}}." ]],
            "اضغط {{adm_h_again}} للفحص من جديد." ]] ] },
        { id: "section-names", h: "{{adm_mn_open}}", b: [
          ["ul", [
            ["say", "adm_row_names_d"],
            "إذا غيّر مجتمعك اسم قسم يظهر الاسم الجديد في التطبيق، أما صفحات المساعدة هذه فتُبقي الاسم المعتاد." ]] ] },
        { id: "modules", h: "{{adm_md_open}}", b: [
          ["ul", [
            ["say", "adm_row_modules_d"],
            "لا يفتح السكان إلا الأقسام المشغّلة. وتظهر بعض الأقسام المتوقفة بعلامة {{coming_soon}} في الصفحة الرئيسية.",
            ["من يفتح رابطاً لقسم متوقف يرى الأقسام المتاحة.", [
              "ويظهر لمشرفي المجتمع هناك أيضاً {{off_admin_btn}}." ]],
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
            "استخدم {{adm_ci_hide}} لإخفاء صفحة، و{{adm_ci_show}} لإعادتها.",
            "لن يرى السكان هذه الصفحات حتى يُفعَّل المجتمع في {{adm_md_title}}." ]],
          ["note", "لا أرقام هواتف شخصية ولا أسماء سكان: جهات رسمية فقط."] ] },
        { id: "places", h: "{{adm_pl_open}}", b: [
          "المتاجر والحدائق والأماكن الأخرى التي يراها السكان في قسم المجتمع:",
          ["ul", [
            ["في {{adm_pl_t_check}} البلاغات التي تحتاجك.", [
              "للدبوس المقترح اضغط {{adm_pl_both}}، ثم {{adm_pl_use_pin}} أو {{adm_pl_keep_pin}}.",
              "إن لم يكن للمكان دبوس بعد: {{adm_pl_see_spot}}، ثم {{adm_pl_use_pin}} أو {{adm_pl_dismiss}}.",
              "ترى ما أُبلغ عنه، ولا ترى أبداً أي منزل أرسله." ]],
            "يعرض {{adm_pl_t_all}} كل الأماكن، و{{adm_pl_t_nopin}} ما ليس له دبوس.",
            ["يضيف {{adm_pl_add}} مكاناً. ويغيّر {{adm_ci_edit}} بجانب المكان تفاصيله أو حالته.", [
              "يزيله {{adm_pl_remove}} في النموذج نفسه مع البلاغات عنه.",
              "للملعب زر {{adm_pl_set_status}} بدلاً من ذلك، ولا يمكن إزالته هنا." ]],
            ["يضيف {{adm_pl_import}} أماكن كثيرة دفعة واحدة، من ملف .csv أو .geojson فيه 500 صف على الأكثر.", [
              "أعطِ كل مكان رمز ref خاصاً به. وتكرار الرمز نفسه يحدّث ذلك المكان.",
              "تتغير أسماؤه وملاحظاته فقط، إلا إذا اخترت {{adm_pl_imp_replace}}." ]],
            "المكان الجديد من قائمة مطوّر عقاري لا يبدأ بحالة {{cm_s_open}}، بل يُحفظ بحالة {{cm_s_unconfirmed}}.",
            "الملاعب تأتي من الحجوزات. غيّر اسم الملعب أو دبوسه هناك عبر {{adm_pl_to_bookings}}.",
            "إذا أوقفت {{adm_pl_homes}} يرى السكان الأماكن فقط دون المنازل." ]],
          ["note", "لا تنسخ الدبابيس من خرائط جوجل. ضعها بنفسك، أو استخدم مصدراً يسمح بذلك."] ] },
        { id: "requests", h: "{{fbr_rq_title}}", b: [
          "ما يطلبه السكان من أقسامك، في {{adm_title}} ← {{adm_tab_community}} ← {{fbr_rq_title}}:",
          ["ul", [
            ["من يرى ماذا:", [
              "مشرفو الحجوزات: {{fbr_reason_place_request}}.",
              "منظّمو الفعاليات: {{fbr_reason_event_request}}، مع النوع وهل يودّ الشخص تنظيمها.",
              "مشرفو المجتمع: {{fbr_reason_info_suggest}}، وكل الطلبات الأخرى.",
              "منسّقو القطط: {{fbr_reason_cats_volunteer}}." ]],
            "لا يستطيع السكان إرسال طلب إلا لقسم مفعّل.",
            "يظهر لكل طلب المنزل والنص والصفحة التي أُرسل منها. المفتوحة أولاً، والأحدث أولاً.",
            ["كل طريقة تواصل اختارها الشخص تظهر هنا: بريد حسابه أو رقم واتساب أو كلاهما. اضغط على أيٍّ منها لمراسلته.", [
              "لا يراها إلا المشرفون المضافون بالاسم. برمز المجتمع وحده ترى {{fbr_rq_hidden}}.",
              "البريد الذي فيه رموز غير معتادة، مثل %، يظهر نصًّا للنسخ وليس رابطًا." ]],
            "اضغط {{fbr_rq_done}} عند الانتهاء منه؛ و{{fbr_rq_undone}} يتراجع عن ذلك. يعرض الصف عدد المفتوحة.",
            "قول نعم للتنظيم لا يعطي أي صلاحية بحد ذاته: أضفه بالطريقة المعتادة ({{adm_ad_open}})." ]],
          ["note", "تُحذف بيانات التواصل بعد 90 يوماً من تمييز الطلب كمنجز، أو بعد 180 يوماً من إرساله."] ] },
        { id: "feedback", h: "{{adm_fb_title}}", b: [
          ["ul", [
            "لا يرى هذا إلا من يدير كومنز.",
            "تصل إليه الأفكار والمشكلات. أما ما يطلبه السكان من أقسامك فتجده تحت {{fbr_rq_title}} أعلاه." ]] ] },
        { id: "admin-log", h: "{{adm_log_title}}", b: [
          ["ul", [
            "آخر 100 إجراء للمنظّمين، الأحدث أولاً.",
            "من غيّر ماذا، مثل تصحيح عنوان أو نقل دبوس أو تغيير رمز أو نشر فعالية." ]] ] }
      ],
      related: ["organizers", "organizers/events"]
    }
  }
});
