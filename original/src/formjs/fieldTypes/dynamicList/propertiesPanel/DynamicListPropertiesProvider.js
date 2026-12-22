import {
  TextFieldEntry,
  isTextFieldEntryEdited
} from '@/formjs/propertiesPanel';
import { useService } from '@bpmn-io/form-js';

const MIN_ITEMS = 0;
const MAX_ITEMS = 100;
const DEFAULT_MINIMUM_REPETITIONS = 1;
const DEFAULT_MAXIMUM_REPETITIONS = 100;

export class DynamicListPropertiesProvider {
  constructor(propertiesPanel) {
    propertiesPanel.registerProvider(this, 500);
  }

  getGroups(field, editField) {
    return (groups) => {
      if (field.type !== 'dynamiclist') {
        return groups;
      }

      const generalGroup = groups.find((group) => group.id === 'general');

      if (!generalGroup || !Array.isArray(generalGroup.entries)) {
        return groups;
      }

      const hasMinimum = generalGroup.entries.some(
        (entry) => entry.id === 'minimumRepetitions'
      );
      const hasMaximum = generalGroup.entries.some(
        (entry) => entry.id === 'maximumRepetitions'
      );

      if (hasMinimum && hasMaximum) {
        return groups;
      }

      const minimumEntry = {
        id: 'minimumRepetitions',
        component: MinimumRepetitionsEntry,
        field,
        editField,
        isEdited: isTextFieldEntryEdited
      };

      const maximumEntry = {
        id: 'maximumRepetitions',
        component: MaximumRepetitionsEntry,
        field,
        editField,
        isEdited: isTextFieldEntryEdited
      };

      const defaultRepetitionsIndex = generalGroup.entries.findIndex(
        (entry) => entry.id === 'defaultRepetitions'
      );

      const entriesToInsert = [];

      if (!hasMinimum) {
        entriesToInsert.push(minimumEntry);
      }

      if (!hasMaximum) {
        entriesToInsert.push(maximumEntry);
      }

      if (defaultRepetitionsIndex !== -1) {
        generalGroup.entries.splice(defaultRepetitionsIndex + 1, 0, ...entriesToInsert);
      } else {
        generalGroup.entries.push(...entriesToInsert);
      }

      return groups;
    };
  }
}

DynamicListPropertiesProvider.$inject = ['propertiesPanel'];

export default DynamicListPropertiesProvider;

function resolveIntegerOrDefault(value, fallback) {
  return Number.isInteger(value) ? value : fallback;
}

function MinimumRepetitionsEntry(props) {
  const { editField, field, id } = props;
  const debounce = useService('debounceInput', false) || ((fn) => fn);

  const getValue = () =>
    resolveIntegerOrDefault(field.minimumRepetitions, DEFAULT_MINIMUM_REPETITIONS);

  const setValue = (value, error) => {
    if (error) {
      return;
    }

    if (value === undefined || value === null || value === '') {
      return editField(field, 'minimumRepetitions', DEFAULT_MINIMUM_REPETITIONS);
    }

    return editField(field, 'minimumRepetitions', Number(value));
  };

  const validate = (value) => {
    if (value === undefined || value === null || value === '') {
      return;
    }

    if (!Number.isInteger(Number(value))) {
      return 'Should be an integer.';
    }

    const number = Number(value);

    if (number < MIN_ITEMS) {
      return `Should be at least ${MIN_ITEMS}.`;
    }

    if (number > MAX_ITEMS) {
      return `Should be at most ${MAX_ITEMS}.`;
    }

    const maximum = resolveIntegerOrDefault(
      field.maximumRepetitions,
      DEFAULT_MAXIMUM_REPETITIONS
    );

    if (number > maximum) {
      return `Should be at most ${maximum}.`;
    }
  };

  return TextFieldEntry({
    debounce,
    element: field,
    getValue,
    id: id || 'minimumRepetitions',
    label: 'Minimum number of items',
    setValue,
    validate
  });
}

function MaximumRepetitionsEntry(props) {
  const { editField, field, id } = props;
  const debounce = useService('debounceInput', false) || ((fn) => fn);

  const getValue = () =>
    resolveIntegerOrDefault(field.maximumRepetitions, DEFAULT_MAXIMUM_REPETITIONS);

  const setValue = (value, error) => {
    if (error) {
      return;
    }

    if (value === undefined || value === null || value === '') {
      return editField(field, 'maximumRepetitions', DEFAULT_MAXIMUM_REPETITIONS);
    }

    return editField(field, 'maximumRepetitions', Number(value));
  };

  const validate = (value) => {
    if (value === undefined || value === null || value === '') {
      return;
    }

    if (!Number.isInteger(Number(value))) {
      return 'Should be an integer.';
    }

    const number = Number(value);

    if (number < MIN_ITEMS) {
      return `Should be at least ${MIN_ITEMS}.`;
    }

    if (number > MAX_ITEMS) {
      return `Should be at most ${MAX_ITEMS}.`;
    }

    const minimum = resolveIntegerOrDefault(
      field.minimumRepetitions,
      DEFAULT_MINIMUM_REPETITIONS
    );

    if (number < minimum) {
      return `Should be at least ${minimum}.`;
    }
  };

  return TextFieldEntry({
    debounce,
    element: field,
    getValue,
    id: id || 'maximumRepetitions',
    label: 'Maximum number of items',
    setValue,
    validate
  });
}
