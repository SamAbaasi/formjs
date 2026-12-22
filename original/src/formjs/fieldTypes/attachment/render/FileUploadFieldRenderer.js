// FileUploadFieldRenderer.js
import React from 'react';
import { createRoot } from 'react-dom/client';
import {
  Errors,
  Description,
  Label,
  useService,
  FormContext
} from '@bpmn-io/form-js';
import { html, useEffect, useLayoutEffect, useRef, useContext } from 'diagram-js/lib/ui';

import FileUpload from '@/formjs/components/FileUpload/FileUpload.tsx';

export const fileUploadType = 'fileupload';

const reactRoots = new Map();

const componentInstanceId = (() => {
  let counter = 0;
  return () => `instance-${++counter}`;
})();

// ✅ ADD: Helper function for prefixing IDs
function prefixId(id, formId) {
  if (formId) {
    return `fjs-form-${formId}-${id}`;
  }
  return `fjs-form-${id}`;
}

export function FileUploadFieldRenderer(props) {
  const {
    disabled,
    errors = [],
    field,
    readonly,
    value = [],
    onChange,
    eventBus: propsEventBus  // ✅ FIX: Extract eventBus from props
  } = props;

  // ✅ Get formId from context
  const { formId } = useContext(FormContext);
  
  // ✅ FIX: Use eventBus from props (injected by wrapper) or fall back to useService
  let eventBus = propsEventBus;
  
  if (!eventBus) {
    try {
      eventBus = useService('eventBus', false);
    } catch (error) {
      console.warn('⚠️ [FileUploadFieldRenderer] useService failed:', error);
      eventBus = null;
    }
  } else {
    //
  }

  const {
    id,
    label,
    description,
    validate = {}
  } = field;

  // ✅ UPDATED: Use prefixId for proper ID generation
  const instanceId = useRef(componentInstanceId()).current;
  const fieldId = prefixId(id, formId);
  const containerId = `${fieldId}-fileupload-container-${instanceId}`;
  const errorMessageId = errors.length === 0 ? undefined : `${fieldId}-error-message`;
  
  const onChangeRef = useRef(onChange);
  const fieldRef = useRef(field);
  const eventBusRef = useRef(eventBus);
  const isMountedRef = useRef(false);
  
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

    const componentProps = {
      field: fieldRef.current,
      inputId: fieldId, // ✅ Use prefixed field ID
      readonly: readonly,
      disabled: disabled,
      value: value,
      onChange: (newValue) => {
        if (onChangeRef.current) {
          onChangeRef.current({ field: fieldRef.current, value: newValue });
        }
      },
      eventBus: eventBusRef.current,  // ✅ Pass eventBus to React component
      className: ''
    };

    let rootData = reactRoots.get(containerId);

    try {
      if (!rootData) {
        const root = createRoot(container);
        root.render(React.createElement(FileUpload, componentProps));
        reactRoots.set(containerId, { 
          root, 
          fieldId: id,
          instanceId,
          mounted: true,
          container
        });
      } else {
        rootData.mounted = true;
        rootData.root.render(React.createElement(FileUpload, componentProps));
      }
    } catch (error) {
      console.error(`Error rendering React component for ${containerId}:`, error);
    }
  }, [containerId, id, readonly, disabled, value, onChange, instanceId, eventBus, fieldId]); // ✅ Add fieldId to deps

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
              } else {
                //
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
    <div class="fjs-form-field fjs-form-field-fileupload ${errors.length > 0 ? 'fjs-has-errors' : ''} ${disabled ? 'fjs-disabled' : ''} ${readonly ? 'fjs-readonly' : ''}">
      <${Label} 
        id=${fieldId}
        label=${label} 
        required=${validate?.required || false} />
      <div 
        id=${containerId} 
        class="fjs-fileupload-container ${errors.length > 0 ? 'has-error' : ''}"
        style="${errors.length > 0 ? 'border: 1px solid var(--ui-color-error); border-radius: 4px; padding: 8px;' : ''}"
      ></div>
      <${Description} description=${description} />
      <${Errors} errors=${errors} id=${errorMessageId} />
    </div>
  `;
}

const FileUploadIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 24" width="25" height="36" fill="none" style="vertical-align: middle; margin: 0px auto;"><path id="Icon" stroke="#666666" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" d="M21.6527 10.8995L12.6371 19.9151C10.5869 21.9653 7.26275 21.9653 5.21249 19.9151C3.16224 17.8648 3.16224 14.5407 5.21249 12.4904L14.2281 3.47483C15.5949 2.108 17.811 2.108 19.1779 3.47483C20.5447 4.84167 20.5447 7.05775 19.1779 8.42458L10.5158 17.0866C9.83238 17.7701 8.72434 17.7701 8.04092 17.0866C7.3575 16.4032 7.3575 15.2952 8.04092 14.6118L15.6423 7.01037"></path></svg>`;

FileUploadFieldRenderer.config = {
  type: fileUploadType,
  label: 'Attachment',
  group: 'selection',
  keyed: true,
  iconUrl: `data:image/svg+xml,${encodeURIComponent(FileUploadIcon)}`,
  emptyValue: [],
  propertiesPanelEntries: ['key', 'label', 'description', 'disabled', 'readonly'],

  create: function (options = {}) {
    return {
      type: fileUploadType,
      label: options.label || 'Attachment',
      key: options.key || undefined,
      validate: {
        maxFileNumber: undefined,
        maxTotalSize: undefined,
        attachedValidationType: undefined,
        blacklistAttachment: undefined,
        whitelistAttachment: undefined
      },
      ...options
    };
  }
};