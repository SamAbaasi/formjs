// src/formjs/extention/GridFieldValidation/GridFieldValidationValidator.js

export class GridFieldValidationValidator {
  constructor(eventBus, form, gridFieldValidationEvaluator) {
    this._eventBus = eventBus;
    this._form = form;
    this._evaluator = gridFieldValidationEvaluator;

    this._eventBus.on('form.init', () => {
      setTimeout(() => this._hookIntoValidation(), 100);
    });
  }

  _hookIntoValidation() {
    if (!this._form || !this._form.validate) {
      console.warn('[GridFieldValidationValidator] Form validate method not available');
      return;
    }

    const originalValidate = this._form.validate?.bind(this._form) || (() => ({}));

    this._form.validate = () => {
      // ✅ CRITICAL: Force evaluator to run NOW before validation
      this._evaluator.evaluateAll();

      // 1) Run original form-js validation
      const originalErrors = originalValidate() || {};

      // 2) Get grid errors (fresh, just evaluated)
      const gridErrors = this._evaluator.getValidationErrors();

      // 3) Merge errors
      const merged = { ...originalErrors };
      for (const [fieldId, errorArray] of Object.entries(gridErrors)) {
        if (!merged[fieldId]) {
          merged[fieldId] = errorArray;
        } else if (Array.isArray(merged[fieldId])) {
          merged[fieldId] = [...merged[fieldId], ...errorArray];
        } else {
          merged[fieldId] = [merged[fieldId], ...errorArray];
        }
      }

      // ✅ Update form state so errors are visible
      this._form._setState({ errors: merged });

      return merged;
    };
  }
}

GridFieldValidationValidator.$inject = ['eventBus', 'form', 'gridFieldValidationEvaluator'];