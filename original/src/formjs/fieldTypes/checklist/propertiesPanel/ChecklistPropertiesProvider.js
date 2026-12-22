// /formjs/fieldTypes/checklist/propertiesPanel/ChecklistPropertiesProvider.js

import { jsx, jsxs } from 'preact/jsx-runtime';
import { get } from 'min-dash';
import { ConditionalRulesGroup } from '@/formjs/components/ConditionalRules/ConditionalRulesGroup';

export class ChecklistPropertiesProvider {
  constructor(propertiesPanel, eventBus) {
    propertiesPanel.registerProvider(this, 500);
    this._eventBus = eventBus;
  }

  getGroups(field, editField) {
    return (groups) => {
      if (field.type !== 'checklist') {
        return groups;
      }

      const generalGroup = groups.find(g => g.id === 'general');
      if (!generalGroup) {
        return groups;
      }

      const hasStaticValues = field.values && Array.isArray(field.values) && field.values.length > 0;

      if (hasStaticValues) {
        generalGroup.entries.push({
          id: 'checklist-conditional-rules',
          component: ConditionalRulesGroup,
          field,
          editField,
          eventBus: this._eventBus,
          getStaticOptions: () => field.values || [],
          configPath: 'checklist_config',
          isEdited: () => {
            const config = get(field, ['checklist_config']) || {};
            return Array.isArray(config.conditional_rules) && config.conditional_rules.length > 0;
          }
        });
      }

      return groups;
    };
  }
}

ChecklistPropertiesProvider.$inject = ['propertiesPanel', 'eventBus'];

export default ChecklistPropertiesProvider;