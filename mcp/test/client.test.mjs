// A real MCP client against the built server.
// Local only: the docs come from the checkout, nothing leaves this machine.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const here = fileURLToPath(new URL('..', import.meta.url));
const DOCS = process.env.FIELD_GUIDE_DOCS || fileURLToPath(new URL('../../public/docs', import.meta.url));
const env = { ...process.env, FIELD_GUIDE_DOCS: DOCS };

// an invented form
const form = JSON.stringify({ type: 'default', components: [
  { type: 'select', id: 'F1', key: 'room', label: 'Room', values: [{ label: 'Small', value: 'small' }, { label: 'Hall', value: 'hall' }] },
  { type: 'number', id: 'F2', key: 'guests', label: 'Guests' },
  { type: 'textfield', id: 'F3', key: 'catering_note', label: 'Catering note', conditional: { hide: '=room not in ("hall")' } },
  { type: 'checklist', id: 'F4', key: 'extras', label: 'Extras', values: [{ label: 'Projector', value: 'projector' }, { label: 'Coffee', value: 'coffee' }] }
] }, null, 2) + '\n';

const body = (r) => { const t = r.content?.[0]?.text ?? ''; try { return JSON.parse(t); } catch { return t; } };
let calls = 0;

async function exercise(client, label) {
  const call = async (name, args) => { calls++; return client.callTool({ name, arguments: args }); };
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((t) => t.name).sort(), ['add_rule', 'check_compatibility', 'check_expression', 'explain_form', 'find_conflicts', 'lint_form', 'list_fields', 'make_tests', 'read_doc', 'search_docs', 'truth_table']);
  for (const t of tools) { assert.ok(t.description.length > 20); assert.equal(t.inputSchema.type, 'object'); }

  const found = body(await call('search_docs', { query: 'x not in always false', limit: 3 }));
  assert.ok(found.results.length > 0 && found.results.length <= 3);
  assert.ok(found.results.some((r) => r.id === 'reference/feel-traps'), JSON.stringify(found.results.map((r) => r.id)));
  assert.ok(found.results[0].url.startsWith('https://'));

  const page = body(await call('read_doc', { id: 'reference/feel-traps' }));
  assert.ok(typeof page === 'string' && page.includes('# FEEL traps found in real forms'));
  const section = body(await call('read_doc', { id: 'reference/feel-traps', heading: 'List equality on a multi-select' }));
  assert.ok(section.length < page.length && /list contains/.test(section));
  const none = await call('read_doc', { id: '../../package' });
  assert.equal(none.isError, true);

  const fields = body(await call('list_fields', { form }));
  assert.deepEqual(fields.fields.map((f) => f.key), ['room', 'guests', 'catering_note', 'extras']);
  assert.deepEqual(fields.fields[0].values, ['small', 'hall']);
  assert.equal(fields.rules.length, 1);
  assert.ok(fields.rules[0].problems.length > 0 && fields.rules[0].suggested === '=not(room in ("hall"))');
  assert.equal((await call('list_fields', { form: '<xml/>' })).isError, true);

  const bare = body(await call('check_expression', { expression: '=a > 1 and' }));
  assert.equal(bare.ok, false);
  const onForm = body(await call('check_expression', { expression: '=extras = "coffee"', form }));
  assert.ok(onForm.warnings.some((w) => /is a list/.test(w)));
  const asRule = body(await call('check_expression', { expression: '=guests > 20 && room === "hall"', form, target: 'catering_note', property: 'required' }));
  assert.equal(asRule.expression, '=guests > 20 and room = "hall"');
  assert.equal(asRule.schemaKey, 'requiredExpression');
  assert.ok(asRule.cases.some((c) => c.result === 'required') && asRule.cases.some((c) => c.result === 'optional'));

  const table = body(await call('truth_table', { expression: '=guests != null and guests > 20', cases: [{ guests: 30 }, { guests: 3 }, { guests: null }] }));
  assert.deepEqual(table.rows.map((r) => r.result), [true, false, false]);

  const added = body(await call('add_rule', { form, target: 'guests', property: 'required', expression: '=room = "hall"' }));
  assert.equal(added.added, true);
  const next = JSON.parse(added.form);
  assert.equal(next.components[1].requiredExpression, '=room = "hall"');
  assert.ok(added.form.endsWith('\n') && added.form.includes('\n  "components"'));
  const refused = await call('add_rule', { form, target: 'guests', property: 'hide', expression: '=guests > 5' });
  assert.equal(refused.isError, true);
  assert.equal(body(refused).added, false);
  const unknown = await call('add_rule', { form, target: 'nobody', property: 'hide', expression: '=room = "hall"' });
  assert.equal(unknown.isError, true);
  // input that does not fit the schema is refused by the server, not run
  const badInput = await call('truth_table', { expression: '=1', cases: 'x' }).catch((e) => ({ isError: true, thrown: String(e) }));
  assert.equal(badInput.isError, true);

  const lint = body(await call('lint_form', { form }));
  assert.deepEqual([lint.checkedFor, lint.errors, lint.findings[0].where, lint.findings[0].fix], ['plain Form.js 2.3.0', 0, 'conditional.hide', '=not(room in ("hall"))']);
  const wrong = body(await call('lint_form', { form: JSON.stringify({ components: [{ type: 'number', key: 'n', validate: { min: 9, max: 1 } }, { type: 'textfield', key: 'n' }] }) }));
  assert.equal(wrong.errors, 2);
  assert.ok(wrong.findings.every((f) => f.message && f.field));

  const send = JSON.stringify({ type: 'default', components: [...JSON.parse(form).components.slice(0, 2), { type: 'textfield', id: 'F5', key: 'host', label: 'Host', validate: { required: true }, conditional: { hide: '=room != "hall"' } }, { type: 'button', id: 'B1', label: 'Book', action: 'submit' }] });
  const hidden = body(await call('explain_form', { form: send, target: 'host', data: { room: 'small' } }));
  assert.equal(hidden.state.hidden, true);
  assert.ok(hidden.why[0].includes('=room != "hall"') && hidden.why[0].includes('Room is Small'));
  assert.deepEqual(hidden.wouldChange, [{ to: 'shown', when: ['Room is Hall'] }]);
  const whole = body(await call('explain_form', { form: send, data: { room: 'hall' } }));
  assert.deepEqual([whole.canBeSent, whole.cannotSend], [false, [{ field: 'Host', key: 'host', message: 'Field is required.' }]]);
  assert.ok(body(await call('explain_form', { form: send, target: 'Book', data: { room: 'hall' } })).why.join(' ').includes('Host (Field is required)'));
  assert.equal((await call('explain_form', { form: send, target: 'nobody' })).isError, true);

  const conflicts = body(await call('find_conflicts', { form: send.replace('room != \\"hall\\"', 'room != \\"garden\\"') }));
  assert.deepEqual([conflicts.errors, conflicts.rulesTried], [1, 1]);
  assert.equal(body(await call('find_conflicts', { form: send })).findings.length, 0);

  const cases = body(await call('make_tests', { form: send }));
  assert.deepEqual(cases.tests.map((t) => [t.data, t.expect]), [[{ room: null }, { hidden: true }], [{ room: 'hall' }, { hidden: false }]]);
  const file = body(await call('make_tests', { form: send, format: 'vitest', file: 'booking.form' }));
  assert.ok(file.includes("readFileSync(\"booking.form\"") && file.includes('{"room":"hall"},"F5",{"shown":true}'));

  assert.deepEqual(body(await call('check_compatibility', { form: send })), { runsInPlainFormJs: true, needsExtension: [], checkedAgainst: 'Form.js 2.3.0' });
  assert.deepEqual(body(await call('check_compatibility', { form: added.form })).needsExtension.map((n) => n.schemaKey), ['requiredExpression']);
  console.log(`ok ${label}: ${tools.length} tools listed, each called`);
}

const run = async (label, command, args) => {
  const client = new Client({ name: 'test-client', version: '0.0.1' });
  await client.connect(new StdioClientTransport({ command, args, env }));
  assert.equal(client.getServerVersion().version, version);
  await exercise(client, label);
  await client.close();
};
const { version } = JSON.parse(readFileSync(join(here, 'package.json'), 'utf8'));
const work = mkdtempSync(join(tmpdir(), 'fg-mcp-test-'));
try {
  // 1. the file
  await run('file', process.execPath, [`${here}dist/formjs-field-guide.mjs`]);
  // 2. the package, started the way an assistant does it: npx gets it from an address, with the version after the #
  const web = createServer((_req, res) => res.end(readFileSync(`${here}dist/formjs-field-guide.tgz`)));
  await new Promise((done) => web.listen(0, '127.0.0.1', done));
  try { await run('package', 'npx', ['--yes', '--cache', join(work, 'npm'), `http://127.0.0.1:${web.address().port}/formjs-field-guide.tgz#${version}`]); } finally { web.close(); }
  // 3. the extension for Claude Desktop: unpacked, and started with the command in its manifest
  execFileSync('unzip', ['-q', `${here}dist/formjs-field-guide.mcpb`, '-d', join(work, 'extension')]);
  const manifest = JSON.parse(readFileSync(join(work, 'extension', 'manifest.json'), 'utf8'));
  const { command, args } = manifest.server.mcp_config;
  assert.equal(manifest.version, version);
  assert.equal(manifest.tools.length, 11);
  await run('extension', command, args.map((a) => a.replace('${__dirname}', join(work, 'extension'))));
} finally { rmSync(work, { recursive: true, force: true }); }

// the page that tells people how to connect names this version: npx keeps a copy for each address
const page = readFileSync(join(here, '../content/meta/agents.md'), 'utf8');
const named = [...page.matchAll(/formjs-field-guide\.tgz#([\d.]+)/g)].map((m) => m[1]);
assert.ok(named.length > 0 && named.every((v) => v === version), `content/meta/agents.md names ${[...new Set(named)].join(', ') || 'no version'}, the server is ${version}`);

console.log(`${calls} tool calls`);
