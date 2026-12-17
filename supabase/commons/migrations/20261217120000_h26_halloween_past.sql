-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- H26 — Halloween 2026 as a past event in Jubail (contract docs/plans/H26-contract.md).
-- S2 (20261103180000, section 6) seeded the archived event and its totals from halloween-2026-final.md. This gives
-- it the Halloween look, an Arabic title and the Halloween template's question labels (as admin.js HALLOWEEN), and
-- adds the three totals the seed left out: Bada Al Jubail 0, apartment 0, and the teal-pumpkin count (22 homes
-- offered non-food: both 19 + non-food only 3). Data only, totals only: no function, grant, table or resident row.
-- Every existing snapshot key and value is kept; the three keys are added only where absent.

do $h26$
declare n int;
begin
  update jc_events set
    look = 'halloween',
    title_ar = 'الهالوين 2026',
    payload_schema = '{"fields": {
      "treats": {"type": "enum", "values": ["candy", "non_food", "both"], "required": true, "pin": "glyph",
        "label_en": "What will you hand out?", "label_ar": "ماذا ستوزّع؟",
        "labels_en": {"candy": "Candy only", "non_food": "Non-food treats only (allergy-friendly)", "both": "Both — candy and non-food"},
        "labels_ar": {"candy": "حلوى فقط", "non_food": "هدايا غير غذائية فقط (مناسبة لمن لديهم حساسية)", "both": "الاثنان — حلوى وهدايا غير غذائية"},
        "glyphs": {"candy": "🍬", "non_food": "🎃", "both": "🍬🎃"}, "allergy_friendly": ["non_food"]},
      "handout": {"type": "enum", "values": ["door", "self_serve"], "required": true,
        "label_en": "On the night, treats are…", "label_ar": "في تلك الليلة، توزَّع الحلوى…",
        "labels_en": {"door": "Handed out in person", "self_serve": "Self-serve — left out for visitors"},
        "labels_ar": {"door": "باليد", "self_serve": "خدمة ذاتية — تُترك للزوار"}},
      "entrance": {"type": "enum", "values": ["front", "garden", "both"], "required": true, "pin": "ring",
        "label_en": "Kids should come to…", "label_ar": "على الأطفال القدوم إلى…",
        "labels_en": {"front": "Front gate", "garden": "Garden gate (park side)", "both": "Both gates"},
        "labels_ar": {"front": "البوابة الأمامية", "garden": "بوابة الحديقة (جهة المنتزه)", "both": "البوابتان"},
        "ring_split": ["both"]}}}'::jsonb
   where community_id = 'jubail' and slug = 'halloween-2026' and status = 'archived';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'H26: expected 1 archived halloween-2026 event in jubail, updated %', n; end if;

  update jc_event_stats st set snapshot =
      jsonb_set(jsonb_set(jsonb_set(st.snapshot,
        '{by_village,bada-al-jubail}', coalesce(st.snapshot #> '{by_village,bada-al-jubail}', '0')),
        '{by_type,apartment}', coalesce(st.snapshot #> '{by_type,apartment}', '0')),
        '{legacy,non_food_offered}', coalesce(st.snapshot #> '{legacy,non_food_offered}', '22'))
    from jc_events ev
   where ev.id = st.event_id and ev.community_id = 'jubail' and ev.slug = 'halloween-2026'
     and st.source = 'manual' and st.snapshot ? 'legacy';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'H26: expected 1 manual stats row for jubail halloween-2026, updated %', n; end if;
end
$h26$;
