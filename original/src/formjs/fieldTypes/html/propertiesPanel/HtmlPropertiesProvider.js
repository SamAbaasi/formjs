// /formjs/fieldTypes/html/propertiesPanel/HtmlPropertiesProvider.js

import { 
  TextFieldEntry,
  isTextFieldEntryEdited 
} from '@/formjs/propertiesPanel';

export class HtmlPropertiesProvider {
  constructor(propertiesPanel) {
    propertiesPanel.registerProvider(this, 500);
  }

  getGroups(field, editField) {
    return (groups) => {
      if (field.type !== 'html') {
        return groups;
      }

      const generalGroup = groups.find(g => g.id === 'general');
      if (!generalGroup) {
        return groups;
      }

      // ✅ Find if key entry already exists
      const hasKeyEntry = generalGroup.entries.some(e => e.id === 'key');
      
      if (!hasKeyEntry) {
        // Add key entry at the beginning
        generalGroup.entries.unshift({
          id: 'key',
          component: KeyEntry,
          field,
          editField,
          isEdited: isTextFieldEntryEdited
        });
      }

      return groups;
    };
  }
}

HtmlPropertiesProvider.$inject = ['propertiesPanel'];

export default HtmlPropertiesProvider;

// ✅ Key Entry Component
function KeyEntry(props) {
  const {
    editField,
    field,
    id
  } = props;

  const debounce = (fn) => fn;

  const getValue = () => {
    return field.key;
  };

  const setValue = (value) => {
    return editField(field, 'key', value || undefined);
  };

  return TextFieldEntry({
    element: field,
    id: id || 'key',
    label: 'Key',
    description: 'Variable key for dynamic HTML content (optional)',
    getValue,
    setValue,
    debounce
  });
}