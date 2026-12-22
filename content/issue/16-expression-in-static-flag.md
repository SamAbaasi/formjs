---
id: issue/expression-in-static-flag
title: "The field is disabled as soon as any rule is typed"
kind: issue
status: verified-against-source
order: 16
area: Lock & visibility
symptom: "A field turns disabled (or required) the moment a FEEL rule is typed into its Disabled entry, whatever the rule says, and switching back to the toggle leaves both values set."
seen: "4 fix commits in one project in one month; the same split ended up on 5 properties"
summary: "In form-js 2.3.0, disabled and validate.required are plain values, not FEEL, so a rule text such as \"=status = 'closed'\" is truthy and locks the field at once. Store the rule in its own key (disabledExpression), clear the static flag in the same edit, and evaluate the rule in your own runtime."
keywords: [disabled, disabledExpression, required, requiredExpression, "validate.required", readonly, readonlyExpression, fx toggle, FEEL toggle, toggle or FEEL, static vs expression, truthy string, EXPRESSION_PROPERTIES, editField, undo, "=false", always disabled, always required]
sources:
  - type: history
    ref: "Project history: 4 fix commits, 2025-10 to 2025-11"
    note: "the toggle-or-FEEL entry wrote the rule text into disabled, and later into validate.required; the fix moved rules into separate *Expression keys and cleared the static value whenever a rule is set; the same four commits covered persistent and show-latest-value, and read only uses the same split"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L2243-L2244 (disabled = !properties.readOnly && (properties.disabled || field.disabled || false))"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L6766, #L8605 (FEEL is evaluated for readonly and conditional.hide, and in validate only for min, max, minLength, maxLength)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L8717-L8724 (if (validation.required): any truthy value makes the field required)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L9969-L9980 (editFormField accepts one object of properties: one formField.edit command)"
  - type: source
    ref: "src/formjs/editor/fxProperties.ts#L109-L119 (fxPatch: one edit writes both keys) (Field Guide)"
related: [reference/fx-toggle-pattern, lesson/32-fx-toggle-static-or-expression, lesson/33-required-static-to-fx, lesson/30-what-formjs-does-natively-with-feel, article/07-toggle-or-feel]
---

# The field is disabled as soon as any rule is typed

## What you see

- You add an fx (toggle-or-FEEL) entry for **Disabled** and type `=status = "closed"`. The field is disabled at once, whatever the status is.
- The same happens for **Required**: the field is always required, and submit says `Field is required.`
- You switch the entry back to the plain toggle. The schema still holds the old rule text, or both a rule and a `true`.

## Why it happens

form-js 2.3.0 evaluates FEEL only for a fixed list of properties, as 1.21.2 did. `readonly` and `conditional.hide` are on it. In `validate`, only `min`, `max`, `minLength` and `maxLength` are evaluated. `disabled` and `validate.required` are not.

So form-js reads those two as plain values:

- `disabled` is `!properties.readOnly && (properties.disabled || field.disabled || false)`.
- The validator checks `if (validation.required)`.

A non-empty string is truthy in JavaScript. Write `"=status = 'closed'"` into `disabled`, and the field is disabled before any rule runs.

In one production project, the entry first wrote the rule text into `disabled`, and later into `validate.required`. Four commits in one month moved the rules into their own keys (`disabledExpression`, `requiredExpression`) and made the entry clear the static value when a rule is set. The same commits did this for persistent and show-latest-value, and read only uses the same split.

## The fix

Two keys per property, and one edit that writes both:

```js
// "=…" goes to the expression key and switches the static flag off;
// anything else is the static flag, and the expression is removed.
function fxPatch(field, value) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (text.startsWith('=') && text.length > 1) {
    return { disabledExpression: text, disabled: undefined };
  }
  const on = value === true || text.replace(/^=\s*/, '').toLowerCase() === 'true';
  return { disabled: on || undefined, disabledExpression: undefined };
}

// editField takes (field, key, value) or (field, { key: value, … }); the object form is one command
setValue: (value) => editField(field, fxPatch(field, value))   // one undo step
```

Your runtime then evaluates `disabledExpression` and applies the result through the field's props (see [Disabled or read-only has no effect on a custom field](/issues/disabled-readonly-no-effect)). `readonly` does not need this split for form-js itself, because form-js evaluates it.

Leaving fx mode is a trap too: `!!"=false"` is `true`. Only a literal `true` should mean on.

## How to check

Type a rule that is false for the current data: the field stays enabled, and the schema has `disabledExpression` and no `disabled`. Switch back to the toggle: one Undo brings the rule back.

## In this site

`fxPatch` in `src/formjs/editor/fxProperties.ts` does this for all five fx properties. Walk through it in [The fx toggle: static or expression](/book/32-fx-toggle-static-or-expression).
