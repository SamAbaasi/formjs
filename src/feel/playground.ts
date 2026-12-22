/**
 * The logic behind the FEEL playground (/feel), the rule builder and "Copy prompt for your
 * AI". No UI here, so it is unit-tested directly.
 *
 * Every result comes from the same code the Form Logics runtime uses: the context is built by
 * buildFeelContext (field types, record data, now(), today()) and the expression runs through
 * evaluateFeel, so the playground answers exactly what a rule on a field would see.
 */
import { buildFeelContext, normalizeHostContext, RECORD_KEYS, type HostContext } from '../formjs/feel/context';
import { evaluateFeel, feelString, hides, parseFeel, stripEquals, toBoolean } from '../formjs/feel/engine';
import { isTemporal } from '../formjs/feel/temporal';
import { validateFeel, type FieldInfo, type FeelCheck } from '../formjs/tools';
import examples from '../data/feel-examples.json';

export type PlaygroundField = FieldInfo & { host?: boolean };

export interface FeelExample {
  id: string;
  level?: number;
  property: string;
  on?: string;
  fieldType?: string;
  pattern?: string;
  plain?: string;
  lesson?: string;
  expression: string | null;
  alternatives?: string[];
  original?: string | null;
  sample?: string | null;
  fields: PlaygroundField[];
  context: Record<string, unknown>;
  cases: { data: Record<string, unknown>; expected?: unknown }[];
  runnable?: boolean;
  note?: string;
}

export const FEEL_EXAMPLES = examples as unknown as FeelExample[];
export const exampleById = (id: string | null | undefined) => FEEL_EXAMPLES.find((e) => e.id === id);

/** The property a FEEL rule is used for, and what its result means. */
export const USES = [
  { id: 'hide', label: 'Hide', boolean: true },
  { id: 'required', label: 'Required', boolean: true },
  { id: 'readonly', label: 'Read only', boolean: true },
  { id: 'disabled', label: 'Disabled', boolean: true },
  { id: 'binding', label: 'Binding (value)', boolean: false }
] as const;
export type UseId = (typeof USES)[number]['id'];

/** The use that fits an example's property text ("conditional.hide", "requiredExpression (custom)" …). */
export function useForProperty(property: string | undefined): UseId {
  const p = (property || '').toLowerCase();
  if (p.includes('required')) return 'required';
  if (p.includes('readonly')) return 'readonly';
  if (p.includes('disabled')) return 'disabled';
  if (p.includes('binding') || p.includes('expression field')) return 'binding';
  return 'hide';
}

// ---------- types ----------

/** The FEEL type of a value, as FEEL names it. */
export function feelType(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'boolean') return 'boolean';
  if (typeof value === 'number') return 'number';
  if (typeof value === 'string') return 'string';
  if (Array.isArray(value)) return 'list';
  if (typeof value === 'function') return 'function';
  if (isTemporal(value)) {
    const v: any = value;
    if (v.isTime) return 'time';
    if (v.isDate) return 'date';
    return 'date and time';
  }
  if (typeof value === 'object' && (value as any).isLuxonDuration) return 'duration';
  if (typeof value === 'object') return 'context';
  return typeof value;
}

/** A value as the playground shows it (FEEL text, e.g. "abc", [1, 2], null, date-times as ISO). */
export function showValue(value: unknown): string {
  if (value === undefined) return 'null';
  if (typeof value === 'function') return 'function';
  if (typeof value === 'string') return JSON.stringify(value);
  try {
    return feelString(value);
  } catch {
    return JSON.stringify(value);
  }
}

// ---------- context ----------

/** The context a rule sees: form values (typed by field), record data, now() and today(). */
export function playgroundContext(values: Record<string, unknown>, fields: PlaygroundField[], host: HostContext = {}) {
  const formFields = fields.filter((f) => !f.host);
  const hostValues: HostContext = { ...host };
  const data: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(values)) {
    if (fields.find((f) => f.key === key)?.host) hostValues[key] = value;
    else data[key] = value;
  }
  const schema = { components: formFields.map((f) => ({ key: f.key, type: f.type, subtype: f.subtype })) };
  return buildFeelContext(data, { schema, host: normalizeHostContext(hostValues) });
}

export interface ContextRow {
  key: string;
  value: unknown;
  type: string;
  source: 'form' | 'record' | 'helper';
}

/** The rows of the context column: every name with its FEEL type and where it comes from. */
export function contextRows(context: Record<string, unknown>, fields: PlaygroundField[]): ContextRow[] {
  const rows: ContextRow[] = [];
  for (const [key, value] of Object.entries(context)) {
    const field = fields.find((f) => f.key === key);
    const source: ContextRow['source'] = typeof value === 'function' ? 'helper' : field && !field.host ? 'form' : 'record';
    rows.push({ key, value, type: feelType(typeof value === 'function' ? safeCall(value) : value), source });
  }
  const rank = { form: 0, record: 1, helper: 2 };
  return rows.sort((a, b) => rank[a.source] - rank[b.source]);
}

function safeCall(fn: unknown) {
  try {
    return (fn as () => unknown)();
  } catch {
    return null;
  }
}

// ---------- run ----------

export interface PlaygroundRun {
  ok: boolean;
  value: unknown;
  type: string;
  text: string;
  error?: string;
  ms: number;
  check: FeelCheck;
  steps: { text: string; value: string }[];
  /** used as Hide, this result hides the field (null does too) */
  hides: boolean;
}

/** Evaluate, lint and break the expression into its top-level and/or parts. */
export function runPlayground(expression: string, context: Record<string, unknown>, fields: PlaygroundField[]): PlaygroundRun {
  const check = validateFeel(expression, fields);
  const started = performance.now();
  const outcome = evaluateFeel(expression, context);
  const ms = performance.now() - started;
  const value = outcome.ok ? outcome.value : null;
  return {
    ok: outcome.ok,
    value,
    type: outcome.ok ? feelType(value) : 'error',
    text: outcome.ok ? showValue(value) : '',
    error: outcome.ok ? undefined : outcome.error,
    ms,
    check,
    steps: outcome.ok ? steps(expression, context) : [],
    hides: hides(expression, context)
  };
}

/** The operands of a top-level `or` / `and` chain, each with its own value. */
export function steps(expression: string, context: Record<string, unknown>): { text: string; value: string }[] {
  const body = stripEquals(expression);
  let tree: any;
  try {
    tree = parseFeel(body);
  } catch {
    return [];
  }
  let node = tree.topNode.firstChild;
  if (!node || !['Disjunction', 'Conjunction'].includes(node.name)) return [];
  const kind = node.name;
  const parts: string[] = [];
  const collect = (n: any) => {
    for (let c = n.firstChild; c; c = c.nextSibling) {
      if (c.name === 'or' || c.name === 'and') continue;
      if (c.name === kind) collect(c);
      else parts.push(body.slice(c.from, c.to));
    }
  };
  collect(node);
  const out = parts.map((text) => {
    const r = evaluateFeel(text, context);
    return { text, value: r.ok ? showValue(r.value) : 'error' };
  });
  const whole = evaluateFeel(body, context);
  out.push({ text: `… ${kind === 'Disjunction' ? 'or' : 'and'} …`, value: whole.ok ? showValue(whole.value) : 'error' });
  return out;
}

/** What the result does to the field when used as `use`. */
export function effectSentence(use: UseId, run: Pick<PlaygroundRun, 'ok' | 'value'> & { hides?: boolean }): string {
  if (!run.ok) return 'The rule has an error, so it does not change the field (the editor shows the error).';
  if (use === 'binding') return `The field gets the value ${showValue(run.value)}.`;
  const on = use === 'hide' && run.hides !== undefined ? run.hides : toBoolean(run.value);
  const note = typeof run.value === 'boolean' ? '' : use === 'hide' && run.value === null && on ? ' (a null result hides too: add a test such as x != null and …)' : ` (${showValue(run.value)} counts as ${on})`;
  const say: Record<Exclude<UseId, 'binding'>, [string, string]> = {
    hide: ['the field is hidden', 'the field is shown'],
    required: ['the field is required', 'the field is not required'],
    readonly: ['the field is read-only', 'the field can be edited'],
    disabled: ['the field is disabled', 'the field is enabled']
  };
  return `Used as ${USES.find((u) => u.id === use)!.label}: ${say[use][on ? 0 : 1]}${note}.`;
}

// ---------- truth table cases ----------

/** Field keys the expression reads. */
export function namesIn(expression: string): string[] {
  const body = stripEquals(expression);
  const names = new Set<string>();
  try {
    const tree = parseFeel(body);
    tree.iterate({
      enter: (n: any) => {
        if (n.name === 'VariableName') names.add(body.slice(n.from, n.to));
      }
    });
  } catch {
    /* no names */
  }
  return [...names];
}

/** The texts and numbers a rule compares with. */
function literalsIn(expression: string): (string | number)[] {
  const body = stripEquals(expression);
  const out = new Set<string | number>();
  try {
    parseFeel(body).iterate({
      enter: (n: any) => {
        const text = body.slice(n.from, n.to);
        if (n.name === 'NumericLiteral') out.add(Number(text));
        if (n.name === 'StringLiteral') { try { out.add(JSON.parse(text)); } catch { out.add(text.slice(1, -1)); } }
      }
    });
  } catch { /* none */ }
  return [...out];
}

/** Values worth trying for a field: always those the rule names, so the case in which it is true is among them. */
function sampleValues(f: PlaygroundField, used: (string | number)[]): unknown[] {
  const all = f.options || [];
  const named = all.filter((o) => used.includes(o as string)).slice(0, 6);
  const opts = all.filter((o) => named.includes(o) || (!named.includes(o) && all.filter((x) => !named.includes(x)).indexOf(o) < Math.max(1, 4 - named.length)));
  if (f.type === 'taglist' || f.type === 'checklist') {
    const first = [...named, ...opts.filter((o) => !named.includes(o))].slice(0, Math.max(2, Math.min(named.length, 3)));
    return [null, [], ...first.map((o) => [o]), ...(first.length > 1 ? [first.slice(0, 2)] : [])];
  }
  const numbers = used.filter((x): x is number => typeof x === 'number');
  if (f.type === 'number') return numbers.length ? [null, ...[...new Set(numbers.slice(0, 2).flatMap((n) => [n - 1, n, n + 1]))].sort((a, b) => a - b)] : [null, 0, 1, 5];
  if (f.type === 'checkbox') return [true, false];
  if (f.type === 'datetime') return [null, '2026-01-01T08:00', '2026-06-01T08:00'];
  if (opts.length) return [...opts, '', null];
  return ['', ...used.filter((x) => typeof x === 'string' && x).slice(0, 3), 'text', null];
}

/** Cases for a truth table: every combination of sample values of the fields the rule reads (at most `max`). */
export function autoCases(expression: string, fields: PlaygroundField[], base: Record<string, unknown> = {}, max = 24) {
  const read = namesIn(expression).map((n) => fields.find((f) => f.key === n)).filter(Boolean) as PlaygroundField[];
  const used = literalsIn(expression);
  let rows: Record<string, unknown>[] = [{ ...base }];
  for (const f of read.slice(0, 3)) {
    const next: Record<string, unknown>[] = [];
    for (const r of rows) for (const v of sampleValues(f, used)) next.push({ ...r, [f.key]: v });
    rows = next;
    if (rows.length > max) break;
  }
  return rows.slice(0, max).map((data) => ({ data }));
}

// ---------- rule builder ----------

export type RuleOp = 'is' | 'is not' | 'is one of' | 'is none of' | 'is empty' | 'is filled' | 'contains' | 'does not contain' | '>' | '>=' | '<' | '<=' | 'is checked' | 'is not checked' | 'is before now' | 'is after now' | 'is before' | 'is after';

export interface RuleCondition {
  key: string;
  op: RuleOp;
  value?: unknown;
}

/** The operators that make sense for a field type. */
export function opsFor(f: PlaygroundField | undefined): RuleOp[] {
  if (!f) return ['is', 'is not', 'is empty', 'is filled'];
  if (f.type === 'taglist' || f.type === 'checklist') return ['contains', 'does not contain', 'is empty', 'is filled'];
  if (f.type === 'number') return ['is', 'is not', '>', '>=', '<', '<=', 'is empty', 'is filled'];
  if (f.type === 'checkbox') return ['is checked', 'is not checked'];
  if (f.type === 'datetime') return ['is before now', 'is after now', 'is empty', 'is filled'];
  return ['is', 'is not', 'is one of', 'is none of', 'is empty', 'is filled'];
}

const lit = (v: unknown, f?: PlaygroundField) => {
  if (f?.type === 'number' && v !== '' && v !== null && !Number.isNaN(Number(v))) return String(Number(v));
  return JSON.stringify(String(v ?? ''));
};
const moment = (k: string, f?: PlaygroundField) => (f?.subtype === 'date' ? `date(${k})` : `date and time(${k})`);
const list = (v: unknown, f?: PlaygroundField) => (Array.isArray(v) ? v : [v]).map((x) => lit(x, f)).join(', ');

/**
 * FEEL for one condition. It avoids the traps in reference/feel-traps: `not(x in (...))`
 * instead of `x not in (...)`, `list contains()` for multi-selects, and empty means
 * null or "" (or an empty list).
 */
export function conditionToFeel(c: RuleCondition, f?: PlaygroundField, use?: UseId): string {
  const k = c.key;
  const multi = f && (f.type === 'taglist' || f.type === 'checklist');
  switch (c.op) {
    case 'is': return `${k} = ${lit(c.value, f)}`;
    case 'is not': return `${k} != ${lit(c.value, f)}`;
    case 'is one of': return `${k} in (${list(c.value, f)})`;
    case 'is none of': return `not(${k} in (${list(c.value, f)}))`;
    case 'is empty': return multi ? `(${k} = null or count(${k}) = 0)` : f?.type === 'number' || f?.type === 'datetime' ? `${k} = null` : `(${k} = null or ${k} = "")`;
    case 'is filled': return multi ? `(${k} != null and count(${k}) > 0)` : f?.type === 'number' || f?.type === 'datetime' ? `${k} != null` : `(${k} != null and ${k} != "")`;
    case 'contains': return `(${k} != null and list contains(${k}, ${lit(c.value)}))`;
    case 'does not contain': return `(${k} = null or not(list contains(${k}, ${lit(c.value)})))`;
    // an empty field makes the comparison null, and Hide takes null as "hide"
    case '>': case '>=': case '<': case '<=': return use === 'hide' ? `(${k} != null and ${k} ${c.op} ${lit(c.value, f)})` : `${k} ${c.op} ${lit(c.value, f)}`;
    case 'is checked': return `${k} = true`;
    case 'is not checked': return `${k} != true`;
    // Form.js itself keeps a date as text, so it is turned into a date first (works in both engines)
    case 'is before now': return `(${k} != null and ${moment(k, f)} < ${f?.subtype === 'date' ? 'today()' : 'now()'})`;
    case 'is after now': return `(${k} != null and ${moment(k, f)} > ${f?.subtype === 'date' ? 'today()' : 'now()'})`;
    // the value is the name of the other date field
    case 'is before': return `(${k} != null and ${c.value} != null and ${moment(k)} < ${moment(String(c.value))})`;
    case 'is after': return `(${k} != null and ${c.value} != null and ${moment(k)} > ${moment(String(c.value))})`;
  }
}

/**
 * The whole rule. For Hide, readers think "show when …", so `when: 'show'` wraps the
 * conditions in not(…): Hide is negative logic.
 */
export function buildRule(conditions: RuleCondition[], join: 'and' | 'or', fields: PlaygroundField[], when: 'match' | 'show' = 'match', use?: UseId): string {
  const used = conditions.filter((c) => c.key);
  // `x in ("a") or y` reads the `or y` as part of the test, so a joined `in` gets brackets
  const parts = used.map((c) => {
    const feel = conditionToFeel(c, fields.find((f) => f.key === c.key), use);
    return c.op === 'is one of' && used.length > 1 ? `(${feel})` : feel;
  });
  if (!parts.length) return '=';
  const guarded = parts.length === 1 && use === 'hide' && ['>', '>=', '<', '<='].includes(used[0].op);
  const body = guarded ? parts[0].slice(1, -1) : parts.length === 1 ? parts[0] : parts.join(` ${join} `);
  return when === 'show' ? `=not(${body})` : `=${body}`;
}

// ---------- prompt for the reader's own AI ----------

const DOCS = 'https://samabaasi.github.io/formjs';

/** A prompt for any chat assistant: the form's fields, the property, the reader's sentence and the rules. */
export function buildPrompt(input: { fields: PlaygroundField[]; use: UseId; target?: string; sentence: string; expression?: string; docsBase?: string }): string {
  const base = input.docsBase || DOCS;
  const useLabel = USES.find((u) => u.id === input.use)!.label;
  const fieldLines = input.fields.map((f) => {
    const opts = f.options?.length ? ` options: ${f.options.map((o) => JSON.stringify(o)).join(', ')}` : '';
    return `- ${f.key} (${f.host ? 'record data' : f.type}${f.subtype ? `/${f.subtype}` : ''})${opts}`;
  });
  return [
    `Write one FEEL expression for a bpmn-io Form.js form (Form Logics extension).`,
    ``,
    `Property: ${useLabel}${input.target ? ` on the field "${input.target}"` : ''}. ${input.use === 'binding' ? 'The result is the field\'s value.' : 'The rule is on when the result is true.'}${input.use === 'hide' ? ' Hide is negative logic: write when the field must be HIDDEN. A null result also hides, so guard an empty field: write x != null and x > 5, not x > 5.' : ''}`,
    `What I want: ${input.sentence.trim() || '(describe the rule here)'}`,
    ``,
    `Fields and values the expression can read:`,
    ...fieldLines,
    `- now(), today()`,
    ...(input.expression && stripEquals(input.expression) ? [``, `My current attempt: ${input.expression}`] : []),
    ``,
    `Rules:`,
    `- Answer with the expression only, starting with "=". FEEL only, no JavaScript.`,
    `- Use only the field keys and option values above, exactly (case matters).`,
    `- Use not(x in (...)), never "x not in (...)". For lists use list contains(x, "v"), never contains() or "=".`,
    `- An empty field is null (or "" for text). Compare dates as date-times, not with date().`,
    ``,
    `Docs: ${base}/llms.txt · ${base}/docs/reference/feel-traps.md · ${base}/docs/reference/feel-examples.md`,
    `Then paste the expression into the FEEL playground (${base}/feel) to test it.`
  ].join('\n');
}

export { RECORD_KEYS };
