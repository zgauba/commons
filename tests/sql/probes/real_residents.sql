-- Probe (SQLFIX), included only by `build_dryrun.sh --residents`, first in the paste. Gives every community that
-- exists before the run (the real ones) one resident with a home, through the same RPCs a person uses, so the
-- suite is proved to pass once the real communities have people in them. Names no community. Rolled back with
-- the rest of the paste; it overwrites each real community's join code inside the transaction only.

do $p$
declare
  c record; u uuid; i int := 0; v_village text;
begin
  for c in select id from jc_communities order by id loop
    i := i + 1;
    u := ('00000000-0000-4000-8000-0000009990' || lpad(i::text, 2, '0'))::uuid;
    insert into auth.users (id, email) values (u, 'resident' || i || '@probe.test');
    perform jc_code_set(c.id, 'join', 'PROBE-JOIN-CODE-' || i);
    select key into v_village from jc_villages
     where community_id = c.id and status = 'delivered' order by sort, key limit 1;
    execute 'set local role authenticated';
    perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
    perform jc_join(c.id, 'PROBE-JOIN-CODE-' || i);
    if v_village is not null then perform jc_home_claim(v_village, 'villa', null, '99' || i); end if;
    execute 'reset role';
    perform set_config('request.jwt.claims', '{}', true);
    if not exists (select 1 from jc_accounts where community_id = c.id and user_id = u)
       or (v_village is not null and not exists (select 1 from jc_homes where community_id = c.id and number_raw = '99' || i)) then
      raise exception 'PROBE: could not seed a resident in %', c.id;
    end if;
  end loop;
  if i = 0 then raise exception 'PROBE: no communities found'; end if;
  raise notice 'PROBE: seeded a resident in % existing communities', i;
end
$p$;
