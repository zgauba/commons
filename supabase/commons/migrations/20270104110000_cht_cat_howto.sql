-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- CHT (contract docs/plans/CHT-contract.md): Commons' own how-to pages in Community Cats → Protocols, the default for every new programme.
-- 1. jc_cat_protocols.howto: the page came from Commons. The app then says "Commons How To" where it said "Programme Only". Who can
--    read a page is still `audience`. Nobody sets it from the app; a coordinator's edit, rename, move or hide leaves it as it is.
-- 2. jc_cat_howto_defaults: the default pages. EMPTY HERE: the texts are put in by hand from the private folder, never from this public
--    repository. While it is empty nothing is added, and Cats switches on all the same.
-- 3. A trigger on jc_communities: when Cats goes on (a new community with Cats on, or off to on) and the community has no Protocols page
--    at all, hidden ones included, it gets the defaults, for the programme only. Pages can't be deleted, so that happens once.
--    Another section's switch never adds them.
-- 4. jc_cat_protocol_json also says `howto`, to volunteers and coordinators only. Same arguments, same callers.
-- No page is written or changed here. Grants: unchanged. Rollback: tests/sql/rollback/20270104110000_cht_cat_howto.down.sql

set local lock_timeout = '5s';

alter table public.jc_cat_protocols add column howto boolean not null default false;

create table public.jc_cat_howto_defaults (
  sort      int primary key check (sort between 1 and 30),   -- 30 pages is the most jc_cat_protocol_save allows
  title_en  text not null check (char_length(title_en) between 1 and 60),
  title_ar  text not null check (char_length(title_ar) between 1 and 60),
  line_en   text not null check (char_length(line_en) between 1 and 100),
  line_ar   text not null check (char_length(line_ar) between 1 and 100),
  body_en   text not null check (char_length(body_en) between 1 and 4000),
  body_ar   text not null check (char_length(body_ar) between 1 and 4000)
);
comment on table public.jc_cat_howto_defaults is
  'CHT: the Commons How To pages a new Cats programme starts with. Filled by hand; read only by the trigger on jc_communities.';
alter table public.jc_cat_howto_defaults enable row level security;
revoke all on table public.jc_cat_howto_defaults from public, anon, authenticated, service_role;

create function jc_private.cat_howto_add() returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if tg_op = 'UPDATE' and old.modules #>> '{cats,enabled}' = 'true' then return null; end if;   -- Cats was on already: another section's switch
  -- the community's row is locked by the statement that fired this, and jc_cat_protocol_save locks it before adding: never both
  if not exists (select 1 from jc_cat_protocols where community_id = new.id) then
    insert into jc_cat_protocols (community_id, audience, howto, sort, title_en, title_ar, line_en, line_ar, body_en, body_ar)
    select new.id, 'programme', true, d.sort, d.title_en, d.title_ar, d.line_en, d.line_ar, d.body_en, d.body_ar
      from jc_cat_howto_defaults d;
  end if;
  return null;
end;
$$;
revoke all on function jc_private.cat_howto_add() from public, anon, authenticated, service_role;

create trigger jc_cat_howto_add after insert or update of modules on public.jc_communities
  for each row when (new.modules #>> '{cats,enabled}' = 'true') execute function jc_private.cat_howto_add();

create or replace function public.jc_cat_protocol_json(p public.jc_cat_protocols, p_reader text) returns jsonb
language sql stable set search_path = public, pg_temp
as $$
  select jsonb_build_object(
           'id', p.id, 'title_en', p.title_en, 'title_ar', p.title_ar, 'line_en', p.line_en, 'line_ar', p.line_ar,
           'body_en', p.body_en, 'body_ar', p.body_ar, 'rows', p.rows, 'updated_at', p.updated_at,
           'recent', coalesce(p.marked_at > now() - interval '7 days', false))
         || case when p_reader in ('volunteer', 'coordinator') then jsonb_build_object('audience', p.audience, 'howto', p.howto) else '{}'::jsonb end
         || case when p_reader = 'coordinator' then jsonb_build_object('hidden', p.hidden, 'sort', p.sort, 'marked_at', p.marked_at,
                                                                       'created_at', p.created_at) else '{}'::jsonb end;
$$;
