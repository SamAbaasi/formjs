/**
 * A form the reader opens from a file, and the rules that go into it. No UI and no network here:
 * the file is read in the browser, a rule is checked, and a changed copy comes out.
 *
 * What Form.js 2.3 does itself, and what needs the Form Logics extension:
 *  - `conditional.hide` and `readonly` take a FEEL rule. Both are unary tests, so a null result
 *    counts as true: every comparison here is guarded against an empty field.
 *  - `valuesExpression` gives a select its options; it only works without static `values`.
 *  - `requiredExpression` and `disabledExpression` are read by the extension only.
 */
import { conditionToFeel, type PlaygroundField, type RuleCondition, type RuleOp } from '../feel/playground';
import { bothSides } from '../feel/bothSides';
import { stripEquals } from '../formjs/feel/engine';
import { fxPatch, FX_PROPERTIES } from '../formjs/editor/fxProperties';
import { validateFeel } from '../formjs/tools';
import { bare, FLIP, near, repairFeel } from './rules';

export interface FormOption { label: string; value: unknown }
export interface FormField {
  /** its place in the schema ("2.0" is the first component in the third one) */
  at: string;
  key?: string;
  /** the key, with the path of its groups (inside a list: from the row on) */
  name: string;
  label: string;
  /** the label as it is in the file, when it is too long to show */
  whole?: string;
  type: string;
  subtype?: string;
  options?: FormOption[];
  /** its value is a list */
  many?: boolean;
  /** the lists it sits in */
  scope: string[];
  parents: string[];
}
export interface OpenForm { name: string; schema: any; fields: FormField[]; indent: string; newline: boolean }

const MAX_BYTES = 3_000_000;
const NAME = /^[A-Za-z_]\w*(\.[A-Za-z_]\w*)*$/;
const NO_VALUE_TYPES = ['text', 'html', 'image', 'spacer', 'separator', 'group', 'dynamiclist', 'iframe', 'table', 'documentPreview', 'button', 'default', 'filepicker', 'fileupload', 'datatable', 'gridfield', 'imageannotate'];
const EDITABLE = ['textfield', 'textarea', 'number', 'select', 'radio', 'checkbox', 'checklist', 'taglist', 'datetime', 'filepicker', 'dropdown', 'fileupload', 'datatable', 'gridfield', 'imageannotate'];
const LISTS = ['checklist', 'taglist'];
const OPTION_TYPES = ['select', 'radio', 'checklist', 'taglist'];

const TYPE_NAMES: Record<string, string> = { textfield: 'text field', textarea: 'text area', dynamiclist: 'list', group: 'group', text: 'text', html: 'HTML', image: 'image', button: 'button', separator: 'separator', spacer: 'spacer' };

// ---------- open ----------

export function openForm(text: string, name: string): { ok: true; form: OpenForm } | { ok: false; why: string } {
  if (text.length > MAX_BYTES) return { ok: false, why: 'This file is larger than 3 MB. A form is much smaller.' };
  let schema: any;
  try { schema = JSON.parse(text.replace(/^\uFEFF/, '')); } catch (e: any) {
    if (/^\s*</.test(text)) return { ok: false, why: 'This is an XML file (a BPMN or DMN diagram?). Open the form file, it ends in .form or .json.' };
    return { ok: false, why: `This is not valid JSON: ${String(e?.message || e)}` };
  }
  if (!schema || typeof schema !== 'object' || !Array.isArray(schema.components)) return { ok: false, why: 'This JSON is not a Form.js form: it has no "components" list.' };
  const form = withFields({ name, schema, indent: text.match(/^\s*\{\r?\n([ \t]+)/)?.[1] ?? '', newline: /\n$/.test(text), fields: [] });
  if (!form.fields.length) return { ok: false, why: 'This form has no fields yet.' };
  return { ok: true, form };
}

/** The file to download: same formatting as the one that was opened. */
export const formText = (f: OpenForm) => JSON.stringify(f.schema, null, f.indent) + (f.newline ? '\n' : '');
export const downloadName = (name: string, what = 'with-rules') => name.replace(/(\.form|\.json)?$/i, (ext) => `-${what}${ext || '.form'}`);
export function saveFile(name: string, text: string, type = 'application/json') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const withFields = (f: OpenForm): OpenForm => ({ ...f, fields: listFields(f.schema) });

function listFields(schema: any): FormField[] {
  const out: FormField[] = [];
  const walk = (list: any[], at: string, path: string[], scope: string[], parents: string[]) => list.forEach((c, i) => {
    if (!c || typeof c !== 'object') return;
    const here = at ? `${at}.${i}` : String(i);
    const type = String(c.type || 'unknown');
    const key = typeof c.key === 'string' && c.key ? c.key : undefined;
    const f: FormField = { at: here, key, name: [...path, key || ''].filter(Boolean).join('.'), label: labelOf(c, type, key), type, scope, parents };
    const whole = textOf(c);
    if (whole.length > MOST_LABEL) f.whole = whole;
    const options = optionsOf(c);
    if (options) f.options = options;
    if (LISTS.includes(type) || c.dropdown_config?.is_multi === true) f.many = true;
    if (type === 'datetime') f.subtype = c.subtype || 'datetime';
    if (type !== 'default') out.push(f);
    if (Array.isArray(c.components)) {
      const list_ = type === 'dynamiclist';
      const inner = list_ ? [] : typeof c.path === 'string' && c.path ? [...path, c.path] : path; // in a list, names start again at the row
      walk(c.components, here, inner, list_ ? [...scope, here] : scope, [...parents, here]);
    }
  });
  walk(schema.components, '', [], [], []);
  return out;
}

const MOST_LABEL = 40;
function textOf(c: any): string {
  const plain = (s: unknown) => (typeof s === 'string' && !s.trim().startsWith('=') ? s.replace(/<[^>]*>|[#*_`]/g, ' ').replace(/\s+/g, ' ').trim() : '');
  return plain(c.label) || plain(c.dateLabel) || plain(c.timeLabel) || plain(c.text) || plain(c.content) || plain(c.alt);
}

function labelOf(c: any, type: string, key?: string) {
  const text = textOf(c);
  if (text) return text.length > MOST_LABEL ? `${text.slice(0, 38)}…` : text;
  return key || `${TYPE_NAMES[type] || type} ${c.id || ''}`.trim();
}

function optionsOf(c: any): FormOption[] | undefined {
  if (Array.isArray(c.values) && c.values.length) return c.values.map((v: any) => (v && typeof v === 'object' ? { label: String(v.label ?? v.value), value: v.value } : { label: String(v), value: v }));
  // the searchable dropdown of this guide keeps its own list
  const fixed = c.dropdown_config?.static_values;
  if (Array.isArray(fixed) && (c.dropdown_config.data_source || 'manual') === 'manual' && fixed.length) return optionsOf({ values: fixed });
  // options written by "Offer only …" below
  if (typeof c.valuesExpression !== 'string') return undefined;
  const found = [...c.valuesExpression.matchAll(/\{label: ("(?:[^"\\]|\\.)*"), value: ("(?:[^"\\]|\\.)*"|-?[\d.]+|true|false)\}/g)].map((m) => ({ label: JSON.parse(m[1]), value: JSON.parse(m[2]) }));
  const all = found.filter((o, i) => found.findIndex((x) => x.value === o.value) === i);
  return all.length ? all : undefined;
}

export const fieldAt = (f: OpenForm, at: string | undefined) => f.fields.find((x) => x.at === at);
/** "Priority (priority)" when the label alone does not say which field it is. */
export const showField = (f: FormField) => (f.key && f.key !== f.label ? `${f.label} (${f.key})` : f.label);

export function componentAt(schema: any, at: string): any {
  return at.split('.').reduce((c, i) => c.components[Number(i)], schema);
}

/** What a rule on `target` can read: fields with a value, outside every list or in a list row around the target. */
export function sourcesFor(form: OpenForm, target?: FormField): FormField[] {
  return form.fields.filter((s) => s.key && NAME.test(s.name) && !NO_VALUE_TYPES.includes(s.type)
    && s.at !== target?.at && !(target && s.parents.includes(target.at)) && nameIn(s, target) !== null);
}

/** How a rule on `target` reads `s`: Form.js puts the row in `this` and the row around it in `parent`. */
export function nameIn(s: FormField, target?: FormField): string | null {
  if (!s.scope.length) return s.name;
  const up = (target?.scope.length ?? -1) - s.scope.length;
  if (up < 0 || up > 1 || !s.scope.every((l, i) => target!.scope[i] === l)) return null;
  return `${up ? 'parent' : 'this'}.${s.name}`;
}

const feelField = (f: FormField, name = f.name): PlaygroundField => ({ key: name, label: f.label, type: f.many ? 'taglist' : f.type, subtype: f.subtype, options: f.options?.map((o) => o.value), optionLabels: f.options?.map((o) => o.label) });
/** The fields as the linter wants them: by the names a rule on `target` uses. */
const feelFields = (form: OpenForm, target?: FormField) => sourcesFor(form, target).map((f) => feelField(f, nameIn(f, target)!));
/** Every field, for the sentence reader. */
export const readerFields = (form: OpenForm) => form.fields.filter((f) => f.key).map((f) => feelField(f));
/** The value behind what somebody typed: an option may be called by its label. */
export const valueOf = (f: FormField, said: unknown) => (f.options?.some((o) => o.value === said) ? said : f.options?.find((o) => o.label.toLowerCase() === String(said).toLowerCase())?.value ?? said);

// ---------- a rule for the form ----------

export type Effect = 'show' | 'hide' | 'lock' | 'require' | 'disable' | 'offer';
/** `key` (and the value of "is before" / "is after") is the place of a field, see FormField.at */
export type Part = RuleCondition & { join: 'and' | 'or' | null; /** also true while the field is empty */ orEmpty?: boolean; /** the opposite of the test, which is also true while the field is empty */ not?: boolean };
const twoDates = (p: Part) => p.op === 'is before' || p.op === 'is after';
export interface Change {
  target: string;
  effect: Effect;
  parts: Part[];
  /** "offer": the option values that stay */
  options?: unknown[];
}

export const EFFECTS: { id: Effect; verb: string; when: string; key: string; extension: boolean; on: string; off: string }[] = [
  { id: 'show', verb: 'Show', when: 'only when', key: 'conditional.hide', extension: false, on: 'hidden', off: 'shown' },
  { id: 'hide', verb: 'Hide', when: 'when', key: 'conditional.hide', extension: false, on: 'hidden', off: 'shown' },
  { id: 'require', verb: 'Require', when: 'when', key: 'requiredExpression', extension: true, on: 'required', off: 'optional' },
  { id: 'lock', verb: 'Lock', when: 'when', key: 'readonly', extension: false, on: 'locked (read only)', off: 'can be edited' },
  { id: 'disable', verb: 'Disable', when: 'when', key: 'disabledExpression', extension: true, on: 'disabled', off: 'enabled' }
];
export const effectOf = (id: Effect) => EFFECTS.find((e) => e.id === id) || { id, verb: 'Offer', when: 'when', key: 'valuesExpression', extension: false, on: '', off: '' };

/** What an effect can be put on. */
export function targetsFor(form: OpenForm, effect: Effect): FormField[] {
  if (effect === 'offer') return form.fields.filter((f) => OPTION_TYPES.includes(f.type) && (f.options?.length || 0) > 1);
  if (effect === 'show' || effect === 'hide') return form.fields;
  return form.fields.filter((f) => EDITABLE.includes(f.type));
}

const text = (v: unknown) => JSON.stringify(v ?? '');

/** The condition of a change, true when it matches. */
export function conditionBody(form: OpenForm, target: FormField | undefined, parts: Part[]): string {
  const groups: string[][] = [];
  const name = (at: unknown) => { const f = fieldAt(form, String(at)); return (f && nameIn(f, target)) || 'null'; };
  for (const p of parts) {
    const field = fieldAt(form, p.key);
    // "in" reads everything after it as one test, so it gets brackets as soon as something follows
    const say = (q: Part) => conditionToFeel({ ...q, key: name(q.key), ...(twoDates(q) ? { value: name(q.value) } : {}) }, field && feelField(field), 'hide');
    const inList = (x: string) => (p.op === 'is one of' && (parts.length > 1 || p.orEmpty) ? `(${x})` : x);
    const feel = p.not ? `not(${bare(say(p))})` : p.orEmpty ? `(${inList(say(p))} or ${bare(say({ ...p, op: 'is empty' }))})` : inList(say(p));
    if (p.join === 'and' && groups.length) groups[groups.length - 1].push(feel);
    else groups.push([feel]);
  }
  return groups.map((g) => (g.length > 1 && groups.length > 1 ? `(${g.join(' and ')})` : g.join(' and '))).join(' or ');
}

/** The FEEL of a change, without the leading "=" and without what is already on the field. */
export function changeBody(form: OpenForm, c: Change): string {
  const target = fieldAt(form, c.target);
  const body = conditionBody(form, target, c.parts);
  if (c.effect === 'offer') {
    const all = target?.options || [];
    const list = (o: FormOption[]) => `[${o.map((x) => `{label: ${text(x.label)}, value: ${text(x.value)}}`).join(', ')}]`;
    return `if ${bare(body)} then ${list(all.filter((o) => c.options?.includes(o.value)))} else ${list(all)}`;
  }
  if (c.effect !== 'show') return bare(body);
  if (c.parts.length === 1 && c.parts[0].not) return bare(conditionBody(form, target, [{ ...c.parts[0], not: false }]));
  const flipped = c.parts.length === 1 && !c.parts[0].orEmpty && FLIP[c.parts[0].op];
  return flipped ? bare(conditionBody(form, target, [{ ...c.parts[0], op: flipped }])) : `not(${bare(body)})`;
}

/** The change in words: "Show Phone only when Priority is High". */
/** The label, with the key when another field has the same label. */
export const nameOf = (form: OpenForm, f: FormField) => (form.fields.some((x) => x !== f && x.label === f.label) ? showField(f) : f.label);

const FROM = '\u0001', TO = '\u0002';
/** Marks the name of a field in a sentence, so that it can be printed bold. */
export const mark = (name: string) => `${FROM}${name}${TO}`;
/** A marked sentence in pieces: every second one is the name of a field. */
export const markedParts = (text: string) => text.split(new RegExp(`${FROM}([^${TO}]*)${TO}`));

export function describe(form: OpenForm, c: Change, /** what to do with the name of a field, for example to print it bold */ mark: (name: string) => string = (n) => n): string {
  const target = fieldAt(form, c.target);
  const label = (at: string) => { const f = fieldAt(form, at); return mark(f ? nameOf(form, f) : at); };
  const valueOf = (p: Part) => {
    if (p.value === undefined || twoDates(p)) return p.value ? label(String(p.value)) : '';
    const options = fieldAt(form, p.key)?.options;
    return (Array.isArray(p.value) ? p.value : [p.value]).map((v) => options?.find((o) => o.value === v)?.label ?? String(v)).join(', ');
  };
  const say = (p: Part) => `${label(p.key)} ${(p.not && NOT_WORDS[p.op]) || OP_WORDS[p.op] || p.op} ${valueOf(p)}`.trim() + (p.orEmpty ? ' or is still empty' : '');
  // "and" binds first, so a mix of the two is said with brackets
  const groups: string[][] = [];
  for (const p of c.parts) { if (p.join === 'and' && groups.length) groups[groups.length - 1].push(say(p)); else groups.push([say(p)]); }
  const when = groups.map((g) => (g.length > 1 && groups.length > 1 ? `(${g.join(' and ')})` : g.join(' and '))).join(' or ');
  if (c.effect === 'offer') return `Offer only ${(target?.options || []).filter((o) => c.options?.includes(o.value)).map((o) => o.label).join(', ')} in ${label(c.target)} when ${when}`;
  const e = effectOf(c.effect);
  return `${e.verb} ${label(c.target)} ${e.when} ${when}`;
}
export const OP_WORDS: Partial<Record<RuleOp, string>> = {
  '>': 'is more than', '>=': 'is at least', '<': 'is less than', '<=': 'is at most', 'is filled': 'is filled in', contains: 'includes', 'does not contain': 'does not include',
  'is before now': 'is in the past', 'is after now': 'is in the future'
};

/** The opposite of a test on a number or a date. It is no plain "less than": it holds for an empty field too. */
export const NOT_WORDS: Partial<Record<RuleOp, string>> = {
  '>': 'is not more than', '>=': 'is not at least', '<': 'is not less than', '<=': 'is not at most',
  'is before now': 'is not in the past', 'is after now': 'is not in the future', 'is before': 'is not before', 'is after': 'is not after'
};
const NOT = 'not ';
/** The op of a draft without its "not ". */
export const plainOp = (op: string) => (op.startsWith(NOT) ? op.slice(NOT.length) : op);

// ---------- what is in the form already ----------

const RULE_KEYS = ['conditional.hide', 'readonly', 'readonlyExpression', 'disabledExpression', 'requiredExpression', 'persistentExpression', 'showLatestValueExpression', 'feelExpression', 'valuesExpression', 'expression'];
const read = (c: any, key: string) => { const v = key.split('.').reduce((o, k) => o?.[k], c); return typeof v === 'string' && v.trim().startsWith('=') ? v.trim() : null; };
function write(c: any, key: string, value: unknown) {
  if (key !== 'conditional.hide') { c[key] = value; return; }
  c.conditional = { ...(c.conditional || {}), hide: value };
}

export interface FoundRule {
  field: FormField;
  key: string;
  expression: string;
  problems: { level: 'error' | 'warning'; message: string; /** the rule with each option in the place of a value that is none */ choose?: { label: string; expression: string }[] }[];
  fixed: string | null;
  /** names that are no field of the form: set by the process, or always empty */
  outside: string[];
}

/** In a list row, a field of the same row is `this.key`; the bare key reads nothing. Finds the bare ones and writes them out. */
function inRow(form: OpenForm, on: FormField, body: string): { names: string[]; body: string } {
  const names: string[] = [];
  if (!on.scope.length) return { names, body };
  const outside = sourcesFor(form).map((f) => f.name.split('.')[0]);
  for (const f of form.fields.filter((x) => x.key && NAME.test(x.name) && x.scope.join() === on.scope.join())) {
    if (outside.includes(f.name.split('.')[0]) || (f.name === 'item' && body.includes('['))) continue; // "item" inside [ ] is the FEEL one
    const next = body.split(/("(?:[^"\\]|\\.)*")/).map((t, i) => (i % 2 ? t : t.replace(new RegExp(`(^|[^\\w.])(${f.name.replace(/\./g, '\\.')})(?![\\w(])`, 'g'), '$1this.$2'))).join('');
    if (next !== body) { names.push(f.name); body = next; }
  }
  return { names, body };
}

/** "urgent" is no option of priority: the same rule with each option that is one. */
function optionsInstead(form: OpenForm, rule: string, x: { message: string; from?: number; to?: number }) {
  const key = x.message.match(/is not an option of (\S+) \(/)?.[1];
  const options = form.fields.find((f) => f.key && (f.key === key || f.name === key))?.options || [];
  const body = stripEquals(rule);
  if (x.from === undefined || x.to === undefined || options.length > 8) return [];
  return options.filter((o) => typeof o.value === 'string').map((o) => ({ label: o.label, expression: `=${body.slice(0, x.from)}${JSON.stringify(o.value)}${body.slice(x.to)}` }));
}

/** Every rule in the form, checked: syntax, names, options and the known traps. */
export function rulesIn(form: OpenForm): FoundRule[] {
  let outside: string[] = [];
  const check = (e: string, on: FormField) => {
    const fields = feelFields(form, on);
    const self = on.key ? [feelField(on, nameIn(on, on)!)] : [];
    const roots = fields.filter((f) => f.key.includes('.')).map((f) => ({ key: f.key.split('.')[0], type: 'context' }));
    const c = validateFeel(e, [...fields, ...self, ...roots]);
    const bareNames = inRow(form, on, stripEquals(e)).names;
    const unknown = c.warnings.filter((x) => x.code === 'unknown-name').map((x) => x.message.match(/^"([^"]*)"/)?.[1] || '').filter((n) => n && !bareNames.includes(n));
    const typo = (n: string) => form.fields.find((f) => f.key && f.key !== n && f.key.length > 5 && near(n, f.key))?.key;
    outside = unknown.filter((n) => !typo(n));
    // code in a FEEL field gives an error per line; one is enough
    if (c.errors.length && /=>|\breturn\b|\b(const|let|var|function)\s/.test(e)) return [{ level: 'error' as const, message: 'This is JavaScript, not FEEL. Form.js cannot run it.' }];
    return [
      ...c.errors.slice(0, 1).map((x) => ({ level: 'error' as const, message: x.message })),
      ...unknown.filter(typo).map((n) => ({ level: 'warning' as const, message: `"${n}" is not a field of this form. Did you mean ${typo(n)}?` })),
      ...bareNames.map((n) => ({ level: 'warning' as const, message: `"${n}" is in the same list row. Write this.${n}, otherwise it is always empty.` })),
      ...c.warnings.filter((x) => x.code !== 'unknown-name').map((x) => ({ level: 'warning' as const, message: x.message, ...(x.code === 'option-unknown' ? { choose: optionsInstead(form, e, x) } : {}) }))
    ];
  };
  return form.fields.flatMap((field) => RULE_KEYS.flatMap((key) => {
    const expression = read(componentAt(form.schema, field.at), key);
    if (!expression) return [];
    const problems = check(expression, field);
    const names = outside;
    const repaired = '=' + inRow(form, field, repairFeel(stripEquals(expression))).body;
    return [{ field, key, expression, problems, fixed: problems.length && repaired !== expression && check(repaired, field).length < problems.length ? repaired : null, outside: names }];
  }));
}

export function setRule(form: OpenForm, at: string, key: string, expression: string): OpenForm {
  const schema = structuredClone(form.schema);
  write(componentAt(schema, at), key, expression);
  return withFields({ ...form, schema });
}

/** Writes schema keys of one component (`validate.min`); undefined takes a key away, and the object it was alone in. */
export function setKeys(form: OpenForm, at: string, keys: Record<string, unknown>): OpenForm {
  const schema = structuredClone(form.schema);
  const c = componentAt(schema, at);
  for (const [key, value] of Object.entries(keys)) {
    const [a, b] = key.split('.');
    if (!b) { if (value === undefined) delete c[a]; else c[a] = structuredClone(value); continue; }
    const inside = { ...(c[a] || {}) };
    if (value === undefined) delete inside[b]; else inside[b] = structuredClone(value);
    if (Object.keys(inside).length) c[a] = inside; else delete c[a];
  }
  return withFields({ ...form, schema });
}

/** The schema key a change goes to: a form that already uses the extension's key for Read only keeps using it. */
function keyFor(form: OpenForm, c: Change) {
  const component = componentAt(form.schema, c.target);
  return c.effect === 'lock' && component.readonlyExpression ? 'readonlyExpression' : effectOf(c.effect).key;
}

// ---------- fields that depend on each other ----------

const hideOf = (form: OpenForm, at: string) => read(componentAt(form.schema, at), 'conditional.hide');
const reads = (expression: string, name: string) => new RegExp(`(^|[^\\w.])${name.replace(/\./g, '\\.')}(?!\\w)`).test(expression.replace(/"(?:[^"\\]|\\.)*"/g, '""'));

/** A rule written on `holder`, in the names a rule on `reader` uses; null when it cannot be said there. */
function seenFrom(rule: string, holder: FormField, reader: FormField): string | null {
  const up = reader.scope.length - holder.scope.length;
  if (!holder.scope.length || up === 0) return rule;
  return up === 1 && !/\bparent\./.test(rule) ? rule.replace(/\bthis\./g, 'parent.') : null;
}

/** Everything that decides whether `f` is visible: its own Hide rule, those of its groups, and the fields they read. */
function hiddenBy(form: OpenForm, f: FormField, reader: FormField, seen = new Set<string>()): { rules: string[]; fields: Set<string> } {
  const rules: string[] = [];
  const fields = new Set<string>();
  if (seen.has(f.at)) return { rules, fields };
  seen.add(f.at);
  for (const at of [f.at, ...f.parents]) {
    fields.add(at);
    const rule = hideOf(form, at);
    const holder = fieldAt(form, at);
    if (!rule || !holder) continue;
    const mine = seenFrom(stripEquals(rule), holder, reader);
    if (mine) rules.push(mine);
    for (const s of sourcesFor(form, holder).filter((x) => reads(rule, nameIn(x, holder)!))) {
      const above = hiddenBy(form, s, reader, seen);
      above.fields.forEach((x) => fields.add(x));
      rules.push(...above.rules);
    }
  }
  return { rules: [...new Set(rules)], fields };
}

/** The places of the fields a rule on `target` reads. */
export const fieldsRead = (form: OpenForm, target: FormField, rule: string) => sourcesFor(form, target).filter((s) => reads(rule, nameIn(s, target)!)).map((s) => s.at);

// ---------- review and apply ----------

export interface Review {
  key: string;
  body: string;
  /** why it cannot be added */
  stop: string | null;
  notes: string[];
  extension: boolean;
  /** the rule that is on the field now */
  existing: string | null;
  /** fields the rule reads that can be hidden themselves, and the rules that hide them */
  upstream: { labels: string[]; rules: string[] } | null;
}

export function review(form: OpenForm, c: Change): Review {
  const target = fieldAt(form, c.target)!;
  const component = componentAt(form.schema, c.target);
  const key = keyFor(form, c);
  const body = changeBody(form, c);
  const hides = c.effect === 'show' || c.effect === 'hide';
  const sources = [...new Set(c.parts.flatMap((p) => (twoDates(p) ? [p.key, String(p.value)] : [p.key])))].map((k) => fieldAt(form, k)!).filter(Boolean);
  const out: Review = { key, body, stop: null, notes: [], extension: effectOf(c.effect).extension || key === 'readonlyExpression', existing: read(component, key), upstream: null };

  const errors = validateFeel('=' + body, feelFields(form, target)).errors;
  if (errors.length) out.stop = errors[0].message;
  const far = sources.find((s) => s.at !== target.at && nameIn(s, target) === null);
  if (far) out.stop = `${far.label} is in a list. Only a field in the same row can read it.`;
  const all: string[] = [];
  const labels: string[] = [];
  for (const s of sources) {
    const by = hiddenBy(form, s, target);
    if (hides && (s.at === target.at || by.fields.has(target.at))) {
      out.stop = s.at === target.at || s.parents.includes(target.at) ? `${s.label} would hide itself: while it is hidden it has no value, so the rule has nothing to read.` : `${s.label} is hidden by a rule that needs ${target.label}. The two would wait for each other. Use another field.`;
    }
    if (by.rules.length) { labels.push(s.label); all.push(...by.rules); }
  }
  if (labels.length) out.upstream = { labels, rules: [...new Set(all)] };
  if (c.effect === 'require' && component.validate?.required === true) out.notes.push(`${target.label} is always required now. The rule replaces that switch.`);
  if (c.effect === 'lock' && component.readonly === true) out.notes.push(`${target.label} is always read only now. The rule replaces that switch.`);
  if (c.effect === 'disable' && component.disabled === true) out.notes.push(`${target.label} is always disabled now. The rule replaces that switch.`);
  if (c.effect === 'offer' && out.existing) out.notes.push('This replaces the rule that gives the options now.');
  return out;
}

export interface ApplyChoice { existing: 'both' | 'replace'; upstream: boolean }

export function applyChange(form: OpenForm, c: Change, choice: ApplyChoice): OpenForm {
  const r = review(form, c);
  if (r.stop) throw new Error(r.stop);
  const wrap = (s: string) => `(${bare(s)})`;
  const parts = [
    ...(choice.upstream && r.upstream && (c.effect === 'show' || c.effect === 'hide') ? r.upstream.rules : []),
    ...(choice.existing === 'both' && r.existing && c.effect !== 'offer' ? [stripEquals(r.existing)] : []),
    r.body
  ].filter((x, i, a) => a.indexOf(x) === i);
  const expression = '=' + (parts.length === 1 ? parts[0] : parts.map(wrap).join(' or '));
  const schema = structuredClone(form.schema);
  const component = componentAt(schema, c.target);
  const fx = FX_PROPERTIES.find((p) => p.expressionKey === r.key);
  if (fx) {
    for (const [k, v] of Object.entries(fxPatch(component, fx, expression))) { if (v === undefined) delete component[k]; else component[k] = v; }
  } else write(component, r.key, expression);
  if (c.effect === 'offer') delete component.values; // static options win over the expression
  return withFields({ ...form, schema });
}

// ---------- the result in a table ----------

/** Runs a FEEL rule the way the form will: the page hands in the engine inside Form.js. */
export interface Engine { test(body: string, data: Record<string, unknown>): boolean; value(body: string, data: Record<string, unknown>): unknown }
export interface Row { given: string; result: string; on: boolean; /** the values of this row, to try in the live form */ data: Record<string, unknown> }

const iso = (days: number, date: boolean) => { const d = new Date(Date.now() + days * 86400000).toISOString(); return date ? d.slice(0, 10) : d.slice(0, 16) + 'Z'; };
const put = (data: Record<string, unknown>, name: string, value: unknown) => {
  const keys = name.split('.');
  let o: any = data;
  keys.slice(0, -1).forEach((k) => { o = o[k] ??= {}; });
  o[keys[keys.length - 1]] = value;
};

/** The values worth trying for one condition: those that match, one that does not, and empty. */
function tries(form: OpenForm, target: FormField, p: Part): { say: string; set: [string, unknown][] }[] {
  const f = fieldAt(form, p.key)!;
  const name = nameIn(f, target)!;
  const label = (v: unknown) => f.options?.find((o) => o.value === v)?.label ?? String(v);
  const empty = { say: `${f.label} is empty`, set: [[name, f.many ? [] : null]] as [string, unknown][] };
  const one = (v: unknown, say = `${f.label}: ${Array.isArray(v) ? v.map(label).join(', ') : label(v)}`) => ({ say, set: [[name, v]] as [string, unknown][] });
  const other = (used: unknown[]) => { const o = f.options?.find((x) => !used.includes(x.value)); return o ? [one(o.value)] : f.options ? [] : [one('something else')]; };
  if (f.type === 'checkbox') return [one(true, `${f.label}: checked`), one(false, `${f.label}: not checked`)];
  if (twoDates(p)) {
    const g = fieldAt(form, String(p.value))!;
    const gname = nameIn(g, target)!;
    const d = (n: number, x: FormField) => iso(n, x.subtype === 'date');
    return [
      { say: `${f.label} is earlier than ${g.label}`, set: [[name, d(-2, f)], [gname, d(2, g)]] },
      { say: `${f.label} is later than ${g.label}`, set: [[name, d(2, f)], [gname, d(-2, g)]] },
      { say: 'One of the two is empty', set: [[name, null], [gname, d(2, g)]] }
    ];
  }
  if (f.type === 'datetime') return [one(iso(-2, f.subtype === 'date'), `${f.label} is in the past`), one(iso(2, f.subtype === 'date'), `${f.label} is in the future`), empty];
  if (f.many) {
    const rest = f.options?.find((o) => o.value !== p.value)?.value;
    if (p.value === undefined) return [one([f.options?.[0]?.value ?? 'a value']), empty];
    return [one([p.value]), ...(rest !== undefined ? [one([rest]), one([p.value, rest])] : []), empty];
  }
  if (f.type === 'number') { const n = Number(p.value); return p.value === undefined || Number.isNaN(n) ? [one(5), empty] : [one(n - 1), one(n), one(n + 1), empty]; }
  if (p.value === undefined) return [one(f.options?.[0]?.value ?? 'some text'), empty];
  const used = Array.isArray(p.value) ? p.value : [p.value];
  return [...used.slice(0, 4).map((v) => one(v)), ...other(used), empty];
}

export function rowsFor(form: OpenForm, c: Change, engine: Engine, max = 12): Row[] {
  const body = changeBody(form, c);
  const e = effectOf(c.effect);
  const target = fieldAt(form, c.target)!;
  const keys = [...new Set(c.parts.map((p) => p.key))];
  let rows: { say: string[]; set: [string, unknown][] }[] = [{ say: [], set: [] }];
  for (const key of keys) {
    const mine = c.parts.filter((p) => p.key === key);
    const valued = mine.filter((p) => p.value !== undefined);
    const values = (valued.length ? valued : mine.slice(0, 1)).flatMap((p) => tries(form, target, p)).filter((t, i, a) => a.findIndex((x) => x.say === t.say) === i);
    rows = rows.flatMap((r) => values.map((v) => ({ say: [...r.say, v.say], set: [...r.set, ...v.set] })));
  }
  return bothSides(rows.slice(0, 200).map((r) => {
    const data: Record<string, unknown> = {};
    r.set.forEach(([k, v]) => put(data, k, v));
    if (c.effect === 'offer') {
      const list = engine.value(body, data) as { label?: string }[] | null;
      return { given: r.say.join(', '), result: Array.isArray(list) ? list.map((o) => o.label).join(', ') : 'no options', on: Array.isArray(list) && list.length < (target.options?.length || 0), data };
    }
    const on = engine.test(body, data);
    return { given: r.say.join(', '), result: on ? e.on : e.off, on, data };
  }), (r) => r.on, max);
}

// ---------- the sentence the reader fills in ----------

/** One condition as the page edits it. */
export interface Cond { field: string; op: string; value?: unknown; /** how it joins the condition before it, when that differs from the draft's own join */ join?: 'and' | 'or' }
export interface Draft { effect: Effect; target: string; join: 'and' | 'or'; conds: Cond[]; options: unknown[] }
export const OR_EMPTY = 'is or empty';

/** The comparisons offered for a field, in the words of the page. */
export function opsOf(form: OpenForm, f: FormField | undefined, target?: FormField, now = ''): { op: string; words: string }[] {
  // the opposites are only listed where a typed sentence brought one in
  if (plainOp(now) !== now) return [...opsOf(form, f, target), { op: now, words: NOT_WORDS[plainOp(now) as RuleOp] || now }];
  const say = (...ops: string[]) => ops.map((op) => ({ op, words: OP_WORDS[op as RuleOp] || op }));
  const empty = say('is empty', 'is filled');
  if (!f) return say('is');
  if (f.many) return [...say('contains', 'does not contain'), ...empty];
  if (f.type === 'checkbox') return say('is checked', 'is not checked');
  if (f.type === 'number') return [...say('is', 'is not', '>', '>=', '<', '<='), ...empty];
  if (f.type === 'datetime') return f.subtype === 'time' ? empty : [...say('is before now', 'is after now'), ...(otherDates(form, f, target).length ? say('is before', 'is after') : []), ...empty];
  return [...say('is', 'is not', 'is one of', 'is none of'), { op: OR_EMPTY, words: 'is still empty, or is' }, ...empty];
}
export const otherDates = (form: OpenForm, f: FormField, target?: FormField) => sourcesFor(form, target).filter((x) => x.type === 'datetime' && x.subtype !== 'time' && x.at !== f.at);
export const needsValue = (op: string) => !['is empty', 'is filled', 'is checked', 'is not checked', 'is before now', 'is after now'].includes(plainOp(op));

/** The filled-in sentence, or what is still missing in it. */
export function draftToChange(form: OpenForm, d: Draft): { change: Change } | { missing: string } {
  const target = fieldAt(form, d.target);
  if (!target) return { missing: 'Choose the field that changes.' };
  const parts: Part[] = [];
  for (const [i, c] of d.conds.entries()) {
    const f = fieldAt(form, c.field);
    if (!f) return { missing: 'Choose the field it depends on.' };
    const op = c.op === OR_EMPTY ? 'is' : plainOp(c.op);
    if (needsValue(op)) {
      const none = c.value === undefined || c.value === '' || (Array.isArray(c.value) && !c.value.length);
      if (none || ((op === 'is one of' || op === 'is none of') !== Array.isArray(c.value))) return { missing: `Choose a value for ${f.label}.` };
      if (f.type === 'number' && Number.isNaN(Number(c.value))) return { missing: `${f.label} needs a number.` };
    }
    parts.push({ key: f.at, op: op as RuleOp, ...(needsValue(op) ? { value: c.value } : {}), join: i ? c.join || d.join : null, ...(c.op === OR_EMPTY ? { orEmpty: true } : {}), ...(op !== c.op && c.op !== OR_EMPTY ? { not: true } : {}) });
  }
  if (!parts.length) return { missing: 'Choose the field it depends on.' };
  if (d.effect === 'offer') {
    const chosen = (target.options || []).filter((o) => d.options.includes(o.value));
    if (!chosen.length) return { missing: `Tick the options of ${target.label} that stay.` };
    if (chosen.length === target.options?.length) return { missing: 'All options are ticked, so nothing changes. Untick at least one.' };
  }
  return { change: { target: target.at, effect: d.effect, parts, ...(d.effect === 'offer' ? { options: d.options } : {}) } };
}

/** Up to eight example sentences, made from the fields of this very form. */
export function examplesFor(form: OpenForm): Draft[] {
  const out: Draft[] = [];
  const choice = (f: FormField) => !f.many && (f.options?.length || 0) > 1;
  const visible = form.fields.filter((f) => !['separator', 'spacer', 'button'].includes(f.type));
  const add = (effect: Effect, wants: ((f: FormField) => boolean)[], make: (f: FormField[]) => Cond[], options: (t: FormField) => unknown[] = () => []) => {
    const targets = targetsFor(form, effect).filter((t) => visible.includes(t));
    const order = (t: FormField) => form.fields.indexOf(t);
    // first choice: a field that has no example yet and depends on one above it, the way people read a form
    const attempts = [true, false].flatMap((fresh) => [true, false].flatMap((above) => targets.filter((t) => !fresh || !out.some((d) => d.target === t.at)).map((target) => ({ target, above }))));
    for (const { target, above } of attempts) {
      const from = sourcesFor(form, target).filter((x) => !above || order(x) < order(target));
      const picked: FormField[] = [];
      for (const want of wants) { const f = from.find((x) => !picked.includes(x) && want(x)); if (f) picked.push(f); }
      if (picked.length < wants.length) continue;
      const d: Draft = { effect, target: target.at, join: 'and', conds: make(picked), options: options(target) };
      const r = draftToChange(form, d);
      if ('change' in r && !review(form, r.change).stop && !review(form, r.change).existing) { out.push(d); return; }
    }
  };
  const v = (f: FormField, i = 0) => f.options![Math.min(i, f.options!.length - 1)].value;
  add('show', [choice], ([a]) => [{ field: a.at, op: 'is', value: v(a) }]);
  add('show', [(f) => choice(f) && f.options!.length > 2], ([a]) => [{ field: a.at, op: 'is one of', value: [v(a), v(a, 1)] }]);
  add('show', [choice, choice], ([a, b]) => [{ field: a.at, op: 'is', value: v(a) }, { field: b.at, op: 'is', value: v(b, 1) }]);
  add('hide', [choice], ([a]) => [{ field: a.at, op: OR_EMPTY, value: v(a, 1) }]);
  add('require', [(f) => !f.options && ['textfield', 'textarea', 'number'].includes(f.type)], ([a]) => [{ field: a.at, op: 'is empty' }]);
  add('lock', [(f) => f.type === 'datetime' && f.subtype !== 'time'], ([a]) => [{ field: a.at, op: 'is before now' }]);
  add('show', [(f) => !!f.many && !!f.options?.length], ([a]) => [{ field: a.at, op: 'contains', value: v(a) }]);
  add('offer', [choice], ([a]) => [{ field: a.at, op: 'is', value: v(a) }], (t) => t.options!.slice(0, Math.max(1, t.options!.length - 1)).map((o) => o.value));
  return out;
}
