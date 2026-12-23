/* Strings pack: FRM-a (first-run empty screens, residents; docs/plans/FRM-a-contract.md). EN in the first object, the
   AR twin in the second. Each line is read only through jcEmptyHtml (assets/api.js): {b} = the label of the button
   on that screen (filled from its own key, so the text always names it exactly), {t} = a tab's name. */
Object.assign(JC_STRINGS.en, {
    /* === FRM-b (organizer empty states) additions === */
    /* === end FRM-b === */
    /* === FRM-c (module intro) additions === */
    frm_in_h: "New to {m}?",
    frm_in_help: "More in Help → {m}",
    frm_in_ok: "Got It",
    frm_in_events_1b: "Sign your home up.", frm_in_events_1t: "Open an event and tap {t}.",
    frm_in_events_2b: "See who's taking part.", frm_in_events_2t: "Tap an event to see the homes signed up.",
    frm_in_events_3b: "Want something new?", frm_in_events_3t: "Tap {b} to suggest one.",
    frm_in_bookings_1b: "Find a court or pitch.", frm_in_bookings_1t: "Each place shows its hours and where it is.",
    frm_in_bookings_2b: "Book a time.", frm_in_bookings_2t: "Tap {b} on a place, pick a day, then a free time.",
    frm_in_bookings_3b: "Keep track.", frm_in_bookings_3t: "Your upcoming bookings are under {t}.",
    frm_in_marketplace_1b: "See what's for sale.", frm_in_marketplace_1t: "Neighbours list things to sell or give away.",
    frm_in_marketplace_2b: "Buy something.", frm_in_marketplace_2t: "Tap {b} on a listing to agree the price and pickup.",
    frm_in_marketplace_3b: "Sell or give away.", frm_in_marketplace_3t: "Tap {b} to add yours.",
    frm_in_borrow_1b: "See what's to borrow.", frm_in_borrow_1t: "Neighbours list things they lend.",
    frm_in_borrow_2b: "Borrow something.", frm_in_borrow_2t: "Message the lender, then tap {b} once you've arranged it.",
    frm_in_borrow_3b: "Lend something.", frm_in_borrow_3t: "Tap {b} to share what you own.",
    frm_in_pets_1b: "Meet the pets.", frm_in_pets_1t: "See the community's pets, with missing ones first.",
    frm_in_pets_2b: "Add yours.", frm_in_pets_2t: "Open {t} and tap {b}.",
    frm_in_pets_3b: "Lost a pet?", frm_in_pets_3t: "Open your pet and tap {b} to alert neighbours.",
    frm_in_cats_1b: "Meet the cats.", frm_in_cats_1t: "See each cat's photos, status and story.",
    frm_in_cats_2b: "Find feeding stations.", frm_in_cats_2t: "Open the {t} tab to see them.",
    frm_in_cats_3b: "Seen a stray?", frm_in_cats_3t: "Tap {b} to tell the coordinators.",
    frm_in_community_1b: "Find homes.", frm_in_community_1t: "The {t} tab shows every home that has joined.",
    frm_in_community_2b: "Browse the list.", frm_in_community_2t: "{t} lists the same homes. Search a number or pick a village.",
    frm_in_community_3b: "Read the Info pages.", frm_in_community_3t: "{t} holds pages your organizers write for residents.",
    /* === end FRM-c === */
    /* === FRM-d (Start Here cards) additions === */
    /* === end FRM-d === */
    frm_ev: "Events your home can sign up for show up here. None are planned yet, so tap {b} to suggest one.",
    frm_bk_places: "Courts and pitches you can book show up here. None are listed yet, so tap “{b}” to ask for one.",
    frm_bk_mine: "Your home's upcoming bookings show up here. Tap {b} to pick a court or pitch and a time.",
    frm_mk_sell: "Things neighbours sell or give away show up here. Nothing is listed yet, so tap {b} to be the first.",
    frm_mk_borrow: "Things neighbours lend show up here. Nothing is offered yet, so tap {b} to be the first.",
    frm_mk_mine: "What you sell, give away or lend shows up here. Tap {b} to add your first one.",
    frm_pt_list: "Pets from homes in the community show up here. Tap {b} to add yours.",
    frm_pt_mine: "Your home's pets show up here, so neighbours can help if one goes missing. Tap {b} to add yours.",
    frm_ca_stations: "Feeding stations for the community cats show up here. None are shared yet; to help, open the {t} tab.",
    frm_cm: "Homes show up here once they join Commons and set their pin. Tell your neighbours about Commons so theirs appear too.",
    frm_cm_claim: "Homes show up here once they join Commons and set their pin. Tap {b} to add yours.",
    frm_cm_pin: "Homes show up here once they join Commons and set their pin. Tap {b} to put yours on the map.",
    frm_mk_b_mine: "Things you borrow from neighbours show up here, with the date to return them. Tap {b} to find something.",
    frm_cm_info: "Useful community pages, like bus times and contacts, show up here. Tap {b} to tell the community team what to add.",
    frm_ca_cats: "Cats the programme looks after are added here. Tap {b} below to tell the coordinators about one you've seen.",
    /* the new first-step buttons (the others reuse their screen's own label) */
    frm_bk_book: "Book a Place",
    frm_b_see: "See What's to Borrow"
});
Object.assign(JC_STRINGS.ar, {
    /* === FRM-b (organizer empty states) additions === */
    /* === end FRM-b === */
    /* === FRM-c (module intro) additions === */
    frm_in_h: "جديد على {m}؟",
    frm_in_help: "المزيد في المساعدة ← {m}",
    frm_in_ok: "فهمت",
    frm_in_events_1b: "سجّل منزلك.", frm_in_events_1t: "افتح فعالية واضغط «{t}».",
    frm_in_events_2b: "اعرف من يشارك.", frm_in_events_2t: "اضغط على فعالية لترى المنازل المسجلة.",
    frm_in_events_3b: "تريد شيئاً جديداً؟", frm_in_events_3t: "اضغط «{b}» لتقترح فعالية.",
    frm_in_bookings_1b: "اعثر على ملعب أو ساحة.", frm_in_bookings_1t: "يعرض كل مكان ساعاته وموقعه.",
    frm_in_bookings_2b: "احجز وقتاً.", frm_in_bookings_2t: "اضغط «{b}» على المكان، ثم اختر يوماً ووقتاً متاحاً.",
    frm_in_bookings_3b: "تابع حجوزاتك.", frm_in_bookings_3t: "حجوزاتك القادمة في تبويب «{t}».",
    frm_in_marketplace_1b: "شاهد ما يُعرض للبيع.", frm_in_marketplace_1t: "يعرض الجيران أغراضاً للبيع أو للإهداء.",
    frm_in_marketplace_2b: "اشترِ شيئاً.", frm_in_marketplace_2t: "اضغط «{b}» على الإعلان للاتفاق على السعر والاستلام.",
    frm_in_marketplace_3b: "بِع أو أهدِ.", frm_in_marketplace_3t: "اضغط «{b}» لتضيف إعلانك.",
    frm_in_borrow_1b: "شاهد ما يمكن استعارته.", frm_in_borrow_1t: "يعرض الجيران أغراضاً يعيرونها.",
    frm_in_borrow_2b: "استعر شيئاً.", frm_in_borrow_2t: "راسل صاحب الغرض، ثم اضغط «{b}» بعد الاتفاق.",
    frm_in_borrow_3b: "أعِر شيئاً.", frm_in_borrow_3t: "اضغط «{b}» لتشارك ما تملكه.",
    frm_in_pets_1b: "تعرّف على الحيوانات.", frm_in_pets_1t: "شاهد الحيوانات الأليفة في المجتمع، والمفقود منها أولاً.",
    frm_in_pets_2b: "أضف حيوانك.", frm_in_pets_2t: "افتح «{t}» واضغط «{b}».",
    frm_in_pets_3b: "فقدت حيواناً؟", frm_in_pets_3t: "افتح حيوانك واضغط «{b}» لتنبيه الجيران.",
    frm_in_cats_1b: "تعرّف على القطط.", frm_in_cats_1t: "شاهد صور كل قطة وحالتها وقصتها.",
    frm_in_cats_2b: "اعثر على نقاط الإطعام.", frm_in_cats_2t: "افتح تبويب «{t}» لتراها.",
    frm_in_cats_3b: "رأيت قطة ضالّة؟", frm_in_cats_3t: "اضغط «{b}» لتخبر المنسّقين.",
    frm_in_community_1b: "اعثر على المنازل.", frm_in_community_1t: "يعرض تبويب «{t}» كل منزل انضم.",
    frm_in_community_2b: "تصفّح القائمة.", frm_in_community_2t: "يعرض «{t}» المنازل نفسها. ابحث برقم أو اختر قرية.",
    frm_in_community_3b: "اقرأ صفحات المعلومات.", frm_in_community_3t: "يضم «{t}» صفحات يكتبها المنظمون للسكان.",
    /* === end FRM-c === */
    /* === FRM-d (Start Here cards) additions === */
    /* === end FRM-d === */
    frm_ev: "تظهر هنا الفعاليات التي يمكن لمنزلك التسجيل فيها. لا شيء مخطط بعد، فاضغط «{b}» لتقترح فعالية.",
    frm_bk_places: "تظهر هنا الملاعب والساحات التي يمكنك حجزها. لا يوجد أي منها بعد، فاضغط «{b}» لتطلب واحداً.",
    frm_bk_mine: "تظهر هنا حجوزات منزلك القادمة. اضغط «{b}» لتختار ملعباً ووقتاً.",
    frm_mk_sell: "تظهر هنا الأغراض التي يبيعها الجيران أو يهدونها. لا توجد إعلانات بعد، فاضغط «{b}» لتكون الأول.",
    frm_mk_borrow: "تظهر هنا الأغراض التي يعيرها الجيران. لا شيء معروض بعد، فاضغط «{b}» لتكون الأول.",
    frm_mk_mine: "يظهر هنا ما تبيعه أو تهديه أو تعيره. اضغط «{b}» لتضيف أول إعلان.",
    frm_pt_list: "تظهر هنا الحيوانات الأليفة لمنازل المجتمع. اضغط «{b}» لتضيف حيوانك.",
    frm_pt_mine: "تظهر هنا حيوانات منزلك الأليفة، ليساعد الجيران إن فُقد أحدها. اضغط «{b}» لتضيف حيوانك.",
    frm_ca_stations: "تظهر هنا نقاط إطعام قطط المجتمع. لا توجد نقاط عامة بعد؛ وللمساعدة افتح تبويب «{t}».",
    frm_cm: "تظهر المنازل هنا بعد أن تنضم إلى كومنز وتحدّد موقعها. أخبر جيرانك عن كومنز لتظهر منازلهم أيضاً.",
    frm_cm_claim: "تظهر المنازل هنا بعد أن تنضم إلى كومنز وتحدّد موقعها. اضغط «{b}» لتضيف منزلك.",
    frm_cm_pin: "تظهر المنازل هنا بعد أن تنضم إلى كومنز وتحدّد موقعها. اضغط «{b}» لتضع منزلك على الخريطة.",
    frm_mk_b_mine: "تظهر هنا الأغراض التي تستعيرها من الجيران مع موعد إعادتها. اضغط «{b}» لتجد ما تحتاجه.",
    frm_cm_info: "تظهر هنا صفحات مفيدة عن المجتمع، مثل مواعيد الحافلات والأرقام. اضغط «{b}» لتخبر فريق المجتمع بما يضيفه.",
    frm_ca_cats: "تُضاف هنا القطط التي يرعاها البرنامج. اضغط «{b}» في الأسفل لتخبر المنسّقين عن قطة رأيتها.",
    frm_bk_book: "احجز ملعباً",
    frm_b_see: "شاهد ما يمكن استعارته"
});
