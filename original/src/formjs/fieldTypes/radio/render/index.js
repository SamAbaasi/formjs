// /formjs/fieldTypes/radio/render/index.js

import { Radio } from '@bpmn-io/form-js';
import { useState, useEffect } from 'preact/hooks';
import { applyConditionalRules, cleanSelectedValues } from '@/formjs/utils/conditionalRules';

class CustomRadioField {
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
    const RadioWrapper = (props) => {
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
      const config = props.field.radio_config || {};
      
      if (config.conditional_rules && config.conditional_rules.length > 0) {
        const priorityMode = config.priority_mode !== false; // Default true
        
        filteredValues = applyConditionalRules(
          props.field.values || [],
          config.conditional_rules,
          formData,
          props.field.key,
          priorityMode // Pass the mode
        );
        
        // Clear value if it's not in the filtered options
        if (props.value && filteredValues.length > 0) {
          const cleanedValue = cleanSelectedValues(props.value, filteredValues, false);
          
          if (cleanedValue !== props.value) {
            // Clear the value
            setTimeout(() => {
              props.onChange({ field: props.field.key, value: undefined });
            }, 0);
          }
        }
      }
      
      // Create modified field with filtered values
      const modifiedField = {
        ...props.field,
        values: filteredValues
      };
  
      
      // Render original Radio component with filtered values
      return Radio({ ...props, field: modifiedField, formData });
    };
    
    // ✅ CRITICAL: Copy config from original Radio
    if (Radio.config) {
      RadioWrapper.config = Radio.config;
    }
    
    // Register the wrapper
    formFields.register('radio', RadioWrapper);
  }
}

CustomRadioField.$inject = ['formFields', 'eventBus'];

export default {
  __init__: ['customRadioField'],
  customRadioField: ['type', CustomRadioField]
};