/* Strings pack: FRM-a (first-run empty screens, residents; docs/plans/FRM-a-contract.md). EN in the first object, the
   AR twin in the second. Each line is read only through jcEmptyHtml (assets/api.js): {b} = the label of the button
   on that screen (filled from its own key, so the text always names it exactly), {t} = a tab's name. */
Object.assign(JC_STRINGS.en, {
    /* === FRM-b (organizer empty states) additions === */
    /* === end FRM-b === */
    /* === FRM-c (module intro) additions === */
    /* === end FRM-c === */
    /* === FRM-d (Start Here cards) additions === */
    frmd_k: "Start Here",
    frmd_ev_t: "See What's On",
    frmd_ev_m: "Events coming up, and how your home signs up.",
    frmd_pin_t: "Put Your Home on the Map",
    frmd_pin_m: "Event sign-ups and the map need your home's spot.",
    frmd_dismiss: "Dismiss",
    frmd_dismiss_aria: "Dismiss: {t}",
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
    /* === end FRM-c === */
    /* === FRM-d (Start Here cards) additions === */
    frmd_k: "ابدأ من هنا",
    frmd_ev_t: "اكتشف ما يجري",
    frmd_ev_m: "الفعاليات القادمة، وكيف يسجّل منزلك فيها.",
    frmd_pin_t: "ضع منزلك على الخريطة",
    frmd_pin_m: "يحتاج التسجيل في الفعاليات والخريطة إلى موقع منزلك.",
    frmd_dismiss: "تجاهل",
    frmd_dismiss_aria: "تجاهل: {t}",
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
