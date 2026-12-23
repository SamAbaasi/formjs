// The built program against the made-up OpenAI. node local/test/local.test.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { madeUpOpenAI } from './openai.mjs';

// LOCAL_START: the file people double-click in a downloaded package, instead of the build in local/dist
const windows = process.platform === 'win32';
const opened = process.env.LOCAL_START;
const [command, ...first] = !opened ? [process.execPath, fileURLToPath(new URL('../dist/start.mjs', import.meta.url))] : windows ? ['cmd.exe', '/d', '/s', '/c', `""${opened}" --no-open"`] : ['/bin/sh', opened];
const FORM = JSON.stringify({ type: 'default', components: [
  { type: 'select', id: 'F1', key: 'room', label: 'Room', values: [{ label: 'Small', value: 'small' }, { label: 'Hall', value: 'hall' }] },
  { type: 'textfield', id: 'F3', key: 'catering_note', label: 'Catering note' }] });
const ai = await madeUpOpenAI();
const folder = mkdtempSync(join(tmpdir(), 'fg-local-'));
let out = '';
async function start(config = folder) {
  const p = spawn(command, opened && windows ? first : [...first, '--no-open'], { windowsVerbatimArguments: !!opened && windows, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, FIELD_GUIDE_CONFIG: config, FIELD_GUIDE_PORT: '4930', FIELD_GUIDE_TEST_AUTH: ai.address, FIELD_GUIDE_TEST_API: `${ai.address}/v1` } });
  let own = '';
  p.stdout.on('data', (d) => { out += d; own += d; }); p.stderr.on('data', (d) => { out += d; own += d; });
  // a fresh download may be looked at by the virus scanner first
  for (let i = 0; i < 600 && !/http:\/\/127\.0\.0\.1:\d+/.test(own); i++) await new Promise((ok) => setTimeout(ok, 50));
  const home = /http:\/\/127\.0\.0\.1:\d+/.exec(own)?.[0];
  assert.ok(home, own);
  const key = /name="fg-local" content="([\w-]+)"/.exec(await (await fetch(home)).text())[1];
  const call = (path, body, headers = {}) => fetch(`${home}/local/${path}`, { method: body === undefined ? 'GET' : 'POST', headers: { 'X-Field-Guide': key, ...headers }, body: body ? JSON.stringify(body) : undefined });
  const state = async () => (await call('state')).json();
  const signIn = async (choice = 'allow', how = 'signin') => {
    const { url } = await (await call(how, null)).json();
    const html = await (await fetch(url)).text();
    const back = new RegExp(`id="${choice}" href="([^"]+)"`).exec(html)[1].replace(/&amp;/g, '&');
    return { back, res: await fetch(back) };
  };
  const ask = async (question, more = {}) => {
    const text = await (await call('answer', { question, page: '/feel', ...more })).text();
    const events = text.split('\n\n').filter(Boolean).map((b) => JSON.parse(b.slice(6)));
    let said = ''; for (const e of events) { if (e.t === 'text') said += e.d; if (e.t === 'again') said = ''; }
    return { events, said, last: events.at(-1), tools: events.filter((e) => e.t === 'tool').map((e) => e.name) };
  };
  return { p, home, key, call, state, signIn, ask, stop: () => new Promise((ok) => { p.on('exit', ok); if (windows) spawn('taskkill', ['/pid', String(p.pid), '/t', '/f']); else p.kill(); }) };
}
const tests = [];
const test = (name, run) => tests.push([name, run]);
let g = await start();
const saved = () => JSON.parse(readFileSync(join(folder, 'chatgpt.json'), 'utf8'));

test('serves the guide on this computer only, and refuses other pages', async () => {
  assert.deepEqual(await g.state(), { signedIn: false, plan: false, models: [] });
  assert.equal((await fetch(`${g.home}/local/state`)).status, 403);
  assert.equal((await g.call('state', undefined, { 'X-Field-Guide': 'x'.repeat(g.key.length) })).status, 403);
  assert.equal((await g.call('signin', null, { Origin: 'https://example.com' })).status, 403);
  // a foreign name that points here
  const status = await new Promise((ok) => request(`${g.home}/`, { headers: { Host: 'example.com' } }, (r) => { r.resume(); ok(r.statusCode); }).end());
  assert.equal(status, 421);
  for (const p of ['/feel', '/lessons/8', '/docs/index.json', '/form-js-issues.json']) assert.equal((await fetch(g.home + p)).status, 200, p);
  for (const p of ['/..%2f..%2fstart.mjs', '/%2e%2e/start.mjs', '/docs/none.json']) { const r = await fetch(g.home + p); assert.ok(r.status === 404 || (await r.text()).startsWith('<!doctype html>'), p); }
  assert.equal((await fetch(g.home + '/%E0%A4%A')).status, 400);
  assert.equal((await fetch(g.home, { method: 'POST' })).status, 405);
  assert.equal((await g.ask('hello')).last.code, 'signed_out');
});
test('No is no', async () => {
  const { res } = await g.signIn('no');
  assert.equal(res.status, 400);
  assert.match(await res.text(), /did not allow it/);
  assert.equal((await g.state()).signedIn, false);
});
test('a sign-in that cannot be verified is thrown away', async () => {
  ai.does.nonce = 'other'; assert.equal((await g.signIn()).res.status, 400); ai.does.nonce = null;
  ai.does.key = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey; assert.equal((await g.signIn()).res.status, 400); ai.does.key = null;
  assert.equal((await fetch(`${g.home}/auth/callback?state=made-up&code=1&client_id=oaiapp_9`)).status, 400);
  assert.equal((await g.state()).signedIn, false);
});
test('signed in without the plan', async () => {
  ai.does.scope = 'openid profile email offline_access';
  assert.equal((await g.signIn()).res.status, 200);
  ai.does.scope = null;
  const s = await g.state();
  assert.deepEqual([s.signedIn, s.plan], [true, false]);
  assert.equal((await g.ask('hello')).last.code, 'no_plan');
  assert.equal(ai.seen.authorize.at(-1).prompt, undefined);
});
test('Continue with ChatGPT', async () => {
  const { back, res } = await g.signIn();
  assert.equal(res.status, 200);
  assert.equal((await fetch(back)).status, 400, 'the same answer again');
  const s = await g.state();
  assert.deepEqual(s, { signedIn: true, plan: true, email: 'reader@example.com', models: [{ id: 'model-a', name: 'Model A' }, { id: 'model-b', name: 'Model B' }] });
  if (!windows) assert.equal(statSync(join(folder, 'chatgpt.json')).mode & 0o777, 0o600);
  assert.equal(ai.seen.authorize.at(-1).client_id, saved().client_id, 'the second sign-in uses the client it got');
  assert.ok(ai.seen.authorize.at(-1).id_token_hint);
  assert.equal(ai.seen.authorize.at(-1).prompt, 'consent', 'asks again for the plan that was not allowed');
  await g.call('welcome', null);
  assert.equal((await g.state()).welcomed, true);
});
test('asks, looks things up, and answers', async () => {
  const a = await g.ask('What is FEEL?', { history: [{ q: 'before', a: 'answer before' }], model: 'model-b' });
  assert.equal(a.said, 'You asked: What is FEEL?');
  assert.deepEqual(a.last, { t: 'done', model: 'model-b' });
  const sent = ai.seen.responses.at(-1);
  assert.deepEqual(sent.input.map((i) => [i.role, i.content]), [['user', 'before'], ['assistant', 'answer before'], ['developer', 'The reader has this page of the guide open: /feel'], ['user', 'What is FEEL?']]);
  assert.ok(!sent.tools[0].tools.some((t) => t.name === 'list_fields'), 'no form, no tools for a form');
  const d = await g.ask('[docs] not in');
  assert.deepEqual(d.tools, ['search_docs']);
  assert.match(d.said, /^From the guide: \[.+\]\(\/[\w/-]+\)$/);
});
test('the form is looked at with the tools, and never handed over whole', async () => {
  const a = await g.ask('[rule] note only for the hall', { form: FORM });
  assert.deepEqual(a.tools, ['list_fields', 'check_expression']);
  assert.match(a.said, /"target": "catering_note"/);
  const [first] = ai.seen.responses.slice(-3), last = ai.seen.responses.at(-1);
  assert.ok(!JSON.stringify(first).includes('Catering note'));
  assert.ok(first.tools[0].tools.some((t) => t.name === 'list_fields') && first.tools[0].tools.every((t) => !t.parameters.properties?.form && !(t.parameters.required || []).includes('form')));
  const outs = last.input.filter((i) => i.type === 'function_call_output').map((i) => i.output);
  assert.match(outs[0], /catering_note/);
  assert.match(outs[1], /"status": "(ok|check)"/);
  assert.ok(last.input.some((i) => i.type === 'reasoning'));
  const b = await g.ask('[add] small', { form: FORM });
  const tried = JSON.parse(ai.seen.responses.at(-1).input.find((i) => i.type === 'function_call_output').output);
  assert.equal(tried.added, true); assert.ok(!('form' in tried), 'not the whole form');
  // the model tried the rule and forgot to hand it over: the page gets it all the same
  assert.match(b.said, /^Tried it\./);
  assert.deepEqual(JSON.parse(/```json\n([\s\S]+)\n```$/.exec(b.said)[1]), { rules: [{ target: 'catering_note', property: 'hide', expression: '=room = "small"' }], tried: true });
});
test('a model that never stops looking up is stopped', async () => {
  const a = await g.ask('[loop]');
  assert.equal(a.said, 'Enough looked up.');
  assert.equal(a.tools.length, 5);
});
test('limits, refusals and broken answers are said as they are', async () => {
  for (const [q, code] of [['limit', 'limit'], ['free', 'not_eligible'], ['region', 'refused'], ['failed', 'limit'], ['broken', 'failed'], ['cut', 'failed']]) {
    const a = await g.ask(`[${q}]`);
    assert.deepEqual([a.last.t, a.last.code], ['error', code], q);
    assert.ok(a.last.message.length > 20);
  }
});
test('closing the page stops the question', async () => {
  const c = new AbortController();
  const r = await fetch(`${g.home}/local/answer`, { method: 'POST', signal: c.signal, headers: { 'X-Field-Guide': g.key }, body: JSON.stringify({ question: '[slow]' }) });
  await r.body.getReader().read();
  c.abort();
  for (let i = 0; i < 40 && !ai.seen.closed; i++) await new Promise((ok) => setTimeout(ok, 25));
  assert.equal(ai.seen.closed, true);
});
test('strange questions do no harm', async () => {
  assert.equal((await g.call('answer', { question: '  ' })).status, 400);
  assert.equal((await fetch(`${g.home}/local/answer`, { method: 'POST', headers: { 'X-Field-Guide': g.key }, body: '{' })).status, 400);
  assert.equal((await g.call('answer', { question: 'x', form: 'y'.repeat(1_600_000) })).status, 413);
  assert.equal((await g.call('none', null)).status, 404);
  assert.equal((await g.ask('ok', { page: 'https://example.com', history: 'x', form: 'no form', model: { a: 1 } })).said, 'You asked: ok');
  assert.equal(ai.seen.responses.at(-1).input.length, 1);
});
test('a token is renewed once, also for two questions at the same time', async () => {
  const s = saved(); writeFileSync(join(folder, 'chatgpt.json'), JSON.stringify({ ...s, expires: Date.now() - 1000 }));
  await g.stop(); g = await start();
  const before = ai.seen.token.length;
  const [a, b] = await Promise.all([g.ask('one'), g.ask('two')]);
  assert.deepEqual([a.said, b.said], ['You asked: one', 'You asked: two']);
  assert.equal(ai.seen.token.length - before, 1);
  assert.notEqual(saved().refresh_token, s.refresh_token);
  assert.equal(saved().host, s.host);
});
test('a token that another copy of the program renewed is taken over, not renewed again', async () => {
  writeFileSync(join(folder, 'chatgpt.json'), JSON.stringify({ ...saved(), expires: 0 }));
  await g.stop(); g = await start();
  // the other copy
  const s = saved(), t = await (await fetch(`${ai.address}/api/accounts/oauth/token`, { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', client_id: s.client_id, refresh_token: s.refresh_token, resource: 'https://api.openai.com/v1' }) })).json();
  writeFileSync(join(folder, 'chatgpt.json'), JSON.stringify({ ...s, ...t, expires: Date.now() + 3600_000 }));
  const before = ai.seen.token.length;
  assert.equal((await g.ask('three')).said, 'You asked: three');
  assert.equal(ai.seen.token.length, before);
});
test('a renewal that fails for a moment keeps the sign-in; one that is over ends it', async () => {
  const old = () => writeFileSync(join(folder, 'chatgpt.json'), JSON.stringify({ ...saved(), expires: 0 }));
  old(); await g.stop(); g = await start();
  ai.does.refresh = [503, {}];
  assert.equal((await g.ask('x')).last.code, 'unavailable');
  assert.equal((await g.state()).signedIn, true);
  ai.does.refresh = [400, { error: 'invalid_grant' }];
  assert.equal((await g.ask('x')).last.code, 'signed_out');
  ai.does.refresh = null;
  assert.equal((await g.state()).signedIn, false);
  assert.equal(saved().refresh_token, undefined);
  assert.equal((await g.signIn()).res.status, 200);
  assert.equal((await g.ask('back')).said, 'You asked: back');
});
test('another account is not mixed in, and signing out ends the session at OpenAI', async () => {
  ai.does.sub = 'user-2';
  assert.equal((await g.signIn()).res.status, 400);
  const first = saved();
  assert.equal((await g.signIn('allow', 'other-account')).res.status, 200);
  assert.equal(ai.seen.authorize.at(-1).client_id, 'dynamic_agent_client');
  assert.equal(ai.seen.revoked.at(-1).token, first.refresh_token, 'the session of the account before is ended');
  assert.notEqual(saved().client_id, first.client_id);
  assert.equal((await g.ask('hello')).said, 'You asked: hello');
  const token = saved().refresh_token;
  assert.deepEqual(await (await g.call('signout', null)).json(), { confirmed: true });
  assert.equal(ai.seen.revoked.at(-1).token, token);
  assert.deepEqual([saved().access_token, saved().refresh_token, saved().id_token], [undefined, undefined, undefined]);
  assert.equal((await g.state()).signedIn, false);
});
test('started a second time, the first one goes on', async () => {
  const again = await start();
  assert.equal(again.home, g.home);
  assert.match(out, /runs already/);
  for (let i = 0; i < 100 && again.p.exitCode === null; i++) await new Promise((ok) => setTimeout(ok, 50));
  assert.equal(again.p.exitCode, 0);
  assert.equal((await fetch(g.home)).status, 200);
});
test('OpenAI got only what its documentation allows, and nothing secret was printed', async () => {
  assert.deepEqual(ai.seen.wrong, []);
  assert.ok(!/at-[0-9a-f]{16}|rt-[0-9a-f]{16}|reader@example/.test(out), out);
});

let bad = 0;
const LONGEST = opened ? 60_000 : 8000;
const soon = (p) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error(`takes longer than ${LONGEST / 1000} seconds`)), LONGEST); })]).finally(() => clearTimeout(t)); };
for (const [name, run] of tests) try { await soon(run()); console.log(`ok   ${name}`); } catch (e) { bad++; console.log(`FAIL ${name}\n${String(e.stack).split('\n').slice(0, 14).join('\n')}`); }
await g.stop(); ai.close(); rmSync(folder, { recursive: true, force: true });
console.log(bad ? `${bad} of ${tests.length} failed` : `all ${tests.length} ok`);
process.exit(bad ? 1 : 0);
