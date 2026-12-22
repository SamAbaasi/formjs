// render/index.js
import { FileUploadFieldRenderer, fileUploadType } from './FileUploadFieldRenderer';
import { useState, useEffect } from 'preact/hooks';

class CustomFormFields {
  constructor(formFields, eventBus) {
    this._eventBus = eventBus;
    this._formData = {};
    
    // ✅ Store eventBus reference at module level for React components
    if (eventBus && eventBus._pendingFilesRef) {
      //
    } else if (eventBus) {
      // Initialize _pendingFilesRef if it doesn't exist
      eventBus._pendingFilesRef = { current: new Map() };
    }
    
    // Listen to changes and cache data
    this._eventBus.on('changed', (event) => {
      const newData = event.data || event.initialData || {};
      
      // Update cache
      if (Object.keys(newData).length > 0) {
        this._formData = newData;
      }
    });
    
    // ✅ Create wrapper that passes eventBus to React component
    const FileUploadWrapper = (props) => {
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
      
      // ✅ Pass eventBus to the renderer
      return FileUploadFieldRenderer({ 
        ...props, 
        formData,
        eventBus: this._eventBus  // ✅ Pass eventBus here
      });
    };
    
    // ✅ CRITICAL: Copy config
    FileUploadWrapper.config = FileUploadFieldRenderer.config;
    
    formFields.register(fileUploadType, FileUploadWrapper);
  }
}

CustomFormFields.$inject = ['formFields', 'eventBus'];

export default {
  __init__: ['fileUploadField'],
  fileUploadField: ['type', CustomFormFields]
};