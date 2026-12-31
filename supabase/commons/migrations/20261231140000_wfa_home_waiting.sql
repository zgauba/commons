-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- WFA — My Home says you're waiting for approval. Contract docs/plans/WFA-contract.md, rows 1 to 4.
--
-- jc_home_waiting(): the homes the caller asked to join and an admin hasn't decided about yet. A list of
--   {village, type, building, number}, as in jc_me_get's home. Empty for someone who has a home or never asked; NOT_MEMBER for someone who
--   isn't a member. "Waiting" is what Waiting for You shows an admin (jc_admin_homes_list): the link's own date doesn't matter.
-- One new function, for signed-in people only. No existing function, table or row changes.
-- Rollback: tests/sql/rollback/20261231140000_wfa_home_waiting.down.sql

set local lock_timeout = '5s';

create function public.jc_home_waiting() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  if v_home is not null then return '[]'::jsonb; end if;   -- a request can outlive getting a home by a moment (SMF)
  return coalesce((
    select jsonb_agg(jsonb_build_object('village', h.village_key, 'type', h.home_type, 'building', h.building, 'number', h.number_raw)
                     order by h.village_key, h.building_norm, h.number_norm, h.id)
      from jc_homes h
     where h.community_id = v_comm
       and h.id in (select i.home_id from jc_home_invites i
                     where i.community_id = v_comm and i.requested_by = v_user and i.used_at is null and i.declined_at is null)), '[]'::jsonb);
end;
$$;

revoke all on function public.jc_home_waiting() from public, anon, authenticated, service_role;
grant execute on function public.jc_home_waiting() to authenticated;
