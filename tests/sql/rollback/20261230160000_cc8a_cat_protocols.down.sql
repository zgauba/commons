-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- Rollback of 20261230160000_cc8a_cat_protocols.sql (CC-8a). Run in one transaction. It DELETES every protocol page: save them first
-- (select * from public.jc_cat_protocols). An app that shows the Protocols tab (CC-8c) goes back first. Organizer log rows stay.
-- Afterwards: delete from supabase_migrations.schema_migrations where version = '20261230160000';
set local lock_timeout = '5s';

drop function public.jc_cat_protocol_move(uuid, boolean);
drop function public.jc_cat_protocol_hide(uuid, boolean);
drop function public.jc_cat_protocol_save(uuid, jsonb, timestamptz, boolean);
drop function public.jc_cat_protocols_programme();
drop function public.jc_cat_protocols_public();
drop function public.jc_cat_protocol_json(public.jc_cat_protocols, text);
drop table public.jc_cat_protocols;
