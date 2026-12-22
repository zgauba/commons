# TRIM row 2: apply each mutation, run its survivor, restore the file. Run from anywhere: python3 docs/qa/trim/mutate.py [ID ...]
import subprocess, json, re, sys, os
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
M=[
 dict(id="P1",kind="per-screen landing",removed="R5 hlf-help:37 (the ? on the Bookings list …)",file="commons/bookings/bookings.js",
      old='name === "list" ? "courts" : null',new='name === "list" ? "court" : null',
      spec="hlf-help",grep="every app screen has the \\?",survivor="hlf-help:207 \"HLF: every app screen has the ? (EN + AR)\""),
 dict(id="P2",kind="per-screen landing (footer)",removed="R18 hlf-help:299 (the footer Help follows the screen)",file="commons/assets/nav.js",
      old="  jcHelpFooter(key);\n  var lb0",new="  var lb0",
      spec="hlf-help",grep="every app screen has the \\?",survivor="hlf-help:207 \"HLF: every app screen has the ? (EN + AR)\""),
 dict(id="S1",kind="sampled loop (axe, Arabic)",removed="R21–R29 hlp-help:199 axe in Arabic on 9 pages",file="commons/help/help.js",
      old='viewBox="0 0 24 24" aria-hidden="true" focusable="false">\' +',new='viewBox="0 0 24 24" \' + (jcLang() === "ar" ? \'role="img"\' : \'aria-hidden="true"\') + \' focusable="false">\' +',
      spec="hlp-help",grep="axe: getting-started \\(ar\\)",survivor="hlp-help:199 \"axe: getting-started (ar) …\""),
 dict(id="S2",kind="sampled loop (pinned bar)",removed="R39–R58 hlp-help:555 pinned bar on 10 pages × EN/AR",file="commons/help/help.css",
      old=".hlpcrumbs{position:sticky;",new=".hlpcrumbs{position:static;",
      spec="hlp-help",grep="Help help/getting-started/: top bar and breadcrumb are pinned.*\\(en\\)",survivor="hlp-help:555 \"Help help/getting-started/: top bar and breadcrumb are pinned … (en)\""),
 dict(id="C1",kind="collapsed reasons",removed="R66 ntb-bell:13 bell shows … : denied",file="commons/assets/nav.js",
      old="if (!lb || !NTB.reason) { if (b) b.remove(); return; }",new='if (!lb || !NTB.reason || NTB.reason === "denied") { if (b) b.remove(); return; }',
      spec="ntb-bell",grep="row 7 bell window names the reason and links to its steps: denied en",survivor="ntb-bell:127 \"row 7 bell window names the reason and links to its steps: denied en\""),
 dict(id="W1",kind="collapsed widths",removed="R70–R73 ntb-header:57 at 393 px",file="commons/assets/app.css",
      old="@media (max-width:359px){\n  .topbar{gap:6px}",new="@media (min-width:360px){ .topbar{gap:30px} }\n@media (max-width:359px){\n  .topbar{gap:6px}",
      spec="ntb-header",grep="row 9 header stays one row: 375px en long",survivor="ntb-header:57 \"row 9 header stays one row: 375px en long …\""),
 dict(id="W2",kind="collapsed widths (a rule only above 380 px)",removed="R70–R73 ntb-header:57 at 393 px",file="commons/assets/app.css",
      old="@media (max-width:359px){\n  .topbar{gap:6px}",new="@media (min-width:380px){ .topbar{gap:30px} }\n@media (max-width:359px){\n  .topbar{gap:6px}",
      expect="green: a rule only above 380 px escapes the survivors; the removed 393 px copies catch it, so they went back",
      spec="hlf-help",grep="headers with the \\? fit on one line",survivor="hlf-help:530 \"HLF: headers with the ? fit on one line (320/375/393, EN + AR)\""),
 dict(id="X1",kind="cross-file: help.spec → ntb-header",removed="R4 help:56 (narrow phone 320 px: back, name, ?, language on screen)",file="commons/assets/app.css",
      old="@media (max-width:359px){\n  .topbar{gap:6px}",new="@media (max-width:359px){ #langBtn{margin-inline-start:140px} }\n@media (max-width:359px){\n  .topbar{gap:6px}",
      spec="ntb-header",grep="row 9 header stays one row: 320px en long",survivor="ntb-header:57 \"row 9 header stays one row: 320px en long …\""),
 dict(id="X2",kind="cross-file: ntb2 → ntb-bell (+ call to status)",removed="R79 ntb2:105 (notifications on for this device: neither card nor bell)",file="commons/assets/nav.js",
      old='return st.this_device ? null : "off";',new='return "off";',
      spec="ntb-bell",grep="row 5 bell hides when notifications are on here",survivor="ntb-bell:24 \"row 5 bell hides when notifications are on here …\""),
 dict(id="X3",kind="cross-file: ntb2 → ntb-card",removed="R74–R75 ntb2:62 (iPhone Safari, no device gets notifications)",file="commons/assets/landing.js",
      old='c.ntb = st.devices > 0 ? "iosw" : "ios";',new='c.ntb = st.devices >= 0 ? "iosw" : "ios";',
      spec="ntb-card",grep="row 1 card: bullets \\+ info note, ios en",survivor="ntb-card:22 \"row 1 card: bullets + info note, ios en\""),
 dict(id="X4",kind="cross-file: cgt-gate → cns-consent (call order)",removed="R80 cgt-gate:65 (join → signup, record, jc_join_v2)",file="commons/account/account.js",
      old='return jcConsentRecord("join")\n    .then(function(){ return rpc("jc_join_v2", { p_community: jcCommunity(), p_code: joinCode }); })',
      new='return rpc("jc_join_v2", { p_community: jcCommunity(), p_code: joinCode })\n    .then(function(){ return jcConsentRecord("join"); })',
      spec="cns-consent",grep="row 1: join box text",survivor="cns-consent:36 \"row 1: join box text + links; … signup, record, jc_join_v2 in order\""),
 dict(id="K1",kind="collapsed codes",removed="R83 cgt-gate:101 (claim answers CONSENT_REQUIRED)",file="commons/assets/update.js",
      old='if (!e || (e.code !== "APP_OUTDATED" && e.code !== "CONSENT_REQUIRED")) return false;',new='if (!e || (e.code !== "APP_OUTDATED")) return false;',
      spec="cgt-gate",grep="row 7: join answers CONSENT_REQUIRED",survivor="cgt-gate:91 \"row 7: join answers CONSENT_REQUIRED …\""),
]
only=sys.argv[1:]
out=[]
for m in M:
    if only and m["id"] not in only: continue
    p=f'{ROOT}/{m["file"]}'; s=open(p).read()
    assert s.count(m["old"])==1,(m["id"],s.count(m["old"]))
    open(p,"w").write(s.replace(m["old"],m["new"]))
    try:
        r=subprocess.run(["npx","playwright","test","--project=mobile",m["spec"],"-g",m["grep"],"--reporter=line","--retries=0"],cwd=f"{ROOT}/tests/e2e",capture_output=True,text=True)
    finally:                                       # restore even on Ctrl-C or an error
        subprocess.run(["git","checkout","--",m["file"]],cwd=ROOT)
    txt=r.stdout+r.stderr
    summ=[l.strip() for l in txt.splitlines() if re.search(r"\d+ (passed|failed|did not run)",l)]
    err=next((l.strip() for l in txt.splitlines() if l.strip().startswith(("Error:","Expected","Received"))),"")
    err2=[l.strip() for l in txt.splitlines() if l.strip().startswith(("Expected","Received"))][:2]
    res=dict(id=m["id"],red=r.returncode!=0,summary=" ".join(summ),error=err,detail=err2)
    print(json.dumps(res,ensure_ascii=False),flush=True); out.append(dict(m,**res))
os.makedirs(os.path.join(ROOT,"tests","e2e","test-results"),exist_ok=True); json.dump(out,open(os.path.join(ROOT,"tests","e2e","test-results","trim-mutations.json"),"w"),ensure_ascii=False,indent=1)
