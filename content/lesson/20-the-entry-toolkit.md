---
id: lesson/20-the-entry-toolkit
title: "The entry toolkit"
kind: lesson
status: article-differs-source-wins
order: 20
part: 3
tracks: []
minutes: 12
summary: "@bpmn-io/properties-panel ships the entry components you need: TextFieldEntry, NumberFieldEntry, CheckboxEntry, SelectEntry, FeelEntry and more, each with element, id, label, getValue and setValue, plus a few extras per kind, and an isEdited helper for each. Inside the form-js editor they need two contexts that the editor does not provide, and services come from usePropertiesPanelService."
keywords: [entry components, TextFieldEntry, NumberFieldEntry, CheckboxEntry, SelectEntry, FeelEntry, ToggleSwitchEntry, TextAreaEntry, FeelToggleSwitchEntry, ListGroup, getValue, setValue, getOptions, debounce, variables, feel required, isEdited helpers, isCheckboxEntryEdited, usePropertiesPanelService, useVariables, EventContext, LayoutContext, PanelBridge, Table+]
sources:
  - type: article
    ref: "A5 The Properties Panel provider contract"
    note: "source wins (blueprint §8): the isEdited helpers take the entry's input node, not the field"
  - type: upstream
    ref: "@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L6025"
    note: "the export list: the entries, the isEdited helpers, EventContext, LayoutContext, ListGroup"
  - type: upstream
    ref: "@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L2221-L2264"
    note: "CheckboxEntry props and isCheckboxEntryEdited (node.checked)"
  - type: upstream
    ref: "@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L3107-L3177"
    note: "NumberFieldEntry props (debounce, min, max, step, validate) and its isEdited"
  - type: upstream
    ref: "@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L3740-L3766"
    note: "FeelEntry props (feel, variables, debounce, validate, placeholder …)"
  - type: upstream
    ref: "@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L3971-L3980"
    note: "isFeelEntryEdited"
  - type: upstream
    ref: "@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L4498-L4515"
    note: "SelectEntry: getOptions(element) is called on every render"
  - type: upstream
    ref: "@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L5024-L5093"
    note: "TextFieldEntry: setValue only when the value changed; isTextFieldEntryEdited (node.value)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L2071-L2102"
    note: "the editor's own copy of EventContext and LayoutContext"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L15502"
    note: "the editor exports usePropertiesPanelService, useVariables, useDebounce"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L6279-L6283"
    note: "useVariables: the variables of the current schema"
  - type: source
    ref: "src/formjs/fields/panel.ts#L55-L77 (Field Guide)"
    note: "SpecEntry: one component for five kinds of entry, and the isEdited helper per kind"
  - type: source
    ref: "src/formjs/fields/panel.ts#L309-L348 (Field Guide)"
    note: "the Table+ group: select, FEEL, number, checkbox and text entries"
  - type: source
    ref: "src/formjs/editor/entries.ts#L33-L51 (Field Guide)"
    note: "PanelBridge, useFeelVariables, useDebounce"
  - type: source
    ref: "src/formjs/fields/datatable.ts#L23-L36 (Field Guide)"
    note: "TABLE_DEFAULTS, the values the entries show when the schema has none"
  - type: source
    ref: "src/formjs/propertiesPanel.js#L1-L4420"
    note: "the source's own copy of the panel package"
  - type: sample
    ref: "src/samples/lessons/20-entry-toolkit.form.json (Field Guide lesson sample)"
related: [reference/properties-panel-providers, issue/panel-entries-lose-event-bus, issue/duplicate-preact-hooks-crash, lesson/19-show-entries-conditionally-3-patterns, lesson/24-list-editors-rules-you-add-and-remove, lesson/60-table]
lab:
  type: studio
  sample: 20-entry-toolkit
  mode: extended
  select: visits_done
steps:
  - title: "Five kinds in one group"
    text: '*Visits* (a Table+) is selected. Its **Table** group has a select (Rows come from), two FEEL entries (Rows, Show a row when), a number (Rows per page), a checkbox (Searchable), another select (Selection) and a text entry (Row id key).'
  - title: "A select"
    text: 'Set **Selection (the value)** to **One row**. The table gets a radio button per row.'
    check: { kind: schema, field: visits_done, path: table_config.select_mode, equals: "single" }
  - title: "A FEEL entry"
    text: 'In **Show a row when**, write `row.status = "open"`. Only the three open visits are left.'
    check: { kind: schema, field: visits_done, path: table_config.row_filter, equals: '=row.status = "open"' }
  - title: "A number"
    text: 'Set **Rows per page** to `2`. The table gets a second page.'
    check: { kind: schema, field: visits_done, path: table_config.page_size, equals: 2 }
  - title: "A checkbox"
    text: 'Untick **Searchable**. The search box above the table goes away.'
    check: { kind: schema, field: visits_done, path: table_config.searchable, equals: false }
  - title: "The form uses all of it"
    text: 'In the preview, choose the row **V-103**. The field''s value is that row''s id.'
    check: { kind: data, field: visits_done, equals: "V-103" }
---

# The entry toolkit

You do not have to write inputs for the Properties Panel. `@bpmn-io/properties-panel` ships the components that form-js uses itself: text, number, checkbox, select, FEEL and more. This lesson goes through the ones you will use most, with the props they need.

## What you will do

- Use five kinds of entry in one group.
- See that the running form follows each of them.

## Same five props everywhere

Every entry component takes the same core props (upstream `@bpmn-io/properties-panel@3.62.0 dist/index.esm.js`):

| Prop | What it is |
|---|---|
| `element` | the selected field; the panel passes it (lesson 15) |
| `id` | the entry id, unique on the page |
| `label`, `description`, `tooltip` | texts |
| `getValue(element)` | reads the value from the field |
| `setValue(value)` | writes it, through `editField` |

Then each kind adds a few:

| Component | Extra props | Lines |
|---|---|---|
| `TextFieldEntry`, `TextAreaEntry` | `debounce`, `validate`, `placeholder` | `#L5024-L5040`, `#L4817` |
| `NumberFieldEntry` | `debounce`, `min`, `max`, `step`, `validate` | `#L3107-L3124` |
| `CheckboxEntry`, `ToggleSwitchEntry` | none | `#L2221-L2233`, `#L2976` |
| `SelectEntry` | `getOptions(element)` → `[{ value, label }]` | `#L4498-L4513` |
| `FeelEntry` | `feel` (`'optional'` or `'required'`), `variables`, `debounce`, `validate` | `#L3740-L3763` |

There are FEEL versions of the others too: `FeelNumberEntry`, `FeelTextAreaEntry`, `FeelToggleSwitchEntry` and `FeelCheckboxEntry`. And for lists of items there is `ListGroup` (lesson 24). All of them are in the export list (`#L6025`).

A few behaviours are worth knowing:

- `TextFieldEntry` calls `setValue` only when the text really changed (`#L5049-L5059`).
- `SelectEntry` calls `getOptions` on every render (`#L4513`). Keep it cheap, or build the list once.
- `FeelEntry` with `feel: 'required'` stores the expression with a leading `=`. That is why step 3 saves `=row.status = "open"`.

## One component, five kinds

The Table+ group uses all five. The Field Guide writes each entry as a small spec and lets one component pick the package entry (`src/formjs/fields/panel.ts#L55-L68`, shortened):

```js
function SpecEntry({ element: field, id, spec, editField }) {
  const debounce = useDebounce();
  const variables = useFeelVariables();
  const common = { element: field, id, label: spec.label, tooltip: spec.tooltip,
    getValue: () => spec.get(field), setValue: (v) => spec.set(field, editField, v) };
  if (spec.kind === 'checkbox') return h(CheckboxEntry, common);
  if (spec.kind === 'select') return h(SelectEntry, { ...common, getOptions: () => spec.options(field) });
  if (spec.kind === 'number') return h(NumberFieldEntry, { ...common, debounce, min: 0 });
  if (spec.kind === 'feel') return h(FeelEntry, { ...common, debounce, feel: 'required', variables });
  return h(TextFieldEntry, { ...common, debounce });
}
```

`getValue` falls back to the field type's defaults: an empty schema still shows "5" rows per page and a ticked Searchable (`src/formjs/fields/datatable.ts#L23-L36`). `setValue` writes the whole `table_config` again in one `editField` call (`src/formjs/fields/panel.ts#L41-L44`).

## The edited dot needs the right helper

Each kind has an `isEdited` helper, and each one reads the **input node** of the entry: `isCheckboxEntryEdited` checks `node.checked`, `isTextFieldEntryEdited` and `isNumberFieldEntryEdited` check `node.value` (upstream `@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L2261-L2263`, `#L3174-L3176`, `#L5091-L5093`). So pick the helper that matches the component. The Field Guide keeps them in one table (`src/formjs/fields/panel.ts#L69-L70`):

```js
const IS_EDITED = { text: isTextFieldEntryEdited, number: isNumberFieldEntryEdited,
  checkbox: isCheckboxEntryEdited, select: isSelectEntryEdited, feel: isFeelEntryEdited };
```

A text helper on a checkbox reads `node.value`, which is always `"on"`: the dot never goes away.

## Services and variables

An entry is a Preact component in the editor's panel, so it can use hooks. form-js-editor exports the ones you need (upstream `@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L15502`):

- `usePropertiesPanelService('debounce')`: the editor's debounce, for text, number and FEEL entries.
- `usePropertiesPanelService('formEditor')`, `('eventBus')` and any other service. An unknown name throws; add `false` as the second argument to get `undefined` instead. In 2.3.0 `useService` is the same function; in 1.21.2 it did not work inside the panel, so the longer name is the safe one for both.
- `useVariables()`: the variable names of the current schema, for the FEEL editor's autocomplete (`#L6279-L6283`).

## One trap: the contexts

The form-js editor does not use the package at runtime. It bundles its own copy of the panel, with its own `EventContext` and `LayoutContext` (`#L2071-L2102`). The package's entries read the package's contexts, which are empty inside the editor's panel. So a FEEL entry gets no event bus, and its popup fails ([the event bus issue](/issues/panel-entries-lose-event-bus)).

The fix is a small wrapper that provides the two contexts (`src/formjs/editor/entries.ts#L34-L42`, shortened):

```js
export function PanelBridge({ children }) {
  const eventBus = usePropertiesPanelService('eventBus', true);
  const events = useMemo(() => ({ eventBus }), [eventBus]);
  return h(EventContext.Provider, { value: events },
    h(LayoutContext.Provider, { value: LAYOUT }, children));
}
```

Also make sure there is **one** Preact in the bundle, or every hook breaks ([the duplicate Preact issue](/issues/duplicate-preact-hooks-crash)). The source took another way: it copied the whole panel package into the project (`src/formjs/propertiesPanel.js`, 4,420 lines), which must then be kept in step with form-js by hand. The wrapper is 9 lines.

## What to remember

- Every entry takes `element`, `id`, `label`, `getValue` and `setValue`; text, number and FEEL also want `debounce`, select wants `getOptions`, FEEL wants `feel` and `variables`.
- Use the `isEdited` helper of the same kind: it reads the input node.
- Inside form-js-editor, wrap package entries in a bridge that provides `EventContext` and `LayoutContext`, and keep one Preact.

## Next

[21 · One shared "Form Logics" group](/book/21-one-shared-form-logics-group): many settings from many providers, in one group.
