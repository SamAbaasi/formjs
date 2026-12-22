---
id: lesson/11-give-it-its-own-properties-group
title: "Give it its own properties group"
kind: lesson
status: article-differs-source-wins
order: 11
part: 2
tracks: [component]
minutes: 12
summary: "A properties provider is a service that calls propertiesPanel.registerProvider(this, priority) and returns, from getGroups(field, editField), a function that gets the groups so far and returns new ones. A higher priority runs first; the default provider is at 1000. One editField call is one command, so one undo step."
keywords: [properties provider, registerProvider, priority, getGroups, middleware, groups, entries, entry id, component, element, editField, editFormField, undo, NumberFieldEntry, isEdited, data-entry-id, type guard, rating_max, Rating group]
sources:
  - type: article
    ref: "A5 The Properties Panel provider contract"
    note: "source wins (blueprint §8): a higher priority runs first, and the built-in provider is at 1000, not 500"
  - type: article
    ref: "A2 Building your first custom field (four layers)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L9820-L9840"
    note: "registerProvider(provider, priority = 1000): a listener on propertiesPanel.getProviders; _getProviders fires it"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L457-L485"
    note: "EventBus: listeners are ordered from high to low priority; equal priorities keep their order"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L9698-L9711"
    note: "editField = modeling.editFormField; groups = reduce over the providers, each updater gets the groups so far"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L14206-L14251"
    note: "the default provider: registerProvider(this) at 1000, General first, entries filtered by isDefaultVisible"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L5186-L5197"
    note: "editFormField: one formField.edit command for one key or an object of keys"
  - type: upstream
    ref: "@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L1229-L1244"
    note: "a group's 'edited' dot: each entry's node is found by data-entry-id in the document, then isEdited(input)"
  - type: upstream
    ref: "@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L1290-L1302"
    note: "an entry component gets the entry's own keys plus element (the selected field)"
  - type: source
    ref: "src/book/build/rating.ts#L94-L112 (Field Guide)"
    note: "the lab's MaxEntry, RatingPropertiesProvider and panel module"
  - type: source
    ref: "src/book/build/rating.ts#L114-L117 (Field Guide)"
    note: "the panel module goes to the editor only"
  - type: source
    ref: "src/formjs/fields/panel.ts#L413-L431 (Field Guide)"
    note: "the shipped components' provider: priority 400, after General or the field's own options"
  - type: source
    ref: "src/formjs/fieldTypes/gridField/propertiesPanel/GridFieldPropertiesProvider.js#L768-L790"
    note: "the source's grid provider: priority 500, a type guard, entries pushed into General"
related: [article/05-properties-panel-contract, article/02-custom-field-four-layers, reference/properties-panel-providers, lesson/09-register-it-see-it-in-the-palette, lesson/32-fx-toggle-static-or-expression]
lab:
  type: build
steps:
  - title: "No setting yet"
    text: 'Click **Canvas** and click the Rating field. The panel shows **General** with only **Key**: nothing for the number of stars, although the schema has `rating_max: 5`.'
  - title: "Add the provider"
    text: 'Tick **Properties group**. The lab loads a properties provider into the editor. Click **Code** to read part 4.'
    check: { kind: build, path: panelGroup, equals: true }
  - title: "Edit the new setting"
    text: 'Click **Canvas**, click the Rating field, and open the new **Rating** group, right after General. Set **Highest rating** to `7`.'
    check: { kind: schema, field: score, path: rating_max, equals: 7 }
  - title: "The renderer follows"
    text: 'Click **Preview**: there are 7 stars now. Click the 7th.'
    check: { kind: data, field: score, equals: 7 }
---

# Give it its own properties group

The Rating field reads `field.rating_max`, but nothing in the editor can change it. A form builder should not edit JSON. This lesson adds a **Rating** group to the Properties Panel with one entry for that key.

## What you will do

- Load a properties provider into the editor.
- Edit the new setting and watch the schema and the preview.

## The provider

A provider is a service with one method, `getGroups` (`src/book/build/rating.ts#L100-L111`, shortened):

```js
class RatingPropertiesProvider {
  static $inject = ['propertiesPanel'];
  constructor(propertiesPanel) {
    propertiesPanel.registerProvider(this, 500);
  }
  getGroups(field, editField) {
    return (groups) => {                        // a function, not the groups
      if (field.type !== 'rating') return groups; // every field passes through here
      const group = {
        id: 'rating', label: 'Rating',
        entries: [{ id: `rating-max-${field.id}`, component: MaxEntry, editField, isEdited: isNumberFieldEntryEdited }]
      };
      const at = groups.findIndex((g) => g.id === 'general');
      return [...groups.slice(0, at + 1), group, ...groups.slice(at + 1)];
    };
  }
}
export const RatingPropertiesModule = {
  __init__: ['ratingPropertiesProvider'],
  ratingPropertiesProvider: ['type', RatingPropertiesProvider]
};
```

It goes into the **editor's** `additionalModules` only. The viewer has no panel (`#L114-L117`).

## How the panel uses it

For the selected field, the panel asks every provider for an updater and runs them in turn, each on the result of the one before (upstream `@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L9698-L9711`):

```js
groups = providers.reduce((groups, provider) => provider.getGroups(field, editField)(groups), []);
```

So a provider can add, reorder, replace or remove groups, but only those that exist when its turn comes. That is set by the priority.

`registerProvider(provider, priority)` adds a listener with that priority; the default is 1000 (`#L9820-L9840`). The event bus calls listeners **from high to low** priority, and equal priorities in the order they were added (`#L457-L485`). The default provider registers without a priority, so at 1000 (`#L14206-L14210`), and builds General and the other built-in groups.

| Priority | Runs | Sees |
|---|---|---|
| above 1000 | before the default provider | an empty list; the default provider adds its groups after yours |
| 1000 | with the default provider, in load order | depends on the order of the modules |
| below 1000 (500, 400) | after it | General, Validation and the rest, ready to change |

Article 5 says the opposite: "Higher numbers run later" and the built-ins are at 500. The source wins: the built-in provider is at 1000 and a higher number runs first. Both the lab and the original project's grid provider use 500 (`src/formjs/fieldTypes/gridField/propertiesPanel/GridFieldPropertiesProvider.js#L768-L790`) and so run after the built-in groups exist. The shipped Field Guide components use 400, after the Form Logics group at 500 (`src/formjs/fields/panel.ts#L413-L431`).

The type guard matters: `getGroups` runs for **every** selected field, including the form itself. Without the guard, every field would get a Rating group.

## The entry

An entry is an object: `id`, `component`, and anything else the component needs. The panel renders `<component {...entry} element={field} />` (upstream `@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L1290-L1302`). The lab's entry is a `NumberFieldEntry` (`src/book/build/rating.ts#L94-L99`, shortened):

```js
function MaxEntry({ element: field, id, editField }) {
  const debounce = useDebounce();
  return html`<${NumberFieldEntry} element=${field} id=${id} label="Highest rating" min=${1} max=${10}
    debounce=${debounce} getValue=${() => field.rating_max ?? 5}
    setValue=${(v) => editField(field, ['rating_max'], v === '' || v == null ? undefined : Number(v))} />`;
}
```

- **The id** must be unique on the page. The panel finds each entry's DOM node with `[data-entry-id="…"]` in the whole document to set the group's "edited" dot (`#L1229-L1244`). Adding `field.id` keeps it unique.
- **`isEdited`** gets that entry's input and says whether to show the dot.
- **`editField`** is `modeling.editFormField` (`#L9698`). One call is one `formField.edit` command, for one key or for an object of keys (`#L5186-L5197`). So one call is one undo step. To change two keys together, pass `{ a: 1, b: 2 }` in one call; two calls need two Undo clicks (lesson 32).

## What to remember

- A provider returns, from `getGroups(field, editField)`, a function that gets the groups so far and returns the new list; guard on `field.type`.
- A higher priority runs **first**; the built-in provider is at 1000, so use a lower number to see and extend its groups.
- An entry is `{ id, component, … }`; keep the id unique and change the schema with one `editField` call per user action.

## Next

[12 · Wrap, don't replace: extend a built-in](/book/12-wrap-dont-replace-extend-a-built-in): add behaviour to a built-in type without rewriting it.
