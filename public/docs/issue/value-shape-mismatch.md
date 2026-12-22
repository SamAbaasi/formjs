---
id: issue/value-shape-mismatch
title: "A select shows nothing because the value has the wrong shape"
kind: issue
status: verified-against-source
order: 7
area: Validation & data
symptom: "A custom select shows no selected option, a read-only select is blank, a saved multi-select reloads as one odd value, or a dependent field throws TypeError: val.join is not a function."
seen: "11 fix commits in one project over 9 months"
summary: "form-js stores plain values (a string or number, or an array of them for multi-selects), while custom controls often expect option objects, one shape for single and multi, or the format a backend used last year. Normalise at the edges: sanitizeValue on import, one options helper in the renderer, and code that accepts both a scalar and an array."
keywords: [value shape, option object, label, value, multi-select, single select, array, scalar, "val.join is not a function", sanitizeValue, sanitizeSingleSelectValue, sanitizeMultiSelectValue, JSON, comma separated, CSV, round trip, process variables, read-only dropdown blank, default value not shown]
sources:
  - type: history
    ref: "Project history: 7 fix commits, 2025-11 to 2026-04"
    note: "dropdowns turned plain values into option objects with the configured label and value keys, compared options with null-safe string keys, and accepted both an array and a scalar from a parent filter"
  - type: history
    ref: "Project history: 4 fix commits, 2026-02 to 2026-08"
    note: "multi-select values were stored in the process engine as comma text, then as base64 bytes, then as JSON; a tolerant reader now tries JSON first and then the older formats"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L2019-L2025, #L4119-L4125, #L4504-L4510, #L4862-L4868 (Checklist, Radio, Select, Taglist: emptyValue and sanitizeValue)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L1584-L1629 (built-in sanitizers: an unknown single value becomes null; a non-array multi value becomes [])"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9906-L9918 (sanitizeValue runs on import, only when the input has a value)"
  - type: source
    ref: "src/formjs/fields/core.ts#L87-L101 (toOptions, sameValue) (Field Guide)"
  - type: source
    ref: "src/formjs/fields/dropdown.ts (parseMulti and DropdownField.config.sanitizeValue) (Field Guide)"
related: [reference/components, reference/schema-keys, issue/values-missing-at-submit]
---

# A select shows nothing because the value has the wrong shape

## What you see

- A custom select has a value in the form data, but no option is shown as selected.
- The same select is blank when the form is read-only, or its default value does not show.
- A saved multi-select comes back after a reload as one strange value, or as nothing.
- A field filtered by a parent field throws `TypeError: val.join is not a function` when the parent is a single select.

## Why it happens

form-js stores **plain values**: a string or a number for single choice, an array of them for multiple choice. The built-in configs say so: `Select` and `Radio` use `emptyValue: null`, `Checklist` and `Taglist` use `emptyValue: []`.

Custom controls often expect something else:

- **Option objects.** A React select wants `{ label, value }`, or objects keyed by configured names such as `name` and `id`. Given the plain value `"b"`, it finds no match and shows nothing. One fix in a production project built defaults with hard-coded `label`/`value` keys, which broke for fields configured with other keys.
- **One shape for both modes.** Code written for a multi-select calls `.join` on a scalar, or code for a single select compares an array with a string.
- **Old storage formats.** In the same project, multi-select values went to the process engine as comma text, then base64 bytes, then JSON. Old records kept the old formats, and the reader expected only the newest.

The built-in sanitizers do not rescue a foreign shape. A single value that is not one of the static options becomes `null`. A multi value that is not an array hits `value.filter`, throws, and becomes `[]`. Your data is gone without a warning.

## The fix

Normalise at the edges, once:

```js
// 1. On import: accept every shape you have ever stored
function parseMulti(value) {
  if (Array.isArray(value)) return value;
  if (value == null || value === '') return [];
  if (typeof value === 'string' && value.trim().startsWith('[')) {
    try { const list = JSON.parse(value); if (Array.isArray(list)) return list; } catch {}
  }
  return typeof value === 'string' ? value.split(',').map((s) => s.trim()).filter(Boolean) : [value];
}
MySelect.config = { /* … */ keyed: true, emptyValue: null,
  sanitizeValue: ({ value, formField }) => (formField.multiple ? parseMulti(value) : Array.isArray(value) ? value[0] ?? null : value) };

// 2. In the renderer: store plain values, compare as text
const sameValue = (a, b) => a != null && b != null && String(a) === String(b);
const selected = options.filter((o) => (Array.isArray(value) ? value : [value]).some((v) => sameValue(v, o.value)));

// 3. Anything read from another field: accept both
const param = Array.isArray(parentValue) ? parentValue.join(',') : parentValue ?? '';
```

Keep the form value plain. Turn it into option objects only inside the control.

## How to check

Import the same field with `"b"`, `["b"]`, `"a,b"` and `'["a","b"]'`. Each shows the right selection, and `submit().data` holds one shape.

## In this site

Dropdown+ keeps plain values, reads JSON text and comma lists with `parseMulti`, and builds its options with `toOptions`. A read-only Dropdown+ still loads the labels of its value: [/components/dropdown](/components/dropdown).
