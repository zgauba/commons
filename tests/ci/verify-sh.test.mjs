// .claude/verify.sh, the local verify gate (contract docs/plans/VGL-contract.md rows 1–4): on a branch it runs the fast
// checks and names the browser specs without starting one; on `main` or with VERIFY_E2E=1 it runs them.
// Each case runs the real verify.sh in a throwaway copy of the repo (docs/ left out: no check reads it), with a fake
// `npx` first on PATH that records its arguments, so no browser ever starts.
// Run: node --test tests/ci/verify-sh.test.mjs   (on demand; about 20 s)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
let tmp, base, bin;
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

before(() => {
  tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'verify-sh-')));
  base = path.join(tmp, 'base');
  fs.mkdirSync(base);
  // this checkout's files as they are now (committed or not), minus docs/
  const files = git(ROOT, 'ls-files', '-z', '-co', '--exclude-standard').split('\0')
    .filter((f) => f && !f.startsWith('docs/') && fs.existsSync(path.join(ROOT, f)));
  for (const f of files) {
    fs.mkdirSync(path.dirname(path.join(base, f)), { recursive: true });
    fs.copyFileSync(path.join(ROOT, f), path.join(base, f));
  }
  git(base, 'init', '-q', '-b', 'main');
  git(base, 'add', '-A');
  git(base, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'base');
  bin = path.join(tmp, 'bin');
  fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, 'npx'), '#!/bin/sh\necho "$*" >> "$NPX_LOG"\nexit "${NPX_RC:-0}"\n', { mode: 0o755 });
});
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

let n = 0;
/* a fresh clone (its origin/main = the base commit) on <branch>, changed by plant(dir), then verify.sh run in it */
function run({ branch = 'work', plant, env = {} }) {
  const dir = path.join(tmp, `case${++n}`);
  git(tmp, 'clone', '-q', base, dir);
  if (branch !== 'main') git(dir, 'checkout', '-q', '-b', branch);
  fs.mkdirSync(path.join(dir, 'tests/e2e/node_modules/@playwright/test'), { recursive: true });   // "installed"
  plant(dir);
  const log = path.join(tmp, `npx${n}.log`);
  const e = { ...process.env, PATH: `${bin}:${process.env.PATH}`, NPX_LOG: log, ...env };
  delete e.VERIFY_E2E; delete e.CI; delete e.E2E_PORT;
  // set by this runner for its children: verify.sh's own `node --test` (the port test) would then report to this
  // runner instead of exiting non-zero, and a broken port test would look green
  delete e.NODE_TEST_CONTEXT;
  Object.assign(e, env);
  const r = spawnSync('bash', ['.claude/verify.sh'], { cwd: dir, env: e, encoding: 'utf8' });
  const calls = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').filter(Boolean) : [];
  return { code: r.status, out: r.stdout + r.stderr, calls };
}
const append = (rel, text) => (dir) => fs.appendFileSync(path.join(dir, rel), text);
const appChange = append('commons/events/events.js', '\n// vgl test change\n');

test('branch + app change: green, no browser, names the specs, GitHub and the opt-in', () => {
  const r = run({ plant: appChange });
  assert.equal(r.code, 0, r.out);
  assert.deepEqual(r.calls, [], 'npx must not be called on a branch');
  assert.match(r.out, /events[\w-]*\.spec\.js/);
  assert.match(r.out, /e2e-webkit/);
  assert.match(r.out, /VERIFY_E2E=1 bash \.claude\/verify\.sh/);
});

test('opt-in passes: VERIFY_E2E=1 runs the affected mobile specs', () => {
  const r = run({ plant: appChange, env: { VERIFY_E2E: '1' } });
  assert.equal(r.code, 0, r.out);
  assert.equal(r.calls.length, 1, r.out);
  assert.match(r.calls[0], /playwright test --project=mobile .*events[\w-]*\\\.spec\\\.js/);
  assert.match(r.out, /verify: green/);
});

test('opt-in fails: a failing browser run makes the gate red', () => {
  const r = run({ plant: appChange, env: { VERIFY_E2E: '1', NPX_RC: '1' } });
  assert.equal(r.code, 1, r.out);
  assert.equal(r.calls.length, 1);
  assert.match(r.out, /verify: red \(browser tests\)/);
});

test('on main: the affected specs still run (a direct push gets no GitHub browser run)', () => {
  const ok = run({ branch: 'main', plant: appChange });
  assert.equal(ok.code, 0, ok.out);
  assert.equal(ok.calls.length, 1, ok.out);
  assert.match(ok.calls[0], /playwright test --project=mobile/);
  const bad = run({ branch: 'main', plant: appChange, env: { NPX_RC: '1' } });
  assert.equal(bad.code, 1, bad.out);
  assert.equal(bad.calls.length, 1);
});

const ruleRed = (name, plant) => test(`${name}: red before any browser`, () => {
  const r = run({ plant, env: { VERIFY_E2E: '1' } });   // even with the opt-in, the rule checks stop it first
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /verify: red \(rule checks\)/);
  assert.deepEqual(r.calls, []);
});
ruleRed('repo-rules failure', append('commons/events/events.js', '\nwindow.__vgl = "soccer";\n'));
ruleRed('design-guard failure', append('commons/events/events.css', '\nselect { color: red; }\n'));
ruleRed('port test failure', (dir) => fs.writeFileSync(path.join(dir, 'tests/e2e/port.js'), 'throw new Error("broken");\n'));

test('docs only: green, no browser tests needed', () => {
  const r = run({ plant: (dir) => { fs.mkdirSync(path.join(dir, 'docs'), { recursive: true }); fs.writeFileSync(path.join(dir, 'docs/x.md'), 'x\n'); } });
  assert.equal(r.code, 0, r.out);
  assert.deepEqual(r.calls, []);
  assert.match(r.out, /no browser tests needed/);
});
