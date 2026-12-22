// src/formjs/extention/validation/ValidationRulesGroup.js

import { jsx } from 'preact/jsx-runtime';
import { get } from 'min-dash';
import { ListGroup } from '@/formjs/propertiesPanel';
import { ValidationRulesEntry, addValidationRule } from './ValidationRulesEntry';

/**
 * Validation Rules Group Component
 * Handles ListGroup with dynamic items generation
 */
export function ValidationRulesGroup(props) {
  const { field, editField, eventBus } = props;
  // Generate items array directly
  const items = ValidationRulesEntry({
    field,
    editField,
    eventBus
  });

  const handleAdd = () => {
    const result = addValidationRule(field, editField);
    return result;
  };

  // Pass items as an ARRAY directly
  return jsx(ListGroup, {
    id: 'validation-rules-list',
    label: 'Validation Rules',
    items: items,
    add: handleAdd,
    shouldOpen: true,
    element: field,
    eventBus: eventBus,
    tooltip: props.tooltip
  });
}