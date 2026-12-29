-- DIG-a4 row 5, part 2. See diga4_days_before.sql.
do $$
declare v text; w text;
begin
  select string_agg(p.weekly_day::text, ' ' order by p.confirmed_at) into v from public.jc_digest_prefs p where p.community_id = 'testville96' and p.how = 'weekly' and p.confirmed_at is not null;
  -- nine readers: tomorrow to today next week, then tomorrow and the day after again
  select string_agg((extract(dow from (now() at time zone 'Asia/Dubai')::date + g))::int::text, ' ' order by o) into w from unnest(array[1, 2, 3, 4, 5, 6, 7, 1, 2]) with ordinality t(g, o);
  if v is distinct from w then raise exception 'FAIL DY1 days % want %', v, w; end if;
  if (select count(*) from public.jc_digest_prefs where community_id = 'testville96' and weekly_day is null and (how = 'daily' or confirmed_at is null)) <> 2 then raise exception 'FAIL DY2 a daily or unconfirmed reader has a day'; end if;
  if exists (select 1 from public.jc_digest_prefs where community_id = 'testville96' and (let_in_at is not null or daily_at is not null)) then raise exception 'FAIL DY3 a place or a moment was made up'; end if;
end $$;
