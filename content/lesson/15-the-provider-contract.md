---
id: lesson/15-the-provider-contract
title: "The provider contract"
kind: lesson
status: article-differs-source-wins
order: 15
part: 3
tracks: [panel]
minutes: 10
summary: "Every group in the Properties Panel comes from a provider: a service that registers with propertiesPanel.registerProvider(this, priority) and returns, from getGroups(field, editField), a function that gets the groups so far and returns the new list. The panel runs every provider again for each selection and each change; an entry is { id, component, … } and edits the schema through editField, one command per call."
keywords: [properties provider, provider contract, registerProvider, getGroups, middleware, groups, entries, entry id, component, element, editField, editFormField, isEdited, type guard, form root, type default, Form Logics, undo]
sources:
  - type: article
    ref: "A5 The Properties Panel provider contract"
    note: "source wins (blueprint §8): a higher priority runs first and the default provider is at 1000; a getGroups that returns an array makes the panel throw, it does not only drop the later providers; isEdited gets the entry's input node, not the field"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L6302-L6343"
    note: "the panel re-reads the selection on changed, import.done and selection.changed; editField = modeling.editFormField; groups = reduce over the providers from [], updater(groups)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L10231-L10251"
    note: "registerProvider(provider, priority): default 1000, console.error when getGroups is missing; _getProviders fires propertiesPanel.getProviders"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L14891-L14936"
    note: "the default provider: registered at 1000, appends General, the option groups, Condition, Layout, Appearance, Serialization, Constraints, Validation, Custom properties"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L2970-L2980"
    note: "a group is rendered with its own component, Group by default"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L2633-L2651"
    note: "the edited dot: the entry's node is found by data-entry-id, then isEdited(input node)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L2698-L2707"
    note: "an entry is rendered as <component {...entry} element={field} />"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L9969-L9980"
    note: "editFormField: one formField.edit command for one key or an object of keys"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L9525-L9552"
    note: "the edit command changes the field object in place and sets the schema state again (changed)"
  - type: source
    ref: "src/formjs/editor/FormLogicsPropertiesProvider.ts#L27-L61 (Field Guide)"
    note: "the Form Logics provider: priority 500, skips the form root, inserts its group after General"
  - type: source
    ref: "src/formjs/fields/panel.ts#L409-L431 (Field Guide)"
    note: "the components provider: priority 400, groups only for its own types"
  - type: source
    ref: "src/formjs/editor/entries.ts#L155-L168 (Field Guide)"
    note: "the Form Logics entries: chosen per field type, ids end with the field id"
  - type: source
    ref: "src/formjs/fieldTypes/common/propertiesPanel/TabTitlePropertiesProvider.js#L13-L57"
    note: "a source provider with the whole contract: $inject, registerProvider(this, 500), a guard for the form root, a missing-group guard, an id with the field id"
  - type: source
    ref: "src/formjs/extention/BindingEntry/BindingEntry.js#L19-L25"
    note: "the source Binding entry: the same id for every field, and isEdited reads a key of what it gets"
  - type: sample
    ref: "src/samples/lessons/15-site-visit-panel.form.json (Field Guide lesson sample)"
related: [article/05-properties-panel-contract, reference/properties-panel-providers, issue/provider-order-and-blank-panel, lesson/11-give-it-its-own-properties-group, lesson/16-priority-and-ordering-corrected]
lab:
  type: studio
  sample: 15-site-visit-panel
  mode: extended
  select: site_name
steps:
  - title: "Three providers, one panel"
    text: '*Site name* is selected. The panel shows General, Form Logics, Layout, Appearance, Validation and Custom properties. Form Logics comes from a Field Guide provider; all the others come from the form-js default provider.'
  - title: "Select a Dropdown+"
    text: 'In the field picker, pick **Team**. Now **Options**, **Static options** and **Option rules** sit right after General. A third provider made them, and only for this type.'
    check: { kind: selected, field: team }
  - title: "Select the text view"
    text: 'Pick **#### Site visit** (the text view). Its Form Logics group has one entry, **Hide if**: the provider chose its entries for this field type.'
    check: { kind: selected, field: f_intro }
  - title: "Edit through a built-in entry"
    text: 'Pick **Site name** again. In **General**, change **Field label** to `Site`.'
    check: { kind: schema, field: site_name, path: label, equals: "Site" }
  - title: "Edit through a custom entry"
    text: 'Open **Form Logics** and write `visit_type = "install"` in **Hide if**.'
    check: { kind: schema, field: site_name, path: conditional.hide, equals: '=visit_type = "install"' }
  - title: "One edit, one undo step"
    text: 'Click **Undo** (↶). The rule goes away and the label stays `Site`: both entries edit through the same `editField`, one command per call. If you typed slowly, the panel saved the rule in parts; click Undo until the Hide if box is empty.'
    check: { kind: schema, field: site_name, path: conditional.hide, absent: true }
---

# The provider contract

The Properties Panel has no fixed list of settings. Every group you see comes from a **provider**, and a provider can add, change or remove what the providers before it made. This lesson takes one provider apart and shows how the panel calls it.

## What you will do

- Select different fields and see which providers answer for each.
- Edit the schema through a built-in entry and through a custom one.
- Undo one edit and see that each entry change is one command.

## A provider is a service

A provider is a class in a module, like any other service. The source's Tab title provider shows the whole contract in 45 lines (`src/formjs/fieldTypes/common/propertiesPanel/TabTitlePropertiesProvider.js#L13-L57`, shortened):

```js
export class TabTitlePropertiesProvider {
  constructor(propertiesPanel) {
    propertiesPanel.registerProvider(this, 500);
  }
  getGroups(field, editField) {
    return (groups) => {                                    // a function, not the groups
      if (!field.type || field.type === 'default') return groups; // the form itself
      const general = groups.find((g) => g.id === 'general');
      if (!general) return groups;
      general.entries.push({ id: `tab-title-${field.id}`, component: TabTitleEntry, field, editField });
      return groups;
    };
  }
}
TabTitlePropertiesProvider.$inject = ['propertiesPanel'];
```

Three rules come with it:

1. **Register in the constructor.** `registerProvider(provider, priority)` adds a listener at that priority; without a number it uses 1000 (upstream `@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L10231-L10243`). An object without `getGroups` only gets a console error and is ignored.
2. **Return a function.** `getGroups(field, editField)` returns an updater `(groups) => groups`.
3. **Always return the list.** The updater must return an array for every field, including the ones it does not care about.

## How the panel calls it

For the selected field, the panel asks every provider for its updater and runs them one after the other, starting from an empty list (upstream `#L6333-L6343`):

```js
groups = providers.reduce((groups, provider) => provider.getGroups(field, editField)(groups), []);
```

The first provider in the chain is the form-js default provider. It appends General, the option groups, Condition, Layout, Appearance, Serialization, Validation and Custom properties, and drops the groups that have no entries (`#L14891-L14936`). Lesson 16 explains why it runs first.

This runs more often than you might think. The panel re-reads the selection on `selection.changed`, `import.done` and `changed` (`#L6302-L6325`), and every edit fires `changed`. So **every provider runs again after every edit**, for the selected field. Keep `getGroups` cheap and free of side effects.

Article 5 says that a `getGroups` which returns the groups instead of a function makes only the later providers produce nothing. The panel calls the returned value: an array is not a function, so the render throws. The same happens when an updater forgets `return groups`. We ran both: in 1.21.2 the panel stays empty; in 2.3.0 the panel is drawn together with the Palette and the canvas, so the **whole editor** goes blank ([the blank panel issue](/issues/provider-order-and-blank-panel)).

`field` is not always a field. With nothing selected it is the **form root**, `type: 'default'` (`#L6298-L6300`). The Field Guide's Form Logics provider returns the groups unchanged for it (`src/formjs/editor/FormLogicsPropertiesProvider.ts#L37`).

## What the lab shows

Three providers build this panel: the default one (1000), Form Logics (500) and the components provider (400) (`src/formjs/fields/panel.ts#L413-L431`). Each one decides per field:

- *Site name* (a text field): the components provider has no groups for `textfield` and returns the list unchanged.
- *Team* (a Dropdown+): it adds Options, Static options and Option rules.
- The text view: Form Logics adds only Hide if, because its entries are chosen per type (`src/formjs/editor/entries.ts#L155-L168`).

## Groups and entries

A group is `{ id, label, entries }`. It can also bring its own component, like the list groups in lesson 24 (upstream `#L2970-L2980`). An entry is `{ id, component, … }`. Every other key you put on it is passed to the component, plus `element`, the selected field (`#L2698-L2707`):

```js
{ id: `tab-title-${field.id}`, component: TabTitleEntry, field, editField }
// rendered as <TabTitleEntry id=… component=… field=… editField=… element={field} />
```

So `editField` reaches the component only if you put it on the entry.

- **The id must be unique on the page.** The panel finds an entry's DOM node with `[data-entry-id="…"]` in the whole document (upstream `#L2642`). Add the field id, as `tab-title-${field.id}` does. The source's Binding entry uses `'feel-expression'` for every field (`src/formjs/extention/BindingEntry/BindingEntry.js#L21`).
- **`isEdited` gets the entry's input node**, not the field (upstream `#L2646-L2647`). Use a helper from `@bpmn-io/properties-panel` such as `isTextFieldEntryEdited`, or a closure over `field`. The source's Binding entry has `isEdited: (field) => !!get(field, PATH)`: it reads a key of the input node, so the dot never shows (`BindingEntry.js#L23`). Article 5 gets this wrong, too.

## editField: one call, one command

`editField` is `modeling.editFormField` (upstream `#L6330`). One call runs one `formField.edit` command, for one key or an object of keys (`#L9969-L9980`). The command changes the field object in place and sets the schema again, which fires `changed` (`#L9525-L9552`). That is why the last step of the lab needs one Undo for the rule, and none for the label.

## What to remember

- A provider registers with `registerProvider(this, priority)` and returns, from `getGroups(field, editField)`, a function that gets the groups and always returns a list.
- The panel runs every provider again for each selection and each change, also for the form root (`type: 'default'`); guard on the type.
- An entry is `{ id, component, … }`: a page-unique id, `isEdited` that reads the input node, and one `editField` call per user action.

## Next

[16 · Priority and ordering (corrected)](/book/16-priority-and-ordering-corrected): who runs first, and why the last provider decides the place.
