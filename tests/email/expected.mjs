// The digest's words, written out: what digest.test.mjs compares with. Change a sentence there and it must be changed here too.
import { ID } from "./readers.mjs";

export const SAID = {
  parcel: { line: [{n: 1}, {n: 3}],
    en: ["- A neighbour has a parcel for your home\n  Open Commons to see where.\n  See Parcels: https://commons.ae/?from=parcel", "- Neighbours have 3 parcels for your home\n  Open Commons to see where.\n  See Parcels: https://commons.ae/?from=parcel"],
    ar: ["- لدى أحد الجيران طرد لمنزلك\n  افتح كومنز لمعرفة المكان.\n  عرض الطرود: https://commons.ae/?from=parcel", "- طرود لمنزلك لدى الجيران: 3\n  افتح كومنز لمعرفة المكان.\n  عرض الطرود: https://commons.ae/?from=parcel"] },
  home_member: { line: [{n: 1}, {n: 3}],
    en: ["- Someone joined your home\n  Open My Home: https://commons.ae/home/?tab=household", "- 3 people joined your home\n  Open My Home: https://commons.ae/home/?tab=household"],
    ar: ["- انضم شخص إلى منزلك\n  افتح منزلي: https://commons.ae/home/?tab=household", "- أشخاص انضموا إلى منزلك: 3\n  افتح منزلي: https://commons.ae/home/?tab=household"] },
  event_changed: { line: {ref: ID(1), title_en: "Quiz Night", title_ar: "أمسية المسابقات", at: "2027-01-16T17:00"},
    en: "- New date or time: Quiz Night\n  Sat 16 Jan, 17:00. You're signed up.\n  Open Event: https://commons.ae/events/?id=" + ID(1),
    ar: "- موعد جديد: أمسية المسابقات\n  السبت 16 يناير، 17:00. منزلك مسجّل.\n  افتح الفعالية: https://commons.ae/events/?id=" + ID(1) },
  event_mine: { line: {ref: ID(1), title_en: "Quiz Night", title_ar: "أمسية المسابقات", at: "2027-01-16T17:00"},
    en: "- Quiz Night\n  Sat 16 Jan, 17:00. You're signed up.\n  Open Event: https://commons.ae/events/?id=" + ID(1),
    ar: "- أمسية المسابقات\n  السبت 16 يناير، 17:00. منزلك مسجّل.\n  افتح الفعالية: https://commons.ae/events/?id=" + ID(1) },
  event_open: { line: {ref: ID(1), title_en: "Quiz Night", title_ar: "أمسية المسابقات", at: "2027-01-16T17:00"},
    en: "- Sign-ups are open: Quiz Night\n  Sat 16 Jan, 17:00.\n  Sign Up: https://commons.ae/events/?id=" + ID(1),
    ar: "- التسجيل مفتوح: أمسية المسابقات\n  السبت 16 يناير، 17:00.\n  سجّل منزلك: https://commons.ae/events/?id=" + ID(1) },
  booking_cancelled: { line: {title_en: "Tennis Court", title_ar: "ملعب التنس", at: "2027-01-16T17:00"},
    en: "- Your booking was cancelled: Tennis Court\n  Sat 16 Jan, 17:00.\n  See My Bookings: https://commons.ae/bookings/?tab=mine",
    ar: "- أُلغي حجزك: ملعب التنس\n  السبت 16 يناير، 17:00.\n  عرض حجوزاتي: https://commons.ae/bookings/?tab=mine" },
  booking_mine: { line: {title_en: "Tennis Court", title_ar: "ملعب التنس", at: "2027-01-16T17:00"},
    en: "- Your booking: Tennis Court\n  Sat 16 Jan, 17:00.\n  See My Bookings: https://commons.ae/bookings/?tab=mine",
    ar: "- حجزك: ملعب التنس\n  السبت 16 يناير، 17:00.\n  عرض حجوزاتي: https://commons.ae/bookings/?tab=mine" },
  pet_seen: { line: {ref: ID(1), title_en: "Luna"},
    en: "- Luna was seen\n  A neighbour sent a sighting.\n  See Sighting: https://commons.ae/pets/?pet=" + ID(1),
    ar: "- مشاهدة جديدة: Luna\n  أرسل أحد الجيران مشاهدة.\n  عرض المشاهدة: https://commons.ae/pets/?pet=" + ID(1) },
  pet_missing: { line: {ref: ID(1), title_en: "Luna", species: "cat"},
    en: "- Missing: Luna, cat\n  Have you seen this cat?\n  Help Look: https://commons.ae/pets/?pet=" + ID(1),
    ar: "- مفقود: Luna، قطة\n  هل من مشاهدة؟ معلومة صغيرة قد تساعد.\n  ساعد في البحث: https://commons.ae/pets/?pet=" + ID(1) },
  pet_found: { line: {ref: ID(1), title_en: "Luna", species: "cat"},
    en: "- Found: Luna is home\n  Thanks to everyone who looked.\n  Open Pet Page: https://commons.ae/pets/?pet=" + ID(1),
    ar: "- عُثر عليه: Luna، قطة\n  شكراً لكل من ساعد في البحث.\n  افتح الصفحة: https://commons.ae/pets/?pet=" + ID(1) },
  market_check: { line: {ref: ID(1), title_en: "Luna"},
    en: "- Still available? Luna\n  Confirm it to keep it listed.\n  Update Listing: https://commons.ae/marketplace/?listing=" + ID(1),
    ar: "- هل ما زال متاحاً؟ Luna\n  أكّد ذلك لإبقائه معروضاً.\n  حدّث الإعلان: https://commons.ae/marketplace/?listing=" + ID(1) },
  market_ended: { line: {ref: ID(1), title_en: "Luna"},
    en: "- Your listing has ended: Luna\n  You can list it again.\n  Open Listing: https://commons.ae/marketplace/?listing=" + ID(1),
    ar: "- انتهى إعلانك: Luna\n  يمكنك نشره مجدداً.\n  افتح الإعلان: https://commons.ae/marketplace/?listing=" + ID(1) },
  borrow_request: { line: {ref: ID(1), title_en: "Luna"},
    en: "- A neighbour would like to borrow: Luna\n  Accept or Decline: https://commons.ae/marketplace/?listing=" + ID(1),
    ar: "- يرغب أحد الجيران في استعارة: Luna\n  اقبل أو ارفض: https://commons.ae/marketplace/?listing=" + ID(1) },
  borrow_check: { line: {ref: ID(1), title_en: "Luna"},
    en: "- Still lending it? Luna\n  Confirm it to keep it listed.\n  Update Listing: https://commons.ae/marketplace/?listing=" + ID(1),
    ar: "- هل ما زلت تعيره؟ Luna\n  أكّد ذلك لإبقائه معروضاً.\n  حدّث الإعلان: https://commons.ae/marketplace/?listing=" + ID(1) },
  borrow_overdue: { line: {ref: ID(1), title_en: "Luna", by: "2027-01-12"},
    en: "- Overdue: Luna\n  It was due back on Tue 12 Jan.\n  See Details: https://commons.ae/marketplace/?listing=" + ID(1),
    ar: "- تأخرت إعادته: Luna\n  كان موعد إعادته الثلاثاء 12 يناير.\n  عرض التفاصيل: https://commons.ae/marketplace/?listing=" + ID(1) },
  borrow_due: { line: {ref: ID(1), title_en: "Luna", by: "2027-01-12"},
    en: "- To return: Luna\n  Due back on Tue 12 Jan.\n  See Details: https://commons.ae/marketplace/?listing=" + ID(1),
    ar: "- للإعادة: Luna\n  موعد إعادته الثلاثاء 12 يناير.\n  عرض التفاصيل: https://commons.ae/marketplace/?listing=" + ID(1) },
  borrow_accepted: { line: {ref: ID(1), title_en: "Luna"},
    en: "- Your request was accepted: Luna\n  See Details: https://commons.ae/marketplace/?listing=" + ID(1),
    ar: "- قُبل طلبك: Luna\n  عرض التفاصيل: https://commons.ae/marketplace/?listing=" + ID(1) },
  borrow_declined: { line: {ref: ID(1), title_en: "Luna"},
    en: "- Not available this time: Luna\n  See Details: https://commons.ae/marketplace/?listing=" + ID(1),
    ar: "- غير متاح هذه المرة: Luna\n  عرض التفاصيل: https://commons.ae/marketplace/?listing=" + ID(1) },
  cat_report: { line: [{n: 1}, {n: 3}],
    en: ["- 1 cat report is waiting\n  Review Reports: https://commons.ae/cats/?tab=reports", "- 3 cat reports are waiting\n  Review Reports: https://commons.ae/cats/?tab=reports"],
    ar: ["- بلاغات قطط بانتظار المراجعة: 1\n  راجع البلاغات: https://commons.ae/cats/?tab=reports", "- بلاغات قطط بانتظار المراجعة: 3\n  راجع البلاغات: https://commons.ae/cats/?tab=reports"] },
  cat_vet: { line: [{n: 1}, {n: 3}],
    en: ["- 1 cat has a vet date coming up\n  See Cats: https://commons.ae/cats/?tab=cats", "- 3 cats have a vet date coming up\n  See Cats: https://commons.ae/cats/?tab=cats"],
    ar: ["- قطط لها موعد بيطري قريب: 1\n  عرض القطط: https://commons.ae/cats/?tab=cats", "- قطط لها موعد بيطري قريب: 3\n  عرض القطط: https://commons.ae/cats/?tab=cats"] },
  cat_vet_overdue: { line: [{n: 1}, {n: 3}],
    en: ["- 1 cat has an overdue vet date\n  See Cats: https://commons.ae/cats/?tab=cats", "- 3 cats have an overdue vet date\n  See Cats: https://commons.ae/cats/?tab=cats"],
    ar: ["- قطط فات موعدها البيطري: 1\n  عرض القطط: https://commons.ae/cats/?tab=cats", "- قطط فات موعدها البيطري: 3\n  عرض القطط: https://commons.ae/cats/?tab=cats"] },
  cat_incident: { line: [{n: 1}, {n: 3}],
    en: ["- 1 road incident was logged\n  See Incidents: https://commons.ae/cats/?tab=log&kind=incident", "- 3 road incidents were logged\n  See Incidents: https://commons.ae/cats/?tab=log&kind=incident"],
    ar: ["- حوادث طريق مسجّلة: 1\n  عرض الحوادث: https://commons.ae/cats/?tab=log&kind=incident", "- حوادث طريق مسجّلة: 3\n  عرض الحوادث: https://commons.ae/cats/?tab=log&kind=incident"] },
  admin_full: { line: [{n: 1}, {n: 3}],
    en: ["- 1 person is asking to join a full home\n  Answer Requests: https://commons.ae/admin/?open=households", "- 3 people are asking to join a full home\n  Answer Requests: https://commons.ae/admin/?open=households"],
    ar: ["- طلبات انضمام إلى منزل مكتمل: 1\n  الرد على الطلبات: https://commons.ae/admin/?open=households", "- طلبات انضمام إلى منزل مكتمل: 3\n  الرد على الطلبات: https://commons.ae/admin/?open=households"] },
  event_todo: { line: [{n: 1}, {n: 3}],
    en: ["- 1 event has ended and needs closing\n  Open Events: https://commons.ae/admin/?tab=events", "- 3 events have ended and need closing\n  Open Events: https://commons.ae/admin/?tab=events"],
    ar: ["- فعاليات انتهت وتحتاج إلى إغلاق: 1\n  افتح الفعاليات: https://commons.ae/admin/?tab=events", "- فعاليات انتهت وتحتاج إلى إغلاق: 3\n  افتح الفعاليات: https://commons.ae/admin/?tab=events"] },
  admin_reports: { line: [{n: 1}, {n: 3}],
    en: ["- 1 reported listing to check\n  Review Reports: https://commons.ae/marketplace/?tab=reports", "- 3 reported listings to check\n  Review Reports: https://commons.ae/marketplace/?tab=reports"],
    ar: ["- إعلانات مُبلّغ عنها للمراجعة: 1\n  راجع البلاغات: https://commons.ae/marketplace/?tab=reports", "- إعلانات مُبلّغ عنها للمراجعة: 3\n  راجع البلاغات: https://commons.ae/marketplace/?tab=reports"] },
  admin_pin: { line: [{n: 1}, {n: 3}],
    en: ["- 1 home pin to check\n  Check Pins: https://commons.ae/admin/?open=health", "- 3 home pins to check\n  Check Pins: https://commons.ae/admin/?open=health"],
    ar: ["- دبابيس منازل للتحقق منها: 1\n  تحقق من الدبابيس: https://commons.ae/admin/?open=health", "- دبابيس منازل للتحقق منها: 3\n  تحقق من الدبابيس: https://commons.ae/admin/?open=health"] },
  admin_left: { line: [{n: 1}, {n: 3}],
    en: ["- 1 person left a home\n  See what needs doing.\n  Open App Health: https://commons.ae/admin/?open=health", "- 3 people left a home\n  See what needs doing.\n  Open App Health: https://commons.ae/admin/?open=health"],
    ar: ["- أشخاص غادروا منزلاً: 1\n  اطّلع على المطلوب.\n  افتح صحة التطبيق: https://commons.ae/admin/?open=health", "- أشخاص غادروا منزلاً: 3\n  اطّلع على المطلوب.\n  افتح صحة التطبيق: https://commons.ae/admin/?open=health"] },
  admin_moderation: { line: [{n: 1}, {n: 3}],
    en: ["- 1 alert about Pets moderation\n  Open App Health: https://commons.ae/admin/?open=health", "- 3 alerts about Pets moderation\n  Open App Health: https://commons.ae/admin/?open=health"],
    ar: ["- تنبيهات عن الإشراف على الحيوانات الأليفة: 1\n  افتح صحة التطبيق: https://commons.ae/admin/?open=health", "- تنبيهات عن الإشراف على الحيوانات الأليفة: 3\n  افتح صحة التطبيق: https://commons.ae/admin/?open=health"] },
};

export const EMAIL_A = `Commons · Tuesday 12 January

Your week on Commons
19 updates for you.

== Your Home ==
- A neighbour has a parcel for your home
  Open Commons to see where.
  See Parcels: https://commons.ae/?from=parcel
- Someone joined your home
  Open My Home: https://commons.ae/home/?tab=household

== Events ==
- New date or time: Beach Clean-Up
  Sat 16 Jan, 08:00. You're signed up.
  Open Event: https://commons.ae/events/?id=00000000-0000-4000-8000-000000000001
- Family Quiz Night
  Thu 14 Jan, 19:00. You're signed up.
  Open Event: https://commons.ae/events/?id=00000000-0000-4000-8000-000000000002
- Sign-ups are open: Haq al Laila Trail
  Fri 22 Jan, 16:00.
  Sign Up: https://commons.ae/events/?id=00000000-0000-4000-8000-000000000003

== Bookings ==
- Your booking was cancelled: Padel Court
  Sat 16 Jan, 17:00.
  See My Bookings: https://commons.ae/bookings/?tab=mine
- Your booking: Tennis Court
  Sun 17 Jan, 18:30.
  See My Bookings: https://commons.ae/bookings/?tab=mine

== Pets ==
- Biscuit was seen
  A neighbour sent a sighting.
  See Sighting: https://commons.ae/pets/?pet=00000000-0000-4000-8000-000000000004
- Missing: Luna, cat
  Have you seen this cat?
  Help Look: https://commons.ae/pets/?pet=00000000-0000-4000-8000-000000000005
- Found: Max is home
  Thanks to everyone who looked.
  Open Pet Page: https://commons.ae/pets/?pet=00000000-0000-4000-8000-000000000006

== Marketplace ==
- Still available? Kids' bike, 16 inch
  Confirm it to keep it listed.
  Update Listing: https://commons.ae/marketplace/?listing=00000000-0000-4000-8000-000000000007
- Your listing has ended: Garden chairs
  You can list it again.
  Open Listing: https://commons.ae/marketplace/?listing=00000000-0000-4000-8000-000000000008

== Borrow ==
- A neighbour would like to borrow: Ladder, 3 m
  Accept or Decline: https://commons.ae/marketplace/?listing=00000000-0000-4000-8000-000000000009
- Overdue: Party tent
  It was due back on Sun 10 Jan.
  See Details: https://commons.ae/marketplace/?listing=00000000-0000-4000-8000-000000000010
- To return: Pressure washer
  Due back on Wed 13 Jan.
  See Details: https://commons.ae/marketplace/?listing=00000000-0000-4000-8000-000000000011

== Cats ==
- 3 cat reports are waiting
  Review Reports: https://commons.ae/cats/?tab=reports
- 1 cat has a vet date coming up
  See Cats: https://commons.ae/cats/?tab=cats

== Organizer Tools ==
- 2 events have ended and need closing
  Open Events: https://commons.ae/admin/?tab=events
- 1 home pin to check
  Check Pins: https://commons.ae/admin/?open=health

Open Commons: https://commons.ae/

Run by the people who live here.
Reply to this email to reach a person.
You get this because you turned on the weekly email. It comes on Tuesday mornings, only when there is something to say.

Choose What's In It: https://commons.ae/home/?tab=app#notifications
Change Language: https://commons.ae/email/#0123456789abcdef0123456789abcdef-lang-en-weekly
Stop These Emails: https://commons.ae/email/#0123456789abcdef0123456789abcdef-stop-en-weekly

Commons · Jubail Island, Abu Dhabi · hello@commons.ae
`;

export const EMAIL_B = `Commons · Tuesday 12 January

Today on Commons
1 update for you.

== Your Home ==
- A neighbour has a parcel for your home
  Open Commons to see where.
  See Parcels: https://commons.ae/?from=parcel

Open Commons: https://commons.ae/

Run by the people who live here.
Reply to this email to reach a person.
You get this because you turned on the daily email. It comes in the morning, only when there is something to say.

Choose What's In It: https://commons.ae/home/?tab=app#notifications
Change Language: https://commons.ae/email/#0123456789abcdef0123456789abcdef-lang-en-daily
Get This Weekly Instead: https://commons.ae/email/#0123456789abcdef0123456789abcdef-weekly-en-daily
Stop These Emails: https://commons.ae/email/#0123456789abcdef0123456789abcdef-stop-en-daily

Commons · Jubail Island, Abu Dhabi · hello@commons.ae
`;

export const EMAIL_D = `كومنز · الثلاثاء 12 يناير

أسبوعك في كومنز
التحديثات: 19

== منزلك ==
- لدى أحد الجيران طرد لمنزلك
  افتح كومنز لمعرفة المكان.
  عرض الطرود: https://commons.ae/?from=parcel
- انضم شخص إلى منزلك
  افتح منزلي: https://commons.ae/home/?tab=household

== الفعاليات ==
- موعد جديد: تنظيف الشاطئ
  السبت 16 يناير، 08:00. منزلك مسجّل.
  افتح الفعالية: https://commons.ae/events/?id=00000000-0000-4000-8000-000000000001
- أمسية المسابقات العائلية
  الخميس 14 يناير، 19:00. منزلك مسجّل.
  افتح الفعالية: https://commons.ae/events/?id=00000000-0000-4000-8000-000000000002
- التسجيل مفتوح: مسار حق الليلة
  الجمعة 22 يناير، 16:00.
  سجّل منزلك: https://commons.ae/events/?id=00000000-0000-4000-8000-000000000003

== الحجوزات ==
- أُلغي حجزك: ملعب البادل
  السبت 16 يناير، 17:00.
  عرض حجوزاتي: https://commons.ae/bookings/?tab=mine
- حجزك: ملعب التنس
  الأحد 17 يناير، 18:30.
  عرض حجوزاتي: https://commons.ae/bookings/?tab=mine

== الحيوانات الأليفة ==
- مشاهدة جديدة: Biscuit
  أرسل أحد الجيران مشاهدة.
  عرض المشاهدة: https://commons.ae/pets/?pet=00000000-0000-4000-8000-000000000004
- مفقود: Luna، قطة
  هل من مشاهدة؟ معلومة صغيرة قد تساعد.
  ساعد في البحث: https://commons.ae/pets/?pet=00000000-0000-4000-8000-000000000005
- عُثر عليه: Max، كلب
  شكراً لكل من ساعد في البحث.
  افتح الصفحة: https://commons.ae/pets/?pet=00000000-0000-4000-8000-000000000006

== السوق ==
- هل ما زال متاحاً؟ Kids' bike, 16 inch
  أكّد ذلك لإبقائه معروضاً.
  حدّث الإعلان: https://commons.ae/marketplace/?listing=00000000-0000-4000-8000-000000000007
- انتهى إعلانك: Garden chairs
  يمكنك نشره مجدداً.
  افتح الإعلان: https://commons.ae/marketplace/?listing=00000000-0000-4000-8000-000000000008

== الاستعارة ==
- يرغب أحد الجيران في استعارة: Ladder, 3 m
  اقبل أو ارفض: https://commons.ae/marketplace/?listing=00000000-0000-4000-8000-000000000009
- تأخرت إعادته: Party tent
  كان موعد إعادته الأحد 10 يناير.
  عرض التفاصيل: https://commons.ae/marketplace/?listing=00000000-0000-4000-8000-000000000010
- للإعادة: Pressure washer
  موعد إعادته الأربعاء 13 يناير.
  عرض التفاصيل: https://commons.ae/marketplace/?listing=00000000-0000-4000-8000-000000000011

== القطط ==
- بلاغات قطط بانتظار المراجعة: 3
  راجع البلاغات: https://commons.ae/cats/?tab=reports
- قطط لها موعد بيطري قريب: 1
  عرض القطط: https://commons.ae/cats/?tab=cats

== أدوات المنظمين ==
- فعاليات انتهت وتحتاج إلى إغلاق: 2
  افتح الفعاليات: https://commons.ae/admin/?tab=events
- دبابيس منازل للتحقق منها: 1
  تحقق من الدبابيس: https://commons.ae/admin/?open=health

افتح كومنز: https://commons.ae/

يديره أهل المكان
رُدّ على هذه الرسالة للتواصل مع شخص حقيقي.
تصلك هذه الرسالة لأنك فعّلت البريد الأسبوعي. تصل صباح كل ثلاثاء، وفقط عند وجود جديد.

اختر محتواها: https://commons.ae/home/?tab=app#notifications
غيّر اللغة: https://commons.ae/email/#0123456789abcdef0123456789abcdef-lang-ar-weekly
أوقف هذه الرسائل: https://commons.ae/email/#0123456789abcdef0123456789abcdef-stop-ar-weekly

كومنز · جزيرة الجبيل، أبوظبي · hello@commons.ae
`;
