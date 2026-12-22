// src/formjs/extention/validation/DateTimeValidationPropertiesProvider.js

import { get } from 'min-dash';
import { ValidationRulesHeader } from './ValidationRulesHeader';
import { ValidationRuleEntry } from './ValidationRuleEntry';

const DATETIME_TYPES = ['date', 'datetime', 'time'];

export class DateTimeValidationPropertiesProvider {
  constructor(propertiesPanel, eventBus) {

    this._propertiesPanel = propertiesPanel;
    this._eventBus = eventBus;

    // Register with medium priority
    propertiesPanel.registerProvider(this, 500);
  }

  getGroups(field, editField) {
    return (groups) => {
      // Only apply to date/time fields
      if (!DATETIME_TYPES.includes(field.type)) {
        return groups;
      }


      // Get existing validation rules
      const rules = get(field, ['validation_rules'], []);

      // Find or create "Validation" group
      let validationGroup = groups.find(g => g.id === 'validation');
      
      if (!validationGroup) {
        validationGroup = {
          id: 'validation',
          label: 'Validation',
          entries: []
        };
        
        // Insert after Form Logics group or before Condition group
        const formLogicsIndex = groups.findIndex(g => g.id === 'form-logics');
        const insertIndex = formLogicsIndex >= 0 ? formLogicsIndex + 1 : groups.length;
        groups.splice(insertIndex, 0, validationGroup);
      }

      // Ensure entries array exists
      if (!validationGroup.entries) {
        validationGroup.entries = [];
      }

      // Add header entry with add button
      validationGroup.entries.push({
        id: `validation-rules-header-${field.key}`,
        component: ValidationRulesHeader,
        field,
        editField,
        eventBus: this._eventBus
      });

      // Add each validation rule as an entry
      rules.forEach((rule, index) => {
        validationGroup.entries.push({
          id: `validation-rule-${field.key}-${index}`,
          component: ValidationRuleEntry,
          field,
          editField,
          eventBus: this._eventBus,
          ruleIndex: index,
          rule
        });
      });

      return groups;
    };
  }
}

DateTimeValidationPropertiesProvider.$inject = [
  'propertiesPanel',
  'eventBus'
];