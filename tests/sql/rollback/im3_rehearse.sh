#!/bin/sh
# IM-3 contract row 8: the migration's down section restores the pre-IM-3 schema.
# Builds one paste: snapshot → migration → down → compare → always raise (nothing persists).
# Success looks like: ERROR: ROLLBACK_OK (n checks)
# Usage: tests/sql/rollback/im3_rehearse.sh > <scratchpad>/im3_rollback.sql
#        supabase db query --linked -f <scratchpad>/im3_rollback.sql
set -e
dir=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$dir/../../.." && pwd)
cat <<'EOF'
-- ROLLBACK REHEARSAL — JubailCommons only. Always ends in an error; nothing persists.
begin;
create temp table im3_pre on commit drop as
  select p.proname::text as name, md5(pg_get_functiondef(p.oid)) as h
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname in ('jc_cat_activity', 'jc_cat_log_hide', 'jc_cat_log_json');
create temp table im3_pre_grants on commit drop as
  select r.role, array_agg(p.proname::text order by p.proname) as fns
    from (values ('anon'), ('authenticated')) r(role)
    join pg_proc p on has_function_privilege(r.role, p.oid, 'execute')
    join pg_namespace n on n.oid = p.pronamespace and n.nspname = 'public'
   group by r.role;
EOF
cat "$root/supabase/commons/migrations/20261208190000_im3_cat_incidents.sql"
echo
echo "-- sanity: the migration really ran"
echo "do \$\$ begin if to_regclass('public.jc_cat_incidents') is null then raise exception 'FAIL RB00 migration did not run'; end if; end \$\$;"
# db M2: rehearse with an incident present. The down file's own guard (run here in a sub-block) must refuse; then the
# confirmed run goes through.
down="$dir/20261208190000_im3_cat_incidents.down.sql"
guard=$(sed -n '/^-- guard:start$/,/^-- guard:end$/p' "$down" | sed '1d;$d')
cat <<'EOF'
insert into jc_cat_incidents (community_id, happened_at, lat, lng, outcome, description)
  select id, now(), 24.5, 54.5, 'injured', 'rollback rehearsal' from jc_communities order by id limit 1;
EOF
printf 'do $rb$ declare e text; begin\n  begin execute $q$ %s $q$; exception when others then e := sqlerrm; end;\n' "$guard"
cat <<'EOF'
  if e is distinct from 'IM3_DOWN_WOULD_DROP_INCIDENTS' then raise exception 'FAIL RB05 guard did not refuse: %', e; end if;
end $rb$;
select set_config('im3.allow_data_loss', 'yes', true);
EOF
cat "$down"
cat <<'EOF'

do $$
declare n int; k int := 0;
begin
  select count(*) into n from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
   where ns.nspname = 'public' and p.proname like 'jc_cat_incident%';
  if n <> 0 then raise exception 'FAIL RB01 % incident functions left', n; end if;
  k := k + 1;
  if to_regclass('public.jc_cat_incidents') is not null then raise exception 'FAIL RB02 table left'; end if;
  k := k + 1;
  select count(*) into n from im3_pre a
    join pg_proc p on p.proname = a.name
    join pg_namespace ns on ns.oid = p.pronamespace and ns.nspname = 'public'
   where md5(pg_get_functiondef(p.oid)) = a.h;
  if n <> 3 then raise exception 'FAIL RB03 only % of 3 replaced functions match their pre-IM-3 bodies', n; end if;
  k := k + 1;
  select count(*) into n from im3_pre_grants g
   where g.fns is distinct from (select array_agg(p.proname::text order by p.proname)
                                   from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace and ns.nspname = 'public'
                                  where has_function_privilege(g.role, p.oid, 'execute'));
  if n <> 0 then raise exception 'FAIL RB04 executable-function lists differ from before'; end if;
  k := k + 1;
  raise exception 'ROLLBACK_OK (% checks)', k + 1;   -- + RB05 (the guard refused, above)
end
$$;
EOF
