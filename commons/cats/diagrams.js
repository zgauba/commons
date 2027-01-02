/* Diagrams for the "Commons How To" pages in Protocols (HTD, Zeeshan 2027-01-02). A page's text holds a line of its own,
   [[diagram:records]] (or log, tnvr, merge); jcRich (assets/rich.js) asks jcDiagram for it. Coordinators can move or delete
   the line like any other. Words are ours (strings, ca_dg_), never the page's, so nothing typed gets into the markup.
   Where the app has its own word for something (a log type, a TNVR stage), the diagram uses that string. */
var DG_DOWN = '<svg class="dgdown" width="16" height="20" viewBox="0 0 16 20" aria-hidden="true" focusable="false"><path d="M8 1v16M2 12l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
var DG_GO = '<svg class="dggo" width="20" height="16" viewBox="0 0 20 16" aria-hidden="true" focusable="false"><path d="M1 8h16M12 2l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function dgT(key){ return esc(jcT(key)); }
/* a name and its small line; code: a sample number, kept in one piece in Arabic */
function dgName(key, small, code){
  return '<b>' + dgT(key) + (code ? ' <bdi dir="ltr">' + code + '</bdi>' : '') + '</b>' + (small ? '<small>' + dgT(small) + '</small>' : '');
}
function dgThen(key){ return '<p class="dgthen">' + DG_DOWN + '<span>' + dgT(key) + '</span></p>'; }
function dgPair(a, b){ return '<div class="dgpair"><div>' + a + '</div><div>' + b + '</div></div>'; }
function dgList(keys){ return '<ul>' + keys.map(function(k){ return '<li>' + dgT(k) + '</li>'; }).join("") + '</ul>'; }

var DIAGRAMS = {
  records: function(){
    return '<div class="dgbox">' + dgName("ca_area", "ca_dg_area") +
        '<div class="dgbox in">' + dgName("ca_v_station", "ca_dg_station", "S-001") +
          '<div class="dgpair cats"><div>' + dgName("ca_dg_cat", "ca_dg_usual", "C-001") + '</div><div>' + dgName("ca_dg_cat", "ca_dg_usual", "C-002") + '</div></div>' +
        '</div></div>' +
      dgThen("ca_dg_log_it") +
      '<ul class="dgbox dgrows">' + [["ca_l_visit", "ca_dg_visit"], ["ca_l_sighting", "ca_dg_one"], ["ca_l_incident", "ca_dg_one"], ["ca_l_vet", "ca_dg_vet"]].map(function(r){
        return '<li><b>' + dgT(r[0]) + '</b><small>' + dgT(r[1]) + '</small></li>';
      }).join("") + '</ul>' +
      dgThen("ca_dg_joins") +
      '<div class="dgbox keep">' + dgName("ca_dg_page", "", "C-001") + dgPair(dgName("ca_dg_now", "ca_dg_now_is"), dgName("ca_l_history", "ca_dg_history_is")) + '</div>';
  },
  log: function(){
    return '<ul class="dgask">' + [["ca_dg_if_fed", "ca_l_visit"], ["ca_dg_if_saw", "ca_l_sighting"], ["ca_dg_if_hit", "ca_l_incident"], ["ca_dg_if_vet", "ca_l_vet", "ca_dg_coord"], ["ca_dg_if_res", "ca_rp_cta"]].map(function(r){
      return '<li><span>' + dgT(r[0]) + '</span>' + DG_GO + '<span class="dgans">' + dgName(r[1], r[2]) + '</span></li>';
    }).join("") + '</ul>';
  },
  tnvr: function(){
    return '<ol class="dgsteps">' + ["needed", "booked", "captured", "clinic", "returned"].map(function(k){
      return '<li><div>' + dgName("ca_tnvr_" + k, "ca_dg_t_" + k) + '</div></li>';
    }).join("") + '</ol>';
  },
  merge: function(){
    return '<div class="dgbox">' + dgName("ca_dg_other", "ca_dg_other_do") + '</div>' + dgThen("ca_dg_into") +
      '<div class="dgbox keep">' + dgName("ca_dg_kept") +
        dgPair('<b class="yes">' + dgT("ca_dg_comes") + '</b>' + dgList(["ca_photos", "ca_l_history"]),
               '<b class="no">' + dgT("ca_dg_check") + '</b>' + dgList(["ca_f_status", "ca_ster_h", "ca_f_chip"])) + '</div>';
  }
};
/* the diagram with this name, or "" when there is none: jcRich then shows the line as it was typed */
function jcDiagram(name){
  if (!Object.prototype.hasOwnProperty.call(DIAGRAMS, name)) return "";
  return '<figure class="dgm" data-diagram="' + name + '" dir="' + (jcIsAr() ? "rtl" : "ltr") + '"><figcaption>' + dgT("ca_dg_h_" + name) + '</figcaption>' + DIAGRAMS[name]() + '</figure>';
}
