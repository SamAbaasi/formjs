/**
 * Value-writing evaluators: Binding and Latest Binding. They compute a field's value from
 * a FEEL expression and write it into the form data.
 *
 * Sources:
 *   extention/FeelRuntimeEvaluator/BindingEvaluator.js
 *   extention/FeelRuntimeEvaluator/LatestBindingEvaluator.js
 */
import { evaluateFeel, feelString, isExpression } from '../feel/engine';
import type { FeelContextProvider } from '../feel/context';
import { isTemporal, serializeTemporal, temporalKind } from '../feel/temporal';
import type { FormAccess } from './formAccess';
import { allComponents, type Component } from './schema';
import {
  DEFAULT_LIVE_KEYS, buildLatestBindingContext, extractKeys, hasLatestBinding, isEmptyValue, latestAmong,
  type RecordVariable
} from './latestBinding';

type Bus = { on(event: string, cb: (e: any) => void): void; fire(event: string, payload?: any): void };

export function sameValue(a: unknown, b: unknown) {
  if (a === b) return true;
  if (a && b && typeof a === 'object' && typeof b === 'object') return JSON.stringify(a) === JSON.stringify(b);
  return false;
}

/** FEEL results to what form-js stores: dates in the field's format, other temporals as FEEL text. */
export function toFormValue(c: Component, value: unknown): unknown {
  if (temporalKind(c)) return serializeTemporal(value, c);
  if (isTemporal(value) || (value && typeof value === 'object' && (value as any).isLuxonDuration)) return feelString(value);
  return value;
}

/**
 * Binding: `feelExpression` on a keyed field. The result *is* the field's value (it is
 * written whenever it differs), so a bound field behaves like a computed field.
 *
 * Kept from the source:
 * - a FEEL null is written (`else null` clears the field);
 * - a failed evaluation writes nothing;
 * - a field that also has a Latest Binding is skipped (Latest Binding owns it);
 * - the context has every schema key as null first (`includeSchemaFields`).
 *
 * Changed:
 * - nothing is written on a read-only form, as Latest Binding already did. The source re-ran
 *   Binding there, so a binding such as `=now()` changed a completed step on every render
 *   (the project history has several fixes for read-only forms that were re-evaluated);
 * - FEEL only. The source ran expressions that looked like JavaScript functions (IIFEs)
 *   with `new Function`; such an expression is now simply a FEEL error and writes nothing.
 *   Rewrite it in FEEL, for example a duration: `string(end - start)`.
 * - dates are written in form-js formats (see feel/temporal.ts);
 * - not ported: the custom dropdown/radio/checklist side keys (`<key>_binding_options`,
 *   `<key>_conditional_visible_options`, ...) and the `document`-level
 *   `dropdown:labelSelected` listener. They belong to custom field renderers this site
 *   does not use.
 */
export class BindingEvaluator {
  static $inject = ['eventBus', 'formAccess', 'feelContextProvider'];

  constructor(protected eventBus: Bus, protected access: FormAccess, protected contextProvider: FeelContextProvider) {}

  prepareContext(data: Record<string, unknown>) {
    return this.contextProvider.buildContext(data, { schema: this.access.getSchema(), includeSchemaFields: true });
  }

  /** Raw FEEL result, or undefined when the evaluation failed. */
  evaluateFeel(expression: string, data: Record<string, unknown> = this.access.getData()): unknown {
    const outcome = evaluateFeel(expression, this.prepareContext(data));
    return outcome.ok ? outcome.value : undefined;
  }

  /** The values Binding would write now (without writing them). */
  computeUpdates(data = this.access.getData()): Record<string, unknown> {
    const schema = this.access.getSchema();
    const updates: Record<string, unknown> = {};
    if (!schema) return updates;
    const context = this.prepareContext(data);
    for (const c of allComponents(schema.components || [])) {
      if (!c.key || typeof c.feelExpression !== 'string' || !c.feelExpression.trim()) continue;
      if (hasLatestBinding(c)) continue;
      const expr = isExpression(c.feelExpression) ? c.feelExpression : `=${c.feelExpression}`;
      const outcome = evaluateFeel(expr, context);
      if (!outcome.ok) continue;
      const value = toFormValue(c, outcome.value);
      if (!sameValue(data[c.key], value)) updates[c.key] = value;
    }
    return updates;
  }

  /** Evaluate and write. Returns true when data changed. */
  evaluateAll(): boolean {
    // A read-only form shows a completed step: keep what it submitted (like Latest Binding).
    if (this.access.isReadOnly()) return false;
    const updates = this.computeUpdates();
    if (!Object.keys(updates).length) return false;
    this.access.setData(updates);
    return true;
  }
}

/**
 * Latest Binding: `latestBindingExpression`. Like Binding, but field names whose form value
 * is empty resolve to the record history (see latestBinding.ts).
 *
 * Kept from the source:
 * - a null or empty result never clears the field; if the field is also empty, it takes
 *   the newest history value of the keys the expression names;
 * - a user's edit is kept (dirty tracking) until a live key (default `action`) changes;
 * - nothing runs on a read-only form: a completed step must keep the value it submitted.
 *
 * Renamed: the host event is `record.variables.set`.
 * Changed: FEEL only (the source also tried `new Function` when FEEL threw or returned
 * undefined); the live key is configurable (the source hard-coded one domain key).
 */
export class LatestBindingEvaluator {
  static $inject = ['eventBus', 'formAccess', 'feelContextProvider'];
  private variables: RecordVariable[] = [];
  private lastAuto = new Map<string, unknown>();
  private lastLive: string | undefined;
  liveKeys: string[] = [...DEFAULT_LIVE_KEYS];

  constructor(protected eventBus: Bus, protected access: FormAccess, protected contextProvider: FeelContextProvider) {
    eventBus.on('record.variables.set', (e: any) => this.setRecordVariables(e?.variables));
  }

  setRecordVariables(variables: RecordVariable[] = []) {
    this.variables = Array.isArray(variables) ? variables : [];
  }

  evaluateAll(): boolean {
    // A read-only form shows a completed step: keep what it submitted.
    if (this.access.isReadOnly()) return false;
    const schema = this.access.getSchema();
    if (!schema) return false;
    const data = this.access.getData();
    const targets = allComponents(schema.components || []).filter((c) => c.key && hasLatestBinding(c));
    if (!targets.length) return false;

    const live = JSON.stringify(this.liveKeys.map((k) => data[k] ?? null));
    const liveChanged = this.lastLive !== undefined && this.lastLive !== live;
    this.lastLive = live;

    const base = this.contextProvider.buildContext(data, { schema });
    const updates: Record<string, unknown> = {};
    for (const c of targets) {
      const key = c.key!;
      const expression = c.latestBindingExpression.trim();
      const context = buildLatestBindingContext(data, expression, this.variables, base, this.liveKeys);
      const outcome = evaluateFeel(isExpression(expression) ? expression : `=${expression}`, context);
      if (!outcome.ok) continue;
      const current = data[key];

      if (isEmptyValue(outcome.value)) {
        // Never clear. An empty field takes the newest history value instead.
        if (isEmptyValue(current)) {
          const fallback = latestAmong(this.variables, extractKeys(expression, this.liveKeys));
          if (!isEmptyValue(fallback)) {
            updates[key] = toFormValue(c, fallback);
            this.lastAuto.set(key, updates[key]);
          }
        }
        continue;
      }

      const value = toFormValue(c, outcome.value);
      const lastAuto = this.lastAuto.get(key);
      const userEdited = !isEmptyValue(current) && lastAuto !== undefined && !sameValue(current, lastAuto);
      if (userEdited && !liveChanged) continue;
      this.lastAuto.set(key, value);
      if (!sameValue(current, value)) updates[key] = value;
    }

    if (!Object.keys(updates).length) return false;
    this.access.setData(updates);
    return true;
  }
}
