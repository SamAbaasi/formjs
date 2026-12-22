// DropdownPropertiesProvider.js - Enhanced with Conditional Rules
import {
  isNumberFieldEntryEdited,
  isTextFieldEntryEdited,
  isCheckboxEntryEdited
} from '@bpmn-io/properties-panel';
import { useContext, useState, useMemo, useEffect, useCallback, useRef } from 'preact/hooks';
import { jsx, jsxs } from 'preact/jsx-runtime';
import classnames from 'classnames';
import { get, set } from 'min-dash';
import { useService, useVariables } from '@bpmn-io/form-js';
import { FeelEntry } from '@/formjs/propertiesPanel';
import { ConditionalRulesGroup } from '@/formjs/components/ConditionalRules/ConditionalRulesGroup';

// Import SCSS styles
import styles from './DropdownPropertiesProvider.module.scss';

// Real Excel utilities - using exceljs
import ExcelJS from 'exceljs';


//import { services } from "../../../../local_settings.ts";
import { formsClient } from '../../../../utils/api.ts';



// Utility functions
function arrayAdd(array, index, item) {
  return [...array.slice(0, index), item, ...array.slice(index)];
}

function without(array, item) {
  return array.filter(i => i !== item);
}

function getIndexedEntry(index, existingValues) {
  let label = `Option ${index}`;
  let value = `option_${index}`;

  // Ensure unique values
  while (existingValues.some(v => v.value === value)) {
    index++;
    value = `option_${index}`;
    label = `Option ${index}`;
  }

  return { label, value };
}

// Basic form field components
function prefixId(id) {
  return `bio-properties-panel-${id}`;
}

function resolveComponents(useService, field) {
  // 1) Editor context (form-js-editor)
  const formEditor = useService('formEditor', false);
  if (formEditor?.getSchema) {
    const schema = formEditor.getSchema();
    if (Array.isArray(schema?.components)) {
      return schema.components;
    }
  }

  // 2) Viewer context (form-js)
  const form = useService('form', false);
  if (form?.getState) {
    const { schema } = form.getState();
    if (Array.isArray(schema?.components)) {
      return schema.components;
    }
  }
  if (form?._state?.schema?.components) {
    return form._state.schema.components;
  }

  // 3) Registry
  const formFieldRegistry = useService('formFieldRegistry', false);
  if (formFieldRegistry?.getAll) {
    try {
      const all = formFieldRegistry.getAll();
      const comps = all.map(f => f.field || f._config || f).filter(Boolean);
      return comps;
    } catch (e) {
    }
  }

  return [];
}

// Enhanced notification system with stacking support
function showNotification(message, type = 'info', duration = 3000) {
  // Create notification element
  const notification = document.createElement('div');
  notification.className = `notification ${type}`;
  notification.textContent = message;

  // Handle multiple notifications stacking
  const existingNotifications = document.querySelectorAll('.notification');
  if (existingNotifications.length > 0) {
    notification.style.setProperty('--notification-index', existingNotifications.length + 1);
    notification.style.top = `${20 + (80 * existingNotifications.length)}px`;

    // On mobile, adjust spacing
    if (window.innerWidth <= 640) {
      notification.style.top = `${10 + (70 * existingNotifications.length)}px`;
    }
  }

  // Add to DOM
  document.body.appendChild(notification);

  // Auto-remove after duration
  const removeTimer = setTimeout(() => {
    removeNotification(notification);
  }, duration);

  // Allow manual dismissal on click
  notification.addEventListener('click', () => {
    clearTimeout(removeTimer);
    removeNotification(notification);
  });

  // Add close button for longer messages
  if (message.length > 100) {
    const closeBtn = document.createElement('span');
    closeBtn.innerHTML = '×';
    closeBtn.style.cssText = `
      position: absolute;
      top: 8px;
      right: 12px;
      font-size: 20px;
      font-weight: bold;
      cursor: pointer;
      line-height: 1;
      opacity: 0.7;
      transition: opacity 0.2s;
    `;
    closeBtn.addEventListener('mouseover', () => closeBtn.style.opacity = '1');
    closeBtn.addEventListener('mouseout', () => closeBtn.style.opacity = '0.7');
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      clearTimeout(removeTimer);
      removeNotification(notification);
    });

    notification.style.position = 'relative';
    notification.style.paddingRight = '40px';
    notification.appendChild(closeBtn);
  }

  return notification;
}

function removeNotification(notification) {
  if (!notification || !notification.parentNode) return;

  // Add exit animation
  notification.classList.add('notification-exit');

  // Remove after animation
  setTimeout(() => {
    if (notification.parentNode) {
      notification.parentNode.removeChild(notification);

      // Reposition remaining notifications
      repositionNotifications();
    }
  }, 300);
}

function repositionNotifications() {
  const notifications = document.querySelectorAll('.notification:not(.notification-exit)');

  notifications.forEach((notification, index) => {
    const newTop = window.innerWidth <= 640
      ? 10 + (70 * index)
      : 20 + (80 * index);

    notification.style.top = `${newTop}px`;
    notification.style.setProperty('--notification-index', index + 1);
  });
}

// Clear all notifications
function clearAllNotifications() {
  const notifications = document.querySelectorAll('.notification');
  notifications.forEach(notification => {
    removeNotification(notification);
  });
}

// Notification types helpers
const notify = {
  info: (message, duration) => showNotification(message, 'info', duration),
  success: (message, duration) => showNotification(message, 'success', duration),
  warning: (message, duration) => showNotification(message, 'warning', duration),
  error: (message, duration) => showNotification(message, 'error', duration)
};


function TextFieldEntry(props) {
  const {
    element,
    id,
    description,
    debounce,
    disabled,
    label,
    getValue,
    setValue,
    validate,
    onFocus,
    onBlur,
    tooltip
  } = props;

  const value = getValue(element) || '';
  const [localValue, setLocalValue] = useState(value);
  const [errors, setErrors] = useState([]);

  const handleInputCallback = useMemo(() => {
    const debounceFn = debounce || ((fn) => fn);
    return debounceFn(({ target }) => {
      const newValue = target.value.length ? target.value : undefined;

      if (validate && typeof validate === 'function') {
        const validationErrors = validate(newValue);
        // ✅ FIX: Normalize to array - handle string, array, or falsy values
        if (!validationErrors) {
          setErrors([]);
        } else if (typeof validationErrors === 'string') {
          setErrors([validationErrors]);
        } else if (Array.isArray(validationErrors)) {
          setErrors(validationErrors);
        } else {
          setErrors([]);
        }
      }

      setValue(newValue);
    });
  }, [setValue, debounce, validate]);

  const handleInput = (e) => {
    handleInputCallback(e);
    setLocalValue(e.target.value);
  };

  useEffect(() => {
    if (value !== localValue) {
      setLocalValue(value);
    }
  }, [value]);

  return jsxs("div", {
    class: classnames(styles.entry, {
      [styles.error]: errors.length > 0,
      [styles.hasValidation]: validate
    }),
    "data-entry-id": id,
    children: [
      jsx("label", {
        for: prefixId(id),
        class: styles.label,
        children: label
      }),
      jsx("input", {
        id: prefixId(id),
        type: "text",
        name: id,
        spellCheck: "false",
        autoComplete: "off",
        disabled: disabled,
        class: classnames(styles.input, {
          [styles.error]: errors.length > 0
        }),
        onInput: handleInput,
        onFocus: onFocus,
        onBlur: onBlur,
        value: localValue,
        title: tooltip
      }),
      errors.length > 0 && jsx("div", {
        class: styles.error,
        children: errors.map((error, index) =>
          jsx("span", {
            key: index,
            class: styles.errorMessage,
            children: error
          })
        )
      }),
      description && jsx("div", {
        class: styles.description,
        children: description
      })
    ]
  });
}
/**
 * Searchable Select Component
 */
function SearchableSelect(props) {
  const {
    element,
    id,
    description,
    label,
    getValue,
    setValue,
    getOptions,
    disabled,
    tooltip,
    loading,
    placeholder = "Search...",
    validate
  } = props;
  
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const dropdownRef = useRef(null);
  
  const value = getValue(element) || '';
  const options = getOptions ? getOptions(element) : [];
  
  // Filter options based on search term
  const filteredOptions = options.filter(option => 
    option.label.toLowerCase().includes(searchTerm.toLowerCase())
  );
  
  // Get selected option label
  const selectedOption = options.find(opt => opt.value === value);
  const displayValue = selectedOption ? selectedOption.label : '';
  
  // Validation
  const [errors, setErrors] = useState([]);
  useEffect(() => {
    if (validate && typeof validate === 'function') {
      const validationErrors = validate(value);
      if (!validationErrors) {
        setErrors([]);
      } else if (typeof validationErrors === 'string') {
        setErrors([validationErrors]);
      } else if (Array.isArray(validationErrors)) {
        setErrors(validationErrors);
      } else {
        setErrors([]);
      }
    }
  }, [value, validate]);
  
  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
        setSearchTerm('');
      }
    };
    
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen]);
  
  // Handle keyboard navigation
  const handleKeyDown = (e) => {
    if (!isOpen) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }
    
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setHighlightedIndex(prev => 
          prev < filteredOptions.length - 1 ? prev + 1 : prev
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex(prev => prev > 0 ? prev - 1 : 0);
        break;
      case 'Enter':
        e.preventDefault();
        if (highlightedIndex >= 0 && filteredOptions[highlightedIndex]) {
          handleSelect(filteredOptions[highlightedIndex].value);
        }
        break;
      case 'Escape':
        setIsOpen(false);
        setSearchTerm('');
        break;
    }
  };
  
  const handleSelect = (selectedValue) => {
    setValue(selectedValue);
    setIsOpen(false);
    setSearchTerm('');
    setHighlightedIndex(-1);
  };
  
  const handleToggle = () => {
    if (!disabled && !loading) {
      setIsOpen(!isOpen);
      if (!isOpen) {
        setSearchTerm('');
        setHighlightedIndex(-1);
      }
    }
  };

  return jsxs("div", {
    class: classnames(styles.entry, {
      [styles.error]: errors.length > 0,
      [styles.hasValidation]: validate
    }),
    "data-entry-id": id,
    ref: dropdownRef,
    children: [
      jsx("label", {
        for: prefixId(id),
        class: styles.label,
        children: label
      }),
      jsxs("div", {
        class: classnames(styles.searchableSelectContainer),
        style: "position: relative;",
        children: [
          // Display/Toggle Button
          jsx("div", {
            class: classnames(styles.input, styles.select, {
              [styles.error]: errors.length > 0
            }),
            style: `
              display: flex;
              justify-content: space-between;
              align-items: center;
              cursor: ${disabled || loading ? 'not-allowed' : 'pointer'};
              ${disabled || loading ? 'background-color: var(--ui-field-bg-disabled); color: var(--ui-field-text-disabled);' : ''}
            `,
            onClick: handleToggle,
            title: tooltip,
            children: jsx("span", {
              style: `
                flex: 1;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
                color: ${displayValue ? 'inherit' : '#999'};
              `,
              children: loading ? 'Loading...' : (displayValue || '-- Select --')
            })
          }),
          
          // Dropdown Panel
          isOpen && jsxs("div", {
            class: styles.dropdownPanel,
            style: `
              position: absolute;
              top: 100%;
              left: 0;
              right: 0;
              margin-top: 4px;
              background: var(--ui-color-surface-1);
              border: 1px solid var(--ui-color-border-field);
              border-radius: 4px;
              box-shadow: 0 4px 12px rgba(0,0,0,0.15);
              max-height: 300px;
              z-index: 1000;
              display: flex;
              flex-direction: column;
            `,
            children: [
              // Search Input
              jsx("input", {
                type: "text",
                class: styles.input,
                style: `
                  margin: 8px;
                  padding: 8px;
                  border: 1px solid var(--ui-color-border-field);
                  border-radius: 4px;
                  width: calc(100% - 16px);
                `,
                placeholder: placeholder,
                value: searchTerm,
                onInput: (e) => {
                  setSearchTerm(e.target.value);
                  setHighlightedIndex(0);
                },
                onKeyDown: handleKeyDown,
                autoFocus: true
              }),
              
              // Options List
              jsx("div", {
                style: "overflow-y: auto; max-height: 250px;",
                children: filteredOptions.length === 0 ? 
                  jsx("div", {
                    style: "padding: 12px; text-align: center; color: var(--ui-color-text-helper);",
                    children: searchTerm ? "No results found" : "No options available"
                  }) :
                  filteredOptions.map((option, index) => 
                    jsx("div", {
                      key: option.value,
                      class: styles.dropdownOption,
                      style: `
                        padding: 10px 12px;
                        cursor: pointer;
                        background: ${index === highlightedIndex ? 'var(--ui-color-surface-hover)' : 
                                     option.value === value ? 'var(--ui-color-surface-selected)' : 'var(--ui-color-surface-1)'};
                        border-bottom: 1px solid var(--ui-color-border-subtle);
                        transition: background 0.15s;
                      `,
                      onMouseEnter: () => setHighlightedIndex(index),
                      onClick: () => handleSelect(option.value),
                      children: option.label
                    })
                  )
              })
            ]
          })
        ]
      }),
      errors.length > 0 && jsx("div", {
        class: styles.error,
        children: errors.map((error, index) =>
          jsx("span", {
            key: index,
            class: styles.errorMessage,
            children: error
          })
        )
      }),
      description && jsx("div", {
        class: styles.description,
        children: description
      })
    ]
  });
}

function SelectEntry(props) {
  const {
    element,
    id,
    description,
    label,
    getValue,
    setValue,
    getOptions,
    disabled,
    onFocus,
    onBlur,
    tooltip,
    loading
  } = props;

  const value = getValue(element) || '';
  const options = getOptions ? getOptions(element) : [];

  const handleChange = (e) => {
    setValue(e.target.value);
  };

  return jsxs("div", {
    class: styles.entry,
    "data-entry-id": id,
    children: [
      jsx("label", {
        for: prefixId(id),
        class: styles.label,
        children: label
      }),
      jsx("select", {
        id: prefixId(id),
        name: id,
        class: classnames(styles.input, styles.select),
        value: value,
        onChange: handleChange,
        disabled: disabled || loading,
        onFocus: onFocus,
        onBlur: onBlur,
        title: tooltip,
        children: [
          loading && jsx("option", {
            value: "",
            children: "Loading..."
          }),
          !loading && options.length === 0 && jsx("option", {
            value: "",
            children: "No options available"
          }),
          !loading && options.map(option =>
            jsx("option", {
              key: option.value,
              value: option.value,
              children: option.label
            })
          )
        ]
      }),
      description && jsx("div", {
        class: styles.description,
        children: description
      })
    ]
  });
}

function CheckboxEntry(props) {
  const {
    element,
    id,
    description,
    label,
    getValue,
    setValue,
    disabled,
    onFocus,
    onBlur,
    tooltip
  } = props;

  const value = getValue(element) || false;
  const [localValue, setLocalValue] = useState(value);

  const handleChange = (e) => {
    const newValue = e.target.checked;
    setValue(newValue);
    setLocalValue(newValue);
  };

  useEffect(() => {
    if (value !== localValue) {
      setLocalValue(value);
    }
  }, [value]);

  return jsxs("div", {
    class: classnames(styles.entry, styles.checkboxEntry),
    "data-entry-id": id,
    children: [
      jsx("input", {
        id: prefixId(id),
        name: id,
        onFocus: onFocus,
        onBlur: onBlur,
        type: "checkbox",
        class: styles.input,
        onChange: handleChange,
        checked: localValue,
        disabled: disabled,
        title: tooltip
      }),
      jsx("label", {
        for: prefixId(id),
        class: styles.label,
        children: label
      }),
      description && jsx("div", {
        class: styles.description,
        children: description
      })
    ]
  });
}

// List Group Component for managing static values
function ListGroup(props) {
  const {
    items = [],
    add,
    importExcel,
    exportExcel,
    shouldSort = false,
    id,
    label
  } = props;

const handleFileImport = (event) => {
  const file = event.target.files[0];
  if (!file) return;

  // Validate file type
  const fileName = file.name.toLowerCase();
  if (!fileName.endsWith('.xlsx') && !fileName.endsWith('.xls')) {
    notify.error('Please select a valid Excel file (.xlsx or .xls)', 4000);
    event.target.value = '';
    return;
  }

  const reader = new FileReader();
  reader.onload = async (e) => {
    try {
      // Parse Excel file using exceljs
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(e.target.result);

      // Get first worksheet
      const worksheet = workbook.worksheets[0];
      if (!worksheet) {
        throw new Error('No worksheets found in Excel file');
      }

      // Convert to array of arrays
      const data = [];
      worksheet.eachRow((row, rowNumber) => {
        const rowData = [];
        row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
          rowData.push(cell.value ? String(cell.value) : '');
        });
        data.push(rowData);
      });

      if (data.length === 0) {
        throw new Error('Excel file appears to be empty');
      }

      // Validate headers (first row should contain Label and Value)
      const headers = data[0] || [];
      const labelIndex = headers.findIndex(h =>
        h && h.toString().toLowerCase().includes('label')
      );
      const valueIndex = headers.findIndex(h =>
        h && h.toString().toLowerCase().includes('value')
      );

      if (labelIndex === -1 || valueIndex === -1) {
        notify.error('Excel file must have "Label" and "Value" columns in the first row.', 4000);
        event.target.value = '';
        return;
      }

      importExcel(data, labelIndex, valueIndex);
    } catch (error) {
      notify.error(`Error parsing Excel file: ${error.message}.`, 4000);
    }
  };

  reader.onerror = () => {
    notify.error('Error reading file. Please try again.', 4000);
  };

  reader.readAsArrayBuffer(file);

  // Reset file input
  event.target.value = '';
};

  return jsxs("div", {
    class: styles.listGroup,
    "data-group-id": id,
    children: [
      // Header with actions
      jsxs("div", {
        class: styles.listHeader,
        children: [
          jsx("span", {
            class: styles.listLabel,
            children: label || "Manual Options"
          }),
          jsxs("div", {
            class: styles.listActions,
            children: [
              jsx("button", {
                type: "button",
                class: classnames(styles.button, styles.add),
                onClick: add,
                title: "Add new option",
                children: "+"
              }),
              jsx("input", {
                type: "file",
                accept: ".xlsx,.xls",
                style: { display: 'none' },
                id: `${id}-file-input`,
                onChange: handleFileImport
              }),
              jsx("button", {
                type: "button",
                class: classnames(styles.button, styles.import),
                onClick: () => document.getElementById(`${id}-file-input`).click(),
                title: "Import from Excel",
                children: "Import"
              }),
              jsx("button", {
                type: "button",
                class: classnames(styles.button, styles.export),
                onClick: exportExcel,
                title: "Export to Excel",
                disabled: items.length === 0,
                children: "Export"
              })
            ]
          })
        ]
      }),

      // List items
      jsx("div", {
        class: styles.listItems,
        children: items.length === 0
          ? jsx("div", {
            class: styles.listEmpty,
            children: "No options defined. Click + to add options or Import from Excel."
          })
          : items.map(item =>
            jsx(ListItem, {
              key: item.id,
              ...item
            })
          )
      })
    ]
  });
}

function ListItem(props) {
  const {
    id,
    label,
    entries,
    remove,
    autoFocusEntry
  } = props;

  return jsxs("div", {
    class: styles.listItem,
    "data-item-id": id,
    children: [
      jsx("div", {
        class: styles.listItemContent,
        children: entries
      }),
      jsx("button", {
        type: "button",
        class: classnames(styles.button, styles.remove),
        onClick: remove,
        title: `Remove ${label}`,
        children: "×"
      })
    ]
  });
}

/**
 * Properties provider for dropdown configuration
 */
export class DropdownPropertiesProvider {
  constructor(propertiesPanel, eventBus) {
    propertiesPanel.registerProvider(this, 500);
    this._eventBus = eventBus;
  }

  getGroups(field, editField) {
    return (groups) => {
      if (field.type !== 'dropdown') {
        return groups;
      }

      const generalGroup = groups.find(g => g.id === 'general');
      if (!generalGroup) {
        return groups;
      }

      // Add dropdown configuration entries to general group
      generalGroup.entries.push(...createDropdownConfigurationEntries(field, editField, this._eventBus));

      return groups;
    };
  }
}

DropdownPropertiesProvider.$inject = ['propertiesPanel', 'eventBus'];

/**
 * Helper to get form schema from field
 */
function getFormSchema(field) {

  let current = field;
  let attempts = 0;

  while (current && attempts < 20) {
    attempts++;

    // If this node itself is the schema container
    if (Array.isArray(current.components)) {
      return current.components;
    }

    // Try all possible parent keys used across form-js/editor/runtime
    current = current.$parent || current.parent || current._parent;
  }

  return [];
}

/**
 * Create dropdown configuration entries
 */
function createDropdownConfigurationEntries(field, editField, eventBus) {
  const onChange = (key) => {
    return (value) => {
      const currentConfig = get(field, ['dropdown_config']) || {};

      const newConfig = {
        ...currentConfig,
        [key]: value
      };

      // Handle booleans strictly
      if (key === 'is_multi') {
        newConfig.is_multi = !!value;
      }
      if (key === 'allow_empty') {
        newConfig.allow_empty = !!value;
      }
      if (key === 'is_searchable') {
        newConfig.is_searchable = !!value;
      }
      if (key === 'is_mega_dropdown') {
        newConfig.is_mega_dropdown = !!value;
      }

      // Handle data_source switching
      if (key === 'data_source') {
        if (value === 'manual') {
          // Manual: Keep static_values, remove API fields
          delete newConfig.fdaas_form_id;
          delete newConfig.fdaas_field_id;
          delete newConfig.source_field_key;
          delete newConfig.predefined_api_id;
          delete newConfig.hierarchical_category_id;
          delete newConfig.hierarchical_parent_field_key;
          // Initialize static_values if not present
          if (!newConfig.static_values) {
            newConfig.static_values = [];
          }
          // Initialize conditional_rules if not present
          if (!newConfig.conditional_rules) {
            newConfig.conditional_rules = [];
          }
          // is_searchable is optional for manual
        } else if (value === 'api_options') {
          // API Options: Remove static values, conditional rules, and predefined API
          delete newConfig.static_values;
          delete newConfig.conditional_rules;
          delete newConfig.predefined_api_id;
          // Keep hierarchical fields and legacy fields for API Options
          // is_searchable defaults to true
          if (newConfig.is_searchable === undefined) {
            newConfig.is_searchable = true;
          }
        } else if (value === 'predefined_apis') {
          // Predefined APIs: Remove static values, conditional rules, and hierarchical fields
          delete newConfig.static_values;
          delete newConfig.conditional_rules;
          delete newConfig.fdaas_form_id;
          delete newConfig.fdaas_field_id;
          delete newConfig.source_field_key;
          delete newConfig.hierarchical_category_id;
          delete newConfig.hierarchical_parent_field_key;
          // is_searchable defaults to true
          if (newConfig.is_searchable === undefined) {
            newConfig.is_searchable = true;
          }
        } else if (value === 'binding_value') {
          // Binding value: options come from Binding (feelExpression)
          delete newConfig.static_values;
          delete newConfig.conditional_rules;
          delete newConfig.fdaas_form_id;
          delete newConfig.fdaas_field_id;
          delete newConfig.source_field_key;
          delete newConfig.predefined_api_id;
          delete newConfig.hierarchical_category_id;
          delete newConfig.hierarchical_parent_field_key;
          delete newConfig.predefined_parent_field_key;
          delete newConfig.predefined_filter_key;
          if (newConfig.is_searchable === undefined) {
            newConfig.is_searchable = true;
          }
        }
      }


      return editField(field, 'dropdown_config', newConfig);
    };
  };

  const getValue = (key) => {
    return (element) => {
      const config = get(element || field, ['dropdown_config']) || {};
      const value = config[key];

      if (key === 'is_multi' || key === 'allow_empty' || key === 'is_searchable' || key === 'is_mega_dropdown') {
        return !!value;
      }
      if (key === 'data_source') {
        return value || 'manual';
      }
      if (key === 'static_values') {
        return value || [];
      }
      if (key === 'conditional_rules') {
        return value || [];
      }
      return value;
    };
  };

  const getDataSourceValue = () => {
    const config = get(field, ['dropdown_config']) || {};
    return config.data_source || 'manual';
  };

  // Validation functions
  const validateFDaaSFieldId = () => {
    const value = getValue('fdaas_field_id')(field);
    const dataSource = getDataSourceValue();
    if (dataSource === 'api_options') {
      if (!value || !value.toString().trim()) {
        return ['Field ID is required for API Options'];
      }
      if (!/^\d+$/.test(value.toString().trim())) {
        return ['Field ID must be a valid number'];
      }
    }
    return [];
  };

  const validateFDaaSFormId = () => {
    const value = getValue('fdaas_form_id')(field);
    const dataSource = getDataSourceValue();
    if (dataSource === 'api_options' && value) {
      if (!/^\d+$/.test(value.toString().trim())) {
        return ['Form ID must be a valid number'];
      }
    }
    return [];
  };

  const validatePredefinedApiId = () => {
    const value = getValue('predefined_api_id')(field);
    const dataSource = getDataSourceValue();
    if (dataSource === 'predefined_apis') {
      if (!value || !value.toString().trim()) {
        return ['API selection is required for Predefined APIs'];
      }
    }
    return [];
  };

  const validateHierarchicalCategoryId = () => {
    const value = getValue('hierarchical_category_id')(field);
    const dataSource = getDataSourceValue();
    if (dataSource === 'api_options') {
      if (!value || !value.toString().trim()) {
        return ['API List selection is required for API Options'];
      }
    }
    return [];
  };

  const entries = [
    {
      id: `dropdown-is-multi-${field.id || field.key}`,
      component: IsMultiEntry,
      getValue: getValue('is_multi'),
      setValue: onChange('is_multi'),
      field,
      isEdited: (element) => {
        const config = get(element || field, ['dropdown_config']) || {};
        return config.is_multi === true;
      }
    },
    {
      id: `dropdown-data-source-${field.id || field.key}`,
      component: DataSourceEntry,
      getValue: getValue('data_source'),
      setValue: onChange('data_source'),
      field,
      isEdited: (element) => {
        const config = get(element || field, ['dropdown_config']) || {};
        return !!config.data_source;
      }
    },
    {
      id: `dropdown-placeholder-${field.id || field.key}`,
      component: PlaceholderEntry,
      getValue: getValue('placeholder'),
      setValue: onChange('placeholder'),
      field,
      isEdited: isTextFieldEntryEdited
    },
    {
      id: 'dropdown-allow-empty',
      component: AllowEmptyEntry,
      getValue: getValue('allow_empty'),
      setValue: onChange('allow_empty'),
      field,
      isEdited: isCheckboxEntryEdited
    }
  ];

  // Add conditional entries based on data source
  const currentDataSource = getDataSourceValue();

  if (currentDataSource === 'manual') {
    // Manual: Show static values management, conditional rules, and optional searchable checkbox
    entries.push(
      {
        id: 'dropdown-is-searchable',
        component: IsSearchableEntry,
        getValue: getValue('is_searchable'),
        setValue: onChange('is_searchable'),
        field,
        isEdited: isCheckboxEntryEdited
      },
      {
        id: `dropdown-static-values-${field.id || field.key}`,
        component: StaticValuesGroup,
        field,
        editField,
        isEdited: () => {
          const config = get(field, ['dropdown_config']) || {};
          return (config.static_values && config.static_values.length > 0);
        }
      },
      {
        id: `dropdown-conditional-rules-${field.id || field.key}`,
        component: ConditionalRulesGroup,
        field,
        editField,
        eventBus,
        isEdited: () => {
          const config = get(field, ['dropdown_config']) || {};
          return Array.isArray(config.conditional_rules) && config.conditional_rules.length > 0;
        }
      },
      // {
      //   id: 'dropdown-filter-options',
      //   component: FilterOptionsGroup,
      //   field,
      //   editField,
      //   isEdited: () => {
      //     const config = get(field, ['dropdown_config']) || {};
      //     return Array.isArray(config.filter_options) && config.filter_options.length > 0;
      //   }
      // }
    );
  } else if (currentDataSource === 'api_options') {
    // API Options: Show hierarchical API list, parent field, searchable, mega dropdown, and legacy API fields
    entries.push(
      {
        id: `dropdown-hierarchical-api-list-${field.id || field.key}`,
        component: HierarchicalApiListEntry,
        getValue: getValue('hierarchical_category_id'),
        setValue: onChange('hierarchical_category_id'),
        field,
        validate: validateHierarchicalCategoryId,
        isEdited: isTextFieldEntryEdited
      },
      {
        id: `dropdown-hierarchical-parent-field-${field.id || field.key}`,
        component: HierarchicalParentFieldEntry,
        getValue: getValue('hierarchical_parent_field_key'),
        setValue: onChange('hierarchical_parent_field_key'),
        field,
        eventBus,
        isEdited: isTextFieldEntryEdited
      },
      {
        id: 'dropdown-is-searchable',
        component: IsSearchableEntry,
        getValue: getValue('is_searchable'),
        setValue: onChange('is_searchable'),
        field,
        isEdited: isCheckboxEntryEdited
      },
      {
        id: 'dropdown-is-mega-dropdown',
        component: IsMegaDropdownEntry,
        getValue: getValue('is_mega_dropdown'),
        setValue: onChange('is_mega_dropdown'),
        field,
        isEdited: isCheckboxEntryEdited
      },
      {
        id: 'dropdown-field-id',
        component: FieldIdEntry,
        getValue: getValue('fdaas_field_id'),
        setValue: onChange('fdaas_field_id'),
        field,
        validate: validateFDaaSFieldId,
        isEdited: isTextFieldEntryEdited
      },
      {
        id: 'dropdown-form-id',
        component: FormIdEntry,
        getValue: getValue('fdaas_form_id'),
        setValue: onChange('fdaas_form_id'),
        field,
        validate: validateFDaaSFormId,
        isEdited: isTextFieldEntryEdited
      },
      {
        id: `dropdown-source-field-${field.id || field.key}`,
        component: SourceFieldEntry,
        getValue: getValue('source_field_key'),
        setValue: onChange('source_field_key'),
        field,
        eventBus,
        isEdited: isTextFieldEntryEdited
      }
    );
  } else if (currentDataSource === 'binding_value') {
    entries.push(
      {
        id: 'dropdown-is-searchable',
        component: IsSearchableEntry,
        getValue: getValue('is_searchable'),
        setValue: onChange('is_searchable'),
        field,
        isEdited: isCheckboxEntryEdited
      },
      {
        id: `dropdown-binding-value-hint-${field.id || field.key}`,
        component: BindingValueHintEntry,
        field,
        isEdited: () => !!get(field, ['feelExpression'])
      }
    );
  } else if (currentDataSource === 'predefined_apis') {
    // Predefined APIs: Show searchable (default true), mega dropdown, and predefined API dropdown
    entries.push(
      {
        id: 'dropdown-is-searchable',
        component: IsSearchableEntry,
        getValue: getValue('is_searchable'),
        setValue: onChange('is_searchable'),
        field,
        isEdited: isCheckboxEntryEdited
      },
      {
        id: 'dropdown-is-mega-dropdown',
        component: IsMegaDropdownEntry,
        getValue: getValue('is_mega_dropdown'),
        setValue: onChange('is_mega_dropdown'),
        field,
        isEdited: isCheckboxEntryEdited
      },
      {
        id: 'dropdown-predefined-api',
        component: PredefinedApiEntry,
        getValue: getValue('predefined_api_id'),
        setValue: onChange('predefined_api_id'),
        field,
        editField,
        validate: validatePredefinedApiId,
        isEdited: isTextFieldEntryEdited
      },
      // NEW: Parent Field Key for Predefined APIs
      {
        id: `dropdown-predefined-parent-field-${field.id || field.key}`,
        component: PredefinedParentFieldEntry,
        getValue: getValue('predefined_parent_field_key'),
        setValue: onChange('predefined_parent_field_key'),
        field,
        eventBus,
        isEdited: isTextFieldEntryEdited
      },
      // NEW: Filter Key dropdown (dynamically populated)
      {
        id: `dropdown-predefined-filter-key-${field.id || field.key}`,
        component: PredefinedFilterKeyEntry,
        getValue: getValue('predefined_filter_key'),
        setValue: onChange('predefined_filter_key'),
        field,
        isEdited: isTextFieldEntryEdited
      }
    );
  }

  return entries;
}

// Static Values Management Component
function StaticValuesGroup(props) {
  const { field, editField, id } = props;

  const config = get(field, ['dropdown_config']) || {};
  const values = config.static_values || [];

  const staticValuesSourceEntry = StaticValuesSourceEntry({
    editField,
    field,
    id: id || 'static-values'
  });

  return jsx(ListGroup, {
    id: id || 'static-values',
    label: 'Manual Options',
    ...staticValuesSourceEntry
  });
}

// Static Values Source Entry
function StaticValuesSourceEntry(props) {
  const { editField, field, id: idPrefix } = props;

  const config = get(field, ['dropdown_config']) || {};
  const values = config.static_values || [];

  const addEntry = (e) => {
    e.stopPropagation();
    const index = values.length + 1;
    const entry = getIndexedEntry(index, values);
    const newValues = arrayAdd(values, values.length, entry);

    editField(field, 'dropdown_config', {
      ...config,
      static_values: newValues
    });
  };

  const removeEntry = (entry) => {
    const newValues = without(values, entry);
    editField(field, 'dropdown_config', {
      ...config,
      static_values: newValues
    });
  };

  const validateFactory = (key, getValue) => {
    return (value) => {
      if (value === key) {
        return;
      }
      if (!value || !value.length) {
        return 'Must not be empty.';
      }
      const isValueAssigned = values.find(entry => getValue(entry) === value);
      if (isValueAssigned) {
        return 'Must be unique.';
      }
    };
  };

  const items = values.map((entry, index) => {
    const id = idPrefix + '-' + index;
    return {
      id,
      label: entry.label,
      entries: ValueEntry({
        editField,
        field,
        idPrefix: id,
        index,
        validateFactory,
        entry
      }),
      autoFocusEntry: id + '-label',
      remove: () => removeEntry(entry)
    };
  });

  const importExcel = (itemsList, labelIndex = 0, valueIndex = 1) => {
    const importedValues = [];
    const skippedRows = [];

    // Skip header row and process data rows
    for (let i = 1; i < itemsList.length; i++) {
      const row = itemsList[i];

      // Skip empty rows
      if (!row || row.length === 0) continue;

      const label = row[labelIndex] ? row[labelIndex].toString().trim() : '';
      const value = row[valueIndex] ? row[valueIndex].toString().trim() : '';

      // Skip rows without both label and value
      if (!label || !value) {
        skippedRows.push(i + 1); // +1 for 1-based row numbering
        continue;
      }

      // Check for duplicates in imported data
      const existingEntry = importedValues.find(p => p.value === value);
      if (existingEntry) {
        skippedRows.push(i + 1);
        continue;
      }

      importedValues.push({
        label: label,
        value: value,
      });
    }


    if (importedValues.length === 0) {
      notify.warning('No valid data found in Excel file. Please ensure you have Label and Value columns with data.', 5000);
      return;
    }

    if (skippedRows.length > 0) {
      notify.info(`Import completed! Imported: ${importedValues.length} options. Skipped: ${skippedRows.length} rows (empty or duplicate values). Skipped rows: ${skippedRows.join(', ')}`, 6000);
    } else {
      notify.success(`Successfully imported ${importedValues.length} options from Excel file.`, 4000);
    }

    editField(field, 'dropdown_config', {
      ...config,
      static_values: importedValues
    });
  };

const exportExcel = async () => {
  if (values.length === 0) {
    notify.warning('No options to export', 3000);
    return;
  }

  try {
    // Create workbook and worksheet
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Dropdown Options');

    // Add headers
    worksheet.columns = [
      { header: 'Label', key: 'label', width: 30 },
      { header: 'Value', key: 'value', width: 30 }
    ];

    // Style header row
    worksheet.getRow(1).font = { bold: true };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE0E0E0' }
    };

    // Add data rows
    values.forEach(v => {
      worksheet.addRow({
        label: v.label || '',
        value: v.value || ''
      });
    });

    // Generate filename with timestamp
    const timestamp = new Date().toISOString().slice(0, 19).replace(/[:.]/g, '-');
    const filename = `dropdown-options-${timestamp}.xlsx`;

    // Write file
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { 
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
    });
    
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    window.URL.revokeObjectURL(url);

    notify.success(`Successfully exported ${values.length} options to ${filename}`, 4000);

  } catch (error) {
    notify.error(`Error exporting to Excel: ${error.message}`, 5000);
  }
};

  return {
    items,
    add: addEntry,
    importExcel: importExcel,
    exportExcel: exportExcel,
    shouldSort: false,
  };
}

// Value Entry Component for individual label/value pairs
function ValueEntry(props) {
  const { editField, field, idPrefix, index, validateFactory, entry } = props;

  const config = get(field, ['dropdown_config']) || {};
  const values = config.static_values || [];

  const updateEntry = (key, value) => {
    const newValues = [...values];
    newValues[index] = { ...newValues[index], [key]: value };

    editField(field, 'dropdown_config', {
      ...config,
      static_values: newValues
    });
  };

  const getLabelValue = () => entry.label || '';
  const getValueValue = () => entry.value || '';

  const setLabelValue = (value) => updateEntry('label', value);
  const setValueValue = (value) => updateEntry('value', value);

  const validateLabel = validateFactory(entry.label, e => e.label);
  const validateValue = validateFactory(entry.value, e => e.value);

  return jsxs("div", {
    class: "bio-properties-panel-value-entry",
    children: [
      jsx(TextFieldEntry, {
        element: field,
        id: idPrefix + '-label',
        label: 'Label',
        getValue: getLabelValue,
        setValue: setLabelValue,
        validate: validateLabel,
        debounce: (fn) => fn
      }),
      jsx(TextFieldEntry, {
        element: field,
        id: idPrefix + '-value',
        label: 'Value',
        getValue: getValueValue,
        setValue: setValueValue,
        validate: validateValue,
        debounce: (fn) => fn
      })
    ]
  });
}

// ============================================================================
// CONDITIONAL RULES COMPONENTS (NEW FEATURE)
// ============================================================================

/**
 * Conditional Rules Group - Main container for FEEL-based conditional rules
 */
// function ConditionalRulesGroup(props) {
//   const { field, editField, eventBus, id } = props;

//   const config = get(field, ['dropdown_config']) || {};
//   const conditionalRules = Array.isArray(config.conditional_rules) 
//     ? config.conditional_rules 
//     : [];

//   const staticOptions = config.static_values || [];

//   // Function to save the config
//   const saveConfig = (partial) => {
//     const next = { ...config, ...partial };
//     if (!Array.isArray(next.conditional_rules)) next.conditional_rules = [];
//     return editField(field, 'dropdown_config', next);
//   };

//   // Function to add a new conditional rule
//   const addRule = (e) => {
//     e.stopPropagation();

//     if (staticOptions.length === 0) {
//       notify.warning('Please add static options first before creating conditional rules.', 4000);
//       return;
//     }

//     const newRule = {
//       id: `rule_${Date.now()}`,
//       condition: '',
//       visible_options: []
//     };

//     saveConfig({ conditional_rules: [...conditionalRules, newRule] });
//     notify.success('Conditional rule added', 2000);
//   };

//   // Function to remove a conditional rule
//   const removeRule = (ruleId) => {
//     saveConfig({ conditional_rules: conditionalRules.filter(r => r.id !== ruleId) });
//     notify.success('Conditional rule removed', 2000);
//   };

//   // Function to update a conditional rule
//   const updateRule = (ruleId, updates) => {
//     const newRules = conditionalRules.map(r =>
//       r.id === ruleId ? { ...r, ...updates } : r
//     );
//     saveConfig({ conditional_rules: newRules });
//   };

//   return jsxs("div", {
//     class: styles.conditionalRulesGroup,
//     "data-entry-id": id,
//     children: [
//       // Header with add button
//       jsxs("div", {
//         class: styles.conditionalRulesHeader,
//         children: [
//           jsx("span", {
//             class: styles.conditionalRulesLabel,
//             children: "Conditional Rules"
//           }),
//           jsx("button", {
//             type: "button",
//             class: classnames(styles.button, styles.add),
//             onClick: addRule,
//             title: staticOptions.length === 0
//               ? "Add static options first"
//               : "Add conditional rule",
//             disabled: staticOptions.length === 0,
//             children: "+"
//           })
//         ]
//       }),

//       // Info text
//       jsx("div", {
//         class: styles.conditionalInfo,
//         children: "Define FEEL expressions to conditionally show specific options at runtime"
//       }),

//       // Rules list
//       jsx("div", {
//         class: styles.conditionalRulesList,
//         children: conditionalRules.length === 0
//           ? jsx("div", {
//               class: styles.emptyState,
//               children: staticOptions.length === 0
//                 ? "Add static options first to create conditional rules"
//                 : "No conditional rules defined. Click + to add a rule."
//             })
//           : conditionalRules.map((rule, index) =>
//               jsx(ConditionalRuleItem, {
//                 key: rule.id,
//                 rule: rule,
//                 ruleIndex: index + 1,
//                 field: field,
//                 staticOptions: staticOptions,
//                 eventBus: eventBus,
//                 onUpdate: (updates) => updateRule(rule.id, updates),
//                 onRemove: () => removeRule(rule.id)
//               })
//             )
//       })
//     ]
//   });
// }

/**
 * Conditional Rule Item - Individual conditional rule configuration
 */
// function ConditionalRuleItem(props) {
//   const { rule, ruleIndex, field, staticOptions, eventBus, onUpdate, onRemove } = props;

//   const debounce = useService('debounce', false) ?? ((fn) => fn);
//   const variables = useVariables()?.map((name) => ({ name })) ?? [];

//   return jsxs("div", {
//     class: styles.conditionalRuleItem,
//     children: [
//       // Header with rule number and delete button
//       jsxs("div", {
//         class: styles.conditionalRuleHeader,
//         children: [
//           jsx("span", { 
//             class: styles.ruleNumber,
//             children: `Rule ${ruleIndex}` 
//           }),
//           jsx("button", {
//             type: "button",
//             class: classnames(styles.button, styles.remove),
//             onClick: onRemove,
//             title: "Remove this rule",
//             children: "×"
//           })
//         ]
//       }),

//       // Rule configuration fields
//       jsx("div", {
//         class: styles.conditionalRuleContent,
//         children: [
//           // FEEL Expression Input
//           jsx(FeelEntry, {
//             debounce,
//             element: field,
//             eventBus,
//             feel: 'optional',
//             getValue: () => rule.condition || '',
//             setValue: (value) => {
//               console.log('🔄 Condition changed:', value);
//               onUpdate({ condition: value });
//             },
//             id: `conditional-rule-${rule.id}-condition`,
//             label: 'Condition',
//             description: 'FEEL expression that determines when to show the selected options',
//             tooltip: 'Enter a FEEL expression (e.g., =dropdown1 = "option_1"). Use fx for expression editor.',
//             inline: true,
//             variables
//           }),

//           // Visible Options (Multi-select checkboxes)
//           rule.condition && jsx(ConditionalOptionsMultiSelect, {
//             rule: rule,
//             options: staticOptions,
//             onUpdate: onUpdate
//           })
//         ]
//       })
//     ]
//   });
// }

/**
 * Conditional Options Multi-Select - Checkbox list for selecting which options to show
 */
function ConditionalOptionsMultiSelect(props) {
  const { rule, options, onUpdate } = props;

  const visibleOptions = rule.visible_options || [];

  const toggleOption = (optionValue) => {
    const currentVisible = rule.visible_options || [];
    const newVisible = currentVisible.includes(optionValue)
      ? currentVisible.filter(v => v !== optionValue)
      : [...currentVisible, optionValue];

    onUpdate({ visible_options: newVisible });
  };

  const selectAll = (e) => {
    e.stopPropagation();
    const allValues = options.map(opt => opt.value);
    onUpdate({ visible_options: allValues });
    notify.success('All options selected', 2000);
  };

  const selectNone = (e) => {
    e.stopPropagation();
    onUpdate({ visible_options: [] });
    notify.success('All options deselected', 2000);
  };

  if (options.length === 0) {
    return jsx("div", {
      class: styles.visibleOptionsEmpty,
      children: "No static options available"
    });
  }

  return jsxs("div", {
    class: styles.visibleOptionsGroup,
    children: [
      jsxs("div", {
        class: styles.visibleOptionsHeader,
        children: [
          jsx("label", {
            class: styles.label,
            children: "Options to Show"
          }),
          jsxs("div", {
            class: styles.selectActions,
            children: [
              jsx("button", {
                type: "button",
                class: classnames(styles.button, styles.selectAll),
                onClick: selectAll,
                title: "Select all options",
                children: "All"
              }),
              jsx("button", {
                type: "button",
                class: classnames(styles.button, styles.selectNone),
                onClick: selectNone,
                title: "Deselect all options",
                children: "None"
              })
            ]
          })
        ]
      }),
      jsx("div", {
        class: styles.description,
        children: "Select which options to show when the condition evaluates to true"
      }),
      jsx("div", {
        class: styles.checkboxList,
        children: options.map(opt =>
          jsxs("div", {
            key: opt.value,
            class: classnames(styles.checkboxItem, {
              [styles.checked]: visibleOptions.includes(opt.value)
            }),
            children: [
              jsx("input", {
                type: "checkbox",
                id: `${rule.id}-option-${opt.value}`,
                checked: visibleOptions.includes(opt.value),
                onChange: () => toggleOption(opt.value),
                class: styles.checkbox
              }),
              jsx("label", {
                for: `${rule.id}-option-${opt.value}`,
                class: styles.checkboxLabel,
                children: opt.label
              })
            ]
          })
        )
      }),
      jsx("div", {
        class: styles.selectedCount,
        children: `${visibleOptions.length} of ${options.length} options selected`
      })
    ]
  });
}

// ============================================================================
// END CONDITIONAL RULES COMPONENTS
// ============================================================================

// ============================================================================
// FILTER OPTIONS COMPONENTS
// ============================================================================

/**
 * Filter Options Group - Main container for filter rules
 */
function FilterOptionsGroup(props) {
  const { field, editField, id } = props;

  const config = get(field, ['dropdown_config']) || {};

  const rawRules = config.filter_options;
  const filterRules = Array.isArray(rawRules)
    ? rawRules
    : (rawRules && typeof rawRules === 'object' ? Object.values(rawRules) : []);

  const saveConfig = (partial) => {
    const next = { ...config, ...partial };
    if (!Array.isArray(next.filter_options)) next.filter_options = [];
    return editField(field, 'dropdown_config', next);
  };

  let components = resolveComponents(useService, field) || [];

  const formEditor = useService('formEditor', false);
  if (formEditor?.getSchema) {
    const schema = formEditor.getSchema();
    if (Array.isArray(schema?.components)) {
      components = schema.components;
    }
  }

  const form = useService('form', false);
  if (form?.getState) {
    const { schema } = form.getState();
    if (Array.isArray(schema?.components)) {
      components = schema.components;
    }
  }

  const formFieldRegistry = useService('formFieldRegistry', false);
  if (formFieldRegistry?.getAll) {
    try {
      const allFields = formFieldRegistry.getAll();
      components = allFields.map(f => f.field || f);
    } catch (e) {
    }
  }

  if (components.length === 0) {
    components = getFormSchema(field);
  }

  const allDropdowns = components.filter(c =>
    c.type === 'dropdown' &&
    c.key !== field.key &&
    c.dropdown_config?.data_source === 'manual' &&
    c.dropdown_config?.static_values?.length > 0
  );

  const addRule = (e) => {
    e.stopPropagation();

    if (allDropdowns.length === 0) {
      notify.warning('No other manual dropdowns with options available. Add options to other dropdowns first.', 4000);
      return;
    }

    const newRule = {
      id: `rule_${Date.now()}`,
      source_field: '',
      operator: 'equals',
      source_value: '',
      visible_options: []
    };

    saveConfig({ filter_options: [...filterRules, newRule] });
    notify.success('Filter rule added', 2000);
  };

  const removeRule = (ruleId) => {
    saveConfig({ filter_options: filterRules.filter(r => r.id !== ruleId) });
    notify.success('Filter rule removed', 2000);
  };

  const updateRule = (ruleId, updates) => {
    const newRules = filterRules.map(r =>
      r.id === ruleId ? { ...r, ...updates } : r
    );
    saveConfig({ filter_options: newRules });
  };

  return jsxs("div", {
    class: styles.filterOptionsGroup,
    "data-entry-id": id,
    children: [
      jsxs("div", {
        class: styles.filterOptionsHeader,
        children: [
          jsx("span", {
            class: styles.filterOptionsLabel,
            children: "Filter Options"
          }),
          jsx("button", {
            type: "button",
            class: classnames(styles.button, styles.add),
            onClick: addRule,
            title: allDropdowns.length === 0
              ? "No other manual dropdowns with options available"
              : `Add filter rule (${allDropdowns.length} dropdown${allDropdowns.length !== 1 ? 's' : ''} available)`,
            disabled: allDropdowns.length === 0,
            children: "+"
          })
        ]
      }),

      jsx("div", {
        class: styles.debugInfo,
        children: `Found ${components.length} component${components.length !== 1 ? 's' : ''}, ${allDropdowns.length} eligible dropdown${allDropdowns.length !== 1 ? 's' : ''}`
      }),

      jsx("div", {
        class: styles.filterRulesList,
        children: filterRules.length === 0
          ? jsx("div", {
            class: styles.emptyState,
            children: allDropdowns.length === 0
              ? jsxs("div", {
                children: [
                  jsx("div", { children: "No other manual dropdowns available" }),
                  jsx("div", {
                    style: "font-size: 11px; margin-top: 4px;",
                    children: "Other dropdowns must be manual and have static values defined"
                  })
                ]
              })
              : jsxs("div", {
                children: [
                  jsx("div", { children: "No filter rules defined. Click + to add." }),
                  jsx("div", {
                    style: "font-size: 11px; margin-top: 4px;",
                    children: `Available: ${allDropdowns.map(d => d.label || d.key).join(', ')}`
                  })
                ]
              })
          })
          : filterRules.map((rule, index) =>
            jsx(FilterRuleItem, {
              key: rule.id,
              rule: rule,
              ruleIndex: index + 1,
              field: field,
              allDropdowns: allDropdowns,
              onUpdate: (updates) => updateRule(rule.id, updates),
              onRemove: () => removeRule(rule.id)
            })
          )
      }),

      filterRules.length > 0 && jsx("div", {
        class: styles.filterInfo,
        children: "Options will be filtered at runtime based on these rules"
      })
    ]
  });
}

/**
 * Filter Rule Item - Individual filter rule configuration
 */
function FilterRuleItem(props) {
  const { rule, ruleIndex, field, allDropdowns, onUpdate, onRemove } = props;

  const currentDropdownOptions = field.dropdown_config?.static_values || [];

  const sourceField = allDropdowns.find(d => d.key === rule.source_field);
  const sourceFieldOptions = sourceField?.dropdown_config?.static_values || [];

  const operatorOptions = [
    { value: 'equals', label: '= Equals' },
    { value: 'not_equals', label: '≠ Not Equals' },
    { value: 'in', label: '∈ In (any of)' },
    { value: 'not_in', label: '∉ Not In (none of)' }
  ];

  return jsxs("div", {
    class: styles.filterRuleItem,
    children: [
      jsxs("div", {
        class: styles.filterRuleHeader,
        children: [
          jsx("span", {
            class: styles.ruleNumber,
            children: `Rule ${ruleIndex}`
          }),
          jsx("button", {
            type: "button",
            class: classnames(styles.button, styles.remove),
            onClick: onRemove,
            title: "Remove this rule",
            children: "×"
          })
        ]
      }),

      jsx("div", {
        class: styles.filterRuleContent,
        children: [
          jsx(SelectEntry, {
            element: field,
            id: `filter-rule-${rule.id}-source`,
            label: "Source Field",
            description: "The dropdown to check",
            getValue: () => rule.source_field || '',
            setValue: (value) => {
              onUpdate({
                source_field: value,
                source_value: '',
                visible_options: []
              });
            },
            getOptions: () => [
              { value: '', label: '-- Select Field --' },
              ...allDropdowns.map(d => ({
                value: d.key,
                label: d.label || d.key
              }))
            ],
            tooltip: "Select which dropdown to check the value of"
          }),

          rule.source_field && jsx(SelectEntry, {
            element: field,
            id: `filter-rule-${rule.id}-operator`,
            label: "Operator",
            description: "Comparison operator",
            getValue: () => rule.operator || 'equals',
            setValue: (value) => {
              onUpdate({ operator: value });
            },
            getOptions: () => operatorOptions,
            tooltip: "How to compare the values"
          }),

          rule.source_field && jsx(SelectEntry, {
            element: field,
            id: `filter-rule-${rule.id}-value`,
            label: "Source Value",
            description: "Value to match in source field",
            getValue: () => rule.source_value || '',
            setValue: (value) => {
              onUpdate({ source_value: value });
            },
            getOptions: () => {
              if (sourceFieldOptions.length === 0) {
                return [{ value: '', label: '-- No options available --' }];
              }
              return [
                { value: '', label: '-- Select Value --' },
                ...sourceFieldOptions.map(opt => ({
                  value: opt.value,
                  label: opt.label
                }))
              ];
            },
            disabled: !rule.source_field || sourceFieldOptions.length === 0,
            tooltip: "When source field has this value, apply the filter"
          }),

          rule.source_field && rule.source_value && jsx(VisibleOptionsMultiSelect, {
            rule: rule,
            options: currentDropdownOptions,
            onUpdate: onUpdate
          })
        ]
      })
    ]
  });
}

/**
 * Visible Options Multi-Select - Checkbox list for selecting which options to show
 */
function VisibleOptionsMultiSelect(props) {
  const { rule, options, onUpdate } = props;

  const visibleOptions = rule.visible_options || [];

  const toggleOption = (optionValue) => {
    const currentVisible = rule.visible_options || [];
    const newVisible = currentVisible.includes(optionValue)
      ? currentVisible.filter(v => v !== optionValue)
      : [...currentVisible, optionValue];

    onUpdate({ visible_options: newVisible });
  };

  const selectAll = (e) => {
    e.stopPropagation();
    const allValues = options.map(opt => opt.value);
    onUpdate({ visible_options: allValues });
    notify.success('All options selected', 2000);
  };

  const selectNone = (e) => {
    e.stopPropagation();
    onUpdate({ visible_options: [] });
    notify.success('All options deselected', 2000);
  };

  if (options.length === 0) {
    return jsx("div", {
      class: styles.visibleOptionsEmpty,
      children: "No options available in this dropdown"
    });
  }

  return jsxs("div", {
    class: styles.visibleOptionsGroup,
    children: [
      jsxs("div", {
        class: styles.visibleOptionsHeader,
        children: [
          jsx("label", {
            class: styles.label,
            children: "Visible Options"
          }),
          jsxs("div", {
            class: styles.selectActions,
            children: [
              jsx("button", {
                type: "button",
                class: classnames(styles.button, styles.selectAll),
                onClick: selectAll,
                title: "Select all options",
                children: "All"
              }),
              jsx("button", {
                type: "button",
                class: classnames(styles.button, styles.selectNone),
                onClick: selectNone,
                title: "Deselect all options",
                children: "None"
              })
            ]
          })
        ]
      }),
      jsx("div", {
        class: styles.description,
        children: "Select which options to show when the rule matches"
      }),
      jsx("div", {
        class: styles.checkboxList,
        children: options.map(opt =>
          jsxs("div", {
            key: opt.value,
            class: classnames(styles.checkboxItem, {
              [styles.checked]: visibleOptions.includes(opt.value)
            }),
            children: [
              jsx("input", {
                type: "checkbox",
                id: `${rule.id}-option-${opt.value}`,
                checked: visibleOptions.includes(opt.value),
                onChange: () => toggleOption(opt.value),
                class: styles.checkbox
              }),
              jsx("label", {
                for: `${rule.id}-option-${opt.value}`,
                class: styles.checkboxLabel,
                children: opt.label
              })
            ]
          })
        )
      }),
      jsx("div", {
        class: styles.selectedCount,
        children: `${visibleOptions.length} of ${options.length} options selected`
      })
    ]
  });
}

// ============================================================================
// END FILTER OPTIONS COMPONENTS
// ============================================================================

// Entry components
function IsMultiEntry(props) {
  const { field, getValue, setValue, id } = props;

  return CheckboxEntry({
    element: field,
    getValue,
    id,
    label: 'Is Multi-Select',
    setValue,
    tooltip: 'When enabled, users can select multiple options'
  });
}

function DataSourceEntry(props) {
  const { field, getValue, setValue, id } = props;

  const getOptions = () => [
    { value: 'manual', label: 'Manual' },
    { value: 'api_options', label: 'API Options' },
    { value: 'predefined_apis', label: 'Predefined APIs' },
    { value: 'binding_value', label: 'Binding value' }
  ];

  return SelectEntry({
    element: field,
    getValue,
    id,
    label: 'Data Source',
    description: 'Choose how dropdown options are provided',
    getOptions,
    setValue,
    tooltip: 'Manual: Enter options manually. API Options: Load from custom API. Predefined APIs: Select from available API schemas. Binding value: Use options from the Binding expression (Form Logics).'
  });
}

function BindingValueHintEntry(props) {
  const { field, id } = props;
  const binding = get(field, ['feelExpression'], '');
  const hasBinding = !!(binding && String(binding).trim());

  return jsxs("div", {
    class: styles.filterOptionsGroup,
    "data-entry-id": id,
    children: [
      jsx("div", {
        class: styles.filterOptionsHeader,
        children: jsx("span", {
          class: styles.filterOptionsLabel,
          children: "Binding source"
        })
      }),
      jsx("div", {
        class: hasBinding ? styles.filterInfo : styles.emptyState,
        children: hasBinding
          ? `Options are built from Binding: ${binding}`
          : "Set Binding under Form Logics (e.g. =groups). Selected values from that field become this dropdown's options."
      })
    ]
  });
}

function PlaceholderEntry(props) {
  const { field, getValue, setValue, id } = props;
  const debounce = (fn) => fn;

  return TextFieldEntry({
    debounce,
    element: field,
    getValue,
    id,
    label: 'Placeholder Text',
    description: 'Text shown when no option is selected',
    setValue,
    tooltip: 'Placeholder text for the dropdown'
  });
}

function AllowEmptyEntry(props) {
  const { field, getValue, setValue, id } = props;

  return CheckboxEntry({
    element: field,
    getValue,
    id,
    label: 'Allow Empty Selection',
    setValue,
    tooltip: 'Enable to allow empty selection'
  });
}

function IsSearchableEntry(props) {
  const { field, getValue, setValue, id } = props;

  return CheckboxEntry({
    element: field,
    getValue,
    id,
    label: 'Searchable',
    setValue,
    tooltip: 'Enable search functionality for dropdown options'
  });
}

function IsMegaDropdownEntry(props) {
  const { field, getValue, setValue, id } = props;

  return CheckboxEntry({
    element: field,
    getValue,
    id,
    label: 'Mega Dropdown',
    setValue,
    tooltip: 'Enable mega dropdown mode for better handling of large option lists'
  });
}

function FieldIdEntry(props) {
  const { field, getValue, setValue, id, validate } = props;
  const debounce = (fn) => fn;

  return TextFieldEntry({
    debounce,
    element: field,
    getValue,
    id,
    label: 'Field ID',
    description: 'ID of the field containing dropdown options data (required)',
    setValue,
    validate,
    tooltip: 'Numeric ID of the field'
  });
}

function FormIdEntry(props) {
  const { field, getValue, setValue, id, validate } = props;
  const debounce = (fn) => fn;

  return TextFieldEntry({
    debounce,
    element: field,
    getValue,
    id,
    label: 'Form ID',
    description: 'ID of the form containing the field (optional, for cascade operations)',
    setValue,
    validate,
    tooltip: 'Numeric ID of the form'
  });
}

function SourceFieldEntry(props) {
  const { field, getValue, setValue, id, eventBus } = props;

  const debounce = useService('debounce', false) ?? ((fn) => fn);
  const variables = useVariables()?.map((name) => ({ name })) ?? [];

  return FeelEntry({
    debounce,
    element: field,
    eventBus,
    feel: 'optional',
    getValue,
    id,
    label: 'Source Field Key',
    description: 'Key of the field this dropdown depends on (for cascading dropdowns)',
    tooltip: 'Field key that triggers this dropdown to update (e.g., "dropdown_country"). Use fx for FEEL expressions.',
    inline: true,
    setValue,
    variables
  });
}

// Hierarchical API List Entry Component
function HierarchicalApiListEntry(props) {
  const { field, getValue, setValue, id, validate } = props;

  const [categoryList, setCategoryList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchCategoryList = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = await formsClient.get(`api/v1/hierarchical-data/categories?active_only=true&page=1&limit=100`);

        const options = response?.data?.data?.map(category => ({
          value: category.id,
          label: `${category.display_name} (Level ${category.level})${category.parent_id ? ' - Child' : ' - Root'}`
        }));

        setCategoryList(options);

      } catch (err) {
        setError(err.message);
        notify.error(`Failed to load API list: ${err.message}`, 5000);
        setCategoryList([]);
      } finally {
        setLoading(false);
      }
    };

    fetchCategoryList();
  }, []);

  const getOptions = () => {
    if (loading) return [];
    if (error) return [{ value: '', label: 'Error loading APIs' }];
    return [
      { value: '', label: '-- Select API List --' },
      ...categoryList
    ];
  };

  return SearchableSelect({
    element: field,
    getValue,
    id,
    label: 'API List',
    description: 'Select hierarchical category/API to use for dropdown options',
    getOptions,
    setValue,
    validate,
    loading,
    placeholder: "Search API lists...",  // Added
    tooltip: 'Select the hierarchical category that will provide dropdown options'
  });
}

// Hierarchical Parent Field Entry Component with FEEL Expression
function HierarchicalParentFieldEntry(props) {
  const { field, getValue, setValue, id, eventBus } = props;

  const debounce = useService('debounce', false) ?? ((fn) => fn);
  const variables = useVariables()?.map((name) => ({ name })) ?? [];

  return FeelEntry({
    debounce,
    element: field,
    eventBus,
    feel: 'optional',
    getValue,
    id,
    label: 'Parent Field Key',
    description: 'Key of the parent field this dropdown depends on (for hierarchical cascading)',
    tooltip: 'Field key of the parent dropdown (e.g., "dropdown_region" if this is a province dropdown). Use fx for FEEL expressions.',
    inline: true,
    setValue,
    variables
  });
}

// Predefined API Entry Component with API fetching
function PredefinedApiEntry(props) {
  const { field, getValue, setValue, id, validate, editField } = props;

  const [apiList, setApiList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchApiList = async () => {
      setLoading(true);
      setError(null);

      try {
        const data = await formsClient.get(`api/v1/api-connectivities/`);
        
        const apiList = Array.isArray(data?.data) ? data.data : (data.results || []);

        const options = apiList.map(api => ({
          value: api.id.toString(),
          label: api.name,
          apiData: api
        }));

        setApiList(options);

      } catch (err) {
        setError(err.message);
        notify.error(`Failed to load API list: ${err.message}`, 5000);
        setApiList([]);
      } finally {
        setLoading(false);
      }
    };

    fetchApiList();
  }, []);

  const handleSetValue = (selectedId) => {
    const selectedOption = apiList.find(opt => opt.value === selectedId);

    if (selectedOption && selectedOption.apiData) {
      const currentConfig = get(field, ['dropdown_config']) || {};
      const newConfig = {
        ...currentConfig,
        predefined_api_id: selectedId,
        predefined_api_details: selectedOption.apiData,
        predefined_filter_key: ''
      };

      editField(field, 'dropdown_config', newConfig);
      notify.success(`Selected: ${selectedOption.label}`, 2000);
    } else {
      setValue(selectedId);
    }
  };

  const getOptions = () => {
    if (loading) return [];
    if (error) return [{ value: '', label: 'Error loading APIs' }];
    return [
      { value: '', label: '-- Select API --' },
      ...apiList
    ];
  };

  return SearchableSelect({
    element: field,
    getValue,
    id,
    label: 'Select Predefined API',
    description: 'Choose from available API schemas',
    getOptions,
    setValue: handleSetValue,
    validate,
    loading,
    placeholder: "Search predefined APIs...",  // Added
    tooltip: 'Select the API schema to use for dropdown options'
  });
}
// Predefined Parent Field Entry Component with FEEL Expression
function PredefinedParentFieldEntry(props) {
  const { field, getValue, setValue, id, eventBus } = props;

  const debounce = useService('debounce', false) ?? ((fn) => fn);
  const variables = useVariables()?.map((name) => ({ name })) ?? [];

  return FeelEntry({
    debounce,
    element: field,
    eventBus,
    feel: 'optional',
    getValue,
    id,
    label: 'Parent Field Key',
    description: 'Key of the parent field this dropdown depends on (for cascading)',
    tooltip: 'Field key of the parent dropdown (e.g., "dropdown_category"). Use fx for FEEL expressions.',
    inline: true,
    setValue,
    variables
  });
}

function PredefinedFilterKeyEntry(props) {
  const { field, getValue, setValue, id } = props;

  const config = get(field, ['dropdown_config']) || {};
  const apiDetails = config.predefined_api_details;

  const [filterOptions, setFilterOptions] = useState([]);

  useEffect(() => {
    if (!apiDetails) {
      setFilterOptions([]);
      return;
    }

    let options = [];

    if (apiDetails.filter_fields && apiDetails.filter_fields.trim()) {
      const fields = apiDetails.filter_fields.split(',').map(f => f.trim()).filter(f => f);
      options = fields.map(field => ({
        value: field,
        label: field
      }));
    } else if (apiDetails.label) {
      options = [{
        value: apiDetails.label,
        label: apiDetails.label
      }];
    }

    setFilterOptions(options);

    if (options.length > 0) {
      // notify.success(`Loaded ${options.length} filter field(s) from API schema`, 3000);
    } else {
      notify.info('No filter fields defined for this API', 3000);
    }
  }, [apiDetails]);

  const getOptions = () => {
    if (!apiDetails) {
      return [{ value: '', label: 'Select an API first' }];
    }
    if (filterOptions.length === 0) {
      return [{ value: '', label: 'No filter fields available' }];
    }
    return [
      { value: '', label: '-- Select Filter Field --' },
      ...filterOptions
    ];
  };

  return SearchableSelect({
    element: field,
    getValue,
    id,
    label: 'Filter Key',
    description: 'Select which field to use for filtering (from API schema)',
    getOptions,
    setValue,
    disabled: !apiDetails,
    placeholder: "Search filter fields...",  // Added
    tooltip: 'The field key that will be used to filter results from the API'
  });
}

export default DropdownPropertiesProvider;