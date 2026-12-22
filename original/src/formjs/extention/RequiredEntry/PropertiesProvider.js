import { RequiredEntry } from './RequiredEntry';

export class RequiredPropertiesProvider {
  constructor(propertiesPanel, eventBus, injector) {
    this._propertiesPanel = propertiesPanel;
    this._eventBus = eventBus;
    this._injector = injector;

    propertiesPanel.registerProvider(this, 1000);
  }

  getGroups(element, editField) {
    return (groups) => {
      const SUPPORTED_TYPES = [
        'textfield', 'textarea', 'number', 'select',
        'radio', 'checkbox', 'checklist', 'taglist',
        'datetime', 'date', 'time', 'dropdown', 'datagrid', 'button', 'gridfield', 'fileupload','newImageView'
      ];

      // migrate legacy booleans at top-level "required"
      if (SUPPORTED_TYPES.includes(element.type)) {
        if (typeof element.required === 'boolean') {
          const v = { ...(element.validate || {}) };
          if (element.required) v.required = true; else delete v.required;
          editField(element, ['validate'], v);
          editField(element, ['required'], undefined);
        }
        // expression wins; drop static validate.required if present
        if (typeof element.required === 'string' && element.required.trim().startsWith('=')) {
          const v = { ...(element.validate || {}) };
          if ('required' in v) {
            delete v.required;
            editField(element, ['validate'], v);
          }
        }
      }

      // remove default required entries
      groups.forEach(group => {
        if (group?.entries) {
          group.entries = group.entries.filter(entry =>
            entry.id !== 'required' && entry.id !== 'logic-required'
          );
        }
      });

      if (!SUPPORTED_TYPES.includes(element.type)) {
        return groups;
      }

      // ensure "Form Logics" group
      let formLogicsGroup = groups.find(g => g.id === 'form-logics');
      if (!formLogicsGroup) {
        formLogicsGroup = { id: 'form-logics', label: 'Form Logics', entries: [] };
        const generalIndex = groups.findIndex(g => g.id === 'general');
        const insertIndex = generalIndex >= 0 ? generalIndex + 1 : 0;
        groups.splice(insertIndex, 0, formLogicsGroup);
      }

      const entries = RequiredEntry({
        field: element,
        editField,
        eventBus: this._eventBus,
        injector: this._injector
      });

      formLogicsGroup.entries.unshift(...entries);

      return groups;
    };
  }
}

RequiredPropertiesProvider.$inject = [
  'propertiesPanel',
  'eventBus',
  'injector'
];
