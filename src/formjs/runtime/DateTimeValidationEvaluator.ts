/**
 * Date and time validation rules: `validation_rules: [{ expression, message }]` on datetime
 * fields, e.g. `=value > date and time(incident_started_at)` with "Must be after the start".
 *
 * Source: extention/Validation/DateTimeValidationEvaluator.js and
 * extention/Validation/DateTimeValidationValidator.js.
 *
 * Kept: a rule fails only when it gives `false`; a FEEL error also shows the rule's message;
 * the first failing rule wins; an empty field is not checked (that is Required's job);
 * `value` is the field's own value; for a time-only field `now()` is the time of day.
 *
 * Changed:
 * - One hook instead of three. form-js calls its `validator` service both when a field
 *   changes (`_update`) and on submit (`validate()`), so this module decorates
 *   `validator.validateFieldInstance` and the rule errors travel with form-js's own. The
 *   source wrapped `form.validate` 100 ms after `form.init`, wrote errors with `_setState`
 *   on every change, and ran `validate()` again on `submit`.
 * - Rules see the same FEEL context as every other rule (all fields, record data), plus
 *   `value`. The source gave them only the date fields, so `=value > today() or
 *   priority = "low"` could never see `priority`.
 * - Another field changing re-checks the rules that may read it (cross-field rules such as
 *   "resolved after started"), from the Form Logics scheduler, so the order is fixed.
 * - Fields hidden by a rule or disabled are not checked (form-js skips disabled fields on
 *   submit too).
 */
import { temporalKind, toFeelTemporal } from '../feel/temporal';
import { evaluateFeel, isExpression } from '../feel/engine';
import type { FeelContextProvider } from '../feel/context';
import type { FormAccess } from './formAccess';

export type ValidationRule = { expression?: string; message?: string };

type Instance = { id: string; valuePath: (string | number)[]; indexes?: Record<string, number> };

const isEmpty = (v: unknown) => v === null || v === undefined || v === '';

function setPath(data: Record<string, any>, path: (string | number)[], value: unknown) {
  const out: Record<string, any> = { ...data };
  let at: any = out;
  path.forEach((part, i) => {
    if (i === path.length - 1) at[part] = value;
    else at = at[part] = Array.isArray(at[part]) ? [...at[part]] : { ...(at[part] || {}) };
  });
  return out;
}

function timeOfDayNow() {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** The rules of a field (only date/time fields have them). */
export function validationRules(field: any): ValidationRule[] {
  if (!temporalKind(field)) return [];
  return Array.isArray(field?.validation_rules) ? field.validation_rules : [];
}

export class DateTimeValidationEvaluator {
  static $inject = ['formAccess', 'feelContextProvider', 'validator', 'formFieldRegistry', 'formFieldInstanceRegistry', 'injector'];
  /** The rule error each field showed last time (for cross-field re-checks). */
  private shown = new Map<string, string | null>();

  constructor(
    private access: FormAccess,
    private contextProvider: FeelContextProvider,
    private validator: any,
    private fields: any,
    private instances: any,
    private injector: { get(name: string, strict?: boolean): any }
  ) {
    const original = validator.validateFieldInstance.bind(validator);
    validator.validateFieldInstance = (instance: Instance, value: unknown) => {
      const errors: string[] = original(instance, value) || [];
      const message = this.check(instance, value);
      return message && !errors.includes(message) ? [...errors, message] : errors;
    };
  }

  /** The message of the first failing rule, or null. `value` is the field's new value. */
  check(instance: Instance, value: unknown): string | null {
    const field = this.fields.get(instance.id);
    const rules = validationRules(field);
    if (!rules.length || isEmpty(value) || field.disabled) return null;
    if (this.injector.get('hideEvaluator', false)?.isFieldHidden(field.id)) return null;

    const kind = temporalKind(field);
    const data = setPath(this.access.getData(), instance.valuePath || [field.key], value);
    const context: Record<string, unknown> = this.contextProvider.buildContext(data, { schema: this.access.getSchema() });
    context.value = toFeelTemporal(value, kind);
    if (kind === 'time') context.now = () => toFeelTemporal(timeOfDayNow(), 'time');

    for (const [i, rule] of rules.entries()) {
      if (!isExpression(rule.expression)) continue;
      const outcome = evaluateFeel(rule.expression, context);
      if (!outcome.ok || outcome.value === false) return rule.message?.trim() || `Rule ${i + 1} failed: ${rule.expression}`;
    }
    return null;
  }

  /**
   * Called by the Form Logics scheduler after every change: re-check fields whose rule
   * result changed because ANOTHER field changed, and show or clear their error.
   */
  evaluateAll() {
    const errors = { ...this.access.getErrors() };
    let dirty = false;
    for (const instance of this.instances.getAllKeyed() as Instance[]) {
      if (instance.indexes && Object.keys(instance.indexes).length) continue; // rows of a dynamic list: checked by form-js on change
      const field = this.fields.get(instance.id);
      if (!validationRules(field).length) continue;
      const value = getPath(this.access.getData(), instance.valuePath || [field.key]);
      const message = this.check(instance, value);
      const before = this.shown.get(instance.id) ?? null;
      if (message === before) continue;
      this.shown.set(instance.id, message);
      const current: string[] = Array.isArray(errors[instance.id]) ? errors[instance.id] : [];
      // form-js may already show it: on the field's own change the decorated validator added it
      const others = current.filter((e) => e !== before && e !== message);
      const next = message ? [...others, message] : others;
      if (next.length === current.length && next.every((e, i) => e === current[i])) continue;
      errors[instance.id] = next.length ? next : undefined;
      dirty = true;
    }
    if (dirty) this.access.setErrors(errors);
  }
}

function getPath(data: any, path: (string | number)[]) {
  return path.reduce((at, part) => (at == null ? undefined : at[part]), data);
}
