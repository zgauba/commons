/* Strings pack: HV2 (Commons home v2) lane (docs/plans/PARALLEL-lanes.md). The lane adds its new keys here: EN in the
   first object, the AR twin in the second. A change to a key in another file goes in docs/plans/HV2-shared-changes.md. */
Object.assign(JC_STRINGS.en, {
    /* HV2b: the Cats volunteers' read-only Reports tab */
    hv2_rq_vol_help: "Stray cats residents have reported. A Cats coordinator follows up and closes each report.",
    /* HV2c: the Commons home: group headings */
    hv2_fy: "For You", hv2_explore: "Explore", hv2_explain: "What You Can Do Here",
    /* For You: kickers (one per kind of card) */
    hv2_k_missing: "Missing nearby", hv2_k_seen: "Seen out", hv2_k_todo: "Waiting for you", hv2_k_event: "Sign-ups open",
    hv2_k_booking: "Your next booking", hv2_k_return: "To return", hv2_k_overdue: "Overdue",
    /* For You: cards */
    hv2_missing_note: "Last seen: {x}", hv2_missing_n: "{n} missing pets", hv2_missing_n_m: "The latest: {x}",
    hv2_seen_1: "{n} was seen out", hv2_seen_n: "{n} of your pets were seen out",
    hv2_reports_1: "1 stray report waiting", hv2_reports_n: "{n} stray reports waiting", hv2_reports_oldest: "the oldest is from {t}",
    hv2_mk_ask_1: "A neighbour asked to borrow your {t}", hv2_mk_ask_n: "{n} borrow requests to answer",
    hv2_mk_ask_m: "Answer in Marketplace → My Listings",
    hv2_mk_look_1: "Your listing “{t}” needs a look", hv2_mk_look_n: "{n} listings need a look",
    hv2_mk_look_m: "Still available, or ended: see Marketplace → My Listings",
    hv2_mk_still_1: "Still lending your {t}?", hv2_mk_still_n: "{n} items: still lending them?",
    hv2_mk_still_m: "We ask every 6 months so the Borrow list stays real.",
    hv2_ret_1: "Return the {t} to {h}", hv2_ret_n: "Return {n} borrowed items", hv2_due: "Due {d}", hv2_was_due: "Was due {d}",
    hv2_event_t: "{t} · {d}", hv2_event_m: "{h} hasn't signed up yet.",
    hv2_event_n: "{n} events open for sign-up", hv2_event_n_m: "The next: {t}",
    hv2_booking_t: "{f} · {d}", hv2_booking_m: "{a}–{b}",
    /* For You: empty, loading, failure */
    hv2_fy_loading: "Loading your updates…",
    hv2_fy_empty_t: "Nothing needs you right now.",
    hv2_fy_empty_m: "Event sign-ups and other news for your home show up here.",
    /* LGL: built from the sections that are on: open_ (first) + then_ (the rest) + end; hv2_fy_empty_m when only Events is on */
    hv2_fy_open_events: "Event sign-ups", hv2_fy_open_bookings: "Your next booking", hv2_fy_open_pets: "Missing pets nearby",
    hv2_fy_open_todo: "Your to-dos", hv2_fy_open_listings: "Your listings",
    hv2_fy_then_bookings: "your next booking", hv2_fy_then_pets: "missing pets nearby", hv2_fy_then_todo: "your to-dos",
    hv2_fy_then_listings: "your listings", hv2_fy_then_other: "other news for your home",
    hv2_fy_sep: ", ", hv2_fy_and: " and ", hv2_fy_end: " show up here.",
    hv2_fy_empty_none: "News for your home shows up here.",
    hv2_fy_fail: "Couldn't load your updates.", hv2_fy_retry: "Try Again",
    /* Explore: each tile's fixed line (H2) */
    hv2_tile_events: "Community events, mapped", hv2_tile_bookings: "Book courts and pitches",
    hv2_tile_pets: "The neighbourhood pet directory", hv2_tile_cats: "Feeding, care and the cat register",
    hv2_tile_community: "Find a home in the community, get directions", hv2_tile_marketplace: "Buy, sell and give away",
    hv2_tile_borrow: "Borrow and lend among neighbours", hv2_tile_admin: "Run what your role looks after",
    /* What You Can Do Here: a bold lead, then the rest (H4; Marketplace and Borrow in the positive copy, H7) */
    hv2_x_events_b: "Sign your home up", hv2_x_events: "for community events, and see every home taking part on the map.",
    hv2_x_bookings_b: "Book a court or pitch", hv2_x_bookings: "in a few taps; your bookings stay in My Bookings.",
    hv2_x_pets_b: "Add your pet,", hv2_x_pets: "report a missing one, or tell a neighbour you've seen theirs.",
    hv2_x_cats_b: "Help the community cats:", hv2_x_cats: "report a stray, join a feeding round, see each cat's care.",
    hv2_x_community_b: "Find a home in the community", hv2_x_community: "and get directions, helpful contacts, and other community info.",
    hv2_x_marketplace_b: "Sell or give away things to neighbours,", hv2_x_marketplace: "and agree the price and pickup directly with each other.",
    hv2_x_borrow_b: "Lend things you don't use every day, or borrow a neighbour's:", hv2_x_borrow: "ask, collect, and return by the date you agree.",
    hv2_x_foot: "Make the bottom bar yours in", hv2_x_foot_link: "My Home → App"
});
Object.assign(JC_STRINGS.ar, {
    /* HV2b */
    hv2_rq_vol_help: "قطط ضالّة أبلغ عنها السكان. يتابع منسّق القطط كل بلاغ ويغلقه.",
    /* HV2c */
    hv2_fy: "يخصّك", hv2_explore: "استكشف", hv2_explain: "ماذا يمكنك أن تفعل هنا",
    hv2_k_missing: "مفقود بالقرب منك", hv2_k_seen: "شوهد خارجاً", hv2_k_todo: "بانتظارك", hv2_k_event: "التسجيل مفتوح",
    hv2_k_booking: "حجزك القادم", hv2_k_return: "للإعادة", hv2_k_overdue: "متأخر",
    hv2_missing_note: "شوهد آخر مرة: {x}", hv2_missing_n: "حيوانات مفقودة: {n}", hv2_missing_n_m: "الأحدث: {x}",
    hv2_seen_1: "شوهد {n} خارجاً", hv2_seen_n: "شوهد {n} من حيواناتك خارجاً",
    hv2_reports_1: "بلاغ واحد عن قطة ضالة بانتظارك", hv2_reports_n: "بلاغات عن قطط ضالة بانتظارك: {n}", hv2_reports_oldest: "أقدمها منذ {t}",
    hv2_mk_ask_1: "طلب جار استعارة {t}", hv2_mk_ask_n: "طلبات استعارة بانتظار ردّك: {n}",
    hv2_mk_ask_m: "ردّ في السوق ← إعلاناتي",
    hv2_mk_look_1: "إعلانك «{t}» يحتاج إلى نظرة", hv2_mk_look_n: "إعلانات تحتاج إلى نظرة: {n}",
    hv2_mk_look_m: "ما زال متاحاً، أو انتهى: راجع السوق ← إعلاناتي",
    hv2_mk_still_1: "هل ما زلت تعير {t}؟", hv2_mk_still_n: "أغراض: هل ما زلت تعيرها؟ {n}",
    hv2_mk_still_m: "نسأل كل 6 أشهر لتبقى قائمة الإعارة حقيقية.",
    hv2_ret_1: "أعِد {t} إلى {h}", hv2_ret_n: "أعِد الأغراض المستعارة: {n}", hv2_due: "موعده {d}", hv2_was_due: "كان موعده {d}",
    hv2_event_t: "{t} · {d}", hv2_event_m: "لم يسجّل {h} بعد.",
    hv2_event_n: "فعاليات مفتوحة للتسجيل: {n}", hv2_event_n_m: "الأقرب: {t}",
    hv2_booking_t: "{f} · {d}", hv2_booking_m: "{a}–{b}",
    hv2_fy_loading: "جارٍ تحميل ما يخصّك…",
    hv2_fy_empty_t: "لا شيء يحتاجك الآن.",
    hv2_fy_empty_m: "يظهر هنا فتح التسجيل في الفعاليات وكل جديد يخص منزلك.",
    hv2_fy_open_events: "تظهر هنا الفعاليات المفتوحة للتسجيل", hv2_fy_open_bookings: "يظهر هنا حجزك القادم",
    hv2_fy_open_pets: "تظهر هنا الحيوانات المفقودة بالقرب منك", hv2_fy_open_todo: "تظهر هنا مهامك", hv2_fy_open_listings: "تظهر هنا إعلاناتك",
    hv2_fy_then_bookings: "حجزك القادم", hv2_fy_then_pets: "الحيوانات المفقودة بالقرب منك", hv2_fy_then_todo: "مهامك",
    hv2_fy_then_listings: "إعلاناتك", hv2_fy_then_other: "كل جديد يخص منزلك",
    hv2_fy_sep: " و", hv2_fy_and: " و", hv2_fy_end: ".",
    hv2_fy_empty_none: "يظهر هنا كل جديد يخص منزلك.",
    hv2_fy_fail: "تعذّر تحميل ما يخصّك.", hv2_fy_retry: "حاول مجدداً",
    hv2_tile_events: "فعاليات المجتمع على الخريطة", hv2_tile_bookings: "احجز الملاعب",
    hv2_tile_pets: "دليل حيوانات الحي الأليفة", hv2_tile_cats: "الإطعام والرعاية وسجل القطط",
    hv2_tile_community: "اعثر على منزل في المجتمع واحصل على الاتجاهات", hv2_tile_marketplace: "بيع وشراء وإهداء",
    hv2_tile_borrow: "الإعارة والاستعارة بين الجيران", hv2_tile_admin: "أدِر ما يخص دورك",
    hv2_x_events_b: "سجّل منزلك", hv2_x_events: "في فعاليات المجتمع، وشاهد كل المنازل المشاركة على الخريطة.",
    hv2_x_bookings_b: "احجز ملعباً", hv2_x_bookings: "بضغطات قليلة؛ تبقى حجوزاتك في «حجوزاتي».",
    hv2_x_pets_b: "أضف حيوانك الأليف،", hv2_x_pets: "أو أبلغ عن حيوان مفقود، أو أخبر جارك أنك رأيت حيوانه.",
    hv2_x_cats_b: "ساعد قطط المجتمع:", hv2_x_cats: "أبلغ عن قطة ضالة، وشارك في جولات الإطعام، وتابع رعاية كل قطة.",
    hv2_x_community_b: "اعثر على منزل في المجتمع", hv2_x_community: "واحصل على الاتجاهات والأرقام المفيدة ومعلومات أخرى عن المجتمع.",
    hv2_x_marketplace_b: "بِع أغراضك أو أهدِها للجيران،", hv2_x_marketplace: "واتفقوا مباشرةً على السعر وموعد الاستلام.",
    hv2_x_borrow_b: "أعِر ما لا تستخدمه كل يوم، أو استعِر من جارك:", hv2_x_borrow: "اطلب، واستلم، وأعِده في الموعد الذي تتفقان عليه.",
    hv2_x_foot: "خصّص الشريط السفلي من", hv2_x_foot_link: "منزلي ← التطبيق"
});
