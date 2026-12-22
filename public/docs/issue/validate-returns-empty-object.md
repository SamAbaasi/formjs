---
id: issue/validate-returns-empty-object
title: "validate() returns {} on a new form, or how to disable submit until the form is valid"
kind: issue
status: verified-against-source
order: 26
area: Validation & data
symptom: "form.validate() returns {} right after importSchema although a required field is empty, and there is no option to disable the submit button."
seen: "3 GitHub issues, 2023 to 2026"
summary: "validate() only checks fields that are already rendered: await importSchema first. To disable submit silently, run the validator on each field."
keywords: ["validate()", "always valid", "returns {}", "empty errors", "await importSchema", "disable submit button", "isValid", "form is valid", "formFieldInstanceRegistry", "validateFieldInstance"]
sources:
  - type: community
    ref: "Disable the submit button when the form has validation errors (bpmn-io/form-js#1451, open)"
    url: "https://github.com/bpmn-io/form-js/issues/1451"
  - type: community
    ref: "validate() is always true on the first call (bpmn-io/form-js#1167, open)"
    url: "https://github.com/bpmn-io/form-js/issues/1167"
  - type: community
    ref: "Check if the form is valid (bpmn-io/form-js#750, closed)"
    url: "https://github.com/bpmn-io/form-js/issues/750"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9672-L9700 (validate walks formFieldInstanceRegistry and writes the errors to the state)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9239-L9318 (FormFieldInstanceRegistry: filled while fields render)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L8377-L8441 (Validator)"
related: [reference/validation, issue/custom-validation-errors-not-shown, issue/values-missing-at-submit, lesson/49-how-formjs-validates]
---

# validate() returns {} on a new form, or how to disable submit until the form is valid

## What you see

- `form.validate()` returns `{}` straight after `form.importSchema(...)`, although a required field is empty. After the user types something, it works.
- You want the submit button to be off while the form is not valid. Calling `validate()` to find out also turns every empty field red.

## Why it happens

`validate()` and `submit()` do not read the schema. They go through the list of fields that are on the screen. That list fills while the form renders. If you do not wait for `importSchema`, the list is empty, so there is nothing to check and no error.

`validate()` also saves its result in the form, and the form then shows the messages. There is no silent version.

## The fix

**Wait for the import:**

```js
await form.importSchema(schema, data);
const errors = form.validate();             // { name: ['Field is required.'] }
```

**Check without showing messages**, and use it for the button:

```js
// submit-button.js
export function isValid(form) {
  const { data } = form._getState();
  const fields = form.get('formFieldRegistry');
  const validator = form.get('validator');

  return form.get('formFieldInstanceRegistry').getAllKeyed().every((instance) => {
    if (fields.get(instance.id).disabled) return true;
    const value = instance.valuePath.reduce((v, key) => v?.[key], data);
    return validator.validateFieldInstance(instance, value).length === 0;
  });
}

export function disableSubmitWhileInvalid(form, container) {
  const update = () => {
    const button = container.querySelector('button[type="submit"]');
    if (button) button.disabled = !isValid(form);
  };
  form.on('changed', update);
  form.on('formFieldInstance.added', update);
  form.on('formFieldInstance.removed', update);
  update();
}
```

```js
await form.importSchema(schema, data);
disableSubmitWhileInvalid(form, container);
```

The two `formFieldInstance` events are needed. When a condition shows a new required field, `changed` fires before that field is in the list, so `changed` alone leaves the button on.

A button that is off does not say why. Show the user which fields are missing in some other way, or leave the button on and let the submit show the messages.

## How to check

Open a form with an empty required field: the button is off and no message shows. Fill the field: the button turns on after about 300 ms (see [Typed text disappears](/issues/typed-text-disappears) for that delay). We ran this in Chrome with form-js 1.21.2, with a second required field that appears by condition.

## In this site

[How Form.js validates](/book/49-how-formjs-validates) and the [validation reference](/docs/reference/validation) explain where the checks run and how to add your own.

## Asked in the community

- [Disable the submit button when the form has validation errors](https://github.com/bpmn-io/form-js/issues/1451) (open)
- [validate() is always true on the first call](https://github.com/bpmn-io/form-js/issues/1167) (open)
- [Check if the form is valid](https://github.com/bpmn-io/form-js/issues/750) (closed)
