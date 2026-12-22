/**
 * Shared shape of the boolean rule evaluators (disabled, readonly, required, hidden,
 * persistent, show latest value).
 *
 * Source: extention/FeelRuntimeEvaluator/DisabledEvaluator.js, ReadonlyEvaluator.js,
 * RequiredEvaluator.js, HideEvaluator.js, PersistentEvaluator.js and
 * ShowLatestValueEvaluator.js. Each source file repeated the same loop: walk the schema,
 * build the FEEL context, evaluate, keep a Map, fire `<property>.states.changed`.
 *
 * Kept from the source:
 * - an expression wins over the static flag ("expression ? result : static");
 * - a state event fires only when some state changed;
 * - an evaluation error means "off" (false).
 *
 * Changed:
 * - FEEL only (see feel/engine.ts) and one truthiness rule (toBoolean; for Hide, null is on too);
 * - evaluators do not listen to events or use timers themselves. FormLogicsRuntime calls
 *   `evaluateAll()` in a fixed order with one shared context (see FormLogicsRuntime.ts);
 * - each state keeps the static flag, the expression, the raw result and any error, so the
 *   Studio can explain *why* a field is locked.
 */
import { evaluateFeel, hides, toBoolean } from '../feel/engine';
import type { FeelContextProvider } from '../feel/context';
import type { FormAccess } from './formAccess';
import { allComponents, identifierOf, type Component } from './schema';

export interface RuleState {
  /** key, or id for keyless components */
  id: string;
  fieldId?: string;
  /** the static flag from the schema */
  static: boolean;
  /** the FEEL expression, if any */
  expression: string | null;
  /** the raw FEEL result (undefined when there is no expression) */
  result: unknown;
  error: string | null;
  /** what this rule says: the expression's result if there is one, else the static flag */
  value: boolean;
  /** why `value` differs from the plain result, if it does */
  note?: string;
}

type Bus = { on?: (...args: any[]) => void; fire(event: string, payload?: any): void };

export abstract class BooleanRuleEvaluator {
  static $inject = ['eventBus', 'formAccess', 'feelContextProvider'];

  /** e.g. "disabled" */
  abstract readonly property: string;
  /** keyed fields only (Required, ShowLatestValue), or key-or-id (the others) */
  protected keyedOnly = false;
  protected states = new Map<string, RuleState>();

  constructor(protected eventBus: Bus, protected access: FormAccess, protected contextProvider: FeelContextProvider) {}

  protected abstract readStatic(c: Component): boolean;
  protected abstract readExpression(c: Component): string | null;

  /** Which components this rule looks at. */
  protected applies(c: Component): boolean {
    if (c.type === 'default') return false;
    return this.keyedOnly ? !!c.key : !!identifierOf(c);
  }

  /** The event fired when a state changes, e.g. "disabled.states.changed". */
  get eventName() {
    return `${this.property}.states.changed`;
  }

  buildContext(data = this.access.getData()) {
    return this.contextProvider.buildContext(data, { schema: this.access.getSchema() });
  }

  /** Evaluate one expression against the current context; null on error (like the source). */
  evaluate(expression: string, data: Record<string, unknown> = this.access.getData()): unknown {
    const outcome = evaluateFeel(expression, this.buildContext(data));
    return outcome.ok ? outcome.value : null;
  }

  protected computeState(c: Component, context: Record<string, unknown>): RuleState {
    const id = identifierOf(c)!;
    const staticValue = this.readStatic(c);
    const expression = this.readExpression(c);
    if (!expression) return { id, fieldId: c.id, static: staticValue, expression: null, result: undefined, error: null, value: staticValue };
    const outcome = evaluateFeel(expression, context);
    return outcome.ok
      ? { id, fieldId: c.id, static: staticValue, expression, result: outcome.value, error: null, value: this.property === 'hidden' ? hides(expression, context) : toBoolean(outcome.value) }
      : { id, fieldId: c.id, static: staticValue, expression, result: null, error: outcome.error, value: false };
  }

  /** Re-evaluate every component. Returns true when any state changed. */
  evaluateAll(context?: Record<string, unknown>): boolean {
    const schema = this.access.getSchema();
    if (!schema) return false;
    const ctx = context ?? this.buildContext();
    const next = new Map<string, RuleState>();
    let changed = false;
    const rows = rowScoped(schema.components || []);
    for (const c of allComponents(schema.components || [])) {
      if (!this.applies(c)) continue;
      // A rule inside a dynamic list that reads its row (`this.x`, `parent`, `_i_`) has one
      // answer per row; one form-wide state would be wrong for every row. Hide is left to
      // form-js, which evaluates conditional.hide per row; the other rules do not apply.
      if (rows.has(c) && LOCAL_NAMES.test(this.readExpression(c) || '')) continue;
      const state = this.computeState(c, ctx);
      next.set(state.id, state);
      if (this.states.get(state.id)?.value !== state.value) changed = true;
    }
    if (next.size !== this.states.size) changed = true;
    this.states = next;
    this.afterEvaluate(changed);
    if (changed) this.eventBus.fire(this.eventName, { states: this.getStates() });
    return changed;
  }

  /** Hook for evaluators that apply their states somewhere (Required writes the schema copy). */
  protected afterEvaluate(_changed: boolean) {}

  isOn(identifier: string): boolean {
    return this.states.get(identifier)?.value || false;
  }

  getState(identifier: string): RuleState | undefined {
    return this.states.get(identifier);
  }

  /** `{ identifier: boolean }`, like the source's get<Property>States(). */
  getStates(): Record<string, boolean> {
    return Object.fromEntries([...this.states].map(([id, s]) => [id, s.value]));
  }

  getRuleStates(): RuleState[] {
    return [...this.states.values()];
  }

  clearStates() {
    this.states.clear();
  }
}

/** The expression stored under `key`, if it is a non-empty FEEL expression. */
export function expressionAt(c: Component, key: string): string | null {
  const v: unknown = c[key];
  if (typeof v !== 'string' || !v.trim()) return null;
  const text = v.trim();
  return text.startsWith('=') ? text : `=${text}`;
}

/** form-js's names for the current row and its parents inside a dynamic list. */
const LOCAL_NAMES = /(^|[^\w.])(this|parent|_this_|_parent_|_i_)\b/;

/** The components inside a dynamic list (one copy per row at run time). */
function rowScoped(components: Component[], inRow = false, out = new Set<Component>()) {
  for (const c of components) {
    if (inRow) out.add(c);
    if (Array.isArray(c.components)) rowScoped(c.components, inRow || c.type === 'dynamiclist', out);
  }
  return out;
}
