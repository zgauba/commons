-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- HV2a — Commons home v2: database (contract docs/plans/HV2a-contract.md; plan docs/plans/HV2-plan.md, decisions
-- H1–H8 and A6 by Zeeshan 2026-12-14, Q1–Q3 defaults).
--
-- 1. jc_home_for_me(): the one read behind the hub's "For You" (H8: replaces jc_pets_alerts + MK's interim notice +
--    four more reads). STABLE, SECURITY DEFINER, authenticated only. Every section is community-scoped through
--    jc_me(); a section is null while its module is off (never MODULE_OFF), and an object with n = 0 when on and empty:
--      missing      {n, first: {id, name, species, since, note}}   pets on; active owned missing pets, newest first
--      seen_out     [{id, name, at}] (≤ 2)                         pets on; the caller's home's pets seen in 24 h
--      cat_reports  {n, oldest_at}                                 cats on AND the caller is cats / cats_vol /
--                                                                  community admin (H3); open cat reports, a count only
--      event        {n, first: {id, title_en, title_ar, starts_at}} events on + a home; live, sign-ups open, not
--                                                                  coming soon, not ended, not full, no entry for the
--                                                                  home; soonest first
--      booking      {n: 1, id, facility, facility_ar, starts_at, ends_at} | {n: 0}   bookings on; the home's next booked
--                                                                  slot starting within 7 days
--      market       jc_market_for_me()                             marketplace or borrow on (MK owns the shape, H6)
--      failed       [section keys that raised]                     each section in its own exception block, so one
--                                                                  failure never hides the rest (premortem #2); the
--                                                                  error goes to the Postgres log as a WARNING
--    No other person's name, home or number travels: the missing pet's name, species and owner-typed note are what
--    the Pets list shows every member; the reports section is a count.
-- 2. jc_cat_reports_list(p_show) (body change, Q1): a caller whose only Cats role is the volunteer one ('cats_vol')
--    gets the open cat reports in the public JSON (jc_stray_report_json(r, false) minus has_contact: no contact, no
--    reporter home, not even whether a number was left);
--    'closed' and jc_cat_report_close stay coordinators + community admins (NOT_ADMIN). Signature, VOLATILE, ACL
--    unchanged. Coordinators / community admins: unchanged (body from the live definition, 2026-12-15).
-- 3. jc_private.pet_photo_can_read (body change, Q1 "place, note, photo and map"): a volunteer reads the photo of an
--    OPEN cat report while Cats is on and the reporter is still a member (the coordinators' rule). Body = the live
--    definition 2026-12-15 (= MK-a's file) + the line marked HV2a.
-- +1 authenticated fn: jc_home_for_me. Replaced (signatures unchanged): jc_cat_reports_list,
--   jc_private.pet_photo_can_read. jc_pets_alerts and jc_market_for_me are not changed (cached hub pages call them).
-- Rollback: drop function public.jc_home_for_me(); restore jc_cat_reports_list from
--   20261120100000_cc7a_cat_reports.sql and jc_private.pet_photo_can_read from 20261214200000_mk_a_marketplace.sql;
--   delete the history row.

-- ---------- 1. jc_home_for_me ----------
create or replace function public.jc_home_for_me() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_user uuid; v_comm text; v_home uuid; v_mods jsonb;
        v_pets boolean; v_cats boolean; v_events boolean; v_book boolean; v_mk boolean;
        v_failed text[] := '{}';
        v_missing jsonb; v_seen jsonb; v_reports jsonb; v_event jsonb; v_booking jsonb; v_market jsonb;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  select modules into v_mods from jc_communities where id = v_comm;
  v_pets   := coalesce((v_mods -> 'pets' ->> 'enabled')::boolean, false);
  v_cats   := coalesce((v_mods -> 'cats' ->> 'enabled')::boolean, false);
  v_events := coalesce((v_mods -> 'events' ->> 'enabled')::boolean, false);
  v_book   := coalesce((v_mods -> 'bookings' ->> 'enabled')::boolean, false);
  v_mk     := coalesce((v_mods -> 'marketplace' ->> 'enabled')::boolean, false)
              or coalesce((v_mods -> 'borrow' ->> 'enabled')::boolean, false);

  if v_pets then
    begin
      select jsonb_build_object('n', count(*),
               'first', (array_agg(jsonb_build_object('id', p.id, 'name', p.name, 'species', p.species,
                                                       'since', p.missing_since, 'note', p.last_seen_note)
                                   order by p.missing_since desc nulls last, p.id))[1])
        into v_missing
        from jc_pets p
       where p.community_id = v_comm and p.status = 'active' and p.kind = 'owned' and p.missing;
      -- as jc_pets_alerts.seen_out (R5b-2b-0), capped at 2
      select coalesce(jsonb_agg(x order by at desc, id), '[]'::jsonb) into v_seen
        from (select jsonb_build_object('id', p.id, 'name', p.name, 'at', s.at) x, s.at, p.id
                from jc_pets p
                cross join lateral (select max(si.seen_at) as at from jc_pet_sightings si
                                     where si.pet_id = p.id and not si.hidden
                                       and si.seen_at > now() - interval '24 hours') s
               where v_home is not null and p.home_id = v_home and p.community_id = v_comm
                 and p.status = 'active' and not p.missing and s.at is not null
               order by s.at desc, p.id limit 2) q;
    exception when others then
      raise warning 'jc_home_for_me pets: %', sqlerrm; v_failed := array_append(v_failed, 'pets'); v_missing := null; v_seen := null;
    end;
  end if;

  if v_cats then
    begin
      if jc_admin_has('cats') or jc_admin_has('cats_vol') then        -- H3: coordinators, volunteers, community admins
        select jsonb_build_object('n', count(*), 'oldest_at', min(r.created_at)) into v_reports
          from jc_stray_reports r
         where r.community_id = v_comm and r.state = 'open' and r.species = 'cat';
      end if;
    exception when others then
      raise warning 'jc_home_for_me cat_reports: %', sqlerrm; v_failed := array_append(v_failed, 'cat_reports'); v_reports := null;
    end;
  end if;

  if v_events then
    begin
      if v_home is not null then
        select jsonb_build_object('n', count(*),
                 'first', (array_agg(jsonb_build_object('id', ev.id, 'title_en', ev.title_en, 'title_ar', ev.title_ar,
                                                         'starts_at', ev.starts_at)
                                     order by ev.starts_at nulls last, ev.id))[1])
          into v_event
          from jc_events ev
         where ev.community_id = v_comm and ev.status = 'live' and ev.signups_open and not ev.coming_soon
           and coalesce(jc_private.event_ends(ev.starts_at, ev.ends_at) >= now(), true)
           and (ev.capacity is null
                or (select count(*) from jc_event_entries en where en.event_id = ev.id and en.status = 'in') < ev.capacity)
           and not exists (select 1 from jc_event_entries en where en.event_id = ev.id and en.home_id = v_home);
      end if;
    exception when others then
      raise warning 'jc_home_for_me event: %', sqlerrm; v_failed := array_append(v_failed, 'event'); v_event := null;
    end;
  end if;

  if v_book then
    begin
      select coalesce((
        select jsonb_build_object('n', 1, 'id', b.id, 'facility', f.name_en, 'facility_ar', f.name_ar,
                                  'starts_at', b.starts_at, 'ends_at', b.ends_at)
          from jc_bookings b join jc_facilities f on f.id = b.facility_id
         where v_home is not null and b.home_id = v_home and b.community_id = v_comm and b.status = 'booked'
           and b.starts_at > now() and b.starts_at <= now() + interval '7 days'
         order by b.starts_at, b.id limit 1), jsonb_build_object('n', 0)) into v_booking;
    exception when others then
      raise warning 'jc_home_for_me booking: %', sqlerrm; v_failed := array_append(v_failed, 'booking'); v_booking := null;
    end;
  end if;

  if v_mk then
    begin
      v_market := jc_market_for_me();
    exception when others then
      raise warning 'jc_home_for_me market: %', sqlerrm; v_failed := array_append(v_failed, 'market'); v_market := null;
    end;
  end if;

  return jsonb_build_object('v', 1, 'missing', v_missing, 'seen_out', v_seen, 'cat_reports', v_reports,
                            'event', v_event, 'booking', v_booking, 'market', v_market, 'failed', to_jsonb(v_failed));
end;
$$;
revoke all on function public.jc_home_for_me() from public, anon;
grant execute on function public.jc_home_for_me() to authenticated;

-- ---------- 2. jc_cat_reports_list: + a read-only branch for volunteers ----------
create or replace function public.jc_cat_reports_list(p_show text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public', 'pg_temp'
as $function$
declare v_comm text;
begin
  -- HV2a (Q1): a volunteer ('cats_vol', and no coordinator role) reads the open queue in the public JSON: no
  -- WhatsApp number, no home of whoever sent it (the report form promises the number to coordinators only);
  -- closing stays with coordinators. (Wording avoids the column name: s13 H07a scans function bodies for it.)
  if not jc_admin_has('cats') and jc_admin_has('cats_vol') then
    v_comm := jc_assert_admin('cats_vol');                 -- touches last_used_at, like the coordinator path
    perform jc_module_on(v_comm, 'cats');
    if coalesce(p_show, '') not in ('open', 'closed') then raise exception 'BAD_FIELDS'; end if;
    if p_show <> 'open' then raise exception 'NOT_ADMIN'; end if;
    return coalesce((select jsonb_agg(jc_stray_report_json(r, false) - 'has_contact' order by r.created_at, r.id)   -- security L1
                       from jc_stray_reports r where r.community_id = v_comm and r.state = 'open'
                        and r.species = 'cat'), '[]'::jsonb);
  end if;
  v_comm := jc_assert_admin('cats');                       -- coordinators + community admins
  perform jc_module_on(v_comm, 'cats');
  if coalesce(p_show, '') not in ('open', 'closed') then raise exception 'BAD_FIELDS'; end if;
  if p_show = 'open' then
    return coalesce((select jsonb_agg(jc_stray_report_json(r, true) order by r.created_at, r.id)
                       from jc_stray_reports r where r.community_id = v_comm and r.state = 'open'
                        and r.species = 'cat'), '[]'::jsonb);          -- db review M1
  end if;
  -- the newest 200 closed; open is bounded by the caps + 60-day expiry
  return coalesce((select jsonb_agg(jc_stray_report_json(c, true) order by c.closed_at desc, c.id desc)
                     from (select * from jc_stray_reports r where r.community_id = v_comm and r.state <> 'open' and r.species = 'cat'
                            order by r.closed_at desc, r.id desc limit 200) c), '[]'::jsonb);
end;
$function$;

-- ---------- 3. jc_private.pet_photo_can_read: + volunteers read open cat reports' photos ----------
create or replace function jc_private.pet_photo_can_read(p_name text)
 returns boolean
 language sql
 stable security definer
 set search_path to 'public', 'pg_temp'
as $function$
  select exists (
    select 1 from public.jc_pets p
      join public.jc_accounts a on a.user_id = auth.uid() and a.community_id = p.community_id
      join public.jc_communities c on c.id = p.community_id
     where p.status = 'active'
       and coalesce((c.modules -> 'pets' ->> 'enabled')::boolean, false)
       and (p.photo_path = p_name
            or (p.pending_photo_path = p_name and p.pending_photo_by = auth.uid())))
  -- PHOTOS: a report's photo — its reporter or this community's queue holders; a pending one — its uploader
  -- CC-7d: Cats only — the reporter + Cats coordinators / community admins while Cats is on (Pets admins' transition
  -- branch from CC-7a removed with Organizer Tools' Reported strays)
  or exists (
    select 1 from public.jc_stray_reports r
      join public.jc_accounts a on a.user_id = auth.uid() and a.community_id = r.community_id
      join public.jc_communities c on c.id = r.community_id
     where coalesce((c.modules -> 'cats' ->> 'enabled')::boolean, false)
       -- organizers: only while the reporter is still a member (security 1b M2). Community isolation of the admin
       -- branch rests on the join above: jc_accounts.user_id is the PK (one community per account) and grants are
       -- tied to that account — jc_admin_has has no community check of its own (security 1b L1).
       and ((r.photo_path = p_name
             and (r.reporter = auth.uid()
                  or ((public.jc_admin_has('cats')
                       or (r.state = 'open' and r.species = 'cat' and public.jc_admin_has('cats_vol')))   -- HV2a: volunteers, open cat reports
                      and exists (select 1 from public.jc_accounts ra
                                   where ra.user_id = r.reporter and ra.community_id = r.community_id))))
            or (r.pending_photo_path = p_name and r.pending_photo_by = auth.uid())))
  -- CC-3: a cat's current photo — any member of its community while Cats is on (photos are in the resident view);
  -- a pending one — its uploader only
  or exists (
    select 1 from public.jc_pet_photos ph
      join public.jc_cats k on k.id = ph.cat_id
      join public.jc_accounts a on a.user_id = auth.uid() and a.community_id = k.community_id
      join public.jc_communities c on c.id = k.community_id
     where ph.path = p_name
       and coalesce((c.modules -> 'cats' ->> 'enabled')::boolean, false)
       and (ph.state = 'current' or (ph.state = 'pending' and ph.created_by = auth.uid())))
  -- MK: a listing's photo — its poster (also while expired, for Relist), members while the listing is visible,
  -- Marketplace / community admins of its community (to judge a report); a pending one — its uploader only
  or exists (
    select 1 from public.jc_pet_photos ph
      join public.jc_market_listings l on l.id = ph.listing_id
      join public.jc_accounts a on a.user_id = auth.uid() and a.community_id = l.community_id
     where ph.path = p_name
       and ((ph.state = 'pending' and ph.created_by = auth.uid())
            or (ph.state = 'current'
                and (l.poster = auth.uid()
                     or (public.jc_market_visible(l)
                         and exists (select 1 from public.jc_home_members hm                  -- review: not a removed member
                                      where hm.user_id = auth.uid() and hm.community_id = l.community_id))
                     or (l.state = 'open' and public.jc_admin_has('marketplace'))))));
$function$;
