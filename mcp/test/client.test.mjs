// A real MCP client against the built server.
// Local only: the docs come from the checkout, nothing leaves this machine.
import assert from 'node:assert/strict';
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
  assert.deepEqual(tools.map((t) => t.name).sort(), ['add_rule', 'check_expression', 'list_fields', 'read_doc', 'search_docs', 'truth_table']);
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
  console.log(`ok ${label}: ${tools.length} tools listed, each called`);
}

// 1. stdio
{
  const transport = new StdioClientTransport({ command: process.execPath, args: [`${here}dist/formjs-field-guide.mjs`], env });
  const client = new Client({ name: 'test-client', version: '0.0.1' });
  await client.connect(transport);
  await exercise(client, 'stdio');
  await client.close();
}

console.log(`${calls} tool calls`);
