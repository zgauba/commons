-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- DIG-b5, part 1 — digest email: who may still get it is asked once more just before Send. Contract docs/plans/DIG-b5-gaps-contract.md. Needs DIG-b4 (20261231110000).
-- NOTHING HERE CAN SEND: the digest stays off everywhere and on hold; without the key in Vault jc-email-send isn't even called.
--
-- 1. service_role only: jc_digest_run_last(run, 'en' | 'ar') → {"why": held | off | late | stage | null, "ready": [contacts]}. For the start that is about to press Send, one language
--    at a time, and never again for a language once its Send is pressed. Readers it leaves out are "not theirs any more", as at the last check: neither sent nor failed.
--    BAD_LANG = nothing changed.
-- 2. jc_digest_run_open(run): the same body + "off": the languages in which readers counted as ready are in a community that is switched off now.
-- Grants: service_role +1, anon and authenticated unchanged. No table, no job. Rollback: tests/sql/rollback/20261231150000_digb5_gaps.down.sql

set local lock_timeout = '5s';

-- held or off (every community of the time zone), or not sending: "ready" is empty and nobody is left out. Asking twice says the same.
create function public.jc_digest_run_last(p_run bigint, p_lang text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp set lock_timeout = '3s'
as $$
declare o jc_digest_runs; v_why text; v_ids uuid[];
begin
  if p_lang is null or p_lang not in ('en', 'ar') then raise exception 'BAD_LANG'; end if;
  select * into o from jc_digest_runs where id = p_run and stage = 'sending' for update;
  if not found then return '{"why": "stage", "ready": []}'; end if;
  -- somebody's account is being deleted, or their digest turned off, this very moment: wait for it. 3 seconds at most for each lock, not for the whole call: two that hang cost
  -- up to 6. Only what has reached these rows is waited for: a deletion from its sign-in row on, not a pause or a switched-off community that isn't committed yet.
  -- An account goes in this order too: the sign-in, then the settings. No lock on jc_accounts: when an admin removes somebody it is taken the other way round
  select array_agg(user_id) into v_ids from jc_digest_run_readers where run_id = p_run and state = 'ready' and lang = p_lang and user_id is not null;
  perform 1 from auth.users where id = any (v_ids) order by id for key share;
  perform 1 from jc_digest_prefs where user_id = any (v_ids) order by user_id for key share;
  v_why := jc_private.digest_run_why(o.tz, o.day);
  if v_why in ('held', 'off') then return jsonb_build_object('why', v_why, 'ready', '[]'::jsonb); end if;
  -- the last check's own rule. It stands in jc_digest_run_check (20261229230000_diga4_digest_run.sql) too: change both
  update jc_digest_run_readers r set state = 'over'
   where r.run_id = p_run and r.state = 'ready' and r.lang = p_lang
     and (not jc_private.digest_run_still(r.user_id, r.how)
          or not exists (select 1 from jc_digest_contacts k where k.contact_id = r.contact_id and k.user_id = r.user_id and jc_private.digest_contact_wanted(k.user_id, k.made_at)));
  -- nobody left at all: nothing will be sent, so no result ever comes that would end the sending
  if not exists (select 1 from jc_digest_run_readers where run_id = p_run and state = 'ready') then update jc_digest_runs set stage = 'emptying' where id = p_run; end if;
  return jsonb_build_object('why', v_why, 'ready', (select coalesce(jsonb_agg(contact_id order by contact_id), '[]') from jc_digest_run_readers where run_id = p_run and state = 'ready' and lang = p_lang));
end;
$$;

create or replace function public.jc_digest_run_open(p_run bigint) returns jsonb
language sql stable security definer set search_path = public, pg_temp
as $$
  select jsonb_build_object('stage', o.stage, 'day', o.day, 'why', jc_private.digest_run_why(o.tz, o.day),
           'ready', (select jsonb_object_agg(l.lang, (select coalesce(jsonb_agg(q.contact_id order by q.contact_id), '[]') from jc_digest_run_readers q where q.run_id = o.id and q.state = 'ready' and q.lang = l.lang))
                       from (values ('en'), ('ar')) l(lang)),
           'off', (select coalesce(jsonb_agg(distinct q.lang), '[]') from jc_digest_run_readers q join jc_communities c on c.id = q.community_id and not c.digest_on where q.run_id = o.id and q.state = 'ready'),
           'to_delete', (select count(*) from jc_digest_contacts k where greatest(k.waiting_since, k.seen_at) >= o.started_at and not jc_private.digest_contact_wanted(k.user_id, k.made_at)))
    from jc_digest_runs o where o.id = p_run;
$$;

revoke all on function public.jc_digest_run_last(bigint, text) from public, anon, authenticated;
grant execute on function public.jc_digest_run_last(bigint, text) to service_role;
