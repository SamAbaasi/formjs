// src/formjs/extention/GridFieldValidation/GridFieldValidationEvaluator.js

import { get } from 'min-dash';

export class GridFieldValidationEvaluator {
  constructor(eventBus, form, formFieldRegistry) {
    this._eventBus = eventBus;
    this._form = form;
    this._formFieldRegistry = formFieldRegistry;
    this._evaluating = false;
    this._initialized = false;
    this._validationErrors = {};
    this._lastEvaluatedData = {};
    // Initialize on form init
    this._eventBus.on('form.init', () => {
      this._initialized = true;
      setTimeout(() => this.evaluateAll(), 50);
    });

    // Re-evaluate when data changes
    this._eventBus.on('changed', (event) => {
      if (!this._initialized || this._evaluating) {
        return;
      }

      const { field } = event;

      // Only evaluate if a gridfield changed or if we can't determine the field
      if (!field || this._isGridField(field.id)) {
        setTimeout(() => {
          if (!this._evaluating) {
            this.evaluateAll();
          }
        }, 10);
      }
    });

    // Re-evaluate when schema changes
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
   * Check if a field ID corresponds to a gridfield
   */
  _isGridField(fieldId) {
    if (!this._form || !this._form._state || !this._form._state.schema) {
      return false;
    }

    const schema = this._form._state.schema;
    const components = this._getAllComponents(schema?.components || []);

    const component = components.find((c) => c.id === fieldId);
    return component && component.type === 'gridfield';
  }

  /**
   * Helper to recursively collect all components including nested ones
   */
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

  /**
   * Get current validation errors
   */
  getValidationErrors() {
    return { ...this._validationErrors };
  }

  /**
   * Evaluate all gridfield components for validation errors
   */
  evaluateAll() {
    if (!this._form || !this._form._state || !this._form._state.schema) {
      console.warn('[GridFieldValidationEvaluator] 🚫 No form, state, or schema available');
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
      const currentGridData = {};

      // Filter only gridfield components
      const gridComponents = components.filter((c) => c.type === 'gridfield' && c.key);

      for (const component of gridComponents) {
        const fieldKey = component.key;
        const fieldId = component.id;
        const gridValue = data[fieldKey];

        // Track current data for change detection
        currentGridData[fieldId] = gridValue;

        // Get validation rules from grid_config
        const validationRules = get(component, ['grid_config', 'validation_rules'], []);

        // Skip if no validation rules or empty/null value
        if (!validationRules || validationRules.length === 0 || !gridValue) {
          continue;
        }

        // Convert value format to rows
        const { rows, columns } = this._valueToRowsFormat(gridValue, component.grid_config || {});

        if (rows.length === 0 || columns.length === 0) {
          continue;
        }

    // Validate each cell
    const cellErrors = [];
    rows.forEach((row, rowIndex) => {
      columns.forEach((col) => {
        const cellValue = row[col];
        const error = this._validateCell(rowIndex, col, cellValue, validationRules, row); // ✅ Pass row
        
        if (error) {
          cellErrors.push({
            row: rowIndex,
            column: col,
            value: cellValue,
            message: error,
          });
        }
      });
    });

            // If there are cell errors, create a field-level error
            if (cellErrors.length > 0) {
            // ✅ Create detailed error message with custom messages
            const errorSummary = `Grid has ${cellErrors.length} validation error(s)`;
            const detailedErrors = cellErrors.map(e => 
                `Row ${e.row + 1}, ${e.column}: ${e.message}`
            ).join('; ');
            
            const fullErrorMessage = `${errorSummary}`;
            
            newErrors[fieldId] = [fullErrorMessage];
            }
      }

      // Check if errors or grid data changed
      const previousErrors = { ...this._validationErrors };
      const previousData = { ...this._lastEvaluatedData };

      const errorsChanged = JSON.stringify(previousErrors) !== JSON.stringify(newErrors);
      const dataChanged = JSON.stringify(previousData) !== JSON.stringify(currentGridData);

      if (!errorsChanged && !dataChanged) {
        this._evaluating = false;
        return;
      }

      this._validationErrors = newErrors;
      this._lastEvaluatedData = currentGridData;

      // Update form state
      this._updateFormState(previousErrors, newErrors);

    } catch (err) {
      console.error('[GridFieldValidationEvaluator] ❌ Error:', err);
    } finally {
      this._evaluating = false;
    }
  }

  /**
   * Update form state with new validation errors
   */
_updateFormState(previousErrors, newErrors) {
  // Get current form errors
  const currentFormErrors = { ...(this._form._state?.errors || {}) };

  // Remove old grid validation errors that are no longer present
  for (const fieldId of Object.keys(previousErrors)) {
    if (!newErrors[fieldId] && currentFormErrors[fieldId]) {
      // Only remove if it matches our previous error
      if (JSON.stringify(currentFormErrors[fieldId]) === JSON.stringify(previousErrors[fieldId])) {
        delete currentFormErrors[fieldId];
      }
    }
  }

  // Add/update grid validation errors
  for (const [fieldId, errors] of Object.entries(newErrors)) {
    currentFormErrors[fieldId] = errors;
  }
  // ✅ CRITICAL: Always update state to ensure errors persist
  this._form._setState({ errors: currentFormErrors });
}
  /**
   * Validate a single cell against validation rules
   */
// In GridFieldValidationEvaluator.js

_validateCell(rowIndex, colName, cellValue, validationRules, row) {
  const applicableRules = validationRules.filter((rule) => {
    if (!rule.columns) return false;
    const columnList = rule.columns.split(',').map((c) => c.trim()).filter((c) => c);
    return columnList.includes(colName);
  });

  for (const rule of applicableRules) {
    const ruleType = rule.type || 'regex';
    const isRequired = rule.isRequired || false;

    if (ruleType === 'regex') {
      // ✅ Check if value is required
      if (isRequired) {
        const isEmpty = cellValue === undefined || 
                       cellValue === null || 
                       String(cellValue).trim() === '';
        
        if (isEmpty) {
          return rule.message || 'This field is required';
        }
      }

      // Existing regex validation
      if (rule.regex) {
        try {
          const regex = new RegExp(rule.regex);
          const currentValue = String(cellValue || '');
          
          // Only validate if there's a value
          if (currentValue && !regex.test(currentValue)) {
            return rule.message || `Value does not match pattern: ${rule.regex}`;
          }
        } catch (e) {
          console.error('[GridFieldValidationEvaluator] Invalid regex pattern:', rule.regex, e);
          return rule.message || 'Invalid validation pattern';
        }
      }
    } else if (ruleType === 'conditional') {
      const { referenceColumn, referenceValue, allowedPattern } = rule;
      
      if (!referenceColumn || !referenceValue || !allowedPattern) {
        console.warn('[GridFieldValidationEvaluator] Incomplete conditional rule:', rule);
        continue;
      }

      // Check if reference column has trigger value
      const referenceCell = row[referenceColumn];
      if (String(referenceCell || '').trim() === String(referenceValue).trim()) {
        // ✅ Check if value is required when condition meets
        if (isRequired) {
          const isEmpty = cellValue === undefined || 
                         cellValue === null || 
                         String(cellValue).trim() === '';
          
          if (isEmpty) {
            return rule.message || `This field is required when ${referenceColumn} is "${referenceValue}"`;
          }
        }

        // Validate against regex pattern
        try {
          const regex = new RegExp(allowedPattern);
          const currentValue = String(cellValue || '');
          
          // Only validate if there's a value
          if (currentValue && !regex.test(currentValue)) {
            return rule.message || 
              `When ${referenceColumn} is "${referenceValue}", ${colName} must match pattern: ${allowedPattern}`;
          }
        } catch (e) {
          console.error('[GridFieldValidationEvaluator] Invalid conditional pattern:', allowedPattern, e);
          return rule.message || 'Invalid conditional validation pattern';
        }
      }
    }
  }

  return null;
}

  /**
   * Convert grid value format to rows and columns
   * (Same logic as in GridFieldRenderer)
   */
  _valueToRowsFormat(value, gridConfig) {
    const _colsOrder = '__cols__order__';
    let columns = [];
    let rows = [];

    if (!value || typeof value !== 'object') {
      return { rows, columns };
    }

    if (gridConfig.dynamic_grid || !gridConfig.grid_columns) {
      if (value[_colsOrder]) {
        columns = [...value[_colsOrder]];
      } else {
        columns = Object.keys(value).filter((key) => key !== _colsOrder);
      }
    } else {
      columns = gridConfig.grid_columns
        ? gridConfig.grid_columns
            .split(',')
            .map((col) => col.trim())
            .filter((col) => col)
        : [];
    }

    if (columns.length > 0 && value[columns[0]]) {
      const rowCount = value[columns[0]].length || 0;
      for (let i = 0; i < rowCount; i++) {
        const row = {};
        columns.forEach((col) => {
          const cellValue = value[col] && value[col][i];
          if (cellValue === 0 || cellValue === '0') {
            row[col] = cellValue;
          } else if (cellValue !== undefined) {
            row[col] = cellValue;
          } else {
            row[col] = '';
          }
        });
        rows.push(row);
      }
    }

    return { rows, columns };
  }

  /**
   * Clear all validation errors
   */
  clearErrors() {
    this._validationErrors = {};
    this._lastEvaluatedData = {};
  }
}

GridFieldValidationEvaluator.$inject = ['eventBus', 'form', 'formFieldRegistry'];