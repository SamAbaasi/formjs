/**
 * Explains the running rules in plain English: for each field and property, the static
 * flag, the FEEL rule, its result, and what the field effectively is.
 * Used by the Studio's "Runtime state" tab and the Logic lab. Reads only the evaluators'
 * public methods.
 *
 * Source: new for this site (the effective-value logic is runtime/lock.ts, which FieldLock uses).
 */
import { isTemporal } from './feel/temporal';
import { feelString } from './feel/engine';
import type { RuleState } from './runtime/BooleanRuleEvaluator';
import { allComponents, identifierOf } from './runtime/schema';
import { isLockable, resolveFieldLock } from './runtime/lock';

export type LogicProperty = 'disabled' | 'readonly' | 'required' | 'hidden' | 'persistent';
export const LOGIC_PROPERTIES: LogicProperty[] = ['disabled', 'readonly', 'required', 'hidden', 'persistent'];

const EVALUATOR: Record<LogicProperty, string> = {
  disabled: 'disabledEvaluator',
  readonly: 'readonlyEvaluator',
  required: 'requiredEvaluator',
  hidden: 'hideEvaluator',
  persistent: 'persistentEvaluator'
};

export interface LogicRow {
  id: string;
  label: string;
  type: string;
  property: LogicProperty;
  static: boolean;
  expression: string | null;
  result: unknown;
  error: string | null;
  effective: boolean;
  /** short text for the Effective column, e.g. "read-only (form)" */
  effectiveText: string;
  why: string;
}

type GetService = (name: string) => any;

/** Show a FEEL value briefly: "true", "\"closed\"", "null", "[2 items]". */
export function formatValue(value: unknown): string {
  if (value === undefined) return '—';
  if (value === null) return 'null';
  if (typeof value === 'string') return JSON.stringify(value);
  if (isTemporal(value)) return feelString(value);
  if (Array.isArray(value)) return value.length <= 3 ? JSON.stringify(value) : `[${value.length} items]`;
  if (typeof value === 'object') return JSON.stringify(value).slice(0, 40);
  return String(value);
}

/** JSON for a FEEL context: dates as text, functions named. */
export function contextToJson(context: Record<string, unknown>): string {
  return JSON.stringify(context, (_key, v) => {
    if (typeof v === 'function') return `ƒ ${v.name || 'function'}()`;
    if (isTemporal(v) || (v && typeof v === 'object' && (v as any).isLuxonDuration)) return feelString(v);
    return v;
  }, 2);
}

function ruleText(s: RuleState) {
  if (!s.expression) return '';
  if (s.error) return `The rule ${s.expression} failed (${s.error}), so it counts as off.`;
  return `The rule ${s.expression} gives ${formatValue(s.result)}, so it is ${s.value ? 'on' : 'off'}.`;
}

/** One row for one field and property, or null when nothing is set. */
function explain(property: LogicProperty, s: RuleState, c: any, formReadonly: boolean, formDisabled: boolean, all: boolean, lockable = true): LogicRow | null {
  if (!all && !s.static && !s.expression && !(formReadonly && property === 'readonly' && c.key)) return null;
  const row = {
    id: s.id, label: c.label || c.text || s.id, type: c.type, property,
    static: s.static, expression: s.expression, result: s.result, error: s.error
  };
  const on = (yes: string, no: string, effective: boolean, why: string): LogicRow => ({ ...row, effective, effectiveText: effective ? yes : no, why });

  if ((property === 'readonly' || property === 'disabled') && !lockable) {
    // FieldLock wraps only fields a user edits (FieldLock.ts, lock.ts isLockable)
    return on('', 'not locked', false, `A ${c.type} is not locked: it only shows something or holds other fields, so FieldLock does not wrap it. Each field inside follows its own settings and rules.`);
  }
  if (property === 'readonly' || property === 'disabled') {
    const lock = resolveFieldLock({
      formReadonly,
      readonly: property === 'readonly' && s.static,
      disabled: property === 'disabled' && (s.static || formDisabled),
      ruleReadonly: property === 'readonly' && s.value,
      ruleDisabled: property === 'disabled' && s.value
    });
    const name = property === 'readonly' ? 'read-only' : 'disabled';
    if (formReadonly) {
      return property === 'readonly'
        ? on('read-only (form)', '', true, 'The whole form is read-only, so every field is read-only, whatever its own settings.')
        : on('', 'not disabled (form)', false, 'In a read-only form nothing is disabled: read-only wins, so values are still shown and submitted.');
    }
    const effective = property === 'readonly' ? lock.readonly : lock.disabled;
    const parts: string[] = [];
    if (s.static) parts.push(`The ${name} switch is on, so the field is ${name} whatever a rule says.`);
    if (property === 'disabled' && formDisabled && !s.static) parts.push('The whole form is disabled.');
    if (s.expression) parts.push(ruleText(s));
    if (!parts.length) parts.push(`Nothing makes it ${name}.`);
    return on(name, 'editable', effective, parts.join(' '));
  }

  const words: Record<string, [string, string]> = {
    required: ['required', 'optional'],
    hidden: ['hidden', 'shown'],
    persistent: ['kept at submit', 'not kept']
  };
  const [yes, no] = words[property];
  const parts: string[] = [];
  if (s.expression) {
    parts.push(ruleText(s));
    if (s.static) parts.push('A rule wins over the static switch.');
  } else {
    parts.push(s.static ? 'The static switch is on; there is no rule.' : 'Nothing is set.');
  }
  if (s.note) parts.push(`It is not ${yes}: ${s.note}.`);
  return on(yes, no, s.value, parts.join(' '));
}

/**
 * Every row for a running viewer. `get` reads a viewer service (FormLab.getViewerService
 * or form.get). `all` also lists properties with nothing set.
 */
export function collectLogicRows(get: GetService, options: { properties?: LogicProperty[]; all?: boolean } = {}): LogicRow[] {
  const { properties = LOGIC_PROPERTIES, all = false } = options;
  const access = get('formAccess');
  if (!access) return [];
  const schema = access.getSchema();
  const formReadonly = !!access.isReadOnly();
  const formDisabled = !!access.getProperties()?.disabled;
  const rows: LogicRow[] = [];
  for (const c of allComponents(schema?.components || [])) {
    const id = identifierOf(c);
    if (!id || c.type === 'default') continue;
    for (const property of properties) {
      const state: RuleState | undefined = get(EVALUATOR[property])?.getState(id);
      if (!state) continue;
      const lockable = isLockable(c.type || '', get('formFields')?.get?.(c.type)?.config || {});
      const row = explain(property, state, c, formReadonly, formDisabled, all, lockable);
      if (row) rows.push(row);
    }
  }
  return rows;
}
