---
id: issue/missing-entries-for-custom-type
title: "A new field type gets an almost empty properties panel"
kind: issue
status: verified-against-source
order: 13
area: Properties Panel
symptom: "Your custom field's panel has no Label, Description, Disabled, Read only or Required entries, or your own logic entries are missing for the newest type."
seen: "5 fix commits in one project over 10 months · 2 GitHub issues and the official blog · reproduced on 2.3.0"
summary: "Built-in entries check a fixed list of built-in types and show for any other type only when config.propertiesPanelEntries names their id; your own providers repeat the problem when each one keeps its own type list. List the entry ids in the field config, and keep one shared list of types for your own entries."
keywords: [propertiesPanelEntries, isDefaultVisible, hasEntryConfigured, INPUTS, key, label, description, disabled, readonly, required, validation group, supported types, allow-list, type list, custom field type, empty properties panel, missing entries]
sources:
  - type: community
    ref: "How to get a required validation or a Validation group on a custom component (bpmn-io/form-js-examples#14, 2024, open, no answer)"
    url: "https://github.com/bpmn-io/form-js-examples/issues/14"
  - type: community
    ref: "Make the built-in entries reusable; names propertiesPanelEntries as the current way (bpmn-io/form-js#952, 2023, open)"
    url: "https://github.com/bpmn-io/form-js/issues/952"
  - type: community
    ref: "propertiesPanelEntries picks the default entries (bpmn.io blog, 2023)"
    url: "https://bpmn.io/blog/posts/2023-custom-form-components"
  - type: history
    ref: "Project history: 5 fix commits, 2025-10 to 2026-08"
    note: "each provider and entry kept its own array of supported field types; one commit edited 12 lists to add two types; a shared constant later replaced most of them, and 8 local lists remain"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L10472-L10482 (INPUTS and hasEntryConfigured)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L14896-L14920 (_filterVisibleEntries: isDefaultVisible(field) || hasEntryConfigured(config, entry.id))"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L14278-L14285 (the required entry: isDefaultVisible is INPUTS.includes(field.type))"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 run for this page in Chrome: a keyed custom type with no propertiesPanelEntries shows only key, conditional-hide and columns; with the list below it also shows label, description, disabled, readonly and required, and the Validation group appears; with readonly: true and no validation set, that group is not shown"
  - type: source
    ref: "src/formjs/runtime/schema.ts#L29-L33 (INPUT_TYPES, one list for every rule) (Field Guide)"
  - type: source
    ref: "src/formjs/fields/dropdown.ts (DropdownField.config.propertiesPanelEntries) (Field Guide)"
related: [reference/properties-panel-providers, article/06-overriding-default-entries, article/19-form-logics-group, issue/provider-order-and-blank-panel]
---

# A new field type gets an almost empty properties panel

## What you see

- You register a new type and select it in the editor. The panel shows almost nothing: Key (if the config has `keyed: true`), the hide condition and Columns. There is no Label, no Description, no Disabled, no Read only, and no Validation group, so nobody can make the field required.
- Or the form-js entries are there, but your own entries (a rule, a binding, a lock) are missing for the newest type, while older types have them.

## Why it happens

**Built-in entries.** Each built-in entry carries an `isDefaultVisible(field)` check against fixed lists of built-in types. For example, the Required entry is visible when `INPUTS.includes(field.type)`, and `INPUTS` holds `checkbox`, `checklist`, `datetime`, `number`, `radio`, `select`, `taglist`, `textfield`, `textarea` and `filepicker`. The default provider then keeps an entry if `isDefaultVisible(field)` is true **or** the field's config lists the entry id in `propertiesPanelEntries`. A new type is in no list, so it gets only the entries without a check, unless its config names them.

**Your own entries.** The same trap, one level up. In one production project, every provider and entry kept its own array of supported types. One commit had to edit twelve lists to add two types. Over ten months, five commits added a new type to lists that had been missed. A shared constant replaced most of the lists later, but not all of them.

## The fix

Name the built-in entries you want in the field's config:

```js
MyField.config = {
  type: 'myfield',
  keyed: true,
  name: 'My field',
  group: 'basic-input',
  propertiesPanelEntries: ['key', 'label', 'description', 'disabled', 'readonly', 'required'],
  create: (attrs = {}) => ({ ...attrs })     // needed: without it the import throws
};
```

Without `create`, `importSchema` rejects with `config.create is not a function`.

For your own entries, keep one list and import it everywhere:

```js
// types.js
export const INPUT_TYPES = ['textfield', 'textarea', 'number', 'select', 'myfield' /* … */];

// any provider or entry
if (!INPUT_TYPES.includes(field.type)) return groups;
```

The Validation group's entries have ids too (`pattern`, `min`, …); list the ones that make sense for your type. Anything else goes into your own group through a provider.

Since form-js 2.2.2 there is one more reason for a missing Validation group: the editor does not show it for a field with `readonly: true`, unless the field already has validation. Setting Read only to `true` in the editor also removes the `validate` object from the field. A FEEL text in `readonly` does neither. We ran all three on 2.3.0; 1.21.2 always shows the group.

## How to check

Select the new type in the editor. Key, Label and every entry you listed are there, and the Validation group shows Required (with Read only off). Add one more type to the shared list: every rule entry shows for it, and no other file changes.

## In this site

Dropdown+ lists `key`, `label`, `description`, `disabled` and `readonly` in its config. Every Form Logics entry reads `INPUT_TYPES` from `src/formjs/runtime/schema.ts`. See [/components/dropdown](/components/dropdown).

## Asked in the community

- [How to inject custom validation in custom components](https://github.com/bpmn-io/form-js-examples/issues/14) (open)
- [make reusable default entries component of propertiesPanel](https://github.com/bpmn-io/form-js/issues/952) (open)
