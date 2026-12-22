/**
 * Small schema helpers shared by the runtime, the editor entries and the tools.
 *
 * Source: the `_getAllComponents` helper repeated in every extention/FeelRuntimeEvaluator/*
 * file. Most source copies only walked into `group`; ReadonlyEvaluator and
 * FeelContextProvider walked into any `components`. We use the second form everywhere.
 */
export type Component = Record<string, any> & { id?: string; key?: string; type?: string; components?: Component[] };

/** Every component in the tree, parents before children. */
export function allComponents(components: Component[] = []): Component[] {
  const out: Component[] = [];
  const visit = (list: Component[]) => {
    for (const c of list || []) {
      if (!c || typeof c !== 'object') continue;
      out.push(c);
      if (Array.isArray(c.components)) visit(c.components);
    }
  };
  visit(components);
  return out;
}

/** How rules name a field: its key, or its id for keyless components (groups, text, ...). */
export function identifierOf(c: Component): string | undefined {
  return c.key || c.id;
}

/** Field types that hold a value a user can edit (the targets of most Form Logics rules). */
export const INPUT_TYPES = [
  'textfield', 'textarea', 'number', 'select', 'radio', 'checkbox', 'checklist', 'taglist',
  'datetime', 'filepicker', 'dropdown', 'fileupload', 'datatable', 'gridfield', 'imageannotate'
];

/** Multi-select types: their value is a list. */
export const MULTI_SELECT_TYPES = ['checklist', 'taglist'];
