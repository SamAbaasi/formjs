/** A small form with four mistakes, to see what the page does without a form of one's own. */
export const EXAMPLE = {
  name: 'repair.form',
  label: 'Try it with an example that has mistakes',
  schema: {
    type: 'default', id: 'Repair', schemaVersion: 19, components: [
      { type: 'select', id: 'Field_priority', key: 'priority', label: 'Priority', defaultValue: 'low', values: [{ label: 'Low', value: 'low' }, { label: 'High', value: 'high' }, { label: 'Critical', value: 'critical' }] },
      { type: 'textfield', id: 'Field_phone', key: 'phone', label: 'Phone', conditional: { hide: '=priority != "critical"' }, validate: { required: true } },
      { type: 'textfield', id: 'Field_room', key: 'room', label: 'Room', conditional: { hide: '=priority != "urgent"' } },
      { type: 'number', id: 'Field_days', key: 'days', label: 'Days', validate: { min: 9, max: 3 } },
      { type: 'textfield', id: 'Field_name', key: 'name', label: 'Name', validate: { required: true } },
      { type: 'textarea', id: 'Field_note', key: 'note', label: 'Note', readonly: '=priority not in ("high", "critical")' },
      { type: 'button', id: 'Field_send', label: 'Send', action: 'submit' }
    ]
  }
};
