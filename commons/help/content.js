/* Help site (HLP, docs/plans/HLP-contract.md): the page list and the words around the pages.
   TO ADD A PAGE: (1) one entry in JC_HELP.pages below, (2) a folder commons/help/<slug>/index.html (copy a sibling:
   only <body data-help data-root> changes), (3) its text in JC_HELP.text[slug] in a content-*.js file, EN and AR.
   `module`: the community module(s) the page is about (null = always shown). A page whose modules are all switched
   off in the community is hidden (help.js reads the anonymous jc_config_get once; if that fails everything shows).
   Text: **bold** is never typed by hand. {{key}} puts a button / screen name from the app's own dictionary in bold,
   in the reader's language, so the guide can't name a button the app doesn't have. A section heading `h` may use
   {{key}} too (plain, not bold), so a heading names the app's screen exactly as the app does. Optional `crumb`: a shorter page
   name for the breadcrumb (organizer pages). [[slug]] / [[slug#id]] link to a
   page by its title. A block is a string (paragraph), ["ul", [..]], ["ol", [..]], ["note", text] (key information, in a
   panel) or ["say", key] (a whole sentence from the app's dictionary, e.g. what a role can do, as plain text, not bold).
   A list item is a string, ["say", key], or [text, [sub, sub, ..]] for a bullet with sub-bullets (one level; help.js renders them as
   a nested .legul.legsub). Instructions are written as bullets (Zeeshan 2026-12-19): one action per bullet, details and
   conditions as sub-bullets, at most one short plain line before the list; never a paragraph with bold names in it. */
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
      related: "Related", back_home: "Back to Commons",
      off_title: "This section isn't switched on in your community", off_text: "Your community hasn't switched it on, so there is nothing to use yet. The other help topics are still here.",
      install_link: "Save Commons as an app", on_page: "On this page", crumbs: "You are here", install_crumb: "Install and notifications"
    },
    ar: {
      title: "المساعدة", lede: "كيف تستخدم كومنز، للسكان وللمنظّمين.",
      search: "ابحث في المساعدة", none: "لا توجد نتائج.", results: "النتائج",
      g_start: "ابدأ من هنا", g_sections: "أقسام كومنز", g_organizers: "المنظّمون",
      related: "مواضيع ذات صلة", back_home: "العودة إلى كومنز",
      off_title: "هذا القسم غير مفعّل في مجتمعك", off_text: "لم يفعّله مجتمعك بعد، فلا يوجد ما يمكن استخدامه الآن. مواضيع المساعدة الأخرى متاحة هنا.",
      install_link: "احفظ كومنز كتطبيق", on_page: "في هذه الصفحة", crumbs: "أنت هنا", install_crumb: "التثبيت والإشعارات"
    }
  }
};

/* The way back on every Help page, the index included (Zeeshan 2026-12-19: "help site needs a back button or breadcrumbs";
   2026-12-20: "The help page should have an arrow to go back"). It goes up one level (href). Help opens in its own tab
   from the app (Zeeshan 2026-12-21), so the app screen stays as it was in its own tab.
   Shared by help.js and install/page.js (both load this file; nav.js isn't loaded on Help pages).
   jcHelpBack: the app's own top-bar back arrow (same markup and .back class as nav.js jcBack, mirrored in Arabic by
   app.css). jcHelpCrumbs: "Help › Organizers › Run an event"; parts = [[label, href], …], the last one is this page. */
function jcHelpBack(href){
  var bar = document.querySelector(".topbar");
  if (!bar) return;
  var b = document.getElementById("jcBackBtn");
  if (!b) {
    b = document.createElement("a");
    b.id = "jcBackBtn";
    b.className = "back";
    b.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
      '<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    bar.insertBefore(b, bar.firstChild);
  }
  b.href = href;
  b.dataset.key = "back";              /* as nav.js jcBack sets it (review L2), so jcNav can relabel it */
  b.setAttribute("aria-label", jcT("back"));
}
function jcHelpCrumbs(parts){
  var U = JC_HELP.ui[jcLang() === "ar" ? "ar" : "en"];
  return '<nav class="hlpcrumbs" id="crumbs" aria-label="' + esc(U.crumbs) + '"><ol>' + parts.map(function(p, i){
    var last = i === parts.length - 1;
    return "<li>" + (last ? '<span aria-current="page">' + esc(p[0]) + "</span>" : '<a href="' + esc(p[1]) + '">' + esc(p[0]) + "</a>") + "</li>";
  }).join("") + "</ol></nav>";
}

/* the pinned top bar's and breadcrumb's heights (help.css), so the breadcrumb sits right under the bar and in-page jumps
   and keyboard focus stop below both. Called after every draw (a language switch can wrap the breadcrumb to two lines)
   by help.js and install/page.js; also re-measured on resize and when fonts finish loading. */
function jcHelpPin(){
  var root = document.documentElement.style, bar = document.querySelector(".topbar"), crumbs = document.getElementById("crumbs");
  if (bar) root.setProperty("--hlp-bar-h", bar.offsetHeight + "px");
  if (crumbs) root.setProperty("--hlp-crumbs-h", crumbs.offsetHeight + 8 + "px");
}
if (typeof window !== "undefined") {              /* (a spec reads this file in node for the page list) */
  window.addEventListener("resize", jcHelpPin);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(jcHelpPin);
}
