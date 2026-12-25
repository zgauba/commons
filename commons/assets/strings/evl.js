/* Strings pack: EVL (Events list: the kinds of events, Request an Event, past events folded; docs/plans/EVL-contract.md).
   EN in the first object, the AR twin in the second. A kind's name is the organizers' template name (tpl_<key>); the
   button is FBR's reason name (fbr_reason_event_request). */
Object.assign(JC_STRINGS.en, {
    evl_kinds: "Kinds of Events",
    /* one line per kind, said to residents (the organizers' tpl_<key>_help says how it is set up) */
    evl_kind_halloween: "Treats, which gate, and a switch for when you run out.",
    evl_kind_haq_al_laila: "Sweets & nuts or nut-free, which gate.",
    evl_kind_gathering: "Who's coming and how many.",
    evl_kind_market: "Stalls with numbered spots.",
    evl_kind_yard_sale: "What's on sale at each.",
    evl_kind_holiday_lights: "Each decorated home is a stop.",
    evl_past: "Past Events ({n})"
});
Object.assign(JC_STRINGS.ar, {
    evl_kinds: "أنواع الفعاليات",
    evl_kind_halloween: "الحلوى، والبوابة، ومفتاح لوقت نفاد الحلوى.",
    evl_kind_haq_al_laila: "حلويات ومكسرات أو خالٍ من المكسرات، البوابة.",
    evl_kind_gathering: "من سيحضر وكم عددهم.",
    evl_kind_market: "أكشاك بأرقام.",
    evl_kind_yard_sale: "ماذا يُعرض في كل منزل.",
    evl_kind_holiday_lights: "كل منزل مزيَّن محطة.",
    evl_past: "الفعاليات السابقة ({n})"
});
