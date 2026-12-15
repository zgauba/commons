-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- R6c — Info pages: refuse U+061C (Arabic letter mark) in every Info text field
-- (contract docs/plans/R6c-contract.md row 9; R6a code review follow-up CR-L1).
--
-- jc_info_text already refuses control characters, zero-width marks and direction overrides, which can visually
-- reorder a name or a number. U+061C is the Arabic letter mark: an invisible direction mark of the same kind, missed
-- in R6a. Same signature, same body, one more character in the class. Checked 2026-12-15 (read-only): no live Info
-- page holds U+061C, so every stored page still re-saves.
-- Rollback: tests/sql/rollback/20261215130000_r6c_info_text_alm.down.sql (the R6a body).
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
     or v ~ '[\x01-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u061c\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]' then
    raise exception 'BAD_FIELDS' using detail = p_key;
  end if;
  return v;
end;
$$;

-- create or replace keeps the grants; said again so the file stands alone (internal helper: no client role)
revoke all on function public.jc_info_text(jsonb, text, int, boolean) from public, anon, authenticated;
