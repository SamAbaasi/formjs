// src/formjs/extention/HideIfEntry.js

import { get } from 'min-dash';
import { useService } from '@bpmn-io/form-js';
import { FeelEntry, isFeelEntryEdited } from '@/formjs/propertiesPanel';
import { SUPPORTED_TYPES } from '../../utils/constants';
import { getFeelVariables } from '../feelContextVariables';

export function HideIfEntry(props) {
  const { editField, field, eventBus } = props;

  const entries = [];

  entries.push({
    id: `hideIfExpression-${field.id}`,
    component: LogicHideIf,
    editField: editField,
    field: field,
    eventBus: eventBus,
    isEdited: isFeelEntryEdited,
    isDefaultVisible: (field) => SUPPORTED_TYPES.includes(field.type)
  });

  return entries;
}

function LogicHideIf(props) {
  const { editField, field, id, eventBus } = props;

  const debounce = useService('debounce', false) ?? ((fn) => fn);

  // Get variables from form context for autocomplete
  let variables = [];
  try {
    const variablesService = useService('variables');
    variables = getFeelVariables(variablesService);
  } catch (err) {
    console.warn('[HideIfEntry] Could not load variables:', err);
  }

  const getValue = () => {
    return get(field, ['conditional', 'hide'], '');
  };

  const setValue = (value) => {
    // Create a proper nested structure
    const newConditional = {
      ...field.conditional,
      hide: value || undefined
    };
    
    // Clean up undefined values
    if (newConditional.hide === undefined) {
      delete newConditional.hide;
    }
    
    // If conditional object is empty, remove it entirely
    return editField(
      field, 
      ['conditional'], 
      Object.keys(newConditional).length > 0 ? newConditional : undefined
    );
  };

  return FeelEntry({
    debounce,
    element: field,
    eventBus,
    feel: 'required',
    getValue,
    id,
    label: 'Hide if',
    description: 'Hide field based on FEEL expression',
    tooltip: 'Enter a FEEL expression (e.g., =category = "other" or =number1 = 10)',
    setValue,
    variables
  });
}