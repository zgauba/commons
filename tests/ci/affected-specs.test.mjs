// Tests for tests/ci/affected-specs.mjs — it may run more specs than needed, never fewer.
// Run: node --test tests/ci/affected-specs.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { specTargets, select, ADMIN_SECTIONS } from './affected-specs.mjs';

const SCRIPT = fileURLToPath(new URL('./affected-specs.mjs', import.meta.url));
const MODULES = new Set(['admin', 'cats', 'events', 'pets']);
const SPECS = [
  { name: 'cats.spec.js', text: 'await page.goto("cats/"); await page.goto("cats/?tab=log");' },
  { name: 'admin.spec.js', text: 'await page.goto("admin/?tab=community"); await page.goto(`events/?id=${ID}`);' },
  { name: 'landing.spec.js', text: 'await page.goto("./");' },
  { name: 'a11y.spec.js', text: 'for (const p of PAGES) await page.goto(p);' },
  { name: 'parity.spec.js', text: 'fs.readFileSync("assets/strings.js")' },
];

test('specTargets reads the module from each literal goto; dynamic or no goto means "any"', () => {
  assert.deepEqual([...specTargets(SPECS[1].text).modules].sort(), ['admin', 'events']);
  assert.equal(specTargets(SPECS[1].text).any, false);
  assert.deepEqual([...specTargets(SPECS[2].text).modules], ['.']);
  assert.equal(specTargets(SPECS[3].text).any, true);
  assert.equal(specTargets(SPECS[4].text).any, true);
  assert.equal(specTargets('page.goto("https://example.com")').any, true);        // not a module path
});

test('a module change runs the specs that open it plus the unmappable ones', () => {
  assert.deepEqual(select(['commons/cats/cats.js'], SPECS, MODULES), ['a11y.spec.js', 'cats.spec.js', 'parity.spec.js']);
  assert.deepEqual(select(['commons/events/events.css'], SPECS, MODULES), ['a11y.spec.js', 'admin.spec.js', 'parity.spec.js']);
  assert.deepEqual(select(['commons/index.html'], SPECS, MODULES), ['a11y.spec.js', 'landing.spec.js', 'parity.spec.js']);
});

test('shared or unknown app files and e2e helpers run everything', () => {
  for (const f of ['commons/assets/app.css', 'commons/_headers', 'commons/manifest.webmanifest', 'commons/newmodule/index.html',
    'tests/e2e/specs/stub.js', 'tests/e2e/playwright.config.js']) {
    assert.equal(select(['docs/a.md', f], SPECS, MODULES), 'ALL', f);
  }
});

test('a changed spec runs itself; nothing app-related changed runs nothing', () => {
  assert.deepEqual(select(['tests/e2e/specs/cats.spec.js'], SPECS, MODULES), ['cats.spec.js']);
  assert.equal(select(['tests/e2e/specs/deleted.spec.js'], SPECS, MODULES), 'NONE');                  // deleted: nothing to run
  assert.equal(select(['docs/x.md', 'index.html', 'supabase/commons/migrations/1.sql', 'tests/ci/x.mjs'], SPECS, MODULES), 'NONE');
  assert.equal(select([], SPECS, MODULES), 'NONE');
});

test('CLI: refuses to answer when it read no specs (zero-output guard) and works on the real repo', () => {
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'affected-'));
  fs.mkdirSync(path.join(empty, 'tests', 'e2e', 'specs'), { recursive: true });
  fs.mkdirSync(path.join(empty, 'commons'));
  const r = spawnSync(process.execPath, [SCRIPT, '--root', empty], { input: 'commons/cats/cats.js\n', encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /read too little/);
  const real = spawnSync(process.execPath, [SCRIPT], { input: 'commons/cats/cats.js\n', encoding: 'utf8' });
  assert.equal(real.status, 0, real.stderr);
  assert.match(real.stdout, /^cats\.spec\.js$/m);
  assert.doesNotMatch(real.stdout, /^admin\.spec\.js$/m);
});

test('goto("about:blank") is ignored and goto(baseURL + "<module>/…") reads the module (admin.spec.js, 2026-12-11)', () => {
  const t = specTargets('await page.goto("admin/"); await page.goto("about:blank"); await page.goto(baseURL + "admin/#eventadmin=" + G);');
  assert.deepEqual([...t.modules], ['admin']);
  assert.equal(t.any, false);
  assert.equal(specTargets('await page.goto("about:blank");').any, true);           // only a blank page: no module read → any
  assert.equal(specTargets('await page.goto(baseURL);').any, true);                 // no module after baseURL → any
});

const ADMIN_SPECS = [
  { name: 'admin.spec.js', text: 'goto("admin/")' },
  { name: 'admin-pets.spec.js', text: 'goto("admin/?tab=pets")' },
  { name: 'admin-pet-reports.spec.js', text: 'goto("admin/?tab=pets&open=reports")' },
  { name: 'admin-courts.spec.js', text: 'goto("admin/?tab=courts")' },
  { name: 'admin-info.spec.js', text: 'goto("admin/?tab=community"); goto("cats/")' },
  { name: 'admin-signups.spec.js', text: 'goto(path)' },
  { name: 'modules.spec.js', text: 'goto("admin/?tab=community")' },
  { name: 'cats.spec.js', text: 'goto("cats/")' },
];

test('admin/<section>.js runs that section\'s admin-* specs, never fewer than the rule allows', () => {
  // the section's own specs + admin.spec.js + non-admin specs that open admin/ + unreadable ones
  assert.deepEqual(select(['commons/admin/pets.js'], ADMIN_SPECS, MODULES),
    ['admin-pet-reports.spec.js', 'admin-pets.spec.js', 'admin-signups.spec.js', 'admin.spec.js', 'modules.spec.js']);
  assert.deepEqual(select(['commons/admin/pets.js', 'commons/admin/courts.js'], ADMIN_SPECS, MODULES),
    ['admin-courts.spec.js', 'admin-pet-reports.spec.js', 'admin-pets.spec.js', 'admin-signups.spec.js', 'admin.spec.js', 'modules.spec.js']);
  // an admin-* spec that also opens a changed module still runs
  assert.ok(select(['commons/admin/pets.js', 'commons/cats/cats.js'], ADMIN_SPECS, MODULES).includes('admin-info.spec.js'));
  const whole = ['admin-courts.spec.js', 'admin-info.spec.js', 'admin-pet-reports.spec.js', 'admin-pets.spec.js', 'admin-signups.spec.js', 'admin.spec.js', 'modules.spec.js'];
  for (const f of ['commons/admin/admin.js', 'commons/admin/index.html', 'commons/admin/admin.css', 'commons/admin/newsection.js',
    'commons/admin/cats.js', 'commons/admin/sub/x.js']) {                     // start-up, shell, unmapped, no spec of its own, nested
    assert.deepEqual(select([f], ADMIN_SPECS, MODULES), whole, f);
    assert.deepEqual(select(['commons/admin/pets.js', f], ADMIN_SPECS, MODULES), whole, `pets.js + ${f}`);
  }
});

test('ADMIN_SECTIONS names every admin-*.spec.js on disk, and only specs that exist', () => {
  const dir = fileURLToPath(new URL('../e2e/specs/', import.meta.url));
  const onDisk = fs.readdirSync(dir).filter((f) => /^admin-.+\.spec\.js$/.test(f)).sort();
  const mapped = Object.values(ADMIN_SECTIONS).flat();
  assert.deepEqual([...new Set(mapped)].sort(), onDisk);
  assert.equal(mapped.length, new Set(mapped).size, 'a spec is mapped to two sections');
});
