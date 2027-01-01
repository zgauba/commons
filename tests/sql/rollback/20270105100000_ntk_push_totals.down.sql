-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- Undo of 20270105100000_ntk_push_totals.sql (NTK-a). Run in one transaction, LAST: first the sender and the app of before.
-- To switch tracking off at once, deleting the key is enough (the last statement but one). Marks on phones keep opening the right page.
-- The totals are deleted with their table. jc_push_vapid and jc_push_retention go back to their bodies from 20261216120000_wpc_push_send.sql.
set local lock_timeout = '5s';

create or replace function public.jc_push_vapid() returns jsonb
language sql stable security definer set search_path = public, pg_temp
as $$ select jsonb_build_object('public_key', jc_private.push_vapid_public(),
                                'private_key', jc_private.push_vapid_private()) $$;

create or replace function public.jc_push_retention() returns int
language plpgsql security definer set search_path = public, pg_temp
as $$
declare n int := 0; k int;
begin
  delete from jc_push_queue where created_at < now() - interval '7 days';
  get diagnostics k = row_count; n := n + k;
  delete from jc_push_subs where last_seen_at < now() - interval '90 days';
  get diagnostics k = row_count; n := n + k;
  delete from jc_push_gone where at < now() - interval '7 days';
  delete from jc_maintenance_log where job = 'push_send' and at < now() - interval '30 days';
  insert into jc_maintenance_log (job, affected) values ('push_purge', n);
  return n;
exception when others then
  insert into jc_maintenance_log (job, affected, error) values ('push_purge', 0, left(sqlerrm, 500));
  return 0;
end;
$$;

drop function public.jc_push_opened(text), public.jc_push_numbers(), jc_private.push_open_key();
drop table public.jc_push_open_spent, public.jc_push_counts;
delete from vault.secrets where name = 'jc_push_open_key';
delete from supabase_migrations.schema_migrations where version = '20270105100000';
