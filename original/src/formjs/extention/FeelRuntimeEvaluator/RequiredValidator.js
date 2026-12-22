// src/formjs/extention/RequiredEntry/RequiredValidator.js

export class RequiredValidator {
  constructor(eventBus, form, requiredEvaluator, formFieldRegistry) {
    this._eventBus = eventBus;
    this._form = form;
    this._requiredEvaluator = requiredEvaluator;
    this._formFieldRegistry = formFieldRegistry;

    // Hook into form validation once form exists
    this._eventBus.on('form.init', () => {
      setTimeout(() => this._hookIntoValidation(), 100);
    });

    // When required states flip (e.g., num1 -> 11), recompute + surface errors
    this._eventBus.on('required.states.changed', () => this._applyErrorsToForm());

    // Ensure submit surfaces dynamic-required errors as native UI (border + msg)
    this._eventBus.on('submit', () => this._applyErrorsToForm());
  }

  _hookIntoValidation() {
    const originalValidate = this._form.validate?.bind(this._form) || (() => ({}));

    this._form.validate = () => {
      // 1) original form-js validation
      const originalErrors = originalValidate() || {};

      // 2) our dynamic required validation
      const customErrors = this._validateRequired();

      // 3) merge -> arrays when both exist for the same field
      const merged = { ...originalErrors };
      for (const [key, err] of Object.entries(customErrors)) {
        if (!merged[key]) {
          merged[key] = err;
        } else if (Array.isArray(merged[key])) {
          merged[key].push(err);
        } else {
          merged[key] = [ merged[key], err ];
        }
      }

      return merged;
    };
  }

  _applyErrorsToForm() {
    // Call the (overridden) validate() and push to form state so runtime shows UI
    const errors = this._form.validate() || {};
    // This mirrors how you already mutate state in BindingEvaluator
    this._form._setState({ errors }); // ❗ required for border + message to appear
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

  _validateRequired() {
    const errors = {};

    if (!this._form || !this._form._state || !this._form._state.schema) {
      return errors;
    }

    const schema = this._form._state.schema;
    const data = this._form._state.data || {};
    const fields = this._formFieldRegistry?.getAll?.() || [];

    const allComponents = this._getAllComponents(schema?.components || []);
    if (allComponents.length === 0) return errors;

    for (const component of this._getAllComponents(schema.components || [])) {
      if (!component?.key) continue;

      // static validate.required (message or boolean)
      const staticRequired =
        component.required === true || component.validate?.required === true;

      // dynamic required computed by RequiredEvaluator
      const dynamicRequired = this._requiredEvaluator.isFieldRequired(component.key);

      // optional: some renderers stash runtime flags on field instances
      const field = fields.find(f => f.config?.key === component.key);
      const fieldDynamicRequired = field?.config?._dynamicRequired || false;

      const isRequired = staticRequired || dynamicRequired || fieldDynamicRequired;

      if (isRequired) {
        const value = data[component.key];
        if (this._isValueEmpty(value)) {
          errors[component.key] = this._getErrorMessage(component);
        }
      }
    }

    return errors;
  }

  _isValueEmpty(value) {
    if (value === null || value === undefined) return true;
    if (typeof value === 'string' && value.trim() === '') return true;
    if (Array.isArray(value) && value.length === 0) return true;
    if (typeof value === 'object' && Object.keys(value).length === 0) return true;
    return false;
  }

  _getErrorMessage(component) {
    // If you store a custom message in validate.required, prefer it
    if (typeof component.validate?.required === 'string') {
      return component.validate.required;
    }
    const label = component.label || component.key;
    return `${label} is required`;
  }
}

RequiredValidator.$inject = ['eventBus', 'form', 'requiredEvaluator', 'formFieldRegistry'];