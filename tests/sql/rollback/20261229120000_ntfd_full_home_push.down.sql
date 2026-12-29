-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- Rollback of 20261229120000_ntfd_full_home_push.sql (NTF-d). Run in one transaction. The two functions and the trigger go back to NTF-c's;
-- the kind, its queued notifications and the choices for it are dropped; other choices stay. Put the app back first.
set local lock_timeout = '5s';
drop trigger jc_admin_notices_push_admins on public.jc_admin_notices;
create trigger jc_admin_notices_push_admins after insert on public.jc_admin_notices
  for each row when (new.kind in ('pin_flag', 'departure', 'moderation_spike')) execute function jc_private.push_admin_notices_trg();

create or replace function jc_private.push_admin_notices_trg() returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_kind text := case new.kind when 'pin_flag' then 'admin_pin' when 'departure' then 'admin_left' else 'admin_moderation' end;
begin
  if v_kind = 'admin_moderation' then
    perform jc_private.push_fan(new.community_id, v_kind, null, null, interval '0', interval '0');
  else
    -- not whoever did it: the person setting the pin, leaving, or removing someone; nor the person removed
    perform jc_private.push_fan(new.community_id, v_kind, null,
                                array[auth.uid(), case when v_kind = 'admin_left' then nullif(current_setting('jc.left_user', true), '')::uuid end],
                                interval '5 minutes', interval '1 hour');
  end if;
  return null;
exception when others then
  perform jc_private.push_fail(new.community_id, v_kind, null, null, sqlstate);
  return null;
end;
$$;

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
    when 'admin_reports' then exists (             -- the hour's reports that made the spike
      select 1 from jc_market_reports r
       where r.community_id = p_comm and r.resolved_at is null and r.created_at > p_since - interval '1 hour')
    else false end;
$$;

delete from public.jc_push_queue where kind = 'admin_full';
update public.jc_push_prefs set kinds = array_remove(kinds, 'admin_full') where 'admin_full' = any (kinds);
delete from public.jc_push_kinds where kind = 'admin_full';
delete from supabase_migrations.schema_migrations where version = '20261229120000';
