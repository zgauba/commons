-- CVP row 6, part 2: see cvp_prefs_before.sql.
do $t$
declare v jsonb;
begin
  select jsonb_object_agg(right(user_id::text, 1), to_jsonb(kinds)) into v from public.jc_push_prefs where user_id::text like '%-00000010490_';
  if v is distinct from jsonb_build_object(
       '1', '["event_open"]'::jsonb, '2', '["event_open", "cat_problem", "admin_pin"]'::jsonb, '3', '[]'::jsonb, '4', '["event_open"]'::jsonb,
       '5', '["event_todo"]'::jsonb, '6', '["cat_report", "cat_problem"]'::jsonb,
       '7', '["event_open", "home_member", "cat_report", "cat_vet_due", "cat_incident", "cat_problem", "admin_pin", "admin_left", "admin_reports", "admin_moderation"]'::jsonb,
       '8', '["event_open", "cat_report"]'::jsonb) then
    raise exception 'FAIL CV1 only the new kind, only for coordinators and community admins with notifications on: %', v; end if;
  perform set_config('jc_test.checks', '1', true);
end
$t$;
