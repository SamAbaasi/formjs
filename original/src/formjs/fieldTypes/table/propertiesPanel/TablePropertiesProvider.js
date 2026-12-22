// TablePropertiesProvider.js - Table configuration with all dropdown features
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
import { ColumnsGroup, StaticRowsGroup, ApiHeaderMappingsGroup, ManualTableFilterRulesGroup } from './TablePropertiesComponents.jsx';
import styles from './TablePropertiesProvider.module.scss';
import ExcelJS from 'exceljs';
import { formsClient } from '../../../../utils/api.ts';

// Utility functions
function arrayAdd(array, index, item) {
  return [...array.slice(0, index), item, ...array.slice(index)];
}

function without(array, item) {
  return array.filter(i => i !== item);
}

function getIndexedEntry(index, existingRows) {
  let label = `Row ${index}`;
  let id = `row_${index}`;

  while (existingRows.some(r => r.id === id)) {
    index++;
    id = `row_${index}`;
    label = `Row ${index}`;
  }

  return { id, label, data: {} };
}

// Notification system
function showNotification(message, type = 'info', duration = 3000) {
  const notification = document.createElement('div');
  notification.className = `notification ${type}`;
  notification.textContent = message;

  const existingNotifications = document.querySelectorAll('.notification');
  if (existingNotifications.length > 0) {
    notification.style.setProperty('--notification-index', existingNotifications.length + 1);
    notification.style.top = `${20 + (80 * existingNotifications.length)}px`;

    if (window.innerWidth <= 640) {
      notification.style.top = `${10 + (70 * existingNotifications.length)}px`;
    }
  }

  document.body.appendChild(notification);

  const removeTimer = setTimeout(() => {
    removeNotification(notification);
  }, duration);

  notification.addEventListener('click', () => {
    clearTimeout(removeTimer);
    removeNotification(notification);
  });

  return notification;
}

function removeNotification(notification) {
  if (!notification || !notification.parentNode) return;
  notification.classList.add('notification-exit');

  setTimeout(() => {
    if (notification.parentNode) {
      notification.parentNode.removeChild(notification);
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

const notify = {
  info: (message, duration) => showNotification(message, 'info', duration),
  success: (message, duration) => showNotification(message, 'success', duration),
  warning: (message, duration) => showNotification(message, 'warning', duration),
  error: (message, duration) => showNotification(message, 'error', duration)
};

// Basic form components
function prefixId(id) {
  return `bio-properties-panel-${id}`;
}

function resolveComponents(useService, field) {
  const formEditor = useService('formEditor', false);
  if (formEditor?.getSchema) {
    const schema = formEditor.getSchema();
    if (Array.isArray(schema?.components)) {
      return schema.components;
    }
  }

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

  const formFieldRegistry = useService('formFieldRegistry', false);
  if (formFieldRegistry?.getAll) {
    try {
      const all = formFieldRegistry.getAll();
      const comps = all.map(f => f.field || f._config || f).filter(Boolean);
      return comps;
    } catch (e) {
      console.error('Error resolving components:', e);
    }
  }

  return [];
}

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

/**
 * Properties provider for table configuration
 */
export class TablePropertiesProvider {
  constructor(propertiesPanel, eventBus) {
    propertiesPanel.registerProvider(this, 500);
    this._eventBus = eventBus;
  }

  getGroups(field, editField) {
    return (groups) => {
      if (field.type !== 'table') {
        return groups;
      }

      const generalGroup = groups.find(g => g.id === 'general');
      if (!generalGroup) {
        return groups;
      }

      generalGroup.entries.push(...createTableConfigurationEntries(field, editField, this._eventBus));

      return groups;
    };
  }
}

TablePropertiesProvider.$inject = ['propertiesPanel', 'eventBus'];

/**
 * Fetch available fields from Predefined API
 */
/**
 * Fetch available fields from Predefined API
 */
async function fetchPredefinedApiFields(apiId) {
  try {
    
    const response = await formsClient.get(`api/v1/api-connectivities/${apiId}`);
    
    
    let apiData = response?.data;
    
    // Handle nested data structure
    if (apiData && apiData.data) {
      apiData = apiData.data;
    }
    
    if (!apiData) {
      console.error('❌ [fetchPredefinedApiFields] No API data found');
      return [];
    }


    // Extract fields from API schema
    let fields = [];
    
    // Method 1: Check 'fields' property (comma-separated or array)
    if (apiData.fields) {
      if (typeof apiData.fields === 'string') {
        fields = apiData.fields
          .split(',')
          .map(f => f.trim())
          .filter(f => f);
      } else if (Array.isArray(apiData.fields)) {
        fields = apiData.fields;
      }
    }
    
    // Method 2: Fallback to label/value fields
    if (fields.length === 0) {
      const labelField = apiData.label || apiData.labelField || 'name';
      const valueField = apiData.value || apiData.valueField || 'id';
      
      // Create a Set to avoid duplicates
      const fieldSet = new Set([valueField, labelField]);
      
      // Add filter fields if available
      if (apiData.filters) {
        if (typeof apiData.filters === 'string') {
          apiData.filters.split(',').forEach(f => fieldSet.add(f.trim()));
        } else if (Array.isArray(apiData.filters)) {
          apiData.filters.forEach(f => fieldSet.add(f));
        }
      }
      
      fields = Array.from(fieldSet).filter(f => f);
    }
    
    if (fields.length === 0) {
      console.warn('⚠️ [fetchPredefinedApiFields] No fields found, using defaults');
      fields = ['id', 'name'];
    }
        
    // Convert to label-value format
    const fieldOptions = fields.map(f => ({
      value: f,
      label: f
        .split('_')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ')
    }));
    
    
    return fieldOptions;
    
  } catch (error) {
    console.error('❌ [fetchPredefinedApiFields] Error:', error);
    notify.error(`Failed to load API fields: ${error.message}`, 5000);
    return [];
  }
}

/**
 * Fetch available fields from Hierarchical API
 */
async function fetchHierarchicalApiFields(categoryId) {
  try {
    // Make a sample request to get field structure
    const response = await formsClient.get(
      `api/v1/hierarchical-data/categories/${categoryId}/values?limit=1`
    );
    
    const sampleData = response?.data?.data?.[0];
    
    if (!sampleData) {
      // Default fields if no sample data
      return [
        { value: 'id', label: 'ID' },
        { value: 'value', label: 'Value' },
        { value: 'display_name', label: 'Display Name' }
      ];
    }
    
    // Extract all keys from sample object
    const fields = Object.keys(sampleData).map(key => ({
      value: key,
      label: key.charAt(0).toUpperCase() + key.slice(1).replace(/_/g, ' ')
    }));
    
    return fields;
  } catch (error) {
    console.error('Failed to fetch hierarchical fields:', error);
    // Return defaults on error
    return [
      { value: 'value', label: 'Value' }
    ];
  }
}

/**
 * Create table configuration entries
 */
/**
 * Create table configuration entries
 */
function createTableConfigurationEntries(field, editField, eventBus) {

const onChange = (key) => {
  return (value) => {
    const currentConfig = get(field, ['table_config']) || {};

    const newConfig = {
      ...currentConfig,
      [key]: value
    };

    // Handle booleans
    if (key === 'is_searchable') {
      newConfig.is_searchable = !!value;
    }
    if (key === 'is_mega_table') {
      newConfig.is_mega_table = !!value;
    }
    if (key === 'extract_headers_from_excel') {
      newConfig.extract_headers_from_excel = !!value;
    }

    // Handle data_source switching
    if (key === 'data_source') {
      if (value === 'manual') {
        delete newConfig.fdaas_form_id;
        delete newConfig.fdaas_field_id;
        delete newConfig.source_field_key;
        delete newConfig.predefined_api_id;
        delete newConfig.predefined_api_details;
        delete newConfig.hierarchical_category_id;
        delete newConfig.hierarchical_parent_field_key;
        delete newConfig.selected_api_headers;
        delete newConfig.api_header_mappings;
        
        if (!newConfig.static_rows) {
          newConfig.static_rows = [];
        }
        if (!newConfig.columns) {
          newConfig.columns = [
            { key: 'col1', label: 'Column 1', type: 'text' },
            { key: 'col2', label: 'Column 2', type: 'text' }
          ];
        }
        if (newConfig.extract_headers_from_excel === undefined) {
          newConfig.extract_headers_from_excel = false;
        }
        if (!newConfig.header_mappings) {
          newConfig.header_mappings = {};
        }
        // PRESERVE filter_rules when switching to manual
        if (!newConfig.filter_rules) {
          newConfig.filter_rules = [];
        }
      } else if (value === 'api_options') {
        delete newConfig.static_rows;
        delete newConfig.predefined_api_id;
        delete newConfig.predefined_api_details;
        delete newConfig.extract_headers_from_excel;
        delete newConfig.header_mappings;
        delete newConfig.filter_rules;  // Clear filter rules for API
        
        if (!newConfig.selected_api_headers) {
          newConfig.selected_api_headers = [];
        }
        if (!newConfig.api_header_mappings) {
          newConfig.api_header_mappings = {};
        }
        
        if (newConfig.is_searchable === undefined) {
          newConfig.is_searchable = true;
        }
      } else if (value === 'predefined_apis') {
        delete newConfig.static_rows;
        delete newConfig.fdaas_form_id;
        delete newConfig.fdaas_field_id;
        delete newConfig.source_field_key;
        delete newConfig.hierarchical_category_id;
        delete newConfig.hierarchical_parent_field_key;
        delete newConfig.extract_headers_from_excel;
        delete newConfig.header_mappings;
        delete newConfig.filter_rules;  // Clear filter rules for API
        
        if (!newConfig.selected_api_headers) {
          newConfig.selected_api_headers = [];
        }
        if (!newConfig.api_header_mappings) {
          newConfig.api_header_mappings = {};
        }
        
        if (newConfig.is_searchable === undefined) {
          newConfig.is_searchable = true;
        }
      }
    }

    return editField(field, 'table_config', newConfig);
  };
};

const getValue = (key) => {
  return (element) => {
    const config = get(element || field, ['table_config']) || {};
    const value = config[key];

    if (key === 'is_searchable' || key === 'is_mega_table' || key === 'extract_headers_from_excel') {
      return !!value;
    }
    if (key === 'data_source') {
      return value || 'manual';
    }
    if (key === 'selection_mode') {
      return value || 'none';
    }
    if (key === 'static_rows') {
      return value || [];
    }
    if (key === 'columns') {
      return value || [];
    }
    if (key === 'header_mappings') {
      return value || {};
    }
    if (key === 'selected_api_headers') {
      return value || [];
    }
    if (key === 'api_header_mappings') {
      return value || {};
    }
    // NEW: Handle filter_rules
    if (key === 'filter_rules') {
      return value || [];
    }
    return value;
  };
};
  const getDataSourceValue = () => {
    const config = get(field, ['table_config']) || {};
    return config.data_source || 'manual';
  };

  // Validation functions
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

  const entries = [
    {
      id: `table-data-source-${field.id || field.key}`,
      component: DataSourceEntry,
      getValue: getValue('data_source'),
      setValue: onChange('data_source'),
      field,
      isEdited: (element) => {
        const config = get(element || field, ['table_config']) || {};
        return !!config.data_source;
      }
    },
    {
      id: `table-selection-mode-${field.id || field.key}`,
      component: SelectionModeEntry,
      getValue: getValue('selection_mode'),
      setValue: onChange('selection_mode'),
      field,
      isEdited: (element) => {
        const config = get(element || field, ['table_config']) || {};
        return !!config.selection_mode && config.selection_mode !== 'none';
      }
    }
  ];

  const currentDataSource = getDataSourceValue();

// In createTableConfigurationEntries function, around line 500-600

if (currentDataSource === 'manual') {
  // ✅ Try multiple methods to get form components
  let allFormComponents = [];
  
  // Method 1: Try resolveComponents helper
  try {
    allFormComponents = resolveComponents(useService, field);
  } catch (e) {
    console.warn('⚠️ Method 1 failed:', e);
  }
  
  // Method 2: Try to get from field's parent form
  if (allFormComponents.length === 0) {
    try {
      // The field might have access to its parent schema
      const formEditor = useService('formEditor', false);
      if (formEditor?._schema?.components) {
        allFormComponents = formEditor._schema.components;
      } else if (formEditor?.schema?.components) {
        allFormComponents = formEditor.schema.components;
      }
    } catch (e) {
      console.warn('⚠️ Method 2 failed:', e);
    }
  }
  
  // Method 3: Try EventBus to get schema
  if (allFormComponents.length === 0 && eventBus) {
    try {
      // Fire an event to get schema
      const result = eventBus.fire('propertiesPanel.getSchema', { field });
      if (result?.components) {
        allFormComponents = result.components;
      }
    } catch (e) {
      console.warn('⚠️ Method 3 failed:', e);
    }
  }
  
  // Method 4: Try to access from modeling
  if (allFormComponents.length === 0) {
    try {
      const modeling = useService('modeling', false);
      const formFieldRegistry = useService('formFieldRegistry', false);
      
      if (formFieldRegistry) {
        const allFields = formFieldRegistry.getAll();
        
        if (allFields && allFields.length > 0) {
          allFormComponents = allFields
            .map(f => f.field || f._field || f._config || f)
            .filter(Boolean);
        }
      }
    } catch (e) {
      console.warn('⚠️ Method 4 failed:', e);
    }
  }
  
  
  entries.push(
    {
      id: 'table-extract-headers',
      component: ExtractHeadersEntry,
      getValue: getValue('extract_headers_from_excel'),
      setValue: onChange('extract_headers_from_excel'),
      field,
      isEdited: isCheckboxEntryEdited
    },
    {
      id: 'table-is-searchable',
      component: IsSearchableEntry,
      getValue: getValue('is_searchable'),
      setValue: onChange('is_searchable'),
      field,
      isEdited: isCheckboxEntryEdited
    }
  );
  
  entries.push(
    {
      id: `table-columns-${field.id || field.key}`,
      component: ColumnsGroup,
      field,
      editField,
      isEdited: () => {
        const config = get(field, ['table_config']) || {};
        return (config.columns && config.columns.length > 0);
      }
    },
    {
      id: `table-static-rows-${field.id || field.key}`,
      component: StaticRowsGroup,
      field,
      editField,
      isEdited: () => {
        const config = get(field, ['table_config']) || {};
        return (config.static_rows && config.static_rows.length > 0);
      }
    },
    {
      id: `table-filter-rules-${field.id || field.key}`,
      component: ManualTableFilterRulesGroup,
      field,
      editField,
      eventBus: eventBus,
      availableFormFields: allFormComponents, // Pass whatever we found
      isEdited: () => {
        const config = get(field, ['table_config']) || {};
        return (config.filter_rules && config.filter_rules.length > 0);
      }
    }
  );
}
  else if (currentDataSource === 'api_options') {
    entries.push(
      {
        id: `table-hierarchical-api-list-${field.id || field.key}`,
        component: HierarchicalApiListEntry,
        getValue: getValue('hierarchical_category_id'),
        setValue: onChange('hierarchical_category_id'),
        field,
        validate: validateHierarchicalCategoryId,
        isEdited: isTextFieldEntryEdited
      },
      {
        id: `table-hierarchical-parent-field-${field.id || field.key}`,
        component: HierarchicalParentFieldEntry,
        getValue: getValue('hierarchical_parent_field_key'),
        setValue: onChange('hierarchical_parent_field_key'),
        field,
        eventBus,
        isEdited: isTextFieldEntryEdited
      },
      {
        id: 'table-is-searchable',
        component: IsSearchableEntry,
        getValue: getValue('is_searchable'),
        setValue: onChange('is_searchable'),
        field,
        isEdited: isCheckboxEntryEdited
      },
      {
        id: 'table-is-mega-table',
        component: IsMegaTableEntry,
        getValue: getValue('is_mega_table'),
        setValue: onChange('is_mega_table'),
        field,
        isEdited: isCheckboxEntryEdited
      },
      // NEW: API Header Mappings for Hierarchical API
      {
        id: `table-hierarchical-api-headers-${field.id || field.key}`,
        component: HierarchicalApiHeadersEntry,
        field,
        editField,
        isEdited: () => {
          const config = get(field, ['table_config']) || {};
          return (config.selected_api_headers && config.selected_api_headers.length > 0);
        }
      }
    );
  } else if (currentDataSource === 'predefined_apis') {
    entries.push(
      {
        id: 'table-is-searchable',
        component: IsSearchableEntry,
        getValue: getValue('is_searchable'),
        setValue: onChange('is_searchable'),
        field,
        isEdited: isCheckboxEntryEdited
      },
      {
        id: 'table-is-mega-table',
        component: IsMegaTableEntry,
        getValue: getValue('is_mega_table'),
        setValue: onChange('is_mega_table'),
        field,
        isEdited: isCheckboxEntryEdited
      },
      {
        id: 'table-predefined-api',
        component: PredefinedApiEntry,
        getValue: getValue('predefined_api_id'),
        setValue: onChange('predefined_api_id'),
        field,
        editField,
        validate: validatePredefinedApiId,
        isEdited: isTextFieldEntryEdited
      },
      {
        id: `table-predefined-parent-field-${field.id || field.key}`,
        component: PredefinedParentFieldEntry,
        getValue: getValue('predefined_parent_field_key'),
        setValue: onChange('predefined_parent_field_key'),
        field,
        eventBus,
        isEdited: isTextFieldEntryEdited
      },
      {
        id: `table-predefined-filter-key-${field.id || field.key}`,
        component: PredefinedFilterKeyEntry,
        getValue: getValue('predefined_filter_key'),
        setValue: onChange('predefined_filter_key'),
        field,
        isEdited: isTextFieldEntryEdited
      },
      // NEW: API Header Mappings for Predefined API
      {
        id: `table-predefined-api-headers-${field.id || field.key}`,
        component: PredefinedApiHeadersEntry,
        field,
        editField,
        isEdited: () => {
          const config = get(field, ['table_config']) || {};
          return (config.selected_api_headers && config.selected_api_headers.length > 0);
        }
      }
    );
  }

  return entries;
}

// Entry components
function DataSourceEntry(props) {
  const { field, getValue, setValue, id } = props;

  const getOptions = () => [
    { value: 'manual', label: 'Manual' },
    { value: 'api_options', label: 'API Options' },
    { value: 'predefined_apis', label: 'Predefined APIs' }
  ];

  return SelectEntry({
    element: field,
    getValue,
    id,
    label: 'Data Source',
    description: 'Choose how table data is provided',
    getOptions,
    setValue,
    tooltip: 'Manual: Enter rows manually. API Options: Load from custom API. Predefined APIs: Select from available API schemas.'
  });
}

function SelectionModeEntry(props) {
  const { field, getValue, setValue, id } = props;

  const getOptions = () => [
    { value: 'none', label: 'None (Display Only)' },
    { value: 'single', label: 'Single Row Selection' },
    { value: 'multi', label: 'Multiple Row Selection' }
  ];

  return SelectEntry({
    element: field,
    getValue,
    id,
    label: 'Selection Mode',
    description: 'Enable row selection functionality',
    getOptions,
    setValue,
    tooltip: 'Controls how users can select rows in the table'
  });
}

function ExtractHeadersEntry(props) {
  const { field, getValue, setValue, id } = props;

  return CheckboxEntry({
    element: field,
    getValue,
    id,
    label: 'Extract Headers from Excel',
    description: 'Use first row as column headers when importing Excel files',
    setValue,
    tooltip: 'If enabled, first Excel row becomes column headers. If disabled, import starts from row 1 using index-based mapping.'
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
    tooltip: 'Enable search functionality for table data'
  });
}

function IsMegaTableEntry(props) {
  const { field, getValue, setValue, id } = props;

  return CheckboxEntry({
    element: field,
    getValue,
    id,
    label: 'Mega Table',
    setValue,
    tooltip: 'Enable mega table mode for better handling of large datasets'
  });
}

// Hierarchical API List Entry
function HierarchicalApiListEntry(props) {
  const { field, getValue, setValue, id, validate } = props;
  const [categoryList, setCategoryList] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchCategoryList = async () => {
      setLoading(true);
      try {
        const response = await formsClient.get(`api/v1/hierarchical-data/categories?active_only=true&page=1&limit=100`);
        const options = response?.data?.data?.map(category => ({
          value: category.id,
          label: `${category.display_name} (Level ${category.level})`
        }));
        setCategoryList(options);
      } catch (err) {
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
    return [
      { value: '', label: '-- Select API List --' },
      ...categoryList
    ];
  };

  return SelectEntry({
    element: field,
    getValue,
    id,
    label: 'API List',
    description: 'Select hierarchical category/API to use for table data',
    getOptions,
    setValue,
    validate,
    loading,
    tooltip: 'Select the hierarchical category that will provide table data'
  });
}

// Hierarchical Parent Field Entry with FEEL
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
    description: 'Key of the parent field this table depends on (for hierarchical cascading)',
    tooltip: 'Field key of the parent field (e.g., "dropdown_region"). Use fx for FEEL expressions.',
    inline: true,
    setValue,
    variables
  });
}

// Predefined API Entry
/**
 * Predefined API Entry
 */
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
        const response = await formsClient.get(`api/v1/api-connectivities/`);
        
        
        // Handle different response structures
        let apiData = [];
        
        if (response?.data) {
          // If response.data is already an array
          if (Array.isArray(response.data)) {
            apiData = response.data;
          }
          // If response.data has a 'data' property (nested)
          else if (response.data.data && Array.isArray(response.data.data)) {
            apiData = response.data.data;
          }
          // If response.data has a 'results' property
          else if (response.data.results && Array.isArray(response.data.results)) {
            apiData = response.data.results;
          }
          // If response itself is the array
          else if (Array.isArray(response)) {
            apiData = response;
          }
        }
        
        if (!Array.isArray(apiData) || apiData.length === 0) {
          console.warn('⚠️ [PredefinedApiEntry] No APIs found in response:', response);
          setApiList([]);
          setError('No predefined APIs available');
          setLoading(false);
          return;
        }
                
        const options = apiData.map(api => ({
          value: api.id.toString(),
          label: api.name || `API ${api.id}`,
          apiData: api
        }));
        
        setApiList(options);
        
      } catch (err) {
        console.error('❌ [PredefinedApiEntry] Failed to load API list:', err);
        setError(`Failed to load APIs: ${err.message}`);
        notify.error(`Failed to load API list: ${err.message}`, 5000);
        setApiList([]);
      } finally {
        setLoading(false);
      }
    };

    fetchApiList();
  }, []);

  const handleSetValue = (selectedId) => {
    if (!selectedId) {
      setValue('');
      return;
    }
    
    const selectedOption = apiList.find(opt => opt.value === selectedId);

    if (selectedOption && selectedOption.apiData) {
      const currentConfig = get(field, ['table_config']) || {};
      
      
      const newConfig = {
        ...currentConfig,
        predefined_api_id: selectedId,
        predefined_api_details: selectedOption.apiData,
        predefined_filter_key: '',
        // Clear previous header selections when switching APIs
        selected_api_headers: [],
        api_header_mappings: {}
      };

      editField(field, 'table_config', newConfig);
      notify.success(`Selected: ${selectedOption.label}`, 2000);
    } else {
      setValue(selectedId);
    }
  };

  const getOptions = () => {
    if (loading) {
      return [{ value: '', label: 'Loading APIs...' }];
    }
    
    if (error) {
      return [{ value: '', label: `Error: ${error}` }];
    }
    
    if (apiList.length === 0) {
      return [{ value: '', label: 'No APIs available' }];
    }
    
    return [
      { value: '', label: '-- Select API --' },
      ...apiList
    ];
  };

  return SelectEntry({
    element: field,
    getValue,
    id,
    label: 'Select Predefined API',
    description: error 
      ? `⚠️ ${error}. Check console for details.`
      : `Choose from ${apiList.length} available API schemas`,
    getOptions,
    setValue: handleSetValue,
    validate,
    loading,
    disabled: loading || !!error,
    tooltip: 'Select the API schema to use for table data'
  });
}

// Predefined Parent Field Entry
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
    description: 'Key of the parent field this table depends on (for cascading)',
    tooltip: 'Field key of the parent field (e.g., "dropdown_category"). Use fx for FEEL expressions.',
    inline: true,
    setValue,
    variables
  });
}

// Predefined Filter Key Entry
function PredefinedFilterKeyEntry(props) {
  const { field, getValue, setValue, id } = props;
  const config = get(field, ['table_config']) || {};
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
    }

    setFilterOptions(options);
    if (options.length === 0) {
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

  return SelectEntry({
    element: field,
    getValue,
    id,
    label: 'Filter Key',
    description: 'Select which field to use for filtering (from API schema)',
    getOptions,
    setValue,
    disabled: !apiDetails,
    tooltip: 'The field key that will be used to filter results from the API'
  });
}

/**
 * Predefined API Headers Entry
 */
/**
 * Predefined API Headers Entry
 */
function PredefinedApiHeadersEntry(props) {
  const { field, editField, id } = props;
  const config = get(field, ['table_config']) || {};
  const apiId = config.predefined_api_id;
  const apiDetails = config.predefined_api_details;
  const [availableFields, setAvailableFields] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!apiId) {
      setAvailableFields([]);
      setError(null);
      return;
    }

    const loadFields = async () => {
      setLoading(true);
      setError(null);
      
      try {
        const fields = await fetchPredefinedApiFields(apiId);
        
        if (fields.length === 0) {
          setError('No fields available for this API');
        }
        
        setAvailableFields(fields);
      } catch (err) {
        console.error('❌ [PredefinedApiHeadersEntry] Error loading fields:', err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    loadFields();
  }, [apiId]);

  if (!apiId) {
    return jsx("div", {
      class: styles.entry,
      children: jsx("div", {
        class: styles.description,
        style: { 
          backgroundColor: 'var(--ui-color-warning-bg)', 
          color: 'var(--ui-color-text-warning)', 
          padding: '12px', 
          borderRadius: '4px',
          margin: '12px'
        },
        children: "⚠️ Please select a Predefined API first"
      })
    });
  }

  if (loading) {
    return jsx("div", {
      class: styles.entry,
      children: jsx("div", {
        class: styles.description,
        style: { textAlign: 'center', padding: '12px' },
        children: "Loading available fields..."
      })
    });
  }

  if (error) {
    return jsx("div", {
      class: styles.entry,
      children: jsx("div", {
        class: styles.description,
        style: { 
          backgroundColor: 'var(--ui-color-error-bg)', 
          color: 'var(--ui-color-text-error)', 
          padding: '12px', 
          borderRadius: '4px',
          margin: '12px'
        },
        children: `⚠️ Error: ${error}`
      })
    });
  }

  return jsx(ApiHeaderMappingsGroup, {
    field,
    editField,
    id,
    availableFields
  });
}

/**
 * Hierarchical API Headers Entry
 */
function HierarchicalApiHeadersEntry(props) {
  const { field, editField, id } = props;
  const config = get(field, ['table_config']) || {};
  const categoryId = config.hierarchical_category_id;
  const [availableFields, setAvailableFields] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!categoryId) {
      setAvailableFields([]);
      return;
    }

    const loadFields = async () => {
      setLoading(true);
      const fields = await fetchHierarchicalApiFields(categoryId);
      setAvailableFields(fields);
      setLoading(false);
    };

    loadFields();
  }, [categoryId]);

  if (loading) {
    return jsx("div", {
      class: styles.entry,
      children: jsx("div", {
        class: styles.description,
        children: "Loading available fields..."
      })
    });
  }

  return jsx(ApiHeaderMappingsGroup, {
    field,
    editField,
    id,
    availableFields
  });
}

export default TablePropertiesProvider;