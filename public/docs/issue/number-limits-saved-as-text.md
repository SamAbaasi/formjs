---
id: issue/number-limits-saved-as-text
title: "Minimum and Maximum are saved as text, not as numbers"
kind: issue
status: verified-against-source
order: 42
area: Properties Panel
symptom: "You set Minimum to 1000 in the editor. The saved form has \"min\": \"1000\" in quotes, and your own code that reads the form compares text."
seen: "1 GitHub issue, 2026"
summary: "The form-js editor saves Minimum, Maximum, Minimum length and Maximum length as strings once the box loses focus. The form itself still validates correctly. If your code reads the schema, turn these four values back into numbers when you save."
keywords: ["min", "max", "minLength", "maxLength", "minimum", "maximum", "validate", "string instead of number", "quotes", "blur", "properties panel", "schema", "number field"]
sources:
  - type: community
    ref: "Number validation constraints are written to the schema as strings on blur (bpmn-io/form-js#1548, open)"
    url: "https://github.com/bpmn-io/form-js/issues/1548"
  - type: upstream
    ref: "@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L3022-L3050 (NumberField passes parseFloat(value) while you type)"
  - type: upstream
    ref: "@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L3291-L3307 (the blur handler passes the text of the input)"
related: [lesson/28-types-numbers-ids-null-dates, issue/custom-validation-errors-not-shown, issue/expression-in-static-flag]
---

# Minimum and Maximum are saved as text, not as numbers

## What you see

You select a number field and set **Validation → Minimum** to 1000. The saved form contains this:

```json
"validate": { "min": "1000" }
```

A form that nobody edited in the panel has `"min": 1000`. Two fields in one form can differ only because someone clicked into one of them.

## Why it happens

Two handlers work on the same box. While you type, the first one saves a number. When you leave the box, the second one trims the text and saves it again, this time as text. You always leave the box, so the text wins.

The form does not break: form-js accepts both when it validates. The difference matters when **your** code reads the form, for example a server that validates again, a report, or a comparison of two versions.

The form-js team does not see it as a clear bug, because the schema allows a string here. A string is also how a FEEL rule is saved, such as `"min": "=limit"`.

## The fix

Clean the four values when you save. The function leaves FEEL rules alone. It also leaves a number alone that is too long for JavaScript, because that number would change.

```js
// number-limits.js
const LIMITS = ['min', 'max', 'minLength', 'maxLength'];

const toNumber = (value) => (typeof value === 'string' && String(Number(value)) === value ? Number(value) : value);

export function numberLimits(field) {
  const copy = { ...field };
  if (field.validate) {
    copy.validate = Object.fromEntries(
      Object.entries(field.validate).map(([key, value]) => [key, LIMITS.includes(key) ? toNumber(value) : value])
    );
  }
  if (field.components) copy.components = field.components.map(numberLimits);
  return copy;
}
```

```js
const schema = numberLimits(editor.saveSchema());
```

This also repairs old forms: run it once over the forms you have stored.

If you cannot change how forms are saved, make the reading side tolerant: `Number(field.validate.min)`.

## How to check

Set a minimum, press Tab, and look at `editor.getSchema()`. In Chrome, with form-js 1.21.2 and 2.3.0, the value was `1000` while typing and `"1000"` after Tab. After the function above it was a number again, also inside a group.

## Asked in the community

- [Number validation constraints are written to the schema as strings on blur](https://github.com/bpmn-io/form-js/issues/1548) (open)
