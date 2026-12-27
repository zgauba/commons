-- After a migration, on the copy (build_dryrun.sh) and on live before the history row (build_apply.sh): is it still inside
-- the one transaction it started in, with its limits on? It asks the server, so no spelling of "commit" gets past it.
-- It sees how the migration leaves the limits, not one that was lifted and put back in between.
-- Needs, set at the start of that transaction: rhc.xact, rhc.limit and rhc.lock (the two limits as they were).
do $inside$ begin
  if current_setting('rhc.xact', true) is distinct from pg_current_xact_id()::text then
    raise exception 'MIGRATION REFUSED: it ends the transaction it runs in, so a failure halfway could not be undone';
  end if;
  if current_setting('lock_timeout') is distinct from current_setting('rhc.lock')
     and (select setting::int from pg_catalog.pg_settings where name = 'lock_timeout') not between 1 and 5000 then
    raise exception 'MIGRATION REFUSED: it waits longer than 5 s for a lock (set local lock_timeout to 5s or less, or leave it out)';
  end if;
  if current_setting('transaction_timeout') is distinct from current_setting('rhc.limit') then
    raise exception 'MIGRATION REFUSED: it changes the time limit on the whole apply (transaction_timeout)';
  end if;
end $inside$;
