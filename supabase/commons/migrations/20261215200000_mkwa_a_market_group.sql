-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- MK-WA-a — the Marketplace WhatsApp classifieds group link (contract docs/plans/MK-WA-a-contract.md; plan
-- docs/plans/MK-WA-plan.md; asked by Zeeshan 2026-12-15: "allow the user to post it on the classifieds sub-group").
-- The same shape as the Pets group link (20261110090000_r5a_pets.sql §5): its own column with a format check, a
-- members-only read while the section is on, an admin set that logs a fingerprint and never the link.
--
-- 1. jc_communities.market_group_link: null or a chat.whatsapp.com invite link.
-- 2. jc_market_group_get(): a signed-in member of the community, Marketplace switched on → { link }.
-- 3. jc_admin_market_group_set(p_link): Marketplace or community admins (jc_assert_admin('marketplace')); trimmed;
--    blank clears; > 200 characters or not an invite link → BAD_LINK; admin log 'market_group_set' { set, ref }.
-- +2 authenticated fns (168 → 170); anon unchanged (3).
-- Rollback: drop function public.jc_admin_market_group_set(text); drop function public.jc_market_group_get();
--   alter table public.jc_communities drop column market_group_link;
--   and only when the whole feature is backed out (it removes audit history):
--   delete from public.jc_admin_log where action = 'market_group_set';

alter table public.jc_communities add column market_group_link text
  constraint jc_communities_market_group_link_check
  check (market_group_link is null or market_group_link ~ '^https://chat\.whatsapp\.com/[A-Za-z0-9]{16,40}$');

create function public.jc_market_group_get() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_user uuid; v_comm text; v_home uuid;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  perform jc_module_on(v_comm, 'marketplace');
  return jsonb_build_object('link', (select market_group_link from jc_communities where id = v_comm));
end;
$$;

create function public.jc_admin_market_group_set(p_link text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_comm text; v_link text := nullif(btrim(p_link), '');
begin
  v_comm := jc_assert_admin('marketplace');
  if char_length(v_link) > 200
     or (v_link is not null and v_link !~ '^https://chat\.whatsapp\.com/[A-Za-z0-9]{16,40}$') then
    raise exception 'BAD_LINK';
  end if;
  update jc_communities set market_group_link = v_link where id = v_comm;
  -- never the link itself; a short fingerprint makes a change of group traceable (as Pets, security L3)
  perform jc_admin_log_add(v_comm, 'market_group_set', jsonb_build_object(
    'set', v_link is not null, 'ref', case when v_link is not null then left(md5(v_link), 8) end));
  return jsonb_build_object('link', v_link);
end;
$$;

revoke execute on function public.jc_market_group_get(), public.jc_admin_market_group_set(text) from public, anon;
grant execute on function public.jc_market_group_get(), public.jc_admin_market_group_set(text) to authenticated;
