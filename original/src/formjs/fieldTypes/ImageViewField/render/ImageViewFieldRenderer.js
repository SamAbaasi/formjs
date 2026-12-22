// ImageViewFieldRenderer.js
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

import FormImageUploader from '@/formjs/components/FormImageUploader/FormImageUploader.tsx';
import { isCameraCaptureMode } from '@/formjs/components/FormImageUploader/captureUtils';

export const imageViewType = 'newImageView';

// The uploader is mounted into a detached React root, so it sits outside the
// app's EmbedProvider and cannot read the embed flag from context. Resolve it
// here instead. The URL does not change within a session, so this is computed
// once at module load.
const CAMERA_CAPTURE_MODE = isCameraCaptureMode();

// ✅ FIXED: Store roots with full metadata
const reactRoots = new Map();
const pendingImageFiles = new Map();

// ✅ NEW: Generate unique instance ID per component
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

export function getPendingImageFiles() {
  return pendingImageFiles;
}

export function clearPendingImageFiles() {
  pendingImageFiles.clear();
}

/**
 * ImageViewFieldRenderer - Preact component that bridges to React FormImageUploader component
 */
export function ImageViewFieldRenderer(props) {
  const {
    disabled,
    errors = [],
    field,
    readonly,
    value = [],
    onChange,
    eventBus: propsEventBus,  // ✅ Get eventBus from props (passed by wrapper)
    form  // form-js Form instance, injected by the wrapper
  } = props;

  // ✅ Get formId from context
  const { formId } = useContext(FormContext);
  
  // ✅ Use eventBus from props (injected by wrapper) or fall back to useService
  let eventBus = propsEventBus;
  
  if (!eventBus) {
    try {
      eventBus = useService('eventBus', false);
    } catch (error) {
      console.warn('⚠️ [ImageViewFieldRenderer] useService failed:', error);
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
  const containerId = `${fieldId}-imageview-container-${instanceId}`;
  const errorMessageId = errors.length === 0 ? undefined : `${fieldId}-error-message`;
  
  const onChangeRef = useRef(onChange);
  const fieldRef = useRef(field);
  const eventBusRef = useRef(eventBus);
  const formRef = useRef(form);
  const isMountedRef = useRef(false);

  useEffect(() => {
    onChangeRef.current = onChange;
    fieldRef.current = field;
    if (eventBus) {
      eventBusRef.current = eventBus;
    }
    if (form) {
      formRef.current = form;
    }
  });

  // ✅ FIXED: Better render logic with container check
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
      onChangeValue: (newValue) => {
        if (onChangeRef.current) {
          onChangeRef.current({ field: fieldRef.current, value: newValue });
        }
      },
      eventBus: eventBusRef.current,  // ✅ Pass eventBus to React component
      form: formRef.current,
      useCamera: CAMERA_CAPTURE_MODE,
      apiEndpoint: '/api',
      className: ''
    };

    let rootData = reactRoots.get(containerId);

    try {
      if (!rootData) {
        const root = createRoot(container);
        root.render(React.createElement(FormImageUploader, componentProps));
        reactRoots.set(containerId, { 
          root, 
          fieldId: id,
          instanceId,
          mounted: true,
          container
        });
      } else {
        rootData.mounted = true;
        rootData.root.render(React.createElement(FormImageUploader, componentProps));
      }
    } catch (error) {
      console.error(`Error rendering React component for ${containerId}:`, error);
    }
  }, [containerId, id, readonly, disabled, value, onChange, instanceId, fieldId]);

  // ✅ FIXED: Safe cleanup with DOM check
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
    <div class="fjs-form-field fjs-form-field-imageview ${errors.length > 0 ? 'fjs-has-errors' : ''} ${disabled ? 'fjs-disabled' : ''} ${readonly ? 'fjs-readonly' : ''}">
      <${Label} 
        id=${fieldId}
        label=${label} 
        required=${validate?.required || false} />
      <div 
        id=${containerId} 
        class="fjs-imageview-container ${errors.length > 0 ? 'has-error' : ''}"
        style="${errors.length > 0 ? 'border: 1px solid var(--ui-color-error); border-radius: 4px; padding: 8px;' : ''}"
      ></div>
      <${Description} description=${description} />
      <${Errors} errors=${errors} id=${errorMessageId} />
    </div>
  `;
}

const ImageViewIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" fill="currentcolor" class="fjs-palette-field-icon" viewBox="0 0 54 54"><path fill-rule="evenodd" d="M34.636 21.91A3.818 3.818 0 1 1 27 21.908a3.818 3.818 0 0 1 7.636 0Zm-2 0A1.818 1.818 0 1 1 29 21.908a1.818 1.818 0 0 1 3.636 0Z" clip-rule="evenodd"></path><path fill-rule="evenodd" d="M15 13a2 2 0 0 0-2 2v24a2 2 0 0 0 2 2h24a2 2 0 0 0 2-2V15a2 2 0 0 0-2-2H15Zm24 2H15v12.45l4.71-4.709a1.91 1.91 0 0 1 2.702 0l6.695 6.695 2.656-1.77a1.91 1.91 0 0 1 2.411.239L39 32.73V15ZM15 39v-8.754a.975.975 0 0 0 .168-.135l5.893-5.893 6.684 6.685a1.911 1.911 0 0 0 2.41.238l2.657-1.77 6.02 6.02c.052.051.108.097.168.135V39H15Z" clip-rule="evenodd"></path></svg>`;

ImageViewFieldRenderer.config = {
  type: imageViewType,
  label: 'Image List',
  group: 'selection',
  keyed: true,
  iconUrl: `data:image/svg+xml,${encodeURIComponent(ImageViewIcon)}`,
  emptyValue: [],
  propertiesPanelEntries: ['key', 'label', 'description', 'disabled', 'readonly'],

  create: function (options = {}) {
    return {
      type: imageViewType,
      label: options.label || 'Image View',
      key: options.key || undefined,
      layout: {
        image_size: options.image_size || 'lg'
      },
      validate: {
        maxFileNumber: undefined,
        maxTotalSize: undefined
      },
      numberOfFiles: 0,
      totalUploadedSize: 0,
      ...options
    };
  }
};