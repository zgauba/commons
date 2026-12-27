-- NTF-b row 8, part 2: see ntfb_prefs_before.sql.
do $t$
declare v jsonb;
begin
  select jsonb_object_agg(right(user_id::text, 1), to_jsonb(kinds)) into v from public.jc_push_prefs where user_id::text like '%-00000000830_';
  if v is distinct from jsonb_build_object(
       '1', '["event_starting", "market_check", "market_ended", "borrow_request", "borrow_accepted", "borrow_declined", "borrow_due", "borrow_overdue", "borrow_check"]'::jsonb,
       '2', '["event_open", "event_changed", "event_starting", "event_todo", "market_check", "market_ended", "borrow_request", "borrow_accepted", "borrow_declined", "borrow_due", "borrow_overdue", "borrow_check"]'::jsonb,
       '3', '[]'::jsonb, '4', '["event_open"]'::jsonb) then raise exception 'FAIL MB1 the eight switched on, earlier choices kept: %', v; end if;
  perform set_config('jc_test.checks', '1', true);
end
$t$;
