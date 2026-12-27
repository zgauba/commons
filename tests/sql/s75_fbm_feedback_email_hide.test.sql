-- FBM — the owner's feedback email in the Commons look, and who may touch a Cats entry or read an ad when an account has
-- been deleted (contract docs/plans/FBM-contract.md; its rows cite the names below).
--   FM01 sender, Reply-To, subject (one and several) · FM02 HTML + plain text, both name the homes · FM03 home labels:
--     cleaned, one line each, escaped, not turned into links · FM04 message, page, contact in no part of the request
--   FM05 brand: hosted pictures only, no tagline, dark version · FM06 one email an hour · FM07 a failed email goes again,
--     whole; a long list is cut without breaking an escape · FM08 definer / search_path / grants unchanged
--   HD01 another volunteer can't hide (or show) an orphaned entry, every kind · HD02 can_hide is false, never null
--   HD03 a coordinator still can · HD04 an author within 24 h still can, after 24 h not
--   HD05 hidden by a coordinator, who then deletes their account: the author can neither hide it again nor show it
--   MG01 an ad whose poster deleted their account, every state: refused like any ad you can't see, home or no home
--   MG02 a poster still sees their own, every state · MG03 other members: visible ads yes, the rest no
--   MG04 a Marketplace admin still finds a reported / hidden ad in their queue, poster gone or not
-- Own community (testville75). The email job is global, so the run first marks other communities' unsent feedback as sent
-- (the job itself would do the same; rolled back) and nothing here depends on how much of it there is. Feedback committed
-- live while the slice runs can still fail it spuriously, as in s11.
-- HD01 / HD02 / MG01 collect every case that fails before raising, so one run against the old functions names them all.

do $t$
declare
  c1 uuid := '00000000-0000-4000-8000-000000007501';  -- community admin
  co uuid := '00000000-0000-4000-8000-000000007502';  -- Cats coordinator
  cx uuid := '00000000-0000-4000-8000-000000007503';  -- second coordinator, deletes their account
  vo uuid := '00000000-0000-4000-8000-000000007504';  -- Cats volunteer
  au uuid := '00000000-0000-4000-8000-000000007505';  -- volunteer who logs, then deletes their account
  dl uuid := '00000000-0000-4000-8000-000000007506';  -- posts ads, then deletes their account
  po uuid := '00000000-0000-4000-8000-000000007507';  -- posts the same ads, stays
  me uuid := '00000000-0000-4000-8000-000000007508';  -- member with a home
  nh uuid := '00000000-0000-4000-8000-000000007509';  -- member without a home
  ma uuid := '00000000-0000-4000-8000-00000000750a';  -- Marketplace admin, with a home
  k int := 0; s text; tok text; v jsonb; b jsonb; b_unread int; v_ref bigint; n int; v_bad text; h text; e text; u uuid;
  gone jsonb := '{}'; ads jsonb := '{}';
  orphan jsonb := '{}'; own jsonb := '{}'; v_id uuid; a1 uuid; st1 uuid; cat1 uuid;
  hostile constant text := 'Apartment 9, <a href="https://x.test">''Tower''</a> & Co · North';
  kinds constant text[] := array['visit', 'sighting', 'incident'];
  -- every way an ad can stand; the first three are what neighbours see while the poster lives here
  states constant text[] := array['open', 'lending', 'lent', 'paused', 'hidden', 'sold', 'given', 'closed', 'expired', 'removed'];
begin
  execute $f$create function pg_temp.s75_as(u uuid) returns void language sql as
    $b$ select set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $b$$f$;
  execute $f$create function pg_temp.s75_err(q text) returns text language plpgsql as
    $b$ begin execute q; return null; exception when others then return sqlerrm; end $b$$f$;
  execute $f$create function pg_temp.s75_mail(p_ref bigint) returns jsonb language sql as
    $b$ select convert_from(q.body, 'utf8')::jsonb from net.http_request_queue q where q.id = p_ref $b$$f$;
  execute $f$create function pg_temp.s75_log(p_kind text, p_st uuid) returns uuid language sql as $b$
    select case p_kind
      when 'visit' then (jc_cat_visit_add(p_st, '{"food": true}') #>> '{visit,id}')::uuid
      when 'sighting' then (jc_cat_sighting_add('{"description": "Grey tabby", "lat": 24.531, "lng": 54.431}') #>> '{sighting,id}')::uuid
      when 'incident' then (jc_cat_incident_add('{"outcome": "injured", "description": "Black cat", "lat": 24.531, "lng": 54.431}') #>> '{incident,id}')::uuid
    end $b$$f$;
  -- one ad of p_poster in the given state, inserted directly (every table check still applies)
  execute $f$create function pg_temp.s75_ad(p_poster uuid, p_st text) returns uuid language plpgsql as $b$
    declare v_id uuid := gen_random_uuid(); bo boolean := p_st in ('lending', 'lent', 'paused');
            st text := case when p_st in ('lending', 'lent', 'paused', 'hidden') then 'open' else p_st end;
            kd text := case when p_st in ('lending', 'lent', 'paused') then 'borrow' when p_st = 'given' then 'free' else 'sale' end;
    begin
      insert into jc_market_listings (id, community_id, poster, home_id, kind, category, title, description, price_aed, contact,
                                      state, hidden_at, hidden_reason, expires_at, closed_at, lending_until, paused_at, paused_why)
      select v_id, m.community_id, p_poster, m.home_id, kd, 'other', 'Ad ' || p_st, 'About it',
             case when kd = 'sale' then 5 end, case when st = 'open' then '+971500000075' end, st,
             case when p_st = 'hidden' then now() end, case when p_st = 'hidden' then 'other' end,
             case when not bo then now() + interval '30 days' end, case when st <> 'open' then now() end,
             case when bo then now() + interval '90 days' end,
             case when p_st = 'paused' then now() end, case when p_st = 'paused' then 'lender' end
        from jc_home_members m where m.user_id = p_poster;
      if p_st = 'lent' then
        insert into jc_market_loans (id, listing_id, community_id, state, requested_at, decided_at)
        values (gen_random_uuid(), v_id, 'testville75', 'active', now(), now());
      end if;
      return v_id;
    end $b$$f$;
  execute 'grant execute on function pg_temp.s75_as(uuid), pg_temp.s75_err(text), pg_temp.s75_log(text, uuid) to authenticated';

  -- ---------- fixtures (as postgres) ----------
  insert into auth.users (id, email) values (c1, 'c1@s75.test'), (co, 'co@s75.test'), (cx, 'cx@s75.test'),
    (vo, 'vo@s75.test'), (au, 'au@s75.test'), (dl, 'dl@s75.test'), (po, 'po@s75.test'), (me, 'me@s75.test'),
    (nh, 'nh@s75.test'), (ma, 'ma@s75.test');
  insert into jc_communities (id, name_en, map_lat, map_lng, modules) values
    ('testville75', 'Testville 75', 24.53, 54.43, '{"cats": {"enabled": true}, "marketplace": {"enabled": true}, "borrow": {"enabled": true}}');
  insert into jc_villages (community_id, key, name_en) values ('testville75', 'north', 'North');
  perform jc_code_set('testville75', 'join', 'S75-JOIN-CODE-01');

  -- ==================== PART 1: the email ====================
  -- global email set-up, no community: neutralised for the run, rolled back (as s11)
  delete from vault.secrets where name in ('jc_resend_api_key', 'jc_feedback_to');
  perform vault.create_secret('re_test_key_s75', 'jc_resend_api_key');
  perform vault.create_secret('owner@s75.test', 'jc_feedback_to');
  delete from jc_maintenance_log where job like 'feedback%';
  update jc_feedback set notified_at = now() - interval '1 day' where notified_at is null;
  select count(*) into b_unread from jc_feedback where read_at is null;

  -- one message
  insert into jc_feedback (community_id, kind, body, home_label) values ('testville75', 'idea', 'QUOKKABODY zero', 'Villa 7 · North');
  if jc_private.feedback_notify() <> 1 then raise exception 'FAIL FM00a one message'; end if;
  select ref into v_ref from jc_maintenance_log where job = 'feedback_notify' and ref is not null;
  b := pg_temp.s75_mail(v_ref);
  if b ->> 'from' is distinct from 'Commons <feedback@commons.ae>' then raise exception 'FAIL FM01a from: %', b ->> 'from'; end if;
  if b ->> 'subject' is distinct from '1 new message in your Feedback Inbox' or coalesce(b ->> 'text', '') not like '1 new message (%'
     or strpos(coalesce(b ->> 'html', ''), '>1 new message</h1>') = 0 then raise exception 'FAIL FM01f one message: %', b ->> 'subject'; end if;
  update jc_maintenance_log set at = now() - interval '2 hours', ref = null where ref = v_ref;    -- an hour later
  update jc_feedback set notified_at = now() - interval '2 hours 1 minute' where community_id = 'testville75';
  k := k + 3;

  -- three
  insert into jc_feedback (community_id, kind, body, page, home_label, contact_via, contact_user, contact_whatsapp) values
    ('testville75', 'idea', 'QUOKKABODY one', '/quokkapage/', hostile, 'whatsapp', vo, '+971500000099'),
    ('testville75', 'help_question', 'QUOKKABODY two', '/quokkapage/', 'Apartment 3; Villa 99,' || E' zebra\u202Etail.example\n x．y。z｡w a@b · North', 'email', vo, null),
    ('testville75', 'other', 'QUOKKABODY three', null, null, null, null, null);
  if jc_private.feedback_notify() <> 3 then raise exception 'FAIL FM00b batch'; end if;
  select ref into v_ref from jc_maintenance_log where job = 'feedback_notify' and ref is not null;
  b := pg_temp.s75_mail(v_ref);
  if b is null then raise exception 'FAIL FM00c no request queued for ref %', v_ref; end if;
  k := k + 2;

  if b ->> 'reply_to' is distinct from 'hello@commons.ae' then raise exception 'FAIL FM01b reply_to: %', b ->> 'reply_to'; end if;
  if b -> 'to' is distinct from '["owner@s75.test"]'::jsonb then raise exception 'FAIL FM01c to: %', b -> 'to'; end if;
  if b ->> 'subject' is distinct from '3 new messages in your Feedback Inbox' then raise exception 'FAIL FM01d subject: %', b ->> 'subject'; end if;
  if b::text ~* 'resend\.dev|no-?reply|[a-z]+ commons <' then raise exception 'FAIL FM01e an old sender or name'; end if;
  k := k + 4;

  h := b ->> 'html';
  if h is null or h !~ '^<!DOCTYPE html>' or h !~ '</html>$' then raise exception 'FAIL FM02a html: %', left(h, 80); end if;
  if coalesce(b ->> 'text', '') not like '3 new messages (' || (4 + b_unread) || ' unread) from %' then raise exception 'FAIL FM02b text: %', b ->> 'text'; end if;
  if strpos(h, 'No home yet</div>') = 0 and strpos(h, '<div>No home yet') = 0 or strpos(b ->> 'text', 'No home yet') = 0 then
    raise exception 'FAIL FM02c homes'; end if;
  if strpos(h, '3 new messages</h1>') = 0 or strpos(h, (4 + b_unread) || ' unread in total.') = 0 then raise exception 'FAIL FM02d counts in the html'; end if;
  if strpos(h, 'href="https://commons.ae/admin/?tab=community"') = 0 or strpos(b ->> 'text', 'https://commons.ae/admin/?tab=community') = 0
     or strpos(h, 'Organizer Tools → Community → Feedback Inbox') = 0
     or strpos(b ->> 'text', 'Organizer Tools → Community → Feedback Inbox') = 0 then raise exception 'FAIL FM02e link or path'; end if;
  k := k + 5;

  if strpos(replace(h, '&#8203;', ''), 'Apartment 9, &lt;a href=&quot;https://x.test&quot;&gt;&#39;Tower&#39;&lt;/a&gt; &amp; Co · North') = 0 then
    raise exception 'FAIL FM03a not escaped'; end if;
  if strpos(h, '<a href="https://x.') > 0 or (select count(*) from regexp_matches(h, '<a ', 'g')) <> 1 then
    raise exception 'FAIL FM03b a home label made a link'; end if;
  if strpos(b ->> 'text', hostile) = 0 then raise exception 'FAIL FM03c text keeps the label as typed'; end if;
  -- ";" can't start another home, line breaks and direction marks are gone, three homes = three lines
  if strpos(b ->> 'text', 'Apartment 3, Villa 99, zebratail.example x．y。z｡w a@b · North') = 0 or strpos(h, '<div>Villa 99') > 0
     or (select count(*) from regexp_matches(h, '<div>', 'g')) <> 3 then raise exception 'FAIL FM03d one label, one line'; end if;
  -- an invisible break after each dot (wide ones too), slash and @ of a label, in the HTML only
  if strpos(h, 'zebratail.&#8203;example') = 0 or strpos(h, 'zebratail.example') > 0 or strpos(h, 'x．&#8203;y。&#8203;z｡&#8203;w') = 0
     or strpos(h, 'https:/&#8203;/&#8203;x.&#8203;test') = 0 or strpos(h, 'a@&#8203;b') = 0
     or strpos(b ->> 'text', chr(8203)) > 0 or strpos(h, 'name="format-detection" content="telephone=no') = 0 then
    raise exception 'FAIL FM03e a label can become a link'; end if;
  k := k + 5;

  if exists (select 1 from net.http_request_queue q where q.id = v_ref
              and concat_ws(' ', q.url, q.headers::text, convert_from(q.body, 'utf8')) ~* 'quokka|500000099|whatsapp|vo@s75|7504') then
    raise exception 'FAIL FM04 message, page or contact in the request'; end if;
  if (select count(*) from jc_feedback where community_id = 'testville75' and contact_whatsapp = '+971500000099') <> 1 then
    raise exception 'FAIL FM04b the sentinel was not stored'; end if;
  k := k + 2;

  if exists (select 1 from regexp_matches(h, 'src="([^"]*)"', 'g') m
              where m[1] not in ('https://commons.ae/assets/email/ring.png', 'https://commons.ae/assets/email/wordmark-en.png',
                                 'https://commons.ae/assets/email/icon-tools.png'))
     or (select count(*) from regexp_matches(h, '<img ', 'g')) <> 3
     or (select count(*) from regexp_matches(h, '<img [^>]*alt="', 'g')) <> 3 or strpos(h, 'alt="Commons"') = 0 then
    raise exception 'FAIL FM05a pictures'; end if;
  if h ~* '<svg|<link|<script|@font-face|@import|has in common' then raise exception 'FAIL FM05b svg / font / tagline'; end if;
  if strpos(h, 'prefers-color-scheme:dark') = 0 then raise exception 'FAIL FM05c no dark version'; end if;
  k := k + 3;

  insert into jc_feedback (community_id, kind, body, home_label)
    select 'testville75', 'idea', 'QUOKKABODY more', 'Home ' || g || ' ' || repeat('&', 100) from generate_series(1, 6) g;
  if jc_private.feedback_notify() <> 0 then raise exception 'FAIL FM06a a second email within the hour'; end if;
  if (select count(*) from jc_feedback where community_id = 'testville75' and notified_at is null) <> 6 then
    raise exception 'FAIL FM06b waiting rows were marked'; end if;
  k := k + 2;

  insert into net._http_response (id, status_code, content, created) values (v_ref, 403, 'refused', now());
  update jc_maintenance_log set at = now() - interval '2 hours' where ref = v_ref;
  update jc_feedback set notified_at = now() - interval '2 hours' where notified_at = now() and community_id = 'testville75';  -- not s11's batch
  if jc_private.feedback_notify() <> 9 then raise exception 'FAIL FM07a failed batch + new'; end if;
  if (select count(*) from jc_maintenance_log where job = 'feedback_notify' and error like 'email ' || v_ref || ' failed: 403%') <> 1 then
    raise exception 'FAIL FM07b failure not logged once'; end if;
  select ref into v_ref from jc_maintenance_log where job = 'feedback_notify' and ref is not null;
  b := pg_temp.s75_mail(v_ref); h := b ->> 'html';
  if h is null or strpos(h, '…') = 0 or strpos(coalesce(b ->> 'text', ''), '…') = 0 then raise exception 'FAIL FM07c long list not cut'; end if;
  if strpos(regexp_replace(h, '&(amp|lt|gt|quot|#39|#8203);', '', 'g'), '&') > 0 then raise exception 'FAIL FM07d a broken escape'; end if;
  if length(split_part(split_part(b ->> 'text', ' unread) from ', 2), E'.\n\n', 1)) is distinct from 401 then raise exception 'FAIL FM07e cut length'; end if;
  k := k + 5;

  if not exists (select 1 from pg_proc where oid = 'jc_private.feedback_notify()'::regprocedure and prosecdef
                  and proconfig = array['search_path=""'] and provolatile = 'v' and prorettype = 'integer'::regtype)
     or has_function_privilege('authenticated', 'jc_private.feedback_notify()', 'execute')
     or has_function_privilege('anon', 'jc_private.feedback_notify()', 'execute')
     or has_function_privilege('service_role', 'jc_private.feedback_notify()', 'execute') then raise exception 'FAIL FM08a feedback_notify'; end if;
  if (select count(*) from pg_proc where oid in ('public.jc_cat_log_hide(text, uuid, boolean)'::regprocedure,
        'public.jc_cat_log_json(text, uuid, boolean, uuid)'::regprocedure)
        and prosecdef and proconfig = array['search_path=public, pg_temp'] and prorettype = 'jsonb'::regtype) <> 2
     or not has_function_privilege('authenticated', 'public.jc_cat_log_hide(text, uuid, boolean)', 'execute')
     or has_function_privilege('anon', 'public.jc_cat_log_hide(text, uuid, boolean)', 'execute')
     or has_function_privilege('authenticated', 'public.jc_cat_log_json(text, uuid, boolean, uuid)', 'execute')
     or has_function_privilege('anon', 'public.jc_cat_log_json(text, uuid, boolean, uuid)', 'execute') then
    raise exception 'FAIL FM08b hide / json'; end if;
  k := k + 2;

  -- ==================== PART 2: the Cats hide check ====================
  execute 'set local role authenticated';
  foreach s in array array[c1::text, co::text, cx::text, vo::text, au::text] loop
    perform pg_temp.s75_as(s::uuid); perform jc_join('testville75', 'S75-JOIN-CODE-01');
  end loop;
  perform pg_temp.jc_test_role(c1, 'community');
  foreach s in array array['cats:' || co, 'cats:' || cx, 'cats_vol:' || vo, 'cats_vol:' || au] loop
    perform pg_temp.s75_as(c1); tok := jc_module_admin_link_create(split_part(s, ':', 1)) ->> 'token';
    perform pg_temp.s75_as(split_part(s, ':', 2)::uuid); perform jc_module_admin_accept(tok);
  end loop;
  execute 'reset role';
  insert into jc_cat_areas (community_id, name) values ('testville75', 'Site') returning id into a1;
  insert into jc_cat_stations (community_id, num, area_id, lat, lng, landmark)
    values ('testville75', 1, a1, 24.53, 54.43, 'Gate') returning id into st1;
  insert into jc_cats (community_id, num, name) values ('testville75', 1, 'Tom') returning id into cat1;

  execute 'set local role authenticated';
  foreach s in array kinds loop
    perform pg_temp.s75_as(au); orphan := orphan || jsonb_build_object(s, pg_temp.s75_log(s, st1));
    perform pg_temp.s75_as(vo); own := own || jsonb_build_object(s, pg_temp.s75_log(s, st1));
  end loop;
  perform pg_temp.s75_as(cx);
  orphan := orphan || jsonb_build_object('vet', jc_cat_vet_add(jsonb_build_object('done', '["checkup"]'::jsonb, 'cats', jsonb_build_array(cat1))) #>> '{vet,id}');
  perform pg_temp.s75_as(au); perform jc_account_delete('DELETE');
  execute 'reset role';
  -- the vet entry's author deletes their account in HD05; orphan it here by hand
  update jc_cat_vet_visits set logged_by = null where id = (orphan ->> 'vet')::uuid;
  select count(*) into n from (
    select logged_by from jc_cat_visits where id = (orphan ->> 'visit')::uuid union all
    select logged_by from jc_cat_sightings where id = (orphan ->> 'sighting')::uuid union all
    select logged_by from jc_cat_incidents where id = (orphan ->> 'incident')::uuid) o where o.logged_by is null;
  if n <> 3 then raise exception 'FAIL HD00 deleting the account left % of 3 entries orphaned', n; end if;
  k := k + 1;

  -- HD02 can_hide: read before HD01, so a wrong hide can't mask it
  v_bad := '';
  foreach s in array kinds || 'vet'::text loop
    v := jc_cat_log_json(s, (orphan ->> s)::uuid, false, vo) -> 'can_hide';
    if v is distinct from 'false'::jsonb then v_bad := v_bad || ' ' || s || '=' || coalesce(v::text, 'missing'); end if;
    k := k + 1;
  end loop;
  -- HD01 another volunteer, hide and show, every kind (a try that wrongly succeeds is kept, and reported)
  execute 'set local role authenticated'; perform pg_temp.s75_as(vo);
  foreach s in array kinds || 'vet'::text loop
    if pg_temp.s75_err(format('select jc_cat_log_hide(%L, %L, true)', s, orphan ->> s)) is distinct from 'NOT_ADMIN' then
      v_bad := v_bad || ' ' || s || ':hidden'; end if;
    if pg_temp.s75_err(format('select jc_cat_log_hide(%L, %L, false)', s, orphan ->> s)) is distinct from 'NOT_ADMIN' then
      v_bad := v_bad || ' ' || s || ':shown'; end if;
    k := k + 2;
  end loop;
  if v_bad <> '' then raise exception 'FAIL HD01/HD02 a volunteer and an orphaned entry:%', v_bad; end if;

  -- HD03 a coordinator still can, every kind
  perform pg_temp.s75_as(co);
  foreach s in array kinds || 'vet'::text loop
    v := jc_cat_log_hide(s, (orphan ->> s)::uuid, true) -> s;
    if v -> 'hidden' is distinct from 'true'::jsonb or v -> 'can_hide' is distinct from 'true'::jsonb then
      raise exception 'FAIL HD03 coordinator % : %', s, v; end if;
    k := k + 1;
  end loop;

  -- HD04 an author within 24 h: hide, then show again
  perform pg_temp.s75_as(vo);
  foreach s in array kinds loop
    v := jc_cat_log_hide(s, (own ->> s)::uuid, true) -> s;
    if v -> 'hidden' is distinct from 'true'::jsonb or v -> 'can_hide' is distinct from 'true'::jsonb then
      raise exception 'FAIL HD04a own % : %', s, v; end if;
    v := jc_cat_log_hide(s, (own ->> s)::uuid, false) -> s;
    if v -> 'hidden' is distinct from 'false'::jsonb then raise exception 'FAIL HD04b own % back: %', s, v; end if;
    k := k + 2;
  end loop;

  -- HD05 a coordinator hides the author's entry, then deletes their account (hidden_by null): not the author's to undo,
  -- nor to hide again, which would put the author's name on the hide and let them show it next
  perform pg_temp.s75_as(cx);
  foreach s in array kinds loop perform jc_cat_log_hide(s, (own ->> s)::uuid, true); end loop;
  perform jc_account_delete('DELETE');
  execute 'reset role';
  select count(*) into n from (
    select hidden_at, hidden_by from jc_cat_visits where id = (own ->> 'visit')::uuid union all
    select hidden_at, hidden_by from jc_cat_sightings where id = (own ->> 'sighting')::uuid union all
    select hidden_at, hidden_by from jc_cat_incidents where id = (own ->> 'incident')::uuid) o
   where o.hidden_at is not null and o.hidden_by is null;
  if n <> 3 then raise exception 'FAIL HD05z % of 3 entries hidden with hidden_by null', n; end if;
  k := k + 1;
  execute 'set local role authenticated'; perform pg_temp.s75_as(vo);
  v_bad := '';
  foreach s in array kinds loop
    if pg_temp.s75_err(format('select jc_cat_log_hide(%L, %L, true)', s, own ->> s)) is distinct from 'NOT_ADMIN' then
      v_bad := v_bad || ' ' || s || ':hidden again'; end if;
    if pg_temp.s75_err(format('select jc_cat_log_hide(%L, %L, false)', s, own ->> s)) is distinct from 'NOT_ADMIN' then
      v_bad := v_bad || ' ' || s || ':shown'; end if;
    k := k + 2;
  end loop;
  if v_bad <> '' then raise exception 'FAIL HD05a the author and a coordinator''s hide:%', v_bad; end if;
  execute 'reset role';
  foreach s in array kinds loop
    if jc_cat_log_json(s, (own ->> s)::uuid, false, vo) -> 'can_hide' is distinct from 'false'::jsonb then
      raise exception 'FAIL HD05b % can_hide', s; end if;
    k := k + 1;
  end loop;

  -- HD04c after 24 h: not the author's any more (hides cleared first, so only the age decides)
  update jc_cat_visits set logged_at = now() - interval '25 hours', hidden_at = null, hidden_by = null where id = (own ->> 'visit')::uuid;
  update jc_cat_sightings set logged_at = now() - interval '25 hours', hidden_at = null, hidden_by = null where id = (own ->> 'sighting')::uuid;
  update jc_cat_incidents set logged_at = now() - interval '25 hours', hidden_at = null, hidden_by = null where id = (own ->> 'incident')::uuid;
  execute 'set local role authenticated'; perform pg_temp.s75_as(vo);
  foreach s in array kinds loop
    if pg_temp.s75_err(format('select jc_cat_log_hide(%L, %L, true)', s, own ->> s)) is distinct from 'NOT_ADMIN' then
      raise exception 'FAIL HD04c % after 24 h', s; end if;
    k := k + 1;
  end loop;
  execute 'reset role';

  -- ==================== PART 3: one ad ====================
  execute 'set local role authenticated';
  foreach s in array array[dl || ':21', po || ':22', me || ':23', ma || ':24', nh || ':'] loop
    perform pg_temp.s75_as(split_part(s, ':', 1)::uuid); perform jc_join('testville75', 'S75-JOIN-CODE-01');
    if split_part(s, ':', 2) <> '' then perform jc_home_claim('north', 'villa', null, split_part(s, ':', 2)); end if;
  end loop;
  perform pg_temp.jc_test_role(ma, 'marketplace');
  execute 'reset role';
  foreach s in array states loop
    gone := gone || jsonb_build_object(s, pg_temp.s75_ad(dl, s));
    ads := ads || jsonb_build_object(s, pg_temp.s75_ad(po, s));
  end loop;
  insert into jc_market_reports (listing_id, community_id, reporter, reason)
    select (x ->> 'open')::uuid, 'testville75', me, 'scam' from unnest(array[gone, ads]) x;
  execute 'set local role authenticated'; perform pg_temp.s75_as(dl); perform jc_account_delete('DELETE');
  execute 'reset role';
  if (select count(*) from jc_market_listings where community_id = 'testville75' and poster is null) <> cardinality(states) then
    raise exception 'FAIL MG00 the ads of a deleted account'; end if;
  k := k + 1;

  execute 'set local role authenticated';
  v_bad := '';
  foreach u in array array[me, nh, ma] loop
    perform pg_temp.s75_as(u);
    foreach s in array states loop
      e := pg_temp.s75_err(format('select jc_market_get(%L)', gone ->> s));
      if e is distinct from 'NOT_FOUND' then
        v_bad := v_bad || ' ' || case u when me then 'member' when nh then 'no-home' else 'admin' end || '/' || s || '=' || coalesce(e, 'read'); end if;
      k := k + 1;
    end loop;
  end loop;
  if v_bad <> '' then raise exception 'FAIL MG01:%', v_bad; end if;

  perform pg_temp.s75_as(po);
  foreach s in array states loop
    v := jc_market_get((ads ->> s)::uuid);
    if v -> 'mine' is distinct from 'true'::jsonb or v ->> 'title' is distinct from 'Ad ' || s
       or (v ? 'contact') is distinct from (s in ('open', 'lending', 'lent')) then raise exception 'FAIL MG02 own % : %', s, v; end if;
    k := k + 1;
  end loop;

  foreach u in array array[me, nh, ma] loop
    perform pg_temp.s75_as(u);
    foreach s in array states loop
      e := coalesce(pg_temp.s75_err(format('select jc_market_get(%L)', ads ->> s)), 'read');
      if e is distinct from (case when s not in ('open', 'lending', 'lent') then 'NOT_FOUND' when u = nh then 'NO_HOME' else 'read' end) then
        raise exception 'FAIL MG03 % reads % : %', u, s, e; end if;
      k := k + 1;
    end loop;
  end loop;

  perform pg_temp.s75_as(ma);
  foreach s in array array['reported:open', 'hidden:hidden'] loop
    select count(*) into n from jsonb_array_elements(jc_admin_market_queue(split_part(s, ':', 1))) q
     where q ->> 'id' in (gone ->> split_part(s, ':', 2), ads ->> split_part(s, ':', 2)) and q ->> 'description' = 'About it';
    if n <> 2 then raise exception 'FAIL MG04 queue % shows % of 2', s, n; end if;
    k := k + 1;
  end loop;
  execute 'reset role';
  if exists (select 1 from pg_proc where oid = 'public.jc_market_get(uuid)'::regprocedure
              and not (prosecdef and proconfig is not distinct from array['search_path=public, pg_temp'] and provolatile = 's' and prorettype = 'jsonb'::regtype))
     or not has_function_privilege('authenticated', 'public.jc_market_get(uuid)', 'execute')
     or has_function_privilege('anon', 'public.jc_market_get(uuid)', 'execute') then raise exception 'FAIL MG05 jc_market_get definition / grants'; end if;
  k := k + 1;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's75_fbm_feedback_email_hide: % checks passed', k;
end
$t$;
