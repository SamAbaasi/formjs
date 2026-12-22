---
id: issue/panel-values-leak-between-fields
title: "A properties panel value jumps to the next field you select"
kind: issue
status: verified-against-source
order: 19
area: Properties Panel
symptom: "You edit a custom property, the read-only toggle or a default value on one field, click another field, and the same value appears there too."
seen: "2 fix commits in one project · 3 GitHub issues, fixed upstream in form-js 1.20.0"
summary: "Before form-js 1.20.0, the panel's commit-on-blur logic could write the old input's value to the newly selected field, because Chromium fires blur when a focused input is removed. Use form-js 1.20.0 or later, and give every custom entry an id that ends with the field id."
keywords: [properties panel, value leak, wrong field, copied value, blur, Chromium, Chrome, entry id, key, "field.id", selection changed, custom properties, readonly toggle, default value, "1.20.0", properties-panel 3.40.3, state shared between fields]
sources:
  - type: community
    ref: "Chrome only: values leak on selection change; traced to the panel's blur logic; fixed in the properties panel and released in 1.20.0 (bpmn-io/form-js#1461, 2026)"
    url: "https://github.com/bpmn-io/form-js/issues/1461"
  - type: community
    ref: "Custom property value copied into the next selected field, Chrome, form-js 1.17 (bpmn-io/form-js#1440, 2025)"
    url: "https://github.com/bpmn-io/form-js/issues/1440"
  - type: community
    ref: "Same report for 1.17.0; the reporter confirms it is fixed, and a maintainer recommends 1.20.0 (bpmn-io/form-js#1463, 2026)"
    url: "https://github.com/bpmn-io/form-js/issues/1463"
  - type: community
    ref: "form-js CHANGELOG 1.18.0 (field id as identifier for custom properties) and 1.20.0 (fix via @bpmn-io/properties-panel 3.40.3) (bpmn-io/form-js)"
    url: "https://github.com/bpmn-io/form-js/blob/develop/packages/form-js/CHANGELOG.md"
  - type: history
    ref: "Project history: 2 fix commits, 2025-11 to 2025-12"
    note: "custom logic and dropdown entries used fixed ids; editing one field seemed to change another field of the same type; every custom entry id now ends with the field id. How the state moved is inferred; the commits show only the id change."
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L2698-L2708 (the bundled panel renders each entry with key: id)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 package.json (\"@bpmn-io/properties-panel\": \"^3.55.0\"; 1.21.2 had \"^3.40.3\")"
  - type: source
    ref: "src/formjs/editor/entries.ts#L156-L168 (entry ids end with field.id) (Field Guide)"
related: [reference/properties-panel-providers, article/05-properties-panel-contract, issue/panel-entries-lose-event-bus]
---

# A properties panel value jumps to the next field you select

## What you see

- You type into a custom property of field A, then click field B. Field B now has the same value.
- The same happens with the read-only toggle or a default value, mostly in Chrome.
- Editing one field of a custom type seems to change another field of the same type.

## Why it happens

There are two parts: an upstream bug, and a habit that protects you from this whole class of bug.

**The upstream bug.** form-js#1461 traced the leak to the panel's commit-on-blur logic. Chromium fires `blur` when a focused input is removed from the page; Firefox does not. So in Chrome, when you selected another field, the old input fired a late `blur`, and the panel wrote its value to the field that was selected by then. The maintainer saw two different DOM nodes there and did not think it was a component reuse problem. Adding keys inside the panel did not help. Ids based on the field id did help: form-js 1.18.0 shipped that as a workaround for custom properties. form-js 1.20.0 then fixed the cause by moving to `@bpmn-io/properties-panel` 3.40.3, and took the workaround out again.

**Entry ids.** The panel renders the entries of a group as `createElement(Component, { ...entry, key: id })`. An entry with the **same id** on two fields (`'myProperty'` instead of `'myProperty-' + field.id`) has the same key before and after a selection change, so Preact may keep the component and only give it new props. Local state, such as text you were typing, can then outlive the switch. We ran this on 2.3.0 in Chrome, with an entry that keeps its text in `useState`. With a fixed id, the text typed for field A was still in the entry after we selected field B. With the field id in the entry id, it was empty. Version 1.21.2 does the same. The value stored in the schema did not leak in either case.

In one production project, entries with fixed ids made state appear to move between two fields of the same type. Two commits, three weeks apart, added the field id to every custom entry id. The commits show only the id change; how the state moved there is inferred.

## The fix

Use form-js 1.20.0 or later. Then make every custom entry id unique per field:

```js
function myEntries(field, editField) {
  return [
    { id: `my-label-${field.id}`, component: MyLabelEntry, editField, isEdited: isTextFieldEntryEdited },
    { id: `my-rule-${field.id}`, component: MyRuleEntry, editField, isEdited: isFeelEntryEdited }
  ];
}

// list items too: field id plus index
const itemId = `my-rows-${field.id}-${index}`;
```

With a unique id the key changes with the selection, so Preact unmounts the old entry and mounts a new one, and no local state can move across.

## How to check

In Chrome, type into a custom entry of field A without leaving it, then click field B. Field B keeps its own value, and field A has the text you typed.

## In this site

Every Form Logics and component entry id ends with the field id, and list items add their index. Try it in the [Studio](/studio).

## Asked in the community

- [Properties panel values are leaking from one field to the other in some circumstances](https://github.com/bpmn-io/form-js/issues/1461) (closed)
- [Custom properties values are copied from one field to another](https://github.com/bpmn-io/form-js/issues/1440) (closed)
- [Custom Propertys - Input value is overwritten when switching focus between components](https://github.com/bpmn-io/form-js/issues/1463) (closed)
