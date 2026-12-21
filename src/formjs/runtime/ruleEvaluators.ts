/**
 * The six boolean rule evaluators. Each one only works out states; FieldLock and the host
 * apply them. See BooleanRuleEvaluator.ts for what they share.
 *
 * Sources (one class each, see the class comments):
 *   extention/FeelRuntimeEvaluator/DisabledEvaluator.js
 *   extention/FeelRuntimeEvaluator/ReadonlyEvaluator.js
 *   extention/FeelRuntimeEvaluator/RequiredEvaluator.js
 *   extention/FeelRuntimeEvaluator/HideEvaluator.js
 *   extention/FeelRuntimeEvaluator/PersistentEvaluator.js
 *   extention/FeelRuntimeEvaluator/ShowLatestValueEvaluator.js
 */
import { BooleanRuleEvaluator, expressionAt, type RuleState } from './BooleanRuleEvaluator';
import type { Component } from './schema';

/**
 * Disabled. Expression `disabledExpression`, static `disabled === true`.
 * Source: extention/FeelRuntimeEvaluator/DisabledEvaluator.js
 */
export class DisabledEvaluator extends BooleanRuleEvaluator {
  readonly property = 'disabled';
  protected readStatic(c: Component) { return c.disabled === true; }
  protected readExpression(c: Component) { return expressionAt(c, 'disabledExpression'); }
  isFieldDisabled(identifier: string) { return this.isOn(identifier); }
  getDisabledStates() { return this.getStates(); }
}

/**
 * Read only. Expression `readonlyExpression`, or (legacy) a `readonly` string that starts
 * with "="; static `readonly === true`.
 * Source: extention/FeelRuntimeEvaluator/ReadonlyEvaluator.js
 */
export class ReadonlyEvaluator extends BooleanRuleEvaluator {
  readonly property = 'readonly';
  protected readStatic(c: Component) { return c.readonly === true; }
  protected readExpression(c: Component) {
    const legacy = typeof c.readonly === 'string' && c.readonly.trim().startsWith('=') ? c.readonly.trim() : null;
    return expressionAt(c, 'readonlyExpression') ?? legacy;
  }
  isFieldReadonly(identifier: string) { return this.isOn(identifier); }
  getReadonlyStates() { return this.getStates(); }
}

/**
 * Hidden. Reads the form-js key `conditional.hide`, which form-js also evaluates itself.
 * form-js only gives that expression the form data; this evaluator gives it the full
 * Form Logics context (host keys, `record`, now(), today()), so hide rules can use them.
 * FieldLock hides a field when this says "hidden"; when form-js itself already hides
 * it, the field is not rendered at all.
 *
 * Behaviour change: the source hid fields by setting `style.display` on elements found with
 * `document.querySelector`, which also matched other forms on the page. Here nothing
 * touches the DOM: FieldLock renders a hidden marker instead (scoped to this form).
 * Source: extention/FeelRuntimeEvaluator/HideEvaluator.js
 */
export class HideEvaluator extends BooleanRuleEvaluator {
  readonly property = 'hidden';
  protected applies(c: Component) { return super.applies(c) && !!c.conditional?.hide; }
  protected readStatic() { return false; }
  protected readExpression(c: Component) { return expressionAt(c.conditional || {}, 'hide'); }
  isFieldHidden(identifier: string) { return this.isOn(identifier); }
  getHiddenStates() { return this.getStates(); }
}

/**
 * Persistent: keep this field's value at submit even while it is hidden. The host reads it.
 * Expression `persistentExpression`, static `persistent === true`.
 * Behaviour change: no DOM classes (`.fjs-persistent`); read `isFieldPersistent()`.
 * Source: extention/FeelRuntimeEvaluator/PersistentEvaluator.js
 */
export class PersistentEvaluator extends BooleanRuleEvaluator {
  readonly property = 'persistent';
  protected readStatic(c: Component) { return c.persistent === true; }
  protected readExpression(c: Component) { return expressionAt(c, 'persistentExpression'); }
  isFieldPersistent(identifier: string) { return this.isOn(identifier); }
  getPersistentStates() { return this.getStates(); }
}

/**
 * Show latest value: the host prefills this field from the record history. Keyed fields only.
 * Expression `showLatestValueExpression`, static `showLatestValue === true`.
 * Behaviour change: no DOM classes (`.fjs-show-latest-value`).
 * Source: extention/FeelRuntimeEvaluator/ShowLatestValueEvaluator.js
 */
export class ShowLatestValueEvaluator extends BooleanRuleEvaluator {
  readonly property = 'showLatestValue';
  protected keyedOnly = true;
  protected readStatic(c: Component) { return c.showLatestValue === true; }
  protected readExpression(c: Component) { return expressionAt(c, 'showLatestValueExpression'); }
  isFieldShowingLatestValue(key: string) { return this.isOn(key); }
  getShowLatestValueStates() { return this.getStates(); }
}

/**
 * Required. Keyed fields only. Expression `requiredExpression` (or a legacy top-level
 * `required` string that starts with "="); static `validate.required` (true or a message)
 * or a legacy top-level `required === true`.
 *
 * Like the source, the result is written into the *runtime* copy of the schema
 * (`field.validate.required`), because that is what form-js validates and what draws the
 * asterisk. form-js's importer cloned the schema, so the editor's schema never changes.
 * The value from the import is remembered, so "static" stays what the author set.
 *
 * Changed:
 * - a field that the Hide rule hides is not required (otherwise an invisible field could
 *   block submit, since our hiding is not form-js's own);
 * - no full re-render through `_setState({ schema })` and no DOM attributes: FieldLock
 *   redraws the field on `required.states.changed`;
 * - when a field stops being required and shows an error, it is validated again, so a
 *   stale "Field is required." goes away.
 * Source: extention/FeelRuntimeEvaluator/RequiredEvaluator.js
 */
export class RequiredEvaluator extends BooleanRuleEvaluator {
  static $inject = ['eventBus', 'formAccess', 'feelContextProvider', 'injector'];
  readonly property = 'required';
  protected keyedOnly = true;
  private imported = new WeakMap<object, unknown>();
  private components = new Map<string, Component>();
  private lastValues = new Map<string, boolean>();

  constructor(eventBus: any, access: any, provider: any, private injector?: { get(name: string, strict?: boolean): any }) {
    super(eventBus, access, provider);
  }

  private importedRequired(c: Component) {
    if (!this.imported.has(c)) this.imported.set(c, c.validate?.required);
    return this.imported.get(c);
  }

  protected readStatic(c: Component) {
    const v = this.importedRequired(c);
    return v === true || (typeof v === 'string' && v.length > 0) || c.required === true;
  }

  protected readExpression(c: Component) {
    const legacy = typeof c.required === 'string' && c.required.trim().startsWith('=') ? c.required.trim() : null;
    return expressionAt(c, 'requiredExpression') ?? legacy;
  }

  protected computeState(c: Component, context: Record<string, unknown>): RuleState {
    this.components.set(c.key!, c);
    const state = super.computeState(c, context);
    const hide = this.injector?.get('hideEvaluator', false);
    if (state.value && hide?.isFieldHidden(state.id)) return { ...state, value: false, note: 'hidden by a rule' };
    return state;
  }

  evaluateAll(context?: Record<string, unknown>) {
    this.components.clear();
    return super.evaluateAll(context);
  }

  protected afterEvaluate() {
    const errors = this.access.getErrors();
    const data = this.access.getData();
    const commands = this.injector?.get('viewerCommands', false);
    for (const state of this.states.values()) {
      const c = this.components.get(state.id);
      if (!c) continue;
      const original = this.importedRequired(c);
      const validate = { ...(c.validate || {}) };
      if (state.value) {
        if (!validate.required) c.validate = { ...validate, required: typeof original === 'string' ? original : true };
      } else if ('required' in validate) {
        delete validate.required;
        c.validate = validate;
      }
      const was = this.lastValues.get(state.id);
      this.lastValues.set(state.id, state.value);
      // A field that stopped being required may still show "Field is required."
      if (was === true && !state.value && c.id && errors[c.id]?.length && commands) {
        commands.updateFieldValidation(c, data[state.id]);
      }
    }
  }

  isFieldRequired(key: string) { return this.isOn(key); }
  getRequiredStates() { return this.getStates(); }
}
