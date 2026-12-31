/* Marketplace page — Borrow (MK-d): a lending library between residents. Plan docs/plans/MK-plan.md (D1–D7, A3–A5,
   C1); contract docs/plans/MK-d-contract.md. Loaded before marketplace.js; uses its globals (state, cfg, listing,
   forMe, mkBusy, mkWrite, draw, loadListing, backToList, afterMine…) at call time only.
   Server: jc_market_get (`lent`; the lender's `requests` and `loan`; anyone else's `my_request`), jc_market_lending_set,
   _borrow_request, _borrow_withdraw, _request_seen, _loan_decide, _loan_lent, _loan_return_by, _loan_returned, and
   jc_market_for_me (`borrow`: borrowed, to_answer, still_lending, lapsed_requests — the "needs a look" cards;
   `borrowing`: out, waiting — My Borrowed).
   PRIVACY — the borrower's home reaches the lender only (the server sends it nowhere else) and is shown as a home label,
   never a name; "I'm Borrowing This" opens its disclosure first and sends nothing until Send Request (contract row 5);
   no WhatsApp button while an item is Lent (the server sends no number then, A5); the return-by is the lender's and
   the borrower's only. */

/* the item page's open panel: { kind: "ask", loan } | { kind: "confirm", loan } | { kind: "lent" } | { kind: "date", loan };
   date: the return-by typed so far ("" = none) */
var bAct = null;

function bStatusText(c){ if (c.off_board === true && c.lent !== true) return jcT("mk_b_off_st"); return jcT(c.lent === true ? "mk_b_lent" : "mk_b_available"); }
/* the label where a price would stand. My own item: none when it is closed, and no "Available" when its state line (or its
   page's notice) says it is hidden or paused; out with a neighbour is always said */
function bLabelHtml(c, owner){
  var out = c.lent === true || hObj(c.loan);
  if (c.mine === true && ((c.state && c.state !== "open") || (!out && (c.hidden === true || c.lending_lapsed === true || c.paused === true)))) return '';
  var h = owner && hObj(c.loan) && homeLabel(c.loan.home);
  if (h) return labelHtml(jcFmt("mk_b_lent_to", { h: h }));
  return labelHtml(bStatusText(c), out || c.off_board === true ? "" : "good");
}
function bDay(d){ return jcIsDate(d) ? jcDayText(d) : ""; }
function bHome(h){ return homeLabel(h) || jcT("mk_b_someone"); }
function bOff(){ return mkBusy ? ' disabled' : ''; }
function bOk(x, key){ return hObj(x) && typeof x[key] === "string" && UUID.test(x[key]); }
function bList(area, key){
  var a = hObj(forMe) && hObj(forMe[area]) ? forMe[area][key] : null;
  return Array.isArray(a) ? a.filter(function(x){ return bOk(x, "listing"); }) : [];
}

/* Mine's card line for one of my Borrow items */
function bStateLineHtml(c){
  if (c.hidden === true) return jcMetaHtml(jcT("mk_st_hidden"), "state seenout");
  if (c.lending_lapsed === true) return jcMetaHtml(jcT("mk_st_lending_lapsed"), "state seenout");
  if (c.paused === true) return jcMetaHtml(jcT("mk_st_paused"), "state");
  if (c.lent === true || hObj(c.loan)) return "";    /* the label says Lent, and to whom */
  return jcMetaHtml(freshText(c), "fresh");          /* the label says Available */
}

/* ---------- an item's page: a neighbour ---------- */
function bVisitorHtml(l){
  var h = bHome(l.home), r = hObj(l.my_request) ? l.my_request : null, st = r && r.state, b = '';
  if (st === "active") {
    return '<div class="notice" id="mkBOut"><b>' + esc(jcT("mk_b_you_have")) + '</b><p class="help" dir="auto">' +
      esc(bDay(r.return_by) ? jcFmt("mk_b_return_by", { h: h, d: bDay(r.return_by) }) : jcFmt("mk_b_return_when", { h: h })) + '</p></div>';
  }
  /* NTF-b2: opened from an answer, but off the board: a new request would be refused; one still waiting can be withdrawn */
  if (l.off_board === true && st !== "requested") return '<p class="notice" id="mkBOff">' + esc(jcT("mk_b_off")) + '</p>';
  if (l.lent === true) return '<p class="notice" id="mkBLentNow">' + esc(jcT("mk_b_lent_now")) + '</p>';
  b += contactHtml(l, jcFmt("mk_b_contact", { h: h }));   /* D6 (positive copy) */
  if (st === "requested") {
    return b + '<div class="notice" id="mkBWaiting"><b dir="auto">' + esc(jcFmt("mk_b_waiting", { h: h })) + '</b>' +
      '<p class="help">' + esc(jcFmt("mk_b_waiting_help", { h: h })) + '</p>' +
      '<div class="acts"><button class="btn ghost" type="button" id="mkBWithdraw"' + bOff() + '>' + esc(jcT("mk_b_withdraw")) + '</button></div></div>';
  }
  if (st === "declined") return b + '<p class="help" id="mkBDeclined">' + esc(jcFmt("mk_b_declined", { h: h })) + '</p>';
  if (st === "lapsed") b += '<p class="help" id="mkBLapsed">' + esc(jcFmt("mk_b_lapsed", { h: h })) + '</p>';
  /* lost out to another neighbour: said plainly, and they can ask again at once (Zeeshan 2026-12-15, "No wait") */
  if (st === "lent_elsewhere") b += '<p class="help" id="mkBElsewhere">' + esc(jcFmt("mk_b_elsewhere", { h: h })) + '</p>';
  if (!(bAct && bAct.kind === "ask")) {
    return b + '<p class="help" id="mkBAskHelp">' + esc(jcFmt("mk_b_ask_help", { h: h })) + '</p>' +
      '<div class="acts"><button class="btn ghost" type="button" id="mkBAsk">' + esc(jcT("mk_b_ask")) + '</button></div>';
  }
  /* the disclosure first; nothing is sent until Send Request */
  return b + '<div class="panel" id="mkBAskForm"><b>' + esc(jcT("mk_b_ask")) + '</b>' +
    '<p class="help" id="mkBAskWho">' + esc(jcFmt("mk_b_ask_who", { h: h })) + '</p>' +
    '<div class="acts"><button class="btn" type="button" id="mkBAskGo"' + bOff() + '>' + esc(jcT("mk_b_ask_go")) + '</button>' +
    '<button class="btn ghost" type="button" id="mkBAskKeep">' + esc(jcT("ct_cancel")) + '</button></div></div>';
}

/* ---------- an item's page: the lender ---------- */
function bDateHtml(goId, goText, help){
  var t = jcTzToday(cfg);
  return '<label>' + esc(jcT("mk_b_return_in")) + '<input type="date" id="mkBDate" min="' + t + '" max="' + jcDateAdd(t, 90) + '" aria-describedby="mkBDateHelp"></label>' +
    '<p class="help" id="mkBDateHelp">' + esc(help) + '</p>' +
    '<div class="acts"><button class="btn" type="button" id="' + goId + '"' + bOff() + '>' + esc(goText) + '</button>' +
    '<button class="btn ghost" type="button" id="mkBDateKeep">' + esc(jcT("ct_cancel")) + '</button></div>';
}
function bReqHtml(r){
  var h = bHome(r.home), open = bAct && bAct.kind === "confirm" && bAct.loan === r.id;
  return '<div class="panel" id="mkBReq-' + esc(r.id) + '"><b dir="auto">' + esc(jcFmt("mk_b_request", { h: h })) + '</b>' +
    (r.requested_at && jcAgo(r.requested_at) ? '<p class="help">' + esc(jcAgo(r.requested_at)) + '</p>' : '') +
    (open ? '<p class="help">' + esc(jcFmt("mk_b_confirm_help", { h: h })) + '</p>' + bDateHtml("mkBConfirmGo", jcT("mk_b_confirm_go"), jcFmt("mk_b_return_help", { h: h }))
          : '<div class="acts"><button class="btn" type="button" data-bconfirm="' + esc(r.id) + '"' + bOff() + '>' + esc(jcT("mk_b_confirm")) + '</button>' +
            '<button class="btn ghost" type="button" data-bdecline="' + esc(r.id) + '"' + bOff() + '>' + esc(jcT("mk_b_decline")) + '</button></div>') + '</div>';
}
function bOwnerHtml(l){
  if (l.state && l.state !== "open") return '';
  var loan = hObj(l.loan) && UUID.test(String(l.loan.id)) ? l.loan : null;
  var reqs = Array.isArray(l.requests) ? l.requests.filter(function(r){ return bOk(r, "id"); }) : [];
  /* requests first (they need an answer), then the item's own state and actions */
  var b = !loan && reqs.length ? '<h2 class="group">' + esc(jcT("mk_b_requests")) + '</h2><div class="jcstack" id="mkBReqs">' + reqs.map(bReqHtml).join("") + '</div>' : '';
  b += '<h2 class="group">' + esc(jcT("mk_b_yours")) + '</h2>';
  if (l.lending_due === true || l.lending_lapsed === true) {
    b += '<div class="notice warn" id="mkBStillBox"><b dir="auto">' + esc(jcFmt("mk_b_still_q", { t: l.title })) + '</b>' +
      (l.lending_lapsed === true ? '<p class="help">' + esc(jcT("mk_b_still_lapsed")) + '</p>' : '') +
      '<div class="acts"><button class="btn" type="button" id="mkBStill"' + bOff() + '>' + esc(jcT("mk_b_still")) + '</button></div></div>';
  } else if (l.paused === true) {
    b += '<div class="notice" id="mkBPaused"><p>' + esc(jcT("mk_b_paused")) + '</p>' +
      '<div class="acts"><button class="btn" type="button" id="mkBResume"' + bOff() + '>' + esc(jcT("mk_b_resume")) + '</button></div></div>';
  }
  if (loan) {
    var h = homeLabel(loan.home), dating = bAct && bAct.kind === "date";
    b += '<div class="notice" id="mkBLoan"><b dir="auto">' + esc(h ? jcFmt("mk_b_lent_to", { h: h }) : jcT("mk_b_lent")) + '</b>' +
      '<p class="help" id="mkBDue">' + esc(bDay(loan.return_by) ? jcFmt("mk_b_due", { d: bDay(loan.return_by) }) : jcT("mk_b_due_none")) + '</p>' +
      (dating ? bDateHtml("mkBDateGo", jcT("mk_b_date_save"), h ? jcFmt("mk_b_return_help", { h: h }) : jcT("mk_b_lent_help"))
              : '<div class="acts"><button class="btn" type="button" id="mkBReturned"' + bOff() + '>' + esc(jcT("mk_b_returned")) + '</button>' +
                '<button class="btn ghost" type="button" id="mkBChangeDate"' + bOff() + '>' + esc(jcT("mk_b_change_date")) + '</button></div>') + '</div>';
  } else if (bAct && bAct.kind === "lent") {
    b += '<div class="panel" id="mkBLentForm"><b>' + esc(jcT("mk_b_mark_lent")) + '</b>' + bDateHtml("mkBLentGo", jcT("mk_b_mark_lent"), jcT("mk_b_lent_help")) + '</div>';
  }
  return b + '<div class="acts" id="mkOwner">' +
    (!loan && !(bAct && bAct.kind === "lent") && l.paused !== true ? '<button class="btn ghost" type="button" id="mkBLent"' + bOff() + '>' + esc(jcT("mk_b_mark_lent")) + '</button>' : '') +
    '<button class="btn ghost" type="button" id="mkEdit">' + esc(jcT("mk_edit")) + '</button>' +
    (!loan && l.paused !== true && l.lending_lapsed !== true ? '<button class="btn ghost" type="button" id="mkBPause"' + bOff() + '>' + esc(jcT("mk_b_pause")) + '</button>' : '') +
    '<button class="btn ghost danger" type="button" id="mkMarkClosed"' + bOff() + '>' + esc(jcT("mk_mark_closed")) + '</button></div>';
}

/* the typed return-by: "" → none; else a date from today to +90 in the community's calendar (the server checks too) */
function bDateValue(){
  var v = ((el("mkBDate") && el("mkBDate").value) || "").trim();
  if (!v) return { ok: true, date: null };
  var t = jcTzToday(cfg);
  return jcIsDate(v) && v >= t && v <= jcDateAdd(t, 90) ? { ok: true, date: v } : { ok: false };
}
function wireBorrowListing(l){
  function after(d, okText){
    bAct = null;
    if (isCard(d)) { listing = d; draw(); showOk(okText); }
    else loadListing(l.id, function(){ showOk(okText); });
  }
  /* refused because things moved on (someone else confirmed, the request lapsed…): read it again, then say why */
  function stale(code){
    if (code === "NOT_FOUND") { backToList("NOT_FOUND"); return true; }
    if (["ALREADY_LENT", "NOT_WAITING", "NOT_AVAILABLE", "NOT_LENT", "LENT", "NOT_OPEN", "DECLINED_RECENTLY"].indexOf(code) >= 0) {
      bAct = null; loadListing(l.id, function(){ mkMsg(code); }); return true;
    }
    return false;
  }
  var di = el("mkBDate");
  if (di) { di.value = (bAct && bAct.date) || ""; di.addEventListener("input", function(){ if (bAct) bAct.date = di.value; }); }
  on("mkBDateKeep", function(){ bAct = null; draw(); });
  /* a neighbour */
  on("mkBAsk", function(){ bAct = { kind: "ask", loan: newId() }; draw(); var g = el("mkBAskGo"); if (g) g.focus(); });
  on("mkBAskKeep", function(){ bAct = null; draw(); var b = el("mkBAsk"); if (b) b.focus(); });
  on("mkBAskGo", function(){
    var loan = bAct && bAct.loan;
    if (!loan) return;
    mkWrite(el("mkBAskGo"), function(){ return rpc("jc_market_borrow_request", { p_id: l.id, p_loan_id: loan }); },
      function(d){ after(d, jcFmt("mk_b_asked", { h: bHome(l.home) })); }, stale);
  });
  on("mkBWithdraw", function(){
    var r = l.my_request;
    mkWrite(el("mkBWithdraw"), function(){ return rpc("jc_market_borrow_withdraw", { p_loan_id: r.id }); },
      function(){ after(null, jcT("mk_b_withdrawn")); }, stale);
  });
  /* the lender */
  each("[data-bconfirm]", function(b){ if (mkBusy) return; bAct = { kind: "confirm", loan: b.dataset.bconfirm, date: "" }; draw(); var d = el("mkBDate"); if (d) d.focus(); });
  each("[data-bdecline]", function(b){
    var id = b.dataset.bdecline, r = (l.requests || []).filter(function(x){ return hObj(x) && x.id === id; })[0];
    if (!r || !window.confirm(jcFmt("mk_b_decline_q", { h: bHome(r.home) }))) return;
    mkWrite(b, function(){ return rpc("jc_market_loan_decide", { p_loan_id: id, p_confirm: false, p_return_by: null }); },
      function(d){ after(d, jcT("mk_b_declined_done")); }, stale);
  });
  on("mkBConfirmGo", function(){
    var a = bAct, v = bDateValue(), r = (l.requests || []).filter(function(x){ return hObj(x) && x.id === a.loan; })[0];
    if (!v.ok) { mkMsg("BAD_RETURN_BY"); el("mkBDate").focus(); return; }
    mkWrite(el("mkBConfirmGo"), function(){ return rpc("jc_market_loan_decide", { p_loan_id: a.loan, p_confirm: true, p_return_by: v.date }); },
      function(d){ after(d, jcFmt("mk_b_confirmed", { t: l.title, h: bHome(r && r.home) })); }, stale);
  });
  on("mkBLent", function(){ if (mkBusy) return; bAct = { kind: "lent", date: "" }; draw(); var d = el("mkBDate"); if (d) d.focus(); });
  on("mkBLentGo", function(){
    var v = bDateValue();
    if (!v.ok) { mkMsg("BAD_RETURN_BY"); el("mkBDate").focus(); return; }
    mkWrite(el("mkBLentGo"), function(){ return rpc("jc_market_loan_lent", { p_id: l.id, p_return_by: v.date }); },
      function(d){ after(d, jcFmt("mk_b_lent_done", { t: l.title })); }, stale);
  });
  on("mkBChangeDate", function(){
    if (mkBusy) return;
    bAct = { kind: "date", loan: l.loan.id, date: l.loan.return_by || "" }; draw(); var d = el("mkBDate"); if (d) d.focus();
  });
  on("mkBDateGo", function(){
    var a = bAct, v = bDateValue();
    if (!v.ok) { mkMsg("BAD_RETURN_BY"); el("mkBDate").focus(); return; }
    mkWrite(el("mkBDateGo"), function(){ return rpc("jc_market_loan_return_by", { p_loan_id: a.loan, p_return_by: v.date }); },
      function(d){ after(d, jcT("mk_b_date_done")); }, stale);
  });
  on("mkBReturned", function(){
    if (!window.confirm(jcFmt("mk_b_returned_q", { t: l.title }))) return;
    mkWrite(el("mkBReturned"), function(){ return rpc("jc_market_loan_returned", { p_id: l.id }); },
      function(){ after(null, jcFmt("mk_b_returned_done", { t: l.title })); }, stale);
  });
  function lending(id, st, okKey){
    on(id, function(){
      mkWrite(el(id), function(){ return rpc("jc_market_lending_set", { p_id: l.id, p_state: st }); },
        function(d){ after(d, jcFmt(okKey, { t: l.title })); }, stale);
    });
  }
  lending("mkBStill", "still", "mk_b_still_done");
  lending("mkBPause", "pause", "mk_b_paused_done");
  lending("mkBResume", "resume", "mk_b_resumed_done");
}

/* ---------- Mine ---------- */
/* the "needs a look" cards (A3, A4, D3): due / overdue, requests to answer, still lending?, requests that ended */
function bCardsHtml(){
  var out = [];
  bList("borrow", "borrowed").forEach(function(x){
    var h = bHome(x.lender_home), d = bDay(x.return_by), od = x.overdue === true;
    out.push('<div class="notice' + (od ? ' warn' : '') + '" id="mkBDueCard-' + esc(x.listing) + '"><b dir="auto">' +
      esc(od ? jcFmt("mk_b_card_overdue", { t: x.title, h: h }) : jcFmt("mk_b_card_due", { t: x.title, h: h, d: d })) + '</b>' +
      (od && d ? '<p class="help">' + esc(jcFmt("mk_b_card_overdue_help", { d: d })) + '</p>' : '') +
      '<div class="acts"><button class="btn ghost" type="button" data-open="' + esc(x.listing) + '">' + esc(jcT("mk_b_open")) + '</button></div></div>');
  });
  bList("borrow", "to_answer").forEach(function(x){
    out.push('<div class="notice" id="mkBAnswer-' + esc(x.listing) + '"><b dir="auto">' + esc(jcFmt("mk_b_card_answer", { h: bHome(x.home), t: x.title })) + '</b>' +
      '<div class="acts"><button class="btn" type="button" data-open="' + esc(x.listing) + '">' + esc(jcT("mk_b_answer")) + '</button></div></div>');
  });
  bList("borrow", "still_lending").forEach(function(x){
    out.push('<div class="notice warn" id="mkBStillCard-' + esc(x.listing) + '"><b dir="auto">' + esc(jcFmt("mk_b_still_q", { t: x.title })) + '</b>' +
      (x.lapsed === true ? '<p class="help">' + esc(jcT("mk_b_still_lapsed")) + '</p>' : '') +
      '<div class="acts"><button class="btn" type="button" data-lend="still" data-id="' + esc(x.listing) + '"' + bOff() + '>' + esc(jcT("mk_b_still")) + '</button>' +
      '<button class="btn ghost" type="button" data-lend="pause" data-id="' + esc(x.listing) + '"' + bOff() + '>' + esc(jcT("mk_b_pause")) + '</button></div></div>');
  });
  bList("borrow", "lapsed_requests").filter(function(x){ return bOk(x, "loan"); }).forEach(function(x){
    var h = bHome(x.lender_home);
    out.push('<div class="notice" id="mkBEnded-' + esc(x.loan) + '"><b dir="auto">' +
      esc(jcFmt(x.state === "declined" ? "mk_b_card_declined" : x.state === "lent_elsewhere" ? "mk_b_card_elsewhere" : "mk_b_card_lapsed", { h: h, t: x.title })) + '</b>' +
      '<div class="acts"><button class="btn ghost" type="button" data-seen="' + esc(x.loan) + '"' + bOff() + '>' + esc(jcT("mk_dismiss")) + '</button></div></div>');
  });
  return out;
}
function bCardItems(){
  return [].concat(bList("borrow", "borrowed"), bList("borrow", "to_answer"), bList("borrow", "still_lending"), bList("borrow", "lapsed_requests"));
}
/* My Borrowed (D5): what I have out, then what I'm waiting for */
function bMineHtml(){
  var out = bList("borrowing", "out"), wait = bList("borrowing", "waiting");
  var lines = out.map(function(x){
    var h = bHome(x.lender_home), d = bDay(x.return_by);
    return jcCardHtml({ btnAttrs: 'data-open="' + esc(x.listing) + '"', photoHtml: photoHtml(null, 34, "tile"), name: x.title, linesHtml: [
      jcMetaHtml(jcFmt("mk_b_from", { h: h }), "where"),
      x.overdue === true ? jcMetaHtml(jcFmt("mk_b_overdue", { d: d }), "state seenout")
                         : jcMetaHtml(d ? jcFmt("mk_b_by", { d: d }) : jcT("mk_b_due_none"), "fresh") ] });
  }).concat(wait.map(function(x){
    return jcCardHtml({ btnAttrs: 'data-open="' + esc(x.listing) + '"', photoHtml: photoHtml(null, 34, "tile"), name: x.title, linesHtml: [
      jcMetaHtml(jcFmt("mk_b_waiting", { h: bHome(x.lender_home) }), "state") ] });
  }));
  return '<h2 class="group" id="mkBMineHead">' + esc(jcT("mk_b_mine_head")) + '</h2>' +
    (lines.length ? '<ul class="ptgrid wide" id="mkBMine">' + lines.join("") + '</ul>'
                  : jcEmptyHtml("mkBMine", "frm_mk_b_mine", { b: "frm_b_see", btn: { id: "mkBSee", ghost: true } }));   /* FRM-a: → the Borrow tab */
}
/* a Mine card that is out of date (the item went out, closed, or the request was already cleared): read Mine again,
   then say why — the card never stays to fail again (code review M2) */
function bMineStale(code){
  if (["LENT", "NOT_OPEN", "NOT_FOUND", "NOT_LENT"].indexOf(code) < 0) return false;
  mine = null; forMe = null; listsReset();
  if (tab === "mine") { loadMine(function(){ mkMsg(code); }); show("list"); } else mkMsg(code);
  return true;
}
function wireBorrowMine(){
  /* FRM-a: borrowing nothing → the Borrow tab, as its tab would (marketplace.js wireTabs) */
  on("mkBSee", function(){
    if (mkBusy) return;
    tab = "borrow"; relist = null; rq.act = null; setUrl(listUrl()); paint(); show("list");
    if (el("mktab-borrow")) el("mktab-borrow").focus();
  });
  each("[data-lend]", function(b){
    var id = b.dataset.id, st = b.dataset.lend, t = cardTitle(id);
    if (st !== "still" && st !== "pause") return;
    mkWrite(b, function(){ return rpc("jc_market_lending_set", { p_id: id, p_state: st }); },
      function(){ afterMine(jcFmt(st === "still" ? "mk_b_still_done" : "mk_b_paused_done", { t: t })); }, bMineStale, "borrow");
  });
  each("[data-seen]", function(b){
    var id = b.dataset.seen;
    mkWrite(b, function(){ return rpc("jc_market_request_seen", { p_loan_id: id }); }, function(){ afterMine(jcT("mk_dismissed")); }, bMineStale, "borrow");
  });
}
