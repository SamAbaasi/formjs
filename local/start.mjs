#!/usr/bin/env node
// Starts the guide on this computer and opens it in the browser. Stop it with Ctrl+C or by closing the window.
import { spawn } from 'node:child_process';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openAccount } from './account.mjs';
import { instructions } from './instructions';
import { openModel } from './model.mjs';
import { version } from './package.json';
import { createLocal } from './server.mjs';
import { openTools } from './tools';

if (Number(process.versions.node.split('.')[0]) < 20) { console.error(`This needs Node 20 or newer. You have ${process.versions.node}: https://nodejs.org`); process.exit(1); }

const here = dirname(fileURLToPath(import.meta.url));
const site = join(here, 'site');
const folder = process.env.FIELD_GUIDE_CONFIG || join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'formjs-field-guide');
// for the tests: a made-up OpenAI on this computer. Any other address is ignored, so nothing can send a token elsewhere.
const pretend = (name) => { const v = process.env[name]; return v && /^http:\/\/127\.0\.0\.1:\d+(\/v1)?$/.test(v) ? v : undefined; };

const account = openAccount({ folder, base: pretend('FIELD_GUIDE_TEST_AUTH') });
const model = openModel({ account, tools: await openTools(join(site, 'docs')), instructions, api: pretend('FIELD_GUIDE_TEST_API') });
const { server } = createLocal({ site, account, model, log: (s) => console.log(`  ${s}`) });

const show = (address) => {
  if (process.argv.includes('--no-open')) return;
  const [cmd, args] = process.platform === 'darwin' ? ['open', [address]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', address]] : ['xdg-open', [address]];
  spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
};
/** Started twice: the first one goes on. Two of them would renew the same sign-in and lose it. */
const isOurs = (address) => fetch(address, { signal: AbortSignal.timeout(1500) }).then(async (r) => (await r.text()).includes('<meta name="fg-local"'), () => false);

const FIRST = Number(process.env.FIELD_GUIDE_PORT) || 4870;
let port = FIRST;
server.on('error', async (e) => {
  if (e.code !== 'EADDRINUSE') { console.error(e.message); process.exit(1); }
  const address = `http://127.0.0.1:${port}/`;
  if (await isOurs(address)) { console.log(`\n  The guide runs already: ${address}\n`); show(address); return; }
  if (++port < FIRST + 20) server.listen(port, '127.0.0.1'); else { console.error('No free port.'); process.exit(1); }
});
server.on('listening', () => {
  const address = `http://127.0.0.1:${server.address().port}/`;
  console.log(`\n  Form.js Field Guide ${version}, on this computer only: ${address}\n  Open "Ask" and choose "Continue with ChatGPT".\n  To stop it, close this window or press Ctrl+C.\n`);
  show(address);
});
server.listen(port, '127.0.0.1');
