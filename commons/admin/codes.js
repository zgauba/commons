/* admin/codes.js: the codes panel (rotate a code, the new code shows once). Part of the admin.js split (ADS, 2026-12-18); plain script, loaded in order by index.html. */
/* the codes: rotate one, and the new code shows here once */
function admCodesHtml(){
  return '<div class="panel"><p class="help">' + esc(jcT("adm_codes_help")) + '</p>' +
    ["join", "community"].map(function(s){   /* RE-1: the shared events code is retired (AG-1 roles instead) */
      return '<div class="coderow"><span>' + esc(jcT("adm_code_" + s)) + '</span>' +
        '<button class="btn ghost" type="button" data-rotate="' + s + '">' + esc(jcT("adm_rotate")) + '</button></div>' +
        (newCode && newCode.scope === s
          ? '<div class="codebox" role="status"><span>' + esc(jcFmt("adm_new_code", { s: jcT("adm_code_" + s) })) + '</span>' +
            '<b id="newCode">' + esc(newCode.code) + '</b>' +
            '<button class="btn ghost" type="button" id="copyCode">' + esc(jcT("adm_copy")) + '</button></div>' : '');
    }).join("") + '</div>';
}

