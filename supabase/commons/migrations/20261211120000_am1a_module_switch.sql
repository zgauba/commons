-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- AM-1a — community admins switch modules on / off (contract docs/plans/AM-1a-contract.md; ROADMAP "AM-1").
--
-- Until now jc_communities.modules.<key>.enabled was changed only by hand-run SQL. This adds the one function the
-- Organizer Tools → Modules screen (AM-1b) calls. Nothing else changes: every resident function already checks the
-- flag through jc_module_on (MODULE_OFF), and jc_config_get already returns `modules`.
--
-- jc_admin_module_set(p_module, p_on) — community admins only (switching off is the compliance kill switch, MCD
-- §15.10, so a module's own admin can't). Modules: events, bookings, pets, cats (R6 `community` and MK `marketplace`
-- add their keys when they are built). One UPDATE sets only <module>.enabled: the module's other settings
-- (bookings per_home_active / per_home_per_day) and every other module are kept; a missing entry becomes
-- {"enabled": true|false}; a hand-edited entry that isn't an object is replaced, never turned into an array
-- (reviews 2026-12-11: database M2 / security L4). Switching off deletes and cancels nothing. A real change writes admin-log 'module_set'
-- {module, on}; asking for the state it already has changes nothing and logs nothing. Returns the community's modules.
--
-- +1 authenticated fn. No existing function, table or grant changes; no data changes (the apply switches nothing).
--
-- Rollback (pre-launch), in this order: (1) drop function public.jc_admin_module_set(text, boolean);
-- (2) delete from supabase_migrations.schema_migrations where version = '20261211120000'.
-- The AM-1b screen shows the server's error if the function is missing; flags keep whatever state they had.

create function public.jc_admin_module_set(p_module text, p_on boolean) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_comm text;
  v_mods jsonb;
begin
  v_comm := jc_assert_admin('community');
  if p_module is null or p_module not in ('events', 'bookings', 'pets', 'cats') then
    raise exception 'BAD_MODULE';
  end if;
  if p_on is null then raise exception 'BAD_VALUE'; end if;

  -- one statement: the row lock and the read-modify-write can't interleave with another admin's switch
  update jc_communities
     set modules = jsonb_set(modules, array[p_module],
                             (case when jsonb_typeof(modules -> p_module) = 'object' then modules -> p_module
                                   else '{}'::jsonb end) || jsonb_build_object('enabled', p_on))
   where id = v_comm
     and coalesce((modules -> p_module ->> 'enabled') = 'true', false) is distinct from p_on   -- missing / odd = off, no cast error
  returning modules into v_mods;

  if found then
    perform jc_admin_log_add(v_comm, 'module_set', jsonb_build_object('module', p_module, 'on', p_on));
    return v_mods;
  end if;
  return (select modules from jc_communities where id = v_comm);   -- already in that state: nothing to do
end;
$$;

revoke execute on function public.jc_admin_module_set(text, boolean) from public, anon;
grant execute on function public.jc_admin_module_set(text, boolean) to authenticated;
