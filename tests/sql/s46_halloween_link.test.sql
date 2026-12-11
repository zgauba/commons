-- HCL — the unused halloween_archive link is gone (contract docs/plans/HCL-contract.md, row 2).
-- Fails on the data live before HCL (one community still carries the key). Run via tests/sql/build_dryrun.sh (rolls back).

do $t$
declare k int := 0; n int;
begin
  -- HL01: no community carries the key any more
  select count(*) into n from jc_communities where links ? 'halloween_archive';
  if n <> 0 then raise exception 'FAIL HL01 % communities still carry halloween_archive', n; end if;
  k := k + 1;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice 's46_halloween_link: % checks passed', k;
end
$t$;
