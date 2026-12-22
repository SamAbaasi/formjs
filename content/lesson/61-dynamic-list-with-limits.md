---
id: lesson/61-dynamic-list-with-limits
title: "Dynamic list with limits"
kind: lesson
status: verified-against-source
order: 61
part: 9
tracks: []
minutes: 10
summary: "The dynamic list is an override of the built-in dynamiclist that adds minimumRepetitions and maximumRepetitions. form-js draws the rows and the Add new footer through the repeatRenderManager service, and both read field.allowAddRemove; the Field Guide wraps those two renderers and passes allowAddRemove false at the limit. The production wrapper disabled the buttons in the DOM after each render and cancelled their clicks in the capture phase, with a guard so a nested list was not blocked by its parent."
keywords: [dynamic list, dynamiclist, minimumRepetitions, maximumRepetitions, allowAddRemove, defaultRepetitions, repeatRenderManager, Repeater, RepeatFooter, Add new, Remove, nested list, override, DynamicList.config, create, capture phase, DOM patch]
sources:
  - type: source
    ref: "src/formjs/fieldTypes/dynamicList/render/index.js#L5-L44"
    note: "button selectors, defaults 1 and 100, an integer check, remove and add blocked at the limits or when locked"
  - type: source
    ref: "src/formjs/fieldTypes/dynamicList/render/index.js#L45-L108"
    note: "after each render the buttons are disabled in the DOM; clicks are cancelled in the capture phase; a guard attribute keeps nested lists apart; the built-in DynamicList is called as a function"
  - type: source
    ref: "src/formjs/fieldTypes/dynamicList/render/index.js#L111-L123"
    note: "the config spreads DynamicList.config and only changes create; registered under dynamiclist"
  - type: source
    ref: "src/formjs/fieldTypes/dynamicList/propertiesPanel/DynamicListPropertiesProvider.js#L17-L77"
    note: "the two entries go into General, after the default number of items"
  - type: source
    ref: "src/formjs/fieldTypes/dynamicList/propertiesPanel/DynamicListPropertiesProvider.js#L89-L135"
    note: "the minimum entry: an integer from 0 to 100, at most the maximum; stored as a number"
  - type: source
    ref: "src/formjs/fields/dynamicList.ts#L19-L26 (Field Guide)"
    note: "LIST_DEFAULTS and listLimits: invalid values fall back; the maximum is at least the minimum"
  - type: source
    ref: "src/formjs/fields/dynamicList.ts#L30-L61 (Field Guide)"
    note: "DynamicListLimits wraps manager.Repeater and manager.RepeatFooter and passes allowAddRemove false at a limit; the counter"
  - type: source
    ref: "src/formjs/fields/dynamicList.ts#L63-L75 (Field Guide)"
    note: "the built-in component with a create that adds the limits; the field's own attributes win"
  - type: source
    ref: "src/formjs/fields/panel.ts#L244-L256 (Field Guide)"
    note: "the Rows group: Minimum rows and Maximum rows"
  - type: source
    ref: "src/formjs/fields/index.ts#L52-L59 (Field Guide)"
    note: "fgDynamicListLimits is a viewer service started in __init__"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L7578-L7592"
    note: "RepeatRenderManager binds Repeater and RepeatFooter on the instance"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L7607-L7665"
    note: "Repeater: showRemove = field.allowAddRemove && hasChildren"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L7666-L7748"
    note: "RepeatFooter: showAdd = field.allowAddRemove && hasChildren; the Add button is disabled when read-only or disabled"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L2185-L2270"
    note: "ChildrenRenderer and RepeatChildrenRenderer read repeatRenderManager.Repeater and RepeatFooter on every render"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L4594-L4608"
    note: "DynamicList.config: repeatable, allowAddRemove true, defaultRepetitions 1"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9925-L9929"
    note: "a list with no data starts with defaultRepetitions empty rows"
  - type: sample
    ref: "src/samples/lessons/61-list-limits.form.json (Field Guide lesson sample)"
related: [reference/components, reference/modules-and-di, lesson/12-wrap-dont-replace-extend-a-built-in, lesson/07-anatomy-of-a-field-config, lesson/62-html-with-data]
lab:
  type: studio
  sample: 61-list-limits
  mode: extended
  select: f_parts
steps:
  - title: "Fill the list to its maximum"
    text: 'In *Parts used*, click **Add new** twice. At 4 rows the button is gone and the counter says "maximum reached". Type `Fuse` as the *Part* of row 4.'
    check: { kind: data, field: parts.3.name, equals: Fuse }
  - title: "Raise the maximum"
    text: 'In the panel, open **Rows** and set **Maximum rows** to `6`. **Add new** comes back.'
    check: { kind: schema, field: f_parts, path: maximumRepetitions, equals: 6 }
  - title: "Remove down to the minimum"
    text: 'Remove rows with the bin icon. At 2 rows the icons are gone: the minimum is 2. Now set **Minimum rows** to `0`.'
    check: { kind: schema, field: f_parts, path: minimumRepetitions, equals: 0 }
  - title: "Empty the list"
    text: 'Remove the last rows. The list is empty and its value is `[]`.'
    check: { kind: data, field: parts, equals: [] }
---

# Dynamic list with limits

A form-js dynamic list repeats its child fields: one row per part used, per visit, per contact. A user can add rows and remove them without end. Real forms need limits: at least one contact, at most four parts. This lesson adds them without touching form-js's own buttons.

## What you will do

- Fill a list to its maximum and empty it down to its minimum.
- Change both limits in the Properties Panel.
- See where the limits act in form-js.

## Two keys on the built-in type

The limits are two schema keys on the built-in `dynamiclist`:

```json
{ "type": "dynamiclist", "path": "parts", "isRepeating": true, "allowAddRemove": true,
  "defaultRepetitions": 2, "minimumRepetitions": 2, "maximumRepetitions": 4 }
```

`listLimits` reads them (`src/formjs/fields/dynamicList.ts#L19-L26`). A value that is not a whole number of 0 or more falls back to the defaults, 1 and 100, as in the source (`src/formjs/fieldTypes/dynamicList/render/index.js#L8-L29`). A maximum below the minimum is raised to the minimum. In the panel, the **Rows** group writes them as numbers (`src/formjs/fields/panel.ts#L244-L256`); the source put the same two entries into General, after the default number of items (`DynamicListPropertiesProvider.js#L17-L77`).

The type stays the built-in one. The config spreads `DynamicList.config` and only changes `create`, so a list dropped from the Palette starts with a minimum of 1 and a maximum of 5 (`dynamicList.ts#L63-L75`; the source's `create` wrote 1 and 100, `index.js#L111-L121`). The editor also calls `create` when it imports a schema, with the field's own attributes, so those must win: `...DynamicList.config.create(options)` comes last.

## Where form-js decides

The list does not draw its own rows. Its children renderer asks the `repeatRenderManager` service for two components on every render (upstream `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L2185-L2270`):

- `Repeater` draws the rows. Each row gets a Remove button when `field.allowAddRemove` is true (`#L7627`).
- `RepeatFooter` draws **Add new** under the same condition (`#L7687`).

So the whole limit is one decision: is `allowAddRemove` true for this render? `DynamicListLimits`, a viewer service, wraps both components on the manager instance (`dynamicList.ts#L30-L61`):

```js
const limited = (props, allowed) =>
  allowed ? props : { ...props, field: { ...props.field, allowAddRemove: false } };

manager.Repeater = (props) =>   // Remove only above the minimum
  html`<${Rows} ...${limited(props, count(props) > listLimits(props.field).min)} />`;
manager.RepeatFooter = (props) =>   // Add new only below the maximum
  html`<${Footer} ...${limited(props, count(props) < listLimits(props.field).max)} />`;
```

`count` reads the current rows of this list from the form state, with the row indexes of its parents, so each nested list counts its own rows. The real schema is never changed; only the props of one render are.

The same switch covers a locked list. form-js disables its **Add new** button on a read-only or disabled form, but its **Remove** buttons have no disabled state (`#L7816-L7824`): they stay clickable and do nothing. So `limited` also passes `allowAddRemove: false` when the form or the list is read-only or disabled, and a locked list shows neither button.

## What the source did

The source wrapped the list in a `div`, let form-js draw the buttons, then disabled them in the DOM after every render. As a second lock, it cancelled their clicks in the capture phase (`index.js#L45-L101`). A guard attribute made sure a list only touched its own buttons, not those of a nested list (`#L52-L55`, `#L82-L94`). Both work, but they fight form-js after the fact: the buttons are drawn, then disabled; the selectors depend on form-js class names.

Passing a prop is the hook form-js already reads. The buttons are never drawn at a limit, nested lists need no guard, and a class rename in a later form-js does not break it.

## What the limits do not do

- The minimum blocks **Remove** only. It does not add rows: a list starts with `defaultRepetitions` rows (upstream `#L9925-L9929`). Keep **Default number of items** at least the minimum.
- Neither limit is checked on Submit. Data imported with 7 rows into a list with a maximum of 4 keeps its 7 rows; only Add new is gone.

## What to remember

- Find the prop form-js already reads (`allowAddRemove`) and pass a changed copy of the field; do not patch the DOM.
- A service can wrap another service's renderers, like `repeatRenderManager.Repeater`, as long as it loads with the viewer.
- Limits guide the user; if the process needs "at most 4", validate it too.

## Next

[62 · HTML with data](/book/62-html-with-data): another override, this time of a field that shows content. More list variants, nested lists included, are on [/components/dynamic-list](/components/dynamic-list).
