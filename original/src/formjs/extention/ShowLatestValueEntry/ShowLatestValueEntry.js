// src/formjs/extension/ShowLatestValueEntry/ShowLatestValueEntry.js

import { get } from 'min-dash';
import { useService } from '@bpmn-io/form-js';
import { FeelToggleSwitchEntry, isFeelEntryEdited } from '@/formjs/propertiesPanel';
import { getFeelVariables } from '../feelContextVariables';

const INPUTS = [
  'textfield', 'textarea', 'number', 'select',
  'radio', 'checkbox', 'checklist', 'taglist',
  'datetime', 'date', 'time', 'dropdown', 'datagrid', 'button', 'gridfield', 'fileupload','newImageView'
];

export function ShowLatestValueEntry(props) {
  const { editField, field, eventBus } = props;
  const entries = [];

  entries.push({
    id: `showLatestValueExpression-${field.id}`,
    component: LogicShowLatestValue,
    editField,
    field,
    eventBus,
    isEdited: isFeelEntryEdited,
    isDefaultVisible: (field) => INPUTS.includes(field.type)
  });

  return entries;
}

function LogicShowLatestValue(props) {
  const { editField, field, id, eventBus } = props;
  const debounce = useService('debounce', false) ?? ((fn) => fn);

  let variables = [];
  try {
    const variablesService = useService('variables');
    variables = getFeelVariables(variablesService);
  } catch (err) {
    console.warn('[ShowLatestValueEntry] Could not load variables:', err);
  }

  const path = ['showLatestValueExpression'];

const getValue = () => {
  const expr = get(field, path, '');
  if (typeof expr === 'string' && expr.trim().length > 0) {
    return expr;
  }
  return get(field, ['showLatestValue'], false);
};

const setValue = (value) => {
  if (typeof value === 'string' && value.trim().startsWith('=')) {
    editField(field, ['showLatestValueExpression'], value.trim());
    editField(field, ['showLatestValue'], false);
    return;
  }

  editField(field, ['showLatestValue'], !!value);
  if (typeof field.showLatestValueExpression === 'string') {
    editField(field, ['showLatestValueExpression'], undefined);
  }
};

  return FeelToggleSwitchEntry({
    debounce,
    element: field,
    eventBus,
    feel: 'optional',
    getValue,
    id,
    label: 'Show Latest Value',
    tooltip: 'Toggle to display the latest value or add a FEEL expression (e.g., status = "draft")',
    setValue,
    variables
  });
}