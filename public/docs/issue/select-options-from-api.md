---
id: issue/select-options-from-api
title: "Load select options from an API after the form is rendered"
kind: issue
status: verified-against-source
order: 23
area: Validation & data
symptom: "You fetch the options of a select after importSchema, and calling importSchema again resets what the user has typed."
seen: "4 GitHub issues and 3 forum threads, 2021 to 2025"
summary: "Select options that arrive late do not need a second importSchema: bind them with valuesExpression and write the list into the form state instead."
keywords: ["valuesExpression", "valuesKey", "dynamic options", "select", "radio", "taglist", "checklist", "API", "fetch", "importSchema", "initialData", "_setState", "reset typed data", "inject options"]
sources:
  - type: community
    ref: "Injecting form field options dynamically (bpmn-io/form-js#1345, open)"
    url: "https://github.com/bpmn-io/form-js/issues/1345"
  - type: community
    ref: "Select with dynamic options from an external source (bpmn-io/form-js#752, closed)"
    url: "https://github.com/bpmn-io/form-js/issues/752"
  - type: community
    ref: "Dynamic forms filled from form field data (bpmn-io/form-js#200, closed)"
    url: "https://github.com/bpmn-io/form-js/issues/200"
  - type: community
    ref: "Change form data after the first render (bpmn-io/form-js#39, open)"
    url: "https://github.com/bpmn-io/form-js/issues/39"
  - type: community
    ref: "Dynamic options in a select (forum.camunda.io)"
    url: "https://forum.camunda.io/t/dynamic-options-in-select-with-camunda-8/40492"
    note: "unverified: read from a search excerpt only; a secondary source, no claim on this page rests on it"
  - type: community
    ref: "Load options from process variables (forum.camunda.io)"
    url: "https://forum.camunda.io/t/using-dynamic-options-in-forms-to-load-data-from-proccess-variables/43651"
    note: "unverified: read from a search excerpt only; a secondary source, no claim on this page rests on it"
  - type: community
    ref: "Fill a select element again (forum.camunda.io)"
    url: "https://forum.camunda.io/t/repopulate-the-select-element-of-a-form/49499"
    note: "unverified: read from a search excerpt only; a secondary source, no claim on this page rests on it"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L1100-L1135 (useOptionsAsync: valuesKey reads initialData, valuesExpression reads initialData and data)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9868-L9902 (importSchema clears the form and builds new data)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10151-L10157 (_setState merges state and fires changed)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L1466-L1501 (useFlushDebounce)"
related: [issue/saved-select-value-disappears, issue/typed-text-disappears, lesson/58-dropdown-five-data-sources, lesson/56-cache-cancel-and-stale-responses]
---

# Load select options from an API after the form is rendered

## What you see

- The options come from an API, so they are not there when the form is first drawn. The list stays empty.
- You call `form.importSchema(schema, { cities })` again when the answer arrives. The options show, but everything the user typed is gone.

## Why it happens

`importSchema` always starts over. It clears the form and builds new data from the second argument, so any value you do not pass back is reset.

A select reads its options from one of three places: `values` in the schema, `valuesKey`, or `valuesExpression`. The last two read form data on every render. So you do not have to import again. You only have to put the list into the form data.

There is one trap. `valuesKey` reads `initialData` only. `valuesExpression` reads `initialData` first and then `data` on top of it. If you import with `{ cities: [] }`, the empty list is in both. Then writing only `initialData` does nothing for `valuesExpression`, and writing only `data` does nothing for `valuesKey`. Write both, and you do not have to think about it.

## The fix

Bind the options to a name in the schema:

```json
{ "type": "select", "key": "city", "label": "City", "valuesExpression": "=cities" }
```

Then write the list into both parts of the state:

```js
// set-form-data.js
export function setFormData(form, extra) {
  const { data, initialData } = form._getState();
  form._setState({
    data: { ...data, ...extra },
    initialData: { ...initialData, ...extra }
  });
}
```

```js
const form = new Form({ container, debounce: false });
await form.importSchema(schema, savedData);

const response = await fetch('/api/cities');
const cities = await response.json();       // [{ label: 'Rome', value: 'rome' }]
setFormData(form, { cities });
```

- `_getState` and `_setState` are internal methods: the underscore means they can change in any release. Keep them in one helper like this one.
- `debounce: false` matters if the user can type while the request runs. Without it, text typed in the last 300 ms is lost when the state changes. See [Typed text disappears](/issues/typed-text-disappears).
- `cities` is not sent by `submit()`, because no field has that key.
- If the form already has a saved city, see [A saved select value disappears](/issues/saved-select-value-disappears) first.

**Without internal methods:** import again, but pass the current values back. `form.submit().data` leaves out disabled fields, so keep your own copy from the `changed` event:

```js
let current = savedData;
form.on('changed', ({ data }) => { current = data; });
// later
await form.importSchema(schema, { ...current, cities });
```

## How to check

Type into a text field while the request is running. When the options arrive, the text must still be there and the list must show the new options. We ran this in Chrome with form-js 2.3.0, with `valuesExpression` and with `valuesKey`. We also ran the version without internal methods: the typed text and the value of a disabled field stayed.

## In this site

[Dropdown+: five data sources](/book/58-dropdown-five-data-sources) builds a field that loads its own options, and [Cache, cancel and stale responses](/book/56-cache-cancel-and-stale-responses) covers answers that arrive in the wrong order.

## Asked in the community

- [Injecting form field options dynamically](https://github.com/bpmn-io/form-js/issues/1345) (open)
- [Select with dynamic options from an external source](https://github.com/bpmn-io/form-js/issues/752) (closed)
- [Dynamic forms filled from form field data](https://github.com/bpmn-io/form-js/issues/200) (closed)
- [Change form data after the first render](https://github.com/bpmn-io/form-js/issues/39) (open)
- [Dynamic options in a select](https://forum.camunda.io/t/dynamic-options-in-select-with-camunda-8/40492) (forum thread, state not checked)
- [Load options from process variables](https://forum.camunda.io/t/using-dynamic-options-in-forms-to-load-data-from-proccess-variables/43651) (forum thread, state not checked)
- [Fill a select element again](https://forum.camunda.io/t/repopulate-the-select-element-of-a-form/49499) (forum thread, state not checked)
