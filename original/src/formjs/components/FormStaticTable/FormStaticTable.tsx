// FormStaticTable.tsx - Static table component for manual data with filtering
import React, { useState, useEffect, useMemo } from 'react';
import styles from './FormStaticTable.module.scss';
import { Copy, Close } from '@carbon/icons-react';

interface Column {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'date' | 'boolean';
}

interface Row {
  id: string;
  data: Record<string, any>;
}

interface ConditionalRule {
  id: string;
  condition: string;
  visible_rows: string[];
}

interface FilterRule {
  id: string;
  formFieldKey: string;
  excelColumn: string;
  matchMode: string;
  enabled: boolean;
}

interface FormStaticTableProps {
  formData: Record<string, any>;
  rows: Row[];
  columns: Column[];
  conditionalRules?: ConditionalRule[];
  priorityMode?: boolean;
  searchable?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  value?: any;
  onChangeValue?: (value: any) => void;
  inputId?: string;
  filterRules?: FilterRule[];  // NEW
}

// ============================================================
// Helper Functions
// ============================================================

/**
 * Check if a value is empty/null
 */
function isEmptyValue(value: any): boolean {
  if (value === null || value === undefined) return true;
  if (value === '') return true;
  if (Array.isArray(value) && value.length === 0) return true;
  return false;
}

/**
 * Normalize date for comparison (YYYY-MM-DD)
 */
function normalizeDate(dateValue: any): string {
  try {
    const date = new Date(dateValue);
    if (isNaN(date.getTime())) return '';
    return date.toISOString().split('T')[0];
  } catch {
    return '';
  }
}

/**
 * Check if a row value matches the filter criteria
 */
function matchesFilter(
  formValue: any,
  rowValue: any,
  matchMode: string
): boolean {
  // Handle null/undefined row values
  if (rowValue == null || rowValue === '') return false;
  
  const formStr = String(formValue).toLowerCase();
  const rowStr = String(rowValue).toLowerCase();
  
  switch (matchMode) {
    case 'exact':
      return formStr === rowStr;
    
    case 'contains':
      return rowStr.includes(formStr);
    
    case 'starts_with':
      return rowStr.startsWith(formStr);
    
    case 'ends_with':
      return rowStr.endsWith(formStr);
    
    case 'contains_any': // For multi-select dropdowns
      if (!Array.isArray(formValue)) return false;
      return formValue.some(v => 
        String(v).toLowerCase() === rowStr
      );
    
    case 'exact_date':
      return normalizeDate(formValue) === normalizeDate(rowValue);
    
    case 'before':
      try {
        return new Date(rowValue) <= new Date(formValue);
      } catch {
        return false;
      }
    
    case 'after':
      try {
        return new Date(rowValue) >= new Date(formValue);
      } catch {
        return false;
      }
    
    case 'greater_than':
      return Number(rowValue) > Number(formValue);
    
    case 'less_than':
      return Number(rowValue) < Number(formValue);
    
    default:
      console.warn(`[FormStaticTable] Unknown match mode: ${matchMode}`);
      return true;
  }
}

/**
 * Filter static rows based on filter rules and form data
 */
function filterStaticRows(
  allRows: Row[],
  filterRules: FilterRule[],
  formData: Record<string, any>,
  columns: Column[]
): Row[] {
  // If no filter rules, return all rows
  if (!filterRules || filterRules.length === 0) {
    return allRows;
  }
  
  let filteredRows = [...allRows];
  
  // Apply each enabled filter rule
  filterRules.forEach(rule => {
    // Skip disabled rules
    if (!rule.enabled) return;
    
    // Get form field value
    const formValue = formData[rule.formFieldKey];
    
    // Skip if form value is empty (ignore this filter)
    if (isEmptyValue(formValue)) return;
    
    // Check if column exists
    const columnExists = columns.some(col => col.key === rule.excelColumn);
    if (!columnExists) {
      console.warn(`[FormStaticTable] Column "${rule.excelColumn}" not found, skipping filter`);
      return;
    }
    
    // Apply filter
    filteredRows = filteredRows.filter(row => {
      const rowValue = row.data?.[rule.excelColumn] ?? row[rule.excelColumn];
      return matchesFilter(formValue, rowValue, rule.matchMode);
    });
  });
  
  return filteredRows;
}

/**
 * Evaluate conditional rules
 */
function evaluateCondition(condition: string, data: Record<string, any>): boolean {
  try {
    const expr = condition.startsWith('=') ? condition.substring(1) : condition;
    const func = new Function(...Object.keys(data), `return ${expr}`);
    return func(...Object.values(data));
  } catch (e) {
    console.error('[FormStaticTable] Error evaluating condition:', condition, e);
    return false;
  }
}

/**
 * Format cell value based on type
 */
function formatCellValue(value: any, type?: string): string {
  if (value === null || value === undefined) return '';
  
  switch (type) {
    case 'number':
      return typeof value === 'number' ? value.toLocaleString() : value;
    case 'date':
      return value instanceof Date ? value.toLocaleDateString() : value;
    case 'boolean':
      return value ? 'Yes' : 'No';
    default:
      return String(value);
  }
}

// ============================================================
// Main Component
// ============================================================

export const FormStaticTable: React.FC<FormStaticTableProps> = ({
  formData = {},
  rows = [],
  columns = [],
  conditionalRules = [],
  priorityMode = true,
  searchable = true,
  disabled = false,
  readOnly = false,
  value,
  onChangeValue,
  inputId = 'static-table',
  filterRules = []  // NEW
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRows, setSelectedRows] = useState<string[]>([]);

  // Initialize selected rows from value
  useEffect(() => {
    if (value) {
      if (Array.isArray(value)) {
        setSelectedRows(value);
      } else if (typeof value === 'string') {
        setSelectedRows([value]);
      }
    } else {
      setSelectedRows([]);
    }
  }, [value]);

  // NEW: Apply filter rules first
  const filterRuleFilteredRows = useMemo(() => {
    
    const filtered = filterStaticRows(rows, filterRules, formData, columns);
  
    
    return filtered;
  }, [rows, filterRules, formData, columns]);

  // Evaluate conditional rules to determine visible rows
  const visibleRowIds = useMemo(() => {
    if (!conditionalRules || conditionalRules.length === 0) {
      return filterRuleFilteredRows.map(r => r.id);
    }

    for (const rule of conditionalRules) {
      try {
        const result = evaluateCondition(rule.condition, formData);
        if (result === true && rule.visible_rows) {
          return rule.visible_rows;
        }
      } catch (e) {
        console.error('[FormStaticTable] Error evaluating conditional rule:', e);
      }
    }

    // No matching rule - show all or none based on priorityMode
    return priorityMode ? [] : filterRuleFilteredRows.map(r => r.id);
  }, [conditionalRules, formData, filterRuleFilteredRows, priorityMode]);

  // Apply conditional rules and search
  const filteredRows = useMemo(() => {
    let filtered = filterRuleFilteredRows.filter(row => visibleRowIds.includes(row.id));

    if (searchable && searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(row => {
        return columns.some(col => {
          const value = row.data[col.key];
          return value && value.toString().toLowerCase().includes(term);
        });
      });
    }

    return filtered;
  }, [filterRuleFilteredRows, visibleRowIds, searchTerm, searchable, columns]);

  // NEW: Calculate filter statistics
  const totalCount = rows.length;
  const showingCount = filteredRows.length;
  const isFiltered = filterRules.length > 0 && showingCount < totalCount;
  const activeFilterCount = filterRules.filter(r => r.enabled).length;

  // Handle row selection
  const toggleRowSelection = (rowId: string) => {
    if (disabled || readOnly) return;

    const newSelection = selectedRows.includes(rowId)
      ? selectedRows.filter(id => id !== rowId)
      : [...selectedRows, rowId];

    setSelectedRows(newSelection);
    onChangeValue?.(newSelection);
  };

  const selectAll = () => {
    if (disabled || readOnly) return;
    const allIds = filteredRows.map(r => r.id);
    setSelectedRows(allIds);
    onChangeValue?.(allIds);
  };

  const clearSelection = () => {
    if (disabled || readOnly) return;
    setSelectedRows([]);
    onChangeValue?.([]);
  };

  const copyAsText = () => {
    const text = filteredRows
      .map(row => columns.map(col => row.data[col.key]).join('\t'))
      .join('\n');
    navigator.clipboard.writeText(text);
  };

  // Empty state
  if (columns.length === 0) {
    return (
      <div className={styles.emptyState}>
        <p>No columns defined. Please configure columns in the properties panel.</p>
      </div>
    );
  }

  return (
    <div className={`${styles.container} ${disabled ? styles.disabled : ''} ${readOnly ? styles.readOnly : ''}`}>
      {/* NEW: Filter indicator */}
      {isFiltered && (
        <div className={styles.filterIndicator}>
          <span className={styles.filterText}>
            <strong>Showing {showingCount} of {totalCount} rows</strong>
            {activeFilterCount > 0 && (
              <span> ({activeFilterCount} filter{activeFilterCount > 1 ? 's' : ''} active)</span>
            )}
          </span>
        </div>
      )}

      {/* Header with search and actions */}
      {searchable && (
        <div className={styles.header}>
          <input
            type="text"
            placeholder="Search table..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className={styles.searchInput}
            disabled={disabled}
          />
          <div className={styles.actions}>
            {selectedRows.length > 0 && (
              <span className={styles.selectedCount}>
                {selectedRows.length} selected
              </span>
            )}
            <button
              type="button"
              className={styles.btnAction}
              onClick={copyAsText}
              title="Copy as text"
              disabled={filteredRows.length === 0}
            >
              <Copy size={16} />
            </button>
            {selectedRows.length > 0 && !readOnly && !disabled && (
              <button
                type="button"
                className={styles.btnClear}
                onClick={clearSelection}
                title="Clear selection"
              >
                <Close size={16} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Table */}
      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th className={styles.checkboxCell}>
                <input
                  type="checkbox"
                  checked={filteredRows.length > 0 && selectedRows.length === filteredRows.length}
                  onChange={e => e.target.checked ? selectAll() : clearSelection()}
                  disabled={disabled || readOnly || filteredRows.length === 0}
                />
              </th>
              {columns.map(col => (
                <th key={col.key}>{col.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length + 1} className={styles.noData}>
                  {isFiltered 
                    ? 'No rows match the current filters' 
                    : searchTerm 
                    ? 'No matching rows found' 
                    : 'No data available'}
                </td>
              </tr>
            ) : (
              filteredRows.map(row => (
                <tr
                  key={row.id}
                  className={selectedRows.includes(row.id) ? styles.selectedRow : ''}
                  onClick={() => toggleRowSelection(row.id)}
                >
                  <td className={styles.checkboxCell}>
                    <input
                      type="checkbox"
                      checked={selectedRows.includes(row.id)}
                      onChange={() => toggleRowSelection(row.id)}
                      disabled={disabled || readOnly}
                    />
                  </td>
                  {columns.map(col => (
                    <td key={col.key}>
                      {formatCellValue(row.data[col.key], col.type)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Footer info */}
      {filteredRows.length > 0 && (
        <div className={styles.footer}>
          <span className={styles.info}>
            Showing {filteredRows.length} of {totalCount} rows
            {searchTerm && ' (search active)'}
          </span>
        </div>
      )}

      {/* NEW: Performance warning for large datasets */}
      {totalCount > 1000 && (
        <div className={styles.performanceWarning}>
          ⚠️ Large dataset detected ({totalCount} rows). Consider using API data source for better performance.
        </div>
      )}
    </div>
  );
};

export default FormStaticTable;