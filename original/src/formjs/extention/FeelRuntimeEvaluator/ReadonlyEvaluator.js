import { evaluate } from '../FeelEngine';

// Only works out the states. FieldLock hands them to the fields.
export class ReadonlyEvaluator {
  constructor(eventBus, form, feelContextProvider) {
    this._eventBus = eventBus;
    this._form = form;
    this._feelContextProvider = feelContextProvider;
    this._readonlyStates = new Map();
    this._evaluating = false;
    this._initialized = false;

    eventBus.on('form.init', () => {
      this._initialized = true;
      setTimeout(() => this.evaluateAll(), 50);
    });

    eventBus.on('changed', () => this._scheduleEvaluation(10));
    eventBus.on('propertiesPanel.updated', () => this._scheduleEvaluation(50));
  }

  _scheduleEvaluation(delay) {
    if (!this._initialized || this._evaluating) {
      return;
    }

    setTimeout(() => {
      if (!this._evaluating) {
        this.evaluateAll();
      }
    }, delay);
  }

  evaluateAll() {
    const schema = this._form?._state?.schema;
    if (!schema) {
      return;
    }

    this._evaluating = true;

    try {
      const data = this._form._state.data || {};
      let hasChanges = false;

      this._getAllComponents(schema.components || []).forEach(component => {
        const identifier = component.key || component.id;
        if (!identifier) {
          return;
        }

        const expression = this._getExpression(component);
        const isReadonly = expression
          ? this._interpretAsBoolean(this._evaluate(expression, data))
          : component.readonly === true;

        if (this._readonlyStates.get(identifier) !== isReadonly) {
          hasChanges = true;
        }

        this._readonlyStates.set(identifier, isReadonly);
      });

      if (hasChanges) {
        this._eventBus.fire('readonly.states.changed', {
          states: Object.fromEntries(this._readonlyStates)
        });
      }
    } finally {
      this._evaluating = false;
    }
  }

  _getExpression(component) {
    if (typeof component.readonlyExpression === 'string' &&
        component.readonlyExpression.trim()) {
      return component.readonlyExpression;
    }

    if (typeof component.readonly === 'string' &&
        component.readonly.trim().startsWith('=')) {
      return component.readonly;
    }

    return null;
  }

  _evaluate(expression, data) {
    const cleanExpression = expression.trim().replace(/^=\s*/, '');
    const context = this._feelContextProvider.buildContext(data, {
      form: this._form,
      includeSchemaFields: false
    });

    try {
      const result = evaluate('expression', cleanExpression, context);
      if (result !== null && result !== undefined) {
        return result;
      }
    } catch (feelError) {
      console.warn(
        `Readonly FEEL evaluation failed, trying JavaScript: ${feelError.message}`
      );
    }

    try {
      const fn = new Function(
        ...Object.keys(context),
        `'use strict'; return (${cleanExpression});`
      );
      return fn(...Object.values(context));
    } catch (error) {
      console.error(`Readonly eval error for "${expression}":`, error.message);
      return false;
    }
  }

  _getAllComponents(components = []) {
    return components.flatMap(component => [
      component,
      ...(Array.isArray(component.components)
        ? this._getAllComponents(component.components)
        : [])
    ]);
  }

  _interpretAsBoolean(value) {
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return value !== 0;
    if (typeof value === 'string') {
      return value.trim().toLowerCase() === 'true';
    }
    return false;
  }

  isFieldReadonly(identifier) {
    return this._readonlyStates.get(identifier) || false;
  }

  getReadonlyStates() {
    return Object.fromEntries(this._readonlyStates);
  }
}

ReadonlyEvaluator.$inject = [
  'eventBus',
  'form',
  'feelContextProvider'
];
