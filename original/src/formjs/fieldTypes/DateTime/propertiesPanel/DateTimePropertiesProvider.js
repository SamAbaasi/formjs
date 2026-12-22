// DateTimePropertiesProvider.js
import { SelectEntry } from '@/formjs/propertiesPanel';
import { useService } from '@bpmn-io/form-js';

const SUBTYPE_OPTIONS = [
  { value: 'date', label: 'Date' },
  { value: 'datetime', label: 'Date Time' },
  { value: 'time', label: 'Time' }
];

export class DateTimePropertiesProvider {
  constructor(propertiesPanel, eventBus) {
    propertiesPanel.registerProvider(this, 500);
    this._eventBus = eventBus;
  }

  getGroups(field, editField) {
    return (groups) => {
      if (field.type !== 'datetime') {
        return groups;
      }

      // ✅ Filter out unwanted entries from the general group
      const generalGroup = groups.find((g) => g.id === 'general');
      if (generalGroup && generalGroup.entries) {
        generalGroup.entries = generalGroup.entries.filter((entry) => {
          // Remove date-label and time-label entries, keep only the main label
          return entry.id !== 'date-label' && 
                 entry.id !== 'time-label' &&
                 entry.id !== 'dateLabel' && 
                 entry.id !== 'timeLabel';
        });
      }

      // Add datetime-settings group after general
      const generalIdx = groups.findIndex((g) => g.id === 'general');
      if (generalIdx !== -1) {
        groups.splice(generalIdx + 1, 0, {
          id: 'datetime-settings',
          label: 'Date Time Settings',
          entries: DateTimeSettingsGroup(field, editField)
        });
      }

      return groups;
    };
  }
}

DateTimePropertiesProvider.$inject = ['propertiesPanel', 'eventBus'];

function DateTimeSettingsGroup(field, editField) {
  const entries = [
    {
      id: 'subtype',
      component: SubtypeEntry,
      field,
      editField,
      isEdited: () => field.subtype !== undefined,
    }
  ];

  return entries;
}

function SubtypeEntry(props) {
  const { field, editField } = props;
  const debounce = useService('debounceInput', false) ?? ((fn) => fn);

  const getValue = () => {
    return field.subtype || 'date';
  };

  const setValue = (subtype) => {
    editField(field, 'subtype', subtype || 'date');
  };

  return SelectEntry({
    debounce,
    element: field,
    getValue,
    id: 'subtype',
    label: 'Subtype',
    setValue,
    getOptions: () => SUBTYPE_OPTIONS,
    description: 'Select the type of date/time input'
  });
}

export default {
  __init__: ['datetimePropertiesProvider'],
  datetimePropertiesProvider: ['type', DateTimePropertiesProvider]
};