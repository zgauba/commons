-- DIG-a4 row 19, part 2: one whole morning, call by call, as the sender makes them. See diga4_speed_before.sql.
do $$
declare o interval := (now() at time zone 'UTC')::time - time '09:30'; run bigint; v jsonb; t timestamptz; t2 timestamptz; one numeric; total numeric := 0; worst numeric := 0; slowest text; n int := 0; s record; line text := '';
begin
  -- half past nine there, and the slow start is over (only here, on the copy)
  update public.jc_communities set tz = '<s90>' || case when o < interval '0' then '-' else '+' end || to_char(case when o < interval '0' then -o else o end, 'HH24:MI:SS') where id = 'testville90';
  update public.jc_communities set digest_on = false where digest_on and id <> 'testville90';
  perform jc_private.digest_resume();
  insert into public.jc_digest_runs (day, tz, stage, sent) select date '2020-01-01' + g, 'past', 'done', 1 from generate_series(1, 28) g;
  for s in select * from (values (1, 'start', 1), (2, 'give and answers', 20), (3, 'check', 1), (4, 'result', 1), (5, 'emptied', 11)) x(o, step, calls) order by 1 loop
    one := 0;
    for i in 1..s.calls loop
      t := clock_timestamp();
      case s.step
        when 'start' then v := public.jc_digest_run_start(); run := (v ->> 'run')::bigint; if v ->> 'readers' is distinct from '1000' then raise exception 'FAIL SP1 %', v; end if;
        when 'give and answers' then
          v := public.jc_digest_run_give(run, 50); n := n + jsonb_array_length(v -> 'readers');
          worst := greatest(worst, extract(epoch from clock_timestamp() - t));
          t2 := clock_timestamp();
          perform public.jc_digest_run_answers(run, (select jsonb_agg(jsonb_build_object('id', x ->> 'id', 'result', 'ready', 'contact', 'k' || (x ->> 'id'))) from jsonb_array_elements(v -> 'readers') x));
          worst := greatest(worst, extract(epoch from clock_timestamp() - t2));
        when 'check' then v := public.jc_digest_run_check(run); if (v ->> 'go') is distinct from 'true' then raise exception 'FAIL SP2 %', v; end if;
        when 'result' then perform public.jc_digest_run_result(run, 'daily', null, 'sent');
        else v := public.jc_digest_run_emptied(run, case when i > 1 then (select jsonb_agg(jsonb_build_object('id', x ->> 'id', 'result', 'emptied')) from jsonb_array_elements(v -> 'left') x) end);
      end case;
      one := one + extract(epoch from clock_timestamp() - t); if s.calls = 1 or s.step = 'emptied' then worst := greatest(worst, extract(epoch from clock_timestamp() - t)); end if;
    end loop;
    line := line || format('%s %s s, ', s.step, round(one, 1)); total := total + one;
  end loop;
  raise notice 'TIME a morning for 1,000 readers: % together % s, the slowest call % s, % with something to say', line, round(total, 1), round(worst, 1), n;
  if (v ->> 'finished') is distinct from 'true' then raise exception 'FAIL SP3 not finished: %', left(v::text, 200); end if;
  if n < 900 or total > 90 or worst > 7 then raise exception 'FAIL SP4 % s together, the slowest % s, % readers', round(total, 1), round(worst, 1), n; end if;
end $$;
