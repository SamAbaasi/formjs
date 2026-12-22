// src/formjs/extention/ReadonlyEntry.js

import { get } from 'min-dash';
import { useService } from '@bpmn-io/form-js';
import { FeelToggleSwitchEntry, isFeelEntryEdited } from '@/formjs/propertiesPanel';
import { getFeelVariables } from '../feelContextVariables';

const INPUTS = [
  'textfield', 'textarea', 'number', 'select',
  'radio', 'checkbox', 'checklist', 'taglist',
  'datetime', 'date', 'time', 'dropdown', 'datagrid', 'button', 'fileupload','newImageView'
];

export function ReadonlyEntry(props) {
  const { editField, field, eventBus } = props;

  const entries = [];

  entries.push({
    id: `readonlyExpression-${field.id}`,
    component: LogicReadonly,
    editField: editField,
    field: field,
    eventBus: eventBus,
    isEdited: isFeelEntryEdited,
    isDefaultVisible: (field) => INPUTS.includes(field.type)
  });

  return entries;
}

function LogicReadonly(props) {
  const { editField, field, id, eventBus } = props;

  const debounce = useService('debounce', false) ?? ((fn) => fn);

  // Get variables from form context for autocomplete
  let variables = [];
  try {
    const variablesService = useService('variables');
    variables = getFeelVariables(variablesService);
  } catch (err) {
    console.warn('[ReadonlyEntry] Could not load variables:', err);
  }

  const path = ['readonlyExpression'];

  const getValue = () => {
    const expression = get(field, path, '');
    if (typeof expression === 'string' && expression.trim()) {
      return expression;
    }

    if (typeof field.readonly === 'string' && field.readonly.trim().startsWith('=')) {
      return field.readonly;
    }

    return get(field, ['readonly'], false);
  };

  const setValue = (value) => {
    if (typeof value === 'string' && value.trim().startsWith('=')) {
      editField(field, path, value.trim());
      editField(field, ['readonly'], false);
      return;
    }

    editField(field, ['readonly'], !!value);
    if (field.readonlyExpression !== undefined) {
      editField(field, path, undefined);
    }
  };

  return FeelToggleSwitchEntry({
    debounce,
    element: field,
    eventBus,
    feel: 'optional',
    getValue,
    id,
    label: 'Read only',
    tooltip: 'Toggle read-only state or add a FEEL expression (e.g., num1 > 10)',
    setValue,
    variables
  });
}