/* Help site text: Sections of Commons (HLP): Events, Bookings, Pets, Cats, The Community, Marketplace. Format: see content.js. */
Object.assign(JC_HELP.text, {
  "events": {
    en: {
      title: "Events",
      lede: "Community events, mapped: see who is taking part, sign your home up, and follow the night itself.",
      sections: [
        { id: "list", h: "The events list", b: [
          "Open Events to see what is planned. Tap an event to see who is taking part. An event marked coming soon is still being planned: sign-ups open later. Past events move to the bottom, where you can see how many homes took part." ] },
        { id: "sign-up", h: "Sign your home up", b: [
          "Open the event and tap {{ev_tab_signup}}. You need your home claimed and pinned on the map first; if it isn't pinned, Commons asks you to pin it ({{ev_pin_it}}) and brings you straight back.",
          "Answer the organizers' questions (the required ones are marked), add an optional note for neighbours (up to 280 characters; everyone signed up can see it) and tap the button with your home's name to sign up. To change your answers, open {{ev_tab_mine}} and update your entry. To take your home out, use the Withdraw button there; you can sign up again before the event ends." ] },
        { id: "map", h: "The map", b: [
          "{{ev_tab_map}} shows every signed-up home. Tap a pin to see its details and {{ev_directions}}. {{ev_labels}} explains the icons and colours, and {{ev_map_full}} makes the map bigger." ] },
        { id: "homes-list", h: "The list of homes", b: [
          "{{ev_tab_list}} shows the same homes by village, your village first. Sort them by {{ev_sort_number}}, {{sort_home}} (nearest your home first) or {{sort_here}}. {{sort_here}} uses where you are right now; your location stays on your phone. You can search a house number." ] },
        { id: "my-sign-up", h: "My Sign-Up", b: [
          "{{ev_tab_mine}} is your own entry: your answers, your note, and a message from the organizers if they left one ({{ev_org_note}}). If the organizers give out numbered spots, your spot appears here. If an organizer changes or removes your entry you are told." ] },
        { id: "event-night", h: "On the night", b: [
          "On the night the page refreshes every 2 minutes. If the organizers turned it on for the event, {{ev_tab_mine}} lets you say whether your home is open ({{ev_live_on}}) or {{ev_live_off}}, and how much is left: {{ev_supply_3}}, {{ev_supply_2}}, {{ev_supply_1}} or {{ev_supply_0}}. Tap the chosen level again to clear it.",
          "An event can also show a safety box with the community security number and a meeting point for a lost child." ] },
        { id: "reports", h: "Telling neighbours a home is done", b: [
          "If a home looks done for the night, tap its pin and tap {{ev_report}} (or {{ev_report_treats}} on a treats event). The household is asked first, and the map changes only after 3 neighbours say so.",
          "If you are the household and you are still going, tap {{ev_not_out}} (or {{ev_not_out_treats}}): the reports are cleared and new ones are paused for 30 minutes. Your name is never shown to the household that was reported." ] }
      ],
      related: ["getting-started", "notifications", "organizers/events"]
    },
    ar: {
      title: "الفعاليات",
      lede: "فعاليات المجتمع على الخريطة: اعرف من يشارك، وسجّل منزلك، وتابع الليلة نفسها.",
      sections: [
        { id: "list", h: "قائمة الفعاليات", b: [
          "افتح الفعاليات لترى ما هو مخطّط له. اضغط فعالية لترى من يشارك فيها. الفعالية المكتوب عليها قريباً ما زالت قيد التخطيط وسيُفتح التسجيل لاحقاً. وتنتقل الفعاليات الماضية إلى الأسفل حيث ترى عدد المنازل التي شاركت." ] },
        { id: "sign-up", h: "سجّل منزلك", b: [
          "افتح الفعالية واضغط {{ev_tab_signup}}. يجب أن يكون منزلك مسجلاً ومثبتاً على الخريطة أولاً؛ وإن لم يكن مثبتاً فسيطلب منك كومنز تثبيته ({{ev_pin_it}}) ثم يعيدك مباشرة.",
          "أجب عن أسئلة المنظّمين (الإلزامية منها معلّمة) وأضف ملاحظة اختيارية للجيران (حتى 280 حرفاً؛ يراها كل المسجّلين) ثم اضغط الزر الذي يحمل اسم منزلك للتسجيل. لتغيير إجاباتك افتح {{ev_tab_mine}} وحدّث تسجيلك. ولإخراج منزلك استخدم زر الانسحاب هناك؛ ويمكنك التسجيل مجدداً قبل انتهاء الفعالية." ] },
        { id: "map", h: "الخريطة", b: [
          "يعرض {{ev_tab_map}} كل منزل مسجّل. اضغط دبوساً لترى تفاصيله و{{ev_directions}}. ويشرح {{ev_labels}} الأيقونات والألوان، ويكبّر {{ev_map_full}} الخريطة." ] },
        { id: "homes-list", h: "قائمة المنازل", b: [
          "يعرض {{ev_tab_list}} المنازل نفسها حسب القرية، وقريتك أولاً. رتّبها حسب {{ev_sort_number}} أو {{sort_home}} (الأقرب إلى منزلك أولاً) أو {{sort_here}}. يستخدم {{sort_here}} مكانك الحالي؛ وموقعك يبقى على هاتفك. ويمكنك البحث عن رقم منزل." ] },
        { id: "my-sign-up", h: "تسجيلي", b: [
          "{{ev_tab_mine}} هو تسجيلك أنت: إجاباتك وملاحظتك ورسالة من المنظّمين إن تركوا واحدة ({{ev_org_note}}). وإذا وزّع المنظّمون أماكن مرقّمة فسيظهر مكانك هنا. وإذا غيّر منظّم تسجيلك أو أزاله فستُبلَّغ بذلك." ] },
        { id: "event-night", h: "في ليلة الفعالية", b: [
          "في الليلة تتجدد الصفحة كل دقيقتين. إذا فعّل المنظّمون ذلك للفعالية فإن {{ev_tab_mine}} يتيح لك أن تحدد هل منزلك مفتوح ({{ev_live_on}}) أو {{ev_live_off}}، وكم تبقى لديك: {{ev_supply_3}} أو {{ev_supply_2}} أو {{ev_supply_1}} أو {{ev_supply_0}}. اضغط المستوى المختار مرة أخرى لمسحه.",
          "ويمكن أن تعرض الفعالية أيضاً مربع أمان فيه رقم أمن المجتمع ونقطة لقاء لطفل تائه." ] },
        { id: "reports", h: "إخبار الجيران بأن منزلاً انتهى", b: [
          "إذا بدا أن منزلاً انتهى لهذه الليلة فاضغط دبوسه ثم {{ev_report}} (أو {{ev_report_treats}} في فعالية الحلوى). يُسأل أهل المنزل أولاً، ولا تتغير الخريطة إلا بعد أن يقول ذلك 3 جيران.",
          "وإذا كنت من أهل المنزل وما زلتم مستمرين فاضغط {{ev_not_out}} (أو {{ev_not_out_treats}}): تُمسح البلاغات وتتوقف البلاغات الجديدة 30 دقيقة. ولا يظهر اسمك أبداً لأهل المنزل الذي بُلِّغ عنه." ] }
      ],
      related: ["getting-started", "notifications", "organizers/events"]
    }
  },

  "bookings": {
    en: {
      title: "Bookings",
      lede: "Book community courts and pitches in a few taps.",
      sections: [
        { id: "places", h: "The places", b: [
          "Open Bookings to see every place with its hours and where it is. The list shows the places nearest your home first." ] },
        { id: "list-map", h: "List and Map", b: [
          "{{bk_tab_list}} shows each place; tap {{bk_see_times}} to book. {{bk_tab_map}} shows the same places on the map: tap a pin for its times or directions." ] },
        { id: "book", h: "Book a time", b: [
          "Pick a day at the top, then a time. Free times show as {{bk_st_free}}; your own bookings show as {{bk_st_mine}}; a neighbour's show as {{bk_st_booked}}; times you can't book show as {{bk_st_blocked}}. All times are community time." ] },
        { id: "my-bookings", h: "My Bookings", b: [
          "{{bk_tab_mine}} lists your upcoming bookings. Until a booking starts you can tap {{bk_cancel}}. {{bk_past}} shows the last 90 days." ] },
        { id: "private", h: "Private bookings", b: [
          "Neighbours see your home on your booking unless you tick {{bk_private}}; then they only see {{bk_st_booked}}. You can switch it on or off until the slot starts." ] },
        { id: "limits", h: "Limits", b: [
          "Each home has a limit on bookings a day and on upcoming bookings; you see them when you book." ] },
        { id: "official", h: "Official bookings come first", b: [
          "Official community-management bookings take precedence. If organizers block your time, {{bk_tab_mine}} says why." ] },
        { id: "organizers", h: "For organizers", b: [
          "Bookings admins set up and publish places in Organizer Tools → {{adm_tab_courts}}: tap {{ct_new}}, choose the kind ({{ct_kind_tennis}}, {{ct_kind_basketball}}, {{ct_kind_football}} or {{ct_kind_other}}), set opening hours, slot length and how many days ahead people can book, pin it on the map, then {{ct_save_publish}}. They can also see which homes booked, cancel bookings and block times. See [[organizers]]." ] }
      ],
      applies: true, related: ["home", "organizers"]
    },
    ar: {
      title: "الحجوزات",
      lede: "احجز ملاعب المجتمع في بضع لمسات.",
      sections: [
        { id: "places", h: "الأماكن", b: [
          "افتح الحجوزات لترى كل مكان مع ساعات عمله وموقعه. تعرض القائمة الأماكن الأقرب إلى منزلك أولاً." ] },
        { id: "list-map", h: "القائمة والخريطة", b: [
          "يعرض {{bk_tab_list}} كل مكان؛ اضغط {{bk_see_times}} للحجز. ويعرض {{bk_tab_map}} الأماكن نفسها على الخريطة: اضغط دبوساً لترى أوقاته أو الاتجاهات." ] },
        { id: "book", h: "احجز وقتاً", b: [
          "اختر يوماً في الأعلى ثم وقتاً. الأوقات الشاغرة تظهر {{bk_st_free}}؛ وحجوزاتك تظهر {{bk_st_mine}}؛ وحجز الجار يظهر {{bk_st_booked}}؛ والأوقات التي لا يمكنك حجزها تظهر {{bk_st_blocked}}. كل الأوقات بتوقيت المجتمع." ] },
        { id: "my-bookings", h: "حجوزاتي", b: [
          "يعرض {{bk_tab_mine}} حجوزاتك القادمة. وحتى يبدأ الحجز يمكنك الضغط على {{bk_cancel}}. ويعرض {{bk_past}} آخر 90 يوماً." ] },
        { id: "private", h: "الحجوزات الخاصة", b: [
          "يرى الجيران منزلك على حجزك إلا إذا وضعت علامة {{bk_private}}؛ عندها يرون {{bk_st_booked}} فقط. ويمكنك تفعيل ذلك أو إيقافه حتى يبدأ الموعد." ] },
        { id: "limits", h: "الحدود", b: [
          "لكل منزل حدّ للحجوزات في اليوم وللحجوزات القادمة؛ وتراها عند الحجز." ] },
        { id: "official", h: "الحجوزات الرسمية أولاً", b: [
          "تتقدم حجوزات إدارة المجتمع الرسمية. وإذا حجب المنظّمون وقتك فسيذكر {{bk_tab_mine}} السبب." ] },
        { id: "organizers", h: "للمنظّمين", b: [
          "يجهّز مشرفو الحجوزات الأماكن وينشرونها في أدوات المنظّم ← {{adm_tab_courts}}: اضغط {{ct_new}} واختر النوع ({{ct_kind_tennis}} أو {{ct_kind_basketball}} أو {{ct_kind_football}} أو {{ct_kind_other}}) وحدّد ساعات العمل ومدة الفترة وعدد الأيام المسموح بالحجز فيها مسبقاً، وثبّته على الخريطة، ثم {{ct_save_publish}}. ويمكنهم أيضاً رؤية المنازل التي حجزت وإلغاء الحجوزات وحجب الأوقات. انظر [[organizers]]." ] }
      ],
      applies: true, related: ["home", "organizers"]
    }
  },

  "pets": {
    en: {
      title: "Pets",
      lede: "The neighbourhood pet directory: your pets, missing pets and sightings.",
      sections: [
        { id: "directory", h: "The directory", b: [
          "{{pt_tab_pets}} lists the community's pets, nearest your home first. Missing pets are always at the top. Filter by {{pt_f_dogs}}, {{pt_f_cats}}, {{pt_f_other}} or {{pt_f_wanderers}}, or search by name." ] },
        { id: "my-pets", h: "My Pets", b: [
          "{{pt_tab_mine}} lists your home's pets. You can edit them or remove one. Neighbours see your pet with your home." ] },
        { id: "add-pet", h: "Add a pet", b: [
          "Tap {{pt_add}}, give a name and the kind of animal, and add a photo if you like ({{pt_photo_add}}; it is made smaller on your phone before it is sent). More details are optional." ] },
        { id: "missing", h: "If your pet is missing", b: [
          "Open your pet and tap {{pt_miss}}. An alert appears at the top of Pets for everyone in your community until you mark your pet found. {{pt_share}} copies a ready message for the pets WhatsApp group, or lets you pick any chat." ] },
        { id: "report-seeing", h: "If you see a missing pet", b: [
          "Open the pet and tap {{pt_sight}}. It sends the time, an optional note and, if you choose, a location pin. Community members see sightings of a missing pet. Your name is never shown, and reports are deleted after 30 days." ] },
        { id: "out-alone", h: "A pet out on its own", b: [
          "If you see a neighbour's pet out on its own, open it and tap the button that asks whether you saw it out on its own. Only its household and the pets admins see that, unless they report it missing within a day. Your name is never shown." ] },
        { id: "stray-cats", h: "Stray cats", b: [
          "Stray cats are looked after by the Cats coordinators. While the Cats section is on, {{ca_rp_cta}} at the bottom of Pets takes you there ([[cats]])." ] },
        { id: "organizers", h: "For organizers", b: [
          "Pets admins look after the homes' pets: hiding a sighting, archiving a pet with a reason, and the pets WhatsApp group link ({{pa_group}}). See [[organizers]]." ] }
      ],
      applies: true, related: ["cats", "home"]
    },
    ar: {
      title: "الحيوانات الأليفة",
      lede: "دليل الحيوانات الأليفة في الحي: حيواناتك والمفقودة والمشاهدات.",
      sections: [
        { id: "directory", h: "الدليل", b: [
          "يعرض {{pt_tab_pets}} حيوانات المجتمع الأقرب إلى منزلك أولاً. والمفقودة دائماً في الأعلى. صفِّ حسب {{pt_f_dogs}} أو {{pt_f_cats}} أو {{pt_f_other}} أو {{pt_f_wanderers}}، أو ابحث بالاسم." ] },
        { id: "my-pets", h: "حيواناتي", b: [
          "يعرض {{pt_tab_mine}} حيوانات منزلك. يمكنك تعديلها أو إزالة أحدها. ويرى الجيران حيوانك مع منزلك." ] },
        { id: "add-pet", h: "إضافة حيوان", b: [
          "اضغط {{pt_add}} وأدخل الاسم ونوع الحيوان، وأضف صورة إن شئت ({{pt_photo_add}}؛ تُصغَّر على هاتفك قبل إرسالها). التفاصيل الأخرى اختيارية." ] },
        { id: "missing", h: "إذا فُقد حيوانك", b: [
          "افتح حيوانك واضغط {{pt_miss}}. يظهر تنبيه في أعلى الحيوانات الأليفة لكل من في مجتمعك حتى تعلّم حيوانك أنه وُجد. ويقوم {{pt_share}} بنسخ رسالة جاهزة لمجموعة واتساب للحيوانات أو يتيح لك اختيار أي محادثة." ] },
        { id: "report-seeing", h: "إذا رأيت حيواناً مفقوداً", b: [
          "افتح الحيوان واضغط {{pt_sight}}. يرسل الوقت وملاحظة اختيارية و، إن أردت، علامة موقع. يرى أعضاء المجتمع مشاهدات الحيوان المفقود. لا يظهر اسمك أبداً، وتُحذف البلاغات بعد 30 يوماً." ] },
        { id: "out-alone", h: "حيوان خارج المنزل وحده", b: [
          "إذا رأيت حيوان جار خارج المنزل وحده فافتحه واضغط الزر الذي يسأل هل رأيته خارج المنزل وحده. لا يرى ذلك إلا أهل منزله ومشرفو الحيوانات، إلا إذا أبلغوا عن فقدانه خلال يوم. لا يظهر اسمك أبداً." ] },
        { id: "stray-cats", h: "القطط الضالة", b: [
          "ينظر منسّقو القطط في أمر القطط الضالة. وما دام قسم القطط مفعّلاً، فإن {{ca_rp_cta}} في أسفل الحيوانات الأليفة يأخذك إليه ([[cats]])." ] },
        { id: "organizers", h: "للمنظّمين", b: [
          "يعتني مشرفو الحيوانات بحيوانات المنازل: إخفاء مشاهدة، وأرشفة حيوان مع ذكر السبب، ورابط مجموعة واتساب للحيوانات ({{pa_group}}). انظر [[organizers]]." ] }
      ],
      applies: true, related: ["cats", "home"]
    }
  },

  "cats": {
    en: {
      title: "Community Cats",
      lede: "The neighbourhood cat programme: who feeds where, each cat's record and care.",
      sections: [
        { id: "what", h: "What it is", b: [
          "Residents see each cat's photos, status and story, and the public feeding stations on the map. Volunteers log feeding visits and sightings. Coordinators keep the vet log and handle residents' reports." ] },
        { id: "report-stray", h: "Report a stray cat", b: [
          "Tap {{ca_rp_cta}}. Pin or describe the place and add a photo if you can, then tap {{ca_rp_send}}. If you add a photo, Commons asks before sending it: {{ca_rp_send_photo}} or {{ca_rp_send_nophoto}}. The Cats coordinators look after the report." ] },
        { id: "my-reports", h: "Your reports", b: [
          "{{ca_rp_mine}} shows your reports and whether each is still waiting for the coordinators or closed. {{ca_rp_num_remove}} deletes the number you gave, and {{ca_rp_photo_remove}} withdraws your photo." ] },
        { id: "volunteers", h: "For volunteers", b: [
          "Volunteers log feeding visits ({{ca_l_add_visit}}) and sightings on the Cats page. Volunteers see other volunteers' names only. Volunteers have no Organizer Tools." ] },
        { id: "coordinators", h: "For coordinators", b: [
          "Coordinators run the programme on the Cats page: the areas ({{ca_tab_areas}}), the feeding stations ({{ca_tab_stations}}), the cat register ({{ca_tab_cats}}), visits, the vet log and residents' reports ({{ca_tab_reports}}). Coordinators have no Organizer Tools. See [[organizers#programmes]]." ] }
      ],
      applies: true, related: ["pets", "organizers"]
    },
    ar: {
      title: "قطط المجتمع",
      lede: "برنامج قطط الحي: من يطعم أين، وسجل كل قطة ورعايتها.",
      sections: [
        { id: "what", h: "ما هو", b: [
          "يرى السكان صور كل قطة وحالتها وقصتها ونقاط الإطعام العامة على الخريطة. ويسجّل المتطوعون زيارات الإطعام والمشاهدات. ويحتفظ المنسّقون بالسجل البيطري ويتابعون بلاغات السكان." ] },
        { id: "report-stray", h: "الإبلاغ عن قطة ضالّة", b: [
          "اضغط {{ca_rp_cta}}. حدّد المكان أو صِفه وأضف صورة إن استطعت، ثم اضغط {{ca_rp_send}}. إذا أضفت صورة فسيسألك كومنز قبل إرسالها: {{ca_rp_send_photo}} أو {{ca_rp_send_nophoto}}. وينظر منسّقو القطط في البلاغ." ] },
        { id: "my-reports", h: "بلاغاتك", b: [
          "يعرض {{ca_rp_mine}} بلاغاتك وهل ما زال كل منها بانتظار المنسّقين أم أُغلق. ويحذف {{ca_rp_num_remove}} الرقم الذي أعطيته، ويسحب {{ca_rp_photo_remove}} صورتك." ] },
        { id: "volunteers", h: "للمتطوعين", b: [
          "يسجّل المتطوعون زيارات الإطعام ({{ca_l_add_visit}}) والمشاهدات في صفحة القطط. ولا يرى المتطوع إلا أسماء المتطوعين الآخرين. وليس للمتطوعين أدوات منظّم." ] },
        { id: "coordinators", h: "للمنسّقين", b: [
          "يدير المنسّقون البرنامج في صفحة القطط: المناطق ({{ca_tab_areas}}) ونقاط الإطعام ({{ca_tab_stations}}) وسجل القطط ({{ca_tab_cats}}) والزيارات والسجل البيطري وبلاغات السكان ({{ca_tab_reports}}). وليس للمنسّقين أدوات منظّم. انظر [[organizers#programmes]]." ] }
      ],
      applies: true, related: ["pets", "organizers"]
    }
  },

  "community": {
    en: {
      title: "The Community",
      lede: "Find a neighbour's home, get directions and read the community's practical pages.",
      sections: [
        { id: "map", h: "Map", b: [
          "{{cm_tab_map}} shows every home that has joined Commons and set its pin. Tap a pin for its number, its village and directions (walking, in Google Maps). Only homes are shown, never who lives there." ] },
        { id: "homes", h: "Homes", b: [
          "{{cm_tab_homes}} is the same homes as a list. Search a number, pick a village and sort by {{ev_sort_number}}, {{sort_home}} or {{sort_here}}. A home that hasn't joined Commons isn't listed." ] },
        { id: "parcels", h: "A parcel for another home", b: [
          "Got a parcel meant for another home? Search its number in {{cm_tab_homes}} to find it and take it over." ] },
        { id: "info", h: "Info", b: [
          "{{cm_tab_info}} has practical pages the community team keeps up to date, such as buses, waste and useful contacts." ] },
        { id: "organizers", h: "For organizers", b: [
          "Community admins write the Info pages in Organizer Tools → Community → {{adm_ci_title}}. See [[organizers/community#info-pages]]." ] }
      ],
      applies: true, related: ["home", "organizers/community"]
    },
    ar: {
      title: "المجتمع",
      lede: "اعثر على منزل جار، واحصل على الاتجاهات، واقرأ صفحات المجتمع العملية.",
      sections: [
        { id: "map", h: "الخريطة", b: [
          "يعرض {{cm_tab_map}} كل منزل انضم إلى كومنز وحدّد دبوسه. اضغط دبوساً لترى رقمه وقريته والاتجاهات (مشياً، في خرائط جوجل). تُعرض المنازل فقط، ولا يُعرض من يسكن فيها أبداً." ] },
        { id: "homes", h: "المنازل", b: [
          "{{cm_tab_homes}} هو المنازل نفسها في قائمة. ابحث برقم، واختر قرية، ورتّب حسب {{ev_sort_number}} أو {{sort_home}} أو {{sort_here}}. المنزل الذي لم ينضم إلى كومنز غير مدرج." ] },
        { id: "parcels", h: "طرد لمنزل آخر", b: [
          "وصلك طرد لمنزل آخر؟ ابحث عن رقمه في {{cm_tab_homes}} لتجده وتوصله إليه." ] },
        { id: "info", h: "المعلومات", b: [
          "يضم {{cm_tab_info}} صفحات عملية يحدّثها فريق المجتمع، مثل الحافلات والنفايات وجهات الاتصال المفيدة." ] },
        { id: "organizers", h: "للمنظّمين", b: [
          "يكتب مشرفو المجتمع صفحات المعلومات في أدوات المنظّم ← المجتمع ← {{adm_ci_title}}. انظر [[organizers/community#info-pages]]." ] }
      ],
      applies: true, related: ["home", "organizers/community"]
    }
  },

  "marketplace": {
    en: {
      title: "Marketplace and Borrow",
      lede: "Buy, sell and give away things to neighbours, and lend or borrow among them.",
      sections: [
        { id: "buy-sell", h: "Buy and sell", b: [
          "{{mk_tab_sell}} lists what neighbours have for sale or are giving away. Narrow it by {{mk_type}} ({{mk_type_all}}, {{mk_type_sale}}, {{mk_type_free}}) and category, or search titles. To buy, tap {{mk_wa}}: you agree the price and pickup directly with each other." ] },
        { id: "post-listing", h: "Post a listing", b: [
          "Tap {{mk_post}}. Choose the type, a category, a title, an optional description, the price in AED and up to 4 photos. Photos are made smaller on your phone and their location data is removed; keep faces, house numbers and car plates out of them.",
          "Members who open your listing see your home (never your name) and the WhatsApp number you give. Commons deletes the number when the listing closes or expires. A listing stays up for 90 days and every 15 days Commons asks whether it is still available.",
          "Not allowed: weapons, medicines, alcohol, tobacco, live animals, counterfeit or stolen goods, anything illegal in the UAE, and business services." ] },
        { id: "my-listings", h: "My Listings", b: [
          "{{mk_tab_mine}} shows your listings. Answer {{mk_still}} when asked; if you don't answer, the listing is hidden until you do. Close a listing with {{mk_mark_sold}}, {{mk_mark_given}} or {{mk_mark_closed}}; your number is deleted. {{mk_edit}} changes it. When a listing ends after 90 days you can {{mk_relist}} it for 90 more days." ] },
        { id: "borrow", h: "Borrow and lend", b: [
          "{{mk_tab_borrow}} is for things neighbours will lend. To lend something, tap {{mk_b_post}}. It stays up until you close it, and every 6 months Commons asks whether you are still lending it.",
          "To borrow, agree it with the lender first, then tap {{mk_b_ask}} and {{mk_b_ask_go}}. The lender confirms once you've collected it; if they don't answer in 3 days, the request ends. Return it by the date you agreed (up to 90 days ahead); the lender sees it and gets a reminder the day before. The lender sees your home so they know who has it; this is deleted 30 days after it is returned." ] },
        { id: "report", h: "Report a listing", b: [
          "If a listing breaks the rules, open it and tap {{mk_report}}, choose why ({{mk_rr_banned}}, {{mk_rr_scam}}, {{mk_rr_offensive}}, {{mk_rr_wrong_info}} or {{mk_rr_other}}) and tap {{mk_report_go}}. The poster never sees who reported it; Marketplace admins do. A listing reported by 3 homes is hidden until an admin looks at it." ] },
        { id: "organizers", h: "For organizers", b: [
          "Marketplace admins use the {{mk_tab_reports}} tab on the Marketplace page: {{mk_rq_hide}} a listing while they look into it, {{mk_rq_remove}} it if it breaks the rules, or {{mk_rq_keep}}. The poster sees that it was hidden or removed, never who reported it. Marketplace admins have no Organizer Tools. See [[organizers]]." ] }
      ],
      applies: true, related: ["home", "privacy"]
    },
    ar: {
      title: "السوق والاستعارة",
      lede: "بيع واشترِ وأعطِ للجيران، وأعِر واستعر بينهم.",
      sections: [
        { id: "buy-sell", h: "البيع والشراء", b: [
          "يعرض {{mk_tab_sell}} ما يعرضه الجيران للبيع أو يعطونه مجاناً. ضيّق القائمة حسب {{mk_type}} ({{mk_type_all}} أو {{mk_type_sale}} أو {{mk_type_free}}) والفئة، أو ابحث في العناوين. للشراء اضغط {{mk_wa}}: تتفقان على السعر والاستلام مباشرة بينكما." ] },
        { id: "post-listing", h: "انشر إعلاناً", b: [
          "اضغط {{mk_post}}. اختر النوع والفئة والعنوان ووصفاً اختيارياً والسعر بالدرهم وحتى 4 صور. تُصغَّر الصور على هاتفك وتُزال بيانات موقعها؛ ابعد الوجوه وأرقام المنازل ولوحات السيارات عن الصور.",
          "يرى الأعضاء الذين يفتحون إعلانك منزلك (لا اسمك أبداً) ورقم واتساب الذي تعطيه. يحذف كومنز الرقم عند إغلاق الإعلان أو انتهائه. يبقى الإعلان 90 يوماً، وكل 15 يوماً يسألك كومنز هل ما زال متاحاً.",
          "غير مسموح: الأسلحة والأدوية والكحول والتبغ والحيوانات الحية والبضائع المقلّدة أو المسروقة وكل ما هو غير قانوني في الإمارات والخدمات التجارية." ] },
        { id: "my-listings", h: "إعلاناتي", b: [
          "يعرض {{mk_tab_mine}} إعلاناتك. أجب {{mk_still}} عند السؤال؛ وإن لم تجب فسيُخفى الإعلان حتى تجيب. أغلق الإعلان بـ{{mk_mark_sold}} أو {{mk_mark_given}} أو {{mk_mark_closed}}؛ ويُحذف رقمك. ويغيّره {{mk_edit}}. وعندما ينتهي إعلان بعد 90 يوماً يمكنك {{mk_relist}} لمدة 90 يوماً أخرى." ] },
        { id: "borrow", h: "الاستعارة والإعارة", b: [
          "{{mk_tab_borrow}} للأشياء التي يعيرها الجيران. لإعارة شيء اضغط {{mk_b_post}}. يبقى الإعلان حتى تغلقه، وكل 6 أشهر يسألك كومنز هل ما زلت تعيره.",
          "للاستعارة اتفق مع المُعير أولاً، ثم اضغط {{mk_b_ask}} و{{mk_b_ask_go}}. يؤكد المُعير بعد أن تستلم الشيء؛ وإن لم يرد خلال 3 أيام ينتهي الطلب. أعده في التاريخ المتفق عليه (حتى 90 يوماً مقدماً)؛ يراه المُعير ويصله تذكير في اليوم السابق. يرى المُعير منزلك ليعرف من لديه الشيء؛ ويُحذف ذلك بعد 30 يوماً من الإرجاع." ] },
        { id: "report", h: "الإبلاغ عن إعلان", b: [
          "إذا خالف إعلان القواعد فافتحه واضغط {{mk_report}} واختر السبب ({{mk_rr_banned}} أو {{mk_rr_scam}} أو {{mk_rr_offensive}} أو {{mk_rr_wrong_info}} أو {{mk_rr_other}}) ثم اضغط {{mk_report_go}}. لا يرى صاحب الإعلان من أبلغ؛ أما مشرفو السوق فيرون. والإعلان الذي يبلّغ عنه 3 منازل يُخفى حتى ينظر فيه مشرف." ] },
        { id: "organizers", h: "للمنظّمين", b: [
          "يستخدم مشرفو السوق تبويب {{mk_tab_reports}} في صفحة السوق: {{mk_rq_hide}} إعلاناً أثناء النظر فيه، أو {{mk_rq_remove}} إن خالف القواعد، أو {{mk_rq_keep}}. يرى صاحب الإعلان أنه أُخفي أو أُزيل، ولا يرى من أبلغ. وليس لمشرفي السوق أدوات منظّم. انظر [[organizers]]." ] }
      ],
      applies: true, related: ["home", "privacy"]
    }
  }
});
