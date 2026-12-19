-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- CNS — consent records for the Legal pack (ROADMAP R8, Zeeshan 2026-12-16). Contract docs/plans/CNS-contract.md row 4.
--   join           : the join screen's required tick box ("I have read the Privacy Policy … and agree to the Terms of Use")
--   home_location  : the home-claim / invite-accept step's required "neighbours see my home's location" acknowledgement
-- Each is logged per account with the time and the version of the documents shown (the pages' "Last updated" date).
--
--  1. jc_legal_versions: the versions a page may record (kind, version). A bump = one row here + the page constant.
--  2. jc_consents: account + kind + version + agreed_at. First time kept (a repeat changes nothing). Cascades from
--     auth.users, so account deletion and the 30-day purge of never-joined sign-ins remove it. RLS on, no policies,
--     no grants: only the function below writes it; the operator reads it in the SQL editor.
--  3. jc_consent_record(kind, version): any signed-in account (a sign-up records `join` before jc_join, so it is not a
--     member yet). Live signup-class RPCs (jc_join, jc_home_claim, jc_invite_accept) are NOT changed: the page records
--     first and stops if this fails.
--
-- Rollback, as ONE transaction:
--   drop function public.jc_consent_record(text, text);
--   drop table public.jc_consents, public.jc_legal_versions;

create table public.jc_legal_versions (
  kind        text not null check (kind in ('join', 'home_location')),
  version     text not null check (version ~ '^\d{4}-\d{2}-\d{2}$'),
  published   date not null,
  primary key (kind, version)
);
alter table public.jc_legal_versions enable row level security;
revoke all on table public.jc_legal_versions from public, anon, authenticated;
insert into public.jc_legal_versions (kind, version, published) values
  ('join', '2026-12-18', '2026-12-18'),            -- Privacy Policy 1.0 + Terms of Use 1.0, "Last updated: 18 December 2026"
  ('home_location', '2026-12-18', '2026-12-18');   -- the acknowledgement's wording (Terms basis, not consent)

create table public.jc_consents (
  user_id     uuid not null references auth.users(id) on delete cascade,
  kind        text not null,
  version     text not null,
  agreed_at   timestamptz not null default now(),
  primary key (user_id, kind, version),
  foreign key (kind, version) references public.jc_legal_versions(kind, version)
);
alter table public.jc_consents enable row level security;
revoke all on table public.jc_consents from public, anon, authenticated;

create function public.jc_consent_record(p_kind text, p_version text) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'NOT_SIGNED_IN'; end if;
  if p_kind is null or p_kind not in ('join', 'home_location') then raise exception 'BAD_KIND'; end if;
  if not exists (select 1 from jc_legal_versions where kind = p_kind and version = p_version) then
    raise exception 'BAD_VERSION'; end if;
  insert into jc_consents (user_id, kind, version) values (v_user, p_kind, p_version)
  on conflict (user_id, kind, version) do nothing;
end;
$$;
revoke execute on function public.jc_consent_record(text, text) from public, anon;
grant execute on function public.jc_consent_record(text, text) to authenticated;
