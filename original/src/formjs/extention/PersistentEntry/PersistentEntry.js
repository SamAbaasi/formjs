// src/formjs/extension/PersistentEntry.js

import { get } from 'min-dash';
import { useService } from '@bpmn-io/form-js';
import { FeelToggleSwitchEntry, isFeelEntryEdited } from '@/formjs/propertiesPanel';
import { getFeelVariables } from '../feelContextVariables';

const INPUTS = [
  'textfield', 'textarea', 'number', 'select',
  'radio', 'checkbox', 'checklist', 'taglist',
  'datetime', 'date', 'time', 'dropdown', 'datagrid', 'button', 'gridfield', 
  'fileupload','newImageView', 'group', 'dynamiclist'
];

export function PersistentEntry(props) {
  const { editField, field, eventBus } = props;
  const entries = [];

  entries.push({
    id: `persistentExpression-${field.id}`, // ✅ Make ID unique per field
    component: LogicPersistent,
    editField,
    field,
    eventBus,
    isEdited: isFeelEntryEdited,
    isDefaultVisible: (field) => INPUTS.includes(field.type)
  });

  return entries;
}

function LogicPersistent(props) {
  const { editField, field, id, eventBus } = props;
  const debounce = useService('debounce', false) ?? ((fn) => fn);

  let variables = [];
  try {
    const variablesService = useService('variables');
    variables = getFeelVariables(variablesService);
  } catch (err) {
    console.warn('[PersistentEntry] Could not load variables:', err);
  }

  const path = ['persistentExpression'];

  const getValue = () => {
    const expr = get(field, path, '');
    // Show expression if exists
    if (typeof expr === 'string' && expr.trim().length > 0) {
      return expr;
    }
    // Otherwise show static boolean
    return get(field, ['persistent'], false);
  };

  const setValue = (value) => {
    // Case 1: FEEL expression (=something)
    if (typeof value === 'string' && value.trim().startsWith('=')) {
      const expr = value.trim();
      // Save under persistentExpression
      editField(field, ['persistentExpression'], expr);
      // Clear static persistent to avoid conflicts
      editField(field, ['persistent'], false);
      return;
    }

    // Case 2: Static boolean toggle
    const boolVal = !!value;
    editField(field, ['persistent'], boolVal);
    
    // Remove FEEL expression if present
    if (typeof field.persistentExpression === 'string') {
      editField(field, ['persistentExpression'], undefined);
    }
  };

  return FeelToggleSwitchEntry({
    debounce,
    element: field,
    eventBus,
    feel: 'optional',
    getValue,
    id,
    label: 'Persistent',
    tooltip: 'Toggle persistent state or add a FEEL expression (e.g., status = "approved")',
    setValue,
    variables
  });
}