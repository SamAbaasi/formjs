// DateTimeFieldRenderer.js
import React from 'react';
import { createRoot } from 'react-dom/client';
import { DateTime } from '@/formjs/components/DateTime/DateTime.tsx';
import {
  Errors,
  Description,
  Label,
  useService,
  FormContext
} from '@bpmn-io/form-js';
import { html, useEffect, useLayoutEffect, useRef, useContext } from 'diagram-js/lib/ui';

export const datetimeType = 'datetime';

// ✅ FIXED: Store roots with full metadata
const reactRoots = new Map();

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

/**
 * DateTimeFieldRenderer - Preact component that bridges to React DateTime component
 */
export function DateTimeFieldRenderer(props) {
  const {
    disabled,
    errors = [],
    field,
    readonly,
    value,
    onChange
  } = props;

  // ✅ Get formId from context
  const { formId } = useContext(FormContext);

  // ✅ Get eventBus with proper error handling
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
    validate = {},
    subtype = 'date' // 'date', 'datetime', or 'time'
  } = field;

  // ✅ UPDATED: Use prefixId for proper ID generation
  const instanceId = useRef(componentInstanceId()).current;
  const fieldId = prefixId(id, formId);
  const containerId = `${fieldId}-datetime-container-${instanceId}`;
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

  // ✅ FIXED: Better render logic with container check
  useLayoutEffect(() => {
    const container = document.getElementById(containerId);
    if (!container) {
      console.warn(`Container ${containerId} not found during mount`);
      return;
    }

    isMountedRef.current = true;

    const effectiveDisabled = disabled;
    const handleChange = (newValue) => {
      if (onChangeRef.current) {
        onChangeRef.current({ value: newValue, field: fieldRef.current });
      }
    };

    const componentProps = {
      field: fieldRef.current,
      inputId: fieldId, // ✅ UPDATED: Use prefixed field ID
      value: value || '',
      onChange: handleChange,
      disabled: effectiveDisabled,
      readonly: readonly,
      subtype: subtype,
      className: '',
      errors: errors // ✅ CRITICAL FIX: Pass errors to DateTime component
    };

    let rootData = reactRoots.get(containerId);

    try {
      if (!rootData) {
        // Initial mount only
        const root = createRoot(container);
        root.render(React.createElement(DateTime, componentProps));
        reactRoots.set(containerId, {
          root,
          fieldId: id,
          instanceId,
          mounted: true,
          container
        });
      } else {
        // Update existing component
        rootData.mounted = true;
        rootData.root.render(React.createElement(DateTime, componentProps));
      }
    } catch (error) {
      console.error(`Error rendering React component for ${containerId}:`, error);
    }
  }, [containerId, id, field, value, onChange, disabled, readonly, errors, subtype, instanceId, fieldId]);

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
              // ✅ CRITICAL: Check if container still exists in DOM
              const containerStillExists = document.getElementById(containerId);

              if (containerStillExists && containerStillExists.parentNode) {
                currentRootData.root.unmount();
              } else {
                //
              }

              // ✅ Always clean up the Map entry
              reactRoots.delete(containerId);
            } catch (error) {
              console.warn(`Error during cleanup for ${containerId}:`, error);
              // ✅ Still clean up the Map entry even if unmount fails
              reactRoots.delete(containerId);
            }
          }
        }, 150);
      }
    };
  }, [containerId]);

  return html`
    <div class="fjs-form-field fjs-form-field-datetime ${disabled ? 'fjs-disabled' : ''} ${readonly ? 'fjs-readonly' : ''}">
      <${Label} 
        id=${fieldId}
        label=${label} 
        required=${validate?.required || false} />
      <div id=${containerId} class="fjs-datetime-container"></div>
      <${Description} description=${description} />
      <${Errors} errors=${errors} id=${errorMessageId} />
    </div>
  `;
}

const DateTimeIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 24" width="25" height="36" fill="none" style="vertical-align: middle; margin: 0px auto;"><path stroke="#666666" stroke-width="1.5" stroke-linecap="round" d="M21.5 10H3.5M16.5 2V6M8.5 2V6M8.3 22H16.7C18.3802 22 19.2202 22 19.862 21.673C20.4265 21.3854 20.8854 20.9265 21.173 20.362C21.5 19.7202 21.5 18.8802 21.5 17.2V8.8C21.5 7.11984 21.5 6.27976 21.173 5.63803C20.8854 5.07354 20.4265 4.6146 19.862 4.32698C19.2202 4 18.3802 4 16.7 4H8.3C6.61984 4 5.77976 4 5.13803 4.32698C4.57354 4.6146 4.1146 5.07354 3.82698 5.63803C3.5 6.27976 3.5 7.11984 3.5 8.8V17.2C3.5 18.8802 3.5 19.7202 3.82698 20.362C4.1146 20.9265 4.57354 21.3854 5.13803 21.673C5.77976 22 6.61984 22 8.3 22Z"></path><path stroke="#666666" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" d="M12 13.5V17.25L15 18.5"></path></svg>`;

// CRITICAL: Add the create method for the editor
DateTimeFieldRenderer.config = {
  type: datetimeType,
  label: 'Date Time',
  group: 'basic-input',
  keyed: true,
  iconUrl: `data:image/svg+xml,${encodeURIComponent(DateTimeIcon)}`,
  propertiesPanelEntries: ['key', 'label', 'description', 'disabled', 'readonly', 'subtype'],

  // Create method for field instantiation in the editor
  create: function (options = {}) {
    return {
      type: datetimeType,
      label: options.label || 'Date Time',
      key: options.key || undefined,
      subtype: options.subtype || 'date',
      ...options
    };
  }
};