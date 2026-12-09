-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- DOWN for 20261209120000_sn2a_name_required.sql. Roll the app (SN-2b) back first: it reads name_needed and calls
-- jc_admin_member_name_clear. Run it in one transaction:
--   { echo begin; cat <this file>; echo commit; } > down.sql && supabase db query --linked -f down.sql
-- The four replaced functions return to their pre-SN-2a live bodies (pg_get_functiondef, 2026-12-09): valid only while
-- SN-2a is the latest change to jc_join, jc_display_name_set, jc_me_get and jc_admin_homes_list.
-- Not undone: names already cleaned on save (they stay cleaned); member_name_clear rows in jc_admin_log (harmless).

drop function if exists public.jc_admin_member_name_clear(uuid);

create or replace function public.jc_join(p_community text, p_code text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_uid uuid := auth.uid(); v_existing text;
begin
  if v_uid is null then raise exception 'NOT_SIGNED_IN'; end if;
  select community_id into v_existing from jc_accounts where user_id = v_uid;
  if v_existing is not null then
    if v_existing = p_community then return jc_me_get(); end if;
    raise exception 'ALREADY_MEMBER_ELSEWHERE';
  end if;
  perform jc_rate_take(v_uid, 'join', 10, interval '1 hour');
  if not jc_code_ok(p_community, 'join', p_code) then return jc_fail_return('BAD_CODE'); end if;
  perform jc_rate_clear(v_uid, 'join');
  begin
    insert into jc_accounts (user_id, community_id) values (v_uid, p_community);
  exception when unique_violation then null;  -- double-submit: the other call won
  end;
  return jc_me_get();
end;
$$;

create or replace function public.jc_display_name_set(p_name text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; v_name text := nullif(trim(p_name), '');
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  if char_length(v_name) > 40 then raise exception 'BAD_NAME'; end if;
  update jc_accounts set display_name = v_name where user_id = v_user;
  return jc_me_get();
end;
$$;
create or replace function public.jc_me_get() returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  return jsonb_build_object(
    'community', v_comm,
    'account', (select jsonb_build_object('email', u.email, 'display_name', a.display_name,
                                          'prefs', a.prefs, 'joined_at', a.joined_at)
                  from jc_accounts a join auth.users u on u.id = a.user_id
                 where a.user_id = v_user),
    'home', (select jsonb_build_object(
                      'id', h.id, 'village', h.village_key, 'type', h.home_type,
                      'building', h.building, 'number', h.number_raw,
                      'lat', h.lat, 'lng', h.lng, 'pin_set_at', h.pin_set_at,
                      'members', (select jsonb_agg(jsonb_build_object(
                                           'you', m.user_id = v_user,
                                           'name', coalesce(a2.display_name, jc_mask_email(u2.email)),
                                           'joined_at', m.joined_at) order by m.joined_at)
                                    from jc_home_members m
                                    join jc_accounts a2 on a2.user_id = m.user_id
                                    join auth.users u2 on u2.id = m.user_id
                                   where m.home_id = h.id))
               from jc_homes h where h.id = v_home),
    -- R4a-2: code unlocks + per-person module grants (distinct, sorted — same shape as before)
    'admin_scopes', coalesce((
      select jsonb_agg(s order by s) from (
        select g.scope as s
          from jc_admin_grants g
          join jc_codes c on c.community_id = g.community_id and c.scope = g.scope
                         and c.version = g.code_version
         where g.user_id = v_user and g.last_used_at > now() - interval '60 days'
        union
        select ma.scope from jc_module_admins ma
         where ma.user_id = v_user and ma.community_id = v_comm) x), '[]'::jsonb),
    -- T5.2b: events this person runs (incl. the 5-day read window after close)
    'admin_events', coalesce((
      select jsonb_agg(ea.event_id order by ev.created_at desc)
        from jc_event_admins ea join jc_events ev on ev.id = ea.event_id
       where ea.user_id = v_user and ev.community_id = v_comm
         and (ev.status <> 'archived' or ev.archived_at > now() - interval '5 days')), '[]'::jsonb),
    'is_owner', jc_is_owner());                                                  -- T5.3: the feedback inbox
end;
$$;

create or replace function public.jc_admin_homes_list() returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text;
begin
  v_comm := jc_assert_admin('community');
  return jsonb_build_object(
    'homes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', h.id, 'village', h.village_key, 'type', h.home_type, 'building', h.building,
               'number', h.number_raw, 'lat', h.lat, 'lng', h.lng, 'pin_set_at', h.pin_set_at,
               'flags', h.flags, 'created_at', h.created_at,
               'members', coalesce((
                 select jsonb_agg(jsonb_build_object(
                          'user_id', m.user_id,
                          'name', coalesce(a.display_name, jc_mask_email(u.email)),
                          'joined_at', m.joined_at, 'via', m.via) order by m.joined_at)
                   from jc_home_members m
                   join jc_accounts a on a.user_id = m.user_id
                   join auth.users u on u.id = m.user_id
                  where m.home_id = h.id), '[]'::jsonb))
             order by h.village_key, h.building_norm, h.number_norm)
        from jc_homes h where h.community_id = v_comm), '[]'::jsonb),
    'pending', coalesce((
      select jsonb_agg(jsonb_build_object(
               'invite_id', i.id, 'home_id', i.home_id,
               'requester', coalesce(a.display_name, jc_mask_email(u.email)),
               'created_at', i.created_at))
        from jc_home_invites i
        join jc_accounts a on a.user_id = i.requested_by
        join auth.users u on u.id = i.requested_by
       where i.community_id = v_comm and i.used_at is null and i.declined_at is null), '[]'::jsonb));
end;
$$;


drop function if exists public.jc_name_reserved(text);
drop function if exists public.jc_name_fold(text);
alter table public.jc_accounts drop column if exists name_needed;   -- every "needs a name" mark is lost
