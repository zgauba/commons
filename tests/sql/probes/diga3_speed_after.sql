-- DIG-a3 row 15, part 2: the same, after the migration, and how long the list of contacts takes. See diga3_speed_before.sql.
select pg_temp.d3_time('after');
do $$
declare t timestamptz; a numeric; b numeric; n int;
begin
  perform jc_private.digest_contact_save(user_id, 'k' || right(user_id::text, 4), now()) from public.jc_digest_prefs where community_id = 'testville90';
  t := clock_timestamp(); n := cardinality(public.jc_digest_contacts_due(100)); a := extract(epoch from clock_timestamp() - t) * 1000;
  if n is distinct from 0 then raise exception 'FAIL MS4 % wanted contacts to delete', n; end if;
  update public.jc_communities set digest_on = false where id = 'testville90';
  t := clock_timestamp(); n := cardinality(public.jc_digest_contacts_due(100)); b := extract(epoch from clock_timestamp() - t) * 1000;
  if n is distinct from 100 then raise exception 'FAIL MS5 % to delete, not 100', n; end if;
  raise notice 'TIME after the migration, what to delete out of 1,000 contacts: % ms with none, % ms with all', round(a), round(b);
end $$;
