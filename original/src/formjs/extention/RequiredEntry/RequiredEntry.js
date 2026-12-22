// src/formjs/extention/RequiredEntry.js
import { get } from 'min-dash';
import { useService } from '@bpmn-io/form-js';
import { FeelToggleSwitchEntry, isFeelEntryEdited } from '@/formjs/propertiesPanel';
import { getFeelVariables } from '../feelContextVariables';

const INPUTS = [
  'textfield', 'textarea', 'number', 'select',
  'radio', 'checkbox', 'checklist', 'taglist',
  'datetime', 'date', 'time', 'dropdown', 'datagrid', 'button', 'fileupload','newImageView'
];

export function RequiredEntry(props) {
  const { editField, field, eventBus } = props;

  return [{
    id: `requiredExpression-${field.id}`,
    component: LogicRequired,
    editField,
    field,
    eventBus,
    isEdited: isFeelEntryEdited,
    isDefaultVisible: (field) => INPUTS.includes(field.type)
  }];
}

function LogicRequired(props) {
  const { editField, field, id, eventBus } = props;
  const debounce = useService('debounce', false) ?? ((fn) => fn);

  // Fetch FEEL variable context (for autocomplete)
  let variables = [];
  try {
    const variablesService = useService('variables');
    variables = getFeelVariables(variablesService);
  } catch (err) {
    console.warn('[RequiredEntry] Could not load variables:', err);
  }

  // -----
  // 🔹 CORE BEHAVIOR:
  // FEEL expressions go to `requiredExpression`
  // Static booleans go to `validate.required`
  // -----

  const path = ['requiredExpression'];

  const getValue = () => {
    const expr = get(field, path, '');
    // show expression if exists
    if (typeof expr === 'string' && expr.trim().length > 0) {
      return expr;
    }
    // otherwise show static boolean
    return get(field, ['validate', 'required'], false);
  };

  const setValue = (value) => {
    // Case 1: FEEL expression (=something)
    if (typeof value === 'string' && value.trim().startsWith('=')) {
      const expr = value.trim();
      // save under requiredExpression
      editField(field, ['requiredExpression'], expr);

      // clear static required to avoid conflicts
      const v = { ...(field.validate || {}) };
      if ('required' in v) delete v.required;
      editField(field, ['validate'], v);

      return;
    }

    // Case 2: Static boolean toggle
    const boolVal = !!value;
    const v = { ...(field.validate || {}) };

    if (boolVal) {
      v.required = true;
    } else {
      if ('required' in v) delete v.required;
    }

    editField(field, ['validate'], v);

    // remove FEEL expression if present
    if (typeof field.requiredExpression === 'string') {
      editField(field, ['requiredExpression'], undefined);
    }
  };

  return FeelToggleSwitchEntry({
    debounce,
    element: field,
    eventBus,
    feel: 'optional',
    getValue,
    id,
    label: 'Required',
    tooltip: 'Toggle required or enter a FEEL expression (e.g., =num1 > 10)',
    setValue,
    variables
  });
}
