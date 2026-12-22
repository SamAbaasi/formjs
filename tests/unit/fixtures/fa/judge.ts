/** Compare a reading with the expected rules by meaning: both conditions over value combinations with holds(). */
import { holds, leavesOf, valuesToTry, type Cond, type Leaf, type LeafOp, type Property, type Reading, type ReaderField } from '../../../../src/assistant/ruleReader';
import type { TForm } from './forms';
import { listValues } from '../../../../src/assistant/ruleReaderFa';
export interface Want { target: string; property: Property; when: Cond }
export interface Case { id: string; set: string; cat: string; form: string; text: string; want: string; note?: string }
export const toFields = (form: TForm): ReaderField[] => form.fields.map((f) => ({ key: f.key, label: f.label, type: f.type, subtype: f.subtype, options: f.options?.map((o) => ({ label: o.label, value: o.value })), list: f.list }));

export function parseWant(dsl: string): Want[] {
  if (dsl.trim() === '?') return [];
  return dsl.split(';').map((r) => {
    const m = r.trim().match(/^(\S+)\s+(\S+)\s*:\s*(.+)$/);
    if (!m) throw new Error('bad rule: ' + r);
    const word = m[1].split('/')[0];
    const c = parseCond(m[3]);
    const flip = ['show', 'optional', 'enable', 'unlock'].includes(word);
    const property = ({ show: 'hide', hide: 'hide', required: 'required', optional: 'required', readonly: 'readonly', unlock: 'readonly', disabled: 'disabled', enable: 'disabled' } as Record<string, Property>)[word];
    if (!property) throw new Error('bad effect: ' + word);
    return { target: m[2], property, when: flip ? { not: c } : c };
  });
}
export function parseCond(s: string): Cond {
  const t = s.match(/\(|\)|&|\||!(?!=)|[^()&|!\s][^()&|]*?(?=\s*(?:[()&|]|$))/g)!.map((x) => x.trim());
  let i = 0;
  const or = (): Cond => { const a = [and()]; while (t[i] === '|') { i++; a.push(and()); } return a.length > 1 ? { or: a } : a[0]; };
  const and = (): Cond => { const a = [un()]; while (t[i] === '&') { i++; a.push(un()); } return a.length > 1 ? { and: a } : a[0]; };
  const un = (): Cond => {
    if (t[i] === '!') { i++; return { not: un() }; }
    if (t[i] === '(') { i++; const c = or(); if (t[i++] !== ')') throw new Error('bracket: ' + s); return c; }
    return leaf(t[i++]);
  };
  const val = (v: string) => (/^-?\d+(\.\d+)?$/.test(v.trim()) ? Number(v) : v.trim());
  const leaf = (x: string): Cond => {
    let m: RegExpMatchArray | null;
    if ((m = x.match(/^(\w+)\s*(>=|<=|>|<)\s*(-?[\d.]+)$/))) return { field: m[1], op: ({ '>': 'gt', '>=': 'ge', '<': 'lt', '<=': 'le' } as any)[m[2]], value: Number(m[3]) };
    if ((m = x.match(/^(\w+)\s*!=\s*(.+)$/))) return { not: { field: m[1], op: 'eq', value: val(m[2]) } };
    if ((m = x.match(/^(\w+)\s*=\s*(.+)$/))) return { field: m[1], op: 'eq', value: val(m[2]) };
    if ((m = x.match(/^(\w+) in (.+)$/))) return { field: m[1], op: 'in', value: m[2].split('/').map(val) };
    if ((m = x.match(/^(\w+) (empty|filled|on|off|past|future)$/))) return { field: m[1], op: m[2] as LeafOp };
    if ((m = x.match(/^(\w+) (has|before|after) (\w+)$/))) return { field: m[1], op: m[2] as LeafOp, value: m[3] };
    throw new Error('bad leaf: ' + x + ' in ' + s);
  };
  const c = or();
  if (i !== t.length) throw new Error('left over in: ' + s);
  return c;
}
/** null when the two conditions agree on every row tried, else the first row where they differ */
export function differ(a: Cond, b: Cond, fields: ReaderField[]): string | null {
  const ls: Leaf[] = [...leavesOf(a), ...leavesOf(b)];
  const keys = [...new Set(ls.flatMap((l) => (l.op === 'before' || l.op === 'after' ? [l.field, String(l.value)] : [l.field])))];
  let rows: Record<string, unknown>[] = [{}];
  for (const k of keys) {
    const f = fields.find((x) => x.key === k);
    if (!f) return 'unknown field ' + k;
    const mine = ls.filter((l) => l.field === k);
    const vals = f.type === 'checklist' || f.type === 'taglist' ? listValues(f, mine) : [...valuesToTry(f, mine), ...(f.type === 'checkbox' ? [null] : [])];
    rows = rows.flatMap((r) => vals.map((v) => ({ ...r, [k]: v })));
    if (rows.length > 6000) rows = rows.filter((_, i) => i % Math.ceil(rows.length / 6000) === 0);
  }
  for (const r of rows) if (holds(a, r) !== holds(b, r)) return JSON.stringify(r);
  return null;
}
export type Verdict = 'right' | 'refused' | 'wrong';
export function judge(form: TForm, want: Want[], g: Reading): { verdict: Verdict; why?: string } {
  const fields = toFields(form);
  if (!want.length) return g.rules.length ? { verdict: 'wrong', why: 'gave a rule where it had to ask' } : { verdict: 'right' };
  const left = [...want];
  for (const r of g.rules) {
    const at = left.findIndex((w) => w.target === r.target && w.property === r.property && differ(w.when, r.when, fields) === null);
    if (at < 0) {
      const near = want.find((w) => w.target === r.target && w.property === r.property);
      return { verdict: 'wrong', why: near ? `${r.property} ${r.target} differs at ${differ(near.when, r.when, fields)}` : `unexpected rule ${r.property} ${r.target}` };
    }
    left.splice(at, 1);
  }
  if (!left.length) return { verdict: 'right' };
  if (g.problems.length) return { verdict: 'refused', why: g.problems.map((p) => p.kind + ': ' + p.message).join(' | ') };
  return { verdict: 'wrong', why: `silently left out ${left.length} of ${want.length} rules` };
}
