// Shows the settings of your components in the Properties Panel. One file for all of them, only for the editor.
import { h } from 'preact';

const words = (name) => name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/^./, (c) => c.toUpperCase());
const entry = (id, css, ...inside) => h('div', { class: 'bio-properties-panel-entry', 'data-entry-id': id }, h('div', { class: `bio-properties-panel-${css}` }, ...inside));

// one setting: a switch, a list of choices, a number or a text
function Setting({ id, element: field, name, setting, edit }) {
  const value = field.props?.[name] ?? setting.default;
  const set = (next) => edit(field, 'props', { ...field.props, [name]: next });
  const label = h('label', { for: id, class: 'bio-properties-panel-label' }, words(name));
  const input = { id, name, class: 'bio-properties-panel-input' };
  if (setting.kind === 'boolean') return entry(id, 'checkbox', h('input', { ...input, type: 'checkbox', checked: value === true, onChange: (e) => set(e.target.checked) }), label);
  if (setting.options) return entry(id, 'select', label, h('select', { ...input, value, onChange: (e) => set(e.target.value) }, setting.options.map((o) => h('option', { value: o, selected: o === value }, o))));
  if (setting.kind === 'number') return entry(id, 'numberfield', label, h('input', { ...input, type: 'number', step: 'any', value: value ?? '', onChange: (e) => set(e.target.value === '' ? undefined : Number(e.target.value)) }));
  return entry(id, 'textfield', label, h('input', { ...input, type: 'text', value: value ?? '', onChange: (e) => set(e.target.value) }));
}

// the choices of a select or a group: one per line, "low: Low" or only "Low"
function Options({ id, element: field, edit }) {
  const text = (field.values || []).map((o) => (o.value === o.label ? o.label : `${o.value}: ${o.label}`)).join('\n');
  const read = (lines) => lines.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const [, value, label] = /^([^:]+):\s*(.+)$/.exec(l) || [0, l.toLowerCase(), l]; return { label, value: value.trim() }; });
  return entry(id, 'textarea', h('label', { for: id, class: 'bio-properties-panel-label' }, 'Options, one per line'),
    h('textarea', { id, class: 'bio-properties-panel-input', rows: 4, value: text, onChange: (e) => edit(field, 'values', read(e.target.value)) }));
}

class ReactPanel {
  constructor(propertiesPanel, formFields) {
    this.formFields = formFields;
    propertiesPanel.registerProvider(this, 500);
  }
  getGroups(field, edit) {
    return (groups) => {
      const config = field && this.formFields.get(field.type)?.config;
      if (!config?.settings) return groups;
      const entries = Object.entries(config.settings).map(([name, setting]) => (
        { id: `${field.id}-${name}`, component: Setting, name, setting, edit, isEdited: () => field.props?.[name] !== undefined }));
      if (config.options) entries.unshift({ id: `${field.id}-options`, component: Options, edit, isEdited: () => false });
      if (entries.length) groups.splice(groups.findIndex((g) => g.id === 'general') + 1, 0, { id: `settings-${field.type}`, label: config.label, entries });
      return groups;
    };
  }
}
ReactPanel.$inject = ['propertiesPanel', 'formFields'];
export const ReactFieldPanel = { __init__: ['reactFieldPanel'], reactFieldPanel: ['type', ReactPanel] };
