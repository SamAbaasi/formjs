import { LatestBindingEntry } from './LatestBindingEntry';

export class LatestBindingPropertiesProvider {
  constructor(propertiesPanel, eventBus, injector) {
    this._eventBus = eventBus;
    this._injector = injector;
    // Must run BELOW the default provider (priority 1000), which is what creates
    // the `general` group -- higher priority fires first. At 2000 this ran before
    // `general` existed, so the Form Logics group was spliced in at index 0 and
    // rendered above General. 750 keeps it above Binding (500), so the Latest
    // Binding entry still lands at the top of Form Logics.
    propertiesPanel.registerProvider(this, 750);
  }

  getGroups(element, editField) {
    return (groups) => {
      const SUPPORTED_TYPES = [
        'textfield', 'textarea', 'number', 'select',
        'radio', 'checkbox', 'checklist', 'taglist',
        'datetime', 'date', 'time', 'dropdown', 'datagrid',
        'gridfield', 'fileupload', 'newImageView'
      ];

      if (!SUPPORTED_TYPES.includes(element.type)) {
        return groups;
      }

      let formLogicsGroup = groups.find((g) => g.id === 'form-logics');
      if (!formLogicsGroup) {
        formLogicsGroup = {
          id: 'form-logics',
          label: 'Form Logics',
          entries: []
        };
        const generalIndex = groups.findIndex((g) => g.id === 'general');
        groups.splice(generalIndex >= 0 ? generalIndex + 1 : 0, 0, formLogicsGroup);
      }
      if (!formLogicsGroup.entries) formLogicsGroup.entries = [];

      const entries = LatestBindingEntry({
        field: element,
        editField,
        eventBus: this._eventBus,
        injector: this._injector
      });

      // Top of Form Logics
      formLogicsGroup.entries.unshift(...entries);
      return groups;
    };
  }
}

LatestBindingPropertiesProvider.$inject = [
  'propertiesPanel',
  'eventBus',
  'injector'
];
