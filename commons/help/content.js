/* Help site (HLP, docs/plans/HLP-contract.md): the page list and the words around the pages.
   TO ADD A PAGE: (1) one entry in JC_HELP.pages below, (2) a folder commons/help/<slug>/index.html (copy a sibling:
   only <body data-help data-root> changes), (3) its text in JC_HELP.text[slug] in a content-*.js file, EN and AR.
   `module`: the community module(s) the page is about (null = always shown). A page whose modules are all switched
   off in the community is hidden (help.js reads the anonymous jc_config_get once; if that fails everything shows).
   Text: **bold** is never typed by hand. {{key}} puts a button / screen name from the app's own dictionary in bold,
   in the reader's language, so the guide can't name a button the app doesn't have. [[slug]] / [[slug#id]] link to a
   page by its title. A block is a string (paragraph), ["ul", [..]], ["ol", [..]] or ["note", text]. */
var JC_HELP = {
  pages: [
    /* group: start | sections | organizers */
    { slug: "install",             group: "start",      module: null, external: true },
    { slug: "getting-started",     group: "start",      module: null },
    { slug: "home",                group: "start",      module: null },
    { slug: "notifications",       group: "start",      module: null },
    { slug: "privacy",             group: "start",      module: null },
    { slug: "events",              group: "sections",   module: ["events"] },
    { slug: "bookings",            group: "sections",   module: ["bookings"] },
    { slug: "pets",                group: "sections",   module: ["pets"] },
    { slug: "cats",                group: "sections",   module: ["cats"] },
    { slug: "community",           group: "sections",   module: ["community"] },
    { slug: "marketplace",         group: "sections",   module: ["marketplace", "borrow"] },
    { slug: "organizers",          group: "organizers", module: null },
    { slug: "organizers/events",   group: "organizers", module: null },
    { slug: "organizers/community", group: "organizers", module: null }
  ],
  text: {},
  ui: {
    en: {
      title: "Help", lede: "How to use Commons, for residents and for organizers.",
      search: "Search the help", none: "Nothing matches.", results: "Results",
      g_start: "Start here", g_sections: "Sections of Commons", g_organizers: "Organizers",
      related: "Related", all_help: "All help topics", back_home: "Back to Commons",
      applies: "This section applies when your community has {m} switched on.",
      off_title: "This section isn't switched on in your community", off_text: "Your community hasn't switched it on, so there is nothing to use yet. The other help topics are still here.",
      install_link: "Save Commons as an app", on_page: "On this page",
      pic_iphone: "Drawing of the iPhone Safari steps: the Share button, then the Add to Home Screen row, highlighted.",
      pic_android: "Drawing of the Chrome steps on Android: the ⋮ menu button, then the Add to Home screen row, highlighted.",
      pic_samsung: "Drawing of the Samsung Internet steps: the ☰ menu button, then Add page to, then Home screen, highlighted.",
      pic_note: "A drawing of the steps, not a screenshot: your browser may look a little different.",
      pic_share: "Share", pic_a2hs_ios: "Add to Home Screen", pic_a2hs_android: "Add to Home screen", pic_install_app: "Install app", pic_add_to: "Add page to", pic_home: "Home screen"
    },
    ar: {
      title: "المساعدة", lede: "كيف تستخدم كومنز، للسكان وللمنظّمين.",
      search: "ابحث في المساعدة", none: "لا توجد نتائج.", results: "النتائج",
      g_start: "ابدأ من هنا", g_sections: "أقسام كومنز", g_organizers: "المنظّمون",
      related: "مواضيع ذات صلة", all_help: "كل مواضيع المساعدة", back_home: "العودة إلى كومنز",
      applies: "ينطبق هذا القسم عندما يكون {m} مفعّلاً في مجتمعك.",
      off_title: "هذا القسم غير مفعّل في مجتمعك", off_text: "لم يفعّله مجتمعك بعد، فلا يوجد ما يمكن استخدامه الآن. مواضيع المساعدة الأخرى متاحة هنا.",
      install_link: "احفظ كومنز كتطبيق", on_page: "في هذه الصفحة",
      pic_iphone: "رسم لخطوات سفاري على الآيفون: زر المشاركة ثم صف إضافة إلى الشاشة الرئيسية، مميّزان.",
      pic_android: "رسم لخطوات كروم على أندرويد: زر القائمة ⋮ ثم صف إضافة إلى الشاشة الرئيسية، مميّزان.",
      pic_samsung: "رسم لخطوات متصفح سامسونج: زر القائمة ☰ ثم إضافة الصفحة إلى ثم الشاشة الرئيسية، مميّزة.",
      pic_note: "رسم توضيحي للخطوات وليس لقطة شاشة: قد يبدو متصفحك مختلفاً قليلاً.",
      pic_share: "مشاركة", pic_a2hs_ios: "إضافة إلى الشاشة الرئيسية", pic_a2hs_android: "إضافة إلى الشاشة الرئيسية", pic_install_app: "تثبيت التطبيق", pic_add_to: "إضافة الصفحة إلى", pic_home: "الشاشة الرئيسية"
    }
  }
};
