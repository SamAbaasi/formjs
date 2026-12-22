// @vitest-environment jsdom
// stateOf says without a browser what the running form does. Here the two are compared, on invented forms and values.
import { afterEach, describe, expect, it } from 'vitest';
import { options } from 'preact';
import { Form } from '@bpmn-io/form-js-viewer';
import { viewerModules } from '../../src/formjs';
import { openForm } from '../../src/assistant/formFile';
import { isHidden, stateOf } from '../../src/assistant/formState';

// effects run at once instead of after the next picture on the screen
(options as any).requestAnimationFrame = (run: () => void) => setTimeout(run, 0);

let form: any;
let host: HTMLElement | null = null;
afterEach(() => { form?.destroy(); host?.remove(); form = null; host = null; });
const tick = (ms = 8) => new Promise((r) => setTimeout(r, ms));

/** The same numbers for the same seed. */
function dice(seed: number) {
  let a = seed * 2654435761 >>> 0;
  const next = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const to = (n: number) => Math.floor(next() * n);
  return { to, pick: <T,>(l: readonly T[]) => l[to(l.length)], chance: (p: number) => next() < p };
}
const OPTIONS = ['a', 'b', 'c'].map((v) => ({ label: v.toUpperCase(), value: v }));
const CHECKS: Record<string, any[]> = {
  textfield: [{ required: true }, { minLength: 2 }, { maxLength: 3 }, { pattern: '^[a-c]+$' }, { validationType: 'email' }, { minLength: '=n1' }],
  number: [{ required: true }, { min: 2, max: 6 }, { min: '=n1' }, { max: '1O' }, { max: 0.3 }],
  select: [{ required: true }], checklist: [{ required: true }], checkbox: [{ required: true }], datetime: [{ required: true }]
};
/** An invented form: groups with and without a path, a list, rules that read each other. */
function invent(seed: number, extended: boolean) {
  const d = dice(seed);
  const KEYS = { textfield: ['t1', 't2', 't3'], number: ['n1', 'n2'], select: ['s1', 's2'], checkbox: ['c1'], checklist: ['l1'], datetime: ['d1'] } as Record<string, string[]>;
  const type = (k: string) => Object.keys(KEYS).find((t) => KEYS[t].includes(k))!;
  const term = (name: string, t: string): string => ({
    textfield: d.pick([`${name} = "a"`, `${name} != "ab"`, `contains(${name}, "b")`, `${name} = null`]), number: d.pick([`${name} > 3`, `${name} != null and ${name} < 5`, `not(${name} >= 2)`]),
    select: d.pick([`${name} = "a"`, `${name} in ("a", "b")`, `${name} != "c"`]), checkbox: name, checklist: `list contains(${name}, "a")`, datetime: `date and time(${name}) < date and time("2026-01-01T00:00:00Z")`
  } as Record<string, string>)[t];
  const all = Object.values(KEYS).flat();
  const rule = (names: [string, string][]) => { const one = () => term(...d.pick(names)); return `=${d.chance(0.4) ? `${one()} ${d.pick(['and', 'or'])} ${one()}` : one()}`; };
  const outer = all.map((k) => [k, type(k)] as [string, string]);
  const dress = (c: any, names: [string, string][], row = false) => {
    if (d.chance(0.45)) c.conditional = { hide: rule(names) };
    if (d.chance(0.5) && CHECKS[c.type]) c.validate = { ...d.pick(CHECKS[c.type]) };
    if (d.chance(0.12)) c.disabled = true;
    if (d.chance(0.12)) c.readonly = d.chance(0.5) ? true : rule(names);
    if (c.type === 'number' && d.chance(0.3)) Object.assign(c, d.pick([{ decimalDigits: 0 }, { increment: '0.1' }, { decimalDigits: 1, increment: 0.5 }]));
    if (extended && !row && d.chance(0.35)) c[d.pick(['requiredExpression', 'disabledExpression', 'readonlyExpression'])] = rule(names);
    return c;
  };
  const make = (key: string, id = `F_${key}`) => ({ type: type(key), id, key, label: key, ...(['select', 'checklist'].includes(type(key)) ? { values: OPTIONS } : {}), ...(type(key) === 'datetime' ? { subtype: 'datetime', dateLabel: key, timeSerializingFormat: 'utc_normalized' } : {}), ...(d.chance(0.15) && type(key) === 'textfield' ? { defaultValue: 'ab' } : {}) });
  const components: any[] = [];
  const group: any = { type: 'group', id: 'G1', label: 'Group', ...(d.chance(0.3) ? { path: 'g' } : {}), components: [] };
  for (const k of all) (d.chance(0.25) && !group.path ? group.components : components).push(dress(make(k), outer));
  if (group.path) group.components.push(dress({ ...make('t1', 'F_g_t1') }, outer), dress({ ...make('n1', 'F_g_n1') }, outer));
  if (d.chance(0.6)) group.conditional = { hide: rule(outer) };
  components.splice(d.to(components.length), 0, group);
  const mine: [string, string][] = [['this.t9', 'textfield'], ['this.n9', 'number'], ['parent.s1', 'select'], ['s2', 'select']];
  components.push({ type: 'dynamiclist', id: 'L1', path: 'rows', label: 'Rows', isRepeating: true, ...(d.chance(0.25) ? { conditional: { hide: rule(outer) } } : {}),
    components: [dress({ type: 'textfield', id: 'F_t9', key: 't9', label: 't9' }, mine, true), dress({ type: 'number', id: 'F_n9', key: 'n9', label: 'n9' }, mine, true)] });
  if (d.chance(0.5)) components.push({ type: 'expression', id: 'X1', key: 'x1', expression: d.pick(['=n1 + n2', '=if s1 = "a" then t1 else t2', '=count(l1)']), computeOn: 'change' });
  if (d.chance(0.3)) components.push({ type: 'textfield', id: 'F_after', key: 'after', label: 'after', conditional: { hide: '=x1 > 3' } });
  const VALUES: Record<string, unknown[]> = { textfield: ['', 'a', 'ab', 'xyzz', 'a@b.co'], number: [null, 0, 1, 4, 7, 2.25, 0.3], select: ['a', 'b', 'c', null], checkbox: [true, false], checklist: [[], ['a'], ['b', 'c']], datetime: [null, '2025-05-05T10:00Z', '2027-05-05T10:00Z'] };
  const values = (part: number) => Object.fromEntries(all.filter(() => d.chance(part)).map((k) => [k, d.pick(VALUES[type(k)])]));
  const rows = Array.from({ length: d.to(3) }, () => ({ t9: d.pick(VALUES.textfield), n9: d.pick(VALUES.number) }));
  return { schema: { type: 'default', id: 'Form_1', components }, initial: { ...values(0.4), ...(d.chance(0.7) ? { rows } : {}) } as Record<string, unknown>, typed: { ...values(0.5), d1: undefined } as Record<string, unknown> };
}

const words = (path: (string | number)[]) => path.join('.');
async function compare(seed: number, extended: boolean) {
  const { schema, initial, typed } = invent(seed, extended);
  host = document.createElement('div');
  document.body.append(host);
  form = new Form({ container: host, ...(extended ? { additionalModules: viewerModules } : {}) } as any);
  await form.importSchema(structuredClone(schema), structuredClone(initial));
  await tick();
  const registry = form.get('formFieldInstanceRegistry');
  // type the values into the fields, all at once, as far as they are there
  delete typed.d1; // a date is only taken over from the data the form is opened with
  form.get('eventBus').fire('field.updated', {}); // computed fields may run again
  form._setState({ data: { ...form._getState().data, ...structuredClone(typed) } });
  await tick(20);
  const opened = openForm(JSON.stringify(schema), 'x.form');
  if (!opened.ok) throw new Error(opened.why);
  const mine = stateOf(opened.form, { initial, data: typed, extended });
  const errors: Record<string, unknown> = {};
  const id = (at: string) => at.split('.').reduce((c: any, i) => c.components[Number(i)], schema as any).id as string;
  for (const s of mine.fields) if (s.errors.length) errors[words([id(s.field.at), ...s.row])] = s.errors;
  const flat: Record<string, unknown> = {};
  const spread = (o: any, at: string[]) => { if (Array.isArray(o) && o.every((x) => typeof x === 'string')) { if (o.length) flat[at.join('.')] = o; } else for (const [k, v] of Object.entries(o)) spread(v, [...at, k]); };
  spread(form.validate(), []);
  const there = registry.getAll().filter((x: any) => x.id !== 'Form_1').map((x: any) => words([x.id, ...Object.values(x.indexes || {}) as number[]])).sort();
  const inPlace = mine.fields.filter((s) => s.hidden.every((h) => h.extension && h.on === s.field.at)).map((s) => words([id(s.field.at), ...s.row])).sort();
  const out: Record<string, [unknown, unknown]> = { fields: [inPlace, there], errors: [errors, flat], data: [mine.data, form._getState().data], submitted: [mine.submitted, form._getSubmitData()] };
  // the marks Form.js draws a locked field with
  const drawn = mine.fields.filter((s) => s.field.key && s.field.type !== 'expression' && !s.row.length && !isHidden(s));
  const box = (s: (typeof mine.fields)[number]) => host!.querySelector(`[id*="-${id(s.field.at)}"]`)?.closest('.fjs-form-field');
  // a field that is both is drawn as one of them
  out.locks = [drawn.map((s) => [s.field.name, s.readonly.length > 0 || s.disabled.length > 0]), drawn.map((s) => [s.field.name, !!box(s)?.matches('.fjs-readonly, .fjs-disabled')])];
  const tidy = (v: unknown) => JSON.parse(JSON.stringify(v));
  const wrong = Object.fromEntries(Object.entries(out).flatMap(([what, [a, b]]) => {
    const [x, y] = [tidy(a), tidy(b)];
    const parts = [...new Set([...Object.keys(x), ...Object.keys(y)])].filter((k) => { try { expect(x[k]).toEqual(y[k]); return false; } catch { return true; } });
    return parts.length ? [[what, parts.map((k) => `${k}: said ${JSON.stringify(x[k])}, is ${JSON.stringify(y[k])}`)]] : [];
  }));
  form.destroy(); host.remove(); form = null; host = null;
  return wrong;
}

// STATE_SEEDS=300 STATE_FROM=1000 for a longer run
const env = (globalThis as any).process.env;
const SEEDS = Number(env.STATE_SEEDS || 60);
const FROM = Number(env.STATE_FROM || 1);
describe('stateOf agrees with the running form', () => {
  for (const extended of [false, true]) {
    it(`${SEEDS} invented forms, ${extended ? 'with the extension' : 'plain Form.js'}`, async () => {
      const bad: unknown[] = [];
      for (let seed = FROM; seed < FROM + SEEDS; seed++) {
        const wrong = await compare(seed, extended);
        if (Object.keys(wrong).length) bad.push({ seed, wrong });
      }
      expect(bad.length ? `${bad.length} forms: ${bad.map((b: any) => `${b.seed}:${Object.keys(b.wrong)}`).join(' ')}\n${JSON.stringify(bad.slice(0, 3)).slice(0, 1800)}` : '').toBe('');
    }, 60_000);
  }
});
