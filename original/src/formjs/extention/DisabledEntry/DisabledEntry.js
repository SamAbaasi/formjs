// src/formjs/extention/DisabledEntry.js
import { get } from 'min-dash';
import { useService } from '@bpmn-io/form-js';
import { FeelToggleSwitchEntry, isFeelEntryEdited } from '@/formjs/propertiesPanel';
import { getFeelVariables } from '../feelContextVariables';

const INPUTS = [
  'textfield', 'textarea', 'number', 'select',
  'radio', 'checkbox', 'checklist', 'taglist',
  'datetime', 'date', 'time', 'dropdown', 'datagrid', 'button', 'gridfield', 'fileupload','newImageView'
];

export function DisabledEntry(props) {
  const { editField, field, eventBus } = props;
  const entries = [];

  entries.push({
    id: `disabledExpression-${field.id}`,
    component: LogicDisabled,
    editField,
    field,
    eventBus,
    isEdited: isFeelEntryEdited,
    isDefaultVisible: (field) => INPUTS.includes(field.type)
  });

  return entries;
}

function LogicDisabled(props) {
  const { editField, field, id, eventBus } = props;
  const debounce = useService('debounce', false) ?? ((fn) => fn);

  let variables = [];
  try {
    const variablesService = useService('variables');
    variables = getFeelVariables(variablesService);
  } catch (err) {
    console.warn('[DisabledEntry] Could not load variables:', err);
  }

  const path = ['disabledExpression'];

  const getValue = () => {
    const expr = get(field, path, '');
    // Show expression if exists
    if (typeof expr === 'string' && expr.trim().length > 0) {
      return expr;
    }
    // Otherwise show static boolean
    return get(field, ['disabled'], false);
  };

  const setValue = (value) => {
    // Case 1: FEEL expression (=something)
    if (typeof value === 'string' && value.trim().startsWith('=')) {
      const expr = value.trim();
      // Save under disabledExpression
      editField(field, ['disabledExpression'], expr);
      // Clear static disabled to avoid conflicts
      editField(field, ['disabled'], false);
      return;
    }

    // Case 2: Static boolean toggle
    const boolVal = !!value;
    editField(field, ['disabled'], boolVal);
    
    // Remove FEEL expression if present
    if (typeof field.disabledExpression === 'string') {
      editField(field, ['disabledExpression'], undefined);
    }
  };

  return FeelToggleSwitchEntry({
    debounce,
    element: field,
    eventBus,
    feel: 'optional',
    getValue,
    id,
    label: 'Disabled',
    tooltip: 'Toggle disabled state or add a FEEL expression (e.g., num1 > 10)',
    setValue,
    variables
  });
}