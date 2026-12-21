/**
 * Adds the "Form Logics" group to the properties panel, right after "General", and removes
 * the upstream entries it replaces (Disabled, Read only, Required, and the Condition group
 * whose only entry edits `conditional.hide`).
 *
 * Source: the eight providers under extention/*Entry/ (DisabledEntry/PropertiesProvider.js,
 * RequiredEntry/PropertiesProvider.js, ReadonlyEntry/PropertiesProvider.js,
 * PersistentEntry/PersistentPropertiesProvider.js,
 * ShowLatestValueEntry/ShowLatestValuePropertiesProvider.js,
 * HideIfEntry/HideIfPropertiesProvider.js, BindingEntry/PropertiesProvider.js,
 * LatestBindingEntry/LatestBindingPropertiesProvider.js) and the auto-fill provider in
 * fieldTypes/common/propertiesPanel/TicketAutoFillPropertiesProvider.js; the "Validation rules"
 * list for date and time fields comes from extention/Validation/ (see validationRules.ts).
 *
 * Changed: one provider instead of nine, each repeating "find or create the group"; a
 * fixed entry order; no side effects inside getGroups (the source Required provider
 * migrated legacy keys with editField while the panel rendered).
 */
import { formLogicsEntries } from './entries';
import { validationRulesGroup } from './validationRules';

/** Upstream entry ids that Form Logics replaces. */
export const REPLACED_ENTRIES = ['disabled', 'readonly', 'required'];
/** Upstream groups that Form Logics replaces (its Hide if entry writes the same key). */
export const REPLACED_GROUPS = ['condition'];

export class FormLogicsPropertiesProvider {
  static $inject = ['propertiesPanel'];

  constructor(propertiesPanel: { registerProvider(provider: unknown, priority?: number): void }) {
    // Below the default provider (1000), which creates the "General" group first.
    propertiesPanel.registerProvider(this, 500);
  }

  getGroups(field: any, editField: (field: any, key: any, value?: any) => void) {
    return (groups: any[]) => {
      if (!field || Array.isArray(field) || field.type === 'default') return groups;
      const next = groups
        .filter((g) => !REPLACED_GROUPS.includes(g.id))
        .map((g) => {
          if (!Array.isArray(g.entries)) return g;
          const entries = g.entries.filter((e: any) => !REPLACED_ENTRIES.includes(e.id));
          return entries.length === g.entries.length ? g : { ...g, entries, emptied: entries.length === 0 };
        })
        .filter((g) => !g.emptied);
      const entries = formLogicsEntries(field, editField);
      const at = next.findIndex((g) => g.id === 'general');
      const added: any[] = [];
      if (entries.length) added.push({ id: 'form-logics', label: 'Form Logics', entries });
      const rules = validationRulesGroup(field, editField); // date and time fields only
      if (rules) added.push(rules);
      next.splice(at >= 0 ? at + 1 : 0, 0, ...added);
      return next;
    };
  }
}

export const FormLogicsEditorModule = {
  __init__: ['formLogicsPropertiesProvider'],
  formLogicsPropertiesProvider: ['type', FormLogicsPropertiesProvider]
};
