// src/formjs/extention/HideIfPropertiesProvider.js

import { SUPPORTED_TYPES } from '../../utils/constants';
import { HideIfEntry } from './HideIfEntry';

export class HideIfPropertiesProvider {
  constructor(propertiesPanel, eventBus, injector) {
    this._propertiesPanel = propertiesPanel;
    this._eventBus = eventBus;
    this._injector = injector;

    // Register with high priority to override default hide condition handler
    propertiesPanel.registerProvider(this, 1000);
  }

  getGroups(element, editField) {
    return (groups) => {

      // Remove the entire Condition section/group
      groups = groups.filter(group => group.id !== 'condition');
      
      // Also remove default hide condition entry from remaining groups (with safety check)
      groups.forEach(group => {
        if (group && Array.isArray(group.entries)) {
          group.entries = group.entries.filter(entry =>
            entry.id !== 'hide' &&
            entry.id !== 'conditional-hide' &&
            entry.id !== 'hideExpression'
          );
        }
      });

      // Only add custom hide if to supported field types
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

      // Add our custom hide if entry at the end
      const hideIfEntries = HideIfEntry({
        field: element,
        editField,
        eventBus: this._eventBus,
        injector: this._injector
      });

      // Always add at the end of the Form Logics group
      formLogicsGroup.entries.push(...hideIfEntries);
      return groups;
    };
  }
}

HideIfPropertiesProvider.$inject = [
  'propertiesPanel',
  'eventBus',
  'injector'
];