/**
 * The tools of the Field Guide as an MCP server. Everything runs on the computer of the person who starts it:
 * every tool is a pure function of its input, nothing is stored and nothing is sent anywhere
 * (the docs are read from the folder or the site given in `docs`).
 */
import { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { buildIndex, type AnswerIndex } from '../../src/assistant/answer';
import { componentAt, formText, openForm, rulesIn, type OpenForm } from '../../src/assistant/formFile';
import { getFormFields, runTruthTable, validateFeel } from '../../src/formjs/tools';
import { applyRule, PROPERTIES, readAnswer, type AnswerRule } from '../../src/assistant/roundTrip';
import { explainField, findConflicts, lintForm, makeTests, needsOf, testFile, usesExtension, whyNotSent, type Finding } from '../../src/assistant/formCheck';
import { stateOf, type Situation } from '../../src/assistant/formState';
import { version } from '../package.json';
import type { Docs } from './docs';

export const NAME = 'formjs-field-guide';

const MAX_FORM = 600_000;
const formInput = z.string().max(MAX_FORM).describe('The whole .form file (Form.js JSON) as text.');
const propertyInput = z.enum(PROPERTIES.map((p) => p.id) as [string, ...string[]]).describe('hide (true = hidden), readonly, required, disabled, options (a list of {label, value}), value (computed).');

const extensionInput = z.boolean().optional().describe('Whether the form runs with the Form Logics extension of the Field Guide. Without it: yes when the form has keys that need it.');
const valuesInput = z.record(z.string(), z.unknown());

const text = (value: unknown, isError = false) => ({ content: [{ type: 'text' as const, text: typeof value === 'string' ? value : JSON.stringify(value, null, 1) }], ...(isError ? { isError: true } : {}) });
const fail = (why: string) => text(why, true);

function open(form: string): OpenForm | string {
  const got = openForm(form, 'form.form');
  return got.ok ? got.form : got.why;
}

const ruleOut = (r: AnswerRule) => ({ target: r.name, property: r.property, schemaKey: r.key, expression: r.expression, repairedFrom: r.repairedFrom, status: r.status, problems: r.problems, replaces: r.existing, needsExtension: r.extension, cases: r.rows.map((w) => ({ given: w.given, result: w.result })) });

/** Checks one rule on a form the same way the site does for a pasted answer. */
function checkOnForm(form: OpenForm, target: string, property: string, expression: string) {
  const read = readAnswer(JSON.stringify({ rules: [{ target, property, expression }] }), form);
  return { rule: read.rules[0] as AnswerRule | undefined, messages: read.messages };
}

/** A field by its key, its path, its id or its label. */
function findField(form: OpenForm, target: string) {
  const id = (at: string) => componentAt(form.schema, at).id;
  return form.fields.find((f) => f.key && (f.name === target || f.key === target)) || form.fields.find((f) => id(f.at) === target) || form.fields.find((f) => (f.whole || f.label).toLowerCase() === target.toLowerCase() || f.label.toLowerCase() === target.toLowerCase());
}
const runsWith = (extended: boolean) => (extended ? 'Form.js with the Form Logics extension' : 'plain Form.js 2.3.0');
const MOST_FINDINGS = 100;
const findingsOut = (list: Finding[]) => ({
  errors: list.filter((x) => x.level === 'error').length, warnings: list.filter((x) => x.level === 'warning').length, notes: list.filter((x) => x.level === 'note').length,
  findings: list.slice(0, MOST_FINDINGS).map(({ at, kind, code, repairs, ...x }) => x), ...(list.length > MOST_FINDINGS ? { more: list.length - MOST_FINDINGS } : {})
});

/** The section whose heading contains `heading`, up to the next heading of the same level. */
function sectionOf(md: string, heading: string): string | null {
  const lines = md.split('\n');
  const want = heading.trim().toLowerCase();
  const start = lines.findIndex((l) => /^#{1,4} /.test(l) && l.toLowerCase().includes(want));
  if (start < 0) return null;
  const level = lines[start].match(/^#+/)![0].length;
  let end = lines.length;
  for (let i = start + 1, fence = false; i < lines.length; i++) {
    if (lines[i].startsWith('```')) fence = !fence;
    if (!fence && new RegExp(`^#{1,${level}} `).test(lines[i])) { end = i; break; }
  }
  return lines.slice(start, end).join('\n').trim();
}

export function createServer(docs: Docs): McpServer {
  const server = new McpServer({ name: NAME, version }, {
    capabilities: { tools: {} },
    instructions: 'Tools for bpmn-io Form.js forms and the Form.js Field Guide. Search the docs before answering questions about Form.js extensions. Before you give a FEEL rule to a person, check it with check_expression (or add_rule) on their form: hide is negative logic and a null result hides. For "why is this field hidden" or "why can the form not be sent" use explain_form with the values that are in the form; ask for them when you do not have them. For a review of a whole form use lint_form and find_conflicts. "page" in a result is an id for read_doc.'
  });
  let index: Promise<AnswerIndex> | null = null;
  const searchIndex = () => (index ??= Promise.all([docs.index(), docs.chunks()]).then(([d, c]) => buildIndex(d, c)).catch((e) => { index = null; throw e; }));
  const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

  server.registerTool('search_docs', {
    title: 'Search the Field Guide',
    description: 'Search the Form.js Field Guide (lessons, reference, known issues, FEEL traps). Returns the best passages with the id to pass to read_doc.',
    inputSchema: z.object({ query: z.string().min(2).max(300), limit: z.number().int().min(1).max(10).optional() }),
    annotations: readOnly
  }, async ({ query, limit }) => {
    try {
      const found = (await searchIndex()).find(query, limit ?? 5);
      if (!found.length) return text({ results: [], note: 'Nothing in the docs matches. Do not guess: say that the Field Guide does not cover it.' });
      return text({ results: found.map((p) => ({ id: p.doc.id, title: p.doc.title, kind: p.doc.kind, heading: p.heading, summary: p.doc.summary, url: `${docs.site}${p.doc.url}`, score: Math.round(p.score * 100) / 100 })) });
    } catch (e: any) { return fail(`The docs could not be loaded: ${String(e?.message || e)}`); }
  });

  server.registerTool('read_doc', {
    title: 'Read a page of the Field Guide',
    description: 'The Markdown of one page, by its id (for example "reference/feel-traps"). With "heading" only that section is returned.',
    inputSchema: z.object({ id: z.string().min(1).max(120), heading: z.string().max(200).optional() }),
    annotations: readOnly
  }, async ({ id, heading }) => {
    const clean = id.replace(/^\/?(docs\/)?/, '').replace(/\.md$/, '');
    const md = await docs.page(clean).catch(() => null);
    if (md === null) return fail(`There is no page "${clean}". Use search_docs to find the id.`);
    if (!heading) return text(md);
    return text(sectionOf(md, heading) ?? `There is no heading with "${heading.replace(/[<>]/g, '')}" on this page. Headings: ${[...md.matchAll(/^#{2,3} (.+)$/gm)].map((m) => m[1]).join(' | ')}`);
  });

  server.registerTool('list_fields', {
    title: 'List the fields of a form',
    description: 'The fields of a Form.js form with their keys, types and option values, the name a rule uses for each (this.key inside a list row), and the rules that are in the form already, each checked.',
    inputSchema: z.object({ form: formInput }),
    annotations: readOnly
  }, async ({ form }) => {
    const f = open(form);
    if (typeof f === 'string') return fail(f);
    return text({
      fields: f.fields.map((x) => ({ key: x.key ?? null, id: componentAt(f.schema, x.at).id ?? null, name: x.key ? x.name : null, type: x.type, ...(x.subtype ? { subtype: x.subtype } : {}), label: x.label, ...(x.options ? { values: x.options.map((o) => o.value) } : {}), ...(x.many ? { list: true } : {}), ...(x.scope.length ? { inListRow: true } : {}) })),
      rules: rulesIn(f).map((r) => ({ target: r.field.key || componentAt(f.schema, r.field.at).id, schemaKey: r.key, expression: r.expression, problems: r.problems, ...(r.fixed ? { suggested: r.fixed } : {}) }))
    });
  });

  server.registerTool('check_expression', {
    title: 'Check a FEEL expression',
    description: 'Checks a FEEL expression: syntax, unknown names, option values, the known traps. With form, target and property it is checked as a rule on that field of that form and run for a few cases.',
    inputSchema: z.object({ expression: z.string().min(1).max(2000), form: formInput.optional(), target: z.string().max(200).optional().describe('Key (or id) of the field the rule is for.'), property: propertyInput.optional() }),
    annotations: readOnly
  }, async ({ expression, form, target, property }) => {
    if (!form) { const c = validateFeel(expression, []); return text({ ok: c.ok, errors: c.errors.map((e) => e.message), warnings: c.warnings.filter((w) => w.code !== 'unknown-name').map((w) => w.message), note: 'No form given: names and option values were not checked.' }); }
    const f = open(form);
    if (typeof f === 'string') return fail(f);
    if (target && property) {
      const { rule, messages } = checkOnForm(f, target, property, expression);
      return rule ? text({ ...ruleOut(rule), messages }) : fail(messages.join(' '));
    }
    const c = validateFeel(expression, getFormFields(f.schema));
    return text({ ok: c.ok, errors: c.errors.map((e) => e.message), warnings: c.warnings.map((w) => w.message), note: 'Give target and property to check it as a rule on a field (self-reference, list rows, cases).' });
  });

  server.registerTool('truth_table', {
    title: 'Run a FEEL expression for given cases',
    description: 'Evaluates one FEEL expression for each case (a case is the form data as an object). With a form, values are typed by field as in the running form (dates, numbers).',
    inputSchema: z.object({ expression: z.string().min(1).max(2000), cases: z.array(z.record(z.string(), z.unknown())).min(1).max(50), form: formInput.optional() }),
    annotations: readOnly
  }, async ({ expression, cases, form }) => {
    let fields: ReturnType<typeof getFormFields> = [];
    if (form) { const f = open(form); if (typeof f === 'string') return fail(f); fields = getFormFields(f.schema); }
    const rows = runTruthTable(expression, cases.map((data) => ({ data })), form ? { mode: 'runtime', fields } : {});
    return text({ rows: rows.map((r) => ({ data: r.data, result: r.result, ...(r.error ? { error: r.error } : {}) })) });
  });

  server.registerTool('add_rule', {
    title: 'Add a rule to a form',
    description: 'Checks a rule and, when it has no error, returns the form file with the rule in it (same formatting). Nothing is saved: give the returned file to the person. A rule with an error is refused, with the reasons.',
    inputSchema: z.object({ form: formInput, target: z.string().min(1).max(200).describe('Key (or id) of the field.'), property: propertyInput, expression: z.string().min(1).max(2000) }),
    annotations: readOnly
  }, async ({ form, target, property, expression }) => {
    const f = open(form);
    if (typeof f === 'string') return fail(f);
    const { rule, messages } = checkOnForm(f, target, property, expression);
    if (!rule) return fail(messages.join(' '));
    if (rule.status === 'stop') return text({ added: false, ...ruleOut(rule) }, true);
    return text({ added: true, ...ruleOut(rule), form: formText(applyRule(f, rule)) });
  });

  server.registerTool('lint_form', {
    title: 'Find the mistakes in a form',
    description: 'Checks a whole Form.js form: what makes Form.js refuse the file (used keys and ids, unknown types), broken FEEL rules and known traps (with a repaired rule), wrong limits, patterns, defaults and options. The worst first.',
    inputSchema: z.object({ form: formInput, extension: extensionInput }),
    annotations: readOnly
  }, async ({ form, extension }) => {
    const f = open(form);
    if (typeof f === 'string') return fail(f);
    const extended = extension ?? usesExtension(f);
    return text({ checkedFor: runsWith(extended), fields: f.fields.length, rules: rulesIn(f).length, ...findingsOut(lintForm(f, extended)), next: 'find_conflicts looks for rules that work against each other. A "fix" can be put in with add_rule.' });
  });

  server.registerTool('explain_form', {
    title: 'Why is a field hidden, locked or refused?',
    description: 'Runs the rules of a form with the given values and says why a field is hidden, read-only, disabled, required or refused: the rule, the values it read, and the smallest change that turns it around. Without target: why the form cannot be sent, and which fields are hidden or locked.',
    inputSchema: z.object({
      form: formInput, target: z.string().max(200).optional().describe('Key, id or label of the field or button.'),
      data: valuesInput.optional().describe('The values that are in the form now, by key. What is left out counts as empty or as its default.'),
      opened_with: valuesInput.optional().describe('The data the form was opened with, when that is known. A hidden field falls back to this value.'),
      context: valuesInput.optional().describe('Only with the extension: what the app hands to the rules (record.context.set).'),
      read_only: z.boolean().optional().describe('The whole form is read only.'), extension: extensionInput
    }),
    annotations: readOnly
  }, async ({ form, target, data, opened_with, context, read_only, extension }) => {
    const f = open(form);
    if (typeof f === 'string') return fail(f);
    const situation: Situation = { data, initial: opened_with, host: context, readOnly: read_only, extended: extension ?? usesExtension(f) };
    const state = stateOf(f, situation);
    const cannotSend = whyNotSent(f, situation, state);
    const base = { runsWith: runsWith(!!situation.extended), ...(data ? {} : { note: 'No values were given, so this is the empty form.' }) };
    if (target) {
      const field = findField(f, target);
      if (!field) return fail(`There is no field "${target.replace(/[<>]/g, '')}". Use list_fields to see the keys.`);
      const why = explainField(f, field.at, situation, undefined, state);
      return text({ ...base, field: why.field, key: why.key, state: why.state, why: why.lines, ...(why.changes.length ? { wouldChange: why.changes.map((c) => ({ to: c.what, when: c.when })) } : {}), ...(field.type === 'button' ? { cannotSend } : {}) });
    }
    const short = (p: 'hidden' | 'readonly' | 'disabled') => state.fields.filter((s) => s[p].length && (p === 'hidden' ? s.hidden.some((h) => h.at === s.field.at) : !s.hidden.length)).slice(0, 60).map((s) => ({ field: s.field.label, key: s.field.key ?? null, by: s[p].map((c) => c.expression ?? `switch "${c.key}"`) }));
    return text({ ...base, canBeSent: !cannotSend.length, cannotSend, hidden: short('hidden'), readOnly: short('readonly'), disabled: short('disabled'), next: 'Give target to see the values a rule read and what would change it.' });
  });

  server.registerTool('find_conflicts', {
    title: 'Find rules that work against each other',
    description: 'Tries the rules of a form in many situations and reports: fields nobody can ever see, rules that are never or always true, fields that are required and locked at the same time, Hide rules that wait for each other.',
    inputSchema: z.object({ form: formInput, extension: extensionInput }),
    annotations: readOnly
  }, async ({ form, extension }) => {
    const f = open(form);
    if (typeof f === 'string') return fail(f);
    const extended = extension ?? usesExtension(f);
    const c = findConflicts(f, { extended, ms: 15_000 });
    return text({ checkedFor: runsWith(extended), rulesTried: c.rules, situationsTried: c.situations, ...(c.skipped ? { fieldsLeftOut: c.skipped } : {}), ...findingsOut(c.findings), note: 'Values are taken from the options and from the rules themselves. "In all N cases tried" is not a proof for free text.' });
  });

  server.registerTool('make_tests', {
    title: 'Write test cases for the rules of a form',
    description: 'For each rule: a case where it applies, one where it does not, and for each field it reads the change that turns it. As a list, or as a test file for Vitest that opens the real form (format "vitest").',
    inputSchema: z.object({ form: formInput, target: z.string().max(200).optional().describe('Only the rules on this field.'), format: z.enum(['cases', 'vitest']).optional(), file: z.string().max(200).optional().describe('For "vitest": the path of the .form file as the test will read it.'), extension: extensionInput }),
    annotations: readOnly
  }, async ({ form, target, format, file, extension }) => {
    const f = open(form);
    if (typeof f === 'string') return fail(f);
    const field = target ? findField(f, target) : undefined;
    if (target && !field) return fail(`There is no field "${target.replace(/[<>]/g, '')}". Use list_fields to see the keys.`);
    const { tests, skipped } = makeTests(f, { extended: extension ?? usesExtension(f), ms: 15_000, only: field?.at });
    if (format === 'vitest') {
      const t = testFile(f, tests, file || 'my.form');
      return t.cases ? text(`${t.text}${t.left ? `\n// ${t.left} more cases need the Form Logics extension in the form and are not in this file.\n` : ''}`) : fail(tests.length ? 'All rules here need the Form Logics extension; plain Form.js cannot test them. Use format "cases".' : 'This form has no rule to test.');
    }
    return text({ tests: tests.slice(0, 150).map(({ at, id, ...t }) => t), ...(tests.length > 150 ? { more: tests.length - 150 } : {}), ...(skipped ? { fieldsLeftOut: skipped } : {}), note: '"data" is what the form is opened with.' });
  });

  server.registerTool('check_compatibility', {
    title: 'Does the form run in plain Form.js?',
    description: 'Lists every key, field type and rule of a form that only works with the Form Logics extension, what plain Form.js (for example in Camunda) does with it, and what can be used instead.',
    inputSchema: z.object({ form: formInput }),
    annotations: readOnly
  }, async ({ form }) => {
    const f = open(form);
    if (typeof f === 'string') return fail(f);
    const needs = needsOf(f);
    return text({ runsInPlainFormJs: !needs.length, needsExtension: needs.slice(0, 150).map(({ at, ...n }) => n), ...(needs.length > 150 ? { more: needs.length - 150 } : {}), checkedAgainst: 'Form.js 2.3.0' });
  });

  return server;
}
