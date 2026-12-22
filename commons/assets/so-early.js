/* HDS2 (docs/plans/HDS2-contract.md): runs in <head>, before the first paint. No stored session (the same test as
   landing.js hasStoredSession) → this visitor is signed out, so home.css draws the stacked hero from the first paint
   instead of the HDR-b header until landing.js shows the picker. Reads key names only; writes nothing. */
(function(){
  try {
    for (var i = 0; i < localStorage.length; i++) {
      if (/-auth-token$/.test(localStorage.key(i) || "")) return;
    }
  } catch(e){ return; }
  document.documentElement.classList.add("jc-so");
})();
