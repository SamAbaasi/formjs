/**
 * What a form does with the values that are in it: which fields are hidden, locked, required or refused, and by
 * which rule. It follows Form.js 2.3.0 step by step, without a browser, so the site and the MCP server can both
 * ask it; tests/unit/formState.test.ts compares it with the running form.
 *
 *  - Data: a field without a value gets its default, or the empty value of its type.
 *  - Hide: a rule sees the data without the values of hidden fields. Such a field falls back to the value it had
 *    when the form was opened, so it is not always empty.
 *  - Required, limits and patterns are only checked on fields that are shown and not disabled in the schema.
 *  - `extended` adds the rules of the Form Logics extension. They see all data, also of hidden fields, and what the
 *    app hands in (`host`).
 */
import { evaluate, unaryTest } from '@bpmn-io/feelin';
import { buildFeelContext, normalizeHostContext, type HostContext } from '../formjs/feel/context';
import { evaluateFeel, hides, toBoolean } from '../formjs/feel/engine';
import { isLockable } from '../formjs/runtime/lock';
import { identifierOf } from '../formjs/runtime/schema';
import { fieldAt, type FormField, type OpenForm } from './formFile';

export interface Situation {
  /** the values that are in the form now; what is left out is empty, or the default */
  data?: Record<string, unknown>;
  /** the data the form was opened with */
  initial?: Record<string, unknown>;
  /** the form runs with the Form Logics extension */
  extended?: boolean;
  /** what the app hands to the rules of the extension */
  host?: HostContext;
  /** the whole form is read only, or disabled */
  readOnly?: boolean;
  disabled?: boolean;
}

/** Why something is so: a switch in the schema, a rule, or the form as a whole. */
export interface Cause { kind: 'switch' | 'rule' | 'form'; key: string; /** the place of the component it is written on */ at: string; /** the place of the component it works on, when that is another one: a group around the field, or a field with the same key */ on?: string; expression?: string; result?: unknown; extension?: boolean }

export interface FieldState {
  field: FormField;
  /** the row, in a list (from 0; one number per list around it) */
  row: number[];
  /** where its value is in the data */
  path: (string | number)[];
  value: unknown;
  hidden: Cause[];
  readonly: Cause[];
  disabled: Cause[];
  required: Cause[];
  /** what the form says under the field when it is submitted */
  errors: string[];
  /** what the names in a rule on this field stand for */
  context: Record<string, unknown>;
}

export interface FormState { fields: FieldState[]; data: Record<string, unknown>; /** the values Form.js hands over at submit */ submitted: Record<string, unknown>; extended: boolean }

const PRESENTATION = ['text', 'html', 'image', 'spacer', 'separator', 'group', 'dynamiclist', 'iframe', 'table', 'documentPreview', 'button', 'default'];
const EMPTY: Record<string, unknown> = { textfield: '', textarea: '', checkbox: false, checklist: [], taglist: [], fileupload: [], gridfield: [] };
export const holdsValue = (c: any) => typeof c?.key === 'string' && !!c.key && !PRESENTATION.includes(c.type);
export const isRule = (v: unknown): v is string => typeof v === 'string' && v.startsWith('=');
const isList = (c: any) => c.type === 'dynamiclist';
const repeats = (c: any) => isList(c) && c.isRepeating !== false;
const plain = (v: unknown): v is Record<string, any> => Object.prototype.toString.call(v) === '[object Object]';
const none = (v: unknown) => v === undefined || v === null || v === '';

type Path = (string | number)[];
const get = (o: any, path: Path) => path.reduce((x, k) => (x === undefined || x === null ? undefined : x[k]), o);
function set(o: any, path: Path, value: unknown) {
  path.forEach((k, i) => {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') throw new Error('This name cannot be used as a key.');
    if (i === path.length - 1) { if (value === undefined) delete o[k]; else o[k] = value; return; }
    if (o[k] === undefined || o[k] === null || typeof o[k] !== 'object') o[k] = typeof path[i + 1] === 'number' ? [] : {};
    o = o[k];
  });
}
/** `over` on top of `under`; a list replaces a list. */
function merge(under: any, over: any): any {
  if (!plain(over)) return under;
  for (const [k, v] of Object.entries(over)) if (k !== '__proto__') under[k] = plain(v) ? merge(plain(under[k]) ? under[k] : {}, v) : v;
  return under;
}

// ---------- rules ----------

const run = (f: typeof evaluate, rule: string, context: Record<string, unknown>): unknown => { try { return (f(rule.slice(1), context as any) as any)?.value; } catch { return null; } };
/** A Hide or Read only rule, as Form.js runs it. */
export const testRule = (rule: string, context: Record<string, unknown>) => run(unaryTest as any, rule, context) === true;
/** Any other rule, as Form.js runs it. */
export const valueOfRule = (rule: string, context: Record<string, unknown>) => run(evaluate, rule, context);

interface Scope { self: any; parent: any; i: number[] }
const contextOf = ({ self, parent, i }: Scope, data: Record<string, unknown>) => ({ this: self, parent, i, ...data, _this_: self, _parent_: parent, _i_: i });

// ---------- data ----------

const numeric = (v: unknown) => (typeof v === 'number' || typeof v === 'string') && v !== '' && !Number.isNaN(Number(v));
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
const oneLine = (v: unknown) => (Array.isArray(v) || plain(v) || none(v) ? '' : String(v));
function optionValues(c: any, data: any): unknown[] | null {
  if (c.valuesExpression || c.dropdown_config) return null; // checked by the field itself, later
  const list = c.valuesKey ? data?.[c.valuesKey] : c.values;
  return Array.isArray(list) ? list.map((o: any) => (o && typeof o === 'object' ? o.value : o)) : [];
}
/** A value that does not fit the type is dropped when the form is opened. */
function clean(c: any, value: unknown, data: any, extended: boolean): unknown {
  switch (c.type) {
    case 'textfield': return typeof value === 'string' ? value.replace(/[\r\n\t]/g, ' ') : oneLine(value);
    case 'textarea': return oneLine(value);
    case 'checkbox': return value === true;
    case 'number': return !numeric(value) ? null : c.serializeToString ? String(value) : Number(value);
    case 'select': case 'radio': { const all = optionValues(c, data); return !all || all.some((v) => same(v, value)) ? value : null; }
    case 'checklist': case 'taglist': { const all = optionValues(c, data); return !all ? value : Array.isArray(value) ? value.filter((v) => all.some((x) => same(x, v))) : []; }
    case 'datetime': {
      if (typeof value !== 'string') return null;
      if (extended) {
        // the date field of the extension keeps "2026-01-31 10:00:00", with a space
        const [, day, time] = value.match(/^(\d{4}-\d{2}-\d{2})?(?:[T ]?(\d{2}:\d{2}(?::\d{2})?))?/) || [];
        const clock = time && (time.length === 5 ? `${time}:00` : time);
        if (c.subtype === 'time') return clock || null;
        return !day ? null : c.subtype === 'datetime' ? `${day} ${clock || '00:00:00'}` : day;
      }
      if (c.subtype === 'time') return /^\d{2}:\d{2}/.test(value) ? value : null;
      return Number.isNaN(Date.parse(value)) || (c.subtype !== 'date' && !/T\d{2}:\d{2}/.test(value)) ? null : value;
    }
    default: return value;
  }
}

/** The data a form has right after it was opened with `data`. */
export function openedWith(schema: any, data: Record<string, unknown> = {}, extended = false): Record<string, unknown> {
  const out = structuredClone(data);
  const walk = (list: any[], base: Path) => list.forEach((c) => {
    if (!c || typeof c !== 'object') return;
    if (holdsValue(c)) {
      const path = [...base, ...c.key.split('.')];
      const given = get(data, path);
      const value = given === undefined ? undefined : clean(c, given, data, extended);
      set(out, path, structuredClone(value !== undefined ? value : c.defaultValue !== undefined ? c.defaultValue : c.type in EMPTY ? EMPTY[c.type] : null));
    }
    if (!Array.isArray(c.components)) return;
    const path = [...base, ...(typeof c.path === 'string' && c.path ? c.path.split('.') : [])];
    if (!repeats(c)) { walk(c.components, path); return; }
    const given = get(data, path);
    const rows = (Array.isArray(given) ? given : Array.from({ length: Math.max(0, Number(c.defaultRepetitions ?? 1)) || 0 }, () => ({}))).map((r) => (plain(r) ? r : {}));
    set(out, path, structuredClone(rows));
    rows.forEach((_, n) => walk(c.components, [...path, n]));
  });
  walk(schema.components || [], []);
  return out;
}

/** The data without the values of hidden fields, the way Form.js clears them before a rule is run. */
function withoutHidden(schema: any, data: Record<string, unknown>): Record<string, unknown> {
  const out = structuredClone(data);
  const clear = (path: Path) => {
    const p = [...path];
    for (;;) {
      const parent = get(out, p.slice(0, -1));
      if (Array.isArray(parent)) parent[Number(p[p.length - 1])] = null; else set(out, p, undefined);
      p.pop();
      const above = p.length ? get(out, p) : null;
      if (!p.length || !((plain(above) && !Object.keys(above).length) || (Array.isArray(above) && above.every((x) => x === null || x === undefined)))) return;
    }
  };
  const walk = (list: any[], base: Path, scope: Scope, hidden: boolean) => list.forEach((c) => {
    if (!c || typeof c !== 'object') return;
    const inside = Array.isArray(c.components);
    if (!holdsValue(c) && !inside) return;
    const off = hidden || (isRule(c.conditional?.hide) && testRule(c.conditional.hide, contextOf(scope, data)));
    if (holdsValue(c)) { if (off) clear([...base, ...c.key.split('.')]); return; }
    const path = [...base, ...(typeof c.path === 'string' && c.path ? c.path.split('.') : [])];
    if (!isList(c)) { walk(c.components, path, scope, off); return; }
    if (off) { if (path.length) clear(path); return; }
    const rows = get(data, path);
    if (Array.isArray(rows)) rows.forEach((row, n) => walk(c.components, [...path, n], { self: row, parent: scope.self, i: [...scope.i, n + 1] }, false));
  });
  walk(schema.components || [], [], { self: data, parent: null, i: [] }, false);
  return out;
}

// ---------- what the form refuses ----------

const EMAIL = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
const PHONE = /(\+|00)(297|93|244|1264|358|355|376|971|54|374|1684|1268|61|43|994|257|32|229|226|880|359|973|1242|387|590|375|501|1441|591|55|1246|673|975|267|236|1|61|41|56|86|225|237|243|242|682|57|269|238|506|53|5999|61|1345|357|420|49|253|1767|45|1809|1829|1849|213|593|20|291|212|34|372|251|358|679|500|33|298|691|241|44|995|44|233|350|224|590|220|245|240|30|1473|299|502|594|1671|592|852|504|385|509|36|62|44|91|246|353|98|964|354|972|39|1876|44|962|81|76|77|254|996|855|686|1869|82|383|965|856|961|231|218|1758|423|94|266|370|352|371|853|590|212|377|373|261|960|52|692|389|223|356|95|382|976|1670|258|222|1664|596|230|265|60|262|264|687|227|672|234|505|683|31|47|977|674|64|968|92|507|64|51|63|680|675|48|1787|1939|850|351|595|970|689|974|262|40|7|250|966|249|221|65|500|4779|677|232|503|378|252|508|381|211|239|597|421|386|46|268|1721|248|963|1649|235|228|66|992|690|993|670|676|1868|216|90|688|886|255|256|380|598|1|998|3906698|379|1784|58|1284|1340|84|678|681|685|967|27|260|263)(9[976]\d|8[987530]\d|6[987]\d|5[90]\d|42\d|3[875]\d|2[98654321]\d|9[8543210]|8[6421]|6[6543210]|5[87654321]|4[987654310]|3[9643210]|2[70]|7|1)\d{4,20}$/;
const DECIMAL = /^(-?)(\d+(?:\.\d*)?|\.\d+)(?:e([+-]?\d+))?$/i;
export const isDecimal = (v: unknown) => DECIMAL.test(String(v));
/** An exact decimal number as whole units and the number of places behind the point. */
function decimal(v: unknown): { units: bigint; places: number } | null {
  const m = String(v).match(DECIMAL);
  if (!m) return null;
  const [whole, part = ''] = m[2].split('.');
  let places = part.length - Number(m[3] || 0);
  if (Math.abs(places) > 400) return null;
  let units = BigInt(`${whole}${part}` || '0');
  if (places < 0) { units *= 10n ** BigInt(-places); places = 0; }
  while (places > 0 && units % 10n === 0n) { units /= 10n; places--; }
  return { units: m[1] ? -units : units, places };
}
const written = (units: bigint, places: number) => {
  const digits = String(units < 0n ? -units : units).padStart(places + 1, '0');
  const text = places ? `${digits.slice(0, -places)}.${digits.slice(-places)}`.replace(/\.?0+$/, '') : digits;
  return units < 0n && text !== '0' ? `-${text}` : text;
};
const both = (a: { units: bigint; places: number }, b: { units: bigint; places: number }) => { const p = Math.max(a.places, b.places); return [a.units * 10n ** BigInt(p - a.places), b.units * 10n ** BigInt(p - b.places), BigInt(p)]; };

export function errorsOf(c: any, value: unknown, context: Record<string, unknown>, required: boolean): string[] {
  const out: string[] = [];
  if (c.type === 'number') {
    if (value === 'NaN') out.push('Value is not a number.');
    else if (value) {
      const n = decimal(value);
      if (n && c.decimalDigits >= 0 && n.places > c.decimalDigits) out.push(Number(c.decimalDigits) === 0 ? 'Value is expected to be an integer.' : Number(c.decimalDigits) === 1 ? 'Value is expected to have at most 1 decimal digit.' : `Value is expected to have at most ${c.decimalDigits} decimal digits.`);
      const step = c.increment ? decimal(c.increment) : null;
      if (n && step && step.units !== 0n) {
        const [a, b, p] = both(n, step);
        if (a % b !== 0n) out.push(`Please select a valid value, the two nearest valid values are ${written(a - (a % b), Number(p))} and ${written(a - (a % b) + b, Number(p))}.`);
      }
    }
  }
  const v = c.validate;
  if (!v && !required) return out;
  const limit = (key: string) => { const raw = v?.[key]; const now = isRule(raw) ? valueOfRule(raw, context) : raw; return now === null ? undefined : now; };
  if (v?.pattern && value) {
    let fits = true;
    try { fits = new RegExp(v.pattern).test(String(value)); } catch { /* the form itself stops here; the check of the form names it */ }
    if (!fits) out.push(v.patternErrorMessage || `Field must match pattern ${v.pattern}.`);
  }
  if (required && ((c.type === 'checkbox' && value === false) || none(value) || (Array.isArray(value) && !value.length))) out.push('Field is required.');
  if (value || value === 0) {
    for (const [key, low] of [['min', true], ['max', false]] as const) {
      const edge = limit(key);
      if (edge === undefined) continue;
      const a = decimal(value);
      const b = decimal(edge);
      if (!a || !b) { out.push(`${low ? 'Min' : 'Max'} validation value is not a valid number.`); continue; }
      const [x, y] = both(a, b);
      if (low ? x < y : x > y) out.push(`Field must have ${low ? 'minimum' : 'maximum'} value of ${edge}.`);
    }
  }
  if (typeof value === 'string' && value) {
    const length = value.trim().length;
    const min = limit('minLength'), max = limit('maxLength');
    if (min !== undefined && length < Number(min)) out.push(`Field must have minimum length of ${min}.`);
    if (max !== undefined && length > Number(max)) out.push(`Field must have maximum length of ${max}.`);
    if (v?.validationType === 'email' && !EMAIL.test(value)) out.push('Field must be a valid email.');
    if (v?.validationType === 'phone' && !PHONE.test(value)) out.push('Field must be a valid international phone number. (e.g. +4930664040900)');
  }
  return out;
}

// ---------- the state ----------

const has = (list: Cause[]) => list.length > 0;
export const isHidden = (s: FieldState) => has(s.hidden);
export const isLocked = (s: FieldState) => has(s.readonly) || has(s.disabled);

/** The state of every field, in every row, in one situation. */
export function stateOf(form: OpenForm, { data = {}, initial = {}, extended = false, host = {}, readOnly = false, disabled = false }: Situation = {}): FormState {
  const { schema } = form;
  const first = openedWith(schema, initial, extended);
  let now = openedWith(schema, merge(structuredClone(initial), data), extended);
  const computed = new Set<string>();
  let fields: Seen[] = [];
  // a computed field writes its value, and the rules run again with it: once for each field, as in Form.js
  for (;;) {
    fields = look(form, now, merge(structuredClone(first), withoutHidden(schema, now)), { extended, host, readOnly, disabled });
    const writes = fields.flatMap((s) => {
      const c = s.component;
      if (c.type !== 'expression' || has(s.hidden) || c.computeOn === 'presubmit') return [];
      const value = isRule(c.expression) ? valueOfRule(c.expression, s.context) : c.expression;
      const id = JSON.stringify(s.path);
      if (same(value, s.value) || computed.has(id)) return [];
      computed.add(id);
      return [{ path: s.path, value }];
    });
    if (!writes.length) break;
    now = structuredClone(now);
    for (const w of writes) set(now, w.path, w.value);
  }
  const submitted: Record<string, unknown> = {};
  for (const s of fields) if (holdsValue(s.component) && inPlace(s) && !s.component.disabled) set(submitted, s.path, structuredClone(s.value));
  return { fields: fields.map(({ component, ...s }) => s), data: now, submitted, extended };
}

const EXTENSION_RULES = ['conditional.hide', 'readonlyExpression', 'disabledExpression', 'requiredExpression'];
const ROW = /(^|[^\w.])(this|parent|_this_|_parent_|_i_)\b/;
/** For each rule of the extension: which field answers for a key. A rule that reads its own list row is left out, as there. */
function rulesByKey(form: OpenForm) {
  const out: Record<string, Map<string, { at: string; expression: string | null; flag: boolean }>> = Object.fromEntries(EXTENSION_RULES.map((k) => [k, new Map()]));
  for (const f of form.fields) {
    const c = f.at.split('.').reduce((x: any, i) => x.components[Number(i)], form.schema);
    const id = identifierOf(c);
    if (!id) continue;
    for (const key of EXTENSION_RULES) {
      const raw = key === 'conditional.hide' ? c.conditional?.hide : c[key] ?? (key === 'readonlyExpression' && isRule(c.readonly) ? c.readonly : undefined);
      const expression = typeof raw === 'string' && raw.trim() ? (isRule(raw.trim()) ? raw.trim() : `=${raw.trim()}`) : null;
      if ((key === 'conditional.hide' && !raw) || (f.scope.length && ROW.test(expression || ''))) continue;
      out[key].set(id, { at: f.at, expression, flag: (key === 'readonlyExpression' && c.readonly === true) || (key === 'disabledExpression' && c.disabled === true) });
    }
  }
  return out;
}

type Seen = FieldState & { component: any };
/** A field that only a rule of the extension hides stays a field of the form: it is checked and submitted. */
const inPlace = (s: FieldState) => s.hidden.every((h) => h.extension && h.on === s.field.at);
function look(form: OpenForm, data: Record<string, unknown>, seen: Record<string, unknown>, o: { extended: boolean; host: HostContext; readOnly: boolean; disabled: boolean }): Seen[] {
  const out: Seen[] = [];
  const known = o.extended ? buildFeelContext(data, { schema: form.schema, host: normalizeHostContext(o.host) }) : {};
  const owners = o.extended ? rulesByKey(form) : null;
  /** a rule of the extension has one answer for each key: of two fields with the same key, the last one decides */
  const extra = (c: any, key: string, on: string): Cause[] => {
    const rule = owners?.[key].get(identifierOf(c)!);
    if (!rule) return [];
    if (!rule.expression) return rule.flag && rule.at !== on ? [{ kind: 'switch', key: key.replace('Expression', ''), at: rule.at, on, extension: true }] : [];
    const cause = { kind: 'rule' as const, key, at: rule.at, on, expression: rule.expression, extension: true };
    if (key === 'conditional.hide') return hides(rule.expression, known) ? [{ ...cause, result: true }] : [];
    const r = evaluateFeel(rule.expression, known);
    return r.ok && toBoolean(r.value) ? [{ ...cause, result: r.value }] : [];
  };
  const walk = (list: any[], at: string, base: Path, scope: Scope, row: number[], above: Cause[]) => list.forEach((c, n) => {
    const here = at ? `${at}.${n}` : String(n);
    const field = fieldAt(form, here);
    if (!c || typeof c !== 'object' || !field) return;
    const context = contextOf(scope, seen);
    const own = isRule(c.conditional?.hide) && testRule(c.conditional.hide, context) ? [{ kind: 'rule' as const, key: 'conditional.hide', at: here, expression: c.conditional.hide, result: true }] : [];
    const hidden: Cause[] = [...above, ...(own.length ? own : extra(c, 'conditional.hide', here))];
    const path = holdsValue(c) ? [...base, ...c.key.split('.')] : [...base, ...(typeof c.path === 'string' && c.path ? c.path.split('.') : [])];
    const s: Seen = { component: c, field, row, path, value: holdsValue(c) ? get(data, path) : undefined, hidden, readonly: [], disabled: [], required: [], errors: [], context };
    if (holdsValue(c) || c.type === 'button' || isList(c)) {
      const lockable = isLockable(c.type || '', { keyed: holdsValue(c), group: c.type === 'button' ? 'action' : undefined });
      if (o.readOnly) s.readonly.push({ kind: 'form', key: 'readOnly', at: '' });
      else if (isRule(c.readonly)) { if (testRule(c.readonly, context)) s.readonly.push({ kind: 'rule', key: 'readonly', at: here, expression: c.readonly, result: true }); }
      else if (c.readonly) s.readonly.push({ kind: 'switch', key: 'readonly', at: here });
      if (lockable && !o.readOnly) s.readonly.push(...extra(c, 'readonlyExpression', here));
      if (!o.readOnly) {
        if (o.disabled) s.disabled.push({ kind: 'form', key: 'disabled', at: '' });
        if (c.disabled) s.disabled.push({ kind: 'switch', key: 'disabled', at: here });
        if (lockable) s.disabled.push(...extra(c, 'disabledExpression', here));
      }
      const mine = owners?.requiredExpression.get(c.key);
      if (mine?.expression && mine.at === here) s.required.push(...extra(c, 'requiredExpression', here));
      else if (c.validate?.required) s.required.push({ kind: 'switch', key: 'validate.required', at: here });
      if (hidden.length) s.required = [];
      if (holdsValue(c) && inPlace(s) && !c.disabled) s.errors = errorsOf(c, s.value, context, has(s.required));
    }
    out.push(s);
    if (!Array.isArray(c.components)) return;
    if (!repeats(c)) { walk(c.components, here, path, scope, row, hidden); return; }
    const rows = get(data, path);
    const outer = contextOf(scope, plain(scope.self) ? scope.self : {});
    (Array.isArray(rows) ? rows : []).forEach((r, i) => walk(c.components, here, [...path, i], { self: r, parent: outer, i: [...scope.i, i + 1] }, [...row, i], hidden));
  });
  walk(form.schema.components || [], '', [], { self: seen, parent: null, i: [] }, [], []);
  return out;
}

/** Why the form cannot be sent now: what it refuses, and what stops the button. */
export function blockers(form: OpenForm, state: FormState): { field?: FieldState; message: string; /** nobody can fix it by filling in the form */ dead?: boolean }[] {
  const out: { field?: FieldState; message: string; dead?: boolean }[] = [];
  for (const s of state.fields) for (const message of s.errors) out.push({ field: s, message, dead: isLocked(s) || undefined });
  const buttons = state.fields.filter((s) => s.field.type === 'button' && ['submit', undefined].includes(form.schema && componentAction(form, s)));
  if (buttons.length && buttons.every((b) => isHidden(b) || isLocked(b))) for (const b of buttons) out.push({ field: b, message: isHidden(b) ? 'The button is hidden.' : 'The button is locked.' });
  return out;
}
const componentAction = (form: OpenForm, s: FieldState) => s.field.at.split('.').reduce((c: any, i) => c.components[Number(i)], form.schema).action;
