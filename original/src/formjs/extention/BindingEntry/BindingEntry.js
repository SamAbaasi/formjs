// extension/BindingEntry.js
import { get } from 'min-dash';
import { useService, useVariables } from '@bpmn-io/form-js';
import { FeelEntry } from '@/formjs/propertiesPanel';

const PATH = ['feelExpression'];
const INPUTS = [
  'textfield', 'textarea', 'number', 'select',
  'radio', 'checkbox', 'checklist', 'taglist',
  'datetime', 'date', 'time', 'dropdown', 'datagrid', 'gridfield', 'fileupload','newImageView'
];

export function BindingEntry(props) {
  const { editField, field, eventBus } = props; // ✅ add eventBus

  const getValue = () => get(field, PATH, '');
  const setValue = (value) => editField(field, PATH, value);

  return [
    {
      id: 'feel-expression',
      component: FeelExpression,
      isEdited: (field) => !!get(field, PATH),
      getValue,
      setValue,
      field,
      eventBus, // ✅ pass it through
      isDefaultVisible: (field) => INPUTS.includes(field.type)
    }
  ];
}

function FeelExpression(props) {
  const { field, id, getValue, setValue, eventBus } = props; // ✅ receive it
  
  const debounce = useService('debounce', false) ?? ((fn) => fn);
  const variables = useVariables()?.map((name) => ({ name })) ?? [];

  return FeelEntry({
    debounce,
    element: field,
    eventBus,
    feel: 'required',
    getValue,
    id,
    label: 'Binding',
    tooltip: 'Add a FEEL expression (fx)',
    inline: true,
    setValue,
    variables
  });
}