// src/formjs/extention/RequiredEntry/RequiredEvaluator.js

import { evaluate } from '../FeelEngine';

export class RequiredEvaluator {
  constructor(eventBus, form, feelContextProvider) {
    this._eventBus = eventBus;
    this._form = form;
    this._feelContextProvider = feelContextProvider;
    this._evaluating = false;
    this._initialized = false;
    this._isDragging = false;
    this._pendingEvaluation = false;
    this._feelEngine = null;
    this._requiredStates = new Map();

    // ✅ Toggle for debugging — set to false in production
    this._debug = false;

    // Initialize FEEL engine
    try {
      this._feelEngine = { evaluate };
    } catch (err) {
      console.warn(
        '%c[RequiredEvaluator] ⚠️ FEEL engine not available, using JS fallback',
        'color: #FF9800',
        err
      );
    }

    // Track drag operations (avoid thrashing during DnD)
    this._eventBus.on('drag.start', () => {
      this._isDragging = true;
    });

    this._eventBus.on('drag.end', () => {
      this._isDragging = false;
      if (this._pendingEvaluation) {
        this._pendingEvaluation = false;
        setTimeout(() => this.evaluateAll(), 100);
      }
    });

    this._eventBus.on('drag.canceled', () => {
      this._isDragging = false;
      this._pendingEvaluation = false;
    });

    // Initialize on form init
    this._eventBus.on('form.init', () => {
      this._initialized = true;
      setTimeout(() => this.evaluateAll(), 50);
    });

    // Re-evaluate when data changes
    this._eventBus.on('changed', () => {
      if (!this._initialized || this._evaluating || this._isDragging) {
        if (this._isDragging) this._pendingEvaluation = true;
        return;
      }
      setTimeout(() => {
        if (!this._evaluating && !this._isDragging) this.evaluateAll();
      }, 50);
    });

    // Re-evaluate when schema changes (property panel updates)
    this._eventBus.on('propertiesPanel.updated', () => {
      if (!this._initialized || this._evaluating || this._isDragging) {
        if (this._isDragging) this._pendingEvaluation = true;
        return;
      }
      setTimeout(() => {
        if (!this._evaluating && !this._isDragging) this.evaluateAll();
      }, 50);
    });

    // Ensure DOM attributes are applied after render cycles
    this._eventBus.on('form.rendered', () => {
      setTimeout(() => this._applyRequiredToDOM(), 50);
    });

    // Belt & suspenders: nudge validation layer on submit
    this._eventBus.on('submit', () => {
      this._applyRequiredToDOM();
      this._eventBus.fire('required.states.changed', {
        states: Object.fromEntries(this._requiredStates)
      });
    });
  }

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
    if (this._isDragging) {
      this._pendingEvaluation = true;
      return;
    }

    if (!this._form || !this._form._state || !this._form._state.schema) {
      console.warn('[RequiredEvaluator] 🚫 No form, state, or schema available');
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

      const isReadOnly = !!this._form?._state?.readOnly;

      let hasChanges = false;
      const previousStates = new Map(this._requiredStates);
      components.forEach((component) => {
        if (!component.key) return;

        const key = component.key;
        const rawStatic = component?.validate?.required;
        const expr = this._getExpression(component);

        let isRequired = false;
        let reason = '';

        // 1) Expression first (FEEL/JS overrides static)
        if (expr) {
          try {
            const result = this.evaluateRequired(expr, data);
            isRequired = this._interpretAsBoolean(result);
            reason = `FEEL expression (${expr}) → ${isRequired}`;
          } catch (err) {
            console.error(`  ❌ Error evaluating ${key}:`, err.message);
            isRequired = false;
            reason = 'Error during FEEL evaluation → default false';
          }
        }
        // 2) Static fallback (validate.required true or string message)
        else if (rawStatic === true || typeof rawStatic === 'string') {
          isRequired = true;
          reason = typeof rawStatic === 'string'
            ? 'Static validate.required (string message)'
            : 'Static validate.required=true';
        }
        // 3) Legacy top-level boolean
        else if (component.required === true) {
          isRequired = true;
          reason = 'Legacy top-level required=true';
        }
        // 4) No rule
        else {
          isRequired = false;
          reason = 'No required flag or expression';
        }

        // Change detection
        const previousState = previousStates.get(key);
        if (previousState !== isRequired || previousState === undefined) {
          hasChanges = true;
        }

        this._requiredStates.set(key, isRequired);
        // CRITICAL FIX: Update schema so Form.js renders correctly
        if (!component.validate) {
          component.validate = {};
        }
        
        if (isRequired) {
          // Keep string message if present; otherwise set boolean true
          component.validate.required = typeof rawStatic === 'string' ? rawStatic : true;
        } else {
          // Remove required from schema when not required
          if ('required' in component.validate) {
            delete component.validate.required;
          }
        }
      });

      if (hasChanges) {
        // CRITICAL: Trigger Form.js re-render with updated schema
        this._form._setState({ 
          schema: { ...schema }  // Shallow clone triggers re-render
        });
        
        // Also apply DOM updates as backup
        if (!isReadOnly) {
          setTimeout(() => this._applyRequiredToDOM(), 0);
        }
        
        this._eventBus.fire('required.states.changed', {
          states: Object.fromEntries(this._requiredStates)
        });
      }
    } catch (err) {
      console.error('[RequiredEvaluator] ❌ Error:', err);
    } finally {
      this._evaluating = false;
    }
  }

  _hasExpression(component) {
    if (typeof component.requiredExpression === 'string' &&
        component.requiredExpression.trim().length > 0) {
      return true;
    }

    if (typeof component.required === 'string' &&
        component.required.trim().length > 0 &&
        component.required.trim().startsWith('=')) {
      return true;
    }

    return false;
  }

  _getExpression(component) {
    if (typeof component.requiredExpression === 'string' &&
        component.requiredExpression.trim().length > 0) {
      return component.requiredExpression;
    }
    if (typeof component.required === 'string' &&
        component.required.trim().length > 0 &&
        component.required.trim().startsWith('=')) {
      return component.required;
    }
    return null;
  }

  evaluateRequired(expression, data) {
    if (!expression || typeof expression !== 'string') return false;

    try {
      let cleanExpr = expression.trim();
      if (cleanExpr.startsWith('=')) {
        cleanExpr = cleanExpr.substring(1).trim();
      }

      const context = this.prepareContext(data);

      // Try FEEL engine first if available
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

      // Fallback to JavaScript evaluation
      return this.evaluateJavaScript(cleanExpr, context);
    } catch (err) {
      console.error(`Required eval error for "${expression}":`, err.message);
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

    return !!value;
  }

  _applyRequiredToDOM() {
    this._requiredStates.forEach((isRequired, fieldKey) => {
      const fieldElement = this._findFieldElement(fieldKey);
      if (!fieldElement) return;

      const inputs = fieldElement.querySelectorAll('input, select, textarea');
      inputs.forEach((input) => {
        if (isRequired) {
          input.setAttribute('required', 'required');
          input.setAttribute('aria-required', 'true');
        } else {
          input.removeAttribute('required');
          input.removeAttribute('aria-required');
        }
      });

      if (isRequired) {
        fieldElement.classList.add('fjs-required');
      } else {
        fieldElement.classList.remove('fjs-required');
      }

      fieldElement.setAttribute('data-required', isRequired ? 'true' : 'false');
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
        const inputName = input.getAttribute('name') || '';
        if (inputId.endsWith(`-${fieldId}`) || inputId === fieldId || inputName === fieldKey) {
          return field;
        }
      }
    }

    return null;
  }

  isFieldRequired(fieldKey) {
    return this._requiredStates.get(fieldKey) || false;
  }

  getRequiredStates() {
    return Object.fromEntries(this._requiredStates);
  }

  clearStates() {
    this._requiredStates.clear();
  }
}

RequiredEvaluator.$inject = ['eventBus', 'form', 'feelContextProvider'];