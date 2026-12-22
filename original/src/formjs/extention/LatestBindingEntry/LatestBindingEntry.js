// Form Logics → Latest Binding (FX). Appears above Binding; does not change Binding entry.

import { get } from 'min-dash';
import { useService, useVariables } from '@bpmn-io/form-js';
import { FeelEntry, isFeelEntryEdited } from '@/formjs/propertiesPanel';

const PATH = ['latestBindingExpression'];
const INPUTS = [
  'textfield', 'textarea', 'number', 'select',
  'radio', 'checkbox', 'checklist', 'taglist',
  'datetime', 'date', 'time', 'dropdown', 'datagrid', 'gridfield',
  'fileupload', 'newImageView'
];

export function LatestBindingEntry(props) {
  const { editField, field, eventBus } = props;

  return [
    {
      id: `latest-binding-expression-${field.id}`,
      component: LatestBindingExpression,
      isEdited: isFeelEntryEdited,
      getValue: () => get(field, PATH, ''),
      setValue: (value) => {
        const next = typeof value === 'string' ? value.trim() : '';
        editField(field, PATH, next || undefined);
      },
      field,
      eventBus,
      isDefaultVisible: (f) => INPUTS.includes(f.type)
    }
  ];
}

function LatestBindingExpression(props) {
  const { field, id, getValue, setValue, eventBus } = props;
  const debounce = useService('debounce', false) ?? ((fn) => fn);
  const variables = useVariables()?.map((name) => ({ name })) ?? [];

  return FeelEntry({
    debounce,
    element: field,
    eventBus,
    feel: 'required',
    getValue,
    id,
    label: 'Latest Binding',
    tooltip:
      'Like Binding, but field names use last non-empty history. Overrides Binding on this field. null does not clear the value. Editable after apply.',
    inline: true,
    setValue,
    variables
  });
}
