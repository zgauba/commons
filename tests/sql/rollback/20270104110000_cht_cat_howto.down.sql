-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- Undo of 20270104110000_cht_cat_howto.sql. The pages stay, as ordinary programme pages; the stored defaults and the marks are lost
-- (the texts are in the private folder). The app says "Programme Only" again by itself.
-- Run it before CC-8a's undo: with the pages table gone, this trigger would stop Cats from being switched on.
set local lock_timeout = '5s';

create or replace function public.jc_cat_protocol_json(p public.jc_cat_protocols, p_reader text) returns jsonb
language sql stable set search_path = public, pg_temp
as $$
  select jsonb_build_object(
           'id', p.id, 'title_en', p.title_en, 'title_ar', p.title_ar, 'line_en', p.line_en, 'line_ar', p.line_ar,
           'body_en', p.body_en, 'body_ar', p.body_ar, 'rows', p.rows, 'updated_at', p.updated_at,
           'recent', coalesce(p.marked_at > now() - interval '7 days', false))
         || case when p_reader in ('volunteer', 'coordinator') then jsonb_build_object('audience', p.audience) else '{}'::jsonb end
         || case when p_reader = 'coordinator' then jsonb_build_object('hidden', p.hidden, 'sort', p.sort, 'marked_at', p.marked_at,
                                                                       'created_at', p.created_at) else '{}'::jsonb end;
$$;
drop trigger jc_cat_howto_add on public.jc_communities;
drop function jc_private.cat_howto_add();
drop table public.jc_cat_howto_defaults;
alter table public.jc_cat_protocols drop column howto;
