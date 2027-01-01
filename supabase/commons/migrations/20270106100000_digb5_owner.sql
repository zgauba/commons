-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- DIG-b5, part 2: what one real digest to a platform owner says, while everyone is on hold. Contract docs/plans/DIG-b5-owner-contract.md.
-- NOTHING HERE SENDS AN EMAIL, SWITCHES THE DIGEST ON OR LIFTS A HOLD. No API role can call it, the server key neither: only by hand, as postgres.
--    jc_private.digest_owner(account) → {address, masked, how, lang, day, code, community, today, sections}, the fields jc_digest_run_give hands over;
--    null = nothing to say. NOT_OWNER, NOT_HELD, RUN_OPEN (a morning's run isn't done), NOT_ON (off, not confirmed, paused, another address), FAILED and a code.
-- Rollback: tests/sql/rollback/20270106100000_digb5_owner.down.sql

set local lock_timeout = '5s';

create function jc_private.digest_owner(p_user uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp set lock_timeout = '3s'
as $$
declare p jc_digest_prefs; v_mail text; v_tz text; v jsonb;
begin
  if p_user is null or not exists (select 1 from jc_platform_owners where user_id = p_user) then raise exception 'NOT_OWNER'; end if;
  if not jc_private.digest_held() then raise exception 'NOT_HELD'; end if;
  if exists (select 1 from jc_digest_runs where stage <> 'done') then raise exception 'RUN_OPEN'; end if;
  if jc_private.digest_state(p_user) is distinct from 'on' then raise exception 'NOT_ON'; end if;
  select * into strict p from jc_digest_prefs where user_id = p_user;
  select u.email into strict v_mail from auth.users u where u.id = p_user;
  select c.tz into strict v_tz from jc_communities c where c.id = p.community_id;
  -- digest_content answers only where the switch is on. On for this one read, then always undone: nobody else ever sees it on
  begin
    update jc_communities set digest_on = true where id = p.community_id and not digest_on;
    v := jc_private.digest_content(p_user, p.daily_at);
    raise exception using errcode = 'JCDG0', message = 'undone';
  exception when sqlstate 'JCDG0' then null;
            when others then raise exception 'FAILED %', sqlstate;    -- the code only: a message could hold content, and errors are logged
  end;
  if v is null then return null; end if;
  return jsonb_build_object('address', v_mail, 'masked', jc_mask_email(v_mail), 'how', p.how, 'lang', v ->> 'lang',
           'day', case p.how when 'weekly' then p.weekly_day end, 'code', p.link_code, 'community', p.community_id,
           'today', (now() at time zone v_tz)::date, 'sections', v -> 'sections');
end;
$$;

revoke execute on function jc_private.digest_owner(uuid) from public, anon, authenticated, service_role;
