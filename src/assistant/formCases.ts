/**
 * Situations for the rules of a form: which values are worth trying for the fields a rule reads, and what the form
 * does with them (formState.ts). Used to say why a field is hidden and what would change it, to find rules that
 * work against each other, and to write test cases.
 */
import type { SyntaxNode } from '@lezer/common';
import { parseExpression } from 'feelin';
import { KNOWN_NAMES } from '../formjs/tools';
import { RECORD_KEYS } from '../formjs/feel/context';
import { stripEquals } from '../formjs/feel/engine';
import { componentAt, fieldAt, nameIn, sourcesFor, type FormField, type OpenForm } from './formFile';
import { holdsValue, isRule, stateOf, type Cause, type FieldState, type Situation } from './formState';

/** The rules that decide about a field, in the words of the page. */
export const RULES: { key: string; property: 'hidden' | 'readonly' | 'disabled' | 'required'; words: string; extension: boolean }[] = [
  { key: 'conditional.hide', property: 'hidden', words: 'Hide', extension: false },
  { key: 'readonly', property: 'readonly', words: 'Read only', extension: false },
  { key: 'readonlyExpression', property: 'readonly', words: 'Read only', extension: true },
  { key: 'disabledExpression', property: 'disabled', words: 'Disabled', extension: true },
  { key: 'requiredExpression', property: 'required', words: 'Required', extension: true }
];
export type Property = (typeof RULES)[number]['property'];
export const ruleAt = (c: any, key: string): string | null => {
  const v = key.split('.').reduce((o, k) => o?.[k], c);
  if (typeof v !== 'string' || !v.trim()) return null;
  return isRule(v.trim()) ? v.trim() : key.endsWith('Expression') ? `=${v.trim()}` : null;
};

// ---------- what a rule reads ----------

/** Every name a rule reads, with the fixed values it is compared with. */
export function namesIn(rule: string, known: string[]): Map<string, unknown[]> {
  const src = stripEquals(rule);
  const out = new Map<string, unknown[]>();
  const alias = new Map<string, string>();
  const text = (n: SyntaxNode) => src.slice(n.from, n.to);
  const kids = (n: SyntaxNode) => { const l: SyntaxNode[] = []; for (let c = n.firstChild; c; c = c.nextSibling) l.push(c); return l; };
  const add = (name: string, values: unknown[]) => { const n = alias.get(name) || name; out.set(n, [...new Set([...(out.get(n) || []), ...values])]); };
  const names = (n: SyntaxNode): string[] => (n.name === 'VariableName' || n.name === 'PathExpression' ? [text(n)] : ['CompareOp', 'Interval'].includes(n.name) ? [] : (n.name === 'FunctionInvocation' ? kids(n).slice(1) : kids(n)).flatMap(names)); // not the name of the function
  const fixed = (n: SyntaxNode): unknown[] => {
    if (n.name === 'StringLiteral') { try { return [JSON.parse(text(n))]; } catch { return [text(n).slice(1, -1)]; } }
    if (n.name === 'NumericLiteral') return [Number(text(n))];
    if (n.name === 'BooleanLiteral') return [text(n) === 'true'];
    return n.name === 'VariableName' ? [] : kids(n).flatMap(fixed);
  };
  const visit = (n: SyntaxNode) => {
    const k = kids(n);
    if (n.name === 'InExpression') {
      const [name, , list] = k;
      if (name && list) { alias.set(text(name), names(list)[0] || text(list)); visit(list); }
      return;
    }
    if (n.name === 'Comparison' || n.name === 'FunctionInvocation') {
      const parts = n.name === 'Comparison' ? k : kids(k.find((x) => x.name === 'PositionalParameters') || n);
      const values = parts.flatMap(fixed);
      for (const p of parts) if (['VariableName', 'PathExpression'].includes(p.name) || n.name === 'Comparison') for (const name of names(p)) if (!(n.name === 'FunctionInvocation' && p === k[0])) add(name, values);
    }
    if (n.name === 'VariableName' || n.name === 'PathExpression') {
      const called = n.parent?.name === 'FunctionInvocation' && n.parent.firstChild?.from === n.from && n.parent.firstChild.to === n.to;
      if (!called) add(text(n), []);
      if (n.name === 'PathExpression') return;
    }
    k.forEach(visit);
  };
  visit(parseExpression(src, Object.fromEntries([...known, ...KNOWN_NAMES].map((x) => [x.split('.')[0], null]))).topNode);
  for (const a of alias.keys()) out.delete(a);
  return out;
}

/** The fields and the outside names that decide about a field: its rules, those of its groups, and of the fields they read. */
export interface Closure { fields: Map<string, unknown[]>; outside: Map<string, unknown[]>; rules: { at: string; key: string; expression: string }[] }
export function closureOf(form: OpenForm, at: string, extended: boolean, keys?: string[]): Closure {
  const out: Closure = { fields: new Map(), outside: new Map(), rules: [] };
  const done = new Set<string>();
  const add = (map: Map<string, unknown[]>, name: string, values: unknown[]) => map.set(name, [...new Set([...(map.get(name) || []), ...values])]);
  const read = (holder: FormField, key: string, expression: string) => {
    if (done.has(`${holder.at} ${key}`)) return;
    done.add(`${holder.at} ${key}`);
    out.rules.push({ at: holder.at, key, expression });
    // itself, and what is in it: a rule may read those too, and then wait for itself
    const inside = form.fields.filter((x) => x.key && x.parents.includes(holder.at) && x.scope.join() === holder.scope.join());
    const from = [...sourcesFor(form, holder), ...(holder.key ? [holder] : []), ...inside].map((f) => ({ f, name: nameIn(f, holder)! })).filter((x) => x.name);
    for (const [name, values] of namesIn(expression, from.map((x) => x.name))) {
      const hit = from.find((x) => x.name === name) || from.find((x) => name.startsWith(`${x.name}.`)) || from.find((x) => `_${name}` === `_${x.name}`);
      if (hit) { add(out.fields, hit.f.at, values); visit(hit.f, false); } else if (!/^(this|parent|i|_this_|_parent_|_i_|item|now|today)\b/.test(name)) add(out.outside, name, values);
    }
  };
  const visit = (f: FormField, first: boolean) => {
    for (const p of [f.at, ...f.parents]) {
      const holder = fieldAt(form, p)!;
      const c = componentAt(form.schema, p);
      for (const r of RULES) {
        if ((r.extension && !extended) || (keys && first && p === f.at && !keys.includes(r.key))) continue;
        if (!(r.key === 'conditional.hide' || (first && p === f.at))) continue;
        const e = ruleAt(c, r.key);
        if (e) read(holder, r.key, e);
      }
      if (first && p === f.at && !keys) for (const k of ['min', 'max', 'minLength', 'maxLength']) if (isRule(c.validate?.[k])) read(holder, `validate.${k}`, c.validate[k]);
      if (p === f.at && c.type === 'expression' && isRule(c.expression)) read(holder, 'expression', c.expression);
    }
  };
  visit(fieldAt(form, at)!, true);
  return out;
}

// ---------- values to try ----------

export interface Try { value: unknown; say: string; empty?: boolean }
export interface Source { at?: string; name: string; label: string; /** where the value goes, in the data or in what the app hands in */ path: (string | number)[]; into: 'data' | 'host'; values: Try[]; /** these are all values it can have */ closed: boolean }

const day = (n: number, base = Date.now()) => new Date(base + n * 86400000).toISOString();
const asDate = (isoText: string, subtype?: string) => (subtype === 'date' ? isoText.slice(0, 10) : subtype === 'time' ? isoText.slice(11, 16) : `${isoText.slice(0, 16)}Z`);

function triesFor(f: FormField, c: any, fixed: unknown[]): { values: Try[]; closed: boolean } {
  const say = (v: unknown) => `${f.label} is ${f.options?.find((o) => o.value === v)?.label ?? String(v)}`;
  const empty: Try = { value: f.many ? [] : f.type === 'textfield' || f.type === 'textarea' ? '' : null, say: `${f.label} is empty`, empty: true };
  const one = (value: unknown): Try => ({ value, say: say(value) });
  if (f.type === 'checkbox') return { values: [{ value: false, say: `${f.label} is not checked`, empty: true }, { value: true, say: `${f.label} is checked` }], closed: true };
  if (f.many) {
    const all = (f.options?.map((o) => o.value) || fixed).slice(0, 12);
    const words = (l: unknown[]) => l.map((v) => f.options?.find((o) => o.value === v)?.label ?? String(v)).join(', ');
    return { values: [empty, ...all.map((v) => ({ value: [v], say: `${f.label}: ${words([v])}` })), ...(all.length > 1 ? [{ value: all, say: `${f.label}: ${words(all)}` }] : [])], closed: false };
  }
  if (f.options?.length) return { values: [empty, ...f.options.slice(0, 40).map((o) => one(o.value))], closed: f.options.length <= 40 };
  if (f.type === 'number') {
    const step = Number(c.increment) > 0 ? Number(c.increment) : 1;
    const numbers = [...new Set(fixed.filter((v) => typeof v === 'number' || (typeof v === 'string' && v !== '' && !Number.isNaN(Number(v)))).map(Number))].slice(0, 6);
    const tidy = (n: number) => Number(n.toFixed(10));
    return { values: [empty, ...[...new Set(numbers.length ? numbers.flatMap((n) => [tidy(n - step), n, tidy(n + step)]) : [1, 5])].sort((a, b) => a - b).map(one)], closed: numbers.length > 0 };
  }
  if (f.type === 'datetime') {
    if (f.subtype === 'time') return { values: [empty, one('08:00'), one('18:00')], closed: false };
    const given = fixed.filter((v): v is string => typeof v === 'string' && !Number.isNaN(Date.parse(v))).slice(0, 3);
    const near = given.flatMap((g) => [-1, 0, 1].map((n) => asDate(day(n, Date.parse(g)), f.subtype))).map(one);
    return { values: [empty, { value: asDate(day(-2), f.subtype), say: `${f.label} is in the past` }, { value: asDate(day(2), f.subtype), say: `${f.label} is in the future` }, ...near], closed: false };
  }
  const texts = fixed.filter((v): v is string => typeof v === 'string' && v !== '').slice(0, 12);
  return { values: [empty, ...texts.map(one), { value: 'something else', say: `${f.label} is something else` }], closed: texts.length > 0 };
}

/** What can be put in for a field, in the first row when it is in a list. */
export function sourcesOf(form: OpenForm, c: Closure, extended: boolean): Source[] {
  const out: Source[] = [];
  for (const [at, fixed] of c.fields) {
    const f = fieldAt(form, at)!;
    const component = componentAt(form.schema, at);
    if (!holdsValue(component) || component.type === 'expression') continue;
    out.push({ at, name: f.name, label: f.label, path: pathOf(form, f), into: 'data', ...triesFor(f, component, fixed) });
  }
  const all = c.rules.map((r) => r.expression).join('\n');
  for (const [name, fixed] of c.outside) {
    const list = new RegExp(`(\\bin\\s+|\\b(?:list contains|count)\\(\\s*)${name.replace(/\./g, '\\.')}(?![\\w.])`).test(all);
    const own = extended && ((RECORD_KEYS as readonly string[]).includes(name) || /^record(_info)?\./.test(name));
    const flags = fixed.some((v) => typeof v === 'boolean') || !fixed.length;
    const some: Try[] = [{ value: null, say: `${name} is not given`, empty: true }, ...fixed.map((value) => ({ value, say: `${name} is ${String(value)}` })), ...(flags ? [true, false].filter((v) => !fixed.includes(v)).map((value) => ({ value, say: `${name} is ${value}` })) : [{ value: 'something else', say: `${name} is something else` }])];
    const values = some.map((t) => (list && !t.empty ? { ...t, value: [t.value] } : t));
    out.push({ name, label: name, path: name.replace(/^record(_info)?\./, '').split('.'), into: own ? 'host' : 'data', values, closed: false });
  }
  return out;
}

/** Where the value of a field is, with 0 for the first row of a list. */
export function pathOf(form: OpenForm, f: FormField): (string | number)[] {
  const out: (string | number)[] = [];
  const steps = f.at.split('.');
  let c = form.schema;
  steps.forEach((n, i) => {
    c = c.components[Number(n)];
    const part = i === steps.length - 1 && c.key ? c.key : typeof c.path === 'string' ? c.path : '';
    if (part) out.push(...part.split('.'));
    if (i < steps.length - 1 && c.type === 'dynamiclist' && c.isRepeating !== false) out.push(0);
  });
  return out;
}

export function put(o: any, path: (string | number)[], value: unknown) {
  path.forEach((k, i) => { if (i === path.length - 1) o[k] = value; else { o[k] ??= typeof path[i + 1] === 'number' ? [] : {}; o = o[k]; } });
}

// ---------- run them ----------

/** The form with only the components that decide about a field: everything keeps its place. */
export function onlyWith(form: OpenForm, places: Iterable<string>): OpenForm {
  const keep = new Set<string>();
  for (const at of places) { const steps = at.split('.'); steps.forEach((_, i) => keep.add(steps.slice(0, i + 1).join('.'))); }
  const walk = (list: any[], at: string): any[] => list.map((c, i) => {
    const here = at ? `${at}.${i}` : String(i);
    if (!keep.has(here)) return null;
    return Array.isArray(c.components) ? { ...c, components: walk(c.components, here) } : c;
  });
  return { ...form, schema: { ...form.schema, components: walk(form.schema.components, '') }, fields: form.fields.filter((f) => keep.has(f.at)) };
}

export interface Case { say: string[]; data: Record<string, unknown>; host: Record<string, unknown>; /** how far it is from an empty form that a person can fill in: fewer values first, and none in hidden fields */ cost: number; state: FieldState; picks: number[] }
export interface Explored { /** the simplest first */ cases: Case[]; /** every combination of every value there is was tried */ all: boolean; sources: Source[]; closure: Closure }

/** Picks for the sources: all combinations when that is little enough, otherwise single changes, pairs and a spread of the rest. */
function combinations(sizes: number[], most: number): { picks: number[][]; all: boolean } {
  const total = sizes.reduce((n, s) => n * s, 1);
  if (total <= most) {
    let picks: number[][] = [[]];
    for (const s of sizes) picks = picks.flatMap((p) => Array.from({ length: s }, (_, i) => [...p, i]));
    return { picks, all: true };
  }
  const seen = new Set<string>();
  const picks: number[][] = [];
  const add = (p: number[]) => { const id = p.join(); if (!seen.has(id) && picks.length < most) { seen.add(id); picks.push(p); } };
  const base = sizes.map(() => 0);
  add(base);
  sizes.forEach((s, a) => { for (let i = 1; i < s; i++) add(base.map((v, k) => (k === a ? i : v))); });
  let x = 7;
  const next = (n: number) => { x = (x * 48271) % 2147483647; return x % n; };
  for (let n = 0; n < most * 2 && picks.length < most * 0.7; n++) add(sizes.map((s) => next(s)));
  for (let a = 0; a < sizes.length; a++) for (let b = a + 1; b < sizes.length; b++) for (let i = 1; i < sizes[a]; i++) for (let j = 1; j < sizes[b]; j++) add(base.map((v, k) => (k === a ? i : k === b ? j : v)));
  return { picks, all: false };
}

export interface ExploreOptions { extended?: boolean; most?: number; keys?: string[] }
/**
 * What happens to the field at `at` in the situations worth trying. The values are there when the form opens, so a
 * field nobody sees can have one too: often the process gives it.
 */
export function explore(form: OpenForm, at: string, { extended = false, most = 240, keys }: ExploreOptions = {}): Explored {
  const closure = closureOf(form, at, extended, keys);
  const sources = sourcesOf(form, closure, extended);
  const small = onlyWith(form, [at, ...closure.fields.keys(), ...closure.rules.map((r) => r.at)]);
  const { picks, all } = combinations(sources.map((s) => s.values.length), most);
  const cases = picks.map((p): Case => {
    const data = {}, host = {};
    p.forEach((v, i) => put(sources[i].into === 'host' ? host : data, sources[i].path, structuredClone(sources[i].values[v].value)));
    const all = stateOf(small, { initial: data, host, extended }).fields.filter((s) => s.row.every((r) => r === 0));
    const given = sources.filter((s, i) => !s.values[p[i]].empty);
    const unseen = given.filter((s) => s.at && all.find((x) => x.field.at === s.at)?.hidden.length).length;
    return { say: p.map((v, i) => sources[i].values[v].say), data, host, cost: given.length + unseen * 10, state: all.find((s) => s.field.at === at)!, picks: p };
  }).filter((c) => c.state).sort((a, b) => a.cost - b.cost);
  return { cases, all: all && sources.every((s) => s.closed), sources, closure };
}

/** The answer of one rule in a case: on, off, or null when its field is hidden anyway. */
export function answerOf(c: Case, key: string, at: string): boolean | null {
  const rule = RULES.find((r) => r.key === key)!;
  const own = (h: Cause) => h.key === key && (h.on ?? h.at) === at;
  if (rule.property === 'hidden') return c.state.hidden.some((h) => !own(h) && h.at !== at) ? null : c.state.hidden.some(own);
  return c.state.hidden.length ? null : c.state[rule.property].some(own);
}

/** A change in words, and the values to put in; `host` when the app hands one of them in, so nobody can type it. */
export interface Turn { say: string; data: Record<string, unknown>; host?: true }
/** What would change it: the smallest changes to `now` after which the field is in the other state. */
export function changesFor(form: OpenForm, at: string, property: Property, situation: Situation, most = 5): Turn[] {
  const closure = closureOf(form, at, !!situation.extended, RULES.filter((r) => r.property === property || r.key === 'conditional.hide').map((r) => r.key));
  const sources = sourcesOf(form, closure, !!situation.extended);
  const small = onlyWith(form, [at, ...closure.fields.keys(), ...closure.rules.map((r) => r.at)]);
  const on = (s: Situation) => { const f = stateOf(small, s).fields.find((x) => x.field.at === at); return f ? f[property].length > 0 : null; };
  const before = on(situation);
  const found: Turn[] = [];
  const attempt = (changes: [Source, Try][]) => {
    const next: Situation = { ...situation, data: structuredClone(situation.data || {}), host: structuredClone(situation.host || {}) };
    for (const [s, v] of changes) put(s.into === 'host' ? next.host : next.data, s.path, structuredClone(v.value));
    const after = on(next);
    if (after !== null && after !== before) found.push({ say: changes.map(([, v]) => v.say).join(' and '), data: next.data!, ...(changes.some(([s]) => s.into === 'host') ? { host: true as const } : {}) });
  };
  for (const s of sources) for (const v of s.values) if (found.length < most) attempt([[s, v]]);
  let left = 400;
  if (!found.length) for (let a = 0; a < sources.length; a++) for (let b = a + 1; b < sources.length; b++) for (const v of sources[a].values) for (const w of sources[b].values) if (found.length < most && left-- > 0) attempt([[sources[a], v], [sources[b], w]]);
  return found;
}
