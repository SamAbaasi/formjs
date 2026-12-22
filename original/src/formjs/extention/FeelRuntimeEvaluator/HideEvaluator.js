// src/formjs/extention/FeelRuntimeEvaluator/HideEvaluator.js

import { evaluate } from '../FeelEngine';

export class HideEvaluator {
  constructor(eventBus, form, feelContextProvider) {
    this._eventBus = eventBus;
    this._form = form;
    this._feelContextProvider = feelContextProvider;
    this._evaluating = false;
    this._initialized = false;
    this._feelEngine = null;
    this._hiddenStates = new Map();

    // Debug toggle
    this._debug = false;

    // Initialize FEEL engine
    try {
      this._feelEngine = { evaluate };
    } catch (err) {
      console.warn(
        '%c[HideEvaluator] ⚠️ FEEL engine not available, using JS fallback',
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

    // Apply hidden state after form renders
    this._eventBus.on('form.rendered', () => {
      setTimeout(() => this._applyHiddenToDOM(), 50);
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
      console.warn('[HideEvaluator] 🚫 No form, state, or schema available');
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
      const previousStates = new Map(this._hiddenStates);

      components.forEach((component) => {
      // ✅ Use id for groups, key for fields
      const identifier = component.key || component.id;
      if (!identifier) return;

      let isHidden = false;
      let reason = '';

      // Check for conditional.hide expression
      if (component.conditional?.hide) {
        const expr = component.conditional.hide;
        try {
          const result = this.evaluateHide(expr, data);
          const interpreted = this._interpretAsBoolean(result);
          isHidden = interpreted;
          reason = `conditional.hide expression (${expr}) → ${interpreted}`;
        } catch (err) {
          console.error(`  ❌ Error evaluating ${identifier}:`, err.message);
          isHidden = false;
          reason = 'Error during evaluation → default false';
        }
      }

      const previousState = previousStates.get(identifier);
      if (previousState !== isHidden) hasChanges = true;

      this._hiddenStates.set(identifier, isHidden);
      });

      if (hasChanges) {
        this._applyHiddenToDOM();
        this._eventBus.fire('hidden.states.changed', {
          states: Object.fromEntries(this._hiddenStates)
        });
      }
    } catch (err) {
      console.error('[HideEvaluator] ❌ Error:', err);
    } finally {
      this._evaluating = false;
    }
  }

  _applyHiddenToDOM() {
    requestAnimationFrame(() => {
      this._hiddenStates.forEach((isHidden, fieldKey) => {
        const fieldElement = this._findFieldElement(fieldKey);
        if (!fieldElement) return;

        if (isHidden) {
          fieldElement.style.display = 'none';
          fieldElement.classList.add('fjs-hidden');
        } else {
          fieldElement.style.display = '';
          fieldElement.classList.remove('fjs-hidden');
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
      `input[id$="-${fieldId}"], select[id$="-${fieldId}"], textarea[id$="-${fieldId}"]`
    );
    if (inputById) return inputById.closest('.fjs-form-field');

    const inputByName = document.querySelector(
      `input[name="${fieldKey}"], select[name="${fieldKey}"], textarea[name="${fieldKey}"]`
    );
    if (inputByName) return inputByName.closest('.fjs-form-field');

    const allFields = document.querySelectorAll('.fjs-form-field');
    for (const field of allFields) {
      const input = field.querySelector('input, select, textarea');
      if (input) {
        const inputId = input.getAttribute('id') || '';
        if (inputId.endsWith(`-${fieldId}`) || inputId === fieldId) {
          return field;
        }
      }
    }

    return null;
  }

  evaluateHide(expression, data) {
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
      console.error(`Hide eval error for "${expression}":`, err.message);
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

  isFieldHidden(identifier) {
    return this._hiddenStates.get(identifier) || false;
  }

  getHiddenStates() {
    return Object.fromEntries(this._hiddenStates);
  }

  clearStates() {
    this._hiddenStates.clear();
  }
}

HideEvaluator.$inject = ['eventBus', 'form', 'feelContextProvider'];