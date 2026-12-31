// CC-6: the part of the import that runs on the Mac: reading CSV files and refusing a careless command. Made-up records only.
// Run: node --test ops/cats-import/cats-import.test.mjs   (the database part: tests/sql/probes/cats_import_after.sql)
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { COLUMNS, parseCsv, readFiles, parseArgs, liveSql, insideGit, withTemp, noDetails } from './cats-import.mjs';

const file = (name, ...rows) => Buffer.from([COLUMNS[name].join(','), ...rows].join('\r\n'));
const good = () => ({
  areas: file('areas', 'North'),
  stations: file('stations', '1,North,24.5301,54.4301,no,"By the tree, left","Ring ""twice""\nthen wait"', '2,North,24.54,54.44,yes,,'),
  cats: file('cats', 'T-1,Teapot,,,,North,1,,,,,,,,,,,,'),
  vet_visits: file('vet_visits', 'T-1,2026-02-10,checkup,,,,,,,,'),
});

test('CSV: commas, quotes and line breaks inside a cell; the line a row starts on; blank lines', () => {
  assert.deepEqual(parseCsv('a,b\r\n"x, ""y""\nz",2\n\n3,\n,,\n'), [
    { line: 1, cells: ['a', 'b'] }, { line: 2, cells: ['x, "y"\nz', '2'] }, { line: 5, cells: ['3', ''] }]);
  assert.throws(() => parseCsv('a\n"never closed\n1'), /line 2 never closes/);
});

test('good files: every row with its line, blank cells as null, a byte-order mark ignored', () => {
  const b = good(); b.areas = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), b.areas]);
  const d = readFiles(b);
  assert.deepEqual(d.problems, []);
  assert.deepEqual(d.areas, [{ line: 2, name: 'North' }]);
  assert.equal(d.stations[0].access_notes, 'Ring "twice"\nthen wait');
  assert.deepEqual([d.stations[1].line, d.stations[1].landmark], [4, null]);
});

test('bad files: every problem in every file is listed, not only the first', () => {
  const b = good();
  b.areas = null;
  b.stations = Buffer.from('num,area,lat,lng,private,landmark,notes\n1,North,24.5,54.4,no,x\n');
  b.cats = Buffer.from([0x6e, 0xff, 0xfe]);
  b.vet_visits = file('vet_visits');
  assert.deepEqual(readFiles(b).problems, [
    'areas.csv: the file is missing',
    'stations.csv line 1: missing column access_notes',
    "stations.csv line 1: a column that doesn't belong or is there twice: notes",
    'stations.csv line 2: 6 cells, the header has 7',
    'cats.csv: not saved as UTF-8',
    'vet_visits.csv: no rows']);
});

test('a careless command is refused', () => {
  const base = ['load', '--from', '/x', '--expect', '1,2,1,1'];
  assert.throws(() => parseArgs([...base, '--live']), /needs --community/);
  assert.throws(() => parseArgs([...base, '--live', '--community', 'e2e']), /never go into the test community/);
  assert.throws(() => parseArgs([...base, '--live', '--community', "x'; drop"]), /not a community id/);
  assert.throws(() => parseArgs([...base, '--community', 'testville']), /add --live/);
  assert.throws(() => parseArgs(['undo', '--community', 'testville']), /add --live/);
  assert.throws(() => parseArgs(['load', '--community', 'testville', '--from', '/x', '--live']), /needs --expect/);
  assert.throws(() => parseArgs(['rehearse', '--community', 'testville', '--from', '/x', '--expect', '1,2,1,1', '--live']), /doesn't take "live"/);
  assert.deepEqual(parseArgs([...base, '--live', '--community', 'testville']).expect, { areas: 1, stations: 2, cats: 1, vet_visits: 1 });
});

test('load refuses records that were not rehearsed as they are now, before it asks live anything', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cats-import-test-')), bin = path.join(dir, 'bin');
  try {
    for (const [f, b] of Object.entries(good())) fs.writeFileSync(path.join(dir, `${f}.csv`), b);
    fs.writeFileSync(path.join(dir, '.cats-import-rehearsed'), `${'0'.repeat(64)}\n`);
    fs.mkdirSync(bin); fs.writeFileSync(path.join(bin, 'supabase'), `#!/bin/sh\ntouch "${dir}/called"\nexit 1\n`, { mode: 0o755 });   // stands in for the real one
    const r = spawnSync(process.execPath, [fileURLToPath(new URL('./cats-import.mjs', import.meta.url)), 'load', '--community', 'testville', '--from', dir, '--expect', '1,2,1,1', '--live'],
      { encoding: 'utf8', env: { ...process.env, PATH: `${bin}:${process.env.PATH}` } });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /run rehearse first/);
    assert.equal(fs.existsSync(path.join(dir, 'called')), false);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a folder inside any git repo is refused, also through a link', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cats-import-test-'));
  try {
    assert.equal(insideGit(dir), false);
    fs.symlinkSync(path.dirname(fileURLToPath(import.meta.url)), path.join(dir, 'link'));
    assert.equal(insideGit(path.join(dir, 'link')), true);
    const other = path.join(dir, 'other'); fs.mkdirSync(other); spawnSync('git', ['init', '-q', other]);
    assert.equal(insideGit(other), true);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('what is sent to live is one transaction that gives up rather than wait', () => {
  const s = liveSql("pg_temp.cats_import_undo('testville')");
  assert.match(s, /^begin;\nset local lock_timeout = '5s';\nset local transaction_timeout = '7s';\n/);
  assert.match(s, /\ncommit;\n$/);
  assert.equal(s.match(/^(begin|commit|rollback);/gm).length, 2);
});

test('a stop signal is not lost while a command runs, and the private file is gone', async () => {
  let file;
  await assert.rejects(withTemp('x.sql', 'made up', (f) => { file = f; spawnSync('kill', ['-TERM', String(process.pid)]); return 'fine'; }), /stopped/);
  assert.equal(fs.existsSync(path.dirname(file)), false);
  assert.equal(await withTemp('x.sql', 'made up', (f) => fs.readFileSync(f, 'utf8')), 'made up');
});

test('what the database adds below an error is not printed', () => {
  assert.equal(noDetails('ERROR:  no\nDETAIL:  Failing row contains (Made Up).\nCONTEXT:  x'), 'ERROR:  no');
});
