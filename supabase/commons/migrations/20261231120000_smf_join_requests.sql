-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- SMF — requests to join a full home end when they should. Contract docs/plans/SMF-contract.md, rows 1 to 8.
--
-- A request that waits is a link with requested_by set and no used_at or declined_at. Until now only Approve and Decline ended it.
-- 1. jc_private.invite_let_go_trg, before an update on jc_home_invites: a waiting link that loses its person ends with them: its date is
--    over and its notice is closed. An empty requested_by alone reads as "never used". This covers every way an account is deleted (the
--    column is ON DELETE SET NULL), and 2 and 4 below.
-- 2. jc_private.home_joined_trg, after an insert or delete on jc_home_members: whoever gets a home, in any way, is taken off their other
--    requests. One that is locked at that moment is skipped, so this never waits for one; so is one made in the same instant, which can't be
--    seen yet. Both end when the person leaves that home (skipped again only if locked at that moment too).
-- 3. jc_private.jc_invite_accept_core and jc_admin_invite_decide lock the home, then the link: the order leaving a home already has. The
--    accept writes a new notice when a request waits and its last notice was marked resolved. It closes the notice when
--    someone uses their own waiting link after a place came free.
-- 4. jc_home_vacated also ends the requests made to the family that left.
-- 3 and 4 start from the live bodies; the changed places are marked SMF. Names, parameters, answers and permissions: unchanged. The two
-- trigger functions can be called by nobody. Stored rows: none change.
-- Rollback: tests/sql/rollback/20261231120000_smf_join_requests.down.sql

set local lock_timeout = '5s';

create function jc_private.invite_let_go_trg() returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  new.expires_at := least(new.expires_at, new.created_at);   -- over for every transaction, also one that began before this one
  update jc_admin_notices set resolved_at = now()
   where community_id = new.community_id and kind = 'over_cap' and resolved_at is null and detail ->> 'invite_id' = new.id::text;
  return new;
end;
$$;
revoke all on function jc_private.invite_let_go_trg() from public, anon, authenticated, service_role;

create trigger jc_home_invites_let_go before update on public.jc_home_invites
  for each row when (old.requested_by is not null and new.requested_by is null and new.used_at is null and new.declined_at is null)
  execute function jc_private.invite_let_go_trg();

create function jc_private.home_joined_trg() returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  update jc_home_invites set requested_by = null
   where id in (select i.id from jc_home_invites i
                 where i.requested_by = coalesce(new.user_id, old.user_id) and i.used_at is null and i.declined_at is null
                   for update skip locked);
  return null;
end;
$$;
revoke all on function jc_private.home_joined_trg() from public, anon, authenticated, service_role;

create trigger jc_home_members_joined after insert or delete on public.jc_home_members
  for each row execute function jc_private.home_joined_trg();

create or replace function jc_private.jc_invite_accept_core(p_token text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid; inv public.jc_home_invites%rowtype; v_waits uuid;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  if v_home is not null then raise exception 'ALREADY_HAS_HOME'; end if;
  -- SMF: the home first, then the link, as leaving a home does. A link's home never changes, so reading it needs no lock
  select home_id into inv.home_id from jc_home_invites where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
  perform 1 from jc_homes where id = inv.home_id for update;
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

  -- RJR: the lock may have waited for an approval of this person's other request
  if exists (select 1 from jc_home_members where user_id = v_user) then raise exception 'ALREADY_HAS_HOME'; end if;
  if (select count(*) from jc_home_members where home_id = inv.home_id) >= 4 then
    -- RJR: one waiting request per person and home (waiting = on jc_admin_homes_list); this link stays unused
    select w.id into v_waits from jc_home_invites w
     where w.home_id = inv.home_id and w.requested_by = v_user and w.used_at is null and w.declined_at is null limit 1;
    if v_waits is null then
      update jc_home_invites set requested_by = v_user where id = inv.id;
      v_waits := inv.id;
    end if;
    -- SMF: a notice for the request that waits, also again when an admin marked the last one resolved without deciding
    if not exists (select 1 from jc_admin_notices n
                    where n.community_id = v_comm and n.kind = 'over_cap' and n.resolved_at is null
                      and n.detail ->> 'invite_id' = v_waits::text) then
      perform jc_notice(v_comm, 'over_cap', inv.home_id, jsonb_build_object('invite_id', v_waits));
    end if;
    return jsonb_build_object('status', 'pending_approval');
  end if;

  -- SMF: used first, so that joining ends only this person's other requests (home_joined_trg)
  update jc_home_invites set used_by = v_user, used_at = now() where id = inv.id;
  begin
    insert into jc_home_members (user_id, community_id, home_id, via)
    values (v_user, v_comm, inv.home_id, 'invite');
  exception when unique_violation then raise exception 'ALREADY_HAS_HOME';
  end;
  -- SMF: their own waiting link, used once there was room again: nothing is left for an admin to decide
  update jc_admin_notices set resolved_at = now()
   where community_id = v_comm and kind = 'over_cap' and resolved_at is null and detail ->> 'invite_id' = inv.id::text;
  return jsonb_build_object('status', 'joined', 'me', jc_me_get());
end;
$$;

create or replace function public.jc_admin_invite_decide(p_invite uuid, p_approve boolean) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; inv public.jc_home_invites%rowtype;
begin
  v_comm := jc_assert_admin('community');
  -- SMF: the home first, then the link (as in jc_private.jc_invite_accept_core)
  select home_id into inv.home_id from jc_home_invites where id = p_invite and community_id = v_comm;
  perform 1 from jc_homes where id = inv.home_id for update;
  select * into inv from jc_home_invites
   where id = p_invite and community_id = v_comm and requested_by is not null
     and used_at is null and declined_at is null
   for update;
  if inv.id is null then raise exception 'NOT_FOUND'; end if;

  if coalesce(p_approve, false) then
    -- SMF: used first, so that joining ends only this person's other requests (home_joined_trg)
    update jc_home_invites set used_by = inv.requested_by, used_at = now(), approved_by = auth.uid()
     where id = inv.id;
    begin
      insert into jc_home_members (user_id, community_id, home_id, via)
      values (inv.requested_by, v_comm, inv.home_id, 'invite');
    exception when unique_violation then raise exception 'ALREADY_HAS_HOME';
    end;
  else
    update jc_home_invites set declined_at = now() where id = inv.id;
  end if;

  update jc_admin_notices set resolved_at = now(), resolved_by = auth.uid()
   where community_id = v_comm and kind = 'over_cap' and resolved_at is null
     and detail ->> 'invite_id' = inv.id::text;
  perform jc_admin_log_add(v_comm, case when coalesce(p_approve, false) then 'invite_approve' else 'invite_decline' end,
                           jsonb_build_object('invite_id', inv.id, 'home_id', inv.home_id, 'user_id', inv.requested_by));
  return jc_admin_homes_list();
end;
$$;

create or replace function public.jc_home_vacated(p_home uuid)
 returns void
 language plpgsql
 security definer
 set search_path to 'public', 'pg_temp'
as $function$
begin
  -- SOFT ARCHIVE: lock the home's pets first, so a restore racing this leave either lands before (and the pet is
  -- vacated below) or waits and then fails the membership rule (db review #2)
  perform 1 from jc_pets where home_id = p_home for no key update;
  -- a vacant home starts clean for the next family
  update jc_home_invites set expires_at = least(expires_at, now())
   where home_id = p_home and used_at is null;
  -- SMF: and without the requests made to the family that left: an approval would let someone in whom the next one never invited
  update jc_home_invites set requested_by = null
   where home_id = p_home and requested_by is not null and used_at is null and declined_at is null;
  -- the house keeps WHICH events it joined (history, stats); the leaving family's
  -- answers and notes go with them
  update jc_event_entries set payload = '{}', note = null, org_note = null,
                              event_lat = null, event_lng = null  -- T5.2: the event-only pin too
   where home_id = p_home and (payload <> '{}' or note is not null or org_note is not null
                               or event_lat is not null);
  -- R2a (D1 + L1): an organizer's hide and a spot belong to the family that leaves — any status, so a
  -- family that withdrew while hidden can't hand the flag to the next one. Archived events keep history.
  -- R2b-1: so do "adjusted by an organizer" / "an organizer removed your sign-up".
  update jc_event_entries en set hidden = false, spot = null, org_adjusted_at = null, org_withdrawn_at = null
   where en.home_id = p_home and en.archived_at is null
     and (en.hidden or en.spot is not null or en.org_adjusted_at is not null or en.org_withdrawn_at is not null)
     and exists (select 1 from jc_events ev where ev.id = en.event_id and ev.status = 'live');
  -- and it stops appearing in live events
  update jc_event_entries en set status = 'withdrawn', updated_at = now()
   where en.home_id = p_home and en.status = 'in' and en.archived_at is null
     and exists (select 1 from jc_events ev where ev.id = en.event_id and ev.status = 'live');
  update jc_entry_reports r set cleared_at = now()
    from jc_event_entries en
   where r.entry_id = en.id and en.home_id = p_home and r.cleared_at is null;
  -- S3: future court bookings are released, and no booking keeps the family's name
  perform jc_bookings_cancel_range(null, p_home, now(), 'infinity', 'Household left');
  update jc_bookings set display_name = null where home_id = p_home and display_name is not null;
  -- S4: the family's pets leave with them
  perform jc_pet_retire(id, 'vacated') from jc_pets where home_id = p_home and status = 'active';   -- SOFT ARCHIVE
  -- SOFT ARCHIVE: pets they archived earlier can no longer come back; their kept photos go now
  update jc_pet_photos ph set state = 'retired', retired_at = now()
    from jc_pets p
   where ph.pet_id = p.id and p.home_id = p_home and p.status = 'archived' and ph.state <> 'retired';
  update jc_pets set archived_how = 'vacated', archived_photo_path = null
   where home_id = p_home and status = 'archived' and archived_how <> 'vacated';
end;
$function$;
