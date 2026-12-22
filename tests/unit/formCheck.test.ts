// @vitest-environment jsdom
// The check of a whole form: its mistakes, conflicts, reasons and test cases. Where it says what Form.js does, the real form is asked.
import { options } from 'preact';
import { afterEach, describe, expect, it } from 'vitest';
import { Form } from '@bpmn-io/form-js-viewer';
import { viewerModules } from '../../src/formjs';
import { collectLogicRows } from '../../src/formjs/explain';
import { openForm, type OpenForm } from '../../src/assistant/formFile';
import { applyFix, checkForm, explainField, findConflicts, lintForm, makeTests, needsOf, testFile, usesExtension, whyNotSent } from '../../src/assistant/formCheck';
import { namesIn } from '../../src/assistant/formCases';
import { SAMPLES } from '../../src/samples';

(options as any).requestAnimationFrame = (run: () => void) => setTimeout(run, 0);
// the file field asks for it, jsdom has none
(globalThis as any).DataTransfer ??= class { items = { add() {} }; files = Object.assign(document.createElement('input'), { type: 'file' }).files; };
let form: any;
afterEach(() => { form?.destroy(); form = null; });
const open = (components: any[], more = {}): OpenForm => { const r = openForm(JSON.stringify({ type: 'default', components, ...more }), 'x.form'); if (!r.ok) throw new Error(r.why); return r.form; };
const start = async (schema: any, data: any = {}, extended = false) => {
  form = new Form({ container: document.createElement('div'), ...(extended ? { additionalModules: viewerModules } : {}) } as any);
  await form.importSchema(structuredClone(schema), structuredClone(data));
  await new Promise((r) => setTimeout(r, 10));
  return form;
};
const codes = (l: { code: string }[]) => l.map((x) => x.code);

const priority = { type: 'select', id: 'F_p', key: 'priority', label: 'Priority', values: [{ label: 'Low', value: 'low' }, { label: 'High', value: 'high' }, { label: 'Critical', value: 'critical' }] };
const urgent = { type: 'checkbox', id: 'F_u', key: 'urgent', label: 'Urgent' };
const phone = (more = {}) => ({ type: 'textfield', id: 'F_t', key: 'phone', label: 'Phone', ...more });
const send = { type: 'button', id: 'B', label: 'Send', action: 'submit' };

describe('mistakes', () => {
  it('names what Form.js refuses to open, in its words', async () => {
    const T = (id: string, key: string) => ({ type: 'textfield', id, key, label: id });
    const G = (id: string, path: string | undefined, components: any[]) => ({ type: 'group', id, label: id, ...(path === undefined ? {} : { path }), components });
    const L = (id: string, path: string, components: any[]) => ({ type: 'dynamiclist', id, label: id, path, isRepeating: true, components });
    const forms: any[][] = [
      [T('A', 'x'), T('B', 'x')], [T('A', 'x'), T('B', 'x.y')], [T('A', 'x.y'), T('B', 'x')], [T('A', 'x.y'), T('B', 'x.z')], [T('A', 'x'), T('A', 'y')],
      [G('G', 'g', [T('A', 'x')]), T('B', 'x')], [G('G', 'g', [T('A', 'x')]), T('B', 'g.x')], [G('G', 'g', [T('A', 'x')]), G('H', 'g', [T('B', 'y')])], [G('G', 'g', [T('A', 'x')]), T('B', 'g')],
      [T('B', 'g'), G('G', 'g', [T('A', 'x')])], [G('G', undefined, [T('A', 'x')]), T('B', 'x')], [L('L', 'l', [T('A', 'x')]), T('B', 'x')], [L('L', 'l', [T('A', 'x')]), T('B', 'l')],
      [L('L', 'l', [T('A', 'x')]), T('B', 'l.x')], [L('L', 'l', [T('A', 'x')]), L('M', 'l', [T('B', 'y')])], [L('L', 'l', [T('A', 'x'), T('B', 'x')])], [L('L', 'l', [L('M', 'm', [T('A', 'x')])]), T('B', 'm')],
      [L('L', 'l', [T('A', 'x')]), G('G', 'l', [T('B', 'y')])], [G('G', 'l', [T('B', 'y')]), L('L', 'l', [T('A', 'x')])], [{ type: 'signature', id: 'S', key: 's' }], [{ type: 'dropdown', id: 'S', key: 's' }]
    ];
    for (const components of forms) {
      const found = lintForm(open(components), false).filter((x) => x.kind === 'import');
      const error = await start({ type: 'default', components }).then(() => '', (e: Error) => e.message);
      form?.destroy(); form = null;
      expect([JSON.stringify(components), found.length > 0]).toEqual([JSON.stringify(components), error !== '']);
      if (error) expect(found.some((x) => x.message.includes(`"${error}"`))).toBe(true);
    }
  });

  it('finds limits, patterns, switches and options that cannot work', () => {
    const n = (more: any) => ({ type: 'number', id: 'N', key: 'n', label: 'N', ...more });
    const one = (c: any) => codes(lintForm(open([c]), false));
    expect(one(n({ validate: { min: '1O' } }))).toEqual(['limit-not-a-number']);
    expect(one(n({ validate: { min: 10, max: 5 } }))).toEqual(['limits-swapped']);
    expect(one(n({ validate: { min: '=a +', max: '=b' } }))).toEqual(['limit-rule']);
    expect(one(n({ increment: 'x' }))).toEqual(['limit-not-a-number']);
    expect(one(n({ defaultValue: 3, validate: { min: 5 } }))).toEqual(['default-refused']);
    expect(one(phone({ validate: { pattern: '[A-Z' } }))).toEqual(['pattern']);
    expect(one(phone({ validate: { pattern: '/^a$/i' } }))).toEqual(['pattern-slashes']);
    expect(one(phone({ disabled: '=x = 1' }))).toEqual(['rule-in-switch']);
    expect(one(phone({ readonly: 'no' }))).toEqual(['rule-in-switch']);
    expect(one(phone({ validate: { required: '=x = 1' } }))).toEqual(['rule-in-switch']);
    expect(one(phone({ conditional: { hide: 'x = 1' } }))).toEqual(['no-equals']);
    expect(one({ ...priority, values: [] })).toEqual(['no-options']);
    expect(one({ ...priority, valuesExpression: '=[1]' })).toEqual(['two-sources']);
    expect(one({ ...priority, defaultValue: 'High' })).toEqual(['default-no-option']);
    expect(one({ ...priority, values: [...priority.values, { label: 'Low again', value: 'low' }] })).toEqual(['same-option']);
    expect(one({ type: 'textfield', id: 'K', label: 'K' })).toEqual(['no-key']);
    expect(one(phone({ validate: { required: true, minLength: 2, pattern: '^\\d+$' } }))).toEqual([]);
  });

  it('what it says about switches and options is what the form does', async () => {
    const box = () => form._container.querySelector('input') as HTMLInputElement;
    await start({ type: 'default', components: [phone({ disabled: '=1 = 2' })] });
    expect(box().disabled).toBe(true);
    form.destroy();
    await start({ type: 'default', components: [phone({ readonly: 'no' })] });
    expect(box().readOnly).toBe(true);
    form.destroy();
    await start({ type: 'default', components: [phone({ validate: { required: '=1 = 2' } })] });
    expect(form.validate()).toEqual({ F_t: ['Field is required.'] });
    form.destroy();
    await start({ type: 'default', components: [phone({ conditional: { hide: '1 = 1' } })] });
    expect(box()).toBeTruthy();
    form.destroy();
    await start({ type: 'default', components: [{ ...priority, type: 'radio', valuesExpression: '=["other"]' }] });
    expect(form._container.querySelectorAll('input[type=radio]').length).toBe(3);
  });

  it('suggests a repaired rule and puts it in', () => {
    const f = open([priority, phone({ conditional: { hide: '=priority not in ("high")' } })]);
    const [x] = lintForm(f, false);
    expect([x.kind, x.where, x.fix]).toEqual(['rule', 'conditional.hide', '=not(priority in ("high"))']);
    expect(lintForm(applyFix(f, x), false)).toEqual([]);
  });

  it('repairs what it can, and the finding is gone after it', () => {
    const n = (more: any) => ({ type: 'number', id: 'N', key: 'n', label: 'N', ...more });
    const cases: [any, string, string[], any][] = [
      [n({ validate: { min: 10, max: 5 } }), 'limits-swapped', ['Swap them'], { validate: { min: 5, max: 10 } }],
      [phone({ validate: { minLength: 9, maxLength: 3 } }), 'limits-swapped', ['Swap them'], { validate: { minLength: 3, maxLength: 9 } }],
      [n({ validate: { min: '1O' } }), 'limit-not-a-number', ['Take min away'], { validate: undefined }],
      [phone({ validate: { pattern: '/^a$/i', required: true } }), 'pattern-slashes', ['Take the slashes away'], { validate: { pattern: '^a$', required: true } }],
      [phone({ disabled: '=priority = "low"' }), 'rule-in-switch', ['Run it as a Read only rule'], { disabled: undefined, readonly: '=priority = "low"' }],
      [phone({ readonly: 'priority = "low"' }), 'rule-in-switch', ['Add the "="', 'Take it away'], { readonly: '=priority = "low"' }],
      [phone({ conditional: { hide: 'priority = "low"' } }), 'no-equals', ['Add the "="', 'Take it away'], { conditional: { hide: '=priority = "low"' } }],
      [{ ...priority, id: 'O', key: 'o', valuesExpression: '=["low"]' }, 'two-sources', ['Keep values', 'Keep valuesExpression'], { valuesExpression: undefined }],
      [{ ...priority, id: 'O', key: 'o', values: [...priority.values, priority.values[0]] }, 'same-option', ['Keep the first of them'], { values: priority.values }],
      [{ ...priority, id: 'O', key: 'o', defaultValue: 'High' }, 'default-no-option', ['Take the default away'], { defaultValue: undefined }],
      [phone({ conditional: { hide: '=priority != "urgent"' } }), 'rule', ['Low', 'High', 'Critical'], { conditional: { hide: '=priority != "low"' } }],
      [{ ...phone(), id: 'F_p' }, 'same-id', ['Give it a new id'], { id: 'F_p_2' }]
    ];
    for (const [c, code, labels, after] of cases) {
      const f = open([priority, c]);
      const x = lintForm(f, false).find((y) => (code === 'rule' || code === 'same-id' ? y.repairs : y.code === code))!;
      expect([code, x?.repairs?.map((r) => r.label)]).toEqual([code, labels]);
      const next = applyFix(f, x, x.repairs![0]);
      const now = next.schema.components[1];
      expect([code, Object.fromEntries(Object.keys(after).map((k) => [k, now[k]]))]).toEqual([code, after]);
      expect([code, lintForm(next, false).filter((y) => y.message === x.message)]).toEqual([code, []]);
      // the opened form itself is not touched
      expect(f.schema.components[1]).toEqual(c);
    }
    const [swap] = lintForm(open([phone({ validate: { required: '=priority = "low"' } })]), true);
    expect(swap.repairs).toEqual([{ label: 'Run it as a Required rule', set: { 'validate.required': undefined, requiredExpression: '=priority = "low"' } }]);
  });

  it('says nothing about the sample forms that is not true', () => {
    for (const s of SAMPLES) {
      const c = checkForm(open((s.schema as any).components));
      expect([s.id, c.findings.filter((x) => x.level === 'error')]).toEqual([s.id, []]);
    }
  });
});

describe('conflicts', () => {
  const found = (components: any[], extended?: boolean) => findConflicts(open(components), { extended }).findings;
  it('a rule that is always or never true', () => {
    expect(codes(found([priority, phone({ conditional: { hide: '=priority != "urgent"' } })]))).toEqual(['always-hidden']);
    expect(codes(found([priority, phone({ conditional: { hide: '=priority = "low" and priority = "high"' } })]))).toEqual(['never-on']);
    expect(codes(found([phone({ conditional: { hide: '=true' } })]))).toEqual(['hidden-for-good']);
    expect(codes(found([priority, phone({ conditional: { hide: '=priority != "high"' }, requiredExpression: '=priority = "high"' })]))).toEqual(['always-on']);
    expect(codes(found([priority, phone({ conditional: { hide: '=priority = "high"' }, requiredExpression: '=priority = "high"' })]))).toEqual(['never-on', 'required-hidden']);
    expect(found([priority, phone({ conditional: { hide: '=priority != "high"' } })])).toEqual([]);
  });
  it('says nothing about a rule that only the process can answer', () => {
    expect(found([phone({ conditional: { hide: '=process_step != "review"' } })])).toEqual([]);
  });
  it('a field that must be filled in and cannot be', () => {
    const [x] = found([priority, phone({ readonly: '=priority = "high"', validate: { required: true } })]);
    expect(x.code).toBe('dead-end');
    expect(x.message).toContain('when Priority is High');
    expect(codes(found([phone({ readonly: true, validate: { required: true } })]))).toEqual(['dead-end']);
    // a field that is disabled in the file is not checked by Form.js
    expect(found([phone({ disabled: true, validate: { required: true } })])).toEqual([]);
  });
  it('rules that wait for each other', () => {
    const a = { ...urgent, conditional: { hide: '=priority = "low"' } };
    expect(codes(found([{ ...priority, conditional: { hide: '=urgent = false' } }, a]))).toEqual(['circle']);
    expect(codes(found([priority, a]))).toEqual([]);
    expect(codes(found([{ ...priority, conditional: { hide: '=priority = "low"' } }]))).toEqual(['hides-itself']);
    const inside = [{ type: 'group', id: 'G', label: 'Details', conditional: { hide: '=priority = "low"' }, components: [priority] }];
    expect(codes(found(inside))).toEqual(['hides-itself']);
  });
  it('two fields with one key share the answer of the extension', () => {
    const g = (id: string, more = {}) => ({ type: 'group', id, label: id, path: id.toLowerCase(), components: [{ ...phone(more), id: `F_${id}` }] });
    expect(codes(found([urgent, g('A'), g('B', { requiredExpression: '=urgent' })], true))).toContain('shared-key');
    expect(codes(found([urgent, g('A'), g('B')], true))).toEqual([]);
  });
});

describe('why', () => {
  const f = open([priority, { type: 'group', id: 'G', label: 'Details', conditional: { hide: '=not(priority in ("high", "critical"))' }, components: [phone({ validate: { required: true } }), urgent] }, send]);
  const at = (key: string) => f.fields.find((x) => x.key === key || x.label === key)!.at;
  it('names the rule, the values it read, and what would change it', () => {
    const w = explainField(f, at('phone'), { data: { priority: 'low' } });
    expect(w.state.hidden).toBe(true);
    expect(w.lines.join(' ')).toContain('The Hide rule of "Details", the group around it, is true: =not(priority in ("high", "critical")). Now Priority is Low ("low").');
    expect(w.changes).toEqual([{ what: 'shown', when: ['Priority is High', 'Priority is Critical'], turns: [{ say: 'Priority is High', data: { priority: 'high' } }, { say: 'Priority is Critical', data: { priority: 'critical' } }] }]);
  });
  it('says that a rule without an answer hides', () => {
    const g = open([{ type: 'number', id: 'N', key: 'amount', label: 'Amount' }, phone({ conditional: { hide: '=amount > 5' } })]);
    expect(explainField(g, '1', {}).lines[0]).toContain('has no answer (null)');
    expect(explainField(g, '1', { data: { amount: 9 } }).lines[0]).not.toContain('null');
    expect(explainField(g, '1', { data: { amount: 2 } }).state.hidden).toBe(false);
  });
  it('says why the form is not sent, and that the button is not what stops it', () => {
    const now = { data: { priority: 'high' } };
    expect(whyNotSent(f, now)).toEqual([{ field: 'Phone', key: 'phone', message: 'Field is required.' }]);
    expect(explainField(f, at('Send'), now).lines.join(' ')).toContain('it refuses the values after the click. Now it would refuse: Phone (Field is required).');
    expect(whyNotSent(f, { data: { priority: 'low' } })).toEqual([]);
    expect(explainField(f, at('Send'), {}).lines.join(' ')).toContain('A click sends the form');
  });
  it('knows a value that is left over from the opening', () => {
    const g = open([priority, { ...urgent, conditional: { hide: '=priority = "low"' } }, phone({ conditional: { hide: '=urgent' } })]);
    expect(explainField(g, '2', { initial: { urgent: true }, data: { priority: 'low' } }).lines[0]).toContain('Urgent is true, but is hidden itself, so the rule reads true');
    expect(explainField(g, '2', { data: { priority: 'low', urgent: true } }).state.hidden).toBe(false);
  });
  it('explains the rules of the extension with it, and leaves them out without it', () => {
    const g = open([priority, phone({ disabledExpression: '=priority = "low"' })]);
    expect(explainField(g, '1', { data: { priority: 'low' }, extended: true }).lines[0]).toContain('Phone is disabled. Its Disabled rule is true');
    expect(explainField(g, '1', { data: { priority: 'low' } }).state.disabled).toBe(false);
  });
});

describe('test cases', () => {
  it('reads the names of a rule and what they are compared with', () => {
    const n = (rule: string, known: string[] = []) => Object.fromEntries(namesIn(rule, known));
    expect(n('=count(a) = 0 and not(contains(b.c, "x"))')).toEqual({ a: [0], 'b.c': ['x'] });
    expect(n('=some x in list satisfies x in ["a", "b"]')).toEqual({ list: ['a', 'b'] });
    expect(n('=d < date("2026-01-01") or now() > e')).toEqual({ d: ['2026-01-01'], e: [] });
  });
  it('come true in the running form, on every sample', async () => {
    let checked = 0;
    for (const s of SAMPLES) {
      const f = open((s.schema as any).components);
      for (const t of makeTests(f).tests) {
        if (t.host) continue;
        await start(s.schema, t.data, true);
        const there = form.get('formFieldInstanceRegistry').getAll().some((x: any) => x.id === t.id);
        const rows = collectLogicRows((n) => form.get(n, false), { all: true });
        const is = (p: string) => !!rows.find((r) => r.id === (t.field) && r.property === p)?.effective;
        const [property, want] = Object.entries(t.expect)[0];
        // Form.js runs "readonly" itself, so the mark on the field counts too
        const mark = form._container.querySelector(`[id$="-${t.id}"]`)?.closest('.fjs-form-field')?.matches('.fjs-readonly');
        const got = property === 'hidden' ? !there || is('hidden') : is(property) || (property === 'readonly' && !!mark);
        expect([s.id, t.name, got]).toEqual([s.id, t.name, want]);
        checked++;
        form.destroy(); form = null;
      }
    }
    expect(checked).toBeGreaterThan(30);
  }, 30_000);
  it('has for a rule with two conditions a case for each of them', () => {
    const { tests } = makeTests(open([priority, urgent, phone({ conditional: { hide: '=not(priority = "high" and urgent)' } })]));
    expect(tests.map((t) => t.name)).toEqual(['Phone is hidden when Priority is empty and Urgent is not checked', 'Phone is shown when Priority is High and Urgent is checked', 'Phone is hidden when Priority is empty and Urgent is checked', 'Phone is hidden when Priority is High and Urgent is not checked']);
    const file = testFile(open([priority, urgent, phone()]), tests, 'my.form');
    expect(file.left).toBe(0);
    expect(file.text).toContain('["Phone is shown when Priority is High and Urgent is checked",{"priority":"high","urgent":true},"F_t",{"shown":true}]');
  });
});

describe('plain Form.js or the extension', () => {
  it('lists what needs the extension, and nothing for a plain form', () => {
    const plain = open([priority, phone({ conditional: { hide: '=priority = "low"' }, readonly: '=priority = "high"' })]);
    expect([needsOf(plain), usesExtension(plain)]).toEqual([[], false]);
    const more = open([priority, phone({ requiredExpression: '=priority = "low"', conditional: { hide: '=record_status = "closed"' } }), { type: 'dropdown', id: 'D', key: 'd', label: 'D' }]);
    expect(needsOf(more).map((n) => n.schemaKey)).toEqual(['requiredExpression', 'conditional.hide', 'type']);
    expect(usesExtension(more)).toBe(true);
  });
});

describe('files that are damaged', () => {
  it('are checked without a crash, whatever is in them', () => {
    let s = 7;
    const r = (n: number) => { s = (s * 1103515245 + 12345) % 2147483648; return s % n; };
    const odd = [null, 0, '', '=', '==x', 'x', '=a.b[1]', '=some x in', [], {}, [null], true, -1, '=if a then', '="' + 'y'.repeat(50) + '"', { hide: null }, { hide: 5 }, { hide: '=a' }, { required: '=a', min: {}, pattern: '(' }, ['a', { value: null }, { label: 'x' }]];
    const types = ['textfield', 'number', 'select', 'checklist', 'group', 'dynamiclist', 'button', 'expression', 'datetime', 'nothing', '', null, 5, 'dropdown', 'filepicker'];
    const keys = ['key', 'id', 'label', 'conditional', 'validate', 'values', 'valuesExpression', 'valuesKey', 'defaultValue', 'readonly', 'disabled', 'requiredExpression', 'feelExpression', 'expression', 'path', 'layout', 'subtype', 'dropdown_config', 'validation_rules'];
    const make = (deep: number): any => { const c: any = { type: types[r(types.length)], key: ['a', 'b', 'c', 'a.b'][r(4)] }; for (let i = r(6); i > 0; i--) c[keys[r(keys.length)]] = odd[r(odd.length)]; if (deep && r(3) === 0) c.components = r(6) ? [make(deep - 1), make(deep - 1)] : odd[r(odd.length)]; return r(25) ? c : odd[r(odd.length)]; };
    let opened = 0;
    for (let i = 0; i < 400; i++) {
      const file = JSON.stringify({ type: 'default', components: Array.from({ length: 1 + r(6) }, () => make(2)) });
      const o = openForm(file, 'x.form');
      if (!o.ok) continue;
      opened++;
      try {
        const c = checkForm(o.form, { ms: 200 });
        expect(c.findings.every((x) => x.message && !/undefined|\[object/.test(x.message))).toBe(true);
        c.findings.filter((x) => x.fix).forEach((x) => applyFix(o.form, x));
        c.findings.forEach((x) => x.repairs?.forEach((r) => applyFix(o.form, x, r)));
        testFile(o.form, makeTests(o.form, { ms: 200 }).tests);
        needsOf(o.form);
        for (const f of o.form.fields) explainField(o.form, f.at, { data: { a: odd[r(odd.length)], b: 'x' }, extended: r(2) === 0 });
      } catch (e: any) { throw new Error(`${e.stack.split('\n').slice(0, 4).join(' | ')}\n${file}`); }
    }
    expect(opened).toBeGreaterThan(200);
  }, 40_000);
});
