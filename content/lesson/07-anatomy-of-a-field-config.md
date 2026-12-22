---
id: lesson/07-anatomy-of-a-field-config
title: "Anatomy of a field config"
kind: lesson
status: article-differs-source-wins
order: 7
part: 2
tracks: [component]
minutes: 10
summary: "A field type is a renderer with a static config. form-js reads it to build the field and its first value (type, keyed, create, emptyValue, sanitizeValue); the editor's Palette reads name or label, group and icon; the Properties Panel reads keyed and propertiesPanelEntries to pick its built-in entries."
keywords: [field config, config, type, key, keyed, label, name, group, icon, iconUrl, emptyValue, sanitizeValue, create, propertiesPanelEntries, Palette, FieldFactory, text view, Dropdown+]
sources:
  - type: article
    ref: "A2 Building your first custom field (four layers)"
    note: "source wins (blueprint §8): the Palette reads config.name before config.label; create() also runs on import, not only on drop; Key is shown for every keyed type, whatever propertiesPanelEntries says"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L8680-L8737"
    note: "FieldFactory.create: unknown type and missing config errors, config.label as the default label, config.create(attrs, isNewField), a key for every keyed field"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9904-L9920"
    note: "first value of a keyed field: the data, else defaultValue, else config.emptyValue; incoming data goes through config.sanitizeValue"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L5038-L5050"
    note: "Text.config: keyed false, name 'Text view', no emptyValue"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L5261-L5284"
    note: "Textfield.config: name 'Text field', emptyValue '', sanitizeValue"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L1694-L1709"
    note: "collectPaletteEntries: label = config.name || config.label, group, icon, iconUrl"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L1555-L1570"
    note: "the five Palette groups: basic-input, selection, presentation, container, action"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L1671-L1686"
    note: "groupEntries pushes each entry into its group; an unknown group id has no group to push into"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L10533-L10546"
    note: "the Key entry is visible when config.keyed is true"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L14211-L14233"
    note: "_filterVisibleEntries: isDefaultVisible(field) or the entry id in config.propertiesPanelEntries"
  - type: source
    ref: "src/formjs/fields/dropdown.ts#L262-L275 (Field Guide)"
    note: "the Dropdown+ config"
  - type: source
    ref: "src/formjs/fields/datetime.ts#L75-L84 (Field Guide)"
    note: "name and label both set, because the Palette reads name first"
  - type: source
    ref: "src/formjs/fields/dynamicList.ts#L67-L75 (Field Guide)"
    note: "create() runs on import too, so the field's own attributes must win"
  - type: source
    ref: "src/formjs/fieldTypes/gridField/render/Gridfield.js#L741-L753"
    note: "the source's grid config spreads FilePicker.config and overrides type, label, iconUrl and propertiesPanelEntries"
  - type: sample
    ref: "src/samples/lessons/07-field-config.form.json (Field Guide lesson sample)"
related: [article/02-custom-field-four-layers, reference/components, reference/schema-keys, reference/properties-panel-providers, lesson/08-write-a-preact-renderer, lesson/09-register-it-see-it-in-the-palette]
lab:
  type: studio
  sample: 07-field-config
  mode: extended
steps:
  - title: "Pick Reference"
    text: 'In the **Field** list, pick *Reference*. The panel header says **Text field**: the name of its type. **General** has a **Key** entry.'
    check: { kind: selected, field: reference }
  - title: "Change the key"
    text: 'In **General**, set **Key** to `case_ref`.'
    check: { kind: schema, field: f_reference, path: key, equals: case_ref }
  - title: "Type a value"
    text: 'In the preview, type `A-100` in *Reference*. The value is stored under the new key, `case_ref`.'
    check: { kind: data, field: case_ref, equals: "A-100" }
  - title: "Pick the text view"
    text: 'Pick the text view (*A text view has no key…*). **General** has only **Text**: no Key and no label. Its config says `keyed: false`.'
    check: { kind: selected, field: f_intro }
  - title: "Pick Team"
    text: 'Pick *Team*, a **Dropdown+**. This type is not built in. Its **General** shows Field label, Field description and Key, because its config lists them in `propertiesPanelEntries`.'
    check: { kind: selected, field: team }
  - title: "Find the types in the Palette"
    text: 'Click **Editor canvas**. In the Palette, *Dropdown+* (icon D+) is under **Selection** and *Date & time* is under **Input**. The label, the group and the icon come from each config.'
---

# Anatomy of a field config

A field type in Form.js is two things: a component that draws the field, and a static `config` object on that component. This lesson is about the config. Form.js, the Palette and the Properties Panel all read it, each for its own reasons.

## What you will do

- Rename a key and see where the value goes.
- Compare a field that holds a value with one that does not.
- Find the config's label, group and icon in the Palette.

## One object, three readers

This is the config of the Field Guide's Dropdown+ (`src/formjs/fields/dropdown.ts#L262-L275`), a little shorter:

```js
DropdownField.config = {
  type: 'dropdown',           // the schema's "type"
  keyed: true,                // it holds a value under field.key
  label: 'Dropdown+',         // Palette entry and default field label
  group: 'selection',         // Palette group
  iconUrl: paletteIcon('D+'), // Palette icon
  emptyValue: null,           // first value when there is no data
  sanitizeValue: ({ value, formField }) => /* clean incoming data */,
  propertiesPanelEntries: ['key', 'label', 'description', 'disabled', 'readonly'],
  create: (options = {}) => ({ dropdown_config: { /* defaults */ }, ...options })
};
```

| Key | Read by | What it does |
|---|---|---|
| `type` | form-js | links schema components to this renderer |
| `keyed` | form-js, panel | the field gets a `key`, a first value and a place in the submitted data; the panel shows **Key** |
| `name` / `label` | Palette | the entry's text (`name` first, then `label`) |
| `label` | form-js | the default label of a new field |
| `group` | Palette | one of `basic-input`, `selection`, `presentation`, `container`, `action` |
| `icon` / `iconUrl` | Palette | the entry's icon |
| `emptyValue` | form-js | the first value when the data has none and there is no `defaultValue` |
| `sanitizeValue` | form-js | cleans a value that comes in with the data |
| `create` | form-js, editor | the attributes a field starts with |
| `propertiesPanelEntries` | panel | which built-in entries show for this type |

## form-js: building the field

When a schema is imported, `FieldFactory.create` looks up the type (upstream `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L8680-L8737`):

- An unknown type throws `form field of type <x> not supported`. A type without `config` throws `has no config`.
- It calls `config.create({ label: config.label, ...attrs }, isNewField)`. This happens for a field dropped from the Palette **and** for every field in an imported schema. So `create` must put `...options` last, or it overwrites saved settings (the Field Guide notes this in `src/formjs/fields/dynamicList.ts#L67-L75`).
- A keyed field without a key gets one, such as `dropdown_k3x9`.

Then the form gives each keyed field its first value: the value in the data (cleaned by `sanitizeValue`), else `defaultValue`, else `emptyValue` (`#L9904-L9920`). The lab's preview starts with:

```json
{ "reference": "", "team": null, "visit_day": null, "evidence": [] }
```

The text field's empty value is `""`, the Dropdown+'s is `null`, the attachment's is `[]`. The text view has `keyed: false` (`#L5038-L5050`), so it has no key in the data. It only shows.

## The Palette

The editor lists every registered type except `default` and reads four keys (upstream `@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L1694-L1709`): `name || label`, `group`, `icon` and `iconUrl`. The built-in types use `name` (`Text field`, `Date time`). `label` is the fallback "for backwards compatibility with custom form fields". That is why the Field Guide's date type sets both (`src/formjs/fields/datetime.ts#L77-L78`).

The group must be one of the five ids (`#L1555-L1570`). The Palette pushes each entry into its group without a check (`#L1671-L1686`), so an unknown group id fails instead of making a new group.

## The Properties Panel

The default provider builds its groups, then filters entries that have an `isDefaultVisible` rule (upstream editor `#L14211-L14233`). An entry stays if its rule says yes for this type **or** its id is in `config.propertiesPanelEntries`.

- **Key** is shown whenever `config.keyed` is true (`#L10533-L10546`).
- **Field label**, **Field description** and the rest know only the built-in types. A new type gets them only by listing them.

That is what you saw in the lab: the text view has no Key, and Team shows its label and description because of its list.

Article 2 says the label "shown in the editor palette" is `config.label`; in form-js 1.21.2 `name` comes first. It also says `create` runs when the user drags the field onto the canvas; it runs on every import too. In the original project the grid's config even spreads a built-in one, `FilePicker.config`, and overrides four keys (`src/formjs/fieldTypes/gridField/render/Gridfield.js#L741-L753`).

## What to remember

- `type` links the schema to the renderer; `keyed` decides whether the field has a key, a first value and a place in the data.
- form-js calls `create` on drop **and** on import, and takes the first value from data, then `defaultValue`, then `emptyValue`.
- The Palette reads `name || label`, `group` and the icon; the panel shows Key for keyed types and other built-in entries only when `propertiesPanelEntries` lists them.

## Next

[8 · Write a Preact renderer](/book/08-write-a-preact-renderer): the other half of a field type, the component.
