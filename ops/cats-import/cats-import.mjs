#!/usr/bin/env node
// CC-6: loads a cat programme's records (areas, stations, cats, vet visits) from CSV files in a PRIVATE folder into one
// community, once, and can take them out again. The repo is public: the files, and anything printed from them, stay out of it.
// Steps, in order: docs/plans/CC-6-contract.md, "The live load". The files: docs/plans/CC-6-import-format.md.
//
//   node ops/cats-import/cats-import.mjs rehearse --community <id> --from <folder> --expect <areas>,<stations>,<cats>,<vet visits> [--sample]
//        checks the files, then loads, reads back and undoes them on the rehearsal copy. Never touches live.
//        --sample also prints 3 cats and 3 stations (one private) as the programme and as a resident would see them (private!)
//   node ops/cats-import/cats-import.mjs load     (same options) --live    exactly what was last rehearsed, into the live database
//   node ops/cats-import/cats-import.mjs undo     --community <id> --live  takes it out again: only while Cats is off and nothing was touched
//   node ops/cats-import/cats-import.mjs status                            counts per community, live, read-only
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const LIVE_REF = 'qrpxfssdeeuzmsmlbtbu';   // JubailCommons; never any other project
const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, '../..');
const RECEIPT = '.cats-import-rehearsed';   // in the private folder: the fingerprint of what passed
export const COLUMNS = {
  areas: ['name'],
  stations: ['num', 'area', 'lat', 'lng', 'private', 'landmark', 'access_notes'],
  cats: ['old_id', 'name', 'coat', 'sex', 'life_stage', 'area', 'station', 'confirmed', 'status', 'status_on', 'status_source', 'ear_tip', 'ear_side',
    'sterilised', 'sterilised_source', 'tnvr', 'tnvr_on', 'tnvr_place', 'story'],
  vet_visits: ['cats', 'visited_on', 'done', 'clinic', 'vaccine', 'vaccine_name', 'next_due', 'invoice_no', 'doc_url', 'shared', 'note'],
};

/* CSV text → [{ line, cells }]; quoted cells may hold commas, "" and line breaks. Throws on a quote that never closes. */
export function parseCsv(text) {
  const rows = [];
  let cells = [], cell = '', quoted = false, line = 1, start = 1;
  const endRow = () => { cells.push(cell); if (cells.some((c) => c.trim() !== '')) rows.push({ line: start, cells }); cells = []; cell = ''; };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '\n') line++;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === ',') { cells.push(cell); cell = ''; }
    else if (c === '\n') { endRow(); start = line; }
    else if (c !== '\r') cell += c;
  }
  if (quoted) throw new Error(`the quote opened in the row at line ${start} never closes`);
  if (cell !== '' || cells.length) endRow();
  return rows;
}

/* { areas: Buffer | null, … } → what import.sql takes. Only the shape of the files is judged here; the records are judged
   in the database, by the app's own cleaning functions. Everything found is listed, not only the first. */
export function readFiles(buffers) {
  const out = { problems: [] };
  for (const [file, columns] of Object.entries(COLUMNS)) {
    const say = (m) => out.problems.push(`${file}.csv${m}`);
    out[file] = [];
    if (!buffers[file]) { say(': the file is missing'); continue; }
    let rows;
    try { rows = parseCsv(new TextDecoder('utf-8', { fatal: true }).decode(buffers[file])); }
    catch (e) { say(e instanceof TypeError ? ': not saved as UTF-8' : `: ${e.message}`); continue; }
    if (rows.length < 2) { say(': no rows'); continue; }
    const head = rows[0].cells.map((h) => h.trim());
    const missing = columns.filter((c) => !head.includes(c)), extra = head.filter((h, i) => !columns.includes(h) || head.indexOf(h) !== i);
    if (missing.length) say(` line 1: missing column ${missing.join(', ')}`);
    if (extra.length) say(` line 1: a column that doesn't belong or is there twice: ${extra.map((h) => h || '(blank)').join(', ')}`);
    for (const { line, cells } of rows.slice(1)) {
      if (cells.length !== head.length) say(` line ${line}: ${cells.length} cells, the header has ${head.length}`);
      out[file].push({ line, ...Object.fromEntries(columns.map((c) => [c, cells[head.indexOf(c)]?.trim() ? cells[head.indexOf(c)] : null])) });
    }
  }
  return out;
}

export function parseArgs(argv) {
  const [cmd, ...rest] = argv, o = { cmd };
  const flags = { rehearse: ['sample'], load: ['live'], undo: ['live'], status: [] }, values = { rehearse: ['community', 'from', 'expect'], load: ['community', 'from', 'expect'], undo: ['community'], status: [] };
  if (!Object.hasOwn(flags, cmd ?? '')) throw new Error('say what to do: rehearse, load, undo or status');
  while (rest.length) {
    const k = rest.shift().replace(/^--/, '');
    if (flags[cmd].includes(k)) o[k] = true;
    else if (values[cmd].includes(k) && rest.length) o[k] = rest.shift();
    else throw new Error(`${cmd} doesn't take "${k}", or its value is missing`);
  }
  for (const k of values[cmd]) if (!o[k]) throw new Error(`${cmd} needs --${k}`);
  if (o.community && !/^[a-z][a-z0-9-]{1,30}$/.test(o.community)) throw new Error('--community is not a community id');
  if (o.community === 'e2e') throw new Error('real records never go into the test community');
  if (o.expect) {
    if (!/^\d+,\d+,\d+,\d+$/.test(o.expect)) throw new Error('--expect is four numbers: areas,stations,cats,vet visits');
    const n = o.expect.split(',').map(Number);
    o.expect = { areas: n[0], stations: n[1], cats: n[2], vet_visits: n[3] };
  }
  if (flags[cmd].includes('live') && !o.live) throw new Error(`${cmd} changes the live database: add --live to mean it`);
  return o;
}

const b64 = (v) => `convert_from(decode('${Buffer.from(JSON.stringify(v)).toString('base64')}', 'base64'), 'UTF8')::jsonb`;
const sql = (name) => fs.readFileSync(path.join(HERE, name), 'utf8');

export function rehearsalSql({ community, expect, sample }, data) {
  return `do $r$
declare v_in jsonb := ${b64(data)}; v_problems text[]; p text;
begin
  v_problems := pg_temp.cats_import_problems('${community}', v_in);
  foreach p in array v_problems loop raise notice 'TIME problem: %', replace(p, chr(10), ' '); end loop;
  if cardinality(v_problems) = 0 then
    raise notice 'TIME proved: %', pg_temp.cats_import_prove('${community}', v_in, ${b64(expect)}, ${!!sample});
  end if;
end $r$;
`;
}

/* one transaction with the limits of docs/rehearsals.md; the helper functions go before it ends */
export function liveSql(call) {
  return `begin;
set local lock_timeout = '5s';
set local transaction_timeout = '7s';
${sql('import.sql')}
do $r$ begin perform ${call}; end $r$;
drop function pg_temp.cats_import_undo(text), pg_temp.cats_import(text, jsonb, jsonb), pg_temp.cats_import_counts(text),
  pg_temp.cats_import_problems(text, jsonb), pg_temp.ci_list(text), pg_temp.ci_date(text);
commit;
`;
}

/* a private file that is gone again when fn returns, also when it throws or someone presses Ctrl-C. Node only hears of the
   signal once fn is back: then it stops here, so a load never follows a Ctrl-C */
export async function withTemp(name, text, fn) {
  const signals = ['SIGINT', 'SIGTERM', 'SIGHUP'];
  let stopped = false;
  const stay = () => { stopped = true; };
  for (const s of signals) process.on(s, stay);
  let dir;
  try {
    let out;
    try {
      dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cats-import-'));   // readable by this user only
      const f = path.join(dir, name);
      fs.writeFileSync(f, text, { mode: 0o600 });
      out = fn(f);
    } finally { if (dir) fs.rmSync(dir, { recursive: true, force: true }); }
    await new Promise(setImmediate);
    if (stopped) throw new Error('stopped by you');
    return out;
  } finally { for (const s of signals) process.off(s, stay); }
}

/* any git folder: the main checkout and the other worktrees are as public as this one */
export function insideGit(folder) {
  const r = spawnSync('git', ['-C', fs.realpathSync(folder), 'rev-parse', '--is-inside-work-tree'], { encoding: 'utf8' });
  if (r.status === 0) return true;
  if (/not a git repository/.test(r.stderr ?? '')) return false;
  throw new Error('could not tell whether the folder is inside a git repo');
}

/* what the database adds below an error can quote the records */
export const noDetails = (text) => text.replace(/\n\s*(DETAIL|CONTEXT|QUERY|LINE \d+):[\s\S]*/, '');

/* the main checkout is the only one linked to live (docs/rehearsals.md) */
function live(text) {
  const main = execFileSync('git', ['-C', REPO, 'worktree', 'list', '--porcelain'], { encoding: 'utf8' }).match(/^worktree (.+)$/m)[1];
  let ref = '';
  try { ref = fs.readFileSync(path.join(main, 'supabase/.temp/project-ref'), 'utf8').trim(); } catch { /* not linked: refused below */ }
  if (ref !== LIVE_REF) throw new Error(`${main} is not linked to JubailCommons: nothing was sent`);
  const env = { ...process.env }; delete env.SUPABASE_PROJECT_ID; delete env.SUPABASE_WORKDIR;
  return withTemp('live.sql', text, (f) => {
    const r = spawnSync('supabase', ['db', 'query', '--linked', '--workdir', main, '-f', f, '-o', 'json'], { cwd: main, env, encoding: 'utf8' });
    if (r.error || r.status !== 0) throw new Error(`the database refused it or didn't answer:\n${noDetails((r.stderr || r.error?.message || r.signal || 'no message').replace(/\\n/g, '\n'))}`);
    return r.stdout;
  });
}

async function status() {
  const out = await live(`select c.id as community, c.modules -> 'cats' as cats_switch,
    (select count(*) from jc_cat_areas a where a.community_id = c.id) as areas,
    (select count(*) from jc_cat_stations s where s.community_id = c.id) as stations,
    (select count(*) from jc_cat_stations s where s.community_id = c.id and s.private) as private_stations,
    (select count(*) from jc_cats k where k.community_id = c.id) as cats,
    (select count(*) from jc_cat_status_log l join jc_cats k on k.id = l.cat_id where k.community_id = c.id) as status_log,
    (select count(*) from jc_cat_vet_visits v where v.community_id = c.id) as vet_visits,
    (select count(*) from jc_cat_vet_cats x join jc_cat_vet_visits v on v.id = x.visit_id where v.community_id = c.id) as vet_cats
    from jc_communities c order by c.id`);
  const said = JSON.parse(out);   // the CLI wraps the rows only when an AI agent runs it
  for (const r of Array.isArray(said) ? said : said.rows) console.log(JSON.stringify(r));
}

/* one change on live, then what is there now, whether it worked or not */
async function change(call, done) {
  let failed;
  try { await live(liveSql(call)); console.log(`${done}. after:`); } catch (e) { failed = e; console.log('NOT done, or not sure. Now:'); }
  try { await status(); } catch (e) { console.log(`could not read the numbers (${e.message}): run status`); }
  if (failed) throw failed;
}

async function main() {
  const o = parseArgs(process.argv.slice(2));
  if (o.cmd === 'status') return status();
  if (o.cmd === 'undo') {
    console.log('before:'); await status();
    await change(`pg_temp.cats_import_undo('${o.community}')`, 'undone');
    return;
  }
  const from = path.resolve(o.from);
  if (!fs.existsSync(from)) throw new Error('there is no such folder');
  if (insideGit(from)) throw new Error('the folder is inside a git repo: keep the private files out of it');
  const data = readFiles(Object.fromEntries(Object.keys(COLUMNS).map((f) => {
    const p = path.join(from, `${f}.csv`);
    return [f, fs.existsSync(p) ? fs.readFileSync(p) : null];
  })));
  // the receipt covers the records, where they go, how many were agreed, and the SQL that loads them
  const print = createHash('sha256').update(JSON.stringify([o.community, o.expect, data]) + sql('import.sql')).digest('hex');
  const receipt = path.join(from, RECEIPT);

  if (o.cmd === 'rehearse') {
    fs.rmSync(receipt, { force: true });
    const r = await withTemp('cats_import_real.sql', rehearsalSql(o, data), (f) => spawnSync(path.join(REPO, 'tests/sql/rehearse.sh'),
      ['--before', path.join(HERE, 'import.sql'), '--before', path.join(HERE, 'prove.sql'), '--after', f], { encoding: 'utf8' }));
    const said = `${r.stdout}${r.stderr}`.trim();
    console.log((r.status === 0 ? said : noDetails(said)).replace(/^TIME /gm, ''));
    if (/^TIME problem: /m.test(said)) throw new Error('the files have the problems listed above. Nothing is ready to load.');
    if (r.status !== 0 || !/^TIME proved: /m.test(said)) throw new Error('the rehearsal did not pass');
    fs.writeFileSync(receipt, `${print}\n`, { mode: 0o600 });
    console.log('IMPORT REHEARSAL PASS: loaded, read back and undone on the copy. Live was not touched.');
    return;
  }
  if (!fs.existsSync(receipt) || fs.readFileSync(receipt, 'utf8').trim() !== print) {
    throw new Error('these records (or the import itself) have not passed a rehearsal as they are now: run rehearse first'); }
  console.log('before:'); await status();
  await change(`pg_temp.cats_import('${o.community}', ${b64(data)}, ${b64(o.expect)})`, 'loaded');
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { await main(); } catch (e) { console.error(`cats-import: ${e.message}`); process.exitCode = 1; }
}
