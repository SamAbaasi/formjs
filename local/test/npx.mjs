// The packed file started the way the page says: npx with an address. node local/test/npx.mjs <file.tgz>
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const file = readFileSync(process.argv[2]);
const web = createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'application/octet-stream' }); r.end(file); });
await new Promise((ok) => web.listen(0, '127.0.0.1', ok));
const folder = mkdtempSync(join(tmpdir(), 'fg-npx-'));
const windows = process.platform === 'win32';
const from = `http://127.0.0.1:${web.address().port}/formjs-field-guide-local.tgz`;
const p = spawn(windows ? `npx -y ${from} --no-open` : 'npx', windows ? [] : ['-y', from, '--no-open'], { shell: windows, detached: !windows, env: { ...process.env, npm_config_cache: join(folder, 'npm'), FIELD_GUIDE_CONFIG: join(folder, 'config'), FIELD_GUIDE_PORT: '4970' } });
let out = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
const t0 = Date.now();
while (Date.now() - t0 < 90_000 && p.exitCode === null && !/http:\/\/127\.0\.0\.1:49\d\d/.test(out)) await new Promise((ok) => setTimeout(ok, 200));
let bad = null;
try {
  const home = /http:\/\/127\.0\.0\.1:49\d\d/.exec(out)?.[0];
  assert.ok(home, out);
  assert.match(await (await fetch(`${home}/docs/chatgpt`)).text(), /name="fg-local"/);
  assert.equal((await fetch(`${home}/docs/index.json`)).status, 200);
  console.log(`ok   npx started it in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
} catch (e) { bad = e; console.log(`FAIL ${e.message}`); }
if (windows) await new Promise((ok) => spawn('taskkill', ['/pid', String(p.pid), '/t', '/f']).on('exit', ok)); else process.kill(-p.pid);
web.close();
process.exit(bad ? 1 : 0);
