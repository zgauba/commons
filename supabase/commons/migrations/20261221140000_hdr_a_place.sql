-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost (hrdmhifeynnokzjqtlsa).
-- HDR-a — the place name as a per-community setting (contract docs/plans/HDR-contract.md rows 1–2).
-- jc_communities.brand (public by definition, returned whole by jc_config_get) gains `place: {en, ar}`:
-- the line under "Commons" in every page's header. Set by migration only, like the community name; a future
-- community's setup migration must set it too. No function, grant or policy changes.
--   * jubail → "Jubail Island" / «جزيرة الجبيل»; e2e → "E2E Test" (the e2e community has no Arabic name, so no `ar`).
--   * Merge, never replace: brand = brand || jsonb_build_object('place', …), so any other brand key survives.
--   * Check: when `place` exists it is an object whose `en` is a string of 1–40 characters and whose `ar`, if
--     present, is likewise (blank-only names and any other key inside `place` are refused too). A community with no `place` at all is accepted (the header then shows "Commons" alone).
-- Down (also saved as tests/sql/rollback/20261221140000_hdr_a_place.down.sql):
--   alter table public.jc_communities drop constraint if exists jc_communities_brand_place_check;
--   update public.jc_communities set brand = brand - 'place' where id in ('jubail', 'e2e');
--   delete from supabase_migrations.schema_migrations where version = '20261221140000';

alter table public.jc_communities
  add constraint jc_communities_brand_place_check check (
    not (brand ? 'place')
    or coalesce(
         jsonb_typeof(brand -> 'place') = 'object'
         and (brand -> 'place') - 'en' - 'ar' = '{}'::jsonb
         and jsonb_typeof(brand -> 'place' -> 'en') = 'string'
         and char_length(btrim(brand -> 'place' ->> 'en')) between 1 and 40
         and (not (brand -> 'place' ? 'ar')
              or (jsonb_typeof(brand -> 'place' -> 'ar') = 'string'
                  and char_length(btrim(brand -> 'place' ->> 'ar')) between 1 and 40)),
         false)
  );

update public.jc_communities
   set brand = brand || jsonb_build_object('place', jsonb_build_object('en', 'Jubail Island', 'ar', 'جزيرة الجبيل'))
 where id = 'jubail';
update public.jc_communities
   set brand = brand || jsonb_build_object('place', jsonb_build_object('en', 'E2E Test'))
 where id = 'e2e';
