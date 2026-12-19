// ADS one-off proof: the admin/*.js files loaded by admin/index.html, each minus its one header line, joined in load
// order, equal the pre-split admin.js byte for byte, apart from the two ADM_TABS edits below.   node tests/ci/admin-split-proof.mjs --against origin/main
// (the ref must still hold the old commons/admin/admin.js). Not part of CI: later edits to admin code change the join.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
const ref = process.argv[process.argv.indexOf('--against') + 1];
if (!ref || ref.startsWith('--')) { console.error('usage: --against <git ref with the old admin.js>'); process.exit(2); }
const html = fs.readFileSync('commons/admin/index.html', 'utf8');
const files = [...html.matchAll(/<script src="([a-z-]+\.js)"><\/script>/g)].map((m) => m[1]);
if (new Set(files).size !== files.length) { console.error('a file is loaded twice'); process.exit(1); }
if (files[files.length - 1] !== 'admin.js') { console.error('admin.js (start-up) must load last'); process.exit(1); }
let joined = '';
for (const f of files) {
  const t = fs.readFileSync(`commons/admin/${f}`, 'utf8');
  const nl = t.indexOf('\n');
  if (!t.startsWith(`/* admin/${f}: `)) { console.error(`${f}: first line is not the header`); process.exit(1); }
  joined += t.slice(nl + 1);
}
let old = execFileSync('git', ['show', `${ref}:commons/admin/admin.js`], { encoding: 'utf8', maxBuffer: 1 << 26 });
// The ONE deliberate code change: ADM_TABS (core.js) held two builders by value at load time; courts and pets now sit in
// later files, so those two entries look the builder up when the panel is drawn. Applied to the old text before comparing.
for (const [from, to] of [['html: admCourtsHtml },', 'html: function(){ return admCourtsHtml(); } },'], ['html: admPetsHtml },', 'html: function(){ return admPetsHtml(); } },']]) {
  if (old.split(from).length !== 2) { console.error(`expected exactly one "${from}" in the old file`); process.exit(1); }
  old = old.replace(from, to);
}
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
console.log(`files in load order: ${files.join(' ')}`);
console.log(`old ${sha(old)} (${old.length} chars)\nnew ${sha(joined)} (${joined.length} chars)`);
if (old === joined) console.log('IDENTICAL'); else { console.log('DIFFERENT'); process.exit(1); }
