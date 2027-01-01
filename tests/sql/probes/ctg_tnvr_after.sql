-- CTG row 5, part 2: see ctg_tnvr_before.sql.
do $t$
begin
  if (select array_agg(concat_ws('/', c.num, l.tnvr, coalesce(l.tnvr_on::text, '-'), coalesce(l.place, '-'), coalesce(l.logged_at::text, 'before')) order by c.num)
        from public.jc_cat_tnvr_log l join public.jc_cats c on c.id = l.cat_id where c.community_id = 'testville1059')
     is distinct from array['2/returned/2026-10-05/Clinic A/before', '3/needed/-/-/before'] then raise exception 'FAIL CT1 today''s stage is the first line, with its own date'; end if;
  if (select count(*) from public.jc_cat_tnvr_log) <> (select count(*) from public.jc_cats where tnvr <> 'none') then raise exception 'FAIL CT2 one per cat with a stage'; end if;
  perform set_config('jc_test.checks', '2', true);
end
$t$;
