---
id: issue/taglist-values-map-is-not-a-function
title: "\"values.map is not a function\": a taglist crashes and the form stays blank"
kind: issue
status: verified-against-source
order: 29
area: Rendering
symptom: "values.map is not a function (or memoizedValues.some is not a function), and the form is empty. In form-js 1.21.2 the next form on the page stays empty too."
seen: "2 GitHub issues, 2022 to 2024"
summary: "\"values.map is not a function\" means a taglist or checklist got a string as its value or default. Give it an array, for example [\"b\"], not \"b\"."
keywords: ["values.map is not a function", "memoizedValues.some is not a function", "taglist", "checklist", "defaultValue", "default value", "array", "blank form", "form does not render", "tag list"]
sources:
  - type: community
    ref: "Error while loading the tag list component (bpmn-io/form-js#1168, closed)"
    url: "https://github.com/bpmn-io/form-js/issues/1168"
  - type: community
    ref: "Let taglist and checklist have default values (bpmn-io/form-js#265, open)"
    url: "https://github.com/bpmn-io/form-js/issues/265"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L4979 (Taglist maps over its values)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L1770-L1774 (sanitizeMultiSelectValue does not check the value when options come from an expression)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10231 (_getInitializedFieldData uses defaultValue without cleaning it)"
  - type: upstream
    ref: "preact@10.15.1 src/component.js#L190-L235 (process: the render queue, which stays blocked after an error)"
  - type: upstream
    ref: "preact@10.29.5 src/component.js#L219-L245 (process: a finally block resets the queue; it is there since 10.29.0)"
related: [issue/value-shape-mismatch, issue/saved-select-value-disappears, lesson/10-values-onchange-and-value-shape]
---

# "values.map is not a function": a taglist crashes and the form stays blank

## What you see

- The console shows `values.map is not a function` for a taglist, or `memoizedValues.some is not a function` for a checklist.
- With a taglist, the whole form is blank. `importSchema` does not report an error.
- In form-js 1.21.2, every form you open after that on the same page is blank too, even a simple one. Only a page reload helps. In 2.3.0 the next form draws as normal.

## Why it happens

A taglist and a checklist hold a list, so their value must be an array. form-js checks imported data and replaces a wrong value with `[]`, but two cases are not checked:

- `defaultValue` in the schema is used as it is. `"defaultValue": "b"` crashes.
- If the options come from `valuesExpression`, the imported value is not checked. `{ tags: 'b' }` crashes.

The error is thrown inside Preact's render queue, so nothing of this form is drawn. In Preact before 10.29.0 the queue is then left in a state where it does not start again, so other forms on the page do not draw either. The editor package of form-js 1.21.2 allows Preact only up to 10.15.1. form-js 2.3.0 asks for 10.29.5 or newer, which resets the queue after an error.

## The fix

Use an array in the schema:

```json
{
  "type": "taglist",
  "key": "tags",
  "label": "Tags",
  "defaultValue": ["b"],
  "values": [{ "label": "A", "value": "a" }, { "label": "B", "value": "b" }]
}
```

If the data comes from a source you do not control, fix it before the import:

```js
// list-values.js
const LIST_TYPES = ['taglist', 'checklist'];
const toList = (v) => (Array.isArray(v) ? v : v === null || v === undefined || v === '' ? [] : [v]);

// top-level keys and groups without a path
export function fixListValues(schema, data) {
  const fixedData = { ...data };
  const walk = (node) => {
    const fixed = { ...node };
    if (LIST_TYPES.includes(node.type)) {
      if ('defaultValue' in node) fixed.defaultValue = toList(node.defaultValue);
      if (node.key in fixedData) fixedData[node.key] = toList(fixedData[node.key]);
    }
    if (node.components) fixed.components = node.components.map(walk);
    return fixed;
  };
  return { schema: walk(schema), data: fixedData };
}
```

```js
const fixed = fixListValues(schema, data);
await form.importSchema(fixed.schema, fixed.data);
```

## How to check

Open the form and then a second form on the same page. Both must draw, and the default tag must be selected. We ran the crash and both fixes in Chrome with form-js 2.3.0 and with 1.21.2. The second form was blank only on 1.21.2.

## Asked in the community

- [Error while loading the tag list component](https://github.com/bpmn-io/form-js/issues/1168) (closed)
- [Let taglist and checklist have default values](https://github.com/bpmn-io/form-js/issues/265) (open)
