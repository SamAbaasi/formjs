/**
 * The Form Logics properties: which schema keys each one writes, and the pure logic of the
 * toggle-or-FEEL ("fx") switch. Shared by the editor entries and tools.applyExpression().
 *
 * Source: extention/DisabledEntry/DisabledEntry.js, ReadonlyEntry/ReadonlyEntry.js,
 * RequiredEntry/RequiredEntry.js, PersistentEntry/PersistentEntry.js,
 * ShowLatestValueEntry/ShowLatestValueEntry.js (the getValue/setValue pairs),
 * HideIfEntry/HideIfEntry.js, BindingEntry/BindingEntry.js and
 * LatestBindingEntry/LatestBindingEntry.js (the FEEL-only keys).
 *
 * Two deliberate fixes:
 * 1. One switch = one undoable command. The source called `editField` twice (expression
 *    key, then static key), so Undo had to be pressed twice and the first Undo left a
 *    half-switched field. `fxPatch()` returns every changed key in one object, which the
 *    entry passes to a single `editField(field, patch)` (= one `formField.edit` command).
 * 2. Leaving fx mode no longer turns a leftover expression into "on". The source did
 *    `!!value`, so `=false` became the string "false" and then `true`. Now a literal
 *    `true`/`false` keeps its meaning and anything else becomes false.
 */
import { INPUT_TYPES } from '../runtime/schema';

export type FxId = 'disabled' | 'readonly' | 'required' | 'persistent' | 'showLatestValue';

export interface FxProperty {
  id: FxId;
  label: string;
  /** static key, e.g. ['disabled'] or ['validate', 'required'] */
  staticPath: string[];
  /** FEEL key, e.g. 'disabledExpression' */
  expressionKey: string;
  types: string[];
  tooltip: string;
}

export const FX_PROPERTIES: FxProperty[] = [
  { id: 'disabled', label: 'Disabled', staticPath: ['disabled'], expressionKey: 'disabledExpression', types: [...INPUT_TYPES, 'button'],
    tooltip: 'Switch on, or click fx and write a FEEL rule, e.g. =status = "closed". A rule can only add the lock.' },
  { id: 'readonly', label: 'Read only', staticPath: ['readonly'], expressionKey: 'readonlyExpression', types: INPUT_TYPES,
    tooltip: 'Switch on, or click fx and write a FEEL rule, e.g. =status = "closed". A rule can only add the lock.' },
  { id: 'required', label: 'Required', staticPath: ['validate', 'required'], expressionKey: 'requiredExpression', types: INPUT_TYPES,
    tooltip: 'Switch on, or click fx and write a FEEL rule, e.g. =priority = "critical".' },
  { id: 'persistent', label: 'Persistent', staticPath: ['persistent'], expressionKey: 'persistentExpression', types: [...INPUT_TYPES, 'group', 'dynamiclist'],
    tooltip: 'Keep the value at submit even while the field is hidden. The host reads this.' },
  { id: 'showLatestValue', label: 'Show latest value', staticPath: ['showLatestValue'], expressionKey: 'showLatestValueExpression', types: INPUT_TYPES,
    tooltip: 'Ask the host to prefill this field with the latest value from the record history.' }
];

export type FeelOnlyId = 'hide' | 'binding' | 'latestBinding';

export interface FeelOnlyProperty {
  id: FeelOnlyId;
  label: string;
  path: string[];
  types: string[] | 'all';
  tooltip: string;
  entryId: (fieldId: string) => string;
}

export const FEEL_ONLY_PROPERTIES: FeelOnlyProperty[] = [
  { id: 'hide', label: 'Hide if', path: ['conditional', 'hide'], types: 'all', entryId: (id) => `hideIfExpression-${id}`,
    tooltip: 'form-js key conditional.hide. Hide when this is true, e.g. =request_type != "change".' },
  { id: 'binding', label: 'Binding', path: ['feelExpression'], types: INPUT_TYPES, entryId: (id) => `feel-expression-${id}`,
    tooltip: 'The field value is computed from this FEEL expression whenever the form changes.' },
  { id: 'latestBinding', label: 'Latest binding', path: ['latestBindingExpression'], types: INPUT_TYPES, entryId: (id) => `latest-binding-expression-${id}`,
    tooltip: 'Like Binding, but empty fields it names are read from the record history. Never clears the field.' }
];

/** All keys a property can be written under (for tools and the "Runtime state" tab). */
export const PROPERTY_KEYS: Record<string, { static?: string; expression: string }> = {
  disabled: { static: 'disabled', expression: 'disabledExpression' },
  readonly: { static: 'readonly', expression: 'readonlyExpression' },
  required: { static: 'validate.required', expression: 'requiredExpression' },
  persistent: { static: 'persistent', expression: 'persistentExpression' },
  showLatestValue: { static: 'showLatestValue', expression: 'showLatestValueExpression' },
  hide: { expression: 'conditional.hide' },
  binding: { expression: 'feelExpression' },
  latestBinding: { expression: 'latestBindingExpression' }
};

const getPath = (o: any, path: string[]) => path.reduce((v, k) => (v == null ? undefined : v[k]), o);

/** What the entry shows: the expression if there is one, otherwise the static boolean. */
export function readFx(field: any, spec: FxProperty): string | boolean {
  const expr = field?.[spec.expressionKey];
  if (typeof expr === 'string' && expr.trim()) return expr.trim().startsWith('=') ? expr.trim() : `=${expr.trim()}`;
  // Legacy: a FEEL string in the static `readonly` key.
  const legacy = getPath(field, spec.staticPath);
  if (spec.id === 'readonly' && typeof legacy === 'string' && legacy.trim().startsWith('=')) return legacy.trim();
  return legacy === true || (spec.id === 'required' && typeof legacy === 'string' && legacy.length > 0);
}

/** Fix 2: a value that leaves fx mode. Only a literal true/false keeps its meaning. */
export function staticBoolean(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') return value.trim().replace(/^=\s*/, '').toLowerCase() === 'true';
  return false;
}

/** The static key(s) to write for `on`. `false` removes the key, so the schema stays clean. */
export function staticPatch(field: any, spec: FxProperty, on: boolean): Record<string, unknown> {
  if (spec.staticPath.length === 1) return { [spec.staticPath[0]]: on ? true : undefined };
  // validate.required: rewrite the whole `validate` object (editField sets top-level keys)
  const validate = { ...(field?.validate || {}) };
  if (on) validate.required = true;
  else delete validate.required;
  return { validate: Object.keys(validate).length || field?.validate ? validate : undefined };
}

/**
 * Fix 1: every key one fx change writes, as ONE object for `editField(field, patch)`.
 * - "=expr"  -> the expression key, and the static key switched off;
 * - anything else -> the static key (see staticBoolean), and the expression key removed.
 */
export function fxPatch(field: any, spec: FxProperty, value: unknown): Record<string, unknown> {
  if (typeof value === 'string' && value.trim().startsWith('=') && value.trim().length > 1) {
    return { ...staticPatch(field, spec, false), [spec.expressionKey]: value.trim() };
  }
  return { ...staticPatch(field, spec, staticBoolean(value)), [spec.expressionKey]: undefined };
}

/** The patch for a FEEL-only property (hide, binding, latest binding). */
export function feelOnlyPatch(field: any, spec: FeelOnlyProperty, value: unknown): Record<string, unknown> {
  const text = typeof value === 'string' && value.trim() && value.trim() !== '=' ? value.trim() : undefined;
  if (spec.id === 'hide') {
    const conditional = { ...(field?.conditional || {}) };
    if (text) conditional.hide = text;
    else delete conditional.hide;
    return { conditional: Object.keys(conditional).length ? conditional : undefined };
  }
  return { [spec.path[0]]: text };
}

export function readFeelOnly(field: any, spec: FeelOnlyProperty): string {
  const v = getPath(field, spec.path);
  return typeof v === 'string' ? v : '';
}

export function appliesTo(types: string[] | 'all', type: string) {
  return type !== 'default' && (types === 'all' || types.includes(type));
}

// ---------- record auto-fill ----------

export const AUTOFILL_PARTS = ['behavior', 'condition', 'currentRecordFieldName', 'recordFieldKey', 'fieldName', 'populateOptions'] as const;
export type AutoFillPart = (typeof AUTOFILL_PARTS)[number];

/** Rewrite the whole `recordAutoFill` object in one command; clear it when behavior is empty. */
export function recordAutoFillPatch(field: any, part: AutoFillPart, value: unknown) {
  const config: Record<string, unknown> = { ...(field?.recordAutoFill || {}) };
  if (value === '' || value === undefined || value === false) delete config[part];
  else config[part] = value;
  if (part === 'behavior') {
    // A different behaviour uses different settings: keep only the shared ones.
    for (const k of ['currentRecordFieldName', 'recordFieldKey', 'fieldName', 'populateOptions']) delete config[k];
  }
  return { recordAutoFill: config.behavior ? config : undefined };
}
