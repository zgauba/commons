-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- MCO-c — the digest's links name their community. Contract docs/plans/MCO-c-contract.md.
-- jc_digest_run_give hands the email sender one more field per reader, 'community': the one the reader is on the morning's list for.
-- Same name, parameters and permissions. Live before the new jc-email-send: the old one ignores the field, the new one needs it
-- (without it every reader counts as failed and nobody gets an email).
-- Rollback: put the jc-email-send of before back first, then tests/sql/rollback/20270103110000_mcoc_digest_links.down.sql

set local lock_timeout = '5s';

create or replace function public.jc_digest_run_give(p_run bigint, p_limit int) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare o jc_digest_runs; r jc_digest_run_readers; p jc_digest_prefs; v_why text; v_read timestamptz; v_mail text; v_contact text; v jsonb; v_out jsonb := '[]';
begin
  select * into o from jc_digest_runs where id = p_run and stage = 'handing' for update;
  if not found then return '{"readers": [], "left": 0, "why": "stage"}'; end if;
  v_why := jc_private.digest_run_why(o.tz, o.day);
  if v_why is null then
    for r in select * from jc_digest_run_readers where run_id = p_run and state = 'waiting' order by turn, id
              limit least(greatest(coalesce(p_limit, 50), 1), 50) loop
      v_read := clock_timestamp() - interval '5 seconds';                      -- before the address is read, and a little early
      select d.* into p from jc_digest_prefs d where d.user_id = r.user_id for no key update;    -- before the list's row, as Off does
      -- never one on the list to delete: it can hold an address the reader has left
      select k.contact_id into v_contact from jc_digest_contacts k where k.user_id = r.user_id and jc_private.digest_contact_wanted(k.user_id, k.made_at);
      select u.email into v_mail from auth.users u where u.id = r.user_id;
      if not jc_private.digest_run_still(r.user_id, r.how) then
        update jc_digest_run_readers set state = 'over' where id = r.id;
        continue;
      end if;
      begin
        v := jc_private.digest_content(r.user_id, p.daily_at);
      exception when others then
        raise warning 'jc_digest_run_give: a digest was not built, error %', sqlstate;    -- the code only: a message could hold content
        update jc_digest_run_readers set state = 'over' where id = r.id;
        perform jc_private.digest_run_count(p_run, 'failed', r.community_id, 1);
        continue;
      end;
      if v is null then
        update jc_digest_run_readers set state = 'over' where id = r.id;
        update jc_digest_runs set nothing = nothing + 1 where id = p_run;
        update jc_digest_prefs set weekly_on = r.own_day where user_id = r.user_id and r.own_day is not null;
        continue;
      end if;
      update jc_digest_run_readers set state = 'given', holds = true, unanswered = true, contact_id = v_contact, read_at = v_read, built_at = now() - interval '5 minutes', lang = v ->> 'lang' where id = r.id;
      v_out := v_out || jsonb_build_object('id', r.id, 'address', v_mail, 'contact', v_contact, 'how', r.how, 'lang', v ->> 'lang',
                 'day', case r.how when 'weekly' then p.weekly_day end, 'code', p.link_code, 'community', r.community_id, 'sections', v -> 'sections');
    end loop;
  end if;
  return jsonb_build_object('readers', v_out, 'left', (select count(*) from jc_digest_run_readers where run_id = p_run and state = 'waiting'))
         || case when v_why is null then '{}' else jsonb_build_object('why', v_why) end;
end;
$$;
