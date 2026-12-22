// /formjs/fieldTypes/checklist/render/index.js

import { Checklist } from '@bpmn-io/form-js';
import { useState, useEffect } from 'preact/hooks';
import { applyConditionalRules, cleanSelectedValues } from '@/formjs/utils/conditionalRules';

class CustomChecklistField {
  constructor(formFields, eventBus) {
    this._eventBus = eventBus;
    this._formData = {};
    
    // Listen to changes and cache data
    this._eventBus.on('changed', (event) => {
      const newData = event.data || event.initialData || {};
      
      if (Object.keys(newData).length > 0) {
        this._formData = newData;
      }
    });
    
    // ✅ Create wrapper that injects formData
    const ChecklistWrapper = (props) => {
      const [formData, setFormData] = useState(this._formData);
      
      useEffect(() => {
        const handleChange = (event) => {
          const newData = event.data || event.initialData || {};
          
          if (Object.keys(newData).length > 0) {
            setFormData(newData);
          }
        };
        
        this._eventBus.on('changed', handleChange);
        
        return () => {
          this._eventBus.off('changed', handleChange);
        };
      }, []);
      
      // Apply conditional rules if present
      let filteredValues = props.field.values || [];
      const config = props.field.checklist_config || {};
      if (config.conditional_rules && config.conditional_rules.length > 0) {
        const priorityMode = config.priority_mode !== false; // Default true
        
        filteredValues = applyConditionalRules(
          props.field.values || [],
          config.conditional_rules,
          formData,
          props.field.key,
          priorityMode // Pass the mode
        );
        
        // Clean up selected values (remove hidden options)
        if (Array.isArray(props.value) && props.value.length > 0 && filteredValues.length > 0) {
          const cleanedValue = cleanSelectedValues(props.value, filteredValues, true);
          
          if (JSON.stringify(cleanedValue) !== JSON.stringify(props.value)) {
            // Update the value
            setTimeout(() => {
              props.onChange({ field: props.field.key, value: cleanedValue });
            }, 0);
          }
        }
      }
      
      // Create modified field with filtered values
      const modifiedField = {
        ...props.field,
        values: filteredValues
      };
      
      // Render original Checklist component with filtered values
      return Checklist({ ...props, field: modifiedField, formData });
    };
    
    // ✅ CRITICAL: Copy config from original Checklist
    if (Checklist.config) {
      ChecklistWrapper.config = Checklist.config;
    }
    
    // Register the wrapper
    formFields.register('checklist', ChecklistWrapper);
  }
}

CustomChecklistField.$inject = ['formFields', 'eventBus'];

export default {
  __init__: ['customChecklistField'],
  customChecklistField: ['type', CustomChecklistField]
};