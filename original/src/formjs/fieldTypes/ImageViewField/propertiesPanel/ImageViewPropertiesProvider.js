
import { SelectEntry, FeelNumberEntry } from '@/formjs/propertiesPanel';
import { useService, useVariables } from '@bpmn-io/form-js';
import { isCheckboxEntryEdited } from '@bpmn-io/properties-panel';
import { jsx } from 'preact/jsx-runtime';

const IMAGE_SIZE_OPTIONS = [
  { value: 'lg', label: 'Large' },
  { value: 'md', label: 'Medium' },
  { value: 'sm', label: 'Small' }
];

export class ImageViewPropertiesProvider {
  constructor(propertiesPanel, eventBus) {
    propertiesPanel.registerProvider(this, 500);
    this._eventBus = eventBus;
  }

  getGroups(field, editField) {
    return (groups) => {
      if (field.type !== 'newImageView') {
        return groups;
      }

      const generalIdx = groups.findIndex((g) => g.id === 'general');

      if (generalIdx !== -1) {
        // Add Layout group after General
        groups.splice(generalIdx + 1, 0, {
          id: 'layout',
          label: 'Layout',
          entries: LayoutGroup(field, editField, this._eventBus)
        });

        // Add Validation group after Layout
        groups.splice(generalIdx + 2, 0, {
          id: 'validation',
          label: 'Validation',
          entries: ValidationGroup(field, editField, this._eventBus)
        });
      }

      return groups;
    };
  }
}

ImageViewPropertiesProvider.$inject = ['propertiesPanel', 'eventBus'];

function LayoutGroup(field, editField, eventBus) {
  const onChange = (key) => {
    return (value) => {
      const layout = {
        ...field.layout,
        [key]: value
      };

      editField(field, 'layout', layout);
    };
  };

  const getValue = (key) => {
    return () => {
      return field.layout?.[key];
    };
  };

  const isEdited = (key) => {
    return () => {
      return field.layout?.[key] !== undefined;
    };
  };

  const entries = [
    {
      id: 'image_size',
      component: ImageSize,
      getValue,
      field,
      isEdited: isEdited('image_size'),
      onChange,
      eventBus  // ✅ FIXED: Pass eventBus
    },
    // {
    //   id: 'has_location',
    //   component: HasLocationEntry,
    //   getValue: getValue('has_location'),
    //   setValue: onChange('has_location'),
    //   field,
    //   isEdited: isCheckboxEntryEdited
    // },
  ];

  return entries;
}

function HasLocationEntry(props) {
  const { field, getValue, setValue, id } = props;

  return CheckboxEntry({
    element: field,
    getValue,
    id,
    label: 'Has Location',
    setValue,
    tooltip: 'Enable sending current location.'
  });
}


function CheckboxEntry(props) {
  const {
    element,
    id,
    label,
    getValue,
    setValue,
    tooltip
  } = props;

  const handleChange = (e) => {
    setValue(e.target.checked);
  };

  const value = getValue();

  return jsx('div', {
    class: 'fjs-properties-panel-entry',
    children: [
      jsx('label', {
        for: id,
        class: 'fjs-properties-panel-label',
        title: tooltip,
        children: [
          jsx('input', {
            id: id,
            type: 'checkbox',
            class: 'fjs-properties-panel-checkbox',
            checked: value || false,
            onChange: handleChange
          }),
          jsx('span', {
            class: 'fjs-properties-panel-checkbox-label',
            children: label
          })
        ]
      }),
      tooltip && jsx('div', {
        class: 'fjs-properties-panel-description',
        children: tooltip
      })
    ]
  });
}



function ValidationGroup(field, editField, eventBus) {
  const onChange = (key) => {
    return (value) => {
      const validate = {
        ...field.validate,
        [key]: value
      };

      editField(field, 'validate', validate);
    };
  };

  const getValue = (key) => {
    return () => {
      return field.validate?.[key];
    };
  };

  const isEdited = (key) => {
    return () => {
      return field.validate?.[key] !== undefined;
    };
  };

  const entries = [
    {
      id: 'maxFileNumber',
      component: MaxFileNumber,
      getValue,
      field,
      isEdited: isEdited('maxFileNumber'),
      onChange,
      eventBus  // ✅ FIXED: Pass eventBus
    },
    {
      id: 'maxTotalSize',
      component: MaxTotalSize,
      getValue,
      field,
      isEdited: isEdited('maxTotalSize'),
      onChange,
      eventBus  // ✅ FIXED: Pass eventBus
    }
  ];

  return entries;
}

function ImageSize(props) {
  const { field, getValue, id, onChange, eventBus } = props;
  const debounce = useService('debounceInput', false) ?? ((fn) => fn);

  const setValue = (image_size) => {
    onChange('image_size')(image_size || 'lg');
  };

  return SelectEntry({
    debounce,
    element: field,
    getValue: getValue('image_size'),
    id,
    label: 'Image Size',
    setValue,
    getOptions: () => IMAGE_SIZE_OPTIONS,
    eventBus  // ✅ FIXED: Pass eventBus
  });
}

function MaxFileNumber(props) {
  const { field, getValue, id, onChange, eventBus } = props;
  const debounce = useService('debounceInput', false) ?? ((fn) => fn);
  const variables = useVariables()?.map(name => ({ name })) ?? [];

  return FeelNumberEntry({
    debounce,
    element: field,
    feel: 'optional',
    id,
    label: 'Maximum Number of Images',
    step: 'any',
    getValue: getValue('maxFileNumber'),
    setValue: onChange('maxFileNumber'),
    placeholder: 'Ex: 10',
    variables,
    eventBus  // ✅ FIXED: Pass eventBus to FeelNumberEntry
  });
}

function MaxTotalSize(props) {
  const { field, getValue, id, onChange, eventBus } = props;
  const debounce = useService('debounceInput', false) ?? ((fn) => fn);
  const variables = useVariables()?.map(name => ({ name })) ?? [];

  return FeelNumberEntry({
    debounce,
    element: field,
    feel: 'optional',
    id,
    label: 'Maximum Total Size (MB)',
    step: 'any',
    getValue: getValue('maxTotalSize'),
    setValue: onChange('maxTotalSize'),
    placeholder: 'Ex: 50',
    variables,
    eventBus  // ✅ FIXED: Pass eventBus to FeelNumberEntry
  });
}

export default {
  __init__: ['imageViewPropertiesProvider'],
  imageViewPropertiesProvider: ['type', ImageViewPropertiesProvider]
};