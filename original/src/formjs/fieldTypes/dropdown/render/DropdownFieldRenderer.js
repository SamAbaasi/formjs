// /formjs/dropdown/render/DropdownFieldRenderer.js

import React from 'react';
import { createRoot } from 'react-dom/client';
import { FormApiSingleSelectDropdown } from '@/formjs/components/FormApiSingleSelectDropdown/FormApiSingleSelectDropdown.tsx';
import { FormApiMultiSelectDropdown } from '@/formjs/components/FormApiMultiSelectDropdown/FormApiMultiSelectDropdown.tsx';
import { FormMultiMegaDropdown } from '@/formjs/components/FormMultiMegaDropdown/FormMultiMegaDropdown.tsx';
import { FormSingleMegaDropdown } from '@/formjs/components/FormSingleMegaDropdown/FormSingleMegaDropdown.tsx';
import { FormStaticSelectDropdown } from '@/formjs/components/FormStaticSelectDropdown/FormStaticSelectDropdown.tsx';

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

export const dropdownType = 'dropdown';

const reactRoots = new Map();

const componentInstanceId = (() => {
  let counter = 0;
  return () => `instance-${++counter}`;
})();

function prefixId(id, formId) {
  if (formId) {
    return `fjs-form-${formId}-${id}`;
  }
  return `fjs-form-${id}`;
}
/**
 * ✅ UPDATED: Parses multi-select values with Json support
 * Supports: Json (new), Bytes (legacy), CSV (legacy), arrays
 */
function parseMultiSelectValue(value) {
  if (value === null || value === undefined || value === '') return [];
  if (Array.isArray(value)) return value;

  if (typeof value === 'string') {
    // Try JSON parse first (new Json format)
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // Not JSON format
    }

    // Try Bytes format (legacy migration support)
    try {
      const decoded = decodeBytesToArray(value);
      if (Array.isArray(decoded) && decoded.length > 0) {
        console.warn('⚠️ Legacy Bytes format detected:', value.substring(0, 50));
        return decoded;
      }
    } catch {
      // Not bytes format
    }

    // Legacy CSV format support
    if (value.includes(',')) {
      console.warn('⚠️ Legacy CSV value detected:', value);
      return value.split(',').map(v => v.trim()).filter(Boolean);
    }

    // Single value
    return [value];
  }

  return [value];
}

/**
 * ✅ LEGACY: Kept for backward compatibility
 */
function decodeBytesToArray(bytesValue) {
  try {
    const jsonString = decodeURIComponent(escape(atob(bytesValue)));
    const parsed = JSON.parse(jsonString);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error('Failed to decode bytes to array:', error);
    return [];
  }
}

/**
 * DropdownFieldRenderer - Preact component that bridges to React components
 */
export function DropdownFieldRenderer(props) {
  const {
    disabled,
    errors = [],
    field,
    readonly,
    value,
    onChange,
    formData = {}
  } = props;

  const { formId } = useContext(FormContext);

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
    dropdown_config = {},
    validate = {}
  } = field;

  const instanceId = useRef(componentInstanceId()).current;
  const fieldId = prefixId(id, formId);
  const containerId = `${fieldId}-dropdown-container-${instanceId}`;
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

    const { Component, props: ownProps, message } = selectComponentAndProps(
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
    const componentProps = {
      ...ownProps,
      invalid: errors.length > 0,
      required: validate?.required === true,
      ariaLabelledby: fieldId // id of the <Label> below
    };

    let rootData = reactRoots.get(containerId);

    try {
      if (!rootData) {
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
          const errorMessage = message || '⚠️ Unsupported dropdown configuration';
          const errorStyle = message
            ? 'color: var(--ui-color-text-warning); background-color: var(--ui-color-warning-bg); border: 1px solid var(--ui-color-warning); padding: 12px; border-radius: 4px; font-size: 13px;'
            : 'color: red; padding: 8px;';

          container.innerHTML = `<div style="${errorStyle}">${errorMessage}</div>`;
        }
      } else {
        rootData.mounted = true;
        if (Component) {
          rootData.root.render(React.createElement(Component, componentProps));
        } else {
          const errorMessage = message || '⚠️ Unsupported dropdown configuration';
          const errorStyle = message
            ? 'color: var(--ui-color-text-warning); background-color: var(--ui-color-warning-bg); border: 1px solid var(--ui-color-warning); padding: 12px; border-radius: 4px; font-size: 13px;'
            : 'color: red; padding: 8px;';

          container.innerHTML = `<div style="${errorStyle}">${errorMessage}</div>`;
        }
      }
    } catch (error) {
      console.error(`Error rendering React component for ${containerId}:`, error);
    }
  }, [containerId, id, field, value, onChange, disabled, readonly, errors, formData, instanceId, fieldId]);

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
              const containerStillExists = document.getElementById(containerId);

              if (containerStillExists && containerStillExists.parentNode) {
                currentRootData.root.unmount();
              }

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
    <div class="fjs-form-field fjs-form-field-dropdown ${errors.length > 0 ? 'fjs-has-errors' : ''} ${disabled ? 'fjs-disabled' : ''} ${readonly ? 'fjs-readonly' : ''}">
      <${Label} 
        id=${fieldId}
        label=${label} 
        required=${validate?.required || false} />
      <div 
        id=${containerId} 
        class="fjs-enhanced-dropdown-container ${errors.length > 0 ? 'has-error' : ''}"
      ></div>
      <${Description} description=${description} />
      <${Errors} errors=${errors} id=${errorMessageId} />
    </div>
  `;
}

DropdownFieldRenderer.$inject = ['formFieldRegistry', 'formData'];

function selectComponentAndProps(field, value, onChange, disabled, readonly, errors, formData, fieldId) {
  const config = field.dropdown_config || {};

  // ========== 1. STATIC/MANUAL DROPDOWNS ==========
  if (config.data_source === 'manual' && Array.isArray(config.static_values)) {
    let staticOptions = config.static_values || [];
    const effectiveDisabled = disabled;
    const handleChange = (newValue) => {
      onChange(newValue);
    };
    const priorityMode = config.priority_mode !== false;

    return {
      Component: FormStaticSelectDropdown,
      props: {
        formData,
        options: staticOptions,
        filterOptions: config.conditional_rules,
        priorityMode: priorityMode,
        mode: config.is_multi ? 'multi' : 'single',
        searchable: config.is_searchable !== false,
        disabled: effectiveDisabled,
        readOnly: readonly,
        defaults: config.is_multi ? parseMultiSelectValue(value) : value,  // ✅ USES NEW PARSER
        onChangeValue: handleChange,
        inputId: fieldId || `dropdown-${field.key}`,
        allowEmpty: !!config.allow_empty,
      }
    };
  }

  // ========== 1b. BINDING VALUE DROPDOWNS ==========
  if (config.data_source === 'binding_value') {
    if (!field.feelExpression || !String(field.feelExpression).trim()) {
      return {
        Component: null,
        props: {},
        message: 'Set Binding under Form Logics (e.g. =groups) to provide options for this dropdown →'
      };
    }

    const bindingOptions = Array.isArray(formData?.[`${field.key}_binding_options`])
      ? formData[`${field.key}_binding_options`]
      : [];

    return {
      Component: FormStaticSelectDropdown,
      props: {
        formData,
        options: bindingOptions,
        filterOptions: [],
        priorityMode: config.priority_mode !== false,
        mode: config.is_multi ? 'multi' : 'single',
        searchable: config.is_searchable !== false,
        disabled,
        readOnly: readonly,
        defaults: config.is_multi ? parseMultiSelectValue(value) : value,
        onChangeValue: (newValue) => onChange(newValue),
        inputId: fieldId || `dropdown-${field.key}`,
        allowEmpty: !!config.allow_empty,
      }
    };
  }

  // ========== 2. API-BASED DROPDOWNS ==========
  const apiConfig = resolveApiConfig(config, formData);

  if (!apiConfig) {
    if (config.data_source === 'predefined_apis' && !config.predefined_api_details) {
      return {
        Component: null,
        props: {},
        message: 'Please select a Predefined API from the properties panel on the right →'
      };
    }

    if (config.data_source === 'api_options' && !config.hierarchical_category_id) {
      return {
        Component: null,
        props: {},
        message: 'Please select an API List from the properties panel on the right →'
      };
    }

    console.error(`Unknown data source: ${config.data_source}`);
    return { Component: null, props: {} };
  }

  const apiInfo = {
    endpoint: apiConfig.url,
    label: apiConfig.labelField,
    search_key: apiConfig.search_key,
    page_size_key: apiConfig.page_size_key,
    page_key: apiConfig.page_key,
    first_page: apiConfig.first_page,
    offset_key: apiConfig.offset_key,
    result_key: apiConfig.result_key,
    total_key: apiConfig.total_key,
    parentFilter: apiConfig.parentFilter,
    value: apiConfig.labelField,
    name: field.key,
    fields: apiConfig.fields,
    fieldsRaw: apiConfig.fieldsRaw,
    field_mappings: apiConfig.field_mappings,
    headers: apiConfig.headers,
  };

  let filterOptions = [...(config.filter_options || [])];

  if (config.predefined_parent_field_key && config.predefined_filter_key) {
    filterOptions.push({
      fieldKey: config.predefined_parent_field_key,
      filterKey: config.predefined_filter_key
    });
  }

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

  // 2a. MEGA DROPDOWN VARIANTS
  if (config.is_mega_dropdown) {
    if (config.is_multi) {
      return {
        Component: FormMultiMegaDropdown,
        props: {
          field,
          formData,
          apiInfo,
          filterOptions: filterOptions,
          hasFilterOptions: hasFilterOptions,
          inputId: fieldId || `dropdown-${field.key}`,
          title: field.label || 'Select Options',
          disabled: effectiveDisabled,
          readOnly: readonly,
          defaultValue: parseMultiSelectValue(value),  // ✅ USES NEW PARSER
          onChangeValue: handleChange,
          searchable: config.is_searchable !== false,
        }
      };
    } else {
      return {
        Component: FormSingleMegaDropdown,
        props: {
          field,
          formData,
          apiInfo,
          filterOptions: filterOptions,
          hasFilterOptions: hasFilterOptions,
          inputId: fieldId || `dropdown-${field.key}`,
          title: field.label || 'Select Option',
          disabled: effectiveDisabled,
          readOnly: readonly,
          defaultValue: value,
          onChangeValue: handleChange,
          searchable: config.is_searchable !== false,
          allowEmpty: !!config.allow_empty,
        }
      };
    }
  }

  // 2b. REGULAR API DROPDOWNS (NON-MEGA)
  if (config.is_multi) {
    return {
      Component: FormApiMultiSelectDropdown,
      props: {
        field,
        formData,
        apiInfo,
        value: parseMultiSelectValue(value),  // ✅ USES NEW PARSER
        onChange: handleChange,
        filterOptions: filterOptions,
        hasFilterOptions: hasFilterOptions,
        disabled: effectiveDisabled,
        readOnly: readonly,
        searchable: config.is_searchable !== false,
      }
    };
  } else {
    return {
      Component: FormApiSingleSelectDropdown,
      props: {
        field,
        formData,
        apiInfo,
        value: value || null,
        onChange: handleChange,
        filterOptions: filterOptions,
        hasFilterOptions: hasFilterOptions,
        disabled: effectiveDisabled,
        readOnly: readonly,
        placeholder: config.placeholder || 'Select Option',
        searchable: config.is_searchable !== false,
        allowEmpty: !!config.allow_empty,
      }
    };
  }
}

function resolveApiConfig(config, formData) {
  const dataSource = config.data_source;

  if (!dataSource || dataSource === 'manual') {
    return null;
  }

  if (dataSource === 'predefined_apis') {
    const apiDetails = config.predefined_api_details;

    if (!apiDetails) {
      console.error('❌ [Predefined API] No API details found in config. Please select an API from the properties panel.');
      return null;
    }

    if (!apiDetails.endpoint && !apiDetails.url) {
      console.error('❌ [Predefined API] Missing endpoint/url in API details:', apiDetails);
      return null;
    }

    return {
      url: apiDetails.endpoint || apiDetails.url,
      labelField: apiDetails.label || apiDetails.labelField || 'name',
      valueField: apiDetails.value || apiDetails.valueField || 'id',
      search_key: apiDetails.search_key || 'search',
      page_size_key: apiDetails.page_size_key || 'page_size',
      page_key: apiDetails.page_key,
      first_page: apiDetails.first_page,
      offset_key: apiDetails.offset_key,
      result_key: apiDetails.result_key,
      total_key: apiDetails.total_key,
      fields: getDisplayFieldKeys(apiDetails),
      fieldsRaw: apiDetails.fields,
      field_mappings: apiDetails.field_mappings,
      headers: apiDetails.headers || {}
    };
  }

  if (dataSource === 'api_options' && config.hierarchical_category_id) {
    const categoryId = config.hierarchical_category_id;
    const url = services['forms'];

    return {
      url: `${url}api/v1/hierarchical-data/categories/${categoryId}/values`,
      labelField: 'value',
      valueField: 'value',
      fields: ['value'],
      search_key: "search_term",
      page_size_key: "limit",
      page_key: "page",
      first_page: 1,
      total_key: "total",
      result_key: "data",
      parentFilter: "parent_filter"
    };
  }

  if (dataSource === 'api_options') {
    const url = services['forms'];
    return {
      url: `${url}api/v1/hierarchical-data/categories/00000000-0000-0000-0000-000000000000/values?active_only=true`,
      labelField: 'value',
      valueField: 'value',
      fields: ['value'],
      search_key: "search_term",
      page_size_key: "limit",
      page_key: "page",
      first_page: 1,
      total_key: "total",
      result_key: "data",
      parentFilter: "parent_filter"
    };
  }

  return null;
}

const DropdownIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" style="vertical-align: middle; margin: 0px auto;"><path id="Icon" stroke="#666666" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" d="M16.7 3H8.3C6.61984 3 5.77976 3 5.13803 3.21799C4.57354 3.40973 4.1146 3.71569 3.82698 4.09202C3.5 4.51984 3.5 5.0799 3.5 6.2V10.3333C3.5 10.9533 3.5 11.2633 3.60222 11.5176C3.87962 12.2078 4.68827 12.7469 5.72354 12.9319C6.10504 13 6.57002 13 7.49996 13H7.5H14.1837H16.7H16.7C18.3802 13 19.2202 13 19.862 12.782C20.4265 12.5903 20.8854 12.2843 21.173 11.908C21.5 11.4802 21.5 10.9201 21.5 9.8V6.2C21.5 5.0799 21.5 4.51984 21.173 4.09202C20.8854 3.71569 20.4265 3.40973 19.862 3.21799C19.2202 3 18.3802 3 16.7 3Z"></path><path id="Icon" stroke="#666666" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" d="M12.5 6.63623L15.5 9.3635L18.5 6.63623"></path><path id="Icon" stroke="#666666" stroke-width="1.5" stroke-linecap="round" d="M3.5 17H13.5"></path><path id="Icon" stroke="#666666" stroke-width="1.5" stroke-linecap="round" d="M3.5 21H10.5"></path></svg>`;

DropdownFieldRenderer.config = {
  type: dropdownType,
  label: 'Dropdown',
  group: 'selection',
  keyed: true,
  iconUrl: `data:image/svg+xml,${encodeURIComponent(DropdownIcon)}`,
  propertiesPanelEntries: ['key', 'label', 'description', 'disabled', 'readonly'],

  create: function (options = {}) {
    return {
      type: dropdownType,
      label: options.label || 'Dropdown',
      key: options.key || undefined,
      dropdown_config: {
        is_multi: false,
        is_searchable: true,
        is_mega_dropdown: false,
        data_source: 'manual',
        filter_options: [],
        conditional_rules: [],
        priority_mode: true,
        static_values: []
      },
      values: [],
      ...options
    };
  }
};