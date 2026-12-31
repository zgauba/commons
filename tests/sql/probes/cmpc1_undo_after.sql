-- CMP-c1's undo, step 3 of 3 (after the undo file): the same functions, columns, rules and indexes as before the migration, and the
-- rows from before still there.
do $$ declare d text; begin
  select string_agg(left(x, 150), ' | ') into d from (
    (select '- ' || what as x from cmpc1_shape_before except all select '- ' || what from pg_temp.cmpc1_shape())
    union all
    (select '+ ' || what from pg_temp.cmpc1_shape() except all select '+ ' || what from cmpc1_shape_before)) q;
  if d is not null then raise exception 'CMP-c1 undo leaves a difference: %', left(d, 1500); end if;
  if (select count(*) from public.jc_places where community_id = 'testvilleu') <> 1
     or (select string_agg(kind, ',') from public.jc_place_reports where community_id = 'testvilleu') is distinct from 'open' then
    raise exception 'CMP-c1 undo: the rows from before are not as they were'; end if;
end $$;
