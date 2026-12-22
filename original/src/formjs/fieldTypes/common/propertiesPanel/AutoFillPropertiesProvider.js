// /formjs/fieldTypes/common/propertiesPanel/AutoFillPropertiesProvider.js

import { jsx, jsxs } from 'preact/jsx-runtime';
import { get } from 'min-dash';
import { useState, useEffect, useRef } from 'preact/hooks';
import { useService, useVariables } from '@bpmn-io/form-js';
import { FeelEntry } from '@/formjs/propertiesPanel';
import classnames from 'classnames';

// Import styles (reuse dropdown styles or create similar ones)
import styles from '@/formjs/fieldTypes/dropdown/propertiesPanel/DropdownPropertiesProvider.module.scss';
import { formsClient } from '../../../../utils/api.ts';
import { getDisplayFieldKeys } from '@/utils/apiSchemaMapper';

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
              children: loading ? 'Loading...' : (displayValue || '-- Select API --')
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
 * Auto Fill Properties Provider
 * Adds auto-fill functionality to textfield, number, and textarea components
 */
export class AutoFillPropertiesProvider {
  constructor(propertiesPanel, eventBus) {
    propertiesPanel.registerProvider(this, 500);
    this._eventBus = eventBus;
  }

  getGroups(field, editField) {
    return (groups) => {
      // Only apply to textfield, number, and textarea
      if (!['textfield', 'number', 'textarea', 'dropdown'].includes(field.type)) {
        return groups;
      }

      const generalGroup = groups.find(g => g.id === 'general');
      if (!generalGroup) {
        return groups;
      }

      // Add auto-fill configuration entries
      generalGroup.entries.push(...createAutoFillEntries(field, editField, this._eventBus));

      return groups;
    };
  }
}

AutoFillPropertiesProvider.$inject = ['propertiesPanel', 'eventBus'];

/**
 * Create auto-fill configuration entries
 */
function createAutoFillEntries(field, editField, eventBus) {
  // ✅ Generate unique field identifier
  const fieldId = field.id || field.key || 'unknown';

  const onChange = (key) => {
    return (value) => {
      const currentConfig = get(field, ['autoFillLogic']) || {};

      const newConfig = {
        ...currentConfig,
        [key]: value
      };

      // Reset dependent fields when API changes
      if (key === 'predefined_api_id') {
        newConfig.mapResult = '';
        newConfig.filterKey = '';
      }

      return editField(field, 'autoFillLogic', newConfig);
    };
  };

  const getValue = (key) => {
    return (element) => {
      const config = get(element || field, ['autoFillLogic']) || {};
      return config[key] || '';
    };
  };

  const entries = [
    {
      id: `autofill-section-header-${fieldId}`,  // ✅ Unique per field!
      component: AutoFillSectionHeader,
      field,
      isEdited: () => false
    },
    {
      id: `autofill-predefined-api-${fieldId}`,  // ✅ Unique per field!
      component: AutoFillPredefinedApiEntry,
      getValue: getValue('predefined_api_id'),
      setValue: onChange('predefined_api_id'),
      field,
      editField,
      isEdited: () => {
        const config = get(field, ['autoFillLogic']) || {};
        return !!config.predefined_api_id;
      }
    },
    {
      id: `autofill-map-result-${fieldId}`,  // ✅ Unique per field!
      component: AutoFillMapResultEntry,
      getValue: getValue('mapResult'),
      setValue: onChange('mapResult'),
      field,
      isEdited: () => {
        const config = get(field, ['autoFillLogic']) || {};
        return !!config.mapResult;
      }
    },
    {
      id: `autofill-filter-key-${fieldId}`,  // ✅ Unique per field!
      component: AutoFillFilterKeyEntry,
      getValue: getValue('filterKey'),
      setValue: onChange('filterKey'),
      field,
      isEdited: () => {
        const config = get(field, ['autoFillLogic']) || {};
        return !!config.filterKey;
      }
    },
    {
      id: `autofill-filter-by-${fieldId}`,  // ✅ Unique per field!
      component: AutoFillFilterByEntry,
      getValue: getValue('filterBy'),
      setValue: onChange('filterBy'),
      field,
      eventBus,
      isEdited: () => {
        const config = get(field, ['autoFillLogic']) || {};
        return !!config.filterBy;
      }
    }
  ];

  return entries;
}

/**
 * Auto Fill Section Header
 */
function AutoFillSectionHeader(props) {
  return jsxs("div", {
    class: styles.conditionalRulesGroup,
    style: "margin-top: 16px; padding: 12px; background: var(--ui-color-info-bg); border: 1px solid var(--ui-color-border-subtle); border-radius: var(--ui-surface-radius);",
    children: [
      jsx("div", {
        class: styles.conditionalRulesLabel,
        style: "font-weight: 600; font-size: 14px; color: var(--ui-color-link); margin-bottom: 4px;",
        children: "Auto Fill"
      }),
      jsx("div", {
        class: styles.conditionalInfo,
        children: "Configure API-based auto-fill for this field"
      })
    ]
  });
}

/**
 * Auto Fill Predefined API Entry
 */
function AutoFillPredefinedApiEntry(props) {
  const { field, getValue, setValue, id, editField } = props;
  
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
        // notify.success(`Loaded ${options.length} predefined APIs`, 3000);
        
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
      const currentConfig = get(field, ['autoFillLogic']) || {};
      const newConfig = {
        ...currentConfig,
        predefined_api_id: selectedId,
        predefined_api_details: selectedOption.apiData,
        endpoint: selectedOption.apiData.endpoint || selectedOption.apiData.url,
        // Reset dependent fields
        mapResult: '',
        filterKey: ''
      };
      
      editField(field, 'autoFillLogic', newConfig);
      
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

 return SearchableSelect({  // Changed from SelectEntry
    element: field,
    getValue,
    id,
    label: 'Select Predefined API',
    description: 'Choose API to use for auto-fill',
    getOptions,
    setValue: handleSetValue,
    loading,
    placeholder: "Search APIs...",  // Custom placeholder
    tooltip: 'Select the API schema to use for auto-filling this field'
  });
}

/**
 * Auto Fill Map Result Entry
 */
function AutoFillMapResultEntry(props) {
  const { field, getValue, setValue, id } = props;
  
  const config = get(field, ['autoFillLogic']) || {};
  const apiDetails = config.predefined_api_details;
  
  const [mapOptions, setMapOptions] = useState([]);

  useEffect(() => {
    if (!apiDetails) {
      setMapOptions([]);
      return;
    }

    let options = [];
    
    if (apiDetails.fields && apiDetails.fields.trim()) {
      const flatKeys = getDisplayFieldKeys(apiDetails);
      options = flatKeys.map(key => ({
        value: key,
        label: key
      }));
    }
    
    setMapOptions(options);
    
    if (options.length > 0) {
      // notify.success(`Loaded ${options.length} field(s) for mapping`, 3000);
    }
  }, [apiDetails]);

  const getOptions = () => {
    if (!apiDetails) {
      return [{ value: '', label: 'Select an API first' }];
    }
    if (mapOptions.length === 0) {
      return [{ value: '', label: 'No model fields available' }];
    }
    return [
      { value: '', label: '-- Select Field to Map --' },
      ...mapOptions
    ];
  };

  return SearchableSelect({  // Changed from SelectEntry
    element: field,
    getValue,
    id,
    label: 'Map Result',
    description: 'Select which API field to use for auto-fill',
    getOptions,
    setValue,
    disabled: !apiDetails,
    placeholder: "Search fields...",  // Added placeholder
    tooltip: 'The field from the API response that will be used to fill this input'
  });
}

/**
 * Auto Fill Filter Key Entry
 */
function AutoFillFilterKeyEntry(props) {
  const { field, getValue, setValue, id } = props;
  
  const config = get(field, ['autoFillLogic']) || {};
  const apiDetails = config.predefined_api_details;
  
  const [filterOptions, setFilterOptions] = useState([]);

  useEffect(() => {
    if (!apiDetails) {
      setFilterOptions([]);
      return;
    }

    let options = [];
    
    if (apiDetails.filter_fields && apiDetails.filter_fields.trim()) {
      // Split by comma and create options
      const fields = apiDetails.filter_fields.split(',').map(f => f.trim()).filter(f => f);
      options = fields.map(field => ({
        value: field,
        label: field
      }));
    } else if (apiDetails.label) {
      // Use label as fallback
      options = [{
        value: apiDetails.label,
        label: apiDetails.label
      }];
    }
    
    setFilterOptions(options);
    
    if (options.length > 0) {
      // notify.success(`Loaded ${options.length} filter field(s)`, 3000);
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
      { value: '', label: '-- Select Filter Key --' },
      ...filterOptions
    ];
  };

  return SearchableSelect({  // Changed from SelectEntry
    element: field,
    getValue,
    id,
    label: 'Filter Key',
    description: 'Select which field to use for filtering',
    getOptions,
    setValue,
    disabled: !apiDetails,
    placeholder: "Search filter fields...",  // Added placeholder
    tooltip: 'The field key that will be used to filter results from the API'
  });
}

/**
 * Auto Fill Filter By Entry (FEEL Expression)
 */
function AutoFillFilterByEntry(props) {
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
    label: 'Filter By',
    description: 'FEEL expression to determine the filter value',
    tooltip: 'Enter a FEEL expression (e.g., =dropdown_category) to specify which field value to use for filtering. Use fx for expression editor.',
    inline: true,
    setValue,
    variables
  });
}

export default AutoFillPropertiesProvider;