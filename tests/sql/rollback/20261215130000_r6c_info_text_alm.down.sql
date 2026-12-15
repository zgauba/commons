-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu). Undo 20261215130000_r6c_info_text_alm: jc_info_text as R6a
-- left it (no U+061C). Then delete the history row: delete from supabase_migrations.schema_migrations where version = '20261215130000';
create or replace function public.jc_info_text(p jsonb, p_key text, p_max int, p_required boolean) returns text
language plpgsql stable set search_path = public, pg_temp
as $$
declare v text;
begin
  if p ? p_key and jsonb_typeof(p -> p_key) not in ('string', 'null') then
    raise exception 'BAD_FIELDS' using detail = p_key;
  end if;
  v := nullif(regexp_replace(p ->> p_key, '^[[:space:]]+|[[:space:]]+$', '', 'g'), '');
  if (v is null and p_required) or char_length(v) > p_max
     or v ~ '[\x01-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]' then
    raise exception 'BAD_FIELDS' using detail = p_key;
  end if;
  return v;
end;
$$;
revoke all on function public.jc_info_text(jsonb, text, int, boolean) from public, anon, authenticated;
