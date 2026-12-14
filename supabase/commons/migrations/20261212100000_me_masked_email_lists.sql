-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- ME — masked email beside names on the event admins list and the Cats station people picker (contract
-- docs/plans/ME-contract.md; ROADMAP "Masked email beside names on the other admin lists", from SN-2).
-- Bodies = the live definitions (pulled 2026-12-12) + one new key each, marked ME. Signatures, return types,
-- SECURITY DEFINER, search_path and grants unchanged (CREATE OR REPLACE keeps the ACL). New keys only (cached pages
-- ignore them). Volunteers never get an email: jc_cat_programme adds it only to the coordinator-only `people` list.

-- ---------- 1. jc_event_admins_list: + email_masked per admin (community admins only, unchanged) ----------
CREATE OR REPLACE FUNCTION public.jc_event_admins_list(p_event uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_comm text;
begin
  v_comm := jc_assert_admin('community');
  if not exists (select 1 from jc_events where id = p_event and community_id = v_comm) then
    raise exception 'NOT_FOUND';
  end if;
  return jsonb_build_object(
    'admins', coalesce((
      select jsonb_agg(jsonb_build_object(
               'user_id', ea.user_id,
               'name', coalesce(a.display_name, jc_mask_email(u.email)),
               'email_masked', jc_mask_email(u.email),                                   -- ME: lookalike names
               'village', h.village_key, 'type', h.home_type, 'building', h.building, 'number', h.number_raw,
               'granted_at', ea.granted_at) order by ea.granted_at)
        from jc_event_admins ea
        join jc_accounts a on a.user_id = ea.user_id
        join auth.users u on u.id = ea.user_id
        left join jc_home_members m on m.user_id = ea.user_id
        left join jc_homes h on h.id = m.home_id
       where ea.event_id = p_event), '[]'::jsonb),
    'links', coalesce((
      select jsonb_agg(jsonb_build_object('id', l.id, 'created_at', l.created_at, 'expires_at', l.expires_at)
                       order by l.created_at)
        from jc_event_admin_links l
       where l.event_id = p_event and l.used_at is null and l.revoked_at is null and l.expires_at > now()), '[]'::jsonb));
end;
$function$;

-- ---------- 2. jc_cat_programme: + email_masked in the coordinator-only people picker ----------
CREATE OR REPLACE FUNCTION public.jc_cat_programme()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_comm text; v_coord boolean;
begin
  v_comm := jc_cat_reader();
  v_coord := jc_admin_has('cats');                       -- coordinator or community admin
  return jsonb_build_object(
    'can_edit', v_coord,
    'areas', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', a.id, 'name', a.name, 'archived', a.archived_at is not null,
               'stations', (select count(*) from jc_cat_stations s where s.area_id = a.id and s.archived_at is null))
             order by a.archived_at is not null, lower(a.name), a.id)
        from jc_cat_areas a
       where a.community_id = v_comm and (v_coord or a.archived_at is null)), '[]'::jsonb),
    'stations', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', s.id, 'code', 'S-' || lpad(s.num::text, 3, '0'), 'area_id', s.area_id,
               'lat', s.lat, 'lng', s.lng, 'landmark', s.landmark, 'access_notes', s.access_notes,
               'private', s.private, 'located_at', s.located_at, 'archived', s.archived_at is not null,
               'people', coalesce((
                 select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
                          'user_id', case when v_coord then p.user_id end, 'role', p.role,
                          'name', coalesce(a.display_name, case when v_coord then jc_mask_email(u.email) end)))
                        order by array_position(array['lead', 'feeder', 'backup'], p.role), lower(a.display_name), p.user_id)
                   from jc_cat_station_people p
                   join jc_accounts a on a.user_id = p.user_id
                   join auth.users u on u.id = p.user_id
                  where p.station_id = s.id
                    and exists (select 1 from jc_module_admins ma
                                 where ma.user_id = p.user_id and ma.community_id = v_comm
                                   and ma.scope in ('cats', 'cats_vol') and ma.granted_at <= p.assigned_at)), '[]'::jsonb),
               'moves', coalesce((
                 select jsonb_agg(jsonb_build_object('lat', m.lat, 'lng', m.lng, 'landmark', m.landmark,
                                                     'from', m.from_at, 'until', m.until_at)
                                  order by m.until_at desc, m.id)
                   from (select * from jc_cat_station_moves m0 where m0.station_id = s.id
                          order by m0.until_at desc, m0.id limit 10) m), '[]'::jsonb))
             order by s.num)
        from jc_cat_stations s
       where s.community_id = v_comm and (v_coord or s.archived_at is null)), '[]'::jsonb),
    -- the people picker (coordinators only): everyone holding a Cats role here
    'people', case when v_coord then coalesce((
      select jsonb_agg(jsonb_build_object(
               'user_id', x.user_id, 'scope', x.scope,
               'name', coalesce(a.display_name, jc_mask_email(u.email)),
               'email_masked', jc_mask_email(u.email))                                  -- ME: lookalike names
             order by lower(coalesce(a.display_name, u.email)), x.user_id)
        from (select ma.user_id, min(ma.scope) as scope                     -- 'cats' < 'cats_vol'
                from jc_module_admins ma
               where ma.community_id = v_comm and ma.scope in ('cats', 'cats_vol')
               group by ma.user_id) x
        join jc_accounts a on a.user_id = x.user_id
        join auth.users u on u.id = x.user_id), '[]'::jsonb) else '[]'::jsonb end);
end;
$function$;
