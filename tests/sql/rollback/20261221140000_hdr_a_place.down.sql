-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu). Undo 20261221140000_hdr_a_place: drops the check and removes
-- brand.place from the two communities (other brand keys stay).
alter table public.jc_communities drop constraint if exists jc_communities_brand_place_check;
update public.jc_communities set brand = brand - 'place' where id in ('jubail', 'e2e');
-- Then delete the history row: delete from supabase_migrations.schema_migrations where version = '20261221140000';
