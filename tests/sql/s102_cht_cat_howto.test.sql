-- s102 — CHT: the Commons How To pages (contract docs/plans/CHT-contract.md rows 2 to 6). Migration: 20270104110000_cht_cat_howto.sql.
-- Own communities (testville102*), never a real one. Every text here is made up.
do $t$
declare
  a constant text := 'testville102'; b constant text := 'testville102b'; c constant text := 'testville102c'; d constant text := 'testville102d'; own constant text := 'testville102e';
  co constant uuid := '00000000-0000-4000-8000-000000010201'; vo constant uuid := '00000000-0000-4000-8000-000000010202';
  re constant uuid := '00000000-0000-4000-8000-000000010203'; ad constant uuid := '00000000-0000-4000-8000-000000010204';
  e text; v text; j jsonb; p2 uuid; n0 int; r text;
  on_ constant jsonb := '{"cats":{"enabled":true}}'; off_ constant jsonb := '{"cats":{"enabled":false}}';
begin
  foreach e in array array[
    $f$create function @do(u uuid, q text) returns text language plpgsql as $b$ declare r text; begin
         perform set_config('request.jwt.claims', case when u is null then '' else json_build_object('sub', u, 'role', 'authenticated')::text end, true);
         if u is null then execute 'set local role anon'; else execute 'set local role authenticated'; end if;
         begin execute q into r; exception when others then r := sqlerrm; end;
         execute 'reset role'; perform set_config('request.jwt.claims', '', true); return r; end $b$ $f$,
    $f$create function @t(p_label text, p_got text, p_want text) returns void language plpgsql as $b$ begin
         if p_got is distinct from p_want then raise exception 'FAIL % got: % | want: %', p_label, p_got, p_want; end if;
         perform set_config('s102.k', (coalesce(nullif(current_setting('s102.k', true), ''), '0')::int + 1)::text, true); end $b$ $f$,
    -- a community's pages in order: name, who for, * = from Commons, - = hidden
    $f$create function @pages(c text) returns text language sql as $b$ select coalesce(string_agg(title_en || ':' || left(audience, 1) || case when howto then '*' else '' end
         || case when hidden then '-' else '' end, ' ' order by sort, created_at, id), '') from jc_cat_protocols where community_id = c $b$ $f$,
    -- the same as this person is given it: the mark as the app reads it, ? = not told
    $f$create function @read(u uuid, fn text) returns text language plpgsql as $b$ declare r text := @do(u, format('select public.%I()', fn)); begin
         if r is null or r not like '[%' then return r; end if;
         return (select coalesce(string_agg((x ->> 'title_en') || ':' || coalesce(x ->> 'howto', '?'), ' ' order by o), '') from jsonb_array_elements(r::jsonb) with ordinality t(x, o)); end $b$ $f$
  ] loop execute replace(e, '@', 'pg_temp.s102_'); end loop;
  perform pg_temp.s102_t('H01 the migration brings no text', (select count(*) from jc_cat_howto_defaults)::text, '0');
  select count(*) into n0 from jc_cat_protocols;

  -- ---------- nothing stored: Cats switches on all the same ----------
  insert into jc_communities (id, name_en, map_lat, map_lng, modules) values (d, d, 24.53, 54.43, on_);
  perform pg_temp.s102_t('H02 no defaults, no pages', pg_temp.s102_pages(d), '');

  insert into jc_cat_howto_defaults (sort, title_en, title_ar, line_en, line_ar, body_en, body_ar)
  select i, 'H' || i, 'ص' || i, 'Line ' || i, 'سطر ' || i, '- Text ' || i || ' (sample)', '- نص ' || i || ' (مثال)' from unnest(array[3, 1, 2]) i;
  perform pg_temp.s102_t('H03 filling the defaults writes no page anywhere', (select count(*) from jc_cat_protocols)::text, n0::text);

  -- ---------- row 3: a new programme starts with them ----------
  insert into jc_communities (id, name_en, map_lat, map_lng, modules) values (a, a, 24.53, 54.43, on_), (b, b, 24.53, 54.43, '{}'), (c, c, 24.53, 54.43, off_);
  perform pg_temp.s102_t('H04 a new community with Cats on', pg_temp.s102_pages(a), 'H1:p* H2:p* H3:p*');
  perform pg_temp.s102_t('H05 without Cats', pg_temp.s102_pages(b) || '|' || pg_temp.s102_pages(c), '|');
  perform pg_temp.s102_t('H06 both languages, word for word', (select count(*) from jc_cat_protocols p join jc_cat_howto_defaults h using (sort, title_en, title_ar, line_en, line_ar, body_en, body_ar)
    where p.community_id = a and p.rows = '[]' and p.marked_at is null)::text, '3');
  update jc_communities set modules = '{"events":{"enabled":true}}' where id = b;
  perform pg_temp.s102_t('H07 another section switched on', pg_temp.s102_pages(b), '');
  update jc_communities set modules = modules || on_ where id in (b, c);
  perform pg_temp.s102_t('H08 Cats switched on later', pg_temp.s102_pages(b) || '|' || pg_temp.s102_pages(c), 'H1:p* H2:p* H3:p*|H1:p* H2:p* H3:p*');

  -- ---------- rows 2 and 5: the coordinators' own, and their changes ----------
  insert into auth.users (id, email) select x, 'u' || right(x::text, 4) || chr(64) || 's102.test' from unnest(array[co, vo, re, ad]) x;
  insert into jc_accounts (user_id, community_id, display_name) select x, a, 'Person (sample)' from unnest(array[co, vo, re, ad]) x;
  insert into jc_module_admins (user_id, community_id, scope) values (co, a, 'cats'), (vo, a, 'cats_vol'), (ad, a, 'community');
  v := pg_temp.s102_do(co, $q$select public.jc_cat_protocol_save(null, '{"audience": "programme", "title_en": "Own"}', null, false)$q$);
  perform pg_temp.s102_t('H09 a coordinator''s own page isn''t from Commons', v::jsonb ->> 'howto', 'false');
  v := pg_temp.s102_do(co, $q$select public.jc_cat_protocol_save(null, '{"audience": "programme", "title_en": "Claims", "howto": true}', null, false)$q$);
  perform pg_temp.s102_t('H10 nobody sets the mark', v, 'BAD_FIELDS');
  select id into p2 from jc_cat_protocols where community_id = a and title_en = 'H2';
  v := pg_temp.s102_do(co, format('select public.jc_cat_protocol_save(%L, %L, %L, true)', p2,
    '{"audience": "programme", "title_en": "Renamed", "title_ar": "اسم جديد", "line_en": "New line", "body_en": "New text"}', (select updated_at from jc_cat_protocols where id = p2)));
  perform pg_temp.s102_t('H11 text and names changed, the mark stays', concat_ws(' ', v::jsonb ->> 'title_en', v::jsonb ->> 'title_ar', v::jsonb ->> 'body_en', v::jsonb ->> 'howto'), 'Renamed اسم جديد New text true');
  v := pg_temp.s102_do(ad, format('select public.jc_cat_protocol_move(%L, true)', p2));
  perform pg_temp.s102_t('H12 moved up by a community admin; a volunteer reads it so', pg_temp.s102_read(vo, 'jc_cat_protocols_programme'), 'Renamed:true H1:true H3:true Own:false');
  perform pg_temp.s102_t('H13 the new text reaches the volunteer', (select x ->> 'body_en' from jsonb_array_elements(pg_temp.s102_do(vo, 'select public.jc_cat_protocols_programme()')::jsonb) x
    where x ->> 'id' = p2::text), 'New text');

  -- ---------- row 6: residents, and the stored defaults ----------
  perform pg_temp.s102_t('H14 a resident gets none of them', pg_temp.s102_do(re, 'select public.jc_cat_protocols_public()'), '[]');
  perform pg_temp.s102_t('H15 nor the programme''s list', pg_temp.s102_read(re, 'jc_cat_protocols_programme'), 'NOT_ADMIN');
  foreach r in array array['jc_cat_protocol_hide(%L, true)', 'jc_cat_protocol_move(%L, false)', 'jc_cat_protocol_save(%L, ''{"audience": "everyone", "title_en": "X"}'', now(), false)'] loop
    perform pg_temp.s102_t('H16 a volunteer changes nothing: ' || r, pg_temp.s102_do(vo, format('select public.' || r, p2)), 'NOT_ADMIN');
  end loop;
  update jc_cat_protocols set audience = 'everyone' where community_id = a and title_en = 'H3';
  perform pg_temp.s102_t('H17 opened to everyone: a resident isn''t told where it came from', pg_temp.s102_read(re, 'jc_cat_protocols_public'), 'H3:?');
  foreach r in array array['select title_en from public.jc_cat_howto_defaults', 'delete from public.jc_cat_howto_defaults returning title_en',
                           'update public.jc_cat_howto_defaults set title_en = ''X'' returning title_en',
                           'insert into public.jc_cat_howto_defaults values (9, ''X'', ''X'', ''X'', ''X'', ''X'', ''X'') returning title_en'] loop
    perform pg_temp.s102_t('H18 signed out: ' || r, pg_temp.s102_do(null, r), 'permission denied for table jc_cat_howto_defaults');
    perform pg_temp.s102_t('H19 a community admin: ' || r, pg_temp.s102_do(ad, r), 'permission denied for table jc_cat_howto_defaults');
  end loop;
  perform pg_temp.s102_t('H20 the function is nobody''s', (select string_agg(x || ' ' || has_function_privilege(x, 'jc_private.cat_howto_add()', 'execute'), ', ')
    from unnest(array['anon', 'authenticated', 'service_role']) x), 'anon false, authenticated false, service_role false');

  -- ---------- row 4: once, and never over what is there ----------
  select string_agg(t::text, ' ' order by t.id) into v from jc_cat_protocols t where community_id = a;
  update jc_communities set modules = off_ where id = a;
  update jc_communities set modules = on_ where id = a;
  update jc_communities set modules = modules || '{"pets":{"enabled":true}}', name_en = 'Renamed (sample)' where id = a;
  perform pg_temp.s102_t('H21 off and on: every page exactly as the coordinators left it', (select string_agg(t::text, ' ' order by t.id) from jc_cat_protocols t where community_id = a), v);
  update jc_cat_protocols set hidden = true where community_id = b;
  update jc_communities set modules = off_ where id = b;
  update jc_communities set modules = on_ where id = b;
  perform pg_temp.s102_t('H22 hidden ones count', pg_temp.s102_pages(b), 'H1:p*- H2:p*- H3:p*-');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules) values (own, own, 24.53, 54.43, off_);
  insert into jc_cat_protocols (community_id, audience, sort, title_en) values (own, 'programme', 1, 'Ours');
  update jc_communities set modules = on_ where id = own;
  perform pg_temp.s102_t('H23 a programme with only its own pages gets nothing', pg_temp.s102_pages(own), 'Ours:p');
  begin insert into jc_cat_howto_defaults values (31, 'X', 'X', 'X', 'X', 'X', 'X'); r := 'stored'; exception when check_violation then r := 'refused'; end;
  perform pg_temp.s102_t('H24 never more than 30', r, 'refused');
  update jc_communities set modules = modules || '{"pets":{"enabled":true}}' where id = d;
  perform pg_temp.s102_t('H25 Cats on already, without pages: another section''s switch adds nothing', pg_temp.s102_pages(d), '');
  delete from jc_cat_protocols where community_id = a;
  v := pg_temp.s102_do(ad, $q$select public.jc_admin_module_set('cats', false)$q$);
  perform pg_temp.s102_t('H26 the app''s own switch, off', (v::jsonb #>> '{cats,enabled}') || pg_temp.s102_pages(a), 'false');
  v := pg_temp.s102_do(ad, $q$select public.jc_admin_module_set('cats', true)$q$);
  perform pg_temp.s102_t('H27 and on, by a community admin', (v::jsonb #>> '{cats,enabled}') || ' ' || pg_temp.s102_pages(a), 'true H1:p* H2:p* H3:p*');
  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + current_setting('s102.k')::int)::text, true);
  raise notice 's102_cht_cat_howto: % checks passed', current_setting('s102.k');
end $t$;
