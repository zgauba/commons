-- Cumulative permission surface for JubailCommons. Every slice that adds or
-- removes a callable function updates the two lists below — this file is the
-- single source of truth for "who can call what".

do $t$
declare
  k int := 0; n int; s text; v_actual text[];
  v_anon_expected text[] := array['jc_config_get', 'jc_health', 'jc_hit'];  -- T3 retired jc_code_check; T4b jc_health
  v_auth_expected text[] := array[
    -- S1
    'jc_account_delete', 'jc_admin_code_rotate', 'jc_admin_exit', 'jc_admin_home_edit',
    'jc_admin_homes_list', 'jc_admin_invite_decide', 'jc_admin_log_list',
    'jc_admin_member_remove', 'jc_admin_notice_resolve', 'jc_admin_notices_list', 'jc_admin_unlock',
    'jc_config_get', 'jc_directory_list', 'jc_display_name_set', 'jc_home_claim',
    'jc_home_edit', 'jc_home_leave', 'jc_home_pin_set', 'jc_invite_accept', 'jc_invite_create',
    'jc_join', 'jc_me_get', 'jc_prefs_set',
    -- S2
    'jc_hit', 'jc_events_list', 'jc_event_get', 'jc_event_signup', 'jc_entry_withdraw',
    'jc_entry_live_set', 'jc_entry_report', 'jc_entry_reports_clear', 'jc_my_history',
    'jc_event_stats_get', 'jc_admin_events_list', 'jc_admin_event_save', 'jc_admin_event_publish',
    'jc_admin_event_signups', 'jc_admin_entries_list', 'jc_admin_entry_moderate', 'jc_event_close',
    -- S3
    'jc_facilities_list', 'jc_facility_day', 'jc_booking_create', 'jc_booking_cancel', 'jc_my_bookings', 'jc_my_bookings_past',
    'jc_admin_facilities_list', 'jc_admin_facility_save', 'jc_admin_facility_status',
    'jc_admin_facility_day', 'jc_admin_booking_cancel', 'jc_admin_booking_name_clear',
    'jc_admin_block_create', 'jc_admin_block_remove',
    -- S4
    'jc_pets_list', 'jc_pet_get', 'jc_pet_save', 'jc_pet_missing_set', 'jc_pet_archive',
    'jc_pet_sighting_add', 'jc_pet_photo_begin', 'jc_pet_photo_commit', 'jc_pet_photo_remove',
    'jc_admin_pets_list', 'jc_admin_pet_archive',   -- CC-7d dropped jc_admin_stray_save, jc_admin_pet_care_add
    'jc_admin_sighting_hide',
    -- T4
    'jc_admin_report', 'jc_health',
    -- T5.2 PR 3a
    'jc_admin_broadcast_set', 'jc_admin_home_pin_set', 'jc_admin_entry_pin_set',
    -- T5.2 PR A (per-event admins)
    'jc_event_admin_link_create', 'jc_event_admin_accept', 'jc_event_admins_list', 'jc_event_admin_revoke',
    -- T5.2 PR 3b (event kinds)
    'jc_admin_entry_spot_set',
    -- T5.3 (feedback)
    'jc_feedback_send', 'jc_feedback_list', 'jc_feedback_mark_read',
    -- T5.4 (coming soon)
    'jc_admin_event_announce',
    -- R2a (events audit)
    'jc_admin_broadcast_set_event',
    -- R2b-1 (organizer event-night actions)
    'jc_admin_entry_live_set', 'jc_admin_entry_withdraw', 'jc_entry_supply_clear',
    -- R4a (courts to spec: private bookings, effective rules)
    'jc_booking_book', 'jc_booking_privacy_set', 'jc_admin_booking_rules',
    -- R4a-2 (per-person module admins by invite link)
    'jc_module_admin_link_create', 'jc_module_admin_accept', 'jc_module_admins_list', 'jc_module_admin_revoke',
    -- R5a (pets to spec)
    'jc_pets_group_get',   -- CC-7d dropped jc_admin_pet_care_set
    'jc_admin_pets_group_set',
    -- RM-a (renamable modules)
    'jc_admin_module_label_set',
    -- R5b-2b-0 (pets alerts for the hub)
    'jc_pets_alerts',
    -- report a new stray (PR 1a)
    'jc_stray_report_add', 'jc_stray_reports_mine',   -- CC-7d dropped jc_admin_stray_reports_list / _close
    'jc_stray_report_contact_clear',
    -- report a new stray (PR 1b: photos)
    'jc_stray_report_photo_begin', 'jc_stray_report_photo_commit', 'jc_stray_report_photo_remove',
    -- soft archive (PR 1)
    'jc_admin_pet_restore', 'jc_admin_pet_hidden_sightings', 'jc_admin_sighting_unhide',
    -- CC-2 (Cats areas + stations)
    'jc_cat_places', 'jc_cat_programme', 'jc_cat_area_save', 'jc_cat_station_save',
    -- CC-3 (Cats register)
    'jc_cats_public', 'jc_cat_register', 'jc_cat_save', 'jc_cat_merge', 'jc_cat_unmerge',
    'jc_cat_photo_begin', 'jc_cat_photo_commit', 'jc_cat_photo_remove',
    -- CC-4 (Cats visits + sightings)
    'jc_cat_visit_add', 'jc_cat_sighting_add', 'jc_cat_activity', 'jc_cat_log_hide', 'jc_cat_sighting_link',
    'jc_cat_problem_solve',                       -- CTG
    -- Pets admins mark missing
    'jc_admin_pet_missing_set',
    -- CC-5 (Cats vet log)
    'jc_cat_vet_add',
    -- CC-7a Cats reports queue
    'jc_cat_reports_list', 'jc_cat_report_close',
    -- IM-1 Cats map: sightings as pins
    'jc_cat_map_points',
    -- IM-3 Cats road incidents
    'jc_cat_incident_add', 'jc_cat_incident_edit', 'jc_cat_incident_mark_deceased', 'jc_cat_incident_points',
    'jc_cat_incidents_public',
    -- SN-2a name required
    'jc_admin_member_name_clear',
    -- AG-1a admin roles by email
    'jc_admin_member_find', 'jc_admin_roles_give', 'jc_admin_roles_seen', 'jc_admin_step_down',
    -- AM-1a modules on / off
    'jc_admin_module_set',
    -- R6a The Community (Info pages)
    'jc_info_pages', 'jc_admin_info_list', 'jc_admin_info_save', 'jc_admin_info_hide', 'jc_admin_info_move',
    -- MK-a Marketplace (Buy & Sell)
    'jc_market_list', 'jc_market_get', 'jc_market_save', 'jc_market_still', 'jc_market_relist',
    'jc_market_ended_dismiss', 'jc_market_close', 'jc_market_report', 'jc_market_photo_begin',
    'jc_market_photo_commit', 'jc_market_photo_remove', 'jc_market_for_me', 'jc_admin_market_queue',
    'jc_admin_market_hide', 'jc_admin_market_unhide', 'jc_admin_market_remove', 'jc_admin_market_dismiss',
    -- MK-d Marketplace (Borrow)
    'jc_market_lending_set', 'jc_market_borrow_request', 'jc_market_borrow_withdraw', 'jc_market_request_seen',
    'jc_market_loan_decide', 'jc_market_loan_lent', 'jc_market_loan_return_by', 'jc_market_loan_returned',
    -- HV2a Commons home v2
    'jc_home_for_me',
    -- MK-WA-a: the Marketplace classifieds group link
    'jc_market_group_get', 'jc_admin_market_group_set',
    -- WP-a web push devices + kinds
    'jc_push_subscribe', 'jc_push_unsubscribe', 'jc_push_status', 'jc_push_prefs_set'];
begin
  v_anon_expected := v_anon_expected || array['jc_join_open'];   -- JWC: is a community taking joins (signed out)
  v_auth_expected := v_auth_expected || array['jc_join_open'];
  v_auth_expected := v_auth_expected || array['jc_push_test'];   -- WP-c: Send Me a Test (members)
  v_anon_expected := v_anon_expected || array['jc_hit_v2'];      -- MET: page visit with installed / browser
  v_auth_expected := v_auth_expected || array['jc_hit_v2', 'jc_active_mark', 'jc_join_source_note', 'jc_platform_metrics'];
  -- DIG-c3: the digest in App Health, platform owner only (NOT_OWNER)
  v_auth_expected := v_auth_expected || array['jc_digest_health', 'jc_digest_pause', 'jc_digest_resume', 'jc_digest_alarms_seen', 'jc_digest_codes_resume'];
  v_auth_expected := v_auth_expected || array['jc_push_opened', 'jc_push_numbers'];   -- NTK-a: a notification was opened (members); the totals, platform owner only (NOT_OWNER)
  v_auth_expected := v_auth_expected || array['jc_inbox_dismiss'];   -- INB: For You Seen ✕ (members)
  v_auth_expected := v_auth_expected || array['jc_consent_record'];   -- CNS: join tick box + home-location acknowledgement
  /* === CGT (server-side consent gate) additions === */
  if to_regprocedure('public.jc_join_v2(text, text)') is not null then   -- CGT: the gated join / claim / invite accept
    v_auth_expected := v_auth_expected || array['jc_join_v2', 'jc_home_claim_v2', 'jc_invite_accept_v2'];
  end if;
  /* === end CGT === */
  /* === CMP (places on the Community map) additions === */
  if to_regprocedure('public.jc_places_list()') is not null then   -- CMP-a: residents' places + Report Status; admin places
    v_auth_expected := v_auth_expected || array['jc_places_list', 'jc_place_report', 'jc_admin_places_list',
      'jc_admin_place_save', 'jc_admin_places_import', 'jc_admin_place_remove', 'jc_admin_place_check',
      'jc_admin_places_still_open', 'jc_admin_community_homes_set'];
  end if;
  /* === end CMP === */
  /* === CMP-c (report the status of a place or a court) additions === */
  if to_regprocedure('public.jc_court_report(uuid, text, text, double precision, double precision)') is not null then
    v_auth_expected := v_auth_expected || array['jc_court_report', 'jc_admin_court_status_set'];
  end if;
  /* === end CMP-c === */
  /* === FBR (feedback requests) additions === */
  v_auth_expected := v_auth_expected || array['jc_feedback_send_v2', 'jc_feedback_area_list', 'jc_feedback_area_done'];
  /* === end FBR === */
  if to_regclass('public.jc_push_kinds') is not null then   -- NTF-a
    v_auth_expected := v_auth_expected || array['jc_push_prefs_set_v2'];
  end if;
  if to_regclass('public.jc_parcel_alerts') is not null then   -- PN
    v_auth_expected := v_auth_expected || array['jc_parcel_send', 'jc_parcel_undo', 'jc_parcel_got'];
  end if;
  if to_regclass('public.jc_digest_prefs') is not null then   -- DIG-a1
    v_auth_expected := v_auth_expected || array['jc_digest_get', 'jc_digest_save', 'jc_digest_confirm', 'jc_digest_off'];
  end if;
  if to_regprocedure('public.jc_digest_code_ask()') is not null then   -- DIG-b3
    v_auth_expected := v_auth_expected || array['jc_digest_code_ask'];
  end if;
  if to_regclass('public.jc_cat_protocols') is not null then   -- CC-8a
    v_auth_expected := v_auth_expected || array['jc_cat_protocols_public', 'jc_cat_protocols_programme', 'jc_cat_protocol_save',
      'jc_cat_protocol_hide', 'jc_cat_protocol_move'];
  end if;
  if to_regprocedure('public.jc_home_waiting()') is not null then   -- WFA: the homes the caller waits for
    v_auth_expected := v_auth_expected || array['jc_home_waiting'];
  end if;
  -- RCN-a: jc_private.consent_state(uuid) is a private helper, never on either list above; jc_me_get (already listed)
  -- only gains a key. G13 covers jc_private in general; this pins the helper by name (callable by no client role).
  if to_regprocedure('jc_private.consent_state(uuid)') is not null then   -- absent before RCN-a (s73 RC13 proves it exists)
    if has_function_privilege('anon', 'jc_private.consent_state(uuid)', 'execute')
       or has_function_privilege('authenticated', 'jc_private.consent_state(uuid)', 'execute') then
      raise exception 'FAIL G22 jc_private.consent_state is callable by anon/authenticated'; end if;
    k := k + 1;
  end if;
  -- (No real-community guard here any more: every slice uses its own test community, and build_dryrun.sh
  -- refuses to build a paste whose test files name the real one. See 01_fixtures.sql.)

  select array_agg(pr.proname::text order by pr.proname) into v_actual
    from pg_proc pr join pg_namespace ns on ns.oid = pr.pronamespace
   where ns.nspname = 'public' and has_function_privilege('anon', pr.oid, 'execute');
  if v_actual is distinct from (select array_agg(x order by x) from unnest(v_anon_expected) x) then
    raise exception 'FAIL G01 anon-executable functions: %', v_actual; end if;
  select array_agg(pr.proname::text order by pr.proname) into v_actual
    from pg_proc pr join pg_namespace ns on ns.oid = pr.pronamespace
   where ns.nspname = 'public' and has_function_privilege('authenticated', pr.oid, 'execute');
  if v_actual is distinct from (select array_agg(x order by x) from unnest(v_auth_expected) x) then
    raise exception 'FAIL G02 authenticated-executable functions: % (expected %)',
      (select array_agg(x) from unnest(v_actual) x where x <> all(v_auth_expected)),
      (select array_agg(x) from unnest(v_auth_expected) x where x <> all(coalesce(v_actual, '{}'))); end if;
  k := k + 2;

  select count(*) into n from pg_class cl join pg_namespace ns on ns.oid = cl.relnamespace
   where ns.nspname = 'public' and cl.relkind in ('r', 'p', 'v', 'm')
     and (has_table_privilege('anon', cl.oid, 'select,insert,update,delete')
       or has_table_privilege('authenticated', cl.oid, 'select,insert,update,delete'));
  if n <> 0 then raise exception 'FAIL G03 % tables grant anon/authenticated access', n; end if;
  select count(*) into n from pg_class cl join pg_namespace ns on ns.oid = cl.relnamespace
   where ns.nspname = 'public' and cl.relkind = 'S'
     and (has_sequence_privilege('anon', cl.oid, 'usage,select,update')
       or has_sequence_privilege('authenticated', cl.oid, 'usage,select,update'));
  if n <> 0 then raise exception 'FAIL G04 % sequences grant access', n; end if;
  select count(*) into n from pg_class cl join pg_namespace ns on ns.oid = cl.relnamespace
   where ns.nspname = 'public' and cl.relkind = 'r' and not cl.relrowsecurity;
  if n <> 0 then raise exception 'FAIL G05 % tables without RLS', n; end if;
  k := k + 3;

  -- every callable function is SECURITY DEFINER with a pinned search_path
  select count(*) into n from pg_proc pr join pg_namespace ns on ns.oid = pr.pronamespace
   where ns.nspname = 'public'
     and (has_function_privilege('anon', pr.oid, 'execute') or has_function_privilege('authenticated', pr.oid, 'execute'))
     and (not pr.prosecdef or not exists (select 1 from unnest(coalesce(pr.proconfig, '{}')) c where c like 'search_path=%'));
  if n <> 0 then raise exception 'FAIL G08 % callable functions lack security definer / search_path', n; end if;
  -- no reference to a user may block account deletion (jc_account_delete = delete from auth.users)
  select count(*) into n from pg_constraint co
   where co.contype = 'f' and co.confrelid = 'auth.users'::regclass
     and co.connamespace = 'public'::regnamespace and co.confdeltype not in ('n', 'c');
  if n <> 0 then raise exception 'FAIL G09 % FKs to auth.users would block account deletion', n; end if;
  select count(*) into n from pg_constraint co
    join pg_attribute at on at.attrelid = co.conrelid and at.attnum = any(co.conkey)
   where co.contype = 'f' and co.confrelid = 'auth.users'::regclass
     and co.connamespace = 'public'::regnamespace and co.confdeltype = 'n' and at.attnotnull;
  if n <> 0 then raise exception 'FAIL G10 % SET NULL user references are NOT NULL', n; end if;
  -- PostgREST runs STABLE/IMMUTABLE RPCs in a read-only transaction: a write anywhere inside
  -- (jc_assert_* touches last_used_at) fails live with 405 while direct-call tests pass (2026-11-16).
  -- Transitive (soft archive): a writer is any public / jc_private function that writes (incl. merge, row locks), or
  -- calls a writer by name. Name-based: comments can only add false positives; dynamic SQL is not seen (db review #6).
  with recursive fn as (
    select pr.proname::text nm, pr.provolatile vol, pr.prosrc src from pg_proc pr join pg_namespace ns on ns.oid = pr.pronamespace
     where ns.nspname in ('public', 'jc_private') and pr.prolang <> 13),
  w(nm) as (
    select nm from fn where src ~* '(insert\s+into|update\s+\w+(\.\w+)?\s+(\w+\s+)?set\s|delete\s+from|merge\s+into|for\s+(no\s+key\s+)?update|\mjc_assert_)'
    union
    select f.nm from fn f join w on f.src ~ ('\m' || w.nm || '\s*\(') and f.nm <> w.nm)
  select count(*), string_agg(f.nm, ', ') into n, s from fn f join w on w.nm = f.nm
   where f.vol in ('s', 'i');   -- both schemas: a jc_private storage rule is STABLE too (db review #7)
  if n <> 0 then raise exception 'FAIL G20 % STABLE/IMMUTABLE functions write (read-only under PostgREST): %', n, s; end if;
  -- G20 probe: a STABLE function two calls away from a write is caught (stable → plain → jc_notice's insert)
  execute $p$create function public.jc_zz_g20_mid() returns void language sql security definer set search_path = public, pg_temp
           as 'select jc_notice(null, null, null, null)'$p$;
  execute $p$create function public.jc_zz_g20_top() returns int language sql stable security definer set search_path = public, pg_temp
           as 'select 1 from (select jc_zz_g20_mid()) x'$p$;
  with recursive fn as (
    select pr.proname::text nm, pr.provolatile vol, pr.prosrc src from pg_proc pr join pg_namespace ns on ns.oid = pr.pronamespace
     where ns.nspname in ('public', 'jc_private') and pr.prolang <> 13),
  w(nm) as (
    select nm from fn where src ~* '(insert\s+into|update\s+\w+(\.\w+)?\s+(\w+\s+)?set\s|delete\s+from|merge\s+into|for\s+(no\s+key\s+)?update|\mjc_assert_)'
    union
    select f.nm from fn f join w on f.src ~ ('\m' || w.nm || '\s*\(') and f.nm <> w.nm)
  select string_agg(f.nm, ', ') into s from fn f join w on w.nm = f.nm where f.vol in ('s', 'i');
  execute 'drop function public.jc_zz_g20_top()';
  execute 'drop function public.jc_zz_g20_mid()';
  if s is distinct from 'jc_zz_g20_top' then raise exception 'FAIL G21 transitive probe not caught: %', s; end if;
  k := k + 5;

  -- storage (S4): one private bucket, exactly two policies, both delegating to jc_private;
  -- jc_private is never callable by anon, and holds only the two policy predicates
  if not exists (select 1 from storage.buckets where id = 'pet-photos' and not public
                   and file_size_limit = 2097152) then
    raise exception 'FAIL G11 pet-photos bucket missing, public, or uncapped'; end if;
  if (select array_agg(policyname::text || ':' || cmd order by policyname) from pg_policies
       where schemaname = 'storage' and tablename = 'objects' and policyname like 'jc\_%')
     is distinct from array['jc_pet_photos_insert:INSERT', 'jc_pet_photos_select:SELECT'] then
    raise exception 'FAIL G12 storage policies: %', (select array_agg(policyname::text || ':' || cmd) from pg_policies where schemaname = 'storage'); end if;
  -- and nothing (ours or not) grants UPDATE/DELETE on pet-photos objects
  if exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
              and cmd in ('UPDATE', 'DELETE', 'ALL')) then
    raise exception 'FAIL G15 an UPDATE/DELETE/ALL policy exists on storage.objects'; end if;
  select count(*) into n from pg_proc pr join pg_namespace ns on ns.oid = pr.pronamespace
   where ns.nspname = 'jc_private'
     and (has_function_privilege('anon', pr.oid, 'execute') or not pr.prosecdef
          -- R2a (security review S-L1): members run only the storage-policy checks
          or (has_function_privilege('authenticated', pr.oid, 'execute')
              and pr.proname not in ('pet_photo_can_read', 'pet_photo_can_write'))
          or not exists (select 1 from unnest(coalesce(pr.proconfig, '{}')) c where c like 'search_path=%'));
  if n <> 0 then raise exception 'FAIL G13 % jc_private functions anon/member-callable or not definer/pinned', n; end if;
  if has_schema_privilege('anon', 'jc_private', 'usage') then raise exception 'FAIL G14 anon can use jc_private'; end if;
  -- T4: pg_cron's functions carry PUBLIC execute; schema usage is what keeps them out of reach
  if has_schema_privilege('anon', 'cron', 'usage') or has_schema_privilege('authenticated', 'cron', 'usage') then
    raise exception 'FAIL G16 anon/authenticated can use schema cron'; end if;
  -- T4: anon keeps EXECUTE on net.http_* and privileges on net's queue tables (Supabase
  -- grants, unrevocable by postgres). Two pins keep that unreachable: no public function
  -- touches net/vault at all, and only the named monitoring functions read cron. (The
  -- third pin — net/cron/vault not API-exposed — is the canary's HTTP probe.)
  select count(*) into n from pg_proc pr where pr.pronamespace = 'public'::regnamespace
     and pr.prosrc ~* '\m(net|vault)\.';
  if n <> 0 then raise exception 'FAIL G17 % public functions reference net./vault.', n; end if;
  select count(*) into n from pg_proc pr where pr.pronamespace = 'public'::regnamespace
     and pr.prosrc ~* '\mcron\.' and pr.proname not in ('jc_admin_report', 'jc_admin_report_core', 'jc_health');
  if n <> 0 then raise exception 'FAIL G18 % unexpected public functions reference cron.', n; end if;
  k := k + 8;

  -- R4a: courts RPC signatures are frozen (create or replace only, never an overload)
  if (select string_agg(p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', ', ' order by p.proname)
        from pg_proc p where p.pronamespace = 'public'::regnamespace
         and (p.proname in ('jc_facilities_list', 'jc_facility_day', 'jc_booking_create', 'jc_booking_cancel',
                            'jc_my_bookings', 'jc_my_bookings_past', 'jc_booking_book', 'jc_booking_privacy_set')
              or p.proname like 'jc\_admin\_facilit%' or p.proname like 'jc\_admin\_block\_%'
              or p.proname like 'jc\_admin\_booking\_%'))
     <> 'jc_admin_block_create(p_facility uuid, p_starts timestamp with time zone, p_ends timestamp with time zone, p_reason text), '
        'jc_admin_block_remove(p_block uuid), jc_admin_booking_cancel(p_booking uuid, p_reason text), '
        'jc_admin_booking_name_clear(p_booking uuid), jc_admin_booking_rules(), jc_admin_facilities_list(), '
        'jc_admin_facility_day(p_facility uuid, p_date date), jc_admin_facility_save(p_facility uuid, p_fields jsonb), '
        'jc_admin_facility_status(p_facility uuid, p_status text), '
        'jc_booking_book(p_facility uuid, p_starts timestamp with time zone, p_private boolean), '
        'jc_booking_cancel(p_booking uuid), '
        'jc_booking_create(p_facility uuid, p_starts timestamp with time zone, p_display_name text), '
        'jc_booking_privacy_set(p_booking uuid, p_private boolean), jc_facilities_list(), '
        'jc_facility_day(p_facility uuid, p_date date), jc_my_bookings(), jc_my_bookings_past()' then
    raise exception 'FAIL G19 a courts signature changed (or gained an overload): %',
      (select string_agg(p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', ', ' order by p.proname)
         from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'jc\_%book%'); end if;
  k := k + 1;

  -- anything created after the migrations (next slice, or by hand) must start closed
  execute 'create function public.jc_zz_probe() returns int language sql as $f$ select 1 $f$';
  execute 'create table public.jc_zz_probe_t (x int)';
  if has_function_privilege('anon', 'public.jc_zz_probe()', 'execute')
     or has_function_privilege('authenticated', 'public.jc_zz_probe()', 'execute') then
    raise exception 'FAIL G06 new functions default to callable'; end if;
  if has_table_privilege('anon', 'public.jc_zz_probe_t', 'select')
     or has_table_privilege('authenticated', 'public.jc_zz_probe_t', 'select') then
    raise exception 'FAIL G07 new tables default to readable'; end if;
  execute 'drop function public.jc_zz_probe()';
  execute 'drop table public.jc_zz_probe_t';
  k := k + 2;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
  raise notice '00_grants: % checks passed', k;
end
$t$;
