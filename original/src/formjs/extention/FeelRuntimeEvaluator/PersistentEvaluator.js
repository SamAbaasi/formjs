// src/formjs/extension/FeelRuntimeEvaluator/PersistentEvaluator.js

import { evaluate } from '../FeelEngine';

export class PersistentEvaluator {
  constructor(eventBus, form, feelContextProvider) {
    this._eventBus = eventBus;
    this._form = form;
    this._feelContextProvider = feelContextProvider;
    this._evaluating = false;
    this._initialized = false;
    this._feelEngine = null;
    this._persistentStates = new Map();

    // Debug toggle
    this._debug = false;

    // Initialize FEEL engine
    try {
      this._feelEngine = { evaluate };
    } catch (err) {
      console.warn(
        '%c[PersistentEvaluator] ⚠️ FEEL engine not available, using JS fallback',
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

    // Apply persistent state after form renders
    this._eventBus.on('form.rendered', () => {
      setTimeout(() => this._applyPersistentToDOM(), 50);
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
    console.warn('[PersistentEvaluator] 🚫 No form, state, or schema available');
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
    const previousStates = new Map(this._persistentStates);

    components.forEach((component) => {
      // ✅ Use key for fields, id for groups
      const identifier = component.key || component.id;
      if (!identifier) return;

      const rawPersistent = component.persistent;
      let isPersistent = false;
      let reason = '';

      // 1. Expression first (FEEL should override static flag)
      if (this._hasExpression(component)) {
        const expr = this._getExpression(component);
        try {
          const result = this.evaluatePersistent(expr, data);
          const interpreted = this._interpretAsBoolean(result);
          isPersistent = interpreted;
          reason = `FEEL expression (${expr}) → ${interpreted}`;
        } catch (err) {
          console.error(`  ❌ Error evaluating ${identifier}:`, err.message);
          isPersistent = false;
          reason = 'Error during FEEL evaluation → default false';
        }
      }
      // 2. Static fallback
      else if (rawPersistent === true) {
        isPersistent = true;
        reason = 'Static persistent=true in schema';
      }
      // 3. No rule at all
      else {
        isPersistent = false;
        reason = 'No persistent flag or expression';
      }

      const previousState = previousStates.get(identifier);
      if (previousState !== isPersistent) hasChanges = true;

      this._persistentStates.set(identifier, isPersistent);
    });
    if (hasChanges) {
      this._applyPersistentToDOM();
      this._eventBus.fire('persistent.states.changed', {
        states: Object.fromEntries(this._persistentStates)
      });
    }
  } catch (err) {
    console.error('[PersistentEvaluator] ❌ Error:', err);
  } finally {
    this._evaluating = false;
  }
}

  _hasExpression(component) {
    return typeof component.persistentExpression === 'string' &&
           component.persistentExpression.trim().length > 0;
  }

  _getExpression(component) {
    if (this._hasExpression(component)) {
      return component.persistentExpression;
    }
    return null;
  }

  _applyPersistentToDOM() {
    requestAnimationFrame(() => {
      this._persistentStates.forEach((isPersistent, fieldKey) => {
        const fieldElement = this._findFieldElement(fieldKey);
        if (!fieldElement) return;

        if (isPersistent) {
          fieldElement.classList.add('fjs-persistent');
          fieldElement.setAttribute('data-persistent', 'true');
        } else {
          fieldElement.classList.remove('fjs-persistent');
          fieldElement.removeAttribute('data-persistent');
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

  evaluatePersistent(expression, data) {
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
      console.error(`Persistent eval error for "${expression}":`, err.message);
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

  isFieldPersistent(identifier) {
    return this._persistentStates.get(identifier) || false;
  }


  getPersistentStates() {
    return Object.fromEntries(this._persistentStates);
  }

  clearStates() {
    this._persistentStates.clear();
  }
}

PersistentEvaluator.$inject = ['eventBus', 'form', 'feelContextProvider'];