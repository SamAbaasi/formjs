---
id: issue/saved-select-value-disappears
title: "A saved select, radio or taglist value disappears when the form opens"
kind: issue
status: verified-against-source
order: 24
area: Validation & data
symptom: "You import saved data for a select, radio, checklist or taglist with dynamic options, and the field is empty: the value became null or []."
seen: "3 GitHub issues, 2023 to 2026"
summary: "form-js drops a saved select value that is not in the option list at first render, so import the options together with the value, never after it."
keywords: ["valuesExpression", "optionsExpression", "valuesKey", "initial value", "saved value", "null", "radio", "select", "taglist", "checklist", "expression component", "not checked", "default value not shown"]
sources:
  - type: community
    ref: "Options that come from an expression field lose the initial value (bpmn-io/form-js#1466, open)"
    url: "https://github.com/bpmn-io/form-js/issues/1466"
  - type: community
    ref: "Radio group with dynamic values does not show the initial value (bpmn-io/form-js#1067, closed)"
    url: "https://github.com/bpmn-io/form-js/issues/1067"
  - type: community
    ref: "Dynamic options are not reliable (bpmn-io/form-js#960, closed)"
    url: "https://github.com/bpmn-io/form-js/issues/960"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L1830-L1853 (useCleanupSingleSelectValue sets null)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L1855-L1879 (useCleanupMultiSelectValue filters the list)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L5301-L5345 (an expression field writes its value in an effect, after the first render)"
related: [issue/select-options-from-api, issue/value-shape-mismatch, lesson/58-dropdown-five-data-sources]
---

# A saved select, radio or taglist value disappears when the form opens

## What you see

- You import `{ city: 'rome' }`, the options load a moment later, and the select shows no value.
- A taglist takes its options from an expression field (`"valuesExpression": "=list2"`). The options show, but the imported values are gone.

## Why it happens

Every option field checks its value against its options. If the value is not in the list, the field writes `null` (select, radio) or removes the entry (checklist, taglist). This is right when an option was deleted. It is wrong when the options are only late, because an empty list means that no value is allowed.

With an expression field in between, the options are always late. An expression field writes its result after the first render, so in that first render `list2` does not exist yet.

## The fix

**1. Import the options and the value together.** Wait for the options first:

```js
const [cities, saved] = await Promise.all([loadCities(), loadRecord()]);
await form.importSchema(schema, { ...saved, cities });
```

**2. If you cannot wait, import the saved value as a temporary option.** The value then survives until the real list replaces it:

```js
await form.importSchema(schema, {
  ...saved,
  cities: saved.city ? [{ label: saved.city, value: saved.city }] : []
});
```

Then replace the list as shown in [Load select options from an API](/issues/select-options-from-api). The real list must contain the saved value.

**3. Do not read options from an expression field.** Put the expression into the option field itself:

```json
{ "type": "taglist", "key": "tags", "label": "Tags", "valuesExpression": "=list1" }
```

If you must keep the expression field, also pass its result (`list2`) in the imported data.

## How to check

Import a saved value and read `form.submit().data` after a second. On form-js 2.3.0 we got `null` for a select and a radio, and `[]` for a checklist and a taglist, when the options came later. With fixes 1 and 2 the saved value stayed in all four. For options from an expression field we got `[]`, and the right list with fix 3.

## Asked in the community

- [Options that come from an expression field lose the initial value](https://github.com/bpmn-io/form-js/issues/1466) (open)
- [Radio group with dynamic values does not show the initial value](https://github.com/bpmn-io/form-js/issues/1067) (closed)
- [Dynamic options are not reliable](https://github.com/bpmn-io/form-js/issues/960) (closed)
