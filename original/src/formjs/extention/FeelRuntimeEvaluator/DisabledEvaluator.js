// src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js

import { evaluate } from '../FeelEngine';

// Only works out the states. FieldLock hands them to the fields.
export class DisabledEvaluator {
  constructor(eventBus, form, feelContextProvider) {
    this._eventBus = eventBus;
    this._form = form;
    this._feelContextProvider = feelContextProvider;
    this._evaluating = false;
    this._initialized = false;
    this._feelEngine = null;
    this._disabledStates = new Map();

    // ✅ Toggle for debugging – set to false in production
    this._debug = false;

    // Initialize FEEL engine
    try {
      // Store the evaluate function for later use
      this._feelEngine = { evaluate };
    } catch (err) {
      console.warn(
        '%c[DisabledEvaluator] ⚠️ FEEL engine not available, using JS fallback',
        'color: #FF9800',
        err
      );
    }

    // Initialize on form init
    this._eventBus.on('form.init', () => {
      this._initialized = true;
      setTimeout(() => this.evaluateAll(), 50);
    });

    // Re-evaluate when data changes
    this._eventBus.on('changed', () => {
      if (!this._initialized || this._evaluating) return;
      setTimeout(() => {
        if (!this._evaluating) this.evaluateAll();
      }, 10);
    });

    // Re-evaluate when schema changes
    this._eventBus.on('propertiesPanel.updated', () => {
      if (!this._initialized || this._evaluating) return;
      setTimeout(() => {
        if (!this._evaluating) this.evaluateAll();
      }, 50);
    });
  }

  // Helper to recursively collect all components including nested ones in groups
  _getAllComponents(components = []) {
    const allComponents = [];
    
    for (const component of components) {
      allComponents.push(component);
      
      // If component is a group with nested components, recursively collect them
      if (component.type === 'group' && Array.isArray(component.components)) {
        allComponents.push(...this._getAllComponents(component.components));
      }
    }
    
    return allComponents;
  }

evaluateAll() {
  if (!this._form || !this._form._state || !this._form._state.schema) {
    console.warn('[DisabledEvaluator] 🚫 No form, state, or schema available');
    return;
  }

  this._evaluating = true;

  try {
    const schema = this._form._state.schema;
    const data = this._form._state.data || {};
    const components = this._getAllComponents(schema?.components || []);

    if (components.length === 0) {
      this._evaluating = false;
      return;
    }

    let hasChanges = false;
    const previousStates = new Map(this._disabledStates);

    components.forEach((component) => {
      // ✅ Use key for fields, id for groups
      const identifier = component.key || component.id;
      if (!identifier) return;

      const rawDisabled = component.disabled;
      let isDisabled = false;
      let reason = '';

      // 🔍 1. Expression first (FEEL should override static flag)
      if (this._hasExpression(component)) {
        const expr = this._getExpression(component);
        try {
          const result = this.evaluateDisabled(expr, data);
          const interpreted = this._interpretAsBoolean(result);
          isDisabled = interpreted;
          reason = `FEEL expression (${expr}) → ${interpreted}`;
        } catch (err) {
          console.error(`  ❌ Error evaluating ${identifier}:`, err.message);
          isDisabled = false;
          reason = 'Error during FEEL evaluation → default false';
        }
      }
      // 🔍 2. Static fallback
      else if (rawDisabled === true) {
        isDisabled = true;
        reason = 'Static disabled=true in schema';
      }
      // 🔍 3. No rule at all
      else {
        isDisabled = false;
        reason = 'No disabled flag or expression';
      }

      const previousState = previousStates.get(identifier);
      if (previousState !== isDisabled) hasChanges = true;

      this._disabledStates.set(identifier, isDisabled);

      // 🧭 Log per-component decision
      if (this._debug) {
        //
      }
    });

    if (hasChanges) {
      this._eventBus.fire('disabled.states.changed', {
        states: Object.fromEntries(this._disabledStates)
      });
    }
  } catch (err) {
    console.error('[DisabledEvaluator] ❌ Error:', err);
  } finally {
    this._evaluating = false;
  }
}


  _hasExpression(component) {
    return typeof component.disabledExpression === 'string' &&
           component.disabledExpression.trim().length > 0;
  }

  _getExpression(component) {
    if (this._hasExpression(component)) {
      return component.disabledExpression;
    }
    return null;
  }

  evaluateDisabled(expression, data) {
    if (!expression || typeof expression !== 'string') return false;

    try {
      // Clean the expression - remove leading '=' if present
      let cleanExpr = expression.trim();
      if (cleanExpr.startsWith('=')) {
        cleanExpr = cleanExpr.substring(1).trim();
      }

      // Prepare context with typed values
      const context = this.prepareContext(data);

      // Try FEEL engine first if available
      if (this._feelEngine) {
        try {
          // Call evaluate with 3 parameters: (type, expression, context)
          // Use 'expression' type for FEEL expressions
          const result = this._feelEngine.evaluate('expression', cleanExpr, context);
          
          // Check if it's a successful FEEL evaluation
          if (result !== null && result !== undefined) {
            return result;
          }
        } catch (feelErr) {
          console.warn(`FEEL evaluation failed, trying JavaScript: ${feelErr.message}`);
        }
      }

      // Fallback to JavaScript evaluation
      return this.evaluateJavaScript(cleanExpr, context);
    } catch (err) {
      console.error(`Disabled eval error for "${expression}":`, err.message);
      return false;
    }
  }

  prepareContext(data) {
    return this._feelContextProvider.buildContext(data, {
      form: this._form,
      includeSchemaFields: false
    });
  }

  evaluateJavaScript(expression, context) {
    try {
      const keys = Object.keys(context);
      const values = Object.values(context);
      
      // Create safe evaluation function
      const fnBody = `
        'use strict';
        try {
          return (${expression});
        } catch (e) {
          console.error('Expression error:', e.message);
          return false;
        }
      `;
      
      const fn = new Function(...keys, fnBody);
      const result = fn(...values);
      
      return result;
    } catch (err) {
      console.error(`JavaScript eval error:`, err.message);
      return false;
    }
  }

  _interpretAsBoolean(value) {
    if (typeof value === 'boolean') return value;

    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase();
      if (normalized === 'true') return true;
      if (normalized === 'false') return false;
      return normalized.length > 0;
    }

    if (typeof value === 'number') return value !== 0;

    return false;
  }

  isFieldDisabled(identifier) {
    return this._disabledStates.get(identifier) || false;
  }
  
  getDisabledStates() {
    return Object.fromEntries(this._disabledStates);
  }

  clearStates() {
    this._disabledStates.clear();
  }
}

DisabledEvaluator.$inject = ['eventBus', 'form', 'feelContextProvider'];