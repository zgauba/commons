/* Strings pack: CNS (Consent tick box + home-pin acknowledgement) lane (docs/plans/PARALLEL-lanes.md).
   EN in the first object, the AR twin in the second. Contract docs/plans/CNS-contract.md. The join box's two links
   reuse leg_privacy_title / leg_terms_title (strings/leg.js). */
Object.assign(JC_STRINGS.en, {
  cns_join_before: "I have read the ",
  cns_join_mid: " (what we keep, who processes it, including outside the UAE) and agree to the ",
  cns_home_ack: "I understand neighbours see my home's location on the community map",
  err_CNS_JOIN_REQUIRED: "Tick the box to say you have read the Privacy Policy and agree to the Terms of Use.",
  err_CNS_HOME_REQUIRED: "Tick the box to confirm you understand neighbours see your home's location.",
  err_BAD_VERSION: "This page is out of date. Reload it and try again."
});
Object.assign(JC_STRINGS.ar, {
  cns_join_before: "قرأت ",
  cns_join_mid: " (ما نحتفظ به ومن يعالجه، بما في ذلك خارج الإمارات) وأوافق على ",
  cns_home_ack: "أفهم أن الجيران يرون موقع منزلي على خريطة المجتمع",
  err_CNS_JOIN_REQUIRED: "ضع علامة في المربع لتؤكد أنك قرأت سياسة الخصوصية وتوافق على شروط الاستخدام.",
  err_CNS_HOME_REQUIRED: "ضع علامة في المربع لتؤكد أنك تفهم أن الجيران يرون موقع منزلك.",
  err_BAD_VERSION: "هذه الصفحة قديمة. أعد تحميلها وحاول مرة أخرى."
});
