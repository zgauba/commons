-- NTF-d row 8, part 2: see ntfd_prefs_before.sql.
do $t$
declare v jsonb;
begin
  select jsonb_object_agg(right(user_id::text, 1), to_jsonb(kinds)) into v from public.jc_push_prefs where user_id::text like '%-00000000870_';
  if v is distinct from jsonb_build_object(
       '1', '["event_open"]'::jsonb, '2', '["event_open", "admin_pin", "admin_full"]'::jsonb, '3', '[]'::jsonb, '4', '["event_open"]'::jsonb,
       '5', '["event_todo"]'::jsonb, '6', '["cat_report"]'::jsonb,
       '7', '["event_open", "home_member", "cat_report", "cat_vet_due", "cat_incident", "admin_pin", "admin_left", "admin_reports", "admin_moderation", "admin_full"]'::jsonb) then
    raise exception 'FAIL MD1 only the new kind, only for community admins with notifications on: %', v; end if;
  perform set_config('jc_test.checks', '1', true);
end
$t$;
