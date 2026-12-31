-- CMP-c1's undo, step 2 of 3 (after the migration): of what one home had answered about one place only the latest counts,
-- nothing else changed; then rows only the migration allows.
do $$ begin
  if (select count(*) from public.jc_place_reports where community_id = 'testvilleu' and kind = 'open' and not superseded) <> 2
     or (select count(*) from public.jc_places where community_id = 'testvilleu' and facility_id is null and status = case name_en when 'Twice (sample)' then 'closed_now' else 'open' end) <> 2 then
    raise exception 'CMP-c1 probe: the rows from before changed'; end if;
  -- days ago, replaced, still to check, note. The temp_closed had changed the status: it stays for the admin
  if (select string_agg(concat_ws(' ', r.kind, round(extract(epoch from now() - r.created_at) / 86400), r.superseded, r.to_check, r.note), ' | ' order by r.created_at)
        from public.jc_place_reports r join public.jc_places p on p.id = r.place_id where p.community_id = 'testvilleu' and p.name_en = 'Twice (sample)')
     is distinct from 'never 160 t f | temp_closed 120 t t | details 100 t f | open 80 t f | details 60 f t new (sample) | open 40 f f' then
    raise exception 'CMP-c1 probe: older answers: %', (select string_agg(concat_ws(' ', r.kind, round(extract(epoch from now() - r.created_at) / 86400), r.superseded, r.to_check, r.note), ' | ' order by r.created_at)
        from public.jc_place_reports r join public.jc_places p on p.id = r.place_id where p.community_id = 'testvilleu' and p.name_en = 'Twice (sample)'); end if;
end $$;
insert into public.jc_facilities (community_id, kind, name_en, status) values ('testvilleu', 'tennis', 'Court (sample)', 'published');
select public.jc_court_row(id, 'testvilleu') from public.jc_facilities where community_id = 'testvilleu';
insert into public.jc_place_reports (place_id, community_id, home_id, kind, superseded)
  select p.id, 'testvilleu', h.id, k.kind, k.kind = 'temp_closed' from public.jc_places p, public.jc_homes h, (values ('not_open'), ('temp_closed')) k(kind)
   where p.community_id = 'testvilleu' and p.name_en <> 'Twice (sample)' and h.community_id = 'testvilleu';
