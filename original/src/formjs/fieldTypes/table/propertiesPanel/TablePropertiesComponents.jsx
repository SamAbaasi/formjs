// TablePropertiesComponents.jsx - Column and Row Management UI
import { jsx, jsxs } from 'preact/jsx-runtime';
import { useState, useCallback, useMemo } from 'preact/hooks';
import classnames from 'classnames';
import { get } from 'min-dash';
import ExcelJS from 'exceljs';
import styles from './TablePropertiesProvider.module.scss';
import { useService, useVariables } from '@bpmn-io/form-js';
import { FeelEntry } from '@/formjs/propertiesPanel';

// Icons (using simple text/unicode for now - replace with actual icons if available)
const AddIcon = () => jsx("span", { children: "+" });
const RemoveIcon = () => jsx("span", { children: "×" });
const UploadIcon = () => jsx("span", { children: "📤" });
const DownloadIcon = () => jsx("span", { children: "📥" });

// Notification helper
function notify(type, message, duration = 3000) {
  // Add keyframe animations if not already present
  if (!document.getElementById('notification-animations')) {
    const style = document.createElement('style');
    style.id = 'notification-animations';
    style.textContent = `
      @keyframes slideIn {
        from { transform: translateX(400px); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
      }
      @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(400px); opacity: 0; }
      }
      .notification-exit {
        animation: slideOut 0.3s ease-in !important;
      }
    `;
    document.head.appendChild(style);
  }
  
  const notification = document.createElement('div');
  notification.className = `notification ${type}`;
  notification.textContent = message;
  
  // Calculate position based on existing notifications
  const existingNotifications = document.querySelectorAll('.notification:not(.notification-exit)');
  const topPosition = 20 + (existingNotifications.length * 80);
  
  notification.style.cssText = `
    position: fixed !important;
    top: ${topPosition}px !important;
    right: 20px !important;
    padding: 12px 20px;
    border-radius: 4px;
    font-size: 14px;
    font-weight: 500;
    z-index: 999999 !important;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
    max-width: 400px;
    word-wrap: break-word;
    animation: slideIn 0.3s ease-out;
  `;

  if (type === 'success') {
    notification.style.backgroundColor = '#d4edda';
    notification.style.color = '#155724';
    notification.style.border = '1px solid #c3e6cb';
  } else if (type === 'error') {
    notification.style.backgroundColor = '#f8d7da';
    notification.style.color = '#721c24';
    notification.style.border = '1px solid #f5c6cb';
  } else if (type === 'warning') {
    notification.style.backgroundColor = '#fff3cd';
    notification.style.color = '#856404';
    notification.style.border = '1px solid #ffeaa7';
  } else {
    notification.style.backgroundColor = '#d1ecf1';
    notification.style.color = '#0c5460';
    notification.style.border = '1px solid #bee5eb';
  }

  document.body.appendChild(notification);
  
  // Add click to dismiss
  notification.style.cursor = 'pointer';
  notification.addEventListener('click', () => {
    if (notification.parentNode) {
      notification.classList.add('notification-exit');
      setTimeout(() => {
        if (notification.parentNode) {
          notification.parentNode.removeChild(notification);
        }
      }, 300);
    }
  });

  setTimeout(() => {
    if (notification.parentNode) {
      notification.classList.add('notification-exit');
      setTimeout(() => {
        if (notification.parentNode) {
          notification.parentNode.removeChild(notification);
        }
      }, 300);
    }
  }, duration);
}

// Helper to generate unique IDs
function generateId(prefix = 'item') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

// Helper to generate key from header text
function generateKey(headerText) {
  if (!headerText || typeof headerText !== 'string') {
    return `col_${Date.now()}`;
  }
  
  return headerText
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/__+/g, '_') || `col_${Date.now()}`;
}

// Helper to extract cell value with type handling
function extractCellValue(cell) {
  let value = cell.value;
  
  if (value === null || value === undefined) {
    return null;
  }
  
  // Handle rich text
  if (typeof value === 'object' && value.richText) {
    value = value.richText.map(t => t.text).join('');
  }
  
  // Handle formulas
  if (typeof value === 'object' && value.result !== undefined) {
    value = value.result;
  }
  
  // Handle dates
  if (value instanceof Date) {
    return value.toISOString().split('T')[0];
  }
  
  // Convert to string and trim
  return String(value).trim();
}

/**
 * ColumnsGroup - Manage table columns
 */
export function ColumnsGroup(props) {
  const { field, editField, id } = props;
  const config = get(field, ['table_config']) || {};
  const columns = config.columns || [];

  const updateColumns = useCallback((newColumns) => {
    const newConfig = {
      ...config,
      columns: newColumns
    };
    editField(field, 'table_config', newConfig);
  }, [field, config, editField]);

  const addColumn = () => {
    const newColumn = {
      key: `col_${Date.now()}`,
      label: `Column ${columns.length + 1}`
    };
    updateColumns([...columns, newColumn]);
  };

  const removeColumn = (index) => {
    const updated = [...columns];
    updated.splice(index, 1);
    updateColumns(updated);
  };

  const updateColumn = (index, field, value) => {
    const updated = [...columns];
    updated[index] = { ...updated[index], [field]: value };
    updateColumns(updated);
  };

  return jsxs("div", {
    class: styles.listGroup,
    children: [
      jsxs("div", {
        class: styles.listHeader,
        children: [
          jsx("span", {
            class: styles.listLabel,
            children: "Columns"
          }),
          jsx("button", {
            type: "button",
            class: classnames(styles.button, styles.add),
            onClick: addColumn,
            children: jsxs("span", {
              children: [AddIcon(), " Add Column"]
            })
          })
        ]
      }),
      columns.length === 0 ? (
        jsx("div", {
          class: styles.listEmpty,
          children: "No columns defined. Click 'Add Column' to create one."
        })
      ) : (
        jsx("div", {
          class: styles.listItems,
          children: columns.map((column, index) =>
            jsxs("div", {
              key: column.key || index,
              class: styles.listItem,
              children: [
                jsxs("div", {
                  class: styles.listItemContent,
                  children: [
                    jsxs("div", {
                      class: styles.entry,
                      children: [
                        jsx("label", {
                          class: styles.label,
                          children: "Column Key"
                        }),
                        jsx("input", {
                          type: "text",
                          class: styles.input,
                          value: column.key,
                          onInput: (e) => updateColumn(index, 'key', e.target.value),
                          placeholder: "e.g., col1"
                        })
                      ]
                    }),
                    jsxs("div", {
                      class: styles.entry,
                      children: [
                        jsx("label", {
                          class: styles.label,
                          children: "Column Label"
                        }),
                        jsx("input", {
                          type: "text",
                          class: styles.input,
                          value: column.label,
                          onInput: (e) => updateColumn(index, 'label', e.target.value),
                          placeholder: "e.g., Name"
                        })
                      ]
                    })
                  ]
                }),
                jsx("button", {
                  type: "button",
                  class: classnames(styles.button, styles.remove),
                  onClick: () => removeColumn(index),
                  title: "Remove column",
                  children: RemoveIcon()
                })
              ]
            })
          )
        })
      )
    ]
  });
}

/**
 * StaticRowsGroup - Manage table rows with Excel import/export
 */
export function StaticRowsGroup(props) {
  const { field, editField, id } = props;
  const config = get(field, ['table_config']) || {};
  const rows = config.static_rows || [];
  const columns = config.columns || [];
  const extractHeaders = config.extract_headers_from_excel || false;

  const updateRows = useCallback((newRows) => {
    const newConfig = {
      ...config,
      static_rows: newRows
    };
    editField(field, 'table_config', newConfig);
  }, [field, config, editField]);

  const updateColumns = useCallback((newColumns) => {
    const newConfig = {
      ...config,
      columns: newColumns
    };
    editField(field, 'table_config', newConfig);
  }, [field, config, editField]);

  const updateConfig = useCallback((updates) => {
    const newConfig = {
      ...config,
      ...updates
    };
    editField(field, 'table_config', newConfig);
  }, [field, config, editField]);

  const addRow = () => {
    if (columns.length === 0) {
      notify('error', 'Please add columns first before adding rows.');
      return;
    }

    const newRow = {
      id: generateId('row'),
      data: columns.reduce((acc, col) => {
        acc[col.key] = '';
        return acc;
      }, {})
    };
    updateRows([...rows, newRow]);
  };

  const removeRow = (index) => {
    const updated = [...rows];
    updated.splice(index, 1);
    updateRows(updated);
  };

  const updateRowCell = (rowIndex, colKey, value) => {
    const updated = [...rows];
    updated[rowIndex] = {
      ...updated[rowIndex],
      data: {
        ...updated[rowIndex].data,
        [colKey]: value
      }
    };
    updateRows(updated);
  };

  // Excel Import
  const handleImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(await file.arrayBuffer());
      
      const worksheet = workbook.worksheets[0];
      if (!worksheet) {
        notify('error', 'No worksheet found in Excel file');
        return;
      }

      if (extractHeaders) {
        // ========== MODE 1: HEADER-BASED IMPORT ==========
        
        // Step 1: Extract headers from row 1
        const headerRow = worksheet.getRow(1);
        const headers = [];
        const seenHeaders = new Set();
        
        headerRow.eachCell((cell, colNumber) => {
          let headerText = String(cell.value || '').trim();
          
          if (!headerText) {
            console.warn(`Skipping empty header at column ${colNumber}`);
            return;
          }

          // Make unique if duplicate
          let uniqueHeader = headerText;
          let counter = 2;
          while (seenHeaders.has(uniqueHeader)) {
            uniqueHeader = `${headerText}_${counter}`;
            counter++;
          }
          
          seenHeaders.add(uniqueHeader);
          
          headers.push({
            excelHeader: uniqueHeader,
            colIndex: colNumber - 1,
            tableKey: generateKey(uniqueHeader),
            customLabel: uniqueHeader
          });
        });

        if (headers.length === 0) {
          notify('error', 'No valid headers found in first row');
          return;
        }

        // Step 2: Check if we should overwrite existing data
        if (columns.length > 0) {
          const confirmed = window.confirm(
            'This will replace existing columns and data. Continue?'
          );
          if (!confirmed) {
            e.target.value = '';
            return;
          }
        }

        // Step 3: Create columns
        const newColumns = headers.map(h => ({
          key: h.tableKey,
          label: h.customLabel
        }));

        // Step 4: Import data rows (skip row 1)
        const importedRows = [];
        
        worksheet.eachRow((row, rowNumber) => {
          if (rowNumber === 1) return; // Skip header row
          
          const rowData = {};
          let hasData = false;
          
          headers.forEach(header => {
            const cell = row.getCell(header.colIndex + 1);
            const cellValue = extractCellValue(cell);
            
            if (cellValue !== null && cellValue !== '') {
              rowData[header.tableKey] = cellValue;
              hasData = true;
            }
          });
          
          if (hasData) {
            importedRows.push({
              id: generateId('row'),
              data: rowData
            });
          }
        });

        // Update all at once
        updateConfig({
          columns: newColumns,
          static_rows: importedRows
        });

        notify('success', `Imported ${importedRows.length} rows with ${headers.length} columns`);

      } else {
        // ========== MODE 2: INDEX-BASED IMPORT ==========
        
        // Step 1: Validate columns exist
        if (columns.length === 0) {
          notify('error', 'Please define columns manually before importing');
          return;
        }

        // Step 2: Import ALL rows (no skip, no headers)
        const importedRows = [];
        
        worksheet.eachRow((row, rowNumber) => {
          const rowData = {};
          let hasData = false;
          
          row.eachCell((cell, colNumber) => {
            const colIndex = colNumber - 1;
            
            if (colIndex < columns.length) {
              const cellValue = extractCellValue(cell);
              
              if (cellValue !== null && cellValue !== '') {
                rowData[columns[colIndex].key] = cellValue;
                hasData = true;
              }
            }
          });
          
          if (hasData) {
            importedRows.push({
              id: generateId('row'),
              data: rowData
            });
          }
        });

        if (importedRows.length === 0) {
          notify('error', 'No valid rows found in Excel file');
          return;
        }

        updateRows(importedRows);
        notify('success', `Imported ${importedRows.length} rows`);
      }
    } catch (error) {
      console.error('Import error:', error);
      notify('error', `Import failed: ${error.message}`);
    }

    e.target.value = '';
  };

  // Excel Export
  const handleExport = async () => {
    if (rows.length === 0) {
      notify('error', 'No rows to export');
      return;
    }

    try {
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Table Data');

      // Configure columns
      worksheet.columns = columns.map(col => ({
        header: col.label,
        key: col.key,
        width: 20
      }));

      // Add rows
      rows.forEach(row => {
        worksheet.addRow(row.data);
      });

      // Style header row
      worksheet.getRow(1).font = { bold: true };
      worksheet.getRow(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE0E0E0' }
      };

      // Auto-fit columns
      worksheet.columns.forEach(column => {
        let maxLength = 0;
        column.eachCell({ includeEmpty: true }, cell => {
          const columnLength = cell.value ? cell.value.toString().length : 10;
          if (columnLength > maxLength) {
            maxLength = columnLength;
          }
        });
        column.width = Math.min(maxLength + 2, 50);
      });

      // Download
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { 
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `table-data-${Date.now()}.xlsx`;
      link.click();
      window.URL.revokeObjectURL(url);

      notify('success', 'Exported successfully');
    } catch (error) {
      console.error('Export error:', error);
      notify('error', `Export failed: ${error.message}`);
    }
  };

  return jsxs("div", {
    class: styles.listGroup,
    children: [
      jsxs("div", {
        class: styles.listHeader,
        children: [
          jsx("span", {
            class: styles.listLabel,
            children: "Rows"
          }),
          jsxs("div", {
            class: styles.listActions,
            children: [
              jsx("button", {
                type: "button",
                class: classnames(styles.button, styles.add),
                onClick: addRow,
                disabled: columns.length === 0,
                title: columns.length === 0 ? "Add columns first" : "Add row",
                children: jsxs("span", {
                  children: [AddIcon(), " Add"]
                })
              }),
              jsxs("label", {
                class: classnames(styles.button, styles.import),
                title: extractHeaders 
                  ? "Import Excel (first row = headers)" 
                  : "Import Excel (index-based, no headers)",
                children: [
                  UploadIcon(),
                  " Import",
                  jsx("input", {
                    type: "file",
                    accept: ".xlsx,.xls",
                    onChange: handleImport,
                    style: { display: 'none' }
                  })
                ]
              }),
              jsx("button", {
                type: "button",
                class: classnames(styles.button, styles.export),
                onClick: handleExport,
                disabled: rows.length === 0,
                title: "Export to Excel",
                children: jsxs("span", {
                  children: [DownloadIcon(), " Export"]
                })
              })
            ]
          })
        ]
      }),
      extractHeaders && columns.length === 0 ? (
        jsx("div", {
          class: styles.listInfo,
          style: { 
            backgroundColor: 'var(--ui-color-info-bg)', 
            color: 'var(--ui-color-link-hover)', 
            padding: '8px 12px', 
            borderRadius: '4px',
            fontSize: '12px',
            margin: '8px 12px'
          },
          children: "💡 Import an Excel file to auto-create columns from headers"
        })
      ) : null,
      columns.length === 0 ? (
        jsx("div", {
          class: styles.listEmpty,
          children: extractHeaders 
            ? "Import an Excel file to auto-create columns from headers, or add columns manually."
            : "Please add columns first before adding rows."
        })
      ) : rows.length === 0 ? (
        jsx("div", {
          class: styles.listEmpty,
          children: "No rows defined. Click 'Add' to create rows or 'Import' to load from Excel."
        })
      ) : (
        jsx("div", {
          class: styles.listItems,
          children: rows.map((row, rowIndex) =>
            jsxs("div", {
              key: row.id || rowIndex,
              class: styles.listItem,
              children: [
                jsxs("div", {
                  class: styles.listItemContent,
                  children: [
                    jsx("div", {
                      style: { 
                        fontWeight: 600, 
                        fontSize: '12px', 
                        color: 'var(--ui-color-text-secondary)',
                        marginBottom: '8px'
                      },
                      children: `Row ${rowIndex + 1}`
                    }),
                    columns.map(col =>
                      jsxs("div", {
                        key: col.key,
                        class: styles.entry,
                        children: [
                          jsx("label", {
                            class: styles.label,
                            children: col.label
                          }),
                          jsx("input", {
                            type: "text",
                            class: styles.input,
                            value: row.data[col.key] || '',
                            onInput: (e) => updateRowCell(rowIndex, col.key, e.target.value),
                            placeholder: `Enter ${col.label.toLowerCase()}`
                          })
                        ]
                      })
                    )
                  ]
                }),
                jsx("button", {
                  type: "button",
                  class: classnames(styles.button, styles.remove),
                  onClick: () => removeRow(rowIndex),
                  title: "Remove row",
                  children: RemoveIcon()
                })
              ]
            })
          )
        })
      )
    ]
  });
}

/**
 * ApiHeaderMappingsGroup - Manage API field selections and mappings
 */
/**
 * ApiHeaderMappingsGroup - Manage API field selections and mappings
 */
export function ApiHeaderMappingsGroup(props) {
  const { field, editField, id, availableFields = [] } = props;
  const config = get(field, ['table_config']) || {};
  const selectedHeaders = config.selected_api_headers || [];
  const headerMappings = config.api_header_mappings || {};
  
  // State for manual field input
  const [manualFieldName, setManualFieldName] = useState('');
  const [showManualInput, setShowManualInput] = useState(false);

  const updateConfig = useCallback((updates) => {
    const newConfig = {
      ...config,
      ...updates
    };
    editField(field, 'table_config', newConfig);
  }, [field, config, editField]);

  const updateHeaderMapping = (fieldName, updates) => {
    const newMappings = {
      ...headerMappings,
      [fieldName]: {
        ...(headerMappings[fieldName] || {}),
        ...updates
      }
    };
    updateConfig({ api_header_mappings: newMappings });
  };

  const toggleField = (fieldName) => {
    let newSelected;
    
    if (selectedHeaders.includes(fieldName)) {
      // Remove
      newSelected = selectedHeaders.filter(f => f !== fieldName);
      
      // Also remove from mappings
      const newMappings = { ...headerMappings };
      delete newMappings[fieldName];
      updateConfig({ 
        selected_api_headers: newSelected,
        api_header_mappings: newMappings
      });
    } else {
      // Add
      newSelected = [...selectedHeaders, fieldName];
      updateConfig({ selected_api_headers: newSelected });
    }
  };

  const addManualField = () => {
    const fieldName = manualFieldName.trim();
    
    if (!fieldName) {
      notify('warning', 'Please enter a field name', 3000);
      return;
    }
    
    // Check if already exists
    if (selectedHeaders.includes(fieldName)) {
      notify('warning', 'This field is already added', 3000);
      return;
    }
    
    // Add to selected headers
    const newSelected = [...selectedHeaders, fieldName];
    
    // Create default mapping
    const newMappings = {
      ...headerMappings,
      [fieldName]: {
        label: fieldName
          .split('_')
          .map(word => word.charAt(0).toUpperCase() + word.slice(1))
          .join(' '),
        key: fieldName
      }
    };
    
    updateConfig({
      selected_api_headers: newSelected,
      api_header_mappings: newMappings
    });
    
    // Reset input
    setManualFieldName('');
    setShowManualInput(false);
    
    notify('success', `Added field: ${fieldName}`, 2000);
  };

  const removeField = (fieldName) => {
    const newSelected = selectedHeaders.filter(f => f !== fieldName);
    const newMappings = { ...headerMappings };
    delete newMappings[fieldName];
    
    updateConfig({
      selected_api_headers: newSelected,
      api_header_mappings: newMappings
    });
  };

  const moveField = (index, direction) => {
    const newSelected = [...selectedHeaders];
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    
    if (newIndex < 0 || newIndex >= newSelected.length) return;
    
    [newSelected[index], newSelected[newIndex]] = [newSelected[newIndex], newSelected[index]];
    updateConfig({ selected_api_headers: newSelected });
  };

  const selectAll = () => {
    const allFieldNames = availableFields.map(f => f.value || f);
    updateConfig({ selected_api_headers: allFieldNames });
  };

  const deselectAll = () => {
    if (selectedHeaders.length === 0) return;
    
    const confirmed = window.confirm(
      'Clear all selected headers? This will remove all custom mappings.'
    );
    
    if (confirmed) {
      updateConfig({ 
        selected_api_headers: [],
        api_header_mappings: {}
      });
    }
  };

  // Check if a field is from available fields or manually added
  const isManualField = (fieldName) => {
    return !availableFields.some(f => (f.value || f) === fieldName);
  };

  return jsxs("div", {
    class: styles.listGroup,
    children: [
      jsxs("div", {
        class: styles.listHeader,
        children: [
          jsx("span", {
            class: styles.listLabel,
            children: "API Headers"
          }),
          jsxs("div", {
            class: styles.listActions,
            children: [
              availableFields.length > 0 && jsx("button", {
                type: "button",
                class: classnames(styles.button, styles.add),
                onClick: selectAll,
                title: "Select all available fields",
                children: "Select All"
              }),
              jsx("button", {
                type: "button",
                class: classnames(styles.button, styles.add),
                onClick: () => setShowManualInput(!showManualInput),
                title: "Add custom field manually",
                children: jsxs("span", {
                  children: [AddIcon(), " Add Manual"]
                })
              }),
              selectedHeaders.length > 0 && jsx("button", {
                type: "button",
                class: classnames(styles.button, styles.remove),
                onClick: deselectAll,
                title: "Clear all selections",
                children: "Clear All"
              })
            ]
          })
        ]
      }),
      
      // Manual field input
      showManualInput && jsxs("div", {
        class: styles.manualFieldInput,
        style: {
          padding: '12px',
          backgroundColor: 'var(--ui-color-surface-2)',
          borderBottom: '1px solid var(--ui-color-border-subtle)'
        },
        children: [
          jsx("label", {
            class: styles.label,
            style: { marginBottom: '6px', display: 'block' },
            children: "Add Custom Field Name"
          }),
          jsxs("div", {
            style: { display: 'flex', gap: '8px' },
            children: [
              jsx("input", {
                type: "text",
                class: styles.input,
                value: manualFieldName,
                onInput: (e) => setManualFieldName(e.target.value),
                onKeyPress: (e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addManualField();
                  }
                },
                placeholder: "e.g., user_id, created_at",
                style: { flex: 1 }
              }),
              jsx("button", {
                type: "button",
                class: classnames(styles.button, styles.add),
                onClick: addManualField,
                children: "Add"
              }),
              jsx("button", {
                type: "button",
                class: classnames(styles.button),
                onClick: () => {
                  setManualFieldName('');
                  setShowManualInput(false);
                },
                children: "Cancel"
              })
            ]
          }),
          jsx("div", {
            class: styles.description,
            style: { marginTop: '6px' },
            children: "💡 Enter the exact field name as it appears in the API response"
          })
        ]
      }),
      
      // Available fields checklist (only show if there are available fields)
      availableFields.length > 0 && jsxs("div", {
        class: styles.listSection,
        children: [
          jsx("div", {
            class: styles.sectionLabel,
            children: "Available Fields (check to include):"
          }),
          jsx("div", {
            class: styles.checklistItems,
            style: { 
              maxHeight: '200px', 
              overflowY: 'auto',
              border: '1px solid var(--ui-color-border-subtle)',
              borderRadius: '4px',
              padding: '8px',
              margin: '8px 12px',
              backgroundColor: 'var(--ui-color-surface-1)'
            },
            children: availableFields.map(field => {
              const fieldName = field.value || field;
              const fieldLabel = field.label || fieldName;
              const isSelected = selectedHeaders.includes(fieldName);
              
              return jsxs("label", {
                key: fieldName,
                class: styles.checklistItem,
                style: {
                  display: 'flex',
                  alignItems: 'center',
                  padding: '6px 8px',
                  cursor: 'pointer',
                  borderRadius: '4px',
                  transition: 'background 0.2s',
                  backgroundColor: isSelected ? '#e8f4f8' : 'transparent'
                },
                onMouseEnter: (e) => {
                  if (!isSelected) e.currentTarget.style.backgroundColor = '#f5f5f5';
                },
                onMouseLeave: (e) => {
                  if (!isSelected) e.currentTarget.style.backgroundColor = 'transparent';
                },
                children: [
                  jsx("input", {
                    type: "checkbox",
                    checked: isSelected,
                    onChange: () => toggleField(fieldName),
                    style: { marginRight: '8px' }
                  }),
                  jsx("span", {
                    style: { 
                      fontWeight: isSelected ? 600 : 400,
                      color: isSelected ? '#000' : '#666'
                    },
                    children: fieldLabel
                  })
                ]
              });
            })
          })
        ]
      }),
      
      // No available fields message
      availableFields.length === 0 && jsx("div", {
        class: styles.listInfo,
        style: { 
          backgroundColor: 'var(--ui-color-warning-bg)', 
          color: 'var(--ui-color-text-warning)', 
          padding: '12px', 
          borderRadius: '4px',
          margin: '8px 12px',
          fontSize: '13px'
        },
        children: "⚠️ No fields auto-detected. Use 'Add Manual' to add fields from the API response."
      }),
      
      // Selected fields with customization
      selectedHeaders.length > 0 && jsxs("div", {
        class: styles.listSection,
        children: [
          jsxs("div", {
            class: styles.sectionLabel,
            style: { 
              marginTop: '16px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            },
            children: [
              jsx("span", {
                children: `Selected Headers (${selectedHeaders.length}):`
              }),
              jsx("span", {
                style: { 
                  fontSize: '11px', 
                  fontWeight: 400,
                  color: 'var(--ui-color-text-secondary)'
                },
                children: "Drag to reorder"
              })
            ]
          }),
          jsx("div", {
            class: styles.listItems,
            children: selectedHeaders.map((fieldName, index) => {
              const mapping = headerMappings[fieldName] || {};
              const customLabel = mapping.label || fieldName;
              const customKey = mapping.key || fieldName;
              const isManual = isManualField(fieldName);
              
              return jsxs("div", {
                key: `selected-${fieldName}-${index}`,
                class: styles.listItem,
                style: {
                  borderLeft: isManual ? '3px solid #4a90e2' : '3px solid #28a745'
                },
                children: [
                  jsxs("div", {
                    class: styles.listItemContent,
                    children: [
                      jsxs("div", {
                        style: { 
                          fontWeight: 600, 
                          fontSize: '12px', 
                          color: 'var(--ui-color-text-secondary)',
                          marginBottom: '8px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px'
                        },
                        children: [
                          jsx("span", {
                            children: `Field: ${fieldName}`
                          }),
                          isManual && jsx("span", {
                            style: {
                              fontSize: '10px',
                              backgroundColor: '#4a90e2',
                              color: 'white',
                              padding: '2px 6px',
                              borderRadius: '3px',
                              fontWeight: 500
                            },
                            children: "MANUAL"
                          })
                        ]
                      }),
                      jsxs("div", {
                        class: styles.entry,
                        children: [
                          jsx("label", {
                            class: styles.label,
                            children: "Display Label"
                          }),
                          jsx("input", {
                            type: "text",
                            class: styles.input,
                            value: customLabel,
                            onInput: (e) => updateHeaderMapping(fieldName, { label: e.target.value }),
                            placeholder: "Column header text"
                          })
                        ]
                      }),
                      jsxs("div", {
                        class: styles.entry,
                        children: [
                          jsx("label", {
                            class: styles.label,
                            children: "Column Key"
                          }),
                          jsx("input", {
                            type: "text",
                            class: styles.input,
                            value: customKey,
                            onInput: (e) => updateHeaderMapping(fieldName, { key: e.target.value }),
                            placeholder: "Internal key name"
                          })
                        ]
                      })
                    ]
                  }),
                  jsxs("div", {
                    class: styles.listItemActions,
                    style: { display: 'flex', flexDirection: 'column', gap: '4px' },
                    children: [
                      jsx("button", {
                        type: "button",
                        class: classnames(styles.button, styles.small),
                        onClick: () => moveField(index, 'up'),
                        disabled: index === 0,
                        title: "Move up",
                        children: "↑"
                      }),
                      jsx("button", {
                        type: "button",
                        class: classnames(styles.button, styles.small),
                        onClick: () => moveField(index, 'down'),
                        disabled: index === selectedHeaders.length - 1,
                        title: "Move down",
                        children: "↓"
                      }),
                      jsx("button", {
                        type: "button",
                        class: classnames(styles.button, styles.remove),
                        onClick: () => removeField(fieldName),
                        title: "Remove field",
                        children: RemoveIcon()
                      })
                    ]
                  })
                ]
              });
            })
          })
        ]
      })
    ]
  });
}

// Helper to generate unique IDs
function generateFilterId() {
  return `filter_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

// Helper to resolve all form components
// Helper to resolve all form components - ENHANCED for Properties Panel
function resolveComponents(useService, currentField) {
  
  // Try 1: Form Editor (Properties Panel Context)
  try {
    const formEditor = useService('formEditor', false);
    
    if (formEditor?.getSchema) {
      const schema = formEditor.getSchema();
      
      if (schema?.components && Array.isArray(schema.components)) {
        return schema.components;
      }
    }
  } catch (e) {
    console.warn('⚠️ [resolveComponents] formEditor failed:', e);
  }

  // Try 2: Form instance
  try {
    const form = useService('form', false);
    
    if (form?.getState) {
      const { schema } = form.getState();
      
      if (schema?.components && Array.isArray(schema.components)) {
        return schema.components;
      }
    }
    
    // Try alternate form state access
    if (form?._state?.schema?.components) {
      return form._state.schema.components;
    }
  } catch (e) {
    console.warn('⚠️ [resolveComponents] form failed:', e);
  }

  // Try 3: Form Field Registry
  try {
    const formFieldRegistry = useService('formFieldRegistry', false);
    
    if (formFieldRegistry?.getAll) {
      const all = formFieldRegistry.getAll();
      
      const comps = all.map(f => f.field || f._config || f).filter(Boolean);
      
      if (comps.length > 0) {
        return comps;
      }
    }
  } catch (e) {
    console.warn('⚠️ [resolveComponents] formFieldRegistry failed:', e);
  }

  // Try 4: Modeling (Properties Panel specific)
  try {
    const modeling = useService('modeling', false);
    
    if (modeling?._schema?.components) {
      return modeling._schema.components;
    }
  } catch (e) {
    console.warn('⚠️ [resolveComponents] modeling failed:', e);
  }

  // Try 5: Command Stack (Properties Panel context)
  try {
    const commandStack = useService('commandStack', false);
    
    if (commandStack?._schema?.components) {
      return commandStack._schema.components;
    }
  } catch (e) {
    console.warn('⚠️ [resolveComponents] commandStack failed:', e);
  }

  console.error('❌ [resolveComponents] Could not resolve any components');
  return [];
}

// Helper to validate filter rules
function validateFilterRules(filterRules, availableFields, tableColumns) {
  return filterRules.map(rule => {
    const warnings = [];
    
    // Check if form field exists
    const fieldExists = availableFields.some(
      f => (f.key === rule.formFieldKey || f.id === rule.formFieldKey) && f.type !== 'separator'
    );
    
    if (rule.formFieldKey && !fieldExists) {
      warnings.push({
        type: 'field_not_found',
        message: `Form field "${rule.formFieldKey}" not found`
      });
    }
    
    // Check if Excel column exists
    const columnExists = tableColumns.some(
      c => c.key === rule.excelColumn
    );
    
    if (rule.excelColumn && !columnExists) {
      warnings.push({
        type: 'column_not_found',
        message: `Column "${rule.excelColumn}" not found`
      });
    }
    
    return {
      ...rule,
      _valid: warnings.length === 0,
      _warnings: warnings
    };
  });
}

// Get available match modes (all modes since we don't auto-detect field type)
function getMatchModesForFieldType(fieldType) {
  return [
    { value: 'exact', label: 'Exact Match' },
    { value: 'contains', label: 'Contains' },
    { value: 'starts_with', label: 'Starts With' },
    { value: 'ends_with', label: 'Ends With' },
    { value: 'contains_any', label: 'Contains Any (Multi-select)' },
    { value: 'exact_date', label: 'Exact Date' },
    { value: 'before', label: 'Before (Date)' },
    { value: 'after', label: 'After (Date)' },
    { value: 'greater_than', label: 'Greater Than (Number)' },
    { value: 'less_than', label: 'Less Than (Number)' }
  ];
}

// Icons
const WarningIcon = () => jsx("span", { style: { color: 'var(--ui-color-text-error)' }, children: "⚠️" });

/**
 * ManualTableFilterRulesGroup - Manage filter rules for manual tables
 */
export function ManualTableFilterRulesGroup(props) {
  const { field, editField, id, eventBus  } = props;
  const config = get(field, ['table_config']) || {};
  const filterRules = config.filter_rules || [];
  const columns = config.columns || [];

  // Get eventBus for FEEL editor
  const debounce = useService('debounceInput', false) ?? ((fn) => fn);
  const variables = useVariables()?.map((name) => ({ name })) ?? [];

  const updateConfig = useCallback((updates) => {
    const newConfig = {
      ...config,
      ...updates
    };
    editField(field, 'table_config', newConfig);
  }, [field, config, editField]);

  const updateFilterRules = useCallback((newRules) => {
    updateConfig({ filter_rules: newRules });
  }, [updateConfig]);

  const addFilterRule = () => {
    const newRule = {
      id: generateFilterId(),
      formFieldKey: '',
      excelColumn: '',
      matchMode: 'exact',
      enabled: true
    };
    
    updateFilterRules([...filterRules, newRule]);
  };

  const removeFilterRule = (ruleId) => {
    updateFilterRules(filterRules.filter(r => r.id !== ruleId));
  };

  const updateFilterRule = (ruleId, updates) => {
    updateFilterRules(
      filterRules.map(r => r.id === ruleId ? { ...r, ...updates } : r)
    );
  };

  const moveFilterRule = (index, direction) => {
    const newRules = [...filterRules];
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    
    if (newIndex < 0 || newIndex >= newRules.length) return;
    
    [newRules[index], newRules[newIndex]] = [newRules[newIndex], newRules[index]];
    updateFilterRules(newRules);
  };

  if (columns.length === 0) {
    return jsx("div", {
      class: styles.listGroup,
      children: jsx("div", {
        class: styles.listEmpty,
        style: { 
          backgroundColor: 'var(--ui-color-warning-bg)', 
          color: 'var(--ui-color-text-warning)', 
          padding: '12px', 
          margin: '12px'
        },
        children: "⚠️ Please add columns first before configuring filters"
      })
    });
  }

  return jsxs("div", {
    class: styles.listGroup,
    children: [
      // Header
      jsxs("div", {
        class: styles.listHeader,
        children: [
          jsx("span", {
            class: styles.listLabel,
            children: "Filter Rules"
          }),
          jsx("button", {
            type: "button",
            class: classnames(styles.button, styles.add),
            onClick: addFilterRule,
            title: "Add filter rule",
            children: jsxs("span", {
              children: [AddIcon(), " Add Filter"]
            })
          })
        ]
      }),

      // Info message
      filterRules.length === 0 && jsx("div", {
        class: styles.listInfo,
        style: {
          margin: '8px 12px',
          backgroundColor: 'var(--ui-color-info-bg)',
          border: '1px solid #bee5eb',
          padding: '10px 12px',
          borderRadius: '4px',
          fontSize: '13px',
          color: 'var(--ui-color-link-hover)'
        },
        children: "💡 Add filter rules to dynamically filter table rows based on form field values"
      }),

      // Filter rules list
      filterRules.length > 0 && jsx("div", {
        class: styles.listItems,
        children: filterRules.map((rule, index) => {
          // Get available match modes (default to text modes)
          const matchModes = getMatchModesForFieldType('text');
          
          return jsxs("div", {
            key: rule.id,
            class: classnames(styles.filterRule, {
              [styles.disabled]: !rule.enabled
            }),
            children: [
              // Filter number and enable/disable
              jsxs("div", {
                style: {
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '12px'
                },
                children: [
                  jsx("div", {
                    style: { 
                      fontWeight: 600, 
                      fontSize: '13px', 
                      color: 'var(--ui-color-text-primary)'
                    },
                    children: `Filter #${index + 1}`
                  }),
                  jsxs("label", {
                    style: {
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '12px',
                      cursor: 'pointer'
                    },
                    children: [
                      jsx("input", {
                        type: "checkbox",
                        checked: rule.enabled,
                        onChange: (e) => updateFilterRule(rule.id, { enabled: e.target.checked }),
                        style: { cursor: 'pointer' }
                      }),
                      jsx("span", { children: "Enabled" })
                    ]
                  })
                ]
              }),

              // Filter configuration
              jsxs("div", {
                style: {
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px'
                },
                children: [
                  // ✅ FEEL Expression for Form Field Key
                  jsx(FeelEntry, {
                    debounce,
                    element: field,
                    eventBus: eventBus,
                    feel: 'optional',
                    getValue: () => rule.formFieldKey || '',
                    setValue: (value) => updateFilterRule(rule.id, { 
                      formFieldKey: value,
                      matchMode: 'exact'
                    }),
                    id: `filter-rule-${rule.id}-field`,
                    label: 'Form Field Key',
                    description: 'Field key to use for filtering (e.g., dropdown_item, datetime_date)',
                    tooltip: 'Enter the field key directly or use fx for FEEL expression',
                    inline: true,
                    variables
                  }),

                  // Excel column selector
                  jsxs("div", {
                    class: styles.entry,
                    style: { padding: 0, margin: 0 },
                    children: [
                      jsx("label", {
                        class: styles.label,
                        children: "Excel Column"
                      }),
                      jsx("select", {
                        class: styles.select,
                        value: rule.excelColumn,
                        onChange: (e) => updateFilterRule(rule.id, { excelColumn: e.target.value }),
                        children: [
                          jsx("option", { value: "", children: "-- Select Column --" }),
                          ...columns.map(col => 
                            jsx("option", {
                              key: col.key,
                              value: col.key,
                              children: col.label || col.key
                            })
                          )
                        ]
                      })
                    ]
                  }),

                  // Match mode selector
                  jsxs("div", {
                    class: styles.entry,
                    style: { padding: 0, margin: 0 },
                    children: [
                      jsx("label", {
                        class: styles.label,
                        children: "Match Mode"
                      }),
                      jsx("select", {
                        class: styles.select,
                        value: rule.matchMode,
                        onChange: (e) => updateFilterRule(rule.id, { matchMode: e.target.value }),
                        disabled: !rule.formFieldKey,
                        children: matchModes.map(mode => 
                          jsx("option", {
                            key: mode.value,
                            value: mode.value,
                            children: mode.label
                          })
                        )
                      })
                    ]
                  }),

                  // Actions row
                  jsxs("div", {
                    style: {
                      display: 'flex',
                      gap: '8px',
                      justifyContent: 'flex-end'
                    },
                    children: [
                      jsx("button", {
                        type: "button",
                        class: classnames(styles.button, styles.small),
                        onClick: () => moveFilterRule(index, 'up'),
                        disabled: index === 0,
                        title: "Move up",
                        children: "↑"
                      }),
                      jsx("button", {
                        type: "button",
                        class: classnames(styles.button, styles.small),
                        onClick: () => moveFilterRule(index, 'down'),
                        disabled: index === filterRules.length - 1,
                        title: "Move down",
                        children: "↓"
                      }),
                      jsx("button", {
                        type: "button",
                        class: classnames(styles.button, styles.remove),
                        onClick: () => removeFilterRule(rule.id),
                        title: "Remove filter",
                        children: RemoveIcon()
                      })
                    ]
                  })
                ]
              })
            ]
          });
        })
      })
    ]
  });
}