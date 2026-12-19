/* Help site text: Organizers (HLP). Format: see content.js. */
Object.assign(JC_HELP.text, {
  "organizers": {
    en: {
      title: "Organizers: what each level can do",
      lede: "Who can do what in Commons, how someone gets access, and what to do in common situations.",
      sections: [
        { id: "levels", h: "The levels", b: [
          "Commons has four kinds of organizer, from widest to narrowest: community admins, module admins (events, bookings, pets, marketplace), per-event admins, and programme roles in Cats. Everyone is a resident first; a role adds tools.",
          "Organizer Tools is the {{tab_admin}} button in the bottom bar. It shows only what your role allows." ] },
        { id: "community-admin", h: "Community admins", b: [
          "{{adm_ad_can_community}}" ] },
        { id: "event-organizers", h: "Event organizers", b: [
          "{{adm_ad_can_events}} See [[organizers/events]]." ] },
        { id: "event-admins", h: "Per-event admins", b: [
          "A per-event admin helps run one event. They can edit the event and its questions, open or pause sign-ups, fix map pins, post an announcement while it is live, and close it. They can't publish: an event organizer or a community admin does that. They see each signed-up home's house number, map pin and answers.",
          "Their access ends 5 days after the event closes, or when a community admin removes them. They get access by opening a one-time link ({{adm_admins_link}}) and tapping {{acc_yes}}." ] },
        { id: "module-admins", h: "Module admins", b: [
          "{{adm_ad_can_bookings}}",
          "{{adm_ad_can_pets}}",
          "{{adm_ad_can_marketplace}}" ] },
        { id: "programmes", h: "Programme roles: Cats", b: [
          "{{adm_ad_can_cats}}",
          "{{adm_ad_can_cats_vol}}" ] },
        { id: "get-access", h: "How someone gets access", b: [
          "A community admin opens Organizer Tools → Community → {{adm_ad_open}}. To add a member who already has an account, tap {{adm_ad_add_title}}, type the email they sign in with, tick the roles and tap {{adm_ad_add_give}}. Or tap {{adm_ad_make}} and send the invite link to one person yourself: it works once, for 3 days (24 hours for a community admin link). Whoever opens it first gets the role.",
          "Community admin code: it unlocks Organizer Tools on your account for 60 days. Enter it under {{adm_unlock}}. Event organizers and other helpers don't need a code; a community admin adds them by email. Keep at least two community admins, from different households, so the community is never left without one." ] },
        { id: "scenarios", h: "What to do when…", b: [] },
        { id: "s-member-left", h: "A household member left", b: [
          "App Health & Notices may tell you that a household left. If they knew the join code, consider changing it: Organizer Tools → Community → {{adm_codes}}. The old code stops at once; the new one is shown only once, so copy it before you leave the page." ] },
        { id: "s-helper", h: "Someone wants to help with one event", b: [
          "Open the event in Organizer Tools → Events, go to {{adm_admins}} and tap {{adm_admins_link}}. Send the link to that one person. It works once, for 3 days." ] },
        { id: "s-wrong-pin", h: "A pin is in the wrong place", b: [
          "For one event, open its {{adm_signups}} and tap {{adm_su_move_pin}}: the pin changes for that event only. To fix the home's own pin on every map, go to Community → {{adm_hh_open}} and tap {{adm_hh_pin_fix}}." ] },
        { id: "s-out-of-treats", h: "Neighbours say a home is done", b: [
          "The household is asked first, and the map changes only after 3 neighbours report. If you need to act yourself, open {{adm_signups}}, find the home and tap {{adm_su_mark_done}} (or {{adm_su_mark_done_treats}}); the household is told an organizer changed it. {{adm_su_mark_open}} puts it back." ] },
        { id: "s-locked", h: "Organizer Tools say they are locked", b: [
          "Your unlock has ended (it lasts 60 days). Enter the community admin code again under {{adm_unlock}}, or ask a community admin to add you by email, which needs no code." ] },
        { id: "s-remove-signup", h: "A sign-up was made by mistake", b: [
          "Open {{adm_signups}}, find the home and tap {{adm_su_withdraw}}. Its place is freed and the household is told an organizer removed it. There is no Undo, but the household can sign up again before the event ends." ] },
        { id: "s-link-stops", h: "An event admin's link stopped working", b: [
          "An event-admin link made by a community admin who holds only the community code stops working when that code is changed or when that admin's unlock goes 60 days unused. Make the link again from an admin who is added by email or invite." ] }
      ],
      related: ["organizers/events", "organizers/community", "privacy"]
    },
    ar: {
      title: "المنظّمون: ما يستطيع كل مستوى فعله",
      lede: "من يفعل ماذا في كومنز، وكيف يحصل شخص على الصلاحية، وماذا تفعل في المواقف الشائعة.",
      sections: [
        { id: "levels", h: "المستويات", b: [
          "في كومنز أربعة أنواع من المنظّمين، من الأوسع إلى الأضيق: مشرفو المجتمع، ومشرفو الأقسام (الفعاليات والحجوزات والحيوانات والسوق)، ومشرفو الفعالية الواحدة، وأدوار البرنامج في القطط. الكل ساكن أولاً؛ والدور يضيف أدوات.",
          "أدوات المنظّم هي زر {{tab_admin}} في الشريط السفلي. وتعرض ما يسمح به دورك فقط." ] },
        { id: "community-admin", h: "مشرفو المجتمع", b: [
          "{{adm_ad_can_community}}" ] },
        { id: "event-organizers", h: "منظّمو الفعاليات", b: [
          "{{adm_ad_can_events}} انظر [[organizers/events]]." ] },
        { id: "event-admins", h: "مشرفو الفعالية الواحدة", b: [
          "يساعد مشرف الفعالية في تنظيم فعالية واحدة. يمكنه تعديل الفعالية وأسئلتها وفتح التسجيل أو إيقافه وتصحيح دبابيس الخريطة ونشر إعلان أثناء الفعالية وإغلاقها. ولا يستطيع النشر؛ ينشر منظّم فعاليات أو مشرف مجتمع. ويرى رقم كل منزل مسجّل ودبوسه وإجاباته.",
          "تنتهي صلاحيته بعد 5 أيام من إغلاق الفعالية، أو عندما يزيله مشرف المجتمع. ويحصل عليها بفتح رابط يعمل مرة واحدة ({{adm_admins_link}}) ثم الضغط على {{acc_yes}}." ] },
        { id: "module-admins", h: "مشرفو الأقسام", b: [
          "{{adm_ad_can_bookings}}",
          "{{adm_ad_can_pets}}",
          "{{adm_ad_can_marketplace}}" ] },
        { id: "programmes", h: "أدوار البرنامج: القطط", b: [
          "{{adm_ad_can_cats}}",
          "{{adm_ad_can_cats_vol}}" ] },
        { id: "get-access", h: "كيف يحصل شخص على الصلاحية", b: [
          "يفتح مشرف المجتمع أدوات المنظّم ← المجتمع ← {{adm_ad_open}}. لإضافة عضو لديه حساب اضغط {{adm_ad_add_title}} واكتب البريد الذي يسجّل به الدخول وضع علامة على الأدوار ثم اضغط {{adm_ad_add_give}}. أو اضغط {{adm_ad_make}} وأرسل رابط الدعوة بنفسك إلى شخص واحد: يعمل مرة واحدة لمدة 3 أيام (24 ساعة لرابط مشرف المجتمع). ومن يفتحه أولاً يحصل على الدور.",
          "رمز مشرف المجتمع: يفتح أدوات المنظّم على حسابك لمدة 60 يوماً. أدخله تحت {{adm_unlock}}. منظّمو الفعاليات وغيرهم من المساعدين لا يحتاجون رمزاً؛ يضيفهم مشرف المجتمع بالبريد. احرص على وجود مشرفَي مجتمع على الأقل من منزلين مختلفين كي لا يبقى المجتمع بلا مشرف." ] },
        { id: "scenarios", h: "ماذا تفعل عندما…", b: [] },
        { id: "s-member-left", h: "غادر أحد أفراد أسرة", b: [
          "قد يخبرك {{adm_h_open}} بأن أسرة غادرت. وإن كانوا يعرفون رمز الانضمام ففكّر في تغييره: أدوات المنظّم ← المجتمع ← {{adm_codes}}. يتوقف الرمز القديم فوراً؛ ويظهر الجديد مرة واحدة فقط، فانسخه قبل مغادرة الصفحة." ] },
        { id: "s-helper", h: "شخص يريد المساعدة في فعالية واحدة", b: [
          "افتح الفعالية في أدوات المنظّم ← الفعاليات، واذهب إلى {{adm_admins}} واضغط {{adm_admins_link}}. أرسل الرابط إلى ذلك الشخص وحده. يعمل مرة واحدة لمدة 3 أيام." ] },
        { id: "s-wrong-pin", h: "دبوس في غير مكانه", b: [
          "لفعالية واحدة افتح {{adm_signups}} واضغط {{adm_su_move_pin}}: يتغير الدبوس لتلك الفعالية فقط. ولتصحيح دبوس المنزل نفسه على كل الخرائط اذهب إلى المجتمع ← {{adm_hh_open}} واضغط {{adm_hh_pin_fix}}." ] },
        { id: "s-out-of-treats", h: "يقول الجيران إن منزلاً انتهى", b: [
          "يُسأل أهل المنزل أولاً، ولا تتغير الخريطة إلا بعد أن يبلّغ 3 جيران. وإذا احتجت إلى التصرف بنفسك فافتح {{adm_signups}} وابحث عن المنزل واضغط {{adm_su_mark_done}} (أو {{adm_su_mark_done_treats}})؛ ويُبلَّغ أهل المنزل بأن منظّماً غيّر ذلك. ويعيده {{adm_su_mark_open}}." ] },
        { id: "s-locked", h: "تقول أدوات المنظّم إنها مقفلة", b: [
          "انتهى فتحك (يدوم 60 يوماً). أدخل رمز مشرف المجتمع مرة أخرى تحت {{adm_unlock}}، أو اطلب من مشرف مجتمع أن يضيفك بالبريد، ولا يحتاج ذلك رمزاً." ] },
        { id: "s-remove-signup", h: "تم تسجيل بالخطأ", b: [
          "افتح {{adm_signups}} وابحث عن المنزل واضغط {{adm_su_withdraw}}. يتحرر مكانه ويُبلَّغ أهل المنزل بأن منظّماً أزاله. لا يوجد تراجع، لكن يمكن لأهل المنزل التسجيل مجدداً قبل انتهاء الفعالية." ] },
        { id: "s-link-stops", h: "توقف رابط مشرف فعالية", b: [
          "رابط مشرف الفعالية الذي أنشأه مشرف مجتمع يملك رمز المجتمع فقط يتوقف عن العمل عند تغيير ذلك الرمز أو عندما يمرّ 60 يوماً على فتح ذلك المشرف دون استخدام. أنشئ الرابط من جديد عن طريق مشرف مضاف بالبريد أو بالدعوة." ] }
      ],
      related: ["organizers/events", "organizers/community", "privacy"]
    }
  },

  "organizers/events": {
    en: {
      title: "Organizers: run an event",
      lede: "From a new event to closing it. Event organizers and community admins do this in Organizer Tools → Events.",
      sections: [
        { id: "new-event", h: "Start an event", b: [
          "Open Organizer Tools → Events and tap {{adm_new}}. Start from a template ({{tpl_haq_al_laila}}, {{tpl_halloween}}, {{tpl_gathering}}, {{tpl_market}}, {{tpl_yard_sale}}, {{tpl_holiday_lights}} or {{tpl_blank}}) and change anything after. Give it a title in English (and Arabic if you like), its start and end, and decide the kind: {{ed_kind_homes}} (each signed-up home is a stop) or {{ed_kind_venue}}.",
          "A one-place event needs approval from community management (JICM) first, so get it before you publish." ] },
        { id: "questions", h: "Sign-up questions", b: [
          "Under {{ed_questions}}, tap {{ed_q_add}}. Each question is {{ed_q_t_enum}}, {{ed_q_t_bool}} or {{ed_q_t_text}}, and can be {{ed_q_req}}. A question can set the pin's ring colour or icon on the map. Ask only what the event needs: avoid names, phone numbers or children's ages, since Commons already knows the home.",
          "Questions lock once a home signs up, so finish them before you open sign-ups." ] },
        { id: "publish", h: "Publish and open sign-ups", b: [
          "{{adm_announce}} shows the event to residents as coming soon, with nobody able to sign up yet. {{adm_publish_open}} publishes it and opens sign-ups straight away. If something required is missing, Commons lists what to add first. A per-event admin can't publish; an event organizer or a community admin does that.",
          "Use {{adm_pause_signups}} and {{adm_open_signups}} to stop and restart sign-ups at any time. {{ev_share}} writes a message in English and Arabic to send on WhatsApp." ] },
        { id: "sign-ups", h: "Looking after the sign-ups", b: [
          "{{adm_signups}} lists every signed-up home with its answers. For each home you can {{adm_su_hide}} it from the map and list (it keeps its place), {{adm_su_move_pin}} for this event, {{adm_su_spot_set}} on events with numbered spots, add a note only that household sees ({{adm_su_note}}), or {{adm_su_withdraw}}. {{adm_csv}} downloads the unit numbers, answers and notes; share the file only with the people running the event." ] },
        { id: "announcement", h: "Announcement", b: [
          "{{adm_tab_banner}} puts one line at the top of every page for every member: road works, event news, reminders (up to 280 characters). Tap {{adm_banner_post}}. You can take it down when the event closes, or remove it any time with {{adm_banner_clear}}." ] },
        { id: "event-night", h: "On the night", b: [
          "If the event has the on-the-day switches, homes mark themselves open or done and show how much is left, and neighbours can report a home that looks done; the map changes only after 3 neighbours report and the household is asked first. You can also change a home yourself under {{adm_signups}}. Pause sign-ups if you need to. The event page refreshes every 2 minutes." ] },
        { id: "close", h: "Close the event", b: [
          "When it is over, tap {{adm_close}}, type the event's short name to confirm and tap {{adm_close_go}}. Sign-ups stop and the numbers are kept under Past; nothing is deleted. If you forget, an event closes by itself after it ends." ] }
      ],
      related: ["organizers", "events"]
    },
    ar: {
      title: "المنظّمون: إدارة فعالية",
      lede: "من فعالية جديدة إلى إغلاقها. يقوم بذلك منظّمو الفعاليات ومشرفو المجتمع في أدوات المنظّم ← الفعاليات.",
      sections: [
        { id: "new-event", h: "ابدأ فعالية", b: [
          "افتح أدوات المنظّم ← الفعاليات واضغط {{adm_new}}. ابدأ من قالب ({{tpl_haq_al_laila}} أو {{tpl_halloween}} أو {{tpl_gathering}} أو {{tpl_market}} أو {{tpl_yard_sale}} أو {{tpl_holiday_lights}} أو {{tpl_blank}}) وغيّر ما تشاء بعدها. أعطها عنواناً بالإنجليزية (وبالعربية إن شئت) وتاريخي البداية والنهاية، وحدّد النوع: {{ed_kind_homes}} (كل منزل مسجّل محطة) أو {{ed_kind_venue}}.",
          "الفعالية في مكان واحد تحتاج إلى موافقة إدارة المجتمع (JICM) أولاً، فاحصل عليها قبل النشر." ] },
        { id: "questions", h: "أسئلة التسجيل", b: [
          "تحت {{ed_questions}} اضغط {{ed_q_add}}. كل سؤال هو {{ed_q_t_enum}} أو {{ed_q_t_bool}} أو {{ed_q_t_text}}، ويمكن أن يكون {{ed_q_req}}. ويمكن للسؤال أن يحدد لون حلقة الدبوس أو أيقونته على الخريطة. اسأل عما تحتاجه الفعالية فقط: تجنّب الأسماء وأرقام الهواتف وأعمار الأطفال، فكومنز يعرف المنزل أصلاً.",
          "تُقفل الأسئلة عندما يسجّل أول منزل، فأنهِها قبل فتح التسجيل." ] },
        { id: "publish", h: "النشر وفتح التسجيل", b: [
          "{{adm_announce}} يعرض الفعالية للسكان على أنها قريباً دون أن يتمكن أحد من التسجيل بعد. و{{adm_publish_open}} ينشرها ويفتح التسجيل فوراً. وإن كان ينقص أمر مطلوب فسيعرض كومنز ما يجب إضافته أولاً. ولا يستطيع مشرف الفعالية الواحدة النشر؛ ينشرها منظّم فعاليات أو مشرف مجتمع.",
          "استخدم {{adm_pause_signups}} و{{adm_open_signups}} لإيقاف التسجيل وإعادته في أي وقت. ويكتب {{ev_share}} رسالة بالإنجليزية والعربية لترسلها على واتساب." ] },
        { id: "sign-ups", h: "متابعة التسجيلات", b: [
          "يعرض {{adm_signups}} كل منزل مسجّل مع إجاباته. ولكل منزل يمكنك {{adm_su_hide}} من الخريطة والقائمة (يحتفظ بمكانه) أو {{adm_su_move_pin}} لهذه الفعالية أو {{adm_su_spot_set}} في الفعاليات ذات الأماكن المرقّمة أو إضافة ملاحظة لا يراها إلا أهل ذلك المنزل ({{adm_su_note}}) أو {{adm_su_withdraw}}. و{{adm_csv}} ينزّل أرقام الوحدات والإجابات والملاحظات؛ لا تشارك الملف إلا مع من ينظّمون الفعالية." ] },
        { id: "announcement", h: "الإعلان", b: [
          "يضع {{adm_tab_banner}} سطراً واحداً في أعلى كل صفحة لكل عضو: أعمال طرق أو أخبار فعالية أو تذكيرات (حتى 280 حرفاً). اضغط {{adm_banner_post}}. ويمكنك إنزاله عند إغلاق الفعالية، أو إزالته في أي وقت بـ{{adm_banner_clear}}." ] },
        { id: "event-night", h: "في ليلة الفعالية", b: [
          "إذا كانت للفعالية مفاتيح يوم الفعالية فإن المنازل تعلّم نفسها مفتوحة أو منتهية وتبيّن كم تبقى لديها، ويمكن للجيران الإبلاغ عن منزل يبدو أنه انتهى؛ ولا تتغير الخريطة إلا بعد أن يبلّغ 3 جيران ويُسأل أهل المنزل أولاً. ويمكنك أيضاً تغيير حالة منزل بنفسك تحت {{adm_signups}}. أوقف التسجيل إن احتجت. وتتجدد صفحة الفعالية كل دقيقتين." ] },
        { id: "close", h: "إغلاق الفعالية", b: [
          "عندما تنتهي اضغط {{adm_close}} واكتب الاسم المختصر للفعالية للتأكيد ثم اضغط {{adm_close_go}}. يتوقف التسجيل وتبقى الأرقام تحت الماضية؛ ولا يُحذف شيء. وإن نسيت فإن الفعالية تُغلق تلقائياً بعد انتهائها." ] }
      ],
      related: ["organizers", "events"]
    }
  },

  "organizers/community": {
    en: {
      title: "Organizers: the Community tab",
      lede: "What community admins can do in Organizer Tools → Community.",
      sections: [
        { id: "admins", h: "Admins", b: [
          "{{adm_ad_open}} lists everyone who helps run the community, by name, for each level. Add a member by email, or send a one-time invite link; remove anyone with one tap. See [[organizers#get-access]]." ] },
        { id: "households", h: "Households", b: [
          "{{adm_hh_open}} lists every home by village, with its members and map pin. Search by number, village or name. When someone asks to join a home that is already at its member limit, you see them under {{adm_hh_pending}}: {{adm_hh_approve}} or {{adm_hh_decline}}. You can fix an address ({{adm_hh_edit}}), fix a home's pin ({{adm_hh_pin_fix}}; it changes on every map), clear a member's name ({{adm_hh_clearname}}) or remove a member." ] },
        { id: "codes", h: "Codes", b: [
          "{{adm_codes}} holds the {{adm_code_join}} and the {{adm_code_community}}. Changing a code stops the old one at once. The new one is shown only once, so copy it before you leave the page. Change a code if someone who knew it leaves." ] },
        { id: "announcement", h: "Announcement", b: [
          "The {{adm_tab_banner}} tab puts one line at the top of every page for every member. Post it with {{adm_banner_post}} and take it down with {{adm_banner_clear}}." ] },
        { id: "health", h: "App Health and Notices", b: [
          "{{adm_h_open}} shows whether backups and cleanups are running, whether notifications went out, and notices that need you: a household left, a pin looks far from its village, an event has ended. Tap {{adm_h_again}} to check again." ] },
        { id: "section-names", h: "Section Names", b: [
          "{{adm_mn_open}}: {{adm_row_names_d}}. A community that renames a section keeps its own name everywhere, including in help pages that mention it by its usual name." ] },
        { id: "modules", h: "Modules", b: [
          "{{adm_md_open}}: {{adm_row_modules_d}}. Residents see only the sections that are on. Switching one off deletes nothing; switch it back on and everything is still there. The Help pages for a section that is off are hidden too." ] },
        { id: "info-pages", h: "Info Pages", b: [
          "{{adm_ci_title}} are the pages residents read under The Community → {{cm_tab_info}}, in the order you set. {{adm_ci_add}}, give it a name in English (and Arabic), a short line and text, and optionally rows with up to two buttons (Call, Email, Directions or Link). Use {{adm_ci_up}} and {{adm_ci_down}} to order them and {{adm_ci_hidden}} to hide one. Residents won't see these pages until The Community is switched on in {{adm_md_title}}. No personal phone numbers or names of residents: organisations only." ] },
        { id: "feedback", h: "Feedback Inbox", b: [
          "{{adm_fb_title}} shows the ideas and problems residents send, with the home they came from, so you can follow up." ] },
        { id: "admin-log", h: "Admin Log", b: [
          "{{adm_log_title}} lists the last 100 organizer actions, newest first: who changed what, such as fixing an address, moving a pin, changing a code or publishing an event." ] }
      ],
      related: ["organizers", "organizers/events", "community"]
    },
    ar: {
      title: "المنظّمون: تبويب المجتمع",
      lede: "ما يمكن لمشرفي المجتمع فعله في أدوات المنظّم ← المجتمع.",
      sections: [
        { id: "admins", h: "المشرفون", b: [
          "يعرض {{adm_ad_open}} كل من يساعد في إدارة المجتمع بالاسم لكل مستوى. أضف عضواً بالبريد أو أرسل رابط دعوة يعمل مرة واحدة؛ وأزل أي شخص بلمسة. انظر [[organizers#get-access]]." ] },
        { id: "households", h: "المنازل", b: [
          "يعرض {{adm_hh_open}} كل منزل حسب القرية مع أعضائه ودبوسه. ابحث برقم أو قرية أو اسم. وعندما يطلب أحد الانضمام إلى منزل بلغ حدّ الأعضاء فسترى طلبه تحت {{adm_hh_pending}}: {{adm_hh_approve}} أو {{adm_hh_decline}}. ويمكنك تصحيح عنوان ({{adm_hh_edit}}) وتصحيح دبوس منزل ({{adm_hh_pin_fix}}؛ يتغير على كل الخرائط) ومسح اسم عضو ({{adm_hh_clearname}}) أو إزالة عضو." ] },
        { id: "codes", h: "الرموز", b: [
          "يضم {{adm_codes}} {{adm_code_join}} و{{adm_code_community}}. تغيير الرمز يوقف القديم فوراً. ويظهر الجديد مرة واحدة فقط، فانسخه قبل مغادرة الصفحة. غيّر الرمز إذا غادر من كان يعرفه." ] },
        { id: "announcement", h: "الإعلان", b: [
          "يضع تبويب {{adm_tab_banner}} سطراً واحداً في أعلى كل صفحة لكل عضو. انشره بـ{{adm_banner_post}} وأنزله بـ{{adm_banner_clear}}." ] },
        { id: "health", h: "صحة التطبيق والتنبيهات", b: [
          "يعرض {{adm_h_open}} هل تعمل النسخ الاحتياطية وعمليات التنظيف وهل خرجت الإشعارات، والتنبيهات التي تحتاجك: أسرة غادرت أو دبوس يبدو بعيداً عن قريته أو فعالية انتهت. اضغط {{adm_h_again}} للفحص من جديد." ] },
        { id: "section-names", h: "أسماء الأقسام", b: [
          "{{adm_mn_open}}: {{adm_row_names_d}}. المجتمع الذي يغيّر اسم قسم يحتفظ باسمه الخاص في كل مكان، ومنه صفحات المساعدة التي تذكره باسمه المعتاد." ] },
        { id: "modules", h: "الأقسام", b: [
          "{{adm_md_open}}: {{adm_row_modules_d}}. يرى السكان الأقسام المفعّلة فقط. إيقاف قسم لا يحذف شيئاً؛ أعد تفعيله وسيبقى كل شيء. وتُخفى أيضاً صفحات المساعدة الخاصة بقسم متوقف." ] },
        { id: "info-pages", h: "صفحات المعلومات", b: [
          "{{adm_ci_title}} هي الصفحات التي يقرؤها السكان تحت المجتمع ← {{cm_tab_info}} بالترتيب الذي تحدده. {{adm_ci_add}} وأعطها اسماً بالإنجليزية (والعربية) وسطراً قصيراً ونصاً، واختيارياً صفوفاً بزرّين كحد أقصى (اتصال أو بريد أو اتجاهات أو رابط). استخدم {{adm_ci_up}} و{{adm_ci_down}} للترتيب و{{adm_ci_hidden}} للإخفاء. لن يرى السكان هذه الصفحات حتى يُفعَّل المجتمع في {{adm_md_title}}. لا أرقام هواتف شخصية ولا أسماء سكان: جهات رسمية فقط." ] },
        { id: "feedback", h: "صندوق الملاحظات", b: [
          "يعرض {{adm_fb_title}} الأفكار والمشكلات التي يرسلها السكان مع المنزل الذي أرسلها لتتمكن من المتابعة." ] },
        { id: "admin-log", h: "سجل المشرفين", b: [
          "يعرض {{adm_log_title}} آخر 100 إجراء للمنظّمين، الأحدث أولاً: من غيّر ماذا، مثل تصحيح عنوان أو نقل دبوس أو تغيير رمز أو نشر فعالية." ] }
      ],
      related: ["organizers", "organizers/events", "community"]
    }
  }
});
