---
id: lesson/17-add-an-entry-to-a-built-in-group
title: "Add an entry to a built-in group"
kind: lesson
status: article-differs-source-wins
order: 17
part: 3
tracks: [panel]
minutes: 10
summary: "To put a setting into General or another built-in group, run below the default provider, find the group by id, return the list unchanged when it is missing, and push or splice your entry. Give it an id with the field id, an isEdited that reads the input node, and guard on the field type. For a new field type, built-in entries are switched on with config.propertiesPanelEntries."
keywords: [built-in group, general, validation, appearance, layout, group id, entry id, push, splice, after key, guard, type guard, isEdited, closure, propertiesPanelEntries, isDefaultVisible, hasEntryConfigured, custom type, Computed value, evaluator kit]
sources:
  - type: article
    ref: "A5 The Properties Panel provider contract"
    note: "source wins (blueprint §8): isEdited gets the input node, so (element) => element.myProperty is always false; isDefaultVisible is the default provider's filter, it is not tied to isEdited"
  - type: article
    ref: "A6 Overriding default entries"
    note: "source wins: priority runs the other way; the overrides at 1000 run after the default provider only by registration order"
  - type: source
    ref: "src/book/build/evaluator.ts#L147-L171 (Field Guide)"
    note: "the lab's Compute entry and its provider: priority 500, a number guard, pushed into General"
  - type: source
    ref: "src/formjs/fieldTypes/common/propertiesPanel/TabTitlePropertiesProvider.js#L13-L57"
    note: "the source's Tab title: General found by id, a guard, spliced after the key entry, isEdited as a closure over the field"
  - type: source
    ref: "src/formjs/fieldTypes/common/propertiesPanel/AutoFillPropertiesProvider.js#L281-L304"
    note: "the source's API auto-fill entries pushed at the end of General, with a type list and a missing-group guard"
  - type: source
    ref: "src/formjs/fieldTypes/radio/propertiesPanel/RadioPropertiesProvider.js#L13-L43"
    note: "the source's radio rules pushed into General; one id for every radio"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L14235-L14248"
    note: "the built-in group order of the default provider"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L13464-L13559"
    note: "GeneralGroup: a new object with a new entries array on every call"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L6220-L6238"
    note: "the edited dot: isEdited(input node), false when the entry has no node"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L14211-L14233"
    note: "_filterVisibleEntries: isDefaultVisible(field) or the id listed in config.propertiesPanelEntries"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L10060-L10071"
    note: "INPUTS (the built-in input types) and hasEntryConfigured"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L10526-L10545"
    note: "the Key entry is visible for keyed types"
  - type: upstream
    ref: "@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L3971-L3980"
    note: "isFeelEntryEdited(node): true when the input has a value"
  - type: source
    ref: "src/formjs/fields/dropdown.ts#L262-L274 (Field Guide)"
    note: "a new type that switches on built-in entries with propertiesPanelEntries"
related: [article/05-properties-panel-contract, article/06-overriding-default-entries, reference/properties-panel-providers, issue/missing-entries-for-custom-type, lesson/16-priority-and-ordering-corrected, lesson/18-replace-or-remove-a-default-entry]
lab:
  type: build
  kit: evaluator
steps:
  - title: "Find the new entry"
    text: 'Click **Canvas**, then click the *Total* field. Open **General**: its last entry, **Computed value**, is not from form-js. A provider at 500 pushed it into the built-in group. (The choices above the lab belong to lesson 48; leave them as they are.)'
  - title: "Edit it"
    text: 'In **Computed value**, replace the text with `quantity * price + 1`. The entry writes `compute_expression` on the field.'
    check: { kind: schema, field: total, path: compute_expression, equals: "=quantity * price + 1" }
  - title: "The form uses it"
    text: 'Click **Preview**: *Total* already shows 8 (2 × 3.5 + 1), because the new rule ran when the lab imported the changed schema. Set *Quantity* to `3`. *Total* is now 11.5 (3 × 3.5 + 1), and VAT follows.'
    check: { kind: data, field: total, equals: 11.5 }
  - title: "Every number field gets it"
    text: 'Click **Canvas** and click *Quantity*. Its General group ends with an empty **Computed value** too: the provider guards on the field type, not on one field.'
    check: { kind: selected, field: quantity }
---

# Add an entry to a built-in group

A new group is right for a set of settings (lesson 11). One extra setting often belongs where people already look: in **General**, next to Key and Label. This lesson adds an entry to a group that form-js built.

## What you will do

- Find an entry that a custom provider pushed into General.
- Edit it and see the running form use it.
- See that the provider adds it to every field of one type.

## The provider

The lab's evaluator kit adds one FEEL entry to General for every number field (`src/book/build/evaluator.ts#L155-L166`, shortened):

```js
class ComputePropertiesProvider {
  static $inject = ['propertiesPanel'];
  constructor(propertiesPanel) {
    propertiesPanel.registerProvider(this, 500);        // below 1000: General exists
  }
  getGroups(field, editField) {
    return (groups) => {
      if (field.type !== 'number') return groups;        // the type guard
      const general = groups.find((g) => g.id === 'general');
      general?.entries.push({
        id: `compute-expression-${field.id}`,             // unique on the page
        component: ComputeEntry,
        editField,
        isEdited: isFeelEntryEdited
      });
      return groups;
    };
  }
}
```

`ComputeEntry` renders a `FeelEntry` whose `setValue` calls `editField(field, ['compute_expression'], value)` (`#L141-L147`). The provider goes into the editor's modules only; the evaluator that reads the key goes into the viewer (`#L163-L164`).

## Four rules

**1. Run below 1000.** The default provider builds the built-in groups at 1000 (lesson 16). Below it, they exist when your provider runs.

**2. Find the group by id, and guard.** The ids are stable: `general`, the option groups (`valuesSource`, `staticOptions`, `dynamicOptions`, `optionsExpression`), the table's header groups, `securityAttributes`, `condition`, `layout`, `appearance`, `serialization`, `constraints`, `validation` and `custom-values`, in that order (upstream `@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L14241`). A group without entries is dropped (`#L14245-L14247`), and another provider may have removed one. So return the list unchanged when the group is missing. The lab uses `general?.`; the source's providers return early (`src/formjs/fieldTypes/common/propertiesPanel/AutoFillPropertiesProvider.js#L294-L297`).

**3. Pick the place.** `push` puts the entry at the end. To put it next to another entry, find that entry's id. The source's Tab title goes right after Key (`src/formjs/fieldTypes/common/propertiesPanel/TabTitlePropertiesProvider.js#L30-L50`, shortened):

```js
const at = general.entries.findIndex((e) => e.id === 'key');
if (at !== -1) general.entries.splice(at + 1, 0, tabTitleEntry);
else general.entries.push(tabTitleEntry);
```

Changing the group in place is safe here: `GeneralGroup` makes a new object with a new `entries` array on every call (upstream `#L13464-L13559`), and the panel calls it again on every change. Still, return the list from the updater.

**4. Guard on the type.** `getGroups` runs for every selected field, the form root included. Without the guard, a text field and a radio would get the setting too. The Tab title skips only the form root, so every component gets it (`TabTitlePropertiesProvider.js#L20-L23`).

## The entry itself

- **The id carries the field id.** The panel looks up `[data-entry-id="…"]` in the whole document to set the group's "edited" dot (upstream `@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L6229`). With the field id in it, the entry also gets a fresh component when you select another field of the same type, so no local state is carried over. The source's radio rules use `'radio-conditional-rules'` for every radio (`src/formjs/fieldTypes/radio/propertiesPanel/RadioPropertiesProvider.js#L28`).
- **`isEdited` reads the input node.** The panel calls `isEdited(input)` with the entry's `.bio-properties-panel-input`, and false when it finds no node (upstream `#L6230-L6234`). `isFeelEntryEdited` checks that the input has a value (upstream `@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L3971-L3980`). Article 5's `isEdited: (element) => !!element.myProperty` reads a key of the DOM node, so it is always false. A closure works: the Tab title uses `() => !!get(field, ['tabTitle'])` (`TabTitlePropertiesProvider.js#L39-L42`).

## Built-in entries for a new type

The reverse case: your own field type needs a built-in entry, say Description. Most built-in entries check a fixed list of form-js types with `isDefaultVisible`. Description, Disabled and Read only show for the built-in inputs only (`INPUTS`, upstream `@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L10060-L10061`). The default provider keeps such an entry if `isDefaultVisible(field)` is true **or** the field type's config lists the entry id in `propertiesPanelEntries` (`#L14211-L14233`, `#L10063-L10071`). Key is visible for every keyed type (`#L10526-L10545`).

So a new type switches entries on in its config. The Field Guide's Dropdown+ does (`src/formjs/fields/dropdown.ts#L270`):

```js
DropdownField.config = {
  type: 'dropdown', keyed: true, /* … */
  propertiesPanelEntries: ['key', 'label', 'description', 'disabled', 'readonly']
};
```

Without it, the panel of a new type is almost empty ([the missing entries issue](/issues/missing-entries-for-custom-type)). The list works only for the default provider's own entries. Your provider's entries never pass through that filter, so their `isDefaultVisible` is not called; guard in `getGroups` instead.

## What to remember

- Run below 1000, find the group by id, and return the list unchanged when it is missing.
- `push` for the end, `findIndex` + `splice` to go next to an entry; guard on `field.type`.
- An id with the field id, `isEdited` on the input node (or a closure), and `propertiesPanelEntries` to switch built-in entries on for a new type.

## Next

[18 · Replace or remove a default entry](/book/18-replace-or-remove-a-default-entry): take a built-in entry out and put your own in its place.
