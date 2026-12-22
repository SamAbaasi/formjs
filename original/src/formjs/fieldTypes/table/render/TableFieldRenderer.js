// /formjs/table/render/TableFieldRenderer.js

import React from 'react';
import { createRoot } from 'react-dom/client';
import { FormStaticTable } from '@/formjs/components/FormStaticTable/FormStaticTable.tsx';
import { FormApiTable } from '@/formjs/components/FormApiTable/FormApiTable.tsx';
import { FormMegaTable } from '@/formjs/components/FormMegaTable/FormMegaTable.tsx';

import {
  Errors,
  Description,
  Label,
  useService,
  FormContext
} from '@bpmn-io/form-js';
import { html, useEffect, useLayoutEffect, useRef, useContext } from 'diagram-js/lib/ui';
import { services } from "../../../../config/app.config.ts";
import { getDisplayFieldKeys } from '@/utils/apiSchemaMapper';

export const tableType = 'table';

// Store roots with full metadata
const reactRoots = new Map();

// Generate unique instance ID per component
const componentInstanceId = (() => {
  let counter = 0;
  return () => `instance-${++counter}`;
})();

// Helper function for prefixing IDs
function prefixId(id, formId) {
  if (formId) {
    return `fjs-form-${formId}-${id}`;
  }
  return `fjs-form-${id}`;
}

/**
 * TableFieldRenderer - Preact component that bridges to React table components
 */
export function TableFieldRenderer(props) {
  const {
    disabled,
    errors = [],
    field,
    readonly,
    value,
    onChange,
    formData = {}
  } = props;

  // Get formId from context
  const { formId } = useContext(FormContext);

  // Get eventBus with proper error handling
  let eventBus;
  try {
    eventBus = useService('eventBus', false);
  } catch (error) {
    console.warn('EventBus not available:', error);
    eventBus = null;
  }

  const {
    id,
    label,
    key,
    description,
    table_config = {},
    validate = {}
  } = field;

  // Use prefixId for proper ID generation
  const instanceId = useRef(componentInstanceId()).current;
  const fieldId = prefixId(id, formId);
  const containerId = `${fieldId}-table-container-${instanceId}`;
  const errorMessageId = errors.length === 0 ? undefined : `${fieldId}-error-message`;

  const onChangeRef = useRef(onChange);
  const fieldRef = useRef(field);

  const isMountedRef = useRef(false);
  const eventBusRef = useRef(eventBus);

  useEffect(() => {
    onChangeRef.current = onChange;
    fieldRef.current = field;
    if (eventBus) {
      eventBusRef.current = eventBus;
    }
  });

  useLayoutEffect(() => {
    const container = document.getElementById(containerId);
    if (!container) {
      console.warn(`Container ${containerId} not found during mount`);
      return;
    }

    isMountedRef.current = true;

    const { Component, props: componentProps, message } = selectComponentAndProps(
      fieldRef.current,
      value,
      (newValue) => {
        if (onChangeRef.current) {
          onChangeRef.current({ value: newValue, field: fieldRef.current });
        }
      },
      disabled,
      readonly,
      errors,
      formData,
      fieldId
    );

    let rootData = reactRoots.get(containerId);

    try {
      if (!rootData) {
        // Initial mount only
        if (Component) {
          
          const root = createRoot(container);
          root.render(React.createElement(Component, componentProps));
          reactRoots.set(containerId, {
            root,
            fieldId: id,
            instanceId,
            mounted: true,
            container,
            Component
          });
        } else {
          // Fallback for unsupported configuration
          const errorMessage = message || '⚠️ Unsupported table configuration';
          const errorStyle = message
            ? 'color: var(--ui-color-text-warning); background-color: var(--ui-color-warning-bg); border: 1px solid var(--ui-color-warning); padding: 12px; border-radius: 4px; font-size: 13px;'
            : 'color: red; padding: 8px;';

          console.warn('⚠️ No component to render:', { message, field: fieldRef.current });
          container.innerHTML = `<div style="${errorStyle}">${errorMessage}</div>`;
        }
      } else {
        // Update existing component
        rootData.mounted = true;
        if (Component) {
          rootData.root.render(React.createElement(Component, componentProps));
        } else {
          const errorMessage = message || '⚠️ Unsupported table configuration';
          const errorStyle = message
            ? 'color: var(--ui-color-text-warning); background-color: var(--ui-color-warning-bg); border: 1px solid var(--ui-color-warning); padding: 12px; border-radius: 4px; font-size: 13px;'
            : 'color: red; padding: 8px;';

          container.innerHTML = `<div style="${errorStyle}">${errorMessage}</div>`;
        }
      }
    } catch (error) {
      console.error(`❌ Error rendering React component for ${containerId}:`, error);
      container.innerHTML = `<div style="color: var(--ui-color-text-error); background-color: var(--ui-color-error-bg); border: 1px solid var(--ui-color-error); padding: 12px; border-radius: 4px; font-size: 13px;">
        <strong>⚠️ Error rendering table:</strong><br/>
        ${error.message}<br/>
        <small style="color: var(--ui-color-text-secondary);">Check browser console for details</small>
      </div>`;
    }
  }, [containerId, id, field, value, onChange, disabled, readonly, errors, formData, instanceId, fieldId]);
  
  // Safe cleanup with DOM check
  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
      const rootData = reactRoots.get(containerId);

      if (rootData) {
        rootData.mounted = false;

        setTimeout(() => {
          const currentRootData = reactRoots.get(containerId);
          if (currentRootData && !currentRootData.mounted) {
            try {
              // Check if container still exists in DOM
              const containerStillExists = document.getElementById(containerId);

              if (containerStillExists && containerStillExists.parentNode) {
                currentRootData.root.unmount();
              }

              // Always clean up the Map entry
              reactRoots.delete(containerId);
            } catch (error) {
              console.warn(`Error during cleanup for ${containerId}:`, error);
              reactRoots.delete(containerId);
            }
          }
        }, 150);
      }
    };
  }, [containerId]);

  return html`
    <div class="fjs-form-field fjs-form-field-table ${errors.length > 0 ? 'fjs-has-errors' : ''} ${disabled ? 'fjs-disabled' : ''} ${readonly ? 'fjs-readonly' : ''}">
      <${Label} 
        id=${fieldId}
        label=${label} 
        required=${validate?.required || false} />
      <div 
        id=${containerId} 
        class="fjs-enhanced-table-container ${errors.length > 0 ? 'has-error' : ''}"
        style="${errors.length > 0 ? 'border: 1px solid var(--ui-color-error); border-radius: 4px;' : ''}"
      ></div>
      <${Description} description=${description} />
      <${Errors} errors=${errors} id=${errorMessageId} />
    </div>
  `;
}

// Inject dependencies
TableFieldRenderer.$inject = ['formFieldRegistry', 'formData'];

function selectComponentAndProps(field, value, onChange, disabled, readonly, errors, formData, fieldId) {
  const config = field.table_config || {};

  // Safety check: if no data_source is set, default to manual
  if (!config.data_source) {
    console.warn('⚠️ No data_source found in table_config, defaulting to manual');
    config.data_source = 'manual';
    
    // Initialize manual defaults if missing
    if (!config.static_rows) {
      config.static_rows = [];
    }
    if (!config.columns) {
      // Check if field has legacy 'columns' property at root level
      if (field.columns && Array.isArray(field.columns)) {
        config.columns = field.columns.map(col => ({
          key: col.key || col.inputVariable || 'col',
          label: col.label || col.key || 'Column',
          type: col.type || 'text'
        }));
      } else {
        config.columns = [
          { key: 'col1', label: 'Column 1', type: 'text' },
          { key: 'col2', label: 'Column 2', type: 'text' }
        ];
      }
    }
  }

  // ========== 1. STATIC/MANUAL TABLES ==========
  if (config.data_source === 'manual') {
    // Initialize defaults if missing
    let staticRows = config.static_rows || [];
    let columns = config.columns || [];
    
    // Fallback to root level columns if config.columns is empty
    if (columns.length === 0 && field.columns && Array.isArray(field.columns)) {
      columns = field.columns.map(col => ({
        key: col.key || col.inputVariable || 'col',
        label: col.label || col.key || 'Column',
        type: col.type || 'text'
      }));
    }
    
    // Final fallback
    if (columns.length === 0) {
      columns = [
        { key: 'col1', label: 'Column 1', type: 'text' },
        { key: 'col2', label: 'Column 2', type: 'text' }
      ];
    }

    const effectiveDisabled = disabled;

    const handleChange = (newValue) => {
      onChange(newValue);
    };
    
    // Read priority_mode from config (default: true)
    const priorityMode = config.priority_mode !== false;

    return {
    Component: FormStaticTable,
    props: {
      formData,
      rows: staticRows,
      columns: columns,
      conditionalRules: config.conditional_rules || [],
      priorityMode: priorityMode,
      searchable: config.is_searchable !== false,
      disabled: effectiveDisabled,
      readOnly: readonly,
      value: value,
      onChangeValue: handleChange,
      inputId: fieldId || `table-${field.key}`,
      
      // NEW: Pass filter rules to FormStaticTable
      filterRules: config.filter_rules || []
    }
  };
}

  // ========== 2. API-BASED TABLES ==========
  const apiConfig = resolveApiConfig(config, formData);

  if (!apiConfig) {
    // Check if this is predefined_apis without API selected yet
    if (config.data_source === 'predefined_apis') {
      if (!config.predefined_api_details) {
        console.warn('⚠️ [Predefined API] No API selected yet');
        return {
          Component: null,
          props: {},
          message: 'Please select a Predefined API from the properties panel on the right →'
        };
      }
      
      // Has API details but resolveApiConfig returned null - show error
      console.error('❌ [Predefined API] Failed to resolve API config:', config.predefined_api_details);
      return {
        Component: null,
        props: {},
        message: 'Invalid Predefined API configuration. Please check the API settings.'
      };
    }

    // Check if this is api_options without category selected yet
    if (config.data_source === 'api_options' && !config.hierarchical_category_id) {
      console.warn('⚠️ [API Options] No API List selected yet');
      return {
        Component: null,
        props: {},
        message: 'Please select an API List from the properties panel on the right →'
      };
    }

    console.error(`❌ Unknown or misconfigured data source: ${config.data_source}`, {
      field,
      config,
      availableOptions: ['manual', 'api_options', 'predefined_apis']
    });
    
    return { 
      Component: null, 
      props: {},
      message: `Invalid data source: "${config.data_source}". Please configure the table in the properties panel.`
    };
  }

  const apiInfo = {
    endpoint: apiConfig.url,
    columns: apiConfig.columns,           // Array of keys
    columnMappings: apiConfig.columnMappings || {},  // NEW: Field mappings
    search_key: apiConfig.search_key,
    page_size_key: apiConfig.page_size_key,
    page_key: apiConfig.page_key,
    first_page: apiConfig.first_page,
    offset_key: apiConfig.offset_key,
    result_key: apiConfig.result_key,
    total_key: apiConfig.total_key,
    parentFilter: apiConfig.parentFilter,
    name: field.key,
    fields: apiConfig.fields,
    fieldsRaw: apiConfig.fieldsRaw,
    field_mappings: apiConfig.field_mappings,
    headers: apiConfig.headers,
  };

  let filterOptions = [...(config.filter_options || [])];

  // Add predefined filter option if configured
  if (config.predefined_parent_field_key && config.predefined_filter_key) {
    filterOptions.push({
      fieldKey: config.predefined_parent_field_key,
      filterKey: config.predefined_filter_key
    });
  }

  // Add filter option logic for HIERARCHICAL API
  if (config.hierarchical_parent_field_key) {
    filterOptions.push({
      fieldKey: config.hierarchical_parent_field_key,
      filterKey: "parent_filter",
    });
  }

  const hasFilterOptions = filterOptions && filterOptions.length > 0;
  const effectiveDisabled = disabled;
  const handleChange = (newValue) => {
    onChange(newValue);
  };

  // MEGA TABLE MODE
  if (config.is_mega_table) {
    return {
      Component: FormMegaTable,
      props: {
        field,
        formData,
        apiInfo,
        filterOptions: filterOptions,
        hasFilterOptions: hasFilterOptions,
        inputId: fieldId || `table-${field.key}`,
        title: field.label || 'Table Data',
        disabled: effectiveDisabled,
        readOnly: readonly,
        value: value,
        onChangeValue: handleChange,
        searchable: config.is_searchable !== false,
        selectionMode: config.selection_mode || 'none',
      }
    };
  }

  // REGULAR API TABLE
  return {
    Component: FormApiTable,
    props: {
      field,
      formData,
      apiInfo,
      value: value,
      onChange: handleChange,
      filterOptions: filterOptions,
      hasFilterOptions: hasFilterOptions,
      disabled: effectiveDisabled,
      readOnly: readonly,
      searchable: config.is_searchable !== false,
      selectionMode: config.selection_mode || 'none',
    }
  };
}

// Resolve API configuration
function resolveApiConfig(config, formData) {
  const dataSource = config.data_source;

  // Return null for manual/static data sources
  if (!dataSource || dataSource === 'manual') {
    return null;
  }

  // ========== PREDEFINED APIs (DYNAMIC FROM BACKEND) ==========
  if (dataSource === 'predefined_apis') {
    const apiDetails = config.predefined_api_details;

    if (!apiDetails) {
      console.error('❌ [Predefined API] No API details found in config.');
      return null;
    }

    // Extract endpoint
    const endpoint = apiDetails.endpoint || apiDetails.url;
    if (!endpoint) {
      console.error('❌ [Predefined API] Missing endpoint/url in API details:', apiDetails);
      return null;
    }

    // Build columns from user selection or fallback to defaults
    let columns = [];
    let columnMappings = {}; // Map sourceField -> { key, label }
    
    if (config.selected_api_headers && config.selected_api_headers.length > 0) {
      // ========== USER-SELECTED HEADERS WITH CUSTOM MAPPINGS ==========
      const mappings = config.api_header_mappings || {};
      
      config.selected_api_headers.forEach(fieldName => {
        const mapping = mappings[fieldName] || {};
        const columnKey = mapping.key || fieldName;
        const columnLabel = mapping.label || fieldName;
        
        columns.push(columnKey);
        columnMappings[fieldName] = {
          key: columnKey,
          label: columnLabel
        };
      });
      
    } else {
      // ========== FALLBACK TO DEFAULT FIELDS FROM API SCHEMA ==========
      let fields = getDisplayFieldKeys(apiDetails);

      if (fields.length === 0) {
        const labelField = apiDetails.label || apiDetails.labelField || 'name';
        const valueField = apiDetails.value || apiDetails.valueField || 'id';
        fields = [valueField, labelField];
      }
      
      // Convert to columns and mappings
      fields.forEach(field => {
        columns.push(field);
        columnMappings[field] = {
          key: field,
          label: field
        };
      });
      
    }


    return {
      url: endpoint,
      columns: columns,                    // Array of strings (keys)
      columnMappings: columnMappings,      // Map of sourceField -> {key, label}
      search_key: apiDetails.search_key || 'search',
      page_size_key: apiDetails.page_size_key || 'page_size',
      page_key: apiDetails.page_key || null,
      first_page: apiDetails.first_page ?? null,
      offset_key: apiDetails.offset_key || null,
      result_key: apiDetails.result_key || 'data',
      total_key: apiDetails.total_key || 'total',
      fieldsRaw: apiDetails.fields,
      field_mappings: apiDetails.field_mappings,
      fields: config.selected_api_headers || columns,
      headers: apiDetails.headers || {}
    };
  }

  // ========== HIERARCHICAL API ==========
  if (dataSource === 'api_options' && config.hierarchical_category_id) {
    const categoryId = config.hierarchical_category_id;
    const url = services['forms'];

    let columns = [];
    let columnMappings = {};
    
    if (config.selected_api_headers && config.selected_api_headers.length > 0) {
      // ========== USER-SELECTED HEADERS WITH CUSTOM MAPPINGS ==========
      const mappings = config.api_header_mappings || {};
      
      config.selected_api_headers.forEach(fieldName => {
        const mapping = mappings[fieldName] || {};
        const columnKey = mapping.key || fieldName;
        const columnLabel = mapping.label || fieldName;
        
        columns.push(columnKey);
        columnMappings[fieldName] = {
          key: columnKey,
          label: columnLabel
        };
      });
      
    } else {
      // ========== FALLBACK TO DEFAULT 'value' FIELD ==========
      columns = ['value'];
      columnMappings = {
        'value': { key: 'value', label: 'Value' }
      };
    }

    return {
      url: `${url}api/v1/hierarchical-data/categories/${categoryId}/values`,
      columns: columns,
      columnMappings: columnMappings,
      search_key: "search_term",
      page_size_key: "limit",
      page_key: "page",
      first_page: 1,
      total_key: "total",
      result_key: "data",
      parentFilter: "parent_filter",
      fields: config.selected_api_headers || columns
    };
  }

  // ========== LEGACY API OPTIONS (FALLBACK) ==========
  if (dataSource === 'api_options') {
    const url = services['forms'];
    
    let columns = [];
    let columnMappings = {};
    
    if (config.selected_api_headers && config.selected_api_headers.length > 0) {
      const mappings = config.api_header_mappings || {};
      
      config.selected_api_headers.forEach(fieldName => {
        const mapping = mappings[fieldName] || {};
        columns.push(mapping.key || fieldName);
        columnMappings[fieldName] = {
          key: mapping.key || fieldName,
          label: mapping.label || fieldName
        };
      });
    } else {
      columns = ['value'];
      columnMappings = { 'value': { key: 'value', label: 'Value' } };
    }
    
    return {
      url: `${url}api/v1/hierarchical-data/categories/00000000-0000-0000-0000-000000000000/values?active_only=true`,
      columns: columns,
      columnMappings: columnMappings,
      search_key: "search_term",
      page_size_key: "limit",
      page_key: "page",
      first_page: 1,
      total_key: "total",
      result_key: "data",
      parentFilter: "parent_filter",
      fields: config.selected_api_headers || columns
    };
  }

  return null;
}

const TableIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" style="vertical-align: middle; margin: 0px auto;"><path stroke="#666666" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" d="M3 6C3 4.89543 3.89543 4 5 4H19C20.1046 4 21 4.89543 21 6V18C21 19.1046 20.1046 20 19 20H5C3.89543 20 3 19.1046 3 18V6Z"></path><path stroke="#666666" stroke-width="1.5" stroke-linecap="round" d="M3 10H21"></path><path stroke="#666666" stroke-width="1.5" stroke-linecap="round" d="M3 14H21"></path><path stroke="#666666" stroke-width="1.5" stroke-linecap="round" d="M9 4V20"></path></svg>`;

// CRITICAL: Add the create method for the editor
TableFieldRenderer.config = {
  type: tableType,
  label: 'Table',
  group: 'selection',
  keyed: true,
  iconUrl: `data:image/svg+xml,${encodeURIComponent(TableIcon)}`,
  propertiesPanelEntries: ['key', 'label', 'description', 'disabled', 'readonly'],

create: function (options = {}) {
  const defaultConfig = {
    is_searchable: true,
    is_mega_table: false,
    data_source: 'manual',
    selection_mode: 'none',
    filter_options: [],
    extract_headers_from_excel: false,
    header_mappings: {},
    priority_mode: true,
    
    // API-specific header config
    selected_api_headers: [],        // NEW: Ordered list of selected field names
    api_header_mappings: {},         // NEW: { fieldName: { label, key, visible } }
    
    static_rows: [],
    columns: [
      { key: 'col1', label: 'Column 1', type: 'text' },
      { key: 'col2', label: 'Column 2', type: 'text' }
    ]
  };

  return {
    type: tableType,
    label: options.label || 'Table',
    key: options.key || undefined,
    table_config: {
      ...defaultConfig,
      ...(options.table_config || {})
    },
    ...options
  };
}
};