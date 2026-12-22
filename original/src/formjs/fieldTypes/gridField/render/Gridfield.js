import classNames from 'classnames';
import ExcelJS from 'exceljs';
/*
 * Import components and utilities from our extension API.
 */
import {
  Errors,
  FormContext,
  Description,
  Label,
  FilePicker,
  Numberfield,
  FeelExpressionLanguage
} from '@bpmn-io/form-js';
import {
  html,
  useContext,
  useEffect,
  useState
} from 'diagram-js/lib/ui';

import { ColumnSelect } from './ColumnSelect';

import './gridfield-styles.css';

export const gridType = 'gridfield';

/*
 * Enhanced GridField component with validation rules support
 */
export function GridFieldRenderer(props) {
  const {
    disabled,
    errors = [],
    field,
    readonly,
    value: rawValue
  } = props;

  // State management
  const [loadingFile, setLoadingFile] = useState(false);
  const [columnsErrorMessage, setColumnsErrorMessage] = useState('');
  const [validationErrors, setValidationErrors] = useState({});
  const [hasFileError, setHasFileError] = useState(false); // ✅ NEW: Track file validation errors

  // Value handling - convert from Angular format
  const value = rawValue || {};
  const _colsOrder = '__cols__order__';
  
  // Extract rows and columns from value format
  const { rows, columns } = valueToRowsFormat(value, field.grid_config || {});
  
  const {
    description,
    grid_config = {},
    id,
    label,
    validate = {}
  } = field;

  const {
    dynamic_grid = false,
    grid_columns = '',
    add_row_disabled = false,
    remove_row_disabled = false,
    disable_column_reorder = false,
    disabled_columns = '',
    required_expected_columns = '',
    optional_expected_columns = '',
    max_file_size = 50,
    allowed_file_types = '.xlsx,.xls,.csv',
    validation_rules = [],
    calculation_total_column = '',
    calculate_unique_values = false
  } = grid_config;

  const { formId } = useContext(FormContext);
  const errorMessageId = errors.length === 0 ? undefined : `${prefixId(id, formId)}-error-message`;

  // Parse configurations
  const staticColumns = grid_columns ? grid_columns.split(',').map(c => c.trim()).filter(c => c) : [];
  const disabledColumns = disabled_columns ? 
    disabled_columns.split(',').map(c => parseInt(c.trim())).filter(c => !isNaN(c)) : [];
  const requiredExpectedColumns = required_expected_columns ? 
    required_expected_columns.split(',').map(c => c.trim()).filter(c => c) : [];
  const optionalExpectedColumns = optional_expected_columns ? 
    optional_expected_columns.split(',').map(c => c.trim()).filter(c => c) : [];
  
  // For dynamic grids, use actual imported columns as expected columns if none are configured
  let expectedColumns = [...requiredExpectedColumns, ...optionalExpectedColumns];
  if (dynamic_grid && expectedColumns.length === 0) {
    expectedColumns = [...columns];
  }
  
  const isCheckExpectedCols = dynamic_grid && expectedColumns.length > 0;

  // ✅ UPDATED: Check if field is required
  const isRequired = validate?.required || false;

// Enhanced validation function with regex-based conditional validation
const validateCell = (rowIndex, colName, cellValue, row) => {
  const applicableRules = validation_rules.filter(rule => {
    if (!rule.columns) return false;
    
    const columnList = rule.columns
      .split(',')
      .map(c => c.trim())
      .filter(c => c);
    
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
          
          // Only validate if there's a value (or if required was already checked above)
          if (currentValue && !regex.test(currentValue)) {
            return rule.message || `Value does not match pattern: ${rule.regex}`;
          }
        } catch (e) {
          console.error('Invalid regex pattern:', rule.regex, e);
          return rule.message || 'Invalid validation pattern';
        }
      }
    } else if (ruleType === 'conditional') {
      const { referenceColumn, referenceValue, allowedPattern } = rule;
      
      if (!referenceColumn || !referenceValue || !allowedPattern) {
        console.warn('Incomplete conditional rule:', rule);
        continue;
      }

      // Check if the reference column has the trigger value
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
          
          // Only validate if there's a value (or if required was already checked above)
          if (currentValue && !regex.test(currentValue)) {
            return rule.message || 
              `When ${referenceColumn} is "${referenceValue}", ${colName} must match pattern: ${allowedPattern}`;
          }
        } catch (e) {
          console.error('Invalid conditional pattern:', allowedPattern, e);
          return rule.message || 'Invalid conditional validation pattern';
        }
      }
    }
  }

  return null;
};
// Update the useEffect for validation
useEffect(() => {
  if (validation_rules.length === 0) {
    setValidationErrors({});
    return;
  }

  const newErrors = {};
  rows.forEach((row, rowIndex) => {
    columns.forEach(col => {
      const error = validateCell(rowIndex, col, row[col], row); // Pass full row
      if (error) {
        const key = `${rowIndex}-${col}`;
        newErrors[key] = error;
      }
    });
  });

  setValidationErrors(newErrors);
}, [rows, columns, validation_rules]);
// ✅ UPDATED: Calculate filled rows based on calculation_total_column or first column
  const calculateFilledRows = () => {
    if (rows.length === 0 || columns.length === 0) {
      return { columnName: '', filledCount: 0, totalCount: 0 };
    }
    
    // Determine which column to use for calculation
    let targetColumn = calculation_total_column && calculation_total_column.trim() !== '' 
      ? calculation_total_column.trim() 
      : columns[0];
    
    // If the specified column doesn't exist, fall back to first column
    if (!columns.includes(targetColumn)) {
      targetColumn = columns[0];
    }
    
    // ✅ NEW: Handle unique values calculation
    if (calculate_unique_values) {
      const uniqueValues = new Set();
      rows.forEach(row => {
        const value = row[targetColumn];
        // Only add non-empty values to the set
        if (value === 0 || value === '0') {
          uniqueValues.add(String(value));
        } else if (value !== undefined && value !== null && String(value).trim() !== '') {
          uniqueValues.add(String(value).trim());
        }
      });
      return { columnName: targetColumn, filledCount: uniqueValues.size, totalCount: rows.length };
    }
    
    // Original logic for counting all filled rows
    const filledCount = rows.filter(row => {
      const value = row[targetColumn];
      // ✅ FIXED: Explicitly check for zero to preserve it
      if (value === 0 || value === '0') return true;
      return value !== undefined && value !== null && String(value).trim() !== '';
    }).length;
    
    return { columnName: targetColumn, filledCount, totalCount: rows.length };
  };
  const isLocked = disabled || readonly;

  // Every edit of the grid ends here.
  const onChange = (newValue) => {
    if (!isLocked && props.onChange) {
      props.onChange({
        field,
        value: newValue
      });
    }
  };

const handleInput = (event, rowIndex, col) => {
  if (isLocked) return;

  const newRows = [...rows];
  
  if (!newRows[rowIndex]) {
    newRows[rowIndex] = {};
  }
  
  const newValue = event.target.value;
  newRows[rowIndex][col] = newValue;
  
  // Validate the new value with full row context
  const error = validateCell(rowIndex, col, newValue, newRows[rowIndex]);
  const errorKey = `${rowIndex}-${col}`;
  
  setValidationErrors(prev => {
    const updated = { ...prev };
    if (error) {
      updated[errorKey] = error;
    } else {
      delete updated[errorKey];
    }
    return updated;
  });
  
  const newValueFormat = rowsToValueFormat(newRows, columns);
  onChange(newValueFormat);
};
  const addRow = () => {
    if (add_row_disabled || isLocked) return;
    
    let workingColumns = columns;
    if (workingColumns.length === 0 && !dynamic_grid) {
      workingColumns = staticColumns.length > 0 ? staticColumns : ['Column 1', 'Column 2', 'Column 3'];
    }
    
    const emptyRow = workingColumns.reduce((acc, col) => ({ ...acc, [col]: '' }), {});
    const newRows = [emptyRow, ...rows];
    
    const newValue = rowsToValueFormat(newRows, workingColumns);
    onChange(newValue);
  };

  const removeRow = (index) => {
    if (remove_row_disabled || isLocked) return;
    
    const newRows = rows.filter((_, i) => i !== index);
    
    // Remove validation errors for the deleted row
    setValidationErrors(prev => {
      const updated = { ...prev };
      Object.keys(updated).forEach(key => {
        const [rowIdx] = key.split('-');
        if (parseInt(rowIdx) === index) {
          delete updated[key];
        } else if (parseInt(rowIdx) > index) {
          // Adjust row indices for rows after the deleted one
          const [, col] = key.split('-');
          const newKey = `${parseInt(rowIdx) - 1}-${col}`;
          updated[newKey] = updated[key];
          delete updated[key];
        }
      });
      return updated;
    });
    
    if (newRows.length === 0) {
      clear();
    } else {
      const newValue = rowsToValueFormat(newRows, columns);
      onChange(newValue);
    }
  };

  const columnChange = (value, index) => {
    if (isLocked) return;
    setColumnsErrorMessage('');
    const newCol = value || undefined;
    const prevCol = columns[index];
    const prevIndex = columns.findIndex(x => x === newCol);
    
    const newColumns = [...columns];
    const newRows = [...rows];
    
    if (prevIndex === -1) {
      // Simple rename
      newColumns[index] = newCol;
      newRows.forEach(row => {
        if (row[prevCol] !== undefined) {
          row[newCol] = row[prevCol];
          delete row[prevCol];
        }
      });
      
      // Update validation errors for renamed column
      setValidationErrors(prev => {
        const updated = { ...prev };
        Object.keys(updated).forEach(key => {
          const [rowIdx, col] = key.split('-');
          if (col === prevCol) {
            const newKey = `${rowIdx}-${newCol}`;
            updated[newKey] = updated[key];
            delete updated[key];
          }
        });
        return updated;
      });
    } else {
      // Swap columns
      newColumns[index] = newCol;
      newColumns[prevIndex] = prevCol;
      newRows.forEach(row => {
        const temp = row[newCol];
        row[newCol] = row[prevCol];
        row[prevCol] = temp;
      });
      
      // Swap validation errors
      setValidationErrors(prev => {
        const updated = { ...prev };
        Object.keys(updated).forEach(key => {
          const [rowIdx, col] = key.split('-');
          if (col === prevCol) {
            const newKey = `${rowIdx}-${newCol}`;
            const swapKey = `${rowIdx}-${newCol}`;
            const swapValue = updated[swapKey];
            
            updated[newKey] = updated[key];
            if (swapValue) {
              updated[`${rowIdx}-${prevCol}`] = swapValue;
            }
            delete updated[key];
            delete updated[swapKey];
          }
        });
        return updated;
      });
    }
    
    const newValue = rowsToValueFormat(newRows, newColumns);
    onChange(newValue);
  };

  const fixColumns = () => {
    if (isLocked) return;
    const requiredCols = requiredExpectedColumns;
    const isValid = requiredCols.every(col => columns.includes(col));
    
    if (isValid) {
      setColumnsErrorMessage('');
      setHasFileError(false); // ✅ Clear file error state
      const expectedCols = expectedColumns;
      const newColumns = columns.filter(col => expectedCols.includes(col));
      
      const newRows = rows.map(row => {
        const newRow = {};
        newColumns.forEach(col => {
          newRow[col] = row[col] || '';
        });
        return newRow;
      });
      
      // Clean up validation errors for removed columns
      setValidationErrors(prev => {
        const updated = {};
        Object.keys(prev).forEach(key => {
          const [rowIdx, col] = key.split('-');
          if (newColumns.includes(col)) {
            updated[key] = prev[key];
          }
        });
        return updated;
      });
      
      const newValue = rowsToValueFormat(newRows, newColumns);
      onChange(newValue);
    } else {
      setColumnsErrorMessage('All required columns must be set');
      setHasFileError(true); // ✅ Set file error state
    }
  };

  const performClick = (elemId) => {
    const elem = document.getElementById(elemId);
    if (elem) {
      elem.click();
    }
  };

  const handleFileInput = async (event) => {
    if (isLocked) return;
    const file = event.target.files[0];
    if (!file) return;

    setLoadingFile(true);
    setHasFileError(false); // ✅ Reset error state

    try {
      if (!validateFile(file)) {
        setLoadingFile(false);
        showNotification('Invalid file type or size', 'error');
        return;
      }

      const parsedData = await importExcel(file);
      
      // ✅ UPDATED: Validate required columns and show toast
      if (requiredExpectedColumns.length > 0) {
        const missingColumns = requiredExpectedColumns.filter(col => !parsedData.columns.includes(col));
        if (missingColumns.length > 0) {
          setLoadingFile(false);
          setHasFileError(true); // ✅ Set error state
          setColumnsErrorMessage(`Missing required columns: ${missingColumns.join(', ')}`);
          showNotification(
            `❌ File missing required columns: ${missingColumns.join(', ')}`,
            'error'
          );
          return;
        }
      }

      // ✅ Clear error state on successful upload
      setHasFileError(false);
      setColumnsErrorMessage('');

      const newValue = rowsToValueFormat(parsedData.rows, parsedData.columns);
      onChange(newValue);
      
      showNotification('✅ File imported successfully', 'success');
      event.target.value = '';

    } catch (error) {
      console.error('File import failed:', error);
      showNotification(`❌ Import failed: ${error.message}`, 'error');
      event.target.value = '';
    } finally {
      setLoadingFile(false);
    }
  };

  const validateFile = (file) => {
    const allowedExtensions = allowed_file_types.split(',').map(ext => ext.trim());
    const fileExtension = '.' + file.name.split('.').pop()?.toLowerCase();
    
    if (!allowedExtensions.includes(fileExtension)) {
      return false;
    }

    const maxSizeBytes = max_file_size * 1024 * 1024;
    if (file.size > maxSizeBytes) {
      return false;
    }

    return true;
  };

const exportExcel = async () => {
  try {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Grid Data');
    
    // Add headers
    worksheet.columns = columns.map(col => ({
      header: col,
      key: col,
      width: 15
    }));
    
    // Style header row
    worksheet.getRow(1).font = { bold: true };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE0E0E0' }
    };
    
    // Add data rows
    rows.forEach(row => {
      worksheet.addRow(row);
    });
    
    // Generate buffer and download
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { 
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
    });
    
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${label || 'grid'}.xlsx`;
    link.click();
    window.URL.revokeObjectURL(url);
  } catch (error) {
    console.error('Export failed:', error);
    showNotification('Export failed', 'error');
  }
};

const clear = () => {
  if (isLocked) return;
  onChange(null); // ✅ Simple and effective
  setValidationErrors({});
  setHasFileError(false);
  setColumnsErrorMessage('');
};

  // Calculate grid height based on rows
  const calculateGridHeight = () => {
    const rowHeight = 46;
    const headerHeight = 46;
    const maxHeight = 460;
    const calculatedHeight = headerHeight + (Math.min(rows.length || 1, 10) * rowHeight);
    return Math.min(calculatedHeight, maxHeight);
  };

  const gridHeight = calculateGridHeight();
  const { columnName, filledCount, totalCount } = calculateFilledRows();
  
  // Check if there are any validation errors
  const hasValidationErrors = Object.keys(validationErrors).length > 0;

  return html`<div class=${ formFieldClasses(gridType, { errors, disabled, readonly }) }>
    <${Label}
      id=${ prefixId(id, formId) }
      label=${ label }
      required=${ isRequired } />
    
    ${hasValidationErrors && html`
      <div class="formgridfield-validation-summary">
        <strong>⚠ Validation Errors:</strong> ${Object.keys(validationErrors).length} cell(s) have validation errors
      </div>
    `}
    
    <div 
      class="formgridfield-container ${hasFileError ? 'formgridfield-container-error' : ''} ${errors.length > 0 ? 'has-error' : ''}" 
      style="height: ${gridHeight}px;max-height: ${gridHeight}px;${errors.length > 0 ? 'border: 2px solid var(--ui-field-border-invalid);' : ''}"
    >
      <!-- Actions Bar -->
      <div class="formgridfield-actions formgridfield-d-flex formgridfield-justify-content-between">
        <div class="formgridfield-align-items-center formgridfield-text-muted">
          ${rows.length > 0 && columns.length > 0 ? html`
            <span class="formgridfield-px-3">${columnName}: ${filledCount} rows (Total: ${totalCount} rows)</span>
          ` : ''}
        </div>
        <div>
          <span class="formgridfield-error-message">${columnsErrorMessage}</span>
          ${dynamic_grid ? html`
            <button 
              type="button" 
              class="formgridfield-btn formgridfield-btn-sm formgridfield-btn-secondary formgridfield-m-1"
              onclick=${ () => performClick(prefixId(id, formId) + '-file-input') }
              disabled=${ isLocked || loadingFile }
            >
              ${loadingFile ? 'Importing...' : 'Import Excel'}
            </button>
            <input 
              id="${prefixId(id, formId)}-file-input"
              type="file" 
              accept="${allowed_file_types}"
              onchange=${ handleFileInput }
              disabled=${ isLocked }
              style="display: none;"
            />
          ` : ''}
          <button 
            type="button" 
            class="formgridfield-btn formgridfield-btn-sm formgridfield-btn-secondary formgridfield-m-1"
            onclick=${ exportExcel }
            disabled=${ rows.length === 0 }
          >
            Export Excel
          </button>
          ${!remove_row_disabled ? html`
            <button 
              type="button" 
              class="formgridfield-btn formgridfield-btn-sm formgridfield-btn-secondary formgridfield-m-1"
              onclick=${ clear }
              disabled=${ isLocked }
            >
              Clear
            </button>
          ` : ''}
        </div>
      </div>

      <!-- Grid Table -->
      ${columns.length === 0 ? html`
        <div class="formgridfield-empty">
          <p>No columns configured. ${dynamic_grid ? 'Import a file to get started.' : 'Configure columns in properties.'}</p>
        </div>
      ` : html`
        <div class="formgridfield-viewport">
          <table class="formgridfield-table">
            <thead>
              <tr>
                ${columns.map((col, i) => html`
                  <th class="formgridfield-th">
                    ${!dynamic_grid ? html`
                      <input 
                        class="formgridfield-input" 
                        value="${col}" 
                        disabled 
                        readonly
                      />
                    ` : html`
                      ${expectedColumns.length === 0 || disable_column_reorder ? html`
                        <input 
                          class="formgridfield-input" 
                          value="${col}" 
                          disabled 
                          readonly
                        />
                      ` : html`
                        <${ColumnSelect}
                          value=${ col }
                          columns=${ expectedColumns }
                          disabled=${ isLocked }
                          onChange=${ (newCol) => columnChange(newCol, i) }
                        />
                      `}
                    `}
                  </th>
                `)}
                ${!isLocked && ((!add_row_disabled && columns.length > 0) || isCheckExpectedCols) ? html`
                  <th class="formgridfield-th-action">
                    ${!add_row_disabled ? html`
                      <i class="formgridfield-icon-add" onclick=${ addRow } title="Add Row">+</i>
                    ` : ''}
                    ${isCheckExpectedCols ? html`
                      <i class="formgridfield-icon-setting" onclick=${ fixColumns } title="Fix Columns">⚙</i>
                    ` : ''}
                  </th>
                ` : ''}
              </tr>
            </thead>
            <tbody>
              ${rows.map((item, i) => html`
                <tr>
                  ${columns.map((col, c) => {
                    const errorKey = `${i}-${col}`;
                    const hasError = validationErrors[errorKey];
                    return html`
                      <td title="${hasError || item[col] || ''}">
                        <input 
                          class="${classNames('formgridfield-input', {
                            'formgridfield-validation-error': hasError
                          })}"
                          value="${item[col] !== undefined && item[col] !== null ? item[col] : ''}"
                          oninput=${ (e) => handleInput(e, i, col) }
                          disabled=${ isLocked || disabledColumns.includes(c + 1) }
                          style="${hasError ? 'border-color: var(--ui-field-border-invalid); background-color: var(--ui-color-error-bg);' : ''}"
                        />
                        ${hasError && html`
                          <div class="formgridfield-cell-error-tooltip">
                            ${hasError}
                          </div>
                        `}
                      </td>
                    `;
                  })}
                  ${!isLocked && !remove_row_disabled ? html`
                    <td class="formgridfield-td-action">
                      <i class="formgridfield-icon-delete" onclick=${ () => removeRow(i) } title="Remove Row">×</i>
                    </td>
                  ` : ''}
                </tr>
              `)}
            </tbody>
          </table>
        </div>
      `}
    </div>

    <${Description} description=${ description } />
    <${Errors} errors=${ errors } id=${ errorMessageId } />
  </div>`;
}

const GridFieldIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" style="vertical-align: middle; margin: 0px auto;"><path id="Icon1" stroke="#666666" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" d="M22 8.52V3.98C22 2.57 21.36 2 19.77 2H15.73C14.14 2 13.5 2.57 13.5 3.98V8.51C13.5 9.93 14.14 10.49 15.73 10.49H19.77C21.36 10.5 22 9.93 22 8.52Z"></path><path id="Icon2" stroke="#666666" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" d="M22 19.77V15.73C22 14.14 21.36 13.5 19.77 13.5H15.73C14.14 13.5 13.5 14.14 13.5 15.73V19.77C13.5 21.36 14.14 22 15.73 22H19.77C21.36 22 22 21.36 22 19.77Z"></path><path id="Icon3" stroke="#666666" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" d="M10.5 8.52V3.98C10.5 2.57 9.86 2 8.27 2H4.23C2.64 2 2 2.57 2 3.98V8.51C2 9.93 2.64 10.49 4.23 10.49H8.27C9.86 10.5 10.5 9.93 10.5 8.52Z"></path><path id="Icon4" stroke="#666666" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" d="M10.5 19.77V15.73C10.5 14.14 9.86 13.5 8.27 13.5H4.23C2.64 13.5 2 14.14 2 15.73V19.77C2 21.36 2.64 22 4.23 22H8.27C9.86 22 10.5 21.36 10.5 19.77Z"></path></svg>` 

GridFieldRenderer.config = {
  ...FilePicker.config,
  type: gridType,
  label: 'Grid',
  iconUrl: `data:image/svg+xml,${ encodeURIComponent(GridFieldIcon) }`,
  propertiesPanelEntries: [
    'key',
    'label',
    'description',
    'readonly',
    'disabled',
  ]
};

// Helper functions

function rowsToValueFormat(rows, columns) {
  const _colsOrder = '__cols__order__';
  const result = columns.reduce((acc, col) => ({ ...acc, [col]: [] }), {});
  result[_colsOrder] = [...columns];

  rows.forEach(row => {
    columns.forEach(col => {
      // ✅ FIXED: Preserve zero values explicitly
      const value = row[col];
      if (value === 0 || value === '0') {
        result[col].push(value);
      } else {
        result[col].push(value || '');
      }
    });
  });

  return result;
}

function valueToRowsFormat(value, gridConfig) {
  const _colsOrder = '__cols__order__';
  let columns = [];
  let rows = [];

  if (gridConfig.dynamic_grid || !gridConfig.grid_columns) {
    if (value[_colsOrder]) {
      columns = [...value[_colsOrder]];
    } else {
      columns = Object.keys(value).filter(key => key !== _colsOrder);
    }
  } else {
    columns = gridConfig.grid_columns ? 
      gridConfig.grid_columns.split(',').map(col => col.trim()).filter(col => col) : [];
  }

  if (columns.length > 0 && value[columns[0]]) {
    const rowCount = value[columns[0]].length || 0;
    for (let i = 0; i < rowCount; i++) {
      const row = {};
      columns.forEach(col => {
        // ✅ FIXED: Preserve zero values explicitly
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
// Replace the importExcel function in your gridfield-renderer.js file with this fixed version:

async function importExcel(file) {
  return new Promise(async (resolve, reject) => {
    try {
      const arrayBuffer = await file.arrayBuffer();
      
      if (file.name.toLowerCase().endsWith('.csv')) {
        // Handle CSV files
        const decoder = new TextDecoder('utf-8');
        const csvText = decoder.decode(arrayBuffer);
        const lines = csvText.split(/\r?\n/).filter(line => line.trim());
        
        if (lines.length === 0) {
          reject(new Error('CSV file is empty'));
          return;
        }
        
        const headers = lines[0].split(',').map(h => h.trim().replace(/^"(.*)"$/, '$1'));
        const rows = lines.slice(1).map(line => {
          const values = line.split(',').map(v => v.trim().replace(/^"(.*)"$/, '$1'));
          const row = {};
          headers.forEach((header, index) => {
            const value = values[index];
            if (value === '0' || value === 0) {
              row[header] = value;
            } else {
              row[header] = value || '';
            }
          });
          return row;
        });
        
        resolve({ rows, columns: headers });
      } else {
        // Handle Excel files with exceljs
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(arrayBuffer);
        
        const worksheet = workbook.worksheets[0];
        if (!worksheet) {
          reject(new Error('No worksheets found in Excel file'));
          return;
        }
        
        const rows = [];
        const headers = [];
        
        worksheet.eachRow((row, rowNumber) => {
          const rowData = {};
          row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
            if (rowNumber === 1) {
              // First row is headers
              // Handle header cell values properly
              const headerValue = getCellValue(cell);
              headers.push(headerValue || `Column${colNumber}`);
            } else {
              // Data rows
              const header = headers[colNumber - 1];
              const value = getCellValue(cell);
              
              // Preserve zero values
              if (value === 0 || value === '0') {
                rowData[header] = value;
              } else if (value !== undefined && value !== null && value !== '') {
                rowData[header] = value;
              } else {
                rowData[header] = '';
              }
            }
          });
          
          if (rowNumber > 1) {
            rows.push(rowData);
          }
        });
        
        resolve({ rows, columns: headers });
      }
    } catch (error) {
      reject(error);
    }
  });
}

// Helper function to extract the actual value from an ExcelJS cell
function getCellValue(cell) {
  const cellValue = cell.value;
  
  // Handle null/undefined
  if (cellValue === null || cellValue === undefined) {
    return '';
  }
  
  // Handle primitive values (string, number, boolean)
  if (typeof cellValue !== 'object') {
    return String(cellValue);
  }
  
  // Handle rich text objects
  if (cellValue.richText) {
    return cellValue.richText.map(part => part.text).join('');
  }
  
  // Handle formula results
  if (cellValue.result !== undefined) {
    return getCellValue({ value: cellValue.result });
  }
  
  // Handle date objects
  if (cellValue instanceof Date) {
    return cellValue.toISOString().split('T')[0]; // Format as YYYY-MM-DD
  }
  
  // Handle hyperlinks
  if (cellValue.text !== undefined) {
    return String(cellValue.text);
  }
  
  // Handle error values
  if (cellValue.error) {
    return String(cellValue.error);
  }
  
  // For any other object type, try to stringify or return empty
  try {
    if (cellValue.text) return String(cellValue.text);
    if (cellValue.toString && typeof cellValue.toString === 'function') {
      const str = cellValue.toString();
      if (str !== '[object Object]') return str;
    }
  } catch (e) {
    console.warn('Error converting cell value:', e);
  }
  
  return '';
}

function formFieldClasses(type, { errors = [], disabled = false, readonly = false } = {}) {
  if (!type) {
    throw new Error('type required');
  }

  return classNames('fjs-form-field', `fjs-form-field-${type}`, {
    'fjs-has-errors': errors.length > 0,
    'fjs-disabled': disabled,
    'fjs-readonly': readonly
  });
}

function prefixId(id, formId) {
  if (formId) {
    return `fjs-form-${ formId }-${ id }`;
  }

  return `fjs-form-${ id }`;
}

function showNotification(message, type = 'info') {
  const notification = document.createElement('div');
  notification.className = `formgridfield-notification ${type}`;
  notification.textContent = message;
  
  document.body.appendChild(notification);
  
  setTimeout(() => {
    if (notification.parentNode) {
      notification.parentNode.removeChild(notification);
    }
  }, 3000);
}