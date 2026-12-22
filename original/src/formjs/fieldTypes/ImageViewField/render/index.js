// render/index.js
import { ImageViewFieldRenderer, imageViewType } from './ImageViewFieldRenderer';
import { useState, useEffect } from 'preact/hooks';

class CustomFormFields {
  constructor(formFields, eventBus, injector) {
    this._eventBus = eventBus;
    // The Form instance is registered in form-js' DI container as `form`. The
    // uploader needs it to write the capture location back into the sibling
    // Task Submission fields.
    //
    // This module is also loaded into the FormEditor, whose injector registers
    // `formEditor` and never `form`. didi has no optional-dependency syntax, so
    // a hard `form` dependency there throws `No provider for "form"!` and takes
    // the whole builder down. Resolve it non-strictly instead: `undefined` in
    // the editor is fine, the uploader already guards on it.
    this._form = injector.get('form', false) || undefined;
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
    const ImageViewWrapper = (props) => {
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
      return ImageViewFieldRenderer({
        ...props,
        formData,
        eventBus: this._eventBus,  // ✅ Pass eventBus here
        form: this._form
      });
    };
    
    // ✅ CRITICAL: Copy config
    ImageViewWrapper.config = ImageViewFieldRenderer.config;
    
    formFields.register(imageViewType, ImageViewWrapper);
  }
}

CustomFormFields.$inject = ['formFields', 'eventBus', 'injector'];

export default {
  __init__: ['imageViewField'],
  imageViewField: ['type', CustomFormFields]
};