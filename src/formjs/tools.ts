/**
 * Pure tool functions for Form Logics. No DOM, no form-js runtime: the rule builder, an AI
 * chat and an MCP server can all call these with plain JSON.
 *
 *   getFormFields(schema)                         -> the fields a rule can read
 *   validateFeel(expr, fields)                    -> { ok, errors, warnings } (syntax, unknown names, traps)
 *   runTruthTable(expr, cases, options)           -> one result per case
 *   applyExpression(schema, key, property, expr)  -> a new schema (same keys as the editor's fx entries)
 *
 * Source: new for this site. The traps come from real forms (see the teaching examples);
 * the keys come from editor/fxProperties.ts (extention/*Entry/* in the source).
 */
import type { SyntaxNode } from '@lezer/common';
import { parseExpression } from 'feelin';
import { buildFeelContext, normalizeHostContext, CONTEXT_HELPERS, RECORD_ALIASES, RECORD_KEYS, type HostContext } from './feel/context';
import { evaluateFeel, feelString, stripEquals } from './feel/engine';
import { isTemporal, temporalKind } from './feel/temporal';
import { allComponents, MULTI_SELECT_TYPES } from './runtime/schema';
import { FEEL_ONLY_PROPERTIES, FX_PROPERTIES, feelOnlyPatch, fxPatch } from './editor/fxProperties';

// ---------- getFormFields ----------

export interface FieldInfo {
  key: string;
  type: string;
  label?: string;
  /** the static options of a select, radio, checklist or taglist */
  options?: unknown[];
  /** what the reader of the form sees for each of them */
  optionLabels?: string[];
  /** datetime subtype: 'date' | 'time' | 'datetime' */
  subtype?: string;
}

/** Every keyed field in the schema, with its static options. */
export function getFormFields(schema: { components?: any[] } | null | undefined): FieldInfo[] {
  return allComponents(schema?.components || [])
    .filter((c) => typeof c.key === 'string' && c.key && c.type !== 'default')
    .map((c) => {
      const info: FieldInfo = { key: c.key!, type: String(c.type), label: c.label };
      if (Array.isArray(c.values)) {
        info.options = c.values.map((v: any) => (v && typeof v === 'object' ? v.value : v));
        info.optionLabels = c.values.map((v: any) => String(v && typeof v === 'object' ? v.label ?? v.value : v));
      }
      if (c.type === 'datetime') info.subtype = c.subtype || 'datetime';
      return info;
    });
}

// ---------- validateFeel ----------

export interface FeelIssue {
  code: string;
  message: string;
  from?: number;
  to?: number;
}

export interface FeelCheck {
  ok: boolean;
  errors: FeelIssue[];
  warnings: FeelIssue[];
}

/** Names every Form Logics rule can use besides the form fields. */
export const KNOWN_NAMES = [
  ...RECORD_KEYS, ...RECORD_ALIASES, 'record', 'record_info', ...CONTEXT_HELPERS,
  // form-js's own names (dynamic lists, filters) and the Latest Binding helpers
  'this', 'parent', '_this_', '_parent_', 'i', '_i_', 'item', 'latestOf', 'isSet'
];

const text = (src: string, n: SyntaxNode) => src.slice(n.from, n.to);
const children = (n: SyntaxNode) => {
  const out: SyntaxNode[] = [];
  for (let c = n.firstChild; c; c = c.nextSibling) out.push(c);
  return out;
};
const unquote = (s: string) => s.replace(/^"|"$/g, '').replace(/\\"/g, '"');

/** The variable a node reads, if it is a plain name or the start of a path (`a` in `a.b`). */
function rootName(src: string, n: SyntaxNode | null | undefined): string | null {
  if (!n) return null;
  if (n.name === 'VariableName') return text(src, n);
  if (n.name === 'PathExpression') return rootName(src, n.firstChild);
  return null;
}

/** String literals in a list, a unary test, or a parenthesised test list. */
function stringLiterals(src: string, n: SyntaxNode | null | undefined): SyntaxNode[] {
  if (!n) return [];
  if (n.name === 'StringLiteral') return [n];
  if (['List', 'PositiveUnaryTest', 'PositiveUnaryTests', 'ParenthesizedExpression'].includes(n.name)) {
    return children(n).flatMap((c) => stringLiterals(src, c));
  }
  return [];
}

/**
 * Check a FEEL expression (with or without its leading "="): syntax errors, names that are
 * neither a field nor a known context key, and these traps:
 *  - `x not in (...)`: parses as a variable named "x not" (always null);
 *  - `not contains(...)`: parses as a function named "not contains" (does not exist);
 *  - comparing a multi-select (taglist/checklist) to a list or string with `=`, `!=` or `in`,
 *    or passing it to a string function such as contains();
 *  - `x in [...] and y`: everything after `in` is one test, so the rule is null or false;
 *  - `date(x)` drops the time of a date-time;
 *  - a string literal that matches no option value of the field (case included).
 */
export function validateFeel(expr: string, fields: FieldInfo[] = []): FeelCheck {
  const errors: FeelIssue[] = [];
  const warnings: FeelIssue[] = [];
  const body = stripEquals(expr ?? '');
  if (!body) return { ok: false, errors: [{ code: 'empty', message: 'The expression is empty.' }], warnings };
  if (body.startsWith('=')) errors.push({ code: 'double-equals', message: 'The expression starts with "=" twice. Remove one "=".', from: 0, to: 1 });

  const byKey = new Map(fields.map((f) => [f.key, f]));
  const parseContext = Object.fromEntries([...byKey.keys(), ...KNOWN_NAMES].map((k) => [k, null]));
  const tree = parseExpression(body, parseContext);
  const bound = new Set<string>();
  const reads: SyntaxNode[] = [];

  const warnOptions = (field: FieldInfo | undefined, literal: SyntaxNode) => {
    if (!field?.options?.length) return;
    const value = unquote(text(body, literal));
    if (value === '') return; // the test for "nothing chosen"
    const options = field.options.map(String);
    if (options.includes(value)) return;
    const near = options.find((o) => o.toLowerCase() === value.toLowerCase());
    warnings.push(near
      ? { code: 'option-case', message: `"${value}" is not an option of ${field.key}; did you mean "${near}"? Options are case-sensitive.`, from: literal.from, to: literal.to }
      : { code: 'option-unknown', message: `"${value}" is not an option of ${field.key} (options: ${options.join(', ')}).`, from: literal.from, to: literal.to });
  };

  const visit = (n: SyntaxNode, inFilter: boolean) => {
    if (n.type.isError) {
      errors.push({ code: 'syntax', message: `Syntax error near "${body.slice(Math.max(0, n.from - 8), n.to + 8).trim() || body}".`, from: n.from, to: n.to });
    }
    const kids = children(n);

    // names introduced by for/some/every, function parameters
    if (n.name === 'InExpression' || n.name === 'ParameterName') {
      const name = kids.find((k) => k.name === 'Name');
      if (name) bound.add(text(body, name));
    }

    if (n.name === 'VariableName') {
      const parent = n.parent;
      const isCallee = parent?.name === 'FunctionInvocation' && parent.firstChild?.from === n.from && parent.firstChild?.to === n.to;
      const isProperty = parent?.name === 'PathExpression' && parent.firstChild && parent.firstChild.from !== n.from;
      if (!isCallee && !isProperty && !inFilter) reads.push(n);
    }

    if (n.name === 'Comparison') {
      const [left, op, right] = kids;
      const leftName = rootName(body, left);
      const rightName = rootName(body, right);
      const opText = op ? text(body, op) : '';
      // trap: JavaScript `==`, `===`, `!==`: FEEL reads the second `=` as a unary test, so
      // `a == "x"` is never true (null) and `a !== "x"` is always true
      if (right?.name === 'SimplePositiveUnaryTest' && (opText === '=' || opText === '!=')) {
        const js = body.slice(op!.from, right.from + 1 + (text(body, right).startsWith('==') ? 1 : 0));
        const feelOp = opText === '=' ? '=' : '!=';
        warnings.push({ code: 'js-equality', message: `"${js.replace(/\s+/g, '')}" is JavaScript. In FEEL, write "${feelOp}": ${opText === '=' ? 'this one is never true (null)' : 'this one is always true'}.`, from: n.from, to: n.to });
      }
      // trap: `x not in (...)`
      if (left?.name === 'VariableName' && /\snot$/.test(leftName || '') && opText === 'in') {
        const real = leftName!.replace(/\s+not$/, '');
        warnings.push({ code: 'not-in', message: `"${leftName} in (...)" reads as a variable named "${leftName}", which is always null. Write not(${real} in (...)).`, from: left.from, to: left.to });
      }
      // trap: `x in ["a"] and y = 1` (or one value in brackets): the whole `["a"] and y = 1` is read
      // as the test of `in`, so the result is null or false
      const swallowed = opText === 'in' && right?.name === 'PositiveUnaryTest' && ['Conjunction', 'Disjunction'].includes(right.firstChild?.name || '') ? right.firstChild! : null;
      if (swallowed) {
        const first = text(body, swallowed.firstChild!);
        const word = swallowed.name === 'Conjunction' ? 'and' : 'or';
        warnings.push({ code: 'in-swallows', message: `Everything after "in" is read as one test, also the "${word} …", so the result is null or false. Put brackets around the first part: (${leftName || text(body, left)} in ${first}) ${word} …`, from: n.from, to: n.to });
      }
      const tested = swallowed ? swallowed.firstChild! : right;
      const leftField = leftName ? byKey.get(leftName) : undefined;
      const rightField = rightName ? byKey.get(rightName) : undefined;
      // trap: a multi-select compared to a list or a string
      const multi = (f?: FieldInfo) => !!f && MULTI_SELECT_TYPES.includes(f.type);
      if (multi(leftField) && (opText === '=' || opText === '!=') && ['List', 'StringLiteral'].includes(right?.name || '')) {
        warnings.push({ code: 'list-equality', message: `${leftField!.key} is a list (${leftField!.type}). "${opText}" is only true for exactly that list. Use list contains(${leftField!.key}, "...").`, from: n.from, to: n.to });
      }
      if (multi(leftField) && opText === 'in') {
        warnings.push({ code: 'list-in', message: `${leftField!.key} is a list (${leftField!.type}). "in" compares the whole list. Use some x in ${leftField!.key} satisfies x in [...], or list contains().`, from: n.from, to: n.to });
      }
      if (multi(rightField) && (opText === '=' || opText === '!=') && ['List', 'StringLiteral'].includes(left?.name || '')) {
        warnings.push({ code: 'list-equality', message: `${rightField!.key} is a list (${rightField!.type}). "${opText}" is only true for exactly that list. Use list contains(${rightField!.key}, "...").`, from: n.from, to: n.to });
      }
      // trap: option literal that is not an option
      if (leftField && (opText === '=' || opText === '!=' || opText === 'in')) stringLiterals(body, tested).forEach((lit) => warnOptions(leftField, lit));
      if (rightField && (opText === '=' || opText === '!=')) stringLiterals(body, left).forEach((lit) => warnOptions(rightField, lit));
    }

    if (n.name === 'FunctionInvocation') {
      const fullCallee = kids[0] ? text(body, kids[0]) : '';
      // trap: `not contains(...)` reads as ONE function name, "not contains", which does not exist
      if (/^not\s+\S/.test(fullCallee)) {
        const inner = fullCallee.replace(/^not\s+/, '');
        warnings.push({ code: 'not-function', message: `"${fullCallee}" is read as one function name, which does not exist. Write not(${inner}(...)).`, from: n.from, to: n.to });
      }
      const callee = fullCallee.replace(/^not\s+/, '');
      const args = children(kids.find((k) => k.name === 'PositionalParameters') || n).filter((k) => !['(', ')', ','].includes(k.name));
      const firstField = byKey.get(rootName(body, args[0]) || '');
      if (callee === 'list contains' && firstField) stringLiterals(body, args[1]).forEach((lit) => warnOptions(firstField, lit));
      if (['contains', 'starts with', 'ends with', 'matches', 'upper case', 'lower case', 'substring'].includes(callee) && firstField && MULTI_SELECT_TYPES.includes(firstField.type)) {
        warnings.push({ code: 'string-fn-on-list', message: `${callee}() works on text, but ${firstField.key} is a list (${firstField.type}). Use list contains(${firstField.key}, "...") or some x in ${firstField.key} satisfies ${callee}(x, ...).`, from: n.from, to: n.to });
      }
    }

    if (n.name === 'DateTimeLiteral') {
      const ctor = kids.find((k) => k.name === 'DateTimeConstructor');
      const ctorText = ctor ? text(body, ctor) : '';
      const args = children(kids.find((k) => k.name === 'PositionalParameters') || n).filter((k) => !['(', ')', ','].includes(k.name));
      const argName = args.length === 1 ? rootName(body, args[0]) : null;
      const field = argName ? byKey.get(argName) : undefined;
      if (ctorText === 'date' && argName && temporalKind(field) !== 'date') {
        warnings.push({ code: 'date-drops-time', message: `date(${argName}) keeps only the day and drops the time. To compare moments, compare date-times instead.`, from: n.from, to: n.to });
      }
    }

    for (const k of kids) visit(k, inFilter || (n.name === 'FilterExpression' && k !== kids[0]));
  };
  visit(tree.topNode, false);

  // unknown names (after the walk, so for/some names are known)
  const known = new Set([...byKey.keys(), ...KNOWN_NAMES, ...bound]);
  const reported = new Set<string>();
  for (const n of reads) {
    const name = text(body, n);
    if (known.has(name) || reported.has(name) || /\snot$/.test(name)) continue;
    reported.add(name);
    warnings.push({ code: 'unknown-name', message: `"${name}" is not a form field or a known context key, so it is null.`, from: n.from, to: n.to });
  }

  return { ok: errors.length === 0, errors, warnings };
}

// ---------- runTruthTable ----------

export type TruthCase = [Record<string, unknown>, unknown?] | { data: Record<string, unknown>; expected?: unknown };

export interface TruthRow {
  data: Record<string, unknown>;
  /** the FEEL result (dates and durations as ISO text), or null on error */
  result: unknown;
  error?: string;
  expected?: unknown;
  /** set when `expected` was given; "error-or-null" accepts an error or null */
  pass?: boolean;
}

export interface TruthOptions {
  /**
   * 'plain' (default): each case's data is the FEEL context as-is.
   * 'runtime': the context a Form Logics rule sees (values typed by field: dates as
   * date-times, number fields as numbers, other text kept as text; host keys, `record`,
   * now(), today()).
   */
  mode?: 'plain' | 'runtime';
  fields?: FieldInfo[];
  host?: HostContext;
}

function plainValue(v: unknown): unknown {
  if (isTemporal(v) || (v && typeof v === 'object' && (v as any).isLuxonDuration)) return feelString(v);
  if (Array.isArray(v)) return v.map(plainValue);
  return v;
}

/** Evaluate one expression for each case. */
export function runTruthTable(expr: string, cases: TruthCase[], options: TruthOptions = {}): TruthRow[] {
  const { mode = 'plain', fields = [], host = {} } = options;
  const schema = { components: fields.map((f) => ({ key: f.key, type: f.type, subtype: f.subtype })) };
  const normalizedHost = normalizeHostContext(host);
  return (cases || []).map((c) => {
    const [data, expected, hasExpected] = Array.isArray(c) ? [c[0] || {}, c[1], c.length > 1] : [c.data || {}, c.expected, 'expected' in c];
    const context = mode === 'runtime' ? buildFeelContext(data, { schema, host: normalizedHost }) : { ...data };
    // `expr` may be the schema form ("=a > 1") or the body ("a > 1"); see evaluateFeel.
    const outcome = evaluateFeel(expr, context);
    const row: TruthRow = { data, result: outcome.ok ? plainValue(outcome.value) : null };
    if (!outcome.ok) row.error = outcome.error;
    if (hasExpected) {
      row.expected = expected;
      row.pass = expected === 'error-or-null'
        ? !!row.error || row.result === null
        : !row.error && JSON.stringify(row.result ?? null) === JSON.stringify(expected ?? null);
    }
    return row;
  });
}

// ---------- applyExpression ----------

export type LogicProperty = 'disabled' | 'readonly' | 'required' | 'persistent' | 'showLatestValue' | 'hide' | 'binding' | 'latestBinding';

const PROPERTY_ALIASES: Record<string, LogicProperty> = {
  disabledExpression: 'disabled', readonlyExpression: 'readonly', requiredExpression: 'required', 'validate.required': 'required',
  persistentExpression: 'persistent', showLatestValueExpression: 'showLatestValue', 'conditional.hide': 'hide',
  hideIf: 'hide', feelExpression: 'binding', latestBindingExpression: 'latestBinding'
};

/**
 * Return a copy of the schema with one Form Logics property set on the field `fieldKey`
 * (key, or id for keyless components). `expr`:
 *  - "=FEEL"            -> the expression key (fx properties also switch the static key off);
 *  - true / false       -> the static key (fx properties only);
 *  - null, "" or "="    -> clears the property.
 * Uses the same keys and the same logic as the editor's entries.
 */
export function applyExpression(schema: any, fieldKey: string, property: LogicProperty | string, expr: string | boolean | null): any {
  const prop = (PROPERTY_ALIASES[property] || property) as LogicProperty;
  const copy = structuredClone(schema);
  const field = allComponents(copy?.components || []).find((c) => c.key === fieldKey) || allComponents(copy?.components || []).find((c) => c.id === fieldKey);
  if (!field) throw new Error(`No field with key or id "${fieldKey}".`);
  const fx = FX_PROPERTIES.find((p) => p.id === prop);
  const feelOnly = FEEL_ONLY_PROPERTIES.find((p) => p.id === prop);
  let patch: Record<string, unknown>;
  if (fx) {
    patch = fxPatch(field, fx, expr === null ? false : expr);
  } else if (feelOnly) {
    if (typeof expr === 'boolean') throw new Error(`"${prop}" only takes a FEEL expression.`);
    const value = typeof expr === 'string' && expr.trim() && !expr.trim().startsWith('=') ? `=${expr.trim()}` : expr;
    patch = feelOnlyPatch(field, feelOnly, value);
  } else {
    throw new Error(`Unknown property "${property}". Use one of: ${[...FX_PROPERTIES, ...FEEL_ONLY_PROPERTIES].map((p) => p.id).join(', ')}.`);
  }
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) delete field[key];
    else field[key] = value;
  }
  return copy;
}
