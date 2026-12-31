-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- Rollback of 20261231150000_digb5_gaps.sql (DIG-b5, part 1). Run in one transaction.
-- BEFORE running it: deploy the jc-email-send of DIG-b4b again (version 3). The new one without this function sends nothing at all. A run is open? Hold, let it empty, then go back.
-- Afterwards: delete from supabase_migrations.schema_migrations where version = '20261231150000';
set local lock_timeout = '5s';

drop function public.jc_digest_run_last(bigint, text);

-- the body as it was
create or replace function public.jc_digest_run_open(p_run bigint) returns jsonb
language sql stable security definer set search_path = public, pg_temp
as $$
  select jsonb_build_object('stage', o.stage, 'day', o.day, 'why', jc_private.digest_run_why(o.tz, o.day),
           'ready', (select jsonb_object_agg(l.lang, (select coalesce(jsonb_agg(q.contact_id order by q.contact_id), '[]') from jc_digest_run_readers q where q.run_id = o.id and q.state = 'ready' and q.lang = l.lang))
                       from (values ('en'), ('ar')) l(lang)),
           'to_delete', (select count(*) from jc_digest_contacts k where greatest(k.waiting_since, k.seen_at) >= o.started_at and not jc_private.digest_contact_wanted(k.user_id, k.made_at)))
    from jc_digest_runs o where o.id = p_run;
$$;
