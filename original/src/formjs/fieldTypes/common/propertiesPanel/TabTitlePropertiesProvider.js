// /formjs/fieldTypes/common/propertiesPanel/TabTitlePropertiesProvider.js

import { jsx, jsxs } from 'preact/jsx-runtime';
import { get } from 'min-dash';
import { TextFieldEntry } from '@/formjs/propertiesPanel';
import { useService } from '@bpmn-io/form-js';

/**
 * Tab Title Properties Provider
 * Adds a "Tab Title" field to components and sections for grouping them into tabs
 * (excludes the form itself)
 */
export class TabTitlePropertiesProvider {
  constructor(propertiesPanel) {
    propertiesPanel.registerProvider(this, 500);
  }

  getGroups(field, editField) {
    return (groups) => {
      // Skip if this is the form itself (not a component or section)
      if (!field.type || field.type === 'default') {
        return groups;
      }

      const generalGroup = groups.find(g => g.id === 'general');
      if (!generalGroup) {
        return groups;
      }

      // Find the index of the key entry
      const keyEntryIndex = generalGroup.entries.findIndex(e => e.id === 'key');
      
      // Create the tab title entry
      const tabTitleEntry = {
        id: `tab-title-${field.id || field.key}`,
        component: TabTitleEntry,
        field,
        editField,
        isEdited: () => {
          const tabTitle = get(field, ['tabTitle']);
          return !!tabTitle;
        }
      };

      // Insert after key entry if found, otherwise add at the end
      if (keyEntryIndex !== -1) {
        generalGroup.entries.splice(keyEntryIndex + 1, 0, tabTitleEntry);
      } else {
        generalGroup.entries.push(tabTitleEntry);
      }

      return groups;
    };
  }
}

TabTitlePropertiesProvider.$inject = ['propertiesPanel'];

/**
 * Tab Title Entry Component
 */
function TabTitleEntry(props) {
  const { field, editField, id } = props;

  // Get the debounce service
  const debounce = useService('debounce', false) ?? ((fn) => fn);

  const getValue = () => {
    return get(field, ['tabTitle']) || '';
  };

  const setValue = (value) => {
    return editField(field, 'tabTitle', value);
  };

  return TextFieldEntry({
    element: field,
    id: id || 'tab-title',
    label: 'Tab Title',
    description: 'Group into tab.',
    getValue,
    setValue,
    debounce
  });
}

export default TabTitlePropertiesProvider;