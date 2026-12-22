// src/formjs/extension/FeelRuntimeEvaluator/ShowLatestValueEvaluator.js

import { evaluate } from '../FeelEngine';

export class ShowLatestValueEvaluator {
  constructor(eventBus, form, feelContextProvider) {
    this._eventBus = eventBus;
    this._form = form;
    this._feelContextProvider = feelContextProvider;
    this._evaluating = false;
    this._initialized = false;
    this._feelEngine = null;
    this._showLatestValueStates = new Map();

    // Debug toggle
    this._debug = false;

    // Initialize FEEL engine
    try {
      this._feelEngine = { evaluate };
    } catch (err) {
      console.warn(
        '%c[ShowLatestValueEvaluator] ⚠️ FEEL engine not available, using JS fallback',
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

    // Apply show latest value state after form renders
    this._eventBus.on('form.rendered', () => {
      setTimeout(() => this._applyShowLatestValueToDOM(), 50);
    });
  }

  // Helper to recursively collect all components including nested ones in groups
  _getAllComponents(components = []) {
    const allComponents = [];
    
    for (const component of components) {
      allComponents.push(component);
      
      if (component.type === 'group' && Array.isArray(component.components)) {
        allComponents.push(...this._getAllComponents(component.components));
      }
    }
    
    return allComponents;
  }

  evaluateAll() {
    if (!this._form || !this._form._state || !this._form._state.schema) {
      console.warn('[ShowLatestValueEvaluator] 🚫 No form, state, or schema available');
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
      const previousStates = new Map(this._showLatestValueStates);
      components.forEach((component) => {
        if (!component.key) return;

        const key = component.key;
        const rawShowLatestValue = component.showLatestValue;
        let shouldShowLatestValue = false;
        let reason = '';

        // 1. Expression first (FEEL should override static flag)
        if (this._hasExpression(component)) {
          const expr = this._getExpression(component);
          try {
            const result = this.evaluateShowLatestValue(expr, data);
            const interpreted = this._interpretAsBoolean(result);
            shouldShowLatestValue = interpreted;
            reason = `FEEL expression (${expr}) → ${interpreted}`;
          } catch (err) {
            console.error(`  ❌ Error evaluating ${key}:`, err.message);
            shouldShowLatestValue = false;
            reason = 'Error during FEEL evaluation → default false';
          }
        }
        // 2. Static fallback
        else if (rawShowLatestValue === true) {
          shouldShowLatestValue = true;
          reason = 'Static showLatestValue=true in schema';
        }
        // 3. No rule at all
        else {
          shouldShowLatestValue = false;
          reason = 'No showLatestValue flag or expression';
        }

        const previousState = previousStates.get(key);
        if (previousState !== shouldShowLatestValue) hasChanges = true;

        this._showLatestValueStates.set(key, shouldShowLatestValue);
      });
      if (hasChanges) {
        this._applyShowLatestValueToDOM();
        this._eventBus.fire('showLatestValue.states.changed', {
          states: Object.fromEntries(this._showLatestValueStates)
        });
      }
    } catch (err) {
      console.error('[ShowLatestValueEvaluator] ❌ Error:', err);
    } finally {
      this._evaluating = false;
    }
  }

  _hasExpression(component) {
    return typeof component.showLatestValueExpression === 'string' &&
           component.showLatestValueExpression.trim().length > 0;
  }

  _getExpression(component) {
    if (this._hasExpression(component)) {
      return component.showLatestValueExpression;
    }
    return null;
  }

  _applyShowLatestValueToDOM() {
    requestAnimationFrame(() => {
      this._showLatestValueStates.forEach((shouldShow, fieldKey) => {
        const fieldElement = this._findFieldElement(fieldKey);
        if (!fieldElement) return;

        if (shouldShow) {
          fieldElement.classList.add('fjs-show-latest-value');
          fieldElement.setAttribute('data-show-latest-value', 'true');
        } else {
          fieldElement.classList.remove('fjs-show-latest-value');
          fieldElement.removeAttribute('data-show-latest-value');
        }
      });
    });
  }

  _findFieldElement(fieldKey) {
    let fieldId = fieldKey;

    if (this._form && this._form._state && this._form._state.schema) {
      const allComponents = this._getAllComponents(this._form._state.schema.components || []);
      const component = allComponents.find((c) => c.key === fieldKey);
      if (component && component.id) fieldId = component.id;
    }

    const inputById = document.querySelector(
      `input[id$="-${fieldId}"], select[id$="-${fieldId}"], textarea[id$="-${fieldId}"], button[id$="-${fieldId}"]`
    );
    if (inputById) return inputById.closest('.fjs-form-field');

    const inputByName = document.querySelector(
      `input[name="${fieldKey}"], select[name="${fieldKey}"], textarea[name="${fieldKey}"]`
    );
    if (inputByName) return inputByName.closest('.fjs-form-field');

    const allFields = document.querySelectorAll('.fjs-form-field');
    for (const field of allFields) {
      const input = field.querySelector('input, select, textarea, button');
      if (input) {
        const inputId = input.getAttribute('id') || '';
        if (inputId.endsWith(`-${fieldId}`) || inputId === fieldId) {
          return field;
        }
      }
    }

    return null;
  }

  evaluateShowLatestValue(expression, data) {
    if (!expression || typeof expression !== 'string') return false;

    try {
      let cleanExpr = expression.trim();
      if (cleanExpr.startsWith('=')) {
        cleanExpr = cleanExpr.substring(1).trim();
      }

      const context = this.prepareContext(data);

      if (this._feelEngine) {
        try {
          const result = this._feelEngine.evaluate('expression', cleanExpr, context);
          
          if (result !== null && result !== undefined) {
            return result;
          }
        } catch (feelErr) {
          console.warn(`FEEL evaluation failed, trying JavaScript: ${feelErr.message}`);
        }
      }

      return this.evaluateJavaScript(cleanExpr, context);
    } catch (err) {
      console.error(`ShowLatestValue eval error for "${expression}":`, err.message);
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

  isFieldShowingLatestValue(fieldKey) {
    return this._showLatestValueStates.get(fieldKey) || false;
  }

  getShowLatestValueStates() {
    return Object.fromEntries(this._showLatestValueStates);
  }

  clearStates() {
    this._showLatestValueStates.clear();
  }
}

ShowLatestValueEvaluator.$inject = ['eventBus', 'form', 'feelContextProvider'];