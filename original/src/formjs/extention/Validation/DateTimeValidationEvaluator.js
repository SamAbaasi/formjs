// src/formjs/extention/validation/DateTimeValidationEvaluator.js

import { get } from 'min-dash';
import { evaluate } from '../FeelEngine';
import { date as feelDate } from 'feelin';

const DATETIME_TYPES = ['date', 'datetime', 'time'];

function toFeelTemporal(value) {
  if (value === null || value === undefined || value === '') {
    return value;
  }

  if (value instanceof Date) {
    return feelDate(value.toISOString());
  }

  if (typeof value === 'string') {
    if (/^\d{4}-\d{2}-\d{2}/.test(value)) {
      const normalizedValue = value.replace(
        /^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})/,
        '$1T$2'
      );
      return feelDate(normalizedValue);
    }

    if (/^\d{2}:\d{2}/.test(value)) {
      return feelDate(null, value);
    }
  }

  return value;
}

function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export class DateTimeValidationEvaluator {
  constructor(eventBus, form, feelContextProvider) {
    this._eventBus = eventBus;
    this._form = form;
    this._feelContextProvider = feelContextProvider;
    this._evaluating = false;
    this._initialized = false;
    this._validationErrors = {};
    this._lastEvaluatedValues = {};
    this._feelEngine = null;

    try {
      this._feelEngine = { evaluate };
    } catch (err) {
      console.warn(
        '%c[DateTimeValidationEvaluator] ⚠️ FEEL engine not available, using JS fallback',
        'color: #FF9800',
        err
      );
    }

    this._eventBus.on('form.init', () => {
      this._initialized = true;
      setTimeout(() => this.evaluateAll(), 50);
    });

    // ✅ IMPROVED: Only re-evaluate when datetime fields change
    this._eventBus.on('changed', (event) => {
      if (!this._initialized || this._evaluating) {
        return;
      }
      
      const { field } = event;
      
      // Only evaluate if a datetime field changed or if we can't determine the field
      if (!field || this._isDateTimeField(field.id)) {
        setTimeout(() => {
          if (!this._evaluating) {
            this.evaluateAll();
          }
        }, 10);
      }
    });

    this._eventBus.on('propertiesPanel.updated', () => {
      if (!this._initialized || this._evaluating) {
        return;
      }
      setTimeout(() => {
        if (!this._evaluating) {
          this.evaluateAll();
        }
      }, 50);
    });
  }

  /**
   * Check if a field ID corresponds to a datetime field
   */
  _isDateTimeField(fieldId) {
    if (!this._form || !this._form._state || !this._form._state.schema) {
      return false;
    }
    
    const schema = this._form._state.schema;
    const components = this._getAllComponents(schema?.components || []);
    
    const component = components.find(c => c.id === fieldId);
    return component && DATETIME_TYPES.includes(component.type);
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

  getValidationErrors() {
    return { ...this._validationErrors };
  }

  evaluateAll() {
    if (!this._form || !this._form._state || !this._form._state.schema) {
      console.warn('[DateTimeValidationEvaluator] 🚫 No form, state, or schema available');
      return;
    }

    this._evaluating = true;

    try {
      const schema = this._form._state.schema;
      const data = this._form._state.data || {};
      
      const components = this._getAllComponents(schema?.components || []);

      if (!Array.isArray(components) || components.length === 0) {
        this._evaluating = false;
        return;
      }

      const newErrors = {};
      const currentValues = {};

      // ✅ IMPROVED: Only collect datetime field values for comparison
      const datetimeComponents = components.filter(c => 
        DATETIME_TYPES.includes(c.type) && c.key
      );

      for (const component of datetimeComponents) {
        const fieldKey = component.key;
        const fieldId = component.id;
        const fieldValue = data[fieldKey];

        currentValues[fieldId] = fieldValue;

        const rules = get(component, ['validation_rules'], []);

        // Skip if no validation rules or empty value
        if (!rules || rules.length === 0 || 
            fieldValue === null || fieldValue === undefined || fieldValue === '') {
          continue;
        }

        // Validate each rule
        for (let i = 0; i < rules.length; i++) {
          const rule = rules[i];

          if (!rule.expression || !rule.expression.startsWith('=')) {
            continue;
          }

          try {
            const result = this._evaluateExpression(rule.expression, fieldKey, fieldValue, data);

            if (result === false) {
              const errorMessage = rule.message || `Validation failed: ${rule.expression}`;
              
              newErrors[fieldId] = [errorMessage];
              break;
            }
          } catch (error) {
            console.error('[DateTimeValidationEvaluator] Evaluation error:', error);
            
            newErrors[fieldId] = [rule.message || 'Validation error'];
            break;
          }
        }
      }

      // ✅ IMPROVED: Better change detection
      const previousErrors = { ...this._validationErrors };
      const previousValues = { ...this._lastEvaluatedValues };
      
      // Check if errors changed
      const errorsChanged = JSON.stringify(previousErrors) !== JSON.stringify(newErrors);
      
      // ✅ IMPROVED: Only check datetime field values, not all form data
      const relevantValuesChanged = Object.keys(currentValues).some(fieldId => {
        return currentValues[fieldId] !== previousValues[fieldId];
      });

      if (!errorsChanged && !relevantValuesChanged) {
        this._evaluating = false;
        return;
      }

      this._validationErrors = newErrors;
      this._lastEvaluatedValues = currentValues;


      // Get current form errors
      const currentFormErrors = { ...this._form._state?.errors } || {};

      // Remove old datetime validation errors
      for (const fieldId of Object.keys(previousErrors)) {
        if (!newErrors[fieldId] && currentFormErrors[fieldId]) {
          if (JSON.stringify(currentFormErrors[fieldId]) === JSON.stringify(previousErrors[fieldId])) {
            delete currentFormErrors[fieldId];
          }
        }
      }

      // Add/update datetime validation errors
      for (const [fieldId, errors] of Object.entries(newErrors)) {
        currentFormErrors[fieldId] = errors;
      }


      this._form._setState({ errors: currentFormErrors });


    } catch (err) {
      console.error('[DateTimeValidationEvaluator] ❌ Error:', err);
    } finally {
      this._evaluating = false;
    }
  }

  _evaluateExpression(expression, fieldKey, fieldValue, formData) {
    // ✅ IMPROVED: Only pass relevant data to context
    const relevantData = this._getRelevantFormData(formData, fieldKey);
    const context = this.prepareContext(relevantData, fieldValue);
    try {
      let cleanExpr = expression.trim();
      if (cleanExpr.startsWith('=')) {
        cleanExpr = cleanExpr.substring(1).trim();
      }

      // Keep successful FEEL null/undefined (e.g. `else null`) — do not treat as unavailable.
      if (this._feelEngine) {
        try {
          return this._feelEngine.evaluate('expression', cleanExpr, context);
        } catch (feelErr) {
          console.error(
            `[DateTimeValidationEvaluator] Invalid FEEL expression "${expression}":`,
            feelErr.message
          );
          throw feelErr;
        }
      }

      throw new Error('FEEL engine is unavailable');
    } catch (err) {
      console.error('[DateTimeValidationEvaluator] Evaluation failed:', err);
      throw err;
    }
  }

  /**
   * ✅ NEW: Extract only datetime fields referenced in expressions
   */
  _getRelevantFormData(formData, currentFieldKey) {
    const schema = this._form._state.schema;
    const components = this._getAllComponents(schema?.components || []);
    
    // Get all datetime field keys
    const datetimeFieldKeys = new Set(
      components
        .filter(c => DATETIME_TYPES.includes(c.type) && c.key)
        .map(c => c.key)
    );
    
    // Only include datetime fields in the context
    const relevantData = {};
    for (const [key, value] of Object.entries(formData)) {
      if (datetimeFieldKeys.has(key)) {
        relevantData[key] = value;
      }
    }
    
    return relevantData;
  }

  prepareContext(formData, fieldValue) {
    const temporalFormData = Object.fromEntries(
      Object.entries(formData).map(([key, value]) => [key, toFeelTemporal(value)])
    );
    const context = this._feelContextProvider.buildContext(temporalFormData, {
      form: this._form,
      includeSchemaFields: false,
      includeDefaultHelpers: false
    });

    // Handle current field value
    context.value = toFeelTemporal(fieldValue);
    const isTimeOnly = typeof fieldValue === 'string' &&
      /^\d{2}:\d{2}/.test(fieldValue);

    // Helper functions
    context.now = () => {
      if (isTimeOnly) {
        return feelDate(null, new Date().toTimeString().slice(0, 8));
      }

      return feelDate();
    };
    
    context.today = () => {
      return feelDate(getLocalDateString());
    };
    
    context.date = (val) => {
      return toFeelTemporal(val);
    };

    context.time = (val) => {
      return typeof val === 'string' ? feelDate(null, val) : val;
    };

    return context;
  }

}

DateTimeValidationEvaluator.$inject = ['eventBus', 'form', 'feelContextProvider'];