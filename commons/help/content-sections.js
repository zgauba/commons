/* Help site text: Sections of Commons (HLP): Events, Bookings, Pets, Cats, The Community, Marketplace. Format: see content.js. */
Object.assign(JC_HELP.text, {
  "events": {
    en: {
      title: "Events",
      lede: "See who's taking part and sign up.",
      sections: [
        { id: "list", h: "The events list", b: [
          ["ul", [
            "Open Events to see what is planned.",
            "Tap an event to see who is taking part.",
            "An event your home has joined is marked {{ev_home_in}}.",
            "An event marked coming soon is still being planned: sign-ups open later.",
            "{{evl_kinds}} lists the kinds of events that can be run here.",
            ["Tap a kind, or {{fbr_reason_event_request}}, to ask for one.", [
              "The form asks whether you'd like to organize it yourself.",
              "If you say yes, choose how the organizers can reach you: they follow up with you." ]],
            "Past events are under {{evl_past}}: tap it to open them and see how many homes took part." ]] ] },
        { id: "sign-up", h: "Sign your home up", b: [
          ["note", "Your home must be claimed first. For an event where homes are the stops, it must be pinned on the map too."],
          ["ul", [
            ["Open the event and tap {{ev_tab_signup}}.", [
              "Not pinned yet? Commons asks you to pin it ({{ev_pin_it}}) and brings you straight back." ]],
            "Tap the button with your home's name.",
            ["Answer the organizers' questions.", [
              "The required ones are marked.",
              "Everyone in your community who opens the event can see what you pick from a list and your yes or no answers.",
              "An answer you type is seen only by your household and the organizers." ]],
            ["Add an optional note for neighbours.", [
              "Up to 280 characters; everyone in your community can see it.",
              "In an event in one place, neighbours see neither your answers nor your note, only how many households are coming." ]],
            "Tap {{ev_save}} to sign up." ]],
          "Later:",
          ["ul", [
            "To change your answers, open {{ev_tab_mine}} and update your entry.",
            ["To take your home out, use the Withdraw button there.", [
              "You can sign up again while sign-ups are open." ]] ]] ] },
        { id: "map", h: "{{ev_tab_map}}", b: [
          ["ul", [
            ["Every signed-up home is on the map.", [
              "An event in one place shows only that place and how many households are coming, and has no {{ev_tab_list}}." ]],
            "Tap a pin to see its details and {{ev_directions}}.",
            "{{ev_labels}} explains the icons and colours.",
            "{{ev_map_full}} makes the map bigger." ]] ] },
        { id: "homes-list", h: "{{ev_tab_list}}", b: [
          ["ul", [
            "The same homes, by village.",
            ["Sort them by:", [
              "{{ev_sort_number}}.",
              "{{sort_home}}: your village first, then the nearest. The list opens this way.",
              "{{sort_here}}: uses where you are right now; your location stays on your phone." ]],
            "You can search a house number." ]] ] },
        { id: "my-sign-up", h: "{{ev_tab_mine}}", b: [
          "Your own entry:",
          ["ul", [
            "Your answers and your note.",
            "A message from the organizers, if they left one ({{ev_org_note}}).",
            "Your spot, if the organizers give out numbered spots.",
            "If an organizer changes or removes your entry, you are told." ]] ] },
        { id: "event-night", h: "On the night", b: [
          ["ul", [
            "From 2 hours before the start until the end, the page refreshes every 2 minutes. An event in one place doesn't.",
            ["From 2 hours before the start, if the organizers turned it on, use {{ev_tab_mine}} to say:", [
              "Whether your home is {{ev_live_on}} or {{ev_live_off}} ({{ev_live_on_treats}} or {{ev_live_off_treats}} on a treats event).",
              "How much is left: {{ev_supply_3}}, {{ev_supply_2}}, {{ev_supply_1}} or {{ev_supply_0}}.",
              "Tap the chosen level again to clear it." ]],
            "An event can also show a safety box with the community security number and a meeting point for a lost child." ]] ] },
        { id: "reports", h: "Reporting a home as done", b: [
          "If a home looks done for the night:",
          ["ul", [
            "Tap its pin.",
            ["Tap {{ev_report}} (or {{ev_report_treats}} on a treats event).", [
              "You see it only if the organizers turned it on, from 2 hours before the start until the event ends." ]],
            ["The household is asked first.", [
              "The map changes only after 3 neighbours say so." ]] ]],
          "If you are the household and you are still going:",
          ["ul", [
            "Tap {{ev_not_out}} (or {{ev_not_out_treats}}).",
            "The reports are cleared and new ones are paused for 30 minutes." ]],
          ["note", "Your name is never shown to the household that was reported."] ] }
      ],
      related: ["getting-started", "notifications", "organizers/events"]
    },
    ar: {
      title: "الفعاليات",
      lede: "اعرف من يشارك وسجّل.",
      sections: [
        { id: "list", h: "قائمة الفعاليات", b: [
          ["ul", [
            "افتح الفعاليات لترى ما هو مخطّط له.",
            "اضغط فعالية لترى من يشارك فيها.",
            "الفعالية التي انضم إليها منزلك عليها علامة {{ev_home_in}}.",
            "الفعالية المكتوب عليها قريباً ما زالت قيد التخطيط: سيُفتح التسجيل لاحقاً.",
            "تعرض {{evl_kinds}} أنواع الفعاليات التي يمكن تنظيمها هنا.",
            ["اضغط نوعاً، أو {{fbr_reason_event_request}}، لتطلب واحدة.", [
              "يسألك النموذج هل تودّ تنظيمها بنفسك.",
              "إن قلت نعم، اختر كيف يتواصل معك المنظّمون: سيتابعون معك." ]],
            "الفعاليات الماضية تحت {{evl_past}}: اضغطه لفتحها ومعرفة عدد المنازل التي شاركت." ]] ] },
        { id: "sign-up", h: "سجّل منزلك", b: [
          ["note", "يجب أن يكون منزلك مسجلاً أولاً. وفي الفعاليات التي تكون المنازل محطاتها، يجب أن يكون مثبتاً على الخريطة أيضاً."],
          ["ul", [
            ["افتح الفعالية واضغط {{ev_tab_signup}}.", [
              "لم تثبّته بعد؟ سيطلب منك كومنز تثبيته ({{ev_pin_it}}) ثم يعيدك مباشرة." ]],
            "اضغط الزر الذي يحمل اسم منزلك.",
            ["أجب عن أسئلة المنظّمين.", [
              "الإلزامية منها معلّمة.",
              "يرى كل من يفتح الفعالية في مجتمعك ما تختاره من قائمة وإجاباتك بنعم أو لا.",
              "الإجابة التي تكتبها بنفسك لا يراها إلا أهل منزلك والمنظّمون." ]],
            ["أضف ملاحظة اختيارية للجيران.", [
              "حتى 280 حرفاً؛ يراها كل أعضاء مجتمعك.",
              "في فعالية تُقام في مكان واحد، لا يرى الجيران إجاباتك ولا ملاحظتك، بل عدد المنازل الحاضرة فقط." ]],
            "اضغط {{ev_save}} للتسجيل." ]],
          "لاحقاً:",
          ["ul", [
            "لتغيير إجاباتك افتح {{ev_tab_mine}} وحدّث تسجيلك.",
            ["لإخراج منزلك استخدم زر الانسحاب هناك.", [
              "يمكنك التسجيل مجدداً ما دام التسجيل مفتوحاً." ]] ]] ] },
        { id: "map", h: "{{ev_tab_map}}", b: [
          ["ul", [
            ["كل منزل مسجّل على الخريطة.", [
              "الفعالية في مكان واحد تعرض ذلك المكان وعدد المنازل الحاضرة فقط، وليس فيها {{ev_tab_list}}." ]],
            "اضغط دبوساً لترى تفاصيله و{{ev_directions}}.",
            "يشرح {{ev_labels}} الأيقونات والألوان.",
            "يكبّر {{ev_map_full}} الخريطة." ]] ] },
        { id: "homes-list", h: "{{ev_tab_list}}", b: [
          ["ul", [
            "المنازل نفسها حسب القرية.",
            ["رتّبها حسب:", [
              "{{ev_sort_number}}.",
              "{{sort_home}}: قريتك أولاً ثم الأقرب. هكذا تُفتح القائمة.",
              "{{sort_here}}: يستخدم مكانك الحالي؛ وموقعك يبقى على هاتفك." ]],
            "يمكنك البحث عن رقم منزل." ]] ] },
        { id: "my-sign-up", h: "{{ev_tab_mine}}", b: [
          "تسجيلك أنت:",
          ["ul", [
            "إجاباتك وملاحظتك.",
            "رسالة من المنظّمين إن تركوا واحدة ({{ev_org_note}}).",
            "مكانك، إذا وزّع المنظّمون أماكن مرقّمة.",
            "إذا غيّر منظّم تسجيلك أو أزاله فستُبلَّغ بذلك." ]] ] },
        { id: "event-night", h: "في ليلة الفعالية", b: [
          ["ul", [
            "من ساعتين قبل البداية حتى النهاية تتجدد الصفحة كل دقيقتين، إلا في فعالية تُقام في مكان واحد.",
            ["من ساعتين قبل البداية، إذا فعّل المنظّمون ذلك، استخدم {{ev_tab_mine}} لتحدد:", [
              "هل منزلك {{ev_live_on}} أو {{ev_live_off}} ({{ev_live_on_treats}} أو {{ev_live_off_treats}} في فعالية الحلوى).",
              "كم تبقى لديك: {{ev_supply_3}} أو {{ev_supply_2}} أو {{ev_supply_1}} أو {{ev_supply_0}}.",
              "اضغط المستوى المختار مرة أخرى لمسحه." ]],
            "يمكن أن تعرض الفعالية أيضاً مربع أمان فيه رقم أمن المجتمع ونقطة لقاء لطفل تائه." ]] ] },
        { id: "reports", h: "إخبار الجيران بأن منزلاً انتهى", b: [
          "إذا بدا أن منزلاً انتهى لهذه الليلة:",
          ["ul", [
            "اضغط دبوسه.",
            ["اضغط {{ev_report}} (أو {{ev_report_treats}} في فعالية الحلوى).", [
              "يظهر فقط إذا فعّله المنظّمون، من ساعتين قبل البداية حتى نهاية الفعالية." ]],
            ["يُسأل أهل المنزل أولاً.", [
              "لا تتغير الخريطة إلا بعد أن يقول ذلك 3 جيران." ]] ]],
          "إذا كنت من أهل المنزل وما زلتم مستمرين:",
          ["ul", [
            "اضغط {{ev_not_out}} (أو {{ev_not_out_treats}}).",
            "تُمسح البلاغات وتتوقف البلاغات الجديدة 30 دقيقة." ]],
          ["note", "لا يظهر اسمك أبداً لأهل المنزل الذي بُلِّغ عنه."] ] }
      ],
      related: ["getting-started", "notifications", "organizers/events"]
    }
  },

  "bookings": {
    en: {
      title: "Bookings",
      lede: "Book community courts and pitches.",
      sections: [
        { id: "places", h: "The places", b: [
          ["ul", [
            "Open Bookings to see every place with its hours and where it is.",
            "The list shows the places nearest your home first.",
            ["A court or pitch missing? Tap {{fbr_bk_request}} on the {{bk_tab_list}} tab.", [
              "It goes to this community's Bookings admins and to the person who runs Commons.",
              "Choose whether they may contact you: by your account email, on WhatsApp or both. No is picked unless you change it." ]] ]] ] },
        { id: "list-map", h: "List and Map", b: [
          ["ul", [
            ["{{bk_tab_list}} shows each place.", [
              "Tap {{bk_times}} to book." ]],
            ["{{bk_tab_map}} shows the same places on the map.", [
              "Tap a pin, then {{bk_see_times}}, or get directions." ]] ]] ] },
        { id: "book", h: "Book a time", b: [
          ["ul", [
            "Pick a day at the top.",
            ["Pick a time. Times show as:", [
              "{{bk_st_free}}: free.",
              "{{bk_st_mine}}: your own bookings.",
              "{{bk_st_booked}}: a neighbour's.",
              "{{bk_st_blocked}}: times you can't book." ]],
            "Today's times that are over are folded under {{bk_early}}.",
            "All times are community time." ]] ] },
        { id: "my-bookings", h: "{{bk_tab_mine}}", b: [
          ["ul", [
            "Your upcoming bookings are listed here.",
            "Until a booking starts, you can tap {{bk_cancel}}.",
            "{{bk_past}} shows the last 90 days.",
            "Commons can notify you before a booking starts, or if an organizer cancels it or closes the court: [[notifications#kinds]]." ]] ] },
        { id: "private", h: "Private bookings", b: [
          ["ul", [
            ["Neighbours see your home on your booking.", [
              "Tick {{bk_private}} and they only see {{bk_st_booked}}." ]],
            "You can switch it on or off until the slot starts." ]] ] },
        { id: "limits", h: "Limits", b: [
          ["ul", [
            "Each home has a limit on bookings a day and on upcoming bookings.",
            "You see them when you book." ]] ] },
        { id: "official", h: "Official bookings come first", b: [
          ["note", "Commons handles neighbour bookings until community management launches its own app. It's separate from booking by phone with community management, and their bookings always come first."],
          ["ul", [
            "Tap {{bk_why}} on the notice in Bookings to read this there.",
            "If organizers block your time, {{bk_tab_mine}} says why." ]] ] },
        { id: "organizers", h: "For organizers", b: [
          "Bookings admins set up and publish places in Organizer Tools → {{adm_tab_courts}}:",
          ["ul", [
            "Tap {{ct_new}}.",
            "Choose the kind: {{ct_kind_tennis}}, {{ct_kind_basketball}}, {{ct_kind_football}} or {{ct_kind_other}}.",
            ["Set:", [
              "Opening hours.",
              "Slot length.",
              "How many days ahead people can book." ]],
            "Pin it on the map.",
            "Tap {{ct_save_publish}}." ]],
          "They can also see which homes booked, cancel bookings and block times. See [[organizers]]." ] }
      ],
      related: ["home", "notifications", "organizers"]
    },
    ar: {
      title: "الحجوزات",
      lede: "احجز ملاعب المجتمع.",
      sections: [
        { id: "places", h: "الأماكن", b: [
          ["ul", [
            "افتح الحجوزات لترى كل مكان مع ساعات عمله وموقعه.",
            "تعرض القائمة الأماكن الأقرب إلى منزلك أولاً.",
            ["ملعب أو ساحة غير موجودة؟ اضغط {{fbr_bk_request}} في تبويب {{bk_tab_list}}.", [
              "يصل الطلب إلى مشرفي الحجوزات في مجتمعك وإلى من يدير كومنز.",
              "اختر هل يمكنهم التواصل معك: ببريد حسابك أو عبر واتساب أو بكليهما. يبقى الاختيار «لا» ما لم تغيّره." ]] ]] ] },
        { id: "list-map", h: "القائمة والخريطة", b: [
          ["ul", [
            ["يعرض {{bk_tab_list}} كل مكان.", [
              "اضغط {{bk_times}} للحجز." ]],
            ["يعرض {{bk_tab_map}} الأماكن نفسها على الخريطة.", [
              "اضغط دبوساً، ثم {{bk_see_times}}، أو اعرض الاتجاهات." ]] ]] ] },
        { id: "book", h: "احجز وقتاً", b: [
          ["ul", [
            "اختر يوماً في الأعلى.",
            ["اختر وقتاً. تظهر الأوقات هكذا:", [
              "{{bk_st_free}}: شاغر.",
              "{{bk_st_mine}}: حجوزاتك.",
              "{{bk_st_booked}}: حجز جار.",
              "{{bk_st_blocked}}: أوقات لا يمكنك حجزها." ]],
            "أوقات اليوم التي انتهت مطوية تحت {{bk_early}}.",
            "كل الأوقات بتوقيت المجتمع." ]] ] },
        { id: "my-bookings", h: "{{bk_tab_mine}}", b: [
          ["ul", [
            "حجوزاتك القادمة هنا.",
            "حتى يبدأ الحجز يمكنك الضغط على {{bk_cancel}}.",
            "يعرض {{bk_past}} آخر 90 يوماً.",
            "يمكن أن يرسل لك كومنز إشعاراً قبل بدء الحجز، أو إذا ألغاه أحد المنظّمين أو أغلق الملعب: [[notifications#kinds]]." ]] ] },
        { id: "private", h: "الحجوزات الخاصة", b: [
          ["ul", [
            ["يرى الجيران منزلك على حجزك.", [
              "ضع علامة {{bk_private}} وعندها يرون {{bk_st_booked}} فقط." ]],
            "يمكنك تفعيل ذلك أو إيقافه حتى يبدأ الموعد." ]] ] },
        { id: "limits", h: "الحدود", b: [
          ["ul", [
            "لكل منزل حدّ للحجوزات في اليوم وللحجوزات القادمة.",
            "تراها عند الحجز." ]] ] },
        { id: "official", h: "الحجوزات الرسمية أولاً", b: [
          ["note", "يدير كومنز حجوزات الجيران إلى أن تطلق إدارة المجتمع تطبيقها الخاص. وهو منفصل عن الحجز هاتفيًا مع إدارة المجتمع، وحجوزاتها تأتي دائمًا أولًا."],
          ["ul", [
            "اضغط {{bk_why}} في التنبيه داخل الحجوزات لتقرأ ذلك هناك.",
            "إذا حجب المنظّمون وقتك فسيذكر {{bk_tab_mine}} السبب." ]] ] },
        { id: "organizers", h: "للمنظّمين", b: [
          "يجهّز مشرفو الحجوزات الأماكن وينشرونها في أدوات المنظّم ← {{adm_tab_courts}}:",
          ["ul", [
            "اضغط {{ct_new}}.",
            "اختر النوع: {{ct_kind_tennis}} أو {{ct_kind_basketball}} أو {{ct_kind_football}} أو {{ct_kind_other}}.",
            ["حدّد:", [
              "ساعات العمل.",
              "مدة الفترة.",
              "عدد الأيام المسموح بالحجز فيها مسبقاً." ]],
            "ثبّته على الخريطة.",
            "اضغط {{ct_save_publish}}." ]],
          "ويمكنهم أيضاً رؤية المنازل التي حجزت وإلغاء الحجوزات وحجب الأوقات. انظر [[organizers]]." ] }
      ],
      related: ["home", "notifications", "organizers"]
    }
  },

  "pets": {
    en: {
      title: "Pets",
      lede: "Your pets, missing pets and sightings.",
      sections: [
        { id: "directory", h: "The directory", b: [
          ["ul", [
            "{{pt_tab_pets}} lists the community's pets, nearest your home first.",
            "Missing pets are always at the top.",
            "Filter by {{pt_f_dogs}}, {{pt_f_cats}}, {{pt_f_other}} or {{pt_f_wanderers}}, or search by name." ]] ] },
        { id: "my-pets", h: "{{pt_tab_mine}}", b: [
          ["ul", [
            "Your home's pets are listed here.",
            "You can edit them or remove one.",
            "Neighbours see your pet with your home." ]] ] },
        { id: "add-pet", h: "Add a pet", b: [
          ["ul", [
            "Tap {{pt_add}}.",
            "Give a name and the kind of animal.",
            ["Add a photo if you like ({{pt_photo_add}}).", [
              "It is made smaller on your phone before it is sent." ]],
            "More details are optional." ]] ] },
        { id: "missing", h: "If your pet is missing", b: [
          ["ul", [
            "Open your pet and tap {{pt_miss}}.",
            ["An alert appears at the top of Pets for everyone in your community.", [
              "It stays until you mark your pet found.",
              "Neighbours can get a notification too, and so can you when someone sends a sighting: [[notifications#kinds]]." ]],
            ["To share it, go to {{pt_tab_sightings}} → {{pt_share}}:", [
              "{{pt_wa_group}} copies a ready message and opens the pets WhatsApp group, if your community has one set.",
              "{{pt_wa_any}} lets you pick any chat." ]] ]] ] },
        { id: "report-seeing", h: "If you see a missing pet", b: [
          ["ul", [
            "Open the pet and tap {{pt_sight}}.",
            ["It sends:", [
              "The time.",
              "A note, a location pin, or both. At least one is needed." ]],
            "Community members see sightings of a missing pet." ]],
          ["note", "Your name is never shown, and reports are deleted after 30 days."] ] },
        { id: "out-alone", h: "A pet out on its own", b: [
          ["ul", [
            "If you see a neighbour's pet out on its own, open it.",
            ["Go to {{pt_tab_sightings}} and tap the button that asks whether you saw it out on its own.", [
              "A pet marked {{pt_wanderer}} has no such button: it is known to roam." ]],
            ["Only its household and the pets admins see that.", [
              "Unless they report it missing within a day." ]] ]],
          ["note", "Your name is never shown."] ] },
        { id: "stray-cats", h: "Stray cats", b: [
          ["ul", [
            "The Cats coordinators look after them.",
            "While the Cats section is on, {{ca_rp_cta}} in Pets takes you there.",
            "See also: [[cats]]." ]] ] },
        { id: "organizers", h: "For organizers", b: [
          "Pets admins look after the homes' pets:",
          ["ul", [
            "Hiding a sighting.",
            "Archiving a pet with a reason.",
            "The pets WhatsApp group link ({{pa_group}})." ]],
          "See [[organizers]]." ] }
      ],
      related: ["cats", "home", "notifications"]
    },
    ar: {
      title: "الحيوانات الأليفة",
      lede: "حيواناتك والمفقودة والمشاهدات.",
      sections: [
        { id: "directory", h: "الدليل", b: [
          ["ul", [
            "يعرض {{pt_tab_pets}} حيوانات المجتمع الأقرب إلى منزلك أولاً.",
            "المفقودة دائماً في الأعلى.",
            "صفِّ حسب {{pt_f_dogs}} أو {{pt_f_cats}} أو {{pt_f_other}} أو {{pt_f_wanderers}}، أو ابحث بالاسم." ]] ] },
        { id: "my-pets", h: "{{pt_tab_mine}}", b: [
          ["ul", [
            "حيوانات منزلك هنا.",
            "يمكنك تعديلها أو إزالة أحدها.",
            "يرى الجيران حيوانك مع منزلك." ]] ] },
        { id: "add-pet", h: "إضافة حيوان", b: [
          ["ul", [
            "اضغط {{pt_add}}.",
            "أدخل الاسم ونوع الحيوان.",
            ["أضف صورة إن شئت ({{pt_photo_add}}).", [
              "تُصغَّر على هاتفك قبل إرسالها." ]],
            "التفاصيل الأخرى اختيارية." ]] ] },
        { id: "missing", h: "إذا فُقد حيوانك", b: [
          ["ul", [
            "افتح حيوانك واضغط {{pt_miss}}.",
            ["يظهر تنبيه في أعلى الحيوانات الأليفة لكل من في مجتمعك.", [
              "يبقى حتى تعلّم حيوانك أنه وُجد.",
              "يمكن أن يصل إشعار إلى الجيران أيضاً، وإليك عندما يرسل أحدهم مشاهدة: [[notifications#kinds]]." ]],
            ["للمشاركة اذهب إلى {{pt_tab_sightings}} ← {{pt_share}}:", [
              "ينسخ {{pt_wa_group}} رسالة جاهزة ويفتح مجموعة واتساب للحيوانات، إن كان لمجتمعك مجموعة محددة.",
              "يتيح لك {{pt_wa_any}} اختيار أي محادثة." ]] ]] ] },
        { id: "report-seeing", h: "إذا رأيت حيواناً مفقوداً", b: [
          ["ul", [
            "افتح الحيوان واضغط {{pt_sight}}.",
            ["يرسل:", [
              "الوقت.",
              "ملاحظة أو علامة موقع أو كلتاهما. يلزم واحدة على الأقل." ]],
            "يرى أعضاء المجتمع مشاهدات الحيوان المفقود." ]],
          ["note", "لا يظهر اسمك أبداً، وتُحذف البلاغات بعد 30 يوماً."] ] },
        { id: "out-alone", h: "حيوان خارج المنزل وحده", b: [
          ["ul", [
            "إذا رأيت حيوان جار خارج المنزل وحده فافتحه.",
            ["اذهب إلى {{pt_tab_sightings}} واضغط الزر الذي يسأل هل رأيته خارج المنزل وحده.", [
              "الحيوان المحدد {{pt_wanderer}} ليس له هذا الزر، فهو معروف بتجوّله." ]],
            ["لا يرى ذلك إلا أهل منزله ومشرفو الحيوانات.", [
              "إلا إذا أبلغوا عن فقدانه خلال يوم." ]] ]],
          ["note", "لا يظهر اسمك أبداً."] ] },
        { id: "stray-cats", h: "القطط الضالة", b: [
          ["ul", [
            "ينظر منسّقو القطط في أمر القطط الضالة.",
            "ما دام قسم القطط مفعّلاً، فإن {{ca_rp_cta}} في الحيوانات الأليفة يأخذك إليه.",
            "انظر أيضاً: [[cats]]." ]] ] },
        { id: "organizers", h: "للمنظّمين", b: [
          "يعتني مشرفو الحيوانات بحيوانات المنازل:",
          ["ul", [
            "إخفاء مشاهدة.",
            "أرشفة حيوان مع ذكر السبب.",
            "رابط مجموعة واتساب للحيوانات ({{pa_group}})." ]],
          "انظر [[organizers]]." ] }
      ],
      related: ["cats", "home", "notifications"]
    }
  },

  "cats": {
    en: {
      title: "Community Cats",
      lede: "The community cat programme.",
      sections: [
        { id: "what", h: "What it is", b: [
          ["ul", [
            "Residents see each cat's photos, status and story, and the public feeding stations on the map.",
            "Volunteers log feeding visits and sightings.",
            "Coordinators keep the vet log and handle residents' reports." ]] ] },
        { id: "report-stray", h: "Report a stray cat", b: [
          ["ul", [
            "Tap {{ca_rp_cta}}.",
            "Pin or describe the place.",
            ["Add a photo if you can.", [
              "Commons asks before sending it: {{ca_rp_send_photo}} or {{ca_rp_send_nophoto}}." ]],
            "Tap {{ca_rp_send}}.",
            "The Cats coordinators look after the report." ]] ] },
        { id: "my-reports", h: "Your reports", b: [
          ["ul", [
            "{{ca_rp_mine}} shows your reports and whether each is still waiting for the coordinators or closed.",
            "{{ca_rp_num_remove}} deletes the number you gave.",
            "{{ca_rp_photo_remove}} withdraws your photo." ]] ] },
        { id: "protocols", h: "{{ca_tab_protocols}}", b: [
          "Pages the Cats coordinators write about what to do.",
          ["ul", [
            "Open the {{ca_tab_protocols}} tab and tap a page. The first one is also a button at the top of the {{ca_tab_cats}} tab.",
            ["When you report a stray, tap {{ca_pr_open}} at the top of the form.", [
              "{{ca_pr_back_form}} takes you back to it.",
              "The link shows once there is a page you can read." ]],
            "Some pages are only for the Cats programme. Residents don't see those." ]] ] },
        { id: "volunteers", h: "For volunteers", b: [
          ["ul", [
            "Volunteers log feeding visits ({{ca_l_add_visit}}) and sightings on the Cats page.",
            "Volunteers see other volunteers' names only.",
            "Volunteers have no Organizer Tools.",
            "On a cat's page, volunteers and coordinators also see the {{ca_team_note}} and the {{ca_tnvr_history}}. On a station, they see {{ca_sec}}.",
            ["Commons can notify you: {{wp_kind_cat_report}}, {{wp_kind_cat_incident}}, {{wp_kind_cat_vet_due}}. See [[notifications#kinds]].", [
              "{{wp_kind_cat_vet_due}} covers the cats at the stations you are on. It opens the cat's page, with links to any others of yours that are due." ]],
            ["Want to help? On the {{ca_tab_cats}} tab, tap {{fbr_ca_volunteer}}.", [
              "Say when you're free and which area.",
              "It goes to the Cats coordinators. If it fits, a community admin adds you to the programme." ]] ]] ] },
        { id: "coordinators", h: "For coordinators", b: [
          "Coordinators run the programme on the Cats page:",
          ["ul", [
            "The areas ({{ca_tab_areas}}).",
            "The feeding stations, on the {{ca_tab_stations}} tab.",
            "The cat register ({{ca_tab_cats}}).",
            "Visits and the vet log.",
            "The pages in {{ca_tab_protocols}}.",
            "Residents' reports ({{ca_tab_reports}})." ]],
          "{{ca_vd_h}}, at the top of {{ca_tab_cats}}:",
          ["ul", [
            ["Every cat with a date in the vet log in the next 7 days, or overdue.", [
              "Cats marked missing, adopted, transferred or deceased are left out." ]],
            "A cat leaves the list when a later visit repeats the vaccine or the treatment.",
            "Commons can notify you a week before and on the day: {{wp_kind_cat_vet_due}}. See [[notifications#kinds]]." ]],
          "Problems flagged on feeding visits, in {{ca_tab_log}} → {{ca_lk_problem}}:",
          ["ul", [
            "Dealt with? Tap {{ca_l_solve}}. It leaves the list.",
            "{{ca_l_show_solved}} shows it again, and {{ca_l_unsolve}} puts it back.",
            "Commons can notify coordinators and community admins: {{wp_kind_cat_problem}}. See [[notifications#kinds]]." ]],
          "The cat's record:",
          ["ul", [
            ["A vet visit with sterilisation or microchip ticked updates the record of each cat on it.", [
              "Hiding the visit puts the record back, unless someone has changed it since." ]],
            "The number under {{ca_f_chip}} is seen only by coordinators and community admins." ]],
          "Pages in {{ca_tab_protocols}} → {{ca_pr_edit}}:",
          ["ul", [
            "For each page, choose who can read it: {{ca_pr_who_all}} or {{ca_pr_who_prog}}.",
            "A page you hide is seen only by coordinators and community admins.",
            "Before you add someone's phone number, ask them. On a page for everyone, every neighbour sees it." ]],
          ["ul", [
            "Offers to volunteer: Organizer Tools → {{fbr_rq_title}}, linked at the top of {{ca_tab_areas}}.",
            "Besides their own access, that is the only part of Organizer Tools coordinators see. See [[organizers#programmes]]." ]] ] }
      ],
      related: ["pets", "organizers"]
    },
    ar: {
      title: "قطط المجتمع",
      lede: "برنامج قطط المجتمع.",
      sections: [
        { id: "what", h: "ما هو", b: [
          ["ul", [
            "يرى السكان صور كل قطة وحالتها وقصتها ونقاط الإطعام العامة على الخريطة.",
            "يسجّل المتطوعون زيارات الإطعام والمشاهدات.",
            "يحتفظ المنسّقون بالسجل البيطري ويتابعون بلاغات السكان." ]] ] },
        { id: "report-stray", h: "الإبلاغ عن قطة ضالّة", b: [
          ["ul", [
            "اضغط {{ca_rp_cta}}.",
            "حدّد المكان أو صِفه.",
            ["أضف صورة إن استطعت.", [
              "سيسألك كومنز قبل إرسالها: {{ca_rp_send_photo}} أو {{ca_rp_send_nophoto}}." ]],
            "اضغط {{ca_rp_send}}.",
            "ينظر منسّقو القطط في البلاغ." ]] ] },
        { id: "my-reports", h: "بلاغاتك", b: [
          ["ul", [
            "يعرض {{ca_rp_mine}} بلاغاتك وهل ما زال كل منها بانتظار المنسّقين أم أُغلق.",
            "يحذف {{ca_rp_num_remove}} الرقم الذي أعطيته.",
            "يسحب {{ca_rp_photo_remove}} صورتك." ]] ] },
        { id: "protocols", h: "{{ca_tab_protocols}}", b: [
          "صفحات يكتبها منسّقو القطط عمّا ينبغي فعله.",
          ["ul", [
            "افتح تبويب {{ca_tab_protocols}} واضغط صفحة. والصفحة الأولى هي أيضاً زر في أعلى تبويب {{ca_tab_cats}}.",
            ["عند الإبلاغ عن قطة ضالّة، اضغط {{ca_pr_open}} في أعلى النموذج.", [
              "يعيدك {{ca_pr_back_form}} إليه.",
              "يظهر الرابط عندما تكون هناك صفحة يمكنك قراءتها." ]],
            "بعض الصفحات لبرنامج القطط فقط، ولا يراها السكان." ]] ] },
        { id: "volunteers", h: "للمتطوعين", b: [
          ["ul", [
            "يسجّل المتطوعون زيارات الإطعام ({{ca_l_add_visit}}) والمشاهدات في صفحة القطط.",
            "لا يرى المتطوع إلا أسماء المتطوعين الآخرين.",
            "ليس للمتطوعين أدوات منظّم.",
            "في صفحة القطة يرى المتطوعون والمنسّقون أيضاً {{ca_team_note}} و{{ca_tnvr_history}}. وفي نقطة الإطعام يرون {{ca_sec}}.",
            ["يمكن أن يرسل لك كومنز إشعاراً: {{wp_kind_cat_report}}، {{wp_kind_cat_incident}}، {{wp_kind_cat_vet_due}}. انظر [[notifications#kinds]].", [
              "يشمل {{wp_kind_cat_vet_due}} قطط المحطات المسندة إليك. ويفتح صفحة القطة، وفيها روابط لقططك الأخرى التي حان موعدها." ]],
            ["تودّ المساعدة؟ في تبويب {{ca_tab_cats}} اضغط {{fbr_ca_volunteer}}.", [
              "قل متى تكون متاحاً وفي أي منطقة.",
              "يصل طلبك إلى منسّقي القطط، وإن كان مناسباً يضيفك مشرف المجتمع إلى البرنامج." ]] ]] ] },
        { id: "coordinators", h: "للمنسّقين", b: [
          "يدير المنسّقون البرنامج في صفحة القطط:",
          ["ul", [
            "المناطق ({{ca_tab_areas}}).",
            "نقاط الإطعام، في تبويب {{ca_tab_stations}}.",
            "سجل القطط ({{ca_tab_cats}}).",
            "الزيارات والسجل البيطري.",
            "صفحات {{ca_tab_protocols}}.",
            "بلاغات السكان ({{ca_tab_reports}})." ]],
          "{{ca_vd_h}}، في أعلى {{ca_tab_cats}}:",
          ["ul", [
            ["كل قطة لها موعد في السجل البيطري خلال 7 أيام، أو فات موعدها.", [
              "لا تظهر القطط المسجّلة مفقودة أو متبنّاة أو منقولة أو نافقة." ]],
            "تخرج القطة من القائمة عندما تكرر زيارة لاحقة اللقاح أو العلاج.",
            "يمكن أن يرسل لك كومنز إشعاراً قبل الموعد بأسبوع وفي اليوم نفسه: {{wp_kind_cat_vet_due}}. انظر [[notifications#kinds]]." ]],
          "المشكلات المبلّغ عنها في زيارات الإطعام، في {{ca_tab_log}} ← {{ca_lk_problem}}:",
          ["ul", [
            "عالجتها؟ اضغط {{ca_l_solve}} فتخرج من القائمة.",
            "يعرضها {{ca_l_show_solved}} مرة أخرى، ويعيدها {{ca_l_unsolve}} إلى القائمة.",
            "يمكن أن يرسل كومنز إشعاراً إلى المنسّقين ومشرفي المجتمع: {{wp_kind_cat_problem}}. انظر [[notifications#kinds]]." ]],
          "سجل القطة:",
          ["ul", [
            ["زيارة الطبيب البيطري المحدّد فيها التعقيم أو الشريحة تحدّث سجل كل قطة فيها.", [
              "إخفاء الزيارة يعيد السجل كما كان، إلا إذا غيّره أحد بعدها." ]],
            "الرقم تحت {{ca_f_chip}} لا يراه إلا المنسّقون ومشرفو المجتمع." ]],
          "الصفحات في {{ca_tab_protocols}} ← {{ca_pr_edit}}:",
          ["ul", [
            "اختر لكل صفحة من يقرؤها: {{ca_pr_who_all}} أو {{ca_pr_who_prog}}.",
            "الصفحة التي تخفيها لا يراها إلا المنسّقون ومشرفو المجتمع.",
            "قبل أن تضيف رقم هاتف شخص، استأذنه. ففي صفحة للجميع يراه كل الجيران." ]],
          ["ul", [
            "عروض التطوع: أدوات المنظّم ← {{fbr_rq_title}}، ورابطها في أعلى {{ca_tab_areas}}.",
            "وهذا، إلى جانب صلاحيتهم الخاصة، الجزء الوحيد الذي يراه المنسّقون من أدوات المنظّم. انظر [[organizers#programmes]]." ]] ] }
      ],
      related: ["pets", "organizers"]
    }
  },

  "community": {
    en: {
      title: "The Community",
      lede: "Homes, places and the Info pages.",
      sections: [
        { id: "map", h: "{{cm_tab_map}}", b: [
          ["ul", [
            "Every home that has joined Commons and set its pin, and places such as shops, parks and courts.",
            "Tap a home's pin for its number, its village, directions (walking, in Google Maps) and {{cm_parcel}}.",
            "You see which homes have joined, never who lives there.",
            "Tap a place's pin for its status and directions. A court you can book also has {{cm_book}}.",
            ["Too many pins? Use the buttons above the map.", [
              "{{cm_show_homes}}, {{cm_show_places}} and {{cm_show_coming}} each show or hide their pins.",
              "{{cm_filters}} picks the kinds of place, or {{cm_open_only}}. {{cm_reset}} brings them all back." ]],
            "{{ev_labels}} explains the pins.",
            "Some communities show places only. Then there is no {{cm_tab_homes}} tab and there are no home pins." ]] ] },
        { id: "homes", h: "{{cm_tab_homes}}", b: [
          ["ul", [
            "The same homes as a list.",
            "Search a number, pick a village and sort by {{ev_sort_number}}, {{sort_home}} or {{sort_here}}.",
            "A home that hasn't joined Commons isn't listed." ]] ] },
        { id: "places", h: "{{cm_tab_places}}", b: [
          "The same places as a list, with what each one's status means:",
          ["ul", [
            "{{cm_s_open}}: it is open.",
            "{{cm_s_unconfirmed}}: nobody has confirmed it yet, or two homes said it isn't open yet.",
            "{{cm_s_coming}}: it is planned.",
            "{{cm_s_closed_now}}: it is shut for a while." ]],
          "Seen something different? You need a home on Commons to report it:",
          ["ul", [
            ["Tap {{cm_rp}}, choose what you saw, then tap {{cm_rp_send}}.", [
              "For example {{cm_rp_open}}, {{cm_rp_temp_closed}} or {{cm_rp_details}}." ]],
            "For {{cm_rp_pin}}, tap {{cm_rp_spot}} and move the map to the right spot.",
            "A place with no pin has {{cm_rp_drop}}.",
            "When two homes say the same, a place's status can change by itself. An organizer checks the rest.",
            "Neighbours see how many homes said the same and when, never which home.",
            "A home can send up to 20 reports in 24 hours." ]] ] },
        { id: "parcels", h: "A parcel for another home", b: [
          ["ul", [
            "Got a parcel meant for another home? Search its number in {{cm_tab_homes}}, or tap its pin on the {{cm_tab_map}}.",
            "Tap {{cm_parcel}}. If you can take it over yourself, tap {{ev_directions}}. That sends nothing.",
            ["If you can't, tap {{cm_parcel_cant}}, then {{cm_parcel_send}}.", [
              "Everyone in that home sees a card on their Commons home, and a notification if they have it turned on.",
              "They see your home and, usually, directions to its pin. They don't see your name.",
              "You can add your WhatsApp number so they can message you. Only that home sees it, and you type it each time.",
              "Your number is deleted when they tap {{cm_fy_parcel_got}}, when you tap {{cm_parcel_undo}}, or when you leave your home or delete your account. Otherwise it goes with the alert after 7 days.",
              "Sent it by mistake? Tap {{cm_parcel_undo}} right away. If you closed the window, send it again: no second alert goes out while the first is still open, and {{cm_parcel_undo}} is back.",
              "Sending again with a number adds it, or replaces the earlier one. Leaving it empty keeps the earlier one.",
              "Your home can send 5 alerts in 24 hours." ]] ]],
          "When a neighbour has a parcel for you:",
          ["ul", [
            "A card under {{hv2_fy}} says which home it is at.",
            "Tap {{ev_directions}} to find it. There is no {{ev_directions}} button when that home's pin isn't set or may be wrong.",
            "Tap {{cm_fy_parcel_wa}} to agree when to collect it. The button is there only if the neighbour added a number.",
            "Tap {{cm_fy_parcel_got}} to clear the card for everyone in your home. It goes by itself after 7 days.",
            "The neighbour isn't told when you tap {{cm_fy_parcel_got}}.",
            "You get at most 6 parcel notifications in 24 hours. The cards always show." ]] ] },
        { id: "info", h: "{{cm_tab_info}}", b: [
          ["ul", [
            "Practical pages the community team keeps up to date.",
            "For example buses, waste and useful contacts.",
            ["Something missing or out of date? Tap {{fbr_cm_suggest}}.", [
              "It goes to this community's admins and to the person who runs Commons." ]] ]] ] },
        { id: "organizers", h: "For organizers", b: [
          ["ul", [
            "Community admins write the Info pages in Organizer Tools → Community → {{adm_ci_title}}.",
            "See [[organizers/community#info-pages]].",
            "They also look after the places, in {{adm_pl_open}}: [[organizers/community#places]]." ]] ] }
      ],
      related: ["home", "organizers/community"]
    },
    ar: {
      title: "المجتمع",
      lede: "اعثر على المنازل والأماكن واقرأ صفحات المعلومات.",
      sections: [
        { id: "map", h: "{{cm_tab_map}}", b: [
          ["ul", [
            "كل منزل انضم إلى كومنز وحدّد دبوسه، وأماكن مثل المتاجر والحدائق والملاعب.",
            "اضغط دبوس منزل لترى رقمه وقريته والاتجاهات (مشياً، في خرائط جوجل) وزر {{cm_parcel}}.",
            "ترى المنازل التي انضمت، ولا ترى أبداً من يسكن فيها.",
            "اضغط دبوس مكان لترى حالته والاتجاهات. وللملعب الذي يمكن حجزه زر {{cm_book}} أيضاً.",
            ["الدبابيس كثيرة؟ استخدم الأزرار فوق الخريطة.", [
              "يُظهر كل من {{cm_show_homes}} و{{cm_show_places}} و{{cm_show_coming}} دبابيسه أو يخفيها.",
              "تختار من {{cm_filters}} أنواع الأماكن أو {{cm_open_only}}. ويعيدها {{cm_reset}} كلها." ]],
            "يشرح {{ev_labels}} الدبابيس.",
            "تعرض بعض المجتمعات الأماكن فقط. وعندها لا يظهر تبويب {{cm_tab_homes}} ولا دبابيس المنازل." ]] ] },
        { id: "homes", h: "{{cm_tab_homes}}", b: [
          ["ul", [
            "تظهر هنا كقائمة البيوت نفسها التي على الخريطة.",
            "ابحث برقم، واختر قرية، ورتّب حسب {{ev_sort_number}} أو {{sort_home}} أو {{sort_here}}.",
            "المنزل الذي لم ينضم إلى كومنز غير مدرج." ]] ] },
        { id: "places", h: "{{cm_tab_places}}", b: [
          "قائمة بالأماكن نفسها، ومعنى حالة كل منها:",
          ["ul", [
            "{{cm_s_open}}: المكان يعمل.",
            "{{cm_s_unconfirmed}}: لم يؤكده أحد بعد، أو قال منزلان إنه لم يفتح بعد.",
            "{{cm_s_coming}}: مخطّط له.",
            "{{cm_s_closed_now}}: مغلق لفترة." ]],
          "رأيت شيئاً مختلفاً؟ تحتاج إلى منزل في كومنز للإبلاغ:",
          ["ul", [
            ["اضغط {{cm_rp}}، واختر ما رأيته، ثم اضغط {{cm_rp_send}}.", [
              "مثل {{cm_rp_open}} أو {{cm_rp_temp_closed}} أو {{cm_rp_details}}." ]],
            "إذا اخترت {{cm_rp_pin}}، فاضغط {{cm_rp_spot}} وحرّك الخريطة إلى المكان الصحيح.",
            "للمكان الذي لا دبوس له زر {{cm_rp_drop}}.",
            "عندما يقول منزلان الشيء نفسه يمكن أن تتغير حالة المكان تلقائياً. ويراجع أحد المنظّمين الباقي.",
            "يرى الجيران كم منزلاً قال الشيء نفسه ومتى، ولا يرون أبداً أي منزل.",
            "يمكن للمنزل إرسال 20 بلاغاً على الأكثر خلال 24 ساعة." ]] ] },
        { id: "parcels", h: "طرد لمنزل آخر", b: [
          ["ul", [
            "وصلك طرد لمنزل آخر؟ ابحث عن رقمه في {{cm_tab_homes}}، أو اضغط دبوسه على {{cm_tab_map}}.",
            "اضغط {{cm_parcel}}. إذا كان يمكنك إيصاله بنفسك، فاضغط {{ev_directions}}. لا يُرسَل شيء بذلك.",
            ["وإذا لم يمكنك، فاضغط {{cm_parcel_cant}}، ثم {{cm_parcel_send}}.", [
              "يرى كل من في ذلك المنزل بطاقة في صفحة كومنز الرئيسية لديه، ويصله إشعار إن كان قد فعّله.",
              "يرون منزلك، وعادةً الاتجاهات إلى دبوسه. ولا يرون اسمك.",
              "يمكنك إضافة رقم واتساب الخاص بك ليراسلوك. لا يراه إلا ذلك المنزل، وتكتبه في كل مرة.",
              "يُحذف رقمك عندما يضغطون {{cm_fy_parcel_got}}، أو تضغط {{cm_parcel_undo}}، أو تغادر منزلك أو تحذف حسابك. وإلا فيُحذف مع التنبيه بعد 7 أيام.",
              "أرسلته بالخطأ؟ اضغط {{cm_parcel_undo}} فوراً. وإذا أغلقت النافذة، فأرسله مرة أخرى: لن يُرسَل تنبيه ثانٍ ما دام الأول مفتوحاً، وسيظهر زر {{cm_parcel_undo}} من جديد.",
              "إذا أرسلته مرة أخرى مع رقم، فسيُضاف أو يحل محل الرقم السابق. وإذا تركته فارغاً، يبقى الرقم السابق.",
              "يمكن لمنزلك إرسال 5 تنبيهات خلال 24 ساعة." ]] ]],
          "عندما يكون لدى أحد الجيران طرد لك:",
          ["ul", [
            "تظهر بطاقة تحت {{hv2_fy}} تذكر المنزل الذي فيه الطرد.",
            "اضغط {{ev_directions}} للوصول إليه. لا يظهر زر {{ev_directions}} إذا لم يُحدَّد دبوس ذلك المنزل أو كان موقعه مشكوكاً فيه.",
            "اضغط {{cm_fy_parcel_wa}} للاتفاق على وقت الاستلام. لا يظهر الزر إلا إذا أضاف جارك رقماً.",
            "اضغط {{cm_fy_parcel_got}} لإخفاء البطاقة لدى كل من في منزلك. وتختفي وحدها بعد 7 أيام.",
            "لا يُبلَّغ جارك عندما تضغط {{cm_fy_parcel_got}}.",
            "يصلك 6 إشعارات طرود على الأكثر خلال 24 ساعة. أما البطاقات فتظهر دائماً." ]] ] },
        { id: "info", h: "{{cm_tab_info}}", b: [
          ["ul", [
            "صفحات عملية يحدّثها فريق المجتمع.",
            "مثل الحافلات والنفايات وجهات الاتصال المفيدة.",
            ["معلومة ناقصة أو قديمة؟ اضغط {{fbr_cm_suggest}}.", [
              "تصل إلى مشرفي مجتمعك وإلى من يدير كومنز." ]] ]] ] },
        { id: "organizers", h: "للمنظّمين", b: [
          ["ul", [
            "يكتب مشرفو المجتمع صفحات المعلومات في أدوات المنظّم ← المجتمع ← {{adm_ci_title}}.",
            "انظر [[organizers/community#info-pages]].",
            "ويعتنون أيضاً بالأماكن في {{adm_pl_open}}: [[organizers/community#places]]." ]] ] }
      ],
      related: ["home", "organizers/community"]
    }
  },

  "marketplace": {
    en: {
      title: "Marketplace and Borrow",
      lede: "Buy, sell, give away, lend and borrow.",
      sections: [
        { id: "buy-sell", h: "Buy and sell", b: [
          ["ul", [
            "{{mk_tab_sell}} lists what neighbours have for sale or are giving away.",
            ["Narrow it down:", [
              "By {{mk_type}}: {{mk_type_all}}, {{mk_type_sale}} or {{mk_type_free}}.",
              "By category.",
              "Or search titles." ]],
            ["To buy, tap {{mk_wa}}.", [
              "You agree the price and pickup directly with each other." ]] ]] ] },
        { id: "post-listing", h: "Post a listing", b: [
          ["ul", [
            "Tap {{mk_post}}.",
            ["Choose:", [
              "The type and a category.",
              "A title and an optional description.",
              "The price in AED.",
              "Up to 4 photos. They are made smaller on your phone and their location data is removed." ]],
            ["In photos:", [
              "No children's names or faces, and no one else without their consent. Keep house numbers and car plates out." ]] ]],
          "What happens next:",
          ["ul", [
            ["Members who open your listing see:", [
              "Your home (never your name).",
              "The WhatsApp number you give. Commons deletes it when the listing closes or expires." ]],
            ["A listing stays up for 90 days.", [
              "Every 15 days Commons asks whether it is still available." ]] ]],
          ["note", "Not allowed: weapons, medicines, alcohol, tobacco, live animals, counterfeit or stolen goods, anything illegal in the UAE, and business services."] ] },
        { id: "my-listings", h: "{{mk_tab_mine}}", b: [
          ["ul", [
            "Your listings are listed here.",
            ["Answer {{mk_still}} when asked.", [
              "If you don't answer, the listing is hidden until you do.",
              "Commons can notify you: {{wp_kind_market_check}}, {{wp_kind_market_ended}}. See [[notifications#kinds]]." ]],
            ["Close a listing with {{mk_mark_sold}}, {{mk_mark_given}} or {{mk_mark_closed}}.", [
              "Your number is deleted." ]],
            "{{mk_edit}} changes it.",
            "When a listing ends after 90 days, you can {{mk_relist}} it for 90 more days." ]] ] },
        { id: "borrow", h: "Borrow and lend", b: [
          "{{mk_tab_borrow}} is for things neighbours will lend.",
          ["ul", [
            ["To lend something, tap {{mk_b_post}}.", [
              "Every 6 months Commons asks whether you are still lending it.",
              "No answer in 14 days hides it until you answer. After 90 more days it closes." ]],
            ["To borrow:", [
              "Agree it with the lender first.",
              "Tap {{mk_b_ask}}, then {{mk_b_ask_go}}.",
              "The lender confirms once you've collected it. If they don't answer in 3 days, the request ends." ]],
            ["The lender can set a return date, up to 90 days ahead.", [
              "If they do, you both see it and you get a reminder the day before." ]],
            ["Commons can notify you, if you have it turned on: [[notifications#kinds]].", [
              "When you lend: {{wp_kind_borrow_request}}, {{wp_kind_borrow_check}}",
              "When you borrow: {{wp_kind_borrow_accepted}}, {{wp_kind_borrow_declined}}, {{wp_kind_borrow_due}}, {{wp_kind_borrow_overdue}}." ]],
            ["The lender sees your home so they know who has it.", [
              "This is deleted 30 days after it is returned." ]] ]] ] },
        { id: "report", h: "Report a listing", b: [
          "If a listing breaks the rules:",
          ["ul", [
            "Open it and tap {{mk_report}}.",
            "Choose why: {{mk_rr_banned}}, {{mk_rr_scam}}, {{mk_rr_offensive}}, {{mk_rr_wrong_info}} or {{mk_rr_other}}.",
            "Tap {{mk_report_go}}." ]],
          ["note", "Neither the poster nor the Marketplace admins see who reported it. Admins see the reason and your note. A listing reported by 3 homes is hidden until an admin looks at it."] ] },
        { id: "organizers", h: "For organizers", b: [
          "Marketplace admins use the {{mk_tab_reports}} tab on the Marketplace page:",
          ["ul", [
            "{{mk_rq_hide}} a listing while they look into it.",
            "{{mk_rq_remove}} it if it breaks the rules.",
            "Or {{mk_rq_keep}}." ]],
          ["ul", [
            "The poster sees that it was hidden or removed, never who reported it.",
            "Marketplace admins have no Organizer Tools. See [[organizers]].",
            "Community admins can be notified when many reports come in at once: {{wp_kind_admin_reports}}. See [[notifications#kinds]]." ]] ] }
      ],
      related: ["home", "notifications", "privacy"]
    },
    ar: {
      title: "السوق والاستعارة",
      lede: "بِع واشترِ وأعطِ وأعِر واستعر.",
      sections: [
        { id: "buy-sell", h: "البيع والشراء", b: [
          ["ul", [
            "يعرض {{mk_tab_sell}} ما يعرضه الجيران للبيع أو يعطونه مجاناً.",
            ["ضيّق القائمة:", [
              "حسب {{mk_type}}: {{mk_type_all}} أو {{mk_type_sale}} أو {{mk_type_free}}.",
              "حسب الفئة.",
              "أو ابحث في العناوين." ]],
            ["للشراء اضغط {{mk_wa}}.", [
              "تتفقان على السعر والاستلام مباشرة بينكما." ]] ]] ] },
        { id: "post-listing", h: "انشر إعلاناً", b: [
          ["ul", [
            "اضغط {{mk_post}}.",
            ["اختر:", [
              "النوع والفئة.",
              "العنوان ووصفاً اختيارياً.",
              "السعر بالدرهم.",
              "حتى 4 صور. تُصغَّر الصور على هاتفك وتُزال بيانات موقعها." ]],
            ["في الصور:", [
              "لا تُظهر أسماء الأطفال أو وجوههم، ولا أي شخص آخر دون موافقته. أبقِ أرقام المنازل ولوحات السيارات خارج الصورة." ]] ]],
          "ما يحدث بعد ذلك:",
          ["ul", [
            ["يرى الأعضاء الذين يفتحون إعلانك:", [
              "منزلك (لا اسمك أبداً).",
              "رقم واتساب الذي تعطيه. يحذفه كومنز عند إغلاق الإعلان أو انتهائه." ]],
            ["يبقى الإعلان 90 يوماً.", [
              "كل 15 يوماً يسألك كومنز هل ما زال متاحاً." ]] ]],
          ["note", "غير مسموح: الأسلحة والأدوية والكحول والتبغ والحيوانات الحية والبضائع المقلّدة أو المسروقة وكل ما هو غير قانوني في الإمارات والخدمات التجارية."] ] },
        { id: "my-listings", h: "{{mk_tab_mine}}", b: [
          ["ul", [
            "إعلاناتك هنا.",
            ["أجب {{mk_still}} عند السؤال.", [
              "إن لم تجب فسيُخفى الإعلان حتى تجيب.",
              "يمكن أن يرسل لك كومنز إشعاراً: {{wp_kind_market_check}}، {{wp_kind_market_ended}}. انظر [[notifications#kinds]]." ]],
            ["أغلق الإعلان بـ{{mk_mark_sold}} أو {{mk_mark_given}} أو {{mk_mark_closed}}.", [
              "يُحذف رقمك." ]],
            "يغيّره {{mk_edit}}.",
            "عندما ينتهي إعلان بعد 90 يوماً يمكنك {{mk_relist}} لمدة 90 يوماً أخرى." ]] ] },
        { id: "borrow", h: "الاستعارة والإعارة", b: [
          "{{mk_tab_borrow}} للأشياء التي يعيرها الجيران.",
          ["ul", [
            ["لإعارة شيء اضغط {{mk_b_post}}.", [
              "كل 6 أشهر يسألك كومنز هل ما زلت تعيره.",
              "إن لم ترد خلال 14 يوماً يُخفى حتى ترد، وبعد 90 يوماً أخرى يُغلق." ]],
            ["للاستعارة:", [
              "اتفق مع المُعير أولاً.",
              "اضغط {{mk_b_ask}} ثم {{mk_b_ask_go}}.",
              "يؤكد المُعير بعد أن تستلم الشيء. وإن لم يرد خلال 3 أيام ينتهي الطلب." ]],
            ["يمكن للمُعير تحديد تاريخ للإعادة (حتى 90 يوماً مقدماً).", [
              "إن حدّده تريانه كلاكما، ويصلك تذكير في اليوم السابق." ]],
            ["يمكن أن يرسل لك كومنز إشعاراً، إن كانت الإشعارات مفعّلة لديك: [[notifications#kinds]].", [
              "عندما تعير: {{wp_kind_borrow_request}}، {{wp_kind_borrow_check}}",
              "عندما تستعير: {{wp_kind_borrow_accepted}}، {{wp_kind_borrow_declined}}، {{wp_kind_borrow_due}}، {{wp_kind_borrow_overdue}}." ]],
            ["يرى المُعير منزلك ليعرف من لديه الشيء.", [
              "يُحذف ذلك بعد 30 يوماً من الإرجاع." ]] ]] ] },
        { id: "report", h: "الإبلاغ عن إعلان", b: [
          "إذا خالف إعلان القواعد:",
          ["ul", [
            "افتحه واضغط {{mk_report}}.",
            "اختر السبب: {{mk_rr_banned}} أو {{mk_rr_scam}} أو {{mk_rr_offensive}} أو {{mk_rr_wrong_info}} أو {{mk_rr_other}}.",
            "اضغط {{mk_report_go}}." ]],
          ["note", "لا يرى صاحب الإعلان ولا مشرفو السوق من أبلغ. يرى المشرفون السبب وملاحظتك. والإعلان الذي يبلّغ عنه 3 منازل يُخفى حتى ينظر فيه مشرف."] ] },
        { id: "organizers", h: "للمنظّمين", b: [
          "يستخدم مشرفو السوق تبويب {{mk_tab_reports}} في صفحة السوق:",
          ["ul", [
            "{{mk_rq_hide}} إعلاناً أثناء النظر فيه.",
            "{{mk_rq_remove}} إن خالف القواعد.",
            "أو {{mk_rq_keep}}." ]],
          ["ul", [
            "يرى صاحب الإعلان أنه أُخفي أو أُزيل، ولا يرى من أبلغ.",
            "ليس لمشرفي السوق أدوات منظّم. انظر [[organizers]].",
            "يمكن أن يصل إشعار إلى مشرفي المجتمع عند وصول بلاغات كثيرة دفعة واحدة: {{wp_kind_admin_reports}}. انظر [[notifications#kinds]]." ]] ] }
      ],
      related: ["home", "notifications", "privacy"]
    }
  }
});
