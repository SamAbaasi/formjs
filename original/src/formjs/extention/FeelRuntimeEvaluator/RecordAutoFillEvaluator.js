// /formjs/extention/FeelRuntimeEvaluator/RecordAutoFillEvaluator.js

import { deploymentClient, engineClient } from '../../../utils/api';
import { evaluate } from '../FeelEngine';

export class RecordAutoFillEvaluator {
  constructor(eventBus, form, feelContextProvider) {
    this._eventBus = eventBus;
    this._form = form;
    this._feelContextProvider = feelContextProvider;
    this._evaluating = false;
    this._initialized = false;
    this._feelEngine = null;
    this._recordDataCache = new Map(); // Cache for fetched record data
    this._watchedFields = new Map(); // Map of watched field keys to dependent fields
    this._previousRecordIds = new Map(); // ✅ NEW: Track previous record IDs for each watched field
    this._currentRecordContext = null; // ✅ NEW: Store record context

    // Debug toggle
    this._debug = true;

    // Initialize FEEL engine
    try {
      this._feelEngine = { evaluate };
    } catch (err) {
      console.warn(
        '%c[RecordAutoFillEvaluator] ⚠️ FEEL engine not available, using JS fallback',
        'color: #FF9800',
        err
      );
    }

    // Initialize on form init
    this._eventBus.on('form.init', () => {
      this._initialized = true;
      setTimeout(() => this._buildWatchMap(), 50);
    });
    this._eventBus.on('record.context.set', (event) => {
      this._currentRecordContext = event;
    });
    // Re-evaluate when data changes
    this._eventBus.on('changed', (event) => {
      if (!this._initialized || this._evaluating) return;
      
      // Check if any watched fields changed
      const changedData = event.data || {};
      const changedKeys = Object.keys(changedData);
      
      setTimeout(() => {
        if (!this._evaluating) {
          this.evaluateChangedFields(changedKeys);
        }
      }, 10);
    });

    // Rebuild watch map when schema changes
    this._eventBus.on('propertiesPanel.updated', () => {
      if (!this._initialized || this._evaluating) return;
      setTimeout(() => {
        if (!this._evaluating) this._buildWatchMap();
      }, 50);
    });
  }
/**
 * ✅ UPDATED: Get current record ID from context or form
 */
_getCurrentRecordId() {
  try {
    // Strategy 1: Use record context from event
    if (this._currentRecordContext?.record_id) {
      return this._currentRecordContext.record_id;
    }
    
    // Strategy 2: Check externalData
    const externalData = this._form._options?.externalData || {};
    if (externalData.record_id) {
      return externalData.record_id;
    }
    
    // Strategy 3: Check form state data
    const formData = this._form._state?.data || {};
    if (formData.record_id) {
      return formData.record_id;
    }
    
    if (formData.record?.record_id) {
      return formData.record.record_id;
    }
    
    if (this._debug) {
      console.warn('[RecordAutoFillEvaluator] No record_id found');
    }
    
    return null;
  } catch (err) {
    console.error('[RecordAutoFillEvaluator] Error getting record ID:', err);
    return null;
  }
}
  // Helper to recursively collect all components including nested ones in groups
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
   * Build a map of watched fields to dependent fields
   */
  _buildWatchMap() {
    this._watchedFields.clear();

    if (!this._form || !this._form._state || !this._form._state.schema) {
      console.warn('[RecordAutoFillEvaluator] 🚫 No form, state, or schema available');
      return;
    }

    const schema = this._form._state.schema;
    const components = this._getAllComponents(schema?.components || []);

    components.forEach((component) => {
      if (!component.key) return;

      const config = component.recordAutoFillLogic;
      if (!config) return;

      if (config.behavior === 'another_record' && config.recordFieldKey) {
        // Extract the actual field key from FEEL expression
        let watchKey = config.recordFieldKey;
        if (watchKey.startsWith('=')) {
          watchKey = watchKey.substring(1).trim();
        }

        // Add this component to the list of fields that depend on watchKey
        if (!this._watchedFields.has(watchKey)) {
          this._watchedFields.set(watchKey, []);
        }
        this._watchedFields.get(watchKey).push(component);
      }
    });
  }

  /**
   * ✅ NEW: Get dependent field keys for a watched field
   */
  _getDependentFieldKeys(watchedFieldKey) {
    const dependentComponents = this._watchedFields.get(watchedFieldKey) || [];
    return dependentComponents.map(comp => comp.key);
  }

  /**
   * ✅ NEW: Reset fields that depend on a watched field
   */
  _resetDependentFields(watchedFieldKey, data) {
    const dependentKeys = this._getDependentFieldKeys(watchedFieldKey);
    const updates = {};
    
    dependentKeys.forEach(key => {
      updates[key] = null; // or '' depending on your preference
    });
    
    if (Object.keys(updates).length > 0) {
      const newData = { ...data, ...updates };
      this._form._setState({ data: newData });
    }
    
    return updates;
  }

  /**
   * Evaluate fields that depend on changed fields (NOW ASYNC)
   */
  async evaluateChangedFields(changedKeys) {
    if (!changedKeys || changedKeys.length === 0) return;

    this._evaluating = true;

    try {
      const data = this._form._state.data || {};
      const updates = {};
      const evaluationPromises = [];
      const componentKeys = [];

      changedKeys.forEach((changedKey) => {
        // Check if this field is being watched
        const dependentComponents = this._watchedFields.get(changedKey);
        
        if (dependentComponents && dependentComponents.length > 0) {
          // ✅ NEW: Check if record ID has changed
          const currentRecordId = this._extractRecordId(data[changedKey]);
          const previousRecordId = this._previousRecordIds.get(changedKey);
          
  
          // ✅ NEW: If record ID changed, reset dependent fields first
          if (previousRecordId !== currentRecordId) {
            // Reset all dependent fields
            this._resetDependentFields(changedKey, data);
            
            // Update tracked record ID
            this._previousRecordIds.set(changedKey, currentRecordId);
          }
          
          // Only proceed with evaluation if there's a valid record ID
          if (currentRecordId) {
            dependentComponents.forEach((component) => {
              componentKeys.push(component.key);
              evaluationPromises.push(this._evaluateRecordAutoFill(component, data));
            });
          } else if (this._debug) {
            //
          }
        }
      });

      // Wait for all async evaluations to complete
      if (evaluationPromises.length > 0) {
        const results = await Promise.all(evaluationPromises);
        
        // Build updates object
        results.forEach((result, index) => {
          if (result !== null && result !== undefined) {
            const componentKey = componentKeys[index];
            updates[componentKey] = result;
          }
        });

        // Apply updates if any
        if (Object.keys(updates).length > 0) {
          const currentData = this._form._state.data || {};
          const newData = { ...currentData, ...updates };
          this._form._setState({ data: newData });
        }
      }
    } catch (err) {
      console.error('[RecordAutoFillEvaluator] ❌ Error:', err);
    } finally {
      // Add delay before allowing next evaluation to prevent loops
      setTimeout(() => {
        this._evaluating = false;
      }, 100);
    }
  }

  /**
   * Extract record reference from value (process instance id, record_uid, or record_number)
   */
  _extractRecordId(recordSelection) {
    if (!recordSelection) {
      return null;
    }

    if (typeof recordSelection === 'string') {
      return recordSelection;
    }

    return (
      recordSelection.record_id ||
      recordSelection.record_uid ||
      recordSelection.record_number ||
      null
    );
  }

  /**
   * Camunda process instance IDs are UUIDs; record numbers look like REC-20260101-00001
   */
  _isProcessInstanceId(recordRef) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      String(recordRef || '')
    );
  }

  /**
   * Resolve record_number (business key) to record_uid (process instance id)
   */
  async _resolveRecordUid(recordRef) {
    if (!recordRef) {
      return null;
    }

    if (this._isProcessInstanceId(recordRef)) {
      return recordRef;
    }

    const cacheKey = `uid_${recordRef}`;
    if (this._recordDataCache.has(cacheKey)) {
      return this._recordDataCache.get(cacheKey);
    }

    try {
      const response = await deploymentClient.get(
        `/camunda/records/by-number/${encodeURIComponent(recordRef)}`
      );
      const payload = response?.data || response;
      const uid = payload?.record_uid || payload?.record_id || null;

      if (uid) {
        this._recordDataCache.set(cacheKey, uid);
      } else if (this._debug) {
        console.warn(
          `[RecordAutoFillEvaluator] No record found for record_number: ${recordRef}`
        );
      }

      return uid;
    } catch (err) {
      console.error(
        `[RecordAutoFillEvaluator] ❌ Failed to resolve record uid for ${recordRef}:`,
        err
      );
      return null;
    }
  }

  /**
   * Normalize different record/variable API shapes to { data: { variables: [{ name, value }] } }
   */
  _normalizeVariablesPayload(recordData) {
    let variables = [];

    if (Array.isArray(recordData?.data?.variables)) {
      variables = recordData.data.variables;
    } else if (Array.isArray(recordData?.variables)) {
      variables = recordData.variables;
    } else if (Array.isArray(recordData?.items)) {
      // /camunda/records/{id}/variables/history
      variables = recordData.items.map((item) => {
        const versions = item.versions || [];
        const latest = versions.length ? versions[versions.length - 1] : null;
        return {
          name: item.variable_name,
          value: latest?.value,
        };
      });
    } else if (Array.isArray(recordData)) {
      // Camunda /history/detail variableUpdate list
      const variableMap = new Map();

      recordData.forEach((item) => {
        if (item?.type && item.type !== 'variableUpdate') {
          return;
        }

        const name = item.variableName || item.name;
        if (!name) {
          return;
        }

        const time = item.time ? new Date(item.time).getTime() : 0;
        const existing = variableMap.get(name);

        if (!existing || time >= existing.time) {
          variableMap.set(name, {
            name,
            value: item.value,
            time,
          });
        }
      });

      variables = Array.from(variableMap.values());
    }

    return {
      data: {
        variables: variables.map((variable) => ({
          name: variable.name,
          value:
            variable.value !== undefined ? variable.value : variable.latest_value,
        })),
      },
    };
  }

/**
 * Evaluate record auto-fill for a single component (NOW ASYNC)
 */
async _evaluateRecordAutoFill(component, data) {
  const config = component.recordAutoFillLogic;
  if (!config) return null;

  try {
    // ✅ AWAIT the async condition check
    if (config.condition) {
      const conditionResult = await this._evaluateCondition(config.condition, data);
      
      // If condition is false, don't proceed with auto-fill
      if (!conditionResult) {
        return null;
      }
    }

    if (config.behavior === 'current_record') {
      return this._evaluateCurrentRecord(config, data);
    } else if (config.behavior === 'another_record') {
      return await this._evaluateAnotherRecord(config, data, component);
    }
  } catch (err) {
    console.error(`[RecordAutoFillEvaluator] Error evaluating ${component.key}:`, err);
    return null;
  }

  return null;
}

/**
 * ✅ NEW: Fetch full record data (with caching) - used for condition evaluation
 */
async _fetchFullRecordData(recordId) {
  // Check cache first - use a different cache key for full record data
  const cacheKey = `full_${recordId}`;
  
  if (this._recordDataCache.has(cacheKey)) {
    return this._recordDataCache.get(cacheKey);
  }

  try {
    const response = await deploymentClient.get(`/workflow-engine/records/${recordId}`);
    const recordData = response?.data || response;
    
    // Cache the result
    this._recordDataCache.set(cacheKey, recordData);
  

    return recordData;
  } catch (err) {
    console.error(`[RecordAutoFillEvaluator] ❌ Failed to fetch full record ${recordId}:`, err);
    return null;
  }
}

/**
 * ✅ UPDATED: Evaluate condition with cached record data
 */
async _evaluateCondition(conditionExpr, data) {
  if (!conditionExpr) return true;

  try {
    const recordId = this._getCurrentRecordId();
    
    let evaluationContext = { ...data }; // Start with form data
    
    if (recordId) {
      // ✅ Use cached method - single API call
      const recordData = await this._fetchFullRecordData(recordId);
      
      if (recordData?.record) {
        // ✅ 1. Flatten record properties
        const flattenedRecord = {};
        
        Object.entries(recordData.record).forEach(([key, value]) => {
          // Skip undefined keys
          if (key === 'undefined' || key.startsWith('undefined_')) {
            return;
          }
          
          // Only add if key doesn't exist in form data or form data value is null/undefined
          if (!(key in evaluationContext) || evaluationContext[key] == null) {
            flattenedRecord[key] = value;
          }
        });
        
        // ✅ 2. Add flattened record properties
        evaluationContext = {
          ...evaluationContext,
          ...flattenedRecord
        };
        
        // ✅ 3. Add variables directly (form fields take priority)
        if (Array.isArray(recordData.variables)) {
          recordData.variables.forEach(variable => {
            // Only add if not already in context (form fields take priority)
            if (!(variable.name in evaluationContext)) {
              evaluationContext[variable.name] = variable.latest_value;
            }
          });
        }
        
        // ✅ 4. Add nested objects for advanced use
        evaluationContext.record = recordData.record;
        evaluationContext.variables = recordData.variables;
      }
    }
    
    // Evaluate with the enhanced context
    const result = this.evaluateFeel(conditionExpr, evaluationContext);
    
    
    return !!result;
    
  } catch (err) {
    console.error('[RecordAutoFillEvaluator] Error evaluating condition:', err);
    return false;
  }
}

/**
 * Fetch record variables for another-record autofill (with caching).
 * Accepts process instance id (record_uid) or record_number (business key).
 * Uses Camunda engine history (same source as Record Detail) because
 * /workflow-engine/records/{id} and /camunda/.../variables/history are not available
 * on the search API gateway.
 */
async _fetchRecordData(recordId) {
  if (this._recordDataCache.has(recordId)) {
    return this._recordDataCache.get(recordId);
  }

  try {
    const recordUid = await this._resolveRecordUid(recordId);
    if (!recordUid) {
      return null;
    }

    const response = await engineClient.get('/history/detail', {
      params: {
        processInstanceId: recordUid,
        variableUpdates: true,
        deserializeValues: false,
      },
    });

    const raw = response?.data || response;
    const normalized = this._normalizeVariablesPayload(raw);

    this._recordDataCache.set(recordId, normalized);
    if (recordUid !== recordId) {
      this._recordDataCache.set(recordUid, normalized);
    }

    return normalized;
  } catch (err) {
    console.error(`[RecordAutoFillEvaluator] ❌ Failed to fetch record ${recordId}:`, err);
    return null;
  }
}

/**
 * Clear record data cache
 */
clearCache() {
  this._recordDataCache.clear();
  this._previousRecordIds.clear();
}

  /**
   * Evaluate current record mode
   */
  _evaluateCurrentRecord(config, data) {
    const fieldNameExpr = config.currentRecordFieldName;
    if (!fieldNameExpr) return null;

    try {
      // Evaluate the FEEL expression to get the field name
      const fieldName = this.evaluateFeel(fieldNameExpr, data);
      
      if (fieldName && data[fieldName] !== undefined) {
        return data[fieldName];
      }
    } catch (err) {
      console.error('[RecordAutoFillEvaluator] Error in current record mode:', err);
    }

    return null;
  }

/**
 * Evaluate another record mode (async, properly awaited)
 */
async _evaluateAnotherRecord(config, data, component) {
  const { recordFieldKey, recordType, recordPhase, fieldName, populateOptions } = config;

  if (!recordFieldKey || !recordType || !recordPhase || !fieldName) {
    if (this._debug) {
      console.warn('[RecordAutoFillEvaluator] Incomplete configuration for another_record mode');
    }
    return null;
  }

  try {
    // 1. Extract the field key from the FEEL expression
    let watchFieldKey = recordFieldKey;
    if (watchFieldKey.startsWith('=')) {
      watchFieldKey = watchFieldKey.substring(1).trim();
    }

    // 2. Get the record selection from form data using the field key
    const recordSelection = data[watchFieldKey];
    if (!recordSelection) {
      return null;
    }

    // 3. Extract record_id (could be string or object)
    const recordId = this._extractRecordId(recordSelection);
    if (!recordId) {
      console.warn('[RecordAutoFillEvaluator] Could not extract record_id from selection:', recordSelection);
      return null;
    }

    // 4. Fetch record data (with caching)
    const recordData = await this._fetchRecordData(recordId);
    if (!recordData) {
      return null;
    }

    // 5. Find the variable by fieldName
    const variables = recordData.data.variables || [];
    const variable = variables.find(v => v.name === fieldName);
    
    if (variable) {
      let value = variable.value;
      
      // Handle special values
      if (value === '!emptyString!') {
        value = '';
      }
    
      // Check if this should populate options for dropdown, checklist, or radio
      if (populateOptions && ['dropdown', 'checklist', 'radio'].includes(component.type)) {
        // Populate options based on component type
        if (component.type === 'dropdown') {
          this._populateDropdownOptions(component, value);
        } else if (component.type === 'checklist') {
          this._populateChecklistOptions(component, value);
        } else if (component.type === 'radio') {
          this._populateRadioOptions(component, value);
        }
        
        return null; // Don't set a value, just update options
      }
      
      // Format value based on component type
      const formattedValue = this._formatValueForComponent(value, component);
      
      // For dropdowns, validate the value exists in options
      if (component.type === 'dropdown' && !this._isValidDropdownValue(formattedValue, component)) {
        if (this._debug) {
          console.warn(
            `[RecordAutoFillEvaluator] Value "${formattedValue}" not found in dropdown options for ${component.key}`
          );
        }
        return null;
      }
      
      return formattedValue;
    } else {
      if (this._debug) {
        console.warn(`[RecordAutoFillEvaluator] Field "${fieldName}" not found in record variables`);
      }
    }
  } catch (err) {
    console.error('[RecordAutoFillEvaluator] Error in another record mode:', err);
  }

  return null;
}

/**
 * Populate dropdown options from fetched values
 */
_populateDropdownOptions(component, values) {
  if (!Array.isArray(values)) {
    // Convert single value or parse JSON
    if (typeof values === 'string') {
      try {
        values = JSON.parse(values);
      } catch (err) {
        values = [values];
      }
    } else {
      values = [values];
    }
  }

  // Convert values to options format
  const options = values.map(value => ({
    label: this._formatLabel(value),
    value: String(value)
  }));

  // Update component's dropdown config
  if (component.dropdown_config) {
    component.dropdown_config.static_values = options;
    component.dropdown_config.data_source = 'manual';
    // Update schema
    this._updateComponentInSchema(component.id, { 
      dropdown_config: component.dropdown_config 
    });
    
    // Trigger form re-render
    this._eventBus.fire('field.updated', { field: component });
  }
}

/**
 * Populate checklist options from fetched values
 */
_populateChecklistOptions(component, values) {
  if (!Array.isArray(values)) {
    // Convert single value or parse JSON
    if (typeof values === 'string') {
      try {
        values = JSON.parse(values);
      } catch (err) {
        values = [values];
      }
    } else {
      values = [values];
    }
  }

  // Convert values to options format for checklist
  const options = values.map(value => ({
    label: this._formatLabel(value),
    value: String(value)
  }));

  // Update component's values array (checklist uses "values" property)
  component.values = options;
  
  // Update schema
  this._updateComponentInSchema(component.id, { values: options });
  
  // Trigger form re-render
  this._eventBus.fire('field.updated', { field: component });
}

/**
 * Populate radio options from fetched values
 */
_populateRadioOptions(component, values) {
  if (!Array.isArray(values)) {
    // Convert single value or parse JSON
    if (typeof values === 'string') {
      try {
        values = JSON.parse(values);
      } catch (err) {
        values = [values];
      }
    } else {
      values = [values];
    }
  }

  // Convert values to options format for radio
  const options = values.map(value => ({
    label: this._formatLabel(value),
    value: String(value)
  }));

  // Update component's values array (radio uses "values" property)
  component.values = options;

  // Update schema
  this._updateComponentInSchema(component.id, { values: options });
  
  // Trigger form re-render
  this._eventBus.fire('field.updated', { field: component });
}

/**
 * Helper to format value as a readable label
 */
_formatLabel(value) {
  const str = String(value);
  // Convert "option_1" to "Option 1", "value2" to "Value2", etc.
  return str
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Helper to update component in schema
 */
_updateComponentInSchema(componentId, updates) {
  const schema = this._form._state.schema;
  if (!schema || !schema.components) return;
  
  const component = this._findComponentInSchema(schema.components, componentId);
  if (component) {
    Object.assign(component, updates);
  }
}

/**
 * Helper to find component in schema recursively
 */
_findComponentInSchema(components, componentId) {
  for (const component of components) {
    if (component.id === componentId) {
      return component;
    }
    
    // Check nested components in groups
    if (component.type === 'group' && Array.isArray(component.components)) {
      const found = this._findComponentInSchema(component.components, componentId);
      if (found) return found;
    }
  }
  return null;
}

/**
 * Format value based on component type
 */
_formatValueForComponent(value, component) {
  const componentType = component.type;
  // Handle null/undefined
  if (value === null || value === undefined || value === '') {
    return null;
  }

  switch (componentType) {
    case 'textfield':
    case 'textarea':
      // Simple string types - return as is
      return value;

    case 'number':
      // Number field - convert to number if string
      if (typeof value === 'string') {
        const num = Number(value);
        return isNaN(num) ? value : num;
      }
      return value;

    case 'dropdown':
      // Check if it's a multi-select dropdown
      const dropdownConfig = component.dropdown_config;
      const isMulti = dropdownConfig?.is_multi || false;

      if (isMulti) {
        // Multi-select dropdown expects an array
        if (Array.isArray(value)) {
          return value;
        }
        // Try to parse if it's a JSON string
        if (typeof value === 'string') {
          try {
            const parsed = JSON.parse(value);
            if (Array.isArray(parsed)) {
              return parsed;
            }
          } catch (err) {
            // Not JSON, try comma-separated
            return value.split(',').map(v => v.trim()).filter(v => v);
          }
        }
        // Single value, wrap in array
        return [value];
      } else {
        // Single-select dropdown expects a string
        if (Array.isArray(value)) {
          // If we get an array, return the first value
          return value.length > 0 ? value[0] : null;
        }
        return String(value);
      }

    case 'select':
    case 'radio':
    case 'checkbox':
      // These need exact value match from their possible_values
      // Return the value as string
      return String(value);

    case 'datetime':
    case 'date':
    case 'time':
      // Datetime fields expect ISO format or specific date format
      if (typeof value === 'string') {
        try {
          // If it's "2025-11-01 00:00:00" format, convert to ISO
          if (value.match(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)) {
            const date = new Date(value.replace(' ', 'T'));
            
            if (componentType === 'date' || component.subtype === 'date') {
              // Return just the date part
              return date.toISOString().split('T')[0];
            } else if (componentType === 'time' || component.subtype === 'time') {
              // Return just the time part
              return date.toTimeString().split(' ')[0];
            } else {
              // Return full datetime
              return date.toISOString();
            }
          }
          
          // If it's just a date "2025-11-23", return as is
          if (value.match(/^\d{4}-\d{2}-\d{2}$/)) {
            return value;
          }
          
          // If already ISO or other valid format, return as is
          return value;
        } catch (err) {
          console.warn('[RecordAutoFillEvaluator] Could not parse datetime:', value, err);
          return value;
        }
      }
      return value;

    case 'checklist':
    case 'taglist':
      // These expect arrays
      if (Array.isArray(value)) {
        return value;
      }
      // Try to parse if it's a JSON string
      if (typeof value === 'string') {
        try {
          const parsed = JSON.parse(value);
          if (Array.isArray(parsed)) {
            return parsed;
          }
        } catch (err) {
          // Not JSON, try comma-separated
          return value.split(',').map(v => v.trim()).filter(v => v);
        }
      }
      return [value];

    case 'fileupload':
      // File upload expects array of file objects
      if (Array.isArray(value)) {
        return value;
      }
      if (typeof value === 'string') {
        try {
          const parsed = JSON.parse(value);
          return Array.isArray(parsed) ? parsed : [];
        } catch (err) {
          return [];
        }
      }
      return [];

    default:
      // For unknown types, return as is
      console.warn(`[RecordAutoFillEvaluator] Unknown component type: ${componentType}`);
      return value;
  }
}

/**
 * Check if value is valid for dropdown options
 */
_isValidDropdownValue(value, component) {
  if (component.type !== 'dropdown') {
    return true;
  }

  // Get dropdown values/options
  const dropdownConfig = component.dropdown_config;
  if (!dropdownConfig) {
    return true;
  }

  // Check static values
  if (dropdownConfig.data_source === 'manual' && dropdownConfig.static_values) {
    const validValues = dropdownConfig.static_values.map(opt => opt.value);
    
    // Handle multi-select validation
    if (dropdownConfig.is_multi && Array.isArray(value)) {
      // For multi-select, all values in the array must be valid
      return value.every(v => validValues.includes(v));
    }
    
    // Single-select validation
    return validValues.includes(value);
  }

  // For dynamic dropdowns (API-based), we can't validate here
  // Just return true and let the dropdown handle it
  return true;
}


  /**
   * Evaluate FEEL expression
   */
  evaluateFeel(expression, data) {
    if (!expression || typeof expression !== 'string') {
      return undefined;
    }

    try {
      let cleanExpr = expression.trim();
      if (cleanExpr.startsWith('=')) {
        cleanExpr = cleanExpr.substring(1).trim();
      }

      const context = this.prepareContext(data);

      if (this._feelEngine) {
        try {
          const result = this._feelEngine.evaluate('expression', cleanExpr, context);
          
          if (result !== null && result !== undefined) {
            return result;
          }
        } catch (feelErr) {
          console.warn(`FEEL evaluation failed, trying JavaScript: ${feelErr.message}`);
        }
      }

      return this.evaluateJavaScript(cleanExpr, context);
    } catch (err) {
      console.error(`FEEL eval error for "${expression}":`, err.message);
      return undefined;
    }
  }

  prepareContext(data) {
    return this._feelContextProvider.buildContext(data, {
      form: this._form,
      includeSchemaFields: false
    });
  }

  evaluateJavaScript(expression, context) {
    try {
      const keys = Object.keys(context);
      const values = Object.values(context);
      
      const fnBody = `
        'use strict';
        try {
          return (${expression});
        } catch (e) {
          console.error('Expression error:', e.message);
          return undefined;
        }
      `;
      
      const fn = new Function(...keys, fnBody);
      const result = fn(...values);
      
      return result;
    } catch (err) {
      console.error(`JavaScript eval error:`, err.message);
      return undefined;
    }
  }

  /**
   * Clear record data cache
   */
  clearCache() {
    this._recordDataCache.clear();
    this._previousRecordIds.clear(); // ✅ NEW: Also clear tracked record IDs
  }
}

RecordAutoFillEvaluator.$inject = ['eventBus', 'form', 'feelContextProvider'];