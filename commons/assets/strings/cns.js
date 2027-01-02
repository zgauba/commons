/* Strings pack: CNS (Consent tick box + home-pin acknowledgement) lane (docs/plans/PARALLEL-lanes.md).
   EN in the first object, the AR twin in the second. Contract docs/plans/CNS-contract.md; copy simplified in SGN (docs/plans/SGN-contract.md). The join box's two links
   reuse leg_privacy_title / leg_terms_title (strings/leg.js). */
Object.assign(JC_STRINGS.en, {
  cns_join_before: "I am 18 or over. I have read the ",
  cns_join_mid: " and agree to the ",
  cns_home_ack: "I understand that neighbours will see my house number on the community map",
  err_CNS_JOIN_REQUIRED: "Please tick the box to continue.",
  err_CNS_HOME_REQUIRED: "Please tick the box to continue.",
  err_BAD_VERSION: "This page is out of date. Reload it and try again.",
  /* RCN (docs/plans/RCN-contract.md): asked again when the documents change; "what's new" is one key per version */
  rcn_title: "We've updated our terms",
  rcn_new: "Our Privacy Policy and Terms of Use have changed. You can read them using the links below before you agree.",
  rcn_agree: "Agree and Continue",
  rcn_delete: "Don't agree? You can delete your account",
  rcn_later: "Later",
  rcn_upcoming: "Our Privacy Policy and Terms of Use change on {d}.",
  rcn_review: "Review and Agree"
});
Object.assign(JC_STRINGS.ar, {
  cns_join_before: "عمري 18 عاماً أو أكثر. قرأت ",
  cns_join_mid: " وأوافق على ",
  cns_home_ack: "أفهم أن الجيران سيرون رقم منزلي على خريطة المجتمع",
  err_CNS_JOIN_REQUIRED: "يرجى وضع علامة في المربع للمتابعة.",
  err_CNS_HOME_REQUIRED: "يرجى وضع علامة في المربع للمتابعة.",
  err_BAD_VERSION: "هذه الصفحة قديمة. أعد تحميلها وحاول مرة أخرى.",
  rcn_title: "حدّثنا شروطنا",
  rcn_new: "تغيّرت سياسة الخصوصية وشروط الاستخدام. يمكنك قراءتها من الروابط أدناه قبل أن توافق.",
  rcn_agree: "أوافق وأتابع",
  rcn_delete: "لا توافق؟ يمكنك حذف حسابك",
  rcn_later: "لاحقًا",
  rcn_upcoming: "تتغير سياسة الخصوصية وشروط الاستخدام في {d}.",
  rcn_review: "راجِع ووافق"
});
