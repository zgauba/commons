-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- IM-1 Cats map: sightings as pins (docs/plans/IM-incident-map.md; contract docs/plans/IM-1-contract.md, agreed by Zee
-- 2026-12-08). One new programme-only read; no table change, no existing function changed.
--
-- jc_cat_map_points(p_days): the sightings of the last 30 / 90 / 365 days (null = all), for the programme map.
--   - Programme only (jc_cat_reader: coordinators, volunteers, community admins); residents get NOT_ADMIN.
--   - Hidden sightings are never returned (a map is for patterns; moderated entries don't count), to anyone.
--   - Position: the sighting's own pin, else its station's current pin (at = 'station'); area-only sightings have no
--     position and are only counted ('unplaced'). Accepted (review): a station that moved draws its older sightings
--     at the new pin, and an archived station still places its sightings; the popup names the station.
--   - At most 2,000 points, newest first; 'truncated' says when there were more.
--   - No user ids, no names, no notes: what a pin's popup needs only.
-- STABLE and calls no writer (PostgREST runs it read-only).
--
-- Down: drop function public.jc_cat_map_points(integer);

create function public.jc_cat_map_points(p_days integer) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_comm text; v_since timestamptz; v_points jsonb; v_n int; v_unplaced int;
begin
  v_comm := jc_cat_reader();
  if p_days is not null and p_days not in (30, 90, 365) then raise exception 'BAD_FIELDS'; end if;
  v_since := case when p_days is null then '-infinity'::timestamptz else now() - make_interval(days => p_days) end;

  with s as (
    select g.id, g.seen_at, g.cat_id, g.description, g.station_id,
           coalesce(g.lat, st.lat) as lat, coalesce(g.lng, st.lng) as lng,
           case when g.lat is not null then 'pin' when st.id is not null then 'station' end as placed
      from jc_cat_sightings g
      left join jc_cat_stations st on st.id = g.station_id and st.community_id = v_comm
     where g.community_id = v_comm and g.hidden_at is null and g.seen_at >= v_since
  ), placed as (
    select * from s where lat is not null order by seen_at desc, id desc limit 2001
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', p.id, 'seen_at', p.seen_at, 'lat', p.lat, 'lng', p.lng, 'placed', p.placed,
           'station_id', case when p.placed = 'station' then p.station_id end,
           'cat', case when k.id is not null then jsonb_build_object(
                    'id', k.id, 'code', 'C-' || lpad(k.num::text, 3, '0'), 'name', k.name) end,
           'description', p.description)
           order by p.seen_at desc, p.id desc) filter (where p.rn <= 2000), '[]'::jsonb),
         count(*)
    into v_points, v_n
    from (select placed.*, row_number() over (order by seen_at desc, id desc) rn from placed) p
    left join jc_cats k0 on k0.id = p.cat_id and k0.community_id = v_comm              -- review: same guard as stations
    left join jc_cats k on k.id = coalesce(k0.merged_into, k0.id) and k.community_id = v_comm;

  -- the same join as the points (review): a sighting with no pin and no usable station is counted, never lost
  select count(*) into v_unplaced
    from jc_cat_sightings g
    left join jc_cat_stations st on st.id = g.station_id and st.community_id = v_comm
   where g.community_id = v_comm and g.hidden_at is null and g.seen_at >= v_since
     and g.lat is null and st.id is null;

  return jsonb_build_object('points', v_points, 'truncated', v_n > 2000, 'unplaced', v_unplaced, 'days', p_days);
end;
$$;

revoke all on function public.jc_cat_map_points(integer) from public, anon;
grant execute on function public.jc_cat_map_points(integer) to authenticated;
