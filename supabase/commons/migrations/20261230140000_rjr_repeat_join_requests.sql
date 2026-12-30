-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- RJR — asking twice to join the same full home adds one request. Contract docs/plans/RJR-contract.md.
--
-- One function body, jc_private.jc_invite_accept_core: the live body (md5 9b7f5a41f4db17e635d62de5a3aab0c8, read 2026-12-30)
-- plus the two places marked RJR. Both run after the home's row lock, so two accepts at once are taken one by one. Neither
-- takes a new lock: the order stays invite, then home, as in jc_admin_invite_decide.
-- Signature and grants: unchanged (CREATE OR REPLACE keeps them). Stored rows: none change (live had no doubled request).
-- Rollback: tests/sql/rollback/20261230140000_rjr_repeat_join_requests.down.sql

set local lock_timeout = '5s';

create or replace function jc_private.jc_invite_accept_core(p_token text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; inv public.jc_home_invites%rowtype;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  if v_home is not null then raise exception 'ALREADY_HAS_HOME'; end if;
  select * into inv from jc_home_invites
   where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex')
   for update;
  if inv.id is null or inv.community_id <> v_comm then raise exception 'BAD_INVITE'; end if;
  if inv.declined_at is not null and inv.requested_by = v_user then raise exception 'INVITE_DECLINED'; end if;
  if inv.used_at is not null or inv.declined_at is not null or inv.expires_at <= now()
     or (inv.requested_by is not null and inv.requested_by <> v_user)
     or not exists (select 1 from jc_home_members
                     where user_id = inv.created_by and home_id = inv.home_id) then
    raise exception 'BAD_INVITE';
  end if;

  perform 1 from jc_homes where id = inv.home_id for update;
  -- RJR: the lock may have waited for an approval of this person's other request
  if exists (select 1 from jc_home_members where user_id = v_user) then raise exception 'ALREADY_HAS_HOME'; end if;
  if (select count(*) from jc_home_members where home_id = inv.home_id) >= 4 then
    -- RJR: one waiting request per person and home (waiting = on jc_admin_homes_list); this link stays unused
    if inv.requested_by is null
       and not exists (select 1 from jc_home_invites w
                        where w.home_id = inv.home_id and w.requested_by = v_user
                          and w.used_at is null and w.declined_at is null) then
      update jc_home_invites set requested_by = v_user where id = inv.id;
      perform jc_notice(v_comm, 'over_cap', inv.home_id, jsonb_build_object('invite_id', inv.id));
    end if;
    return jsonb_build_object('status', 'pending_approval');
  end if;

  begin
    insert into jc_home_members (user_id, community_id, home_id, via)
    values (v_user, v_comm, inv.home_id, 'invite');
  exception when unique_violation then raise exception 'ALREADY_HAS_HOME';
  end;
  update jc_home_invites set used_by = v_user, used_at = now() where id = inv.id;
  return jsonb_build_object('status', 'joined', 'me', jc_me_get());
end;
$$;
