---
id: issue/required-only-sometimes
title: "A field should be required only in some cases"
kind: issue
status: verified-against-source
order: 53
area: Validation & data
symptom: "A reason must be filled in when the user picks Other, and may stay empty for everything else. Required in the panel is only on or off."
seen: "1 GitHub issue, open since 2025"
summary: "form-js 2.3.0 has no FEEL rule for Required. With form-js alone, use two fields with different keys and a Hide if rule on each. In your own app, a module of 30 lines reads a rule from the custom properties and switches Required on and off."
keywords: ["conditionally required", "required if", "requiredIf", "required depends on another field", "optional or required", "dynamic required", "requiredFields", "mandatory", "binding path is already claimed"]
sources:
  - type: community
    ref: "Validate form fields with custom FEEL expressions (camunda/camunda-modeler#5403, open)"
    url: "https://github.com/camunda/camunda-modeler/issues/5403"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L8605 (VALIDATE_FEEL_PROPERTIES: min, max, minLength, maxLength)"
related: [issue/expression-in-static-flag, lesson/41-required-at-runtime-and-validation, lesson/33-required-static-to-fx, issue/wrong-validation-settings]
---

# A field should be required only in some cases

## What you see

A form has a select `kind` and a text field `reason`. If `kind` is Other, the reason must be there. In all other cases it may stay empty. The panel offers **Required** as a toggle, without the fx button. If you write a rule into `validate.required` by hand, the field is always required ([why](/issues/expression-in-static-flag)).

## Why it happens

In `validate`, form-js evaluates FEEL only for `min`, `max`, `minLength` and `maxLength`. `required` is a plain yes or no.

## The fix

### With form-js alone: two fields

This works everywhere, also in the Camunda Tasklist, where you cannot add code. Make the field twice and show one of the two:

| Key | Label | Required | Hide if |
| --- | --- | --- | --- |
| `reason` | Reason | on | `=kind != "other"` |
| `reasonOptional` | Reason | off | `=kind = "other"` |

A hidden field is not validated, and its value is not in the submitted data. So exactly one of the two arrives. Put them together afterwards, for example in an output mapping:

```feel
if kind = "other" then reason else reasonOptional
```

The keys must be different. With the same key twice, the import fails with `binding path 'reason' is already claimed`. A text that the user typed into one field does not move to the other one when `kind` changes.

### In your own app: a rule for Required

Write the rule into the field. In the editor, use the group **Custom properties**, with the name `requiredIf`:

```json
{ "type": "textfield", "key": "reason", "label": "Reason", "properties": { "requiredIf": "=kind = \"other\"" } }
```

This module reads it:

```js
// required-if.js
class RequiredIf {
  constructor(eventBus, form, formFieldRegistry, expressionLanguage) {
    const update = () => {
      const { schema, data, initialData, errors } = form._getState();
      const left = { ...errors };
      let changed = false;
      for (const field of formFieldRegistry.getAll()) {
        const rule = field.properties?.requiredIf;
        if (!rule) continue;
        const required = expressionLanguage.evaluate(rule, { ...initialData, ...data }) === true;
        if (required === Boolean(field.validate?.required)) continue;
        field.validate = { ...field.validate, required };
        if (!required) delete left[field.id];
        changed = true;
      }
      if (changed) form._setState({ schema, errors: left });
    };
    eventBus.on('import.done', update);
    eventBus.on('changed', update);
  }
}
RequiredIf.$inject = ['eventBus', 'form', 'formFieldRegistry', 'expressionLanguage'];

export const requiredIfModule = {
  __init__: ['requiredIf'],
  requiredIf: ['type', RequiredIf]
};
```

```js
const form = new Form({ container, additionalModules: [requiredIfModule] });
```

The rule can also use data that has no field. If your process decides which fields are required, pass a list `requiredFields` with the data, and give each field a rule like `=list contains(requiredFields, "phone")`. The keys and the form stay the same.

Two limits:

- `form._getState` and `form._setState` are not a public API. Test the module when you update form-js.
- All rows of a dynamic list share one field. The rule sees the data of the form, not of one row, so use it for fields outside of lists.

## How to check

We did this in Chrome with form-js 1.21.2 and 2.3.0. When we picked Other, the asterisk appeared, and Submit reported `Field is required.` When we went back to Damage, the asterisk and the error were gone. The field with the rule on `requiredFields` had its asterisk from the start.

With two fields, Damage was submitted with an empty reason, and Other was not.

## In this site

The Studio has an fx button for Required. [Required at runtime and validation](/book/41-required-at-runtime-and-validation) shows how that works, and [Required: from static to fx](/book/33-required-static-to-fx) shows the panel entry.

## Asked in the community

- [Validate form fields with custom FEEL expressions](https://github.com/camunda/camunda-modeler/issues/5403) (open)
