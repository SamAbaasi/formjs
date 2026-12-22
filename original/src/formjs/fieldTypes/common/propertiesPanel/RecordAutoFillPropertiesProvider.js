// /formjs/fieldTypes/common/propertiesPanel/RecordAutoFillPropertiesProvider.js

import { jsx, jsxs } from 'preact/jsx-runtime';
import { get } from 'min-dash';
import { useState, useEffect, useRef } from 'preact/hooks';
import { useService } from '@bpmn-io/form-js';
import { FeelEntry } from '@/formjs/propertiesPanel';
import classnames from 'classnames';

// Import styles (reuse dropdown styles)
import styles from '@/formjs/fieldTypes/dropdown/propertiesPanel/DropdownPropertiesProvider.module.scss';
import { deploymentClient } from '../../../../utils/api.ts';
import { getFeelVariables } from '../../../extention/feelContextVariables';

// Notification helper
const notify = {
  success: (message, duration = 3000) => showNotification(message, 'success', duration),
  error: (message, duration = 5000) => showNotification(message, 'error', duration),
  warning: (message, duration = 4000) => showNotification(message, 'warning', duration),
  info: (message, duration = 3000) => showNotification(message, 'info', duration)
};

function showNotification(message, type = 'info', duration = 3000) {
  const notification = document.createElement('div');
  notification.className = `notification ${type}`;
  notification.textContent = message;
  
  const existingNotifications = document.querySelectorAll('.notification');
  if (existingNotifications.length > 0) {
    notification.style.top = `${20 + (80 * existingNotifications.length)}px`;
  }
  
  document.body.appendChild(notification);
  
  const removeTimer = setTimeout(() => {
    if (notification.parentNode) {
      notification.classList.add('notification-exit');
      setTimeout(() => {
        if (notification.parentNode) {
          notification.parentNode.removeChild(notification);
        }
      }, 300);
    }
  }, duration);
  
  notification.addEventListener('click', () => {
    clearTimeout(removeTimer);
    if (notification.parentNode) {
      notification.parentNode.removeChild(notification);
    }
  });
  
  return notification;
}

// Helper function for field IDs
function prefixId(id) {
  return `bio-properties-panel-${id}`;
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
    placeholder = "Search..."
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
    class: styles.entry,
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
            class: classnames(styles.input, styles.select),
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
      description && jsx("div", {
        class: styles.description,
        children: description
      })
    ]
  });
}
/**
 * Select Entry Component
 */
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

/**
 * Record Auto Fill Properties Provider
 * Adds Record Auto Fill configuration to the Form Logics group for all field types
 */
export class RecordAutoFillPropertiesProvider {
  constructor(propertiesPanel, eventBus, injector) {
    this._propertiesPanel = propertiesPanel;
    this._eventBus = eventBus;
    this._injector = injector;

    // Register with high priority
    propertiesPanel.registerProvider(this, 1000);
  }

  getGroups(element, editField) {
    return (groups) => {
      // Define all supported field types
      const SUPPORTED_TYPES = [
        'textfield', 'textarea', 'number', 'select',
        'radio', 'checkbox', 'checklist', 'taglist',
        'datetime', 'date', 'time', 'dropdown', 'datagrid', 
        'button', 'gridfield', 'fileupload', 'newImageView'
      ];

      // Only add to supported field types (not to form itself or unsupported types)
      if (!SUPPORTED_TYPES.includes(element.type)) {
        return groups;
      }

      // Find or create the "Form Logics" group
      let formLogicsGroup = groups.find(g => g.id === 'form-logics');
      
      if (!formLogicsGroup) {
        formLogicsGroup = {
          id: 'form-logics',
          label: 'Form Logics',
          entries: []
        };
        // Insert after general group or at the beginning
        const generalIndex = groups.findIndex(g => g.id === 'general');
        const insertIndex = generalIndex >= 0 ? generalIndex + 1 : 0;
        groups.splice(insertIndex, 0, formLogicsGroup);
      }

      // Ensure entries array exists
      if (!formLogicsGroup.entries) {
        formLogicsGroup.entries = [];
      }

      // Add record auto-fill configuration entries
      const recordAutoFillEntries = createRecordAutoFillEntries(
        element, 
        editField, 
        this._eventBus,
        this._injector
      );

      // Add to entries
      formLogicsGroup.entries.push(...recordAutoFillEntries);
      return groups;
    };
  }
}

RecordAutoFillPropertiesProvider.$inject = [
  'propertiesPanel',
  'eventBus',
  'injector'
];

/**
 * Create record auto-fill configuration entries
 */
function createRecordAutoFillEntries(field, editField, eventBus, injector) {
  // ✅ Generate unique field identifier
  const fieldId = field.id || field.key || 'unknown';

  const onChange = (key) => {
    return (value) => {
      const currentConfig = get(field, ['recordAutoFillLogic']) || {};

      const newConfig = {
        ...currentConfig,
        [key]: value
      };

      // Reset dependent fields when behavior changes
      if (key === 'behavior') {
        if (value === 'current_record') {
          delete newConfig.recordFieldKey;
          delete newConfig.recordType;
          delete newConfig.recordTypeDetails;
          delete newConfig.recordPhase;
          delete newConfig.recordPhaseDetails;
          delete newConfig.fieldName;
          delete newConfig.populateOptions;
          delete newConfig.condition;
        } else if (value === 'another_record') {
          delete newConfig.currentRecordFieldName;
        } else {
          // If cleared, reset everything
          delete newConfig.currentRecordFieldName;
          delete newConfig.recordFieldKey;
          delete newConfig.recordType;
          delete newConfig.recordTypeDetails;
          delete newConfig.recordPhase;
          delete newConfig.recordPhaseDetails;
          delete newConfig.fieldName;
          delete newConfig.populateOptions;
          delete newConfig.condition;
        }
      }

      // Reset dependent fields when record type changes
      if (key === 'recordType') {
        newConfig.recordPhase = '';
        newConfig.recordPhaseDetails = null;
        newConfig.fieldName = '';
      }

      // Reset field name when record phase changes
      if (key === 'recordPhase') {
        newConfig.fieldName = '';
      }

      return editField(field, 'recordAutoFillLogic', newConfig);
    };
  };

  const getValue = (key) => {
    return (element) => {
      const config = get(element || field, ['recordAutoFillLogic']) || {};
      return config[key] || '';
    };
  };

  // ✅ Special getValue for boolean
  const getBooleanValue = (key) => {
    return (element) => {
      const config = get(element || field, ['recordAutoFillLogic']) || {};
      return config[key] || false;
    };
  };

  const entries = [
    {
      id: `record-autofill-section-header-${fieldId}`,  // ✅ Unique per field!
      component: RecordAutoFillSectionHeader,
      field,
      isEdited: () => {
        const config = get(field, ['recordAutoFillLogic']) || {};
        return !!config.behavior;
      }
    },
    {
      id: `record-autofill-behavior-${fieldId}`,  // ✅ Unique per field!
      component: RecordAutoFillBehaviorEntry,
      getValue: getValue('behavior'),
      setValue: onChange('behavior'),
      field,
      isEdited: () => {
        const config = get(field, ['recordAutoFillLogic']) || {};
        return !!config.behavior;
      }
    },
    {
      id: `record-autofill-condition-${fieldId}`,  // ✅ Unique per field!
      component: RecordAutoFillConditionEntry,
      getValue: getValue('condition'),
      setValue: onChange('condition'),
      field,
      eventBus,
      injector,
      isEdited: () => {
        const config = get(field, ['recordAutoFillLogic']) || {};
        return !!config.condition;
      }
    },
    {
      id: `record-autofill-current-field-${fieldId}`,  // ✅ Unique per field!
      component: RecordAutoFillCurrentFieldEntry,
      getValue: getValue('currentRecordFieldName'),
      setValue: onChange('currentRecordFieldName'),
      field,
      eventBus,
      injector,
      isEdited: () => {
        const config = get(field, ['recordAutoFillLogic']) || {};
        return !!config.currentRecordFieldName;
      }
    },
    {
      id: `record-autofill-record-field-key-${fieldId}`,  // ✅ Unique per field!
      component: RecordAutoFillRecordFieldKeyEntry,
      getValue: getValue('recordFieldKey'),
      setValue: onChange('recordFieldKey'),
      field,
      eventBus,
      injector,
      isEdited: () => {
        const config = get(field, ['recordAutoFillLogic']) || {};
        return !!config.recordFieldKey;
      }
    },
    {
      id: `record-autofill-record-type-${fieldId}`,  // ✅ Unique per field!
      component: RecordAutoFillRecordTypeEntry,
      getValue: getValue('recordType'),
      setValue: onChange('recordType'),
      field,
      editField,
      isEdited: () => {
        const config = get(field, ['recordAutoFillLogic']) || {};
        return !!config.recordType;
      }
    },
    {
      id: `record-autofill-record-phase-${fieldId}`,  // ✅ Unique per field!
      component: RecordAutoFillRecordPhaseEntry,
      getValue: getValue('recordPhase'),
      setValue: onChange('recordPhase'),
      field,
      editField,
      isEdited: () => {
        const config = get(field, ['recordAutoFillLogic']) || {};
        return !!config.recordPhase;
      }
    },
    {
      id: `record-autofill-field-name-${fieldId}`,  // ✅ Unique per field!
      component: RecordAutoFillFieldNameEntry,
      getValue: getValue('fieldName'),
      setValue: onChange('fieldName'),
      field,
      isEdited: () => {
        const config = get(field, ['recordAutoFillLogic']) || {};
        return !!config.fieldName;
      }
    },
    {
      id: `record-autofill-populate-options-${fieldId}`,  // ✅ Unique per field!
      component: RecordAutoFillPopulateOptionsEntry,
      getValue: getBooleanValue('populateOptions'),
      setValue: onChange('populateOptions'),
      field,
      isEdited: () => {
        const config = get(field, ['recordAutoFillLogic']) || {};
        return !!config.populateOptions;
      }
    }
  ];

  return entries;
}

/**
 * ✅ Condition Entry (FEEL)
 */
function RecordAutoFillConditionEntry(props) {
  const { field, getValue, setValue, id, eventBus, injector } = props;
  
  const config = get(field, ['recordAutoFillLogic']) || {};
  const behavior = config.behavior;

  // Only show if a behavior is selected
  if (!behavior) {
    return null;
  }

  const debounce = useService('debounceInput', false, { optional: true }) ?? ((fn) => fn);
  
  let variables = [];
  try {
    const variablesService = useService('variables', false, { optional: true });
    variables = getFeelVariables(variablesService);
  } catch (err) {
    console.warn('[RecordAutoFillConditionEntry] Could not load variables:', err);
  }

  return FeelEntry({
    debounce,
    element: field,
    eventBus,
    feel: 'required',
    getValue,
    id,
    label: 'Condition (If)',
    description: 'FEEL expression to control when auto-fill executes (e.g., =status = "active")',
    tooltip: 'Enter a FEEL expression that returns true/false. Auto-fill only executes when true.',
    inline: true,
    setValue,
    variables
  });
}

/**
 * Section Header - Only shows when there's configuration
 */
function RecordAutoFillSectionHeader(props) {
  const { field } = props;
  const config = get(field, ['recordAutoFillLogic']) || {};
  
  // Only show header if there's a behavior selected
  if (!config.behavior) {
    return null;
  }

  return jsxs("div", {
    class: styles.conditionalRulesGroup,
    style: "margin-top: 16px; padding: 12px; background: var(--ui-color-warning-bg); border: 1px solid #ffe0b2;",
    children: [
      jsx("div", {
        class: styles.conditionalRulesLabel,
        style: "font-weight: 600; font-size: 14px; color: #f57c00; margin-bottom: 4px;",
        children: "Record Auto Fill"
      }),
      jsx("div", {
        class: styles.conditionalInfo,
        style: "color: var(--ui-color-text-secondary);",
        children: "Auto-populate this field from record data"
      })
    ]
  });
}

/**
 * Behavior Selection Entry
 */
function RecordAutoFillBehaviorEntry(props) {
  const { field, getValue, setValue, id } = props;

  const getOptions = () => {
    return [
      { value: '', label: '-- None --' },
      { value: 'current_record', label: 'Current Record' },
      { value: 'another_record', label: 'Another Record' }
    ];
  };

  return SelectEntry({
    element: field,
    getValue,
    id,
    label: 'Record Auto Fill',
    description: 'Auto-fill from record data',
    getOptions,
    setValue,
    tooltip: 'Select how to auto-fill this field from record data'
  });
}

/**
 * Current Record Field Name Entry (FEEL)
 */
function RecordAutoFillCurrentFieldEntry(props) {
  const { field, getValue, setValue, id, eventBus, injector } = props;
  
  const config = get(field, ['recordAutoFillLogic']) || {};
  const behavior = config.behavior;

  // Only show if behavior is 'current_record'
  if (behavior !== 'current_record') {
    return null;
  }

  const debounce = useService('debounceInput', false, { optional: true }) ?? ((fn) => fn);
  
  let variables = [];
  try {
    const variablesService = useService('variables', false, { optional: true });
    variables = getFeelVariables(variablesService);
  } catch (err) {
    console.warn('[RecordAutoFillCurrentFieldEntry] Could not load variables:', err);
  }

  return FeelEntry({
    debounce,
    element: field,
    eventBus,
    feel: 'required',
    getValue,
    id,
    label: 'Field Name',
    description: 'FEEL expression for field name (e.g., =fieldName)',
    tooltip: 'Enter a FEEL expression to reference a field in the current record',
    inline: true,
    setValue,
    variables
  });
}

/**
 * Record Field Key Entry (FEEL)
 */
function RecordAutoFillRecordFieldKeyEntry(props) {
  const { field, getValue, setValue, id, eventBus, injector } = props;
  
  const config = get(field, ['recordAutoFillLogic']) || {};
  const behavior = config.behavior;

  // Only show if behavior is 'another_record'
  if (behavior !== 'another_record') {
    return null;
  }

  const debounce = useService('debounceInput', false, { optional: true }) ?? ((fn) => fn);
  
  let variables = [];
  try {
    const variablesService = useService('variables', false, { optional: true });
    variables = getFeelVariables(variablesService);
  } catch (err) {
    console.warn('[RecordAutoFillRecordFieldKeyEntry] Could not load variables:', err);
  }

  return FeelEntry({
    debounce,
    element: field,
    eventBus,
    feel: 'required',
    getValue,
    id,
    label: 'Record Variable',
    description: 'Field variable of record dropdown (e.g., =record)',
    tooltip: 'Enter the key of the dropdown field that contains the record selection',
    inline: true,
    setValue,
    variables
  });
}

/**
 * Record Type Entry
 */
function RecordAutoFillRecordTypeEntry(props) {
  const { field, getValue, setValue, id, editField } = props;
  
  const config = get(field, ['recordAutoFillLogic']) || {};
  const behavior = config.behavior;

  // Only show if behavior is 'another_record'
  if (behavior !== 'another_record') {
    return null;
  }
  
  const [recordTypes, setRecordTypes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchRecordTypes = async () => {
      setLoading(true);
      setError(null);
      
      try {
        // Use permissioned types API (same query grants as Record Query pickers)
        const response = await deploymentClient.get('/camunda/records/types/latest', {
          params: {
            limit: 100,
            offset: 0,
            sort_by: 'name',
            sort_order: 'asc',
            latest_active_startable_only: true,
            context: 'query',
          }
        });
        
        const definitions = response.data?.items || [];
        
        const options = definitions.map(def => ({
          value: def.record_type_id,
          label: def.name || def.key,
          processData: def
        }));
        
        setRecordTypes(options);
        
      } catch (err) {
        setError(err.message);
        notify.error(`Failed to load record types: ${err.message}`, 5000);
        setRecordTypes([]);
      } finally {
        setLoading(false);
      }
    };

    fetchRecordTypes();
  }, []);

  const handleSetValue = (selectedId) => {
    const selectedOption = recordTypes.find(opt => opt.value === selectedId);
    
    if (selectedOption && selectedOption.processData) {
      const currentConfig = get(field, ['recordAutoFillLogic']) || {};
      const newConfig = {
        ...currentConfig,
        recordType: selectedId,
        recordTypeDetails: selectedOption.processData,
        // Reset dependent fields
        recordPhase: '',
        recordPhaseDetails: null,
        fieldName: ''
      };
      
      editField(field, 'recordAutoFillLogic', newConfig);
      
      notify.success(`Selected: ${selectedOption.label}`, 2000);
    } else {
      setValue(selectedId);
    }
  };

  const getOptions = () => {
    if (loading) return [];
    if (error) return [{ value: '', label: 'Error loading record types' }];
    return [
      { value: '', label: '-- Select Record Type --' },
      ...recordTypes
    ];
  };

  return SearchableSelect({  // Changed from SelectEntry
    element: field,
    getValue,
    id,
    label: 'Record Type',
    description: 'Process definition to use',
    getOptions,
    setValue: handleSetValue,
    loading,
    placeholder: "Search record types...",  // Added
    tooltip: 'Select the record type/process definition'
  });
}

/**
 * Record Phase Entry - ✅ UPDATED for new API
 */
function RecordAutoFillRecordPhaseEntry(props) {
  const { field, getValue, setValue, id, editField } = props;
  
  const config = get(field, ['recordAutoFillLogic']) || {};
  const behavior = config.behavior;
  const recordType = config.recordType;

  // Only show if behavior is 'another_record' and record type is selected
  if (behavior !== 'another_record' || !recordType) {
    return null;
  }
  
  const [phases, setPhases] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!recordType) {
      setPhases([]);
      return;
    }

    const fetchPhases = async () => {
      setLoading(true);
      setError(null);
      
      try {
        // ✅ NEW: Use new phases endpoint
        // No trailing slash: the route is /phases; a /phases/ → /phases
        // redirect drops the request headers.
        const response = await deploymentClient.get(
          `/camunda/records/types/${encodeURIComponent(recordType)}/phases`,
          {
            params: {
              exclude_form_content: true
            }
          }
        );
        
        // ✅ NEW: Extract phases from new response structure
        const phases = response.data?.phases || [];
        
        // ✅ NEW: Map using new field names
        const options = phases.map(phase => ({
          value: phase.activity_id,                    // ✅ activity_id instead of id
          label: phase.activity_name || phase.activity_id,  // ✅ activity_name instead of name
          activityData: {
            id: phase.activity_id,
            name: phase.activity_name,
            type: phase.activity_type,
            form_key: phase.form_key,
            form_content: phase.form_content
          }
        }));
        
        setPhases(options);
        
      } catch (err) {
        setError(err.message);
        notify.error(`Failed to load record phases: ${err.message}`, 5000);
        setPhases([]);
      } finally {
        setLoading(false);
      }
    };

    fetchPhases();
  }, [recordType]);

  const handleSetValue = (selectedId) => {
    const selectedOption = phases.find(opt => opt.value === selectedId);
    
    if (selectedOption && selectedOption.activityData) {
      const currentConfig = get(field, ['recordAutoFillLogic']) || {};
      const newConfig = {
        ...currentConfig,
        recordPhase: selectedId,
        recordPhaseDetails: selectedOption.activityData,
        // Reset dependent field
        fieldName: ''
      };
      
      editField(field, 'recordAutoFillLogic', newConfig);
      
      notify.success(`Selected: ${selectedOption.label}`, 2000);
    } else {
      setValue(selectedId);
    }
  };

  const getOptions = () => {
    if (loading) return [];
    if (error) return [{ value: '', label: 'Error loading phases' }];
    if (phases.length === 0) return [{ value: '', label: 'No phases available' }];
    return [
      { value: '', label: '-- Select Phase --' },
      ...phases
    ];
  };

  return SearchableSelect({
    element: field,
    getValue,
    id,
    label: 'Record Phase',
    description: 'Activity to pull data from',
    getOptions,
    setValue: handleSetValue,
    loading,
    placeholder: "Search phases...",
    tooltip: 'Select the phase/activity'
  });
}
/**
 * Field Name Entry - ✅ UPDATED to use search-options API
 */
function RecordAutoFillFieldNameEntry(props) {
  const { field, getValue, setValue, id } = props;
  
  const config = get(field, ['recordAutoFillLogic']) || {};
  const behavior = config.behavior;
  const recordType = config.recordType;  // ✅ Use recordType instead of recordPhase
  const recordPhase = config.recordPhase;

  // Only show if behavior is 'another_record' and record type is selected
  if (behavior !== 'another_record' || !recordType) {
    return null;
  }
  
  const [fieldOptions, setFieldOptions] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!recordType || !recordPhase) {
      setFieldOptions([]);
      return;
    }

    const fetchFormFields = async () => {
      setLoading(true);
      
      try {
        // ✅ NEW: Use search-options API
        const response = await deploymentClient.get(
          `/camunda/records/types/${encodeURIComponent(recordType)}/search-options`
        );
        
        // ✅ Find the selected activity in the activities array
        const activities = response.data?.activities || [];
        const selectedActivity = activities.find(act => act.id === recordPhase);
        
        if (!selectedActivity) {
          notify.warning(`Activity "${recordPhase}" not found in search options`, 3000);
          setFieldOptions([]);
          return;
        }
        
        // ✅ Extract form_fields from the selected activity
        const formFields = selectedActivity.form_fields || [];
        
        const options = formFields.map(field => ({
          value: field.key,
          label: field.label || field.key
        }));
        
        setFieldOptions(options);
        
      } catch (err) {
        console.error('Failed to fetch form fields:', err);
        notify.error(`Failed to load form fields: ${err.message}`, 5000);
        setFieldOptions([]);
      } finally {
        setLoading(false);
      }
    };

    fetchFormFields();
    
  }, [recordType, recordPhase]);  // ✅ Depend on both recordType and recordPhase

  const getOptions = () => {
    if (loading) return [{ value: '', label: 'Loading fields...' }];
    if (fieldOptions.length === 0) {
      return [{ value: '', label: 'No fields available' }];
    }
    return [
      { value: '', label: '-- Select Field --' },
      ...fieldOptions
    ];
  };

  return SearchableSelect({
    element: field,
    getValue,
    id,
    label: 'Field Name',
    description: 'Variable to use for auto-fill',
    getOptions,
    setValue,
    loading,
    placeholder: "Search fields...",
    tooltip: 'The field variable to populate this field with'
  });
}

/**
 * ✅ Populate Options Checkbox Entry (supports dropdown, checklist, AND radio)
 */
function RecordAutoFillPopulateOptionsEntry(props) {
  const { field, getValue, setValue, id } = props;
  
  const config = get(field, ['recordAutoFillLogic']) || {};
  const behavior = config.behavior;

  // ✅ Show for dropdown, checklist, and radio
  const supportedTypes = ['dropdown', 'checklist', 'radio'];
  if (behavior !== 'another_record' || !supportedTypes.includes(field.type)) {
    return null;
  }

  const value = getValue(field);

  // Different descriptions based on field type
  let description;
  switch (field.type) {
    case 'dropdown':
      description = "Use fetched values as dropdown options instead of selecting them";
      break;
    case 'checklist':
      description = "Use fetched values as checklist options instead of pre-selecting them";
      break;
    case 'radio':
      description = "Use fetched values as radio options instead of pre-selecting one";
      break;
    default:
      description = "Use fetched values as options";
  }

  return jsxs("div", {
    class: styles.entry,
    "data-entry-id": id,
    children: [
      jsx("label", {
        for: prefixId(id),
        class: styles.label,
        style: "display: flex; align-items: center; gap: 8px; cursor: pointer;",
        children: [
          jsx("input", {
            id: prefixId(id),
            type: "checkbox",
            checked: value,
            onChange: (e) => setValue(e.target.checked),
            style: "margin: 0; cursor: pointer;"
          }),
          jsx("span", {
            children: "Populate Options"
          })
        ]
      }),
      jsx("div", {
        class: styles.description,
        children: description
      })
    ]
  });
}

export default RecordAutoFillPropertiesProvider;