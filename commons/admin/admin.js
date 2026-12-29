/* admin/admin.js: boot: paint, language button, start-up (loaded last). Part of the admin.js split (ADS, 2026-12-18); plain script, loaded in order by index.html. */
/* ---------- boot ---------- */
function paint(){
  jcFooter("../");
  var name = jcCommunityName(cfg, state && state.me && state.me.community);
  jcLockup(cfg, state && state.me && state.me.community);
  el("langBtn").textContent = jcT("toggle_label");
  document.title = jcT("adm_title") + " — " + name;
  if (state && state.status === "member") jcTabBar("../", "admin", cfg);
}


el("langBtn").addEventListener("click", function(){
  jcSetLang(ar() ? "en" : "ar");
  paint();
  if (current === "editor") return drawQuestions();   /* never throw away the form */
  if (current === "accept") return acceptView(GRANT);   /* same link, other language */
  if (current === "invite") return inviteView();
  if (current === "court" && ctEd) { ctEd.draft = courtForm(); return show("court"); }   /* never throw away the form */
  if (current === "petadmin" && pv) return show("petadmin");   /* drafts live in pv as they're typed */
  if (current === "courtday" && cd) { cd.draft = cdDraft(); return show("courtday"); }   /* same day, same open form */
  if (current === "admins" && ad) return VIEWS.admins();   /* keeps a just-made invite link on screen */
  if (current === "names") { mnDraft = mnRead(); return VIEWS.names(); }   /* never throw away a half-typed name */
  /* keep what's half-done: the banner draft, an open note / spot, where the pin map was moved */
  var keep = Array.prototype.map.call(document.querySelectorAll("#bannerText, [data-form] [data-in]"), function(n){ return n.value; });
  var view = vmap ? { c: vmap.getCenter(), z: vmap.getZoom() } : null;
  if (current) show(current);
  Array.prototype.forEach.call(document.querySelectorAll("#bannerText, [data-form] [data-in]"), function(n, i){
    if (keep[i] != null) n.value = keep[i];
  });
  if (view && vmap) vmap.setView(view.c, view.z);
});

jcSetLang(jcLang());
paint();
jcHit("admin");
jcPageState().then(function(s){
  if (TO_CATS) return;                     /* on its way to the Cats page: no second redirect, nothing drawn */
  state = s;
  /* a grant link survives sign-in / joining in this tab's storage (EAL): the way back never carries the token */
  var back = "../admin/" + (OPEN_HEALTH ? "?open=health" : OPEN_HOUSEHOLDS ? "?open=households" : "");   /* NTF-c, NTF-d */
  if (s.status === "signed_out") { location.replace("../account/?next=" + encodeURIComponent(back)); return; }
  if (s.status === "not_member") { location.replace("../account/?view=join&next=" + encodeURIComponent(back)); return; }
  scopes = s.me.admin_scopes || [];
  adminEvents = s.me.admin_events || [];
  owner = !!s.me.is_owner;
  return jcAnon("jc_config_get", { p_community: s.me.community }).catch(function(){ return null; }).then(function(c){
    cfg = c;
    paint();
    if (GRANT) return acceptView(GRANT);
    if (INVITE) return inviteView();
    if (canEnter()) return loadHome();
    show("lock");
  });
}, function(e){
  el("view").innerHTML = msgBox();
  showErr(e.code || "UNKNOWN");
});
