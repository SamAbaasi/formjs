// src/formjs/extention/FeelValidator/FeelValidator.js

import { evaluate } from '../FeelEngine';

export class FeelValidator {
  constructor(eventBus, form, formFieldRegistry, feelContextProvider) {
    this._eventBus = eventBus;
    this._form = form;
    this._formFieldRegistry = formFieldRegistry;
    this._feelContextProvider = feelContextProvider;
    this._feelEngine = { evaluate };
    this._validating = false;  // ✅ Prevent re-entry
    this._lastErrors = {};     // ✅ Track previous errors
    
    // Debug toggle
    this._debug = false;

    // Hook into form validation
    this._eventBus.on('form.init', () => {
      setTimeout(() => this._hookIntoValidation(), 100);
    });

    // ✅ REMOVED: Don't validate on every 'changed' event
    // This was causing infinite re-rendering
    // Validation will happen through the hooked validate() method

    // Ensure validation on submit
    this._eventBus.on('submit', () => {
      // Submit already calls validate(), so we don't need to do anything here
      // Just ensure errors are applied if validate() wasn't called
      if (Object.keys(this._lastErrors).length > 0) {
        this._applyErrorsToForm();
      }
    });
  }

  _hookIntoValidation() {
    const originalValidate = this._form.validate?.bind(this._form) || (() => ({}));

    this._form.validate = () => {
      // ✅ Prevent re-entry
      if (this._validating) {
        return this._lastErrors;
      }

      this._validating = true;

      try {
        // 1) Original form-js validation
        const originalErrors = originalValidate() || {};

        // 2) Our custom FEEL validation
        const customErrors = this._validateFeel();

        // 3) Merge errors
        const merged = { ...originalErrors };
        for (const [key, err] of Object.entries(customErrors)) {
          if (!merged[key]) {
            merged[key] = err;
          } else if (Array.isArray(merged[key])) {
            merged[key].push(err);
          } else {
            merged[key] = [merged[key], err];
          }
        }

        // ✅ Store for comparison
        this._lastErrors = merged;

        return merged;
      } finally {
        this._validating = false;
      }
    };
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

  _validateFeel() {
    const errors = {};

    if (!this._form || !this._form._state || !this._form._state.schema) {
      return errors;
    }

    const schema = this._form._state.schema;
    const data = this._form._state.data || {};

    const allComponents = this._getAllComponents(schema?.components || []);
    if (allComponents.length === 0) return errors;

    for (const component of this._getAllComponents(schema.components || [])) {
      if (!component?.key) continue;

      // Check if component has custom validation rules
      const validationRules = component.validate?.customValidations || [];
      
      if (!Array.isArray(validationRules) || validationRules.length === 0) {
        continue;
      }

      // Evaluate each validation rule
      for (const rule of validationRules) {
        if (!rule.expression) continue;

        try {
          const isValid = this._evaluateValidation(rule.expression, data);
          
          if (!isValid) {
            // Use custom message or default
            const errorMessage = rule.message || 
              `Validation failed for ${component.label || component.key}`;
            
            if (!errors[component.key]) {
              errors[component.key] = errorMessage;
            } else if (Array.isArray(errors[component.key])) {
              errors[component.key].push(errorMessage);
            } else {
              errors[component.key] = [errors[component.key], errorMessage];
            }
          }
        } catch (err) {
          console.error(
            `[FeelValidator] Error evaluating ${component.key}:`,
            err.message
          );
        }
      }
    }

    return errors;
  }

  _evaluateValidation(expression, data) {
    if (!expression || typeof expression !== 'string') return true;

    try {
      // Clean the expression
      let cleanExpr = expression.trim();
      if (cleanExpr.startsWith('=')) {
        cleanExpr = cleanExpr.substring(1).trim();
      }

      // Prepare context with typed values
      const context = this._prepareContext(data);

      // Try FEEL engine first
      if (this._feelEngine) {
        try {
          const result = this._feelEngine.evaluate('expression', cleanExpr, context);
          
          if (result !== null && result !== undefined) {
            return this._interpretAsBoolean(result);
          }
        } catch (feelErr) {
          console.warn(`FEEL evaluation failed, trying JavaScript: ${feelErr.message}`);
        }
      }

      // Fallback to JavaScript
      return this._evaluateJavaScript(cleanExpr, context);
    } catch (err) {
      console.error(`Validation eval error for "${expression}":`, err.message);
      return true; // On error, consider valid to avoid blocking
    }
  }

  _prepareContext(data) {
    return this._feelContextProvider.buildContext(data, {
      form: this._form,
      includeSchemaFields: false
    });
  }

  _evaluateJavaScript(expression, context) {
    try {
      const keys = Object.keys(context);
      const values = Object.values(context);
      
      const fnBody = `
        'use strict';
        try {
          return (${expression});
        } catch (e) {
          console.error('Expression error:', e.message);
          return true;
        }
      `;
      
      const fn = new Function(...keys, fnBody);
      return fn(...values);
    } catch (err) {
      console.error(`JavaScript eval error:`, err.message);
      return true;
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

  _applyErrorsToForm() {
    // ✅ Only apply if not already validating
    if (this._validating) return;

    const errors = this._form.validate() || {};
    
    // ✅ Only setState if errors actually changed
    const currentErrors = this._form._state?.errors || {};
    if (JSON.stringify(currentErrors) !== JSON.stringify(errors)) {
      this._form._setState({ errors });
    }
  }
}

FeelValidator.$inject = [
  'eventBus',
  'form',
  'formFieldRegistry',
  'feelContextProvider'
];