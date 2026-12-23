/* Strings pack: FRM-a (first-run empty screens, residents; docs/plans/FRM-a-contract.md). EN in the first object, the
   AR twin in the second. Each line is read only through jcEmptyHtml (assets/api.js): {b} = the label of the button
   on that screen (filled from its own key, so the text always names it exactly), {t} = a tab's name. */
Object.assign(JC_STRINGS.en, {
    /* === FRM-b (organizer empty states) additions === */
    frm_adm_ev: "Every event your community runs shows up here, with its sign-ups and admins. Tap {b} to create the first one.",
    frm_adm_ev_ro: "Events you manage show up here. A community admin creates them.",
    frm_ct: "The courts and pitches residents can book are listed here. Tap {b} to add the first one.",
    frm_ad: "Admins for this section show up here. Tap {b} to get a link you can send to the person you want to add.",
    frm_admins: "Admins for this event show up here. Tap {b} to get a link you can send to the person you want to add.",
    frm_hh: "Homes show up here once residents join Commons and claim their home.",
    frm_ci: "Community pages, like bus times and contacts, show up here for residents. Tap {b} to write the first one.",
    frm_pa: "Pets show up here once residents add them to their homes.",
    frm_su: "Homes that sign up for this event show up here as soon as the first one does.",
    frm_rq: "Requests residents send from the app, like a new event or a place to book, show up here.",
    frm_fb: "Feedback that residents send from the app shows up here as soon as someone sends some.",
    frm_log: "Actions admins take in Organizer Tools are logged here. The first one appears as soon as an admin makes a change.",
    frm_mk_rq: "Listings that neighbours report show up here for you to review.",
    frm_ca_prog: "The programme's feeding stations show up here. Tap {b} to add the first one.",
    frm_ca_st_ro: "The programme's feeding stations show up here. The coordinators add them.",
    frm_ca_areas: "Areas group your stations, like a village or a street. Type a name below and tap {b} to add the first one.",
    frm_ca_log: "Visits, sightings, vet trips and incidents show up here. Tap {b} to log the first one.",
    frm_ca_rq: "Reports from residents about cats show up here for the programme to follow up.",
    /* === end FRM-b === */
    /* === FRM-c (module intro) additions === */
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
    frm_adm_ev: "تظهر هنا كل فعالية يقيمها مجتمعك مع التسجيلات والمشرفين. اضغط «{b}» لتنشئ أول فعالية.",
    frm_adm_ev_ro: "تظهر هنا الفعاليات التي تديرها. ينشئها مشرف المجتمع.",
    frm_ct: "تظهر هنا الملاعب والساحات التي يمكن للسكان حجزها. اضغط «{b}» لتضيف أول ملعب.",
    frm_ad: "يظهر هنا مشرفو هذا القسم. اضغط «{b}» لتحصل على رابط ترسله لمن تريد إضافته.",
    frm_admins: "يظهر هنا مشرفو هذه الفعالية. اضغط «{b}» لتحصل على رابط ترسله لمن تريد إضافته.",
    frm_hh: "تظهر المنازل هنا بعد أن ينضم السكان إلى كومنز ويضيفوا منازلهم.",
    frm_ci: "تظهر هنا للسكان صفحات المجتمع، مثل مواعيد الحافلات والأرقام. اضغط «{b}» لتكتب أول صفحة.",
    frm_pa: "تظهر الحيوانات الأليفة هنا بعد أن يضيفها السكان إلى منازلهم.",
    frm_su: "تظهر هنا المنازل المسجّلة في هذه الفعالية بمجرد تسجيل أول منزل.",
    frm_rq: "تظهر هنا الطلبات التي يرسلها السكان من التطبيق، مثل فعالية جديدة أو مكان للحجز.",
    frm_fb: "تظهر هنا الملاحظات التي يرسلها السكان من التطبيق بمجرد أن يرسل أحدهم ملاحظة.",
    frm_log: "تُسجَّل هنا الإجراءات التي ينفذها المشرفون في أدوات المنظّم. يظهر أولها بمجرد أن يُجري مشرف تغييراً.",
    frm_mk_rq: "تظهر هنا الإعلانات التي يبلّغ عنها الجيران لتراجعها.",
    frm_ca_prog: "تظهر هنا نقاط إطعام البرنامج. اضغط «{b}» لتضيف أول نقطة.",
    frm_ca_st_ro: "تظهر هنا نقاط إطعام البرنامج. يضيفها المنسّقون.",
    frm_ca_areas: "تجمع المناطق نقاط الإطعام، مثل قرية أو شارع. اكتب اسماً في الأسفل واضغط «{b}» لتضيف أول منطقة.",
    frm_ca_log: "تظهر هنا الزيارات والمشاهدات وزيارات الطبيب البيطري والحوادث. اضغط «{b}» لتسجّل أول نشاط.",
    frm_ca_rq: "تظهر هنا بلاغات السكان عن القطط ليتابعها البرنامج.",
    /* === end FRM-b === */
    /* === FRM-c (module intro) additions === */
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
