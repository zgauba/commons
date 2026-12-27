-- PN row 13, part 2: see pn_prefs_before.sql.
do $t$
declare v jsonb;
begin
  select jsonb_object_agg(right(user_id::text, 1), to_jsonb(kinds)) into v from public.jc_push_prefs where user_id::text like '%-00000000819_';
  if v is distinct from jsonb_build_object(
       '1', '["event_starting", "parcel"]'::jsonb,
       '2', '["event_open", "event_changed", "event_starting", "event_todo", "parcel"]'::jsonb,
       '3', '[]'::jsonb, '4', '["event_open"]'::jsonb) then raise exception 'FAIL PB1 parcel switched on, earlier choices kept: %', v; end if;
  perform set_config('jc_test.checks', '1', true);
end
$t$;
