// src/formjs/extension/ShowLatestValueEntry/ShowLatestValuePropertiesProvider.js

import { ShowLatestValueEntry } from './ShowLatestValueEntry';

export class ShowLatestValuePropertiesProvider {
  constructor(propertiesPanel, eventBus, injector) {

    this._propertiesPanel = propertiesPanel;
    this._eventBus = eventBus;
    this._injector = injector;

    // Register with high priority
    propertiesPanel.registerProvider(this, 1000);
  }

  getGroups(element, editField) {
    return (groups) => {
      const SUPPORTED_TYPES = [
        'textfield', 'textarea', 'number', 'select',
        'radio', 'checkbox', 'checklist', 'taglist',
        'datetime', 'date', 'time', 'dropdown', 'datagrid', 'button', 'gridfield', 'fileupload','newImageView'
      ];

      // Only add custom show latest value to supported field types
      if (!SUPPORTED_TYPES.includes(element.type)) {
        return groups;
      }

      // Find or create the "Form Logics" group
      let formLogicsGroup = groups.find(g => g.id === 'form-logics');
      
      if (!formLogicsGroup) {
        formLogicsGroup = {
          id: 'form-logics',
          label: 'Form Logics',
          entries: []
        };
        // Insert after general group or at the beginning
        const generalIndex = groups.findIndex(g => g.id === 'general');
        const insertIndex = generalIndex >= 0 ? generalIndex + 1 : 0;
        groups.splice(insertIndex, 0, formLogicsGroup);
      }

      // Ensure entries array exists
      if (!formLogicsGroup.entries) {
        formLogicsGroup.entries = [];
      }

      // Add our custom show latest value entry
      const showLatestValueEntries = ShowLatestValueEntry({
        field: element,
        editField,
        eventBus: this._eventBus,
        injector: this._injector
      });

      // Add to entries
      formLogicsGroup.entries.push(...showLatestValueEntries);
      return groups;
    };
  }
}

ShowLatestValuePropertiesProvider.$inject = [
  'propertiesPanel',
  'eventBus',
  'injector'
];