---
id: issue/values-missing-at-submit
title: "A value is missing or undefined in the submitted data"
kind: issue
status: verified-against-source
order: 5
area: Validation & data
symptom: "submit().data has no entry for a custom field or a disabled field, a hidden field still sends an old value, or a value is undefined right after import."
seen: "7 fix commits in one project over 9 months · 3 related GitHub issues"
summary: "form-js builds submit data only from keyed, rendered field instances whose schema is not disabled, and fills initial data from input, then defaultValue, then config.emptyValue. Give custom types keyed, emptyValue and sanitizeValue, and decide in one place what hidden, disabled and persistent fields send."
keywords: [submit, submit data, _getSubmitData, keyed, emptyValue, sanitizeValue, defaultValue, undefined, hidden field, conditional.hide, disabled, persistent, formFieldInstanceRegistry, getAllKeyed, payload, omitFromSubmit, stale value]
sources:
  - type: community
    ref: "Do not submit a component's variable (bpmn-io/form-js#1217, 2024, open)"
    url: "https://github.com/bpmn-io/form-js/issues/1217"
  - type: community
    ref: "Hidden fields should not be validated (bpmn-io/form-js#825, 2023, fixed in 1.3.2)"
    url: "https://github.com/bpmn-io/form-js/issues/825"
  - type: community
    ref: "Dynamic list values lost when collapsed (bpmn-io/form-js#1230, 2024, fixed in 1.9.2)"
    url: "https://github.com/bpmn-io/form-js/issues/1230"
  - type: history
    ref: "Project history: 7 fix commits, 2025-11 to 2026-08"
    note: "the submit layer rebuilt the payload from the rule states: disabled fields left out, hidden fields reset unless persistent, a group's state passed to every child, the static schema flag used when a debounced rule had not run yet"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10176-L10196 (_getSubmitData: keyed instances, schema disabled skipped)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10201-L10232 (_getInitializedFieldData: input through sanitizeValue, else defaultValue, else emptyValue)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L2245-L2259, #L9511-L9576 (FormField syncs no instance while conditional.hide is true; getAllKeyed filters by config.keyed)"
  - type: source
    ref: "src/formjs/fields/dropdown.ts (DropdownField.config: keyed, emptyValue, sanitizeValue) (Field Guide)"
related: [lesson/34-disabled-vs-read-only, lesson/35-hide-native-vs-custom-rule, reference/evaluator-persistent, reference/evaluator-hide, issue/value-shape-mismatch, issue/disabled-readonly-no-effect]
---

# A value is missing or undefined in the submitted data

## What you see

- A custom field renders and you can type into it, but `form.submit().data` has no key for it.
- The value is `undefined` right after `importSchema`, so the component crashes on `value.length`.
- A field hidden with **Hide if** is gone from the data. A field hidden by your own rule is still there, with an old value.
- A field with `disabled: true` in the schema is missing from the data.

## Why it happens

`_getSubmitData` walks `formFieldInstanceRegistry.getAllKeyed()` and skips every field whose schema has `disabled` set. So a value reaches the submit data only if all three hold:

- the type's `config.keyed` is `true`. A config written from scratch often forgets it.
- the field is rendered. `FormField` registers an instance only while `conditional.hide` is not true, and removes it when the field hides.
- the schema's static `disabled` is not set. A disabled state from your own rule is not the schema flag, so it does not remove the field.

On import, `_getInitializedFieldData` gives each keyed field the input value (passed through `config.sanitizeValue({ formField, data, value })` when you define one). Without input it uses `defaultValue`, then `config.emptyValue`. With no `emptyValue`, a new field starts as `undefined`, and its key is missing from the submit data.

Custom hiding is the other half. A wrapper that renders nothing still sits inside `FormField`, so the instance stays and the old value is submitted. One production project fixed this seven times over nine months: a value typed before another field hid it, edits from a mode that was switched off, persistent fields inside hidden groups, and a debounced rule that had not run when the user pressed submit.

## The fix

Give every custom type a complete config:

```js
MyField.config = {
  type: 'myfield',
  keyed: true,                     // without it, no data at all
  name: 'My field',
  group: 'basic-input',
  emptyValue: null,                // never undefined
  sanitizeValue: ({ value }) => (isValid(value) ? value : null),
  create: (attrs = {}) => ({ ...attrs })
};
```

Then write down what each state sends, and build it in one place at submit time, from the rule states as they are now, not from a timer:

| At submit | Sent |
|---|---|
| visible | the live value |
| hidden by Hide if | nothing (form-js removes it) |
| hidden by your rule, persistent | the last value |
| hidden by your rule, not persistent | an empty value, or nothing |
| `disabled: true` in the schema | nothing (form-js) |
| disabled by your rule | decide once, and write it down |

form-js has no per-field "do not submit" flag yet (form-js#1217 is open).

## How to check

Import `{}` and call `form.submit()`: every keyed custom field is in `data` with its `emptyValue`. Then hide a field with your rule, submit, and compare the result with your table.

## In this site

Dropdown+ sets `keyed`, `emptyValue` and a `sanitizeValue` that accepts arrays, JSON text and comma lists ([/components/dropdown](/components/dropdown)). [Disabled vs read-only](/book/34-disabled-vs-read-only) and [Hide: native condition vs custom rule](/book/35-hide-native-vs-custom-rule) show the submit data side by side.

## Asked in the community

- [Possibility to not submit a form component variable](https://github.com/bpmn-io/form-js/issues/1217) (open)
- [If a field is hidden, it should NOT be validated](https://github.com/bpmn-io/form-js/issues/825) (closed)
- [Dynamic lists truncate when they aren't expanded](https://github.com/bpmn-io/form-js/issues/1230) (closed)
- [Specify data to submit when a component is hidden](https://github.com/bpmn-io/form-js/issues/449) (open)
- [Required validation on hidden inputs](https://forum.camunda.io/t/required-validation-on-hidden-inputs/47782) (forum thread, state not checked)
