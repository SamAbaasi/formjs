// FileUploadPropertiesProvider.js
import { SelectEntry, FeelNumberEntry, FeelTemplatingEntry } from '@/formjs/propertiesPanel';
import { useService, useVariables } from '@bpmn-io/form-js';

const DOMAIN_TYPE_OPTIONS = {
  BLACKLIST: { value: 'Blacklist', label: 'Blacklist' },
  WHITELIST: { value: 'Whitelist', label: 'Whitelist' }
};

export class FileUploadPropertiesProvider {
  constructor(propertiesPanel, eventBus) {
    propertiesPanel.registerProvider(this, 500);
    this._eventBus = eventBus;
  }

  getGroups(field, editField) {
    return (groups) => {
      if (field.type !== 'fileupload') {
        return groups;
      }

      const generalIdx = groups.findIndex((g) => g.id === 'general');

      if (generalIdx !== -1) {
        groups.splice(generalIdx + 1, 0, {
          id: 'validation',
          label: 'Validation',
          entries: ValidationGroup(field, editField, this._eventBus)
        });
      }

      return groups;
    };
  }
}

FileUploadPropertiesProvider.$inject = ['propertiesPanel', 'eventBus'];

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
    },
    {
      id: 'attachedType',
      component: AttachedValidationType,
      getValue,
      field,
      editField,
      isEdited: isEdited('attachedValidationType'),
      onChange,
      eventBus  // ✅ FIXED: Pass eventBus
    }
  ];

  const validate = field.validate || {};
  
  if (validate.attachedValidationType === 'Blacklist') {
    entries.push({
      id: 'blacklistAttachedText',
      component: AttachmentBlacklistText,
      getValue,
      field,
      isEdited: isEdited('blacklistAttachment'),
      onChange,
      eventBus  // ✅ FIXED: Pass eventBus
    });
  }

  if (validate.attachedValidationType === 'Whitelist') {
    entries.push({
      id: 'whitelistAttachedList',
      component: AttachmentWhitelist,
      getValue,
      field,
      isEdited: isEdited('whitelistAttachment'),
      onChange,
      eventBus  // ✅ FIXED: Pass eventBus
    });
  }

  return entries;
}

function MaxFileNumber(props) {
  const { field, getValue, id, onChange, eventBus } = props;  // ✅ Destructure eventBus
  const debounce = useService('debounceInput', false);
  const variables = useVariables();

  const safeDebounce = debounce || ((fn) => fn);
  const safeVariables = variables?.map(name => ({ name })) || [];

  return FeelNumberEntry({
    debounce: safeDebounce,
    element: field,
    feel: 'optional',
    id,
    label: 'Maximum File Number',
    step: 'any',
    getValue: getValue('maxFileNumber'),
    setValue: onChange('maxFileNumber'),
    placeholder: 'Ex: 5',
    variables: safeVariables,
    eventBus  // ✅ FIXED: Pass eventBus to FeelNumberEntry
  });
}

function MaxTotalSize(props) {
  const { field, getValue, id, onChange, eventBus } = props;  // ✅ Destructure eventBus
  const debounce = useService('debounceInput', false);
  const variables = useVariables();

  const safeDebounce = debounce || ((fn) => fn);
  const safeVariables = variables?.map(name => ({ name })) || [];

  return FeelNumberEntry({
    debounce: safeDebounce,
    element: field,
    feel: 'optional',
    id,
    label: 'Maximum Total Size (MB)',
    step: 'any',
    getValue: getValue('maxTotalSize'),
    setValue: onChange('maxTotalSize'),
    placeholder: 'Ex: 15',
    variables: safeVariables,
    eventBus  // ✅ FIXED: Pass eventBus to FeelNumberEntry
  });
}

function AttachedValidationType(props) {
  const { field, getValue, id, onChange, eventBus } = props;  // ✅ Destructure eventBus
  const debounce = useService('debounceInput', false);

  const safeDebounce = debounce || ((fn) => fn);

  const setValue = (attachedValidationType) => {
    onChange('attachedValidationType')(attachedValidationType || undefined);
  };

  return SelectEntry({
    debounce: safeDebounce,
    element: field,
    getValue: getValue('attachedValidationType'),
    id,
    label: 'Attached Validation',
    setValue,
    getOptions: () => Object.values(DOMAIN_TYPE_OPTIONS),
    eventBus  // ✅ FIXED: Pass eventBus to SelectEntry
  });
}

function AttachmentBlacklistText(props) {
  const { field, getValue, id, onChange, eventBus } = props;  // ✅ Destructure eventBus
  const debounce = useService('debounceInput', false);

  const safeDebounce = debounce || ((fn) => fn);

  return FeelTemplatingEntry({
    debounce: safeDebounce,
    description: 'Separate file extensions with commas (e.g., exe,bat,cmd)',
    element: field,
    feel: 'optional',
    getValue: getValue('blacklistAttachment'),
    id,
    label: 'Blacklist Attached',
    setValue: onChange('blacklistAttachment'),
    eventBus  // ✅ FIXED: Pass eventBus to FeelTemplatingEntry
  });
}

function AttachmentWhitelist(props) {
  const { field, getValue, id, onChange, eventBus } = props;  // ✅ Destructure eventBus
  const debounce = useService('debounceInput', false);

  const safeDebounce = debounce || ((fn) => fn);

  return FeelTemplatingEntry({
    debounce: safeDebounce,
    description: 'Separate file extensions with commas (e.g., pdf,doc,docx,xls,xlsx,png,jpg)',
    element: field,
    feel: 'optional',
    getValue: getValue('whitelistAttachment'),
    id,
    label: 'Whitelist Attached',
    setValue: onChange('whitelistAttachment'),
    eventBus  // ✅ FIXED: Pass eventBus to FeelTemplatingEntry
  });
}

export default {
  __init__: ['fileUploadPropertiesProvider'],
  fileUploadPropertiesProvider: ['type', FileUploadPropertiesProvider]
};