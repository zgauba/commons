-- CMP-c1's undo, step 2 of 3 (after the migration): the row from before is as it was, then rows only the migration allows.
do $$ begin
  if (select count(*) from public.jc_place_reports where community_id = 'testvilleu' and kind = 'open' and not superseded) <> 1
     or (select count(*) from public.jc_places where community_id = 'testvilleu' and facility_id is null and status = 'open') <> 1 then
    raise exception 'CMP-c1 probe: the rows from before changed'; end if;
end $$;
insert into public.jc_facilities (community_id, kind, name_en, status) values ('testvilleu', 'tennis', 'Court (sample)', 'published');
select public.jc_court_row(id, 'testvilleu') from public.jc_facilities where community_id = 'testvilleu';
insert into public.jc_place_reports (place_id, community_id, home_id, kind, superseded)
  select p.id, 'testvilleu', h.id, k.kind, k.kind = 'temp_closed' from public.jc_places p, public.jc_homes h, (values ('not_open'), ('temp_closed')) k(kind)
   where p.community_id = 'testvilleu' and h.community_id = 'testvilleu';
