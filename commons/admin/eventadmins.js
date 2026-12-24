/* admin/eventadmins.js: event admins panel. Part of the admin.js split (ADS, 2026-12-18); plain script, loaded in order by index.html. */
/* ---------- event admins (T5.2 PR B; community admin only — the server enforces it) ---------- */
function adminsPanel(e){
  if (!adminsData) return '<div class="adminsbox"><p class="help">' + esc(jcT("working")) + '</p></div>';
  var rows = adminsData.admins.map(function(a){
    var home = a.number ? jcHomeLabel(a) : "";
    return '<li><span><b dir="auto">' + esc(a.name) + '</b>' +
      (a.email_masked && a.email_masked !== a.name ? '<small class="adEmail" dir="ltr">' + esc(a.email_masked) + '</small>' : '') +   /* ME */
      (home ? '<small>' + esc(home) + '</small>' : '') + '</span>' +
      '<button class="mini danger" type="button" data-unadmin="' + esc(a.user_id) + '" data-name="' + esc(a.name) + '">' +
      esc(jcT("adm_admins_remove")) + '</button></li>';
  }).concat(adminsData.links.map(function(l){
    return '<li><span><small>' + esc(jcFmt("adm_admins_pending", { d: fmtDate(l.expires_at) })) + '</small></span>' +
      '<button class="mini" type="button" data-unlink="' + esc(l.id) + '">' + esc(jcT("adm_admins_cancel_link")) + '</button></li>';
  }));
  return '<div class="adminsbox"><b>' + esc(jcT("adm_admins_title")) + '</b>' +
    (rows.length ? '<ul class="adminlist">' + rows.join("") + '</ul>' : jcEmptyHtml("adminsNone", "frm_admins", { b: "adm_admins_link" })) +
    (newLink && newLink.event === e.id
      ? '<div class="codebox" role="status"><span>' + esc(jcT("adm_admins_link_help")) + '</span>' +
        '<b class="linkbox" id="newLink">' + esc(newLink.url) + '</b>' +
        '<button class="btn ghost small" type="button" id="copyLink">' + esc(jcT("adm_copy")) + '</button>' +
        (navigator.share ? '<button class="btn ghost small" type="button" id="shareLink">' + esc(jcT("mh_share")) + '</button>' : '') +
        '<button class="btn small" type="button" id="doneLink">' + esc(jcT("adm_done")) + '</button>' +
        '</div>'
      : '<button class="btn small" type="button" id="makeLink">' + esc(jcT("adm_admins_link")) + '</button>') +
    '</div>';
}

function toggleAdmins(id){
  closing = null;
  if (admining === id) { admining = null; adminsData = null; return show("home"); }
  admining = id; adminsData = null; show("home");
  rpc("jc_event_admins_list", { p_event: id }).then(function(d){
    if (admining !== id) return;
    adminsData = d; show("home");
  }, fail);
}

function wireAdmins(){
  if (!admining) return;
  var keepLink = newLink;
  var id = admining;                       /* results belong to the panel they were asked from */
  function draw(link){ if (admining !== id) return; current = "home"; newLink = link; VIEWS.home(); }
  on("makeLink", function(){
    busy("makeLink", true);
    rpc("jc_event_admin_link_create", { p_event: id }).then(function(r){
      /* drawn once; the next show() drops it — and shown even if the list refresh fails,
         because the token can never be shown again */
      var link = { event: id, url: location.origin + location.pathname + "#eventadmin=" + encodeURIComponent(r.token), sent: false };
      return rpc("jc_event_admins_list", { p_event: id }).then(function(d){
        if (admining === id) adminsData = d;
        draw(link);
      }, function(){ draw(link); });
    }, function(err){ busy("makeLink", false); fail(err); });
  });
  on("copyLink", function(){
    (navigator.clipboard ? navigator.clipboard.writeText(keepLink.url) : Promise.reject())
      .then(function(){ el("copyLink").textContent = jcT("adm_copied"); keepLink.sent = true; },
            function(){ showErr("COPY_FAILED"); });
  });
  on("shareLink", function(){ navigator.share({ url: keepLink.url }).then(function(){ keepLink.sent = true; }, function(){}); });
  on("doneLink", function(){
    if (!keepLink.sent && !window.confirm(jcT("adm_done_confirm"))) return;
    draw(null);
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-unadmin], [data-unlink]"), function(b){
    b.addEventListener("click", function(){
      if (b.dataset.unadmin && !window.confirm(jcFmt("adm_admins_remove_confirm", { n: b.dataset.name }))) return;
      b.disabled = true;
      rpc("jc_event_admin_revoke", { p_event: id, p_user: b.dataset.unadmin || null, p_link: b.dataset.unlink || null })
        .then(function(d){ if (admining !== id) return; adminsData = d; show("home"); showOk(jcT("adm_admins_removed")); },
              function(err){ b.disabled = false; fail(err); });
    });
  });
}

