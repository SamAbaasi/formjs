// src/formjs/extention/validation/DateTimeValidationValidator.js

export class DateTimeValidationValidator {
  constructor(eventBus, form, dateTimeValidationEvaluator) {
    this._eventBus = eventBus;
    this._form = form;
    this._evaluator = dateTimeValidationEvaluator;


    // Hook into form validation once form exists
    this._eventBus.on('form.init', () => {
      setTimeout(() => this._hookIntoValidation(), 100);
    });

    // ✅ Listen for datetime validation changes and update form state directly
    this._eventBus.on('datetime.validation.changed', (event) => {
      // Directly update form errors without calling validate()
      this._updateFormErrors(event.errors);
    });

    // Ensure submit surfaces validation errors
    this._eventBus.on('submit', () => {
      // On submit, just ensure validation is run
      if (this._form.validate) {
        const errors = this._form.validate();
        this._form._setState({ errors });
      }
    });
  }

  _hookIntoValidation() {
    if (!this._form || !this._form.validate) {
      console.warn('[DateTimeValidationValidator] Form validate method not available');
      return;
    }

    const originalValidate = this._form.validate?.bind(this._form) || (() => ({}));

    this._form.validate = () => {
      
      // 1) original form-js validation
      const originalErrors = originalValidate() || {};

      // 2) our datetime validation errors from evaluator (already in array format)
      const customErrors = this._evaluator.getValidationErrors();

      // 3) merge -> combine arrays when both exist for the same field
      const merged = { ...originalErrors };
      for (const [key, err] of Object.entries(customErrors)) {
        if (!merged[key]) {
          merged[key] = err;
        } else if (Array.isArray(merged[key])) {
          merged[key] = [...merged[key], ...err];
        } else {
          merged[key] = [merged[key], ...err];
        }
      }


      return merged;
    };

  }

  _updateFormErrors(datetimeErrors) {
    if (!this._form || !this._form._state) {
      console.error('[DateTimeValidationValidator] No form or form state available');
      return;
    }
    // Get current form errors
    const currentErrors = { ...this._form._state.errors } || {};
    
    // Get all datetime field IDs that have rules
    const schema = this._form._state.schema;
    const components = this._getAllComponents(schema?.components || []);
    const datetimeFieldIds = new Set();
    
    for (const component of components) {
      if (['date', 'datetime', 'time'].includes(component.type) && component.validation_rules?.length > 0) {
        datetimeFieldIds.add(component.id);
      }
    }
    
    // Remove old datetime validation errors for fields that no longer have errors
    for (const fieldId of datetimeFieldIds) {
      if (!datetimeErrors[fieldId] && currentErrors[fieldId]) {
        delete currentErrors[fieldId];
      }
    }
    
    // Add new datetime validation errors
    for (const [fieldId, errors] of Object.entries(datetimeErrors)) {
      currentErrors[fieldId] = errors;
    }
    
    // Update form state - this triggers re-render
    this._form._setState({ errors: currentErrors });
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
}

DateTimeValidationValidator.$inject = ['eventBus', 'form', 'dateTimeValidationEvaluator'];