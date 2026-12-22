---
id: issue/expression-field-empty-at-start
title: "An Expression field is empty when the form opens"
kind: issue
status: verified-against-source
order: 48
area: FEEL
symptom: "An Expression field should compute a value for the form, but a text that shows it is empty at the start. The value is there only after the submit."
seen: "1 GitHub issue, open since 2024"
summary: "An Expression field with Compute on: Form submission has no value until the submit. Set Compute on to Value changes: then form-js computes it as soon as the form opens. A FEEL rule in Default value is not computed at all."
keywords: ["expression field", "computeOn", "compute on", "change", "presubmit", "form load", "empty at start", "default value", "null at the start"]
sources:
  - type: community
    ref: "Extend the Expression form component to compute variables when the form is loaded (bpmn-io/form-js#1182, open)"
    url: "https://github.com/bpmn-io/form-js/issues/1182"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L5301-L5335 (ExpressionField: computeOn change runs after every render, also the first one)"
related: [issue/feel-in-custom-property, issue/feel-dates-null-after-upgrade, issue/select-options-from-api]
---

# An Expression field is empty when the form opens

## What you see

The form has an Expression field `sum` with `=price * 2`. A text shows `{{sum}}`. When the form opens, `price` has a value, but the text is empty.

## Why it happens

An Expression field has the setting **Compute on**, with two choices:

- **Value changes** (`"computeOn": "change"`) computes after every drawing of the form. The first drawing counts too, so the value is there at the start.
- **Form submission** (`"computeOn": "presubmit"`) computes only when the user submits. Until then the value is `null`.

## The fix

Set **Compute on** to **Value changes**. In the schema:

```json
{ "type": "expression", "key": "sum", "expression": "=price * 2", "computeOn": "change" }
```

Now other parts of the form can use `sum` from the start: a text, a Hide if rule, or the options of a select.

Three things to know:

- **Default value does not compute.** `"defaultValue": "=greeting"` puts the text `=greeting` into the field. If a field that the user can edit must start with a computed value, compute it before you open the form, and pass it as data: `form.importSchema(schema, { ...data, name: greeting })`.
- **With Form submission, a chain breaks.** If a second Expression field uses `sum`, it still sees the old value during the submit and becomes `null`. With Value changes, the chain works.
- **`today()` is computed again** whenever the form is drawn. For "the day the form was opened", pass the date as data.

## How to check

We opened this form in Chrome with `price` = 21:

| Field | Compute on: Value changes | Compute on: Form submission |
| --- | --- | --- |
| `sum` = `=price * 2`, at the start | 42 | `null` |
| `chain` = `=sum + 1`, at the start | 43 | `null` |
| `sum` in the submit | 42 | 42 |
| `chain` in the submit | 43 | `null` |

form-js 1.21.2 and 2.3.0 gave the same result.

## Asked in the community

- [Extend the Expression form component to compute variables when the form is loaded](https://github.com/bpmn-io/form-js/issues/1182) (open)
