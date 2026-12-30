-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- CC-8a (contract docs/plans/CC-8a-contract.md, plan docs/plans/CC-8-plan.md): the database for the Protocols tab in Community Cats.
-- Pages written by Cats coordinators, each marked for everyone or for the programme only. No screen uses this yet (CC-8c), and no page
-- is written here.
--
-- 1. New table jc_cat_protocols: the Info page's fields (jc_info_pages, R6a) plus `audience`, which has no default, so a page can't be
--    saved without the choice. Its own table: one missed filter on a shared one would show programme pages on The Community.
-- 2. New functions for signed-in people:
--    jc_cat_protocols_public()                          residents: the pages for everyone that aren't hidden. Says nothing of others
--    jc_cat_protocols_programme()                       volunteers: programme pages too, none hidden · coordinators and community
--                                                       admins: every page
--    jc_cat_protocol_save(p_id, p_page, p_seen, p_mark) coordinators: add (p_id null) / change; STALE when someone saved since p_seen;
--                                                       p_mark = show "Updated" for 7 days
--    jc_cat_protocol_hide(p_id, p_hidden)               coordinators: hide / show. There is no deleting
--    jc_cat_protocol_move(p_id, p_up)                   coordinators: one place up / down
--    With Cats off, the functions answer MODULE_OFF to anyone who may call them; someone who isn't a coordinator or community admin still
--    gets NOT_ADMIN from save, hide and move. Signatures are fixed once live.
--    Internal (no client role): jc_cat_protocol_json. Text and buttons go through R6a's jc_info_text and jc_info_rows_check, unchanged.
-- Only adds: no existing function is replaced and no existing row is touched.
-- Rollback: tests/sql/rollback/20261230160000_cc8a_cat_protocols.down.sql (it deletes the pages written).

set local lock_timeout = '5s';

-- ---------- 1. table ----------
create table public.jc_cat_protocols (
  id            uuid primary key default gen_random_uuid(),
  community_id  text not null references public.jc_communities(id),
  audience      text not null check (audience in ('everyone', 'programme')),   -- no default, on purpose
  sort          int not null default 0,
  title_en      text not null check (char_length(title_en) between 1 and 60),
  title_ar      text check (char_length(title_ar) between 1 and 60),
  line_en       text check (char_length(line_en) between 1 and 100),
  line_ar       text check (char_length(line_ar) between 1 and 100),
  body_en       text check (char_length(body_en) between 1 and 4000),
  body_ar       text check (char_length(body_ar) between 1 and 4000),
  rows          jsonb not null default '[]' check (jsonb_typeof(rows) = 'array' and jsonb_array_length(rows) <= 40),
  hidden        boolean not null default false,
  marked_at     timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
comment on table public.jc_cat_protocols is
  'Community Cats protocol pages (CC-8a). Read and written only through the jc_cat_protocol functions.';
alter table public.jc_cat_protocols enable row level security;
revoke all on table public.jc_cat_protocols from public, anon, authenticated, service_role;
create index jc_cat_protocols_order on public.jc_cat_protocols (community_id, sort, created_at);

-- ---------- 2. internal helper (no client role) ----------
-- A page as json, for 'resident', 'volunteer' or 'coordinator'. A resident's page carries no audience and no order number: either
-- would show that there are pages they can't read.
create function public.jc_cat_protocol_json(p public.jc_cat_protocols, p_reader text) returns jsonb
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
revoke all on function public.jc_cat_protocol_json(public.jc_cat_protocols, text) from public, anon, authenticated, service_role;

-- ---------- 3. reading ----------
create function public.jc_cat_protocols_public() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_comm text;
begin
  select o_community into v_comm from jc_me();
  perform jc_module_on(v_comm, 'cats');
  return coalesce((
    select jsonb_agg(jc_cat_protocol_json(p, 'resident') order by p.sort, p.created_at, p.id)
      from jc_cat_protocols p
     where p.community_id = v_comm and p.audience = 'everyone' and not p.hidden), '[]'::jsonb);
end;
$$;

create function public.jc_cat_protocols_programme() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_comm text; v_coord boolean;
begin
  v_comm := jc_cat_reader();
  v_coord := jc_admin_has('cats');
  return coalesce((
    select jsonb_agg(jc_cat_protocol_json(p, case when v_coord then 'coordinator' else 'volunteer' end) order by p.sort, p.created_at, p.id)
      from jc_cat_protocols p
     where p.community_id = v_comm and (v_coord or not p.hidden)), '[]'::jsonb);
end;
$$;

-- ---------- 4. writing: coordinators and community admins ----------
create function public.jc_cat_protocol_save(p_id uuid, p_page jsonb, p_seen timestamptz, p_mark boolean) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_comm text; pg public.jc_cat_protocols; v_aud text;
  t_en text; t_ar text; l_en text; l_ar text; b_en text; b_ar text; v_rows jsonb;
begin
  v_comm := jc_assert_admin('cats');
  perform jc_module_on(v_comm, 'cats');
  -- the whole page, every save: an omitted optional field or `rows` is cleared
  if p_page is null or jsonb_typeof(p_page) <> 'object' or octet_length(p_page::text) > 60000 then
    raise exception 'BAD_FIELDS' using detail = 'page';
  end if;
  if exists (select 1 from jsonb_object_keys(p_page) kk
              where kk not in ('audience', 'title_en', 'title_ar', 'line_en', 'line_ar', 'body_en', 'body_ar', 'rows')) then
    raise exception 'BAD_FIELDS' using detail = 'page';
  end if;
  v_aud := p_page ->> 'audience';
  if v_aud is null or v_aud not in ('everyone', 'programme') then
    raise exception 'BAD_FIELDS' using detail = 'audience';
  end if;
  t_en := jc_info_text(p_page, 'title_en', 60, true);
  t_ar := jc_info_text(p_page, 'title_ar', 60, false);
  l_en := jc_info_text(p_page, 'line_en', 100, false);
  l_ar := jc_info_text(p_page, 'line_ar', 100, false);
  b_en := jc_info_text(p_page, 'body_en', 4000, false);
  b_ar := jc_info_text(p_page, 'body_ar', 4000, false);
  v_rows := jc_info_rows_check(coalesce(p_page -> 'rows', '[]'::jsonb));

  if p_id is null then
    -- one add at a time per community, so two coordinators can't both pass the cap. NO KEY UPDATE, as in R6a: it doesn't block the
    -- lock jc_admin_log_add's foreign key takes
    perform 1 from jc_communities where id = v_comm for no key update;
    if (select count(*) from jc_cat_protocols where community_id = v_comm) >= 30 then raise exception 'TOO_MANY'; end if;
    insert into jc_cat_protocols (community_id, audience, sort, title_en, title_ar, line_en, line_ar, body_en, body_ar, rows,
                                  marked_at, updated_at)
    values (v_comm, v_aud, coalesce((select max(sort) from jc_cat_protocols where community_id = v_comm), 0) + 1,
            t_en, t_ar, l_en, l_ar, b_en, b_ar, v_rows,
            case when coalesce(p_mark, false) then now() end, clock_timestamp())
    returning * into pg;
  else
    select * into pg from jc_cat_protocols where id = p_id and community_id = v_comm for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    -- to the millisecond: a browser Date keeps no more
    if p_seen is null or date_trunc('milliseconds', pg.updated_at) is distinct from date_trunc('milliseconds', p_seen) then
      raise exception 'STALE';
    end if;
    update jc_cat_protocols
       set audience = v_aud, title_en = t_en, title_ar = t_ar, line_en = l_en, line_ar = l_ar, body_en = b_en, body_ar = b_ar,
           rows = v_rows, marked_at = case when coalesce(p_mark, false) then now() else marked_at end,
           updated_at = clock_timestamp()   -- not now(): two saves in one transaction still get different stamps
     where id = pg.id
    returning * into pg;
  end if;
  perform jc_admin_log_add(v_comm, 'cat_protocol_save', jsonb_build_object('page', pg.id, 'audience', pg.audience));   -- never the text
  return jc_cat_protocol_json(pg, 'coordinator');
end;
$$;

create function public.jc_cat_protocol_hide(p_id uuid, p_hidden boolean) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; pg public.jc_cat_protocols;
begin
  v_comm := jc_assert_admin('cats');
  perform jc_module_on(v_comm, 'cats');
  if p_hidden is null then raise exception 'BAD_FIELDS' using detail = 'hidden'; end if;
  -- updated_at stays: hiding a page doesn't make another coordinator's open edit stale
  update jc_cat_protocols set hidden = p_hidden
   where id = p_id and community_id = v_comm and hidden <> p_hidden
  returning * into pg;
  if found then
    perform jc_admin_log_add(v_comm, 'cat_protocol_hide', jsonb_build_object('page', pg.id, 'hidden', p_hidden));
    return jc_cat_protocol_json(pg, 'coordinator');
  end if;
  select * into pg from jc_cat_protocols where id = p_id and community_id = v_comm;
  if not found then raise exception 'NOT_FOUND'; end if;
  return jc_cat_protocol_json(pg, 'coordinator');   -- already in that state: nothing to do
end;
$$;

-- One place up (p_up) or down in the coordinators' list, which holds every page. Numbers the pages 1..n first, so equal numbers can't
-- stick. Not logged. Returns that list.
create function public.jc_cat_protocol_move(p_id uuid, p_up boolean) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; v_pos int; v_to int;
begin
  v_comm := jc_assert_admin('cats');
  perform jc_module_on(v_comm, 'cats');
  if p_up is null then raise exception 'BAD_FIELDS' using detail = 'up'; end if;
  perform 1 from jc_communities where id = v_comm for no key update;   -- one reorder at a time per community
  update jc_cat_protocols p set sort = o.rn
    from (select id, row_number() over (order by sort, created_at, id) rn
            from jc_cat_protocols where community_id = v_comm) o
   where p.id = o.id and p.sort <> o.rn;
  select sort into v_pos from jc_cat_protocols where id = p_id and community_id = v_comm;
  if not found then raise exception 'NOT_FOUND'; end if;
  v_to := v_pos + case when p_up then -1 else 1 end;
  if exists (select 1 from jc_cat_protocols where community_id = v_comm and sort = v_to) then
    update jc_cat_protocols set sort = case sort when v_pos then v_to else v_pos end
     where community_id = v_comm and sort in (v_pos, v_to);
  end if;
  return jc_cat_protocols_programme();
end;
$$;

revoke all on function public.jc_cat_protocols_public(), public.jc_cat_protocols_programme(),
  public.jc_cat_protocol_save(uuid, jsonb, timestamptz, boolean), public.jc_cat_protocol_hide(uuid, boolean),
  public.jc_cat_protocol_move(uuid, boolean) from public, anon, service_role;
grant execute on function public.jc_cat_protocols_public(), public.jc_cat_protocols_programme(),
  public.jc_cat_protocol_save(uuid, jsonb, timestamptz, boolean), public.jc_cat_protocol_hide(uuid, boolean),
  public.jc_cat_protocol_move(uuid, boolean) to authenticated;
