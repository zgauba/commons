-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- LAD-b — the last community admin deletes their account (contract docs/plans/LAD-b-contract.md; audit G5,
-- docs/qa/grant-model-audit-2026-12-12.md; Zeeshan 2026-12-25: fix before launch, "Warn, then allow").
--
-- jc_account_delete(text) keeps its name, its one argument and its grants; only the body changes. The body starts from
-- the live one (pg_get_functiondef, 2026-12-25); every changed or added line is marked LAD.
--   * 'DELETE' from the last community admin of a community is refused with LAST_ADMIN, and nothing changes.
--   * 'DELETE_LAST_ADMIN' (the app's "Delete Anyway") deletes all the same. It is accepted from anyone: a stronger
--     confirmation of the same deletion.
--   * A community admin's deletion, last or not, cancels the open invite links they made and writes one organizer-log
--     line (admin_account_delete: last_admin, links_cancelled). No name, email or id goes into it.
--   * The count is taken under the lock Remove and Step Down use, so two admins leaving at once can't both pass.

CREATE OR REPLACE FUNCTION public.jc_account_delete(p_confirm text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_user uuid; v_comm text; v_home uuid;
        v_last boolean := false; v_links int := 0;   -- LAD
begin
  if p_confirm is null or p_confirm not in ('DELETE', 'DELETE_LAST_ADMIN') then raise exception 'CONFIRM_REQUIRED'; end if;   -- LAD: the second word
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  -- LAD: the same lock as Remove (jc_module_admin_revoke) and Step Down, taken before the admins are counted
  perform pg_advisory_xact_lock(hashtext('jc_community_admins'), hashtext(v_comm));
  if jc_community_admin_is(v_user, v_comm) then
    v_last := jc_community_admin_count(v_comm) = 1;
    if v_last and p_confirm = 'DELETE' then raise exception 'LAST_ADMIN'; end if;
    v_links := jc_admin_links_cancel_by(v_user, v_comm);
    perform jc_admin_log_add(v_comm, 'admin_account_delete',
                             jsonb_build_object('last_admin', v_last, 'links_cancelled', v_links));
  end if;
  perform jc_home_detach(v_user, true);
  perform jc_private.account_forget(array[v_user]);   -- RET: Cats names, organizer-log targets
  delete from auth.users where id = v_user;
end;
$function$;
