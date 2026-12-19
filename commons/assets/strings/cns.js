/* Strings pack: CNS (Consent tick box + home-pin acknowledgement) lane (docs/plans/PARALLEL-lanes.md).
   EN in the first object, the AR twin in the second. Contract docs/plans/CNS-contract.md; copy simplified in SGN (docs/plans/SGN-contract.md). The join box's two links
   reuse leg_privacy_title / leg_terms_title (strings/leg.js). */
Object.assign(JC_STRINGS.en, {
  cns_join_before: "I have read the ",
  cns_join_mid: " and agree to the ",
  cns_home_ack: "My home will show on the community map",
  err_CNS_JOIN_REQUIRED: "Please tick the box to continue.",
  err_CNS_HOME_REQUIRED: "Please tick the box to continue.",
  err_BAD_VERSION: "This page is out of date. Reload it and try again."
});
Object.assign(JC_STRINGS.ar, {
  cns_join_before: "قرأت ",
  cns_join_mid: " وأوافق على ",
  cns_home_ack: "سيظهر منزلي على خريطة المجتمع",
  err_CNS_JOIN_REQUIRED: "يرجى وضع علامة في المربع للمتابعة.",
  err_CNS_HOME_REQUIRED: "يرجى وضع علامة في المربع للمتابعة.",
  err_BAD_VERSION: "هذه الصفحة قديمة. أعد تحميلها وحاول مرة أخرى."
});
