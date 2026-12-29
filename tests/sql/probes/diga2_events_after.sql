-- DIG-a2 row 12, part 2: see diga2_events_before.sql.
do $t$
declare u uuid := '00000000-0000-4000-8000-000000008901'; ca uuid := '00000000-0000-4000-8000-000000008902'; s text; d text; q text; r record;
begin
  -- the column is there and empty for every event, and nothing else in any row changed
  if (select count(*) from public.jc_events where community_id = 'testville89') is distinct from 5 or (select count(*) from public.jc_events) is distinct from (select count(*) from diga2_before)
     or exists (select 1 from public.jc_events e left join diga2_before b on b.id = e.id where to_jsonb(e) is distinct from b.was || '{"signups_opened_at": null}') then
    raise exception 'FAIL ME1 an event from before changed'; end if;
  -- opened before anybody wrote down when: never new in a daily, but in a first daily and in a weekly
  execute $f$create function pg_temp.me(p_u uuid, p_how text, p_last timestamptz) returns text language plpgsql as $b$ begin
    update jc_digest_prefs set how = p_how where user_id = p_u;
    return (select string_agg(concat(l ->> 'kind', ' ', l ->> 'title_en'), ', ' order by l ->> 'title_en') from jsonb_array_elements(jc_private.digest_content(p_u, p_last) -> 'sections') t, jsonb_array_elements(t -> 'lines') l); end $b$ $f$;
  s := concat_ws(' | ', coalesce(pg_temp.me(u, 'daily', now() - interval '60 days'), 'nothing'), pg_temp.me(u, 'daily', null), pg_temp.me(u, 'weekly', null));
  if s is distinct from 'nothing | event_open open | event_open open' then raise exception 'FAIL ME2 an open event from before: %', s; end if;
  -- the organizer goes on: the paused one opens again (not new), the Coming Soon one and the draft open for the first time
  perform set_config('request.jwt.claims', json_build_object('sub', ca, 'role', 'authenticated')::text, true);
  for r in select e.id, e.slug from public.jc_events e where e.community_id = 'testville89' and e.slug in ('draft', 'open', 'paused', 'soon') loop
    q := case r.slug when 'draft' then 'jc_admin_event_publish(%L)' else 'jc_admin_event_signups(%L, true)' end;
    execute 'set local role authenticated'; execute format('select ' || q, r.id) into d; execute 'reset role';
  end loop;
  perform set_config('request.jwt.claims', '', true);
  select string_agg(slug || case when signups_opened_at = now() then '=now' when signups_opened_at is null then '=empty' else '=?' end, ' ' order by slug) into s from public.jc_events where community_id = 'testville89';
  if s is distinct from 'closed=empty draft=now open=empty paused=empty soon=now' then raise exception 'FAIL ME3 when they opened: %', s; end if;
  s := concat_ws(' | ', pg_temp.me(u, 'daily', now() - interval '1 day'), pg_temp.me(u, 'weekly', null));
  if s is distinct from 'event_open draft, event_open soon | event_open draft, event_open open, event_open paused, event_open soon' then raise exception 'FAIL ME4 new, and all: %', s; end if;
  perform set_config('jc_test.checks', '4', true);
end
$t$;
