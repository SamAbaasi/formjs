---
id: issue/custom-validation-errors-not-shown
title: "A custom validation rule runs, but no error shows"
kind: issue
status: verified-against-source
order: 6
area: Validation & data
symptom: "Your rule says the value is invalid, yet the field gets no red border or message, the message lands on another field, or submit returns an old error."
seen: "6 fix commits in one project over 3 months, across 4 validators · 3 GitHub issues"
summary: "form-js 2.3.0 has no validator extension point; errors live in the form state as arrays keyed by field id, and they are written on each change and on submit. Decorate the validator service's validateFieldInstance so your messages travel with form-js's own on both paths."
keywords: [validation, custom validator, validate, validateFieldInstance, validator service, errors, field id, field key, array, "Field is required.", FEEL validation, red border, error message, _setState errors, wrap form.validate, submit errors, stale error]
sources:
  - type: community
    ref: "How to inject custom validation into custom components (bpmn-io/form-js-examples#14, 2024, open, no answer)"
    url: "https://github.com/bpmn-io/form-js-examples/issues/14"
  - type: community
    ref: "Programmatic validators (bpmn-io/form-js#499, 2023, open)"
    url: "https://github.com/bpmn-io/form-js/issues/499"
  - type: community
    ref: "Custom validation with FEEL (bpmn-io/form-js#1162, 2024, open)"
    url: "https://github.com/bpmn-io/form-js/issues/1162"
  - type: history
    ref: "Project history: 6 fix commits, 2025-10 to 2026-01"
    note: "errors re-keyed from field key to field id and stored as arrays; a state update added so the message renders; errors passed down to an embedded date picker; a grid validator changed from returning errors cached at the last change to checking at validate time; a duplicate registration removed"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L8645-L8668 (validateFieldInstance: number checks and the presets in field.validate only)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9978-L10013 (validate: skips schema-disabled fields, sets errors at [field.id, ...indexes])"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L1958-L1966 (the error list calls errors.map, so each value must be an array)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10109-L10137 (_update: validates the edited field and stores its errors)"
  - type: source
    ref: "src/formjs/runtime/DateTimeValidationEvaluator.ts#L59-L78 (Field Guide)"
related: [reference/validation, article/10-hooking-into-validation, issue/changed-setstate-loop, issue/values-missing-at-submit]
---

# A custom validation rule runs, but no error shows

## What you see

- Your rule says the value is wrong. There is no red border and no message.
- The message shows on the wrong field, or only after a second change.
- `submit()` returns errors from before the last edit.

## Why it happens

- **No extension point.** `validateFieldInstance` runs number checks for `type: 'number'` and the presets in `field.validate` (required, pattern, min, max, length, validation type). Nothing else. Requests for programmatic and FEEL validators are still open (form-js#499, #1162).
- **Errors are keyed by field id, not key, and each value is an array.** `validate()` writes them at `[field.id, ...indexes]`. A map keyed by `key` renders nothing. A plain string in place of the array throws `errors.map is not a function` while the field renders.
- **Errors render from the form state.** A rule that computes errors but never puts them into the state shows nothing.
- **There are two paths.** `_update` validates one field when it changes. `validate()` checks every keyed field on submit and skips schema-disabled ones. A hook on only one path misses the other.

One production project wrapped `form.validate` 100 ms after `form.init`, merged its own errors and pushed them with `_setState`. In three months, four validators needed fixes: key versus id, string versus array, the missing state update, a grid validator that returned errors cached at the last change instead of checking again, and a validator registered in two modules.

## The fix

Decorate the `validator` service. form-js calls it on every change and on submit, so your messages land in the same place as the built-in ones, keyed and shaped correctly. This is an internal API, so pin your form-js version.

```js
class MyRules {
  constructor(validator, formFieldRegistry) {
    const original = validator.validateFieldInstance.bind(validator);
    validator.validateFieldInstance = (instance, value) => {
      const errors = original(instance, value) || [];
      const field = formFieldRegistry.get(instance.id);
      if (!field) return errors;                   // the form is being imported again
      const message = checkMyRule(field, value);   // computed now, never cached
      return message && !errors.includes(message) ? [...errors, message] : errors;
    };
  }
}
MyRules.$inject = ['validator', 'formFieldRegistry'];

// viewer only: the editor has no validator service
export const MyRulesModule = { __init__: ['myRules'], myRules: ['type', MyRules] };
```

In 2.3.0 the built-in messages go through the `translate` service. If your form is translated, inject `translate` as well and return `translate('Your message')`. form-js 1.21.2 has no such service.

A rule that reads other fields also needs a re-check when those fields change. Write that error map in one place, with the guards from [A changed listener that writes state runs forever](/issues/changed-setstate-loop).

## How to check

Enter a value that breaks the rule: the message shows under that field. Fix the value: the message goes away. Submit: `errors[field.id]` is an array that holds your message.

## In this site

The date and time rules decorate `validator.validateFieldInstance` in this way; see [Custom validation](/docs/reference/validation) for the source it replaces.

## Asked in the community

- [How to inject custom validation in custom components](https://github.com/bpmn-io/form-js-examples/issues/14) (open)
- [Support programming validator](https://github.com/bpmn-io/form-js/issues/499) (open)
- [Implement custom validation](https://github.com/bpmn-io/form-js/issues/1162) (open)
