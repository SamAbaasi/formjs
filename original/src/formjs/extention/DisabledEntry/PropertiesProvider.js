// src/formjs/extention/DisabledPropertiesProvider.js

import { DisabledEntry } from './DisabledEntry';

export class DisabledPropertiesProvider {
  constructor(propertiesPanel, eventBus, injector) {

    this._propertiesPanel = propertiesPanel;
    this._eventBus = eventBus;
    this._injector = injector;

    // Register with high priority to override default disabled handler
    propertiesPanel.registerProvider(this, 1000);
  }

  getGroups(element, editField) {
    return (groups) => {
      const SUPPORTED_TYPES = [
        'textfield', 'textarea', 'number', 'select',
        'radio', 'checkbox', 'checklist', 'taglist',
        'datetime', 'date', 'time', 'dropdown', 'datagrid', 'button', 'gridfield', 'fileupload','newImageView'
      ];

      // Remove default disabled entry from ALL groups (with safety check)
      groups.forEach(group => {
        if (group && Array.isArray(group.entries)) {
          group.entries = group.entries.filter(entry =>
            entry.id !== 'disabled' &&
            entry.id !== 'logic-disabled'
          );
        }
      });

      // Only add custom disabled to supported field types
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

      // Add our custom disabled entry
      const disabledEntries = DisabledEntry({
        field: element,
        editField,
        eventBus: this._eventBus,
        injector: this._injector
      });

      // Insert at the beginning of entries for visibility
      formLogicsGroup.entries.unshift(...disabledEntries);

      return groups;
    };
  }
}

DisabledPropertiesProvider.$inject = [
  'propertiesPanel',
  'eventBus',
  'injector'
];