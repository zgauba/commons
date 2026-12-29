-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- NTF-d — community admins are told when someone asks to join a full home. Contract docs/plans/NTF-d-contract.md. Needs NTF-c (20261228150000).
-- Deploy the Edge Function jc-push-send with the new text BEFORE this file; merge the app (the switch) right after it.
--
-- 1. One row in jc_push_kinds: admin_full, community admins, no ref (a phone never learns which home or who).
-- 2. jc_private.push_still_true and jc_private.push_admin_notices_trg: NTF-c's bodies + the lines for admin_full. The notice (over_cap) is
--    already written by the accept function when a home has 4 people. 5 minutes after it; at most one every 6 hours for each admin.
-- 3. The trigger on jc_admin_notices also fires for over_cap. The Events one (push_notices_trg) still leaves it out.
-- 4. The new kind, and only it, switched on for community admins who have a device and at least one kind on.
-- Grants: unchanged (CREATE OR REPLACE keeps them). Rollback: tests/sql/rollback/20261229120000_ntfd_full_home_push.down.sql

set local lock_timeout = '5s';

insert into public.jc_push_kinds (kind, module, scope, sort, has_ref) values ('admin_full', 'admins', 'community', 94, false);

create or replace function jc_private.push_still_true(p_kind text, p_user uuid, p_comm text, p_since timestamptz) returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select case p_kind
    when 'home_member' then exists (
      select 1 from jc_home_members me join jc_home_members m on m.home_id = me.home_id and m.user_id <> me.user_id
       where me.user_id = p_user and me.community_id = p_comm and m.via = 'invite'
         and m.joined_at >= p_since and m.joined_at > me.joined_at)
    when 'cat_report' then exists (
      select 1 from jc_stray_reports r where r.community_id = p_comm and r.state = 'open' and r.species = 'cat'
         and r.created_at >= p_since and r.reporter is distinct from p_user)
    when 'cat_vet_due' then exists (select 1 from jc_private.push_vet_cats(p_user, p_comm))
    when 'cat_incident' then exists (
      select 1 from jc_cat_incidents i where i.community_id = p_comm and i.hidden_at is null
         and i.logged_at >= p_since and i.logged_by is distinct from p_user)
    when 'admin_pin' then exists (
      select 1 from jc_admin_notices n join jc_homes h on h.id = n.home_id
       where n.community_id = p_comm and n.kind = 'pin_flag' and n.resolved_at is null and n.created_at >= p_since
         and h.flags ?| array['pin_far', 'pin_near'])
    when 'admin_left' then exists (
      select 1 from jc_admin_notices n
       where n.community_id = p_comm and n.kind = 'departure' and n.resolved_at is null and n.created_at >= p_since)
    when 'admin_moderation' then exists (
      select 1 from jc_admin_notices n
       where n.community_id = p_comm and n.kind = 'moderation_spike' and n.resolved_at is null and n.created_at >= p_since)
    when 'admin_full' then exists (                -- NTF-d: still on Households' Waiting for you list (jc_admin_homes_list)
      select 1 from jc_admin_notices n
        join jc_home_invites i on i.id::text = n.detail ->> 'invite_id' and i.community_id = p_comm
                              and i.used_at is null and i.declined_at is null
        join jc_accounts a on a.user_id = i.requested_by
       where n.community_id = p_comm and n.kind = 'over_cap' and n.created_at >= p_since and i.requested_by <> p_user)
    when 'admin_reports' then exists (             -- the hour's reports that made the spike
      select 1 from jc_market_reports r
       where r.community_id = p_comm and r.resolved_at is null and r.created_at > p_since - interval '1 hour')
    else false end;
$$;

create or replace function jc_private.push_admin_notices_trg() returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_kind text := case new.kind when 'pin_flag' then 'admin_pin' when 'departure' then 'admin_left'
                                    when 'over_cap' then 'admin_full' else 'admin_moderation' end;
begin
  if v_kind = 'admin_moderation' then
    perform jc_private.push_fan(new.community_id, v_kind, null, null, interval '0', interval '0');
  else
    -- not whoever did it: the person setting the pin, leaving, removing someone or asking to join; nor the person removed
    perform jc_private.push_fan(new.community_id, v_kind, null,
                                array[auth.uid(), case when v_kind = 'admin_left' then nullif(current_setting('jc.left_user', true), '')::uuid end],
                                interval '5 minutes', case when v_kind = 'admin_full' then interval '6 hours' else interval '1 hour' end);
  end if;
  return null;
exception when others then
  perform jc_private.push_fail(new.community_id, v_kind, null, null, sqlstate);
  return null;
end;
$$;

drop trigger jc_admin_notices_push_admins on public.jc_admin_notices;
create trigger jc_admin_notices_push_admins after insert on public.jc_admin_notices
  for each row when (new.kind in ('pin_flag', 'departure', 'moderation_spike', 'over_cap')) execute function jc_private.push_admin_notices_trg();

-- only this kind: a kind an admin switched off stays off
update public.jc_push_prefs p
   set kinds = p.kinds || 'admin_full'::text, updated_at = now()        -- the highest sort: it goes last
  from public.jc_accounts a
 where a.user_id = p.user_id and cardinality(p.kinds) > 0
   and exists (select 1 from public.jc_push_subs s where s.user_id = p.user_id)
   and jc_private.push_has_role(p.user_id, a.community_id, 'community');
