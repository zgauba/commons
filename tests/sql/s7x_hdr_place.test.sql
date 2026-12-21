-- HDR-a — brand.place (docs/plans/HDR-contract.md rows 1–2). HP01–HP20.
-- The real communities are never named here (build_dryrun.sh refuses it): HP01–HP02 assert on every community that
-- existed before the run (jc_test_modules_before), the constraint cases use the slice's own community testvillehp.
do $t$
declare
  k int := 0; v jsonb; msg text; n int;
begin
  execute $f$create function pg_temp.hp_refused(b text, label text) returns void language plpgsql as
    $b$ begin
      update jc_communities set brand = b::jsonb where id = 'testvillehp';
      raise exception 'FAIL % was accepted', label;
    exception when check_violation then
      if sqlerrm not like '%jc_communities_brand_place_check%' then raise exception 'FAIL % wrong constraint: %', label, sqlerrm; end if;
    end $b$$f$;

  -- HP01 every community that existed before has a place with a non-empty English name (the migration set it)
  select count(*) into n from jc_test_modules_before b join jc_communities c using (id)
   where jsonb_typeof(c.brand -> 'place' -> 'en') = 'string' and char_length(c.brand -> 'place' ->> 'en') between 1 and 40;
  if n <> (select count(*) from jc_test_modules_before) or n = 0 then
    raise exception 'FAIL HP01 a real community has no valid place (% of %)', n, (select count(*) from jc_test_modules_before); end if;
  k := k + 1;

  -- HP02 jc_config_get returns it whole, for every one of them, and every other key of the answer is still there
  select count(*) into n from jc_test_modules_before b
   where (jc_config_get(b.id) -> 'brand' -> 'place' ->> 'en') is not null
     and jc_config_get(b.id) ?& array['id','name_en','villages','links','brand','modules'];
  if n <> (select count(*) from jc_test_modules_before) then
    raise exception 'FAIL HP02 jc_config_get lost the place or a key (% ok)', n; end if;
  k := k + 1;

  -- HP03 a community with no place at all is accepted; its config answer has no place
  insert into jc_communities (id, name_en, map_lat, map_lng, modules)
  values ('testvillehp', 'Testville HP', 24.53, 54.43, '{}');
  if (jc_config_get('testvillehp') -> 'brand') ? 'place' then raise exception 'FAIL HP03 place appeared from nowhere'; end if;
  k := k + 1;

  -- HP04 setting a place by merge keeps a pre-existing brand key
  update jc_communities set brand = '{"logo": "x"}' where id = 'testvillehp';
  update jc_communities set brand = brand || jsonb_build_object('place', jsonb_build_object('en', 'Test Place', 'ar', 'مكان'))
   where id = 'testvillehp';
  v := jc_config_get('testvillehp') -> 'brand';
  if v ->> 'logo' is distinct from 'x' or v -> 'place' ->> 'en' is distinct from 'Test Place'
     or v -> 'place' ->> 'ar' is distinct from 'مكان' then
    raise exception 'FAIL HP04 merge lost a key or the place: %', v; end if;
  k := k + 1;

  -- HP05 exactly 40 characters is accepted (both languages), English only is accepted
  update jc_communities set brand = jsonb_build_object('place', jsonb_build_object('en', repeat('a', 40), 'ar', repeat('ب', 40)))
   where id = 'testvillehp';
  update jc_communities set brand = jsonb_build_object('place', jsonb_build_object('en', 'Only English')) where id = 'testvillehp';
  k := k + 1;

  -- HP06–HP20 each bad shape is refused by the check constraint (SQLSTATE 23514, named constraint)
  perform pg_temp.hp_refused('{"place": {"en": ""}}', 'HP06 empty en');
  k := k + 1;
  perform pg_temp.hp_refused(jsonb_build_object('place', jsonb_build_object('en', repeat('a', 41)))::text, 'HP07 41-char en');
  k := k + 1;
  perform pg_temp.hp_refused('{"place": {"en": 5}}', 'HP08 non-string en');
  k := k + 1;
  perform pg_temp.hp_refused('{"place": {"ar": "مكان"}}', 'HP09 no en');
  k := k + 1;
  perform pg_temp.hp_refused('{"place": {"en": "ok", "ar": ""}}', 'HP10 empty ar');
  k := k + 1;
  perform pg_temp.hp_refused(jsonb_build_object('place', jsonb_build_object('en', 'ok', 'ar', repeat('ب', 41)))::text, 'HP11 41-char ar');
  k := k + 1;
  perform pg_temp.hp_refused('{"place": "Jubail"}', 'HP12 place not an object');
  k := k + 1;
  perform pg_temp.hp_refused('{"place": null}', 'HP13 place is JSON null');
  k := k + 1;
  perform pg_temp.hp_refused('{"place": {"en": "ok", "ar": 7}}', 'HP14 non-string ar');
  k := k + 1;

  perform pg_temp.hp_refused('{"place": {"en": "   "}}', 'HP15 blank en');
  k := k + 1;
  perform pg_temp.hp_refused('{"place": {"en": "ok", "ar": " "}}', 'HP16 blank ar');
  k := k + 1;
  perform pg_temp.hp_refused('{"place": {"en": "ok", "fr": "x"}}', 'HP17 unknown key in place');
  k := k + 1;
  perform pg_temp.hp_refused('{"place": {"en": null}}', 'HP18 en JSON null');
  k := k + 1;
  perform pg_temp.hp_refused('{"place": {"en": "ok", "ar": null}}', 'HP19 ar JSON null');
  k := k + 1;
  perform pg_temp.hp_refused('{"place": ["en"]}', 'HP20 place is an array');
  k := k + 1;

  perform set_config('jc_test.checks', (coalesce(nullif(current_setting('jc_test.checks', true), ''), '0')::int + k)::text, true);
end
$t$;
