/**
 * An existing FEEL rule as a condition tree, when it is a plain condition over the form's fields:
 * comparisons with a text, number, true/false or null, `in (…)`, `list contains(…)`, `count(…)`,
 * joined by and / or / not(…). Anything else is turned down with the kind of thing it was.
 * Used to read "when X is visible" (ReaderField.hiddenWhen) and to test the reader on real rules.
 */
import type { Cond, LeafOp, ReaderField } from './ruleReader';

export type Skip = { skip: string };
type T = { k: 'str' | 'num' | 'name' | 'op' | 'word'; v: string };
const LEX = /\s+|"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?|!=|<=|>=|[=<>(),\[\]]|list contains|[A-Za-z_][\w]*(?:\.[A-Za-z_]\w*)*|./gy;

export function feelToCond(expression: string, resolve: (name: string) => ReaderField | null): Cond | Skip {
  const body = expression.trim().replace(/^=/, '').trim();
  const ts: T[] = [];
  LEX.lastIndex = 0;
  for (let m: RegExpExecArray | null; (m = LEX.exec(body)) && m[0].length;) {
    const x = m[0];
    if (/^\s+$/.test(x)) continue;
    if (x[0] === '"') { try { ts.push({ k: 'str', v: JSON.parse(x) }); } catch { return { skip: 'text that is not plain' }; } }
    else if (/^-?\d/.test(x)) ts.push({ k: 'num', v: x });
    else if (/^(and|or|not|in|null|true|false|list contains|count|if|then|else|for|some|every|satisfies|between|instance|function)$/.test(x)) ts.push({ k: 'word', v: x });
    else if (/^[A-Za-z_]/.test(x)) ts.push({ k: 'name', v: x });
    else if (/^(!=|<=|>=|[=<>(),\[\]])$/.test(x)) ts.push({ k: 'op', v: x });
    else return { skip: 'other syntax (arithmetic, ranges, paths with brackets …)' };
  }
  if (ts.some((t) => t.k === 'word' && /^(if|then|else)$/.test(t.v))) return { skip: 'if / then / else' };
  if (ts.some((t) => t.k === 'word' && /^(for|some|every|satisfies|between|instance|function)$/.test(t.v))) return { skip: 'loops, quantifiers, between' };
  let i = 0;
  let why = '';
  const fail = (s: string) => { if (!why) why = s; return null; };
  const is = (v: string) => ts[i] && ts[i].k !== 'str' && ts[i].v === v;
  const field = (name: string) => resolve(name) || fail('a name that is no field of the form');
  const many = (f: ReaderField) => f.type === 'checklist' || f.type === 'taglist';
  const choice = (f: ReaderField) => f.type === 'select' || f.type === 'radio';
  const leaf = (f: ReaderField, op: LeafOp, value?: unknown): Cond => ({ field: f.key, op, ...(value !== undefined ? { value } : {}) });
  const option = (f: ReaderField, v: unknown) => (f.options || []).some((o) => o.value === v);
  const or = (): Cond | null => { const a = [and()]; while (is('or')) { i++; a.push(and()); } return a.some((x) => !x) ? null : a.length > 1 ? { or: a as Cond[] } : a[0]; };
  const and = (): Cond | null => { const a = [unary()]; while (is('and')) { i++; a.push(unary()); } return a.some((x) => !x) ? null : a.length > 1 ? { and: a as Cond[] } : a[0]; };
  const unary = (): Cond | null => {
    if (is('not') && ts[i + 1]?.v === '(') { i += 2; const c = or(); if (!is(')')) return fail('brackets'); i++; return c && { not: c }; }
    if (is('(')) { i++; const c = or(); if (!is(')')) return fail('brackets'); i++; return c; }
    if (is('list contains')) {
      if (ts[i + 1]?.v !== '(' || ts[i + 2]?.k !== 'name' || ts[i + 3]?.v !== ',' || !['str', 'num'].includes(ts[i + 4]?.k) || ts[i + 5]?.v !== ')') return fail('list contains with something else than a field and a value');
      const f = field(ts[i + 2].v); const v = ts[i + 4].k === 'num' ? Number(ts[i + 4].v) : ts[i + 4].v; i += 6;
      if (!f) return null;
      if (!many(f)) return fail('list contains on a field that is not a multiple choice');
      return option(f, v) ? leaf(f, 'has', v) : fail('a value that is not an option of the field');
    }
    if (is('count')) {
      if (ts[i + 1]?.v !== '(' || ts[i + 2]?.k !== 'name' || ts[i + 3]?.v !== ')' || !['=', '>', '!='].includes(ts[i + 4]?.v) || ts[i + 5]?.v !== '0') return fail('count() in another form than count(x) = 0 or > 0');
      const f = field(ts[i + 2].v); const op = ts[i + 4].v; i += 6;
      return f && leaf(f, op === '=' ? 'empty' : 'filled');
    }
    if (ts[i]?.k !== 'name') return fail(ts[i]?.k === 'name' ? '' : 'a function or something that is not a comparison');
    if (ts[i + 1]?.v === '(') return fail('a function call');
    const f = field(ts[i].v); i++;
    if (!f) return null;
    if (is('in')) {
      i++;
      const close = is('(') ? ')' : is('[') ? ']' : '';
      if (!close) return fail('in without a list');
      i++;
      const vals: unknown[] = [];
      while (ts[i] && !is(close)) { if (ts[i].k === 'str') vals.push(ts[i].v); else if (ts[i].k === 'num') vals.push(Number(ts[i].v)); else if (!is(',')) return fail('a list with null, a range or a field in it'); i++; }
      if (!is(close)) return fail('brackets'); i++;
      if (!choice(f)) return fail('in (…) on a field that is not a single choice');
      if (!vals.length || !vals.every((v) => option(f, v))) return fail('a value that is not an option of the field');
      return vals.length === 1 ? leaf(f, 'eq', vals[0]) : leaf(f, 'in', vals);
    }
    const op = ts[i]?.k === 'op' ? ts[i].v : '';
    if (!['=', '!=', '<', '>', '<=', '>='].includes(op)) {
      return f.type === 'checkbox' ? leaf(f, 'on') : fail('a field on its own that is not a checkbox');
    }
    i++;
    const v = ts[i]; i++;
    if (!v) return fail('a comparison without a value');
    const eq = op === '=' || op === '!=';
    const pos = (c: Cond | null) => (c && op === '!=' ? { not: c } : c);
    if (v.k === 'word' && v.v === 'null') return eq ? (f.type === 'checkbox' ? fail('a checkbox compared with null') : leaf(f, op === '=' ? 'empty' : 'filled')) : fail('null with < or >');
    if (v.k === 'word' && (v.v === 'true' || v.v === 'false')) {
      if (!eq) return fail('true/false with < or >');
      if (f.type === 'checkbox') return leaf(f, (v.v === 'true') === (op === '=') ? 'on' : 'off');
      return choice(f) && option(f, v.v === 'true') ? pos(leaf(f, 'eq', v.v === 'true')) : fail('true/false on a field that is not a checkbox');
    }
    if (v.k === 'num') {
      const n = Number(v.v);
      if (f.type === 'number') return eq ? pos(leaf(f, 'eq', n)) : leaf(f, ({ '<': 'lt', '>': 'gt', '<=': 'le', '>=': 'ge' } as Record<string, LeafOp>)[op], n);
      return eq && choice(f) && option(f, n) ? pos(leaf(f, 'eq', n)) : fail('a number compared with a field that is not a number');
    }
    if (v.k === 'str') {
      if (!eq) return fail('a text with < or >');
      if (v.v === '') return f.type === 'checkbox' || f.type === 'number' ? fail('"" on a checkbox or number') : leaf(f, op === '=' ? 'empty' : 'filled');
      if (choice(f)) return option(f, v.v) ? pos(leaf(f, 'eq', v.v)) : fail('a value that is not an option of the field');
      if (f.type === 'textfield' || f.type === 'textarea') return pos(leaf(f, 'eq', v.v));
      return fail('a text compared with a field that is no choice and no text');
    }
    return fail(v.k === 'name' ? 'two fields compared with each other' : 'a comparison with something else');
  };
  const c = or();
  if (!c || why) return { skip: why || 'other syntax' };
  if (i !== ts.length) return { skip: 'other syntax' };
  return c;
}
