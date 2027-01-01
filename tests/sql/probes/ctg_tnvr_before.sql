-- CTG row 5, part 1: cats that have a TNVR stage BEFORE 20270108100000. Run around its migration, on the copy: docs/rehearsals.md.
insert into public.jc_communities (id, name_en, map_lat, map_lng) values ('testville1059', 'Testville 1059', 24.53, 54.43);
insert into public.jc_cats (community_id, num, name, tnvr, tnvr_on, tnvr_place) values
  ('testville1059', 1, 'No stage', 'none', null, null),
  ('testville1059', 2, 'Returned', 'returned', '2026-10-05', 'Clinic A'),
  ('testville1059', 3, 'Needed', 'needed', null, null);
