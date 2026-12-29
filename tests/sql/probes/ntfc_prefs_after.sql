-- NTF-c row 11, part 2: see ntfc_prefs_before.sql.
do $t$
declare v jsonb;
begin
  select jsonb_object_agg(right(user_id::text, 1), to_jsonb(kinds)) into v from public.jc_push_prefs where user_id::text like '%-00000000850_';
  if v is distinct from jsonb_build_object(
       '1', '["event_starting", "home_member"]'::jsonb,
       '2', '["event_open", "borrow_due", "home_member", "cat_report", "cat_vet_due", "cat_incident"]'::jsonb,
       '3', '["pet_missing", "home_member", "cat_report", "cat_vet_due", "cat_incident"]'::jsonb,
       '4', '["event_open", "home_member", "cat_report", "cat_vet_due", "cat_incident", "admin_pin", "admin_left", "admin_reports", "admin_moderation"]'::jsonb,
       '5', '["event_open", "home_member"]'::jsonb, '6', '[]'::jsonb, '7', '["event_open"]'::jsonb) then
    raise exception 'FAIL MC1 the entitled kinds switched on, earlier choices kept: %', v; end if;
  perform set_config('jc_test.checks', '1', true);
end
$t$;
