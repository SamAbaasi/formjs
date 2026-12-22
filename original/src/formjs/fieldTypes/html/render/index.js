// /formjs/fieldTypes/html/render/index.js

import { Html } from '@bpmn-io/form-js';
import { useState, useEffect } from 'preact/hooks';
import { html } from 'diagram-js/lib/ui';

class CustomHtmlField {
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
    
    const HtmlWrapper = (props) => {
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
      
      // ✅ Get dynamic content from formData if key exists
      let content = props.field.content || '';
      
      if (props.field.key && formData[props.field.key]) {
        content = formData[props.field.key];
      }
      
      // Create modified field with dynamic content
      const modifiedField = {
        ...props.field,
        content: content
      };
      
      // Render original Html component with dynamic content
      return Html({ ...props, field: modifiedField });
    };
    
    // Copy config from original Html
    if (Html.config) {
      HtmlWrapper.config = Html.config;
    }
    
    formFields.register('html', HtmlWrapper);
  }
}

CustomHtmlField.$inject = ['formFields', 'eventBus'];

export default {
  __init__: ['customHtmlField'],
  customHtmlField: ['type', CustomHtmlField]
};