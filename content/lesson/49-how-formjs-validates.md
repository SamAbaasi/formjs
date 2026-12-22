---
id: lesson/49-how-formjs-validates
title: "How Form.js validates"
kind: lesson
status: article-differs-source-wins
order: 49
part: 7
minutes: 10
summary: "Form.js has one checker, the validator service, and three callers: a value change checks that one field, the first blur (or an imported value) checks it once more, and submit() checks every rendered, keyed field that is not statically disabled. Every caller writes the same place: errors[field.id], an array of messages."
keywords: [validation, validate, validator, validateFieldInstance, runPresetValidation, required, pattern, patternErrorMessage, min, max, minLength, maxLength, validationType, errors, field id, _update, blur, submit, presubmit, formFieldInstanceRegistry, getAllKeyed, hidden field, disabled field, "Field is required."]
sources:
  - type: article
    ref: "A10 Hooking Into Form Validation Without Breaking It"
    note: "source wins (blueprint §8): errors are arrays keyed by field id, never DOM ids or plain strings; submit() calls this.validate(), so replacing the instance method does reach submit; validation also runs on every change, not only on submit"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L8645-L8668"
    note: "Validator.validateFieldInstance: number checks, then the presets in field.validate"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L8710-L8766"
    note: "runPresetValidation: pattern (with patternErrorMessage), required, min, max, minLength, maxLength, validationType"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L8605, #L8773-L8784"
    note: "min, max, minLength and maxLength are evaluated as FEEL; required and pattern are not"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10109-L10138"
    note: "_update: a change validates the changed field and stores errors[id]"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L2285-L2301, #L7655-L7692"
    note: "FormField: the first blur, and an imported value, validate the field once through viewerCommands"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L2316-L2326"
    note: "a hidden field renders <Hidden>; the component gets errors[field.id] as its errors prop"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L396-L411, #L2245"
    note: "Hide if is evaluated with feelin's unaryTest; checked in the lab: visitors > 10 with no visitors hides the field"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9978-L10012"
    note: "validate(): keyed instances only, skips static disabled, writes errors[field.id] and _setState"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9511-L9530, #L9561-L9576"
    note: "a hidden field's instance is deleted; getAllKeyed keeps keyed types only"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9904-L9922"
    note: "submit(): throws on a read-only or disabled form, presubmit, this.validate(), submit event with { data, errors, files }"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L14251-L14361"
    note: "the Validation group: Required, Validation pattern, Minimum/Maximum length, Custom regular expression, Custom error message, Minimum/Maximum"
  - type: sample
    ref: "src/samples/lessons/49-how-formjs-validates.form.json (Field Guide lesson sample)"
related: [article/10-hooking-into-validation, reference/validation, issue/custom-validation-errors-not-shown, issue/values-missing-at-submit, lesson/34-disabled-vs-read-only, lesson/50-the-merge-errors-pattern]
lab:
  type: studio
  sample: 49-how-formjs-validates
  mode: standard
steps:
  - title: "A plain Form.js form"
    text: 'This lab runs in **Standard** mode: official modules only. *Site code* is required and has a pattern; *Visitors* (now 4) has a minimum and a maximum; *Internal note* is required and hidden above 10 visitors.'
  - title: "Type a wrong code"
    text: 'In the Preview, type `ab-12` into *Site code*. The pattern message shows while you type, before any Submit: the change validated this one field.'
    check: { kind: data, field: site_code, equals: "ab-12" }
  - title: "Submit"
    text: 'Click **Submit**. Now *Internal note* is red too ("Field is required."), a field you never touched: `submit()` checks every rendered field.'
    check: { kind: submitErrors, includes: internal_note }
  - title: "Hide the note, submit again"
    text: 'Set *Visitors* to `12`. *Internal note* hides. Click **Submit**: no error for it any more. A hidden field has no instance, so it is not checked.'
    check: { kind: submitErrors, excludes: internal_note }
  - title: "Disable Site code"
    text: 'Pick *Site code* in the field list. In **General**, turn **Disabled** on, then click **Submit**. The wrong code is not reported: `validate()` skips a field with the static `disabled` flag.'
    check: { kind: submitErrors, excludes: site_code }
---

# How Form.js validates

Before you add your own rules, learn how Form.js checks a form on its own. It has one checker, the `validator` service, and three callers. This lesson shows all three in a plain Form.js form (Standard mode, no extensions).

## What you will do

- See an error appear while you type, before any Submit.
- Submit, and see errors on fields you never touched.
- See that hidden and disabled fields are not checked.

## One checker

`validator.validateFieldInstance(fieldInstance, value)` returns a list of messages for one field (upstream `@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L8645-L8668`). It runs the number checks for `type: "number"`, then the presets in `field.validate` (`#L8710-L8766`):

| Key in `validate` | Message |
|---|---|
| `required` | "Field is required." |
| `pattern` | `patternErrorMessage`, or "Field must match pattern …" |
| `min`, `max` | "Field must have minimum value of …" |
| `minLength`, `maxLength` | "Field must have minimum length of …" |
| `validationType: "email"` or `"phone"` | "Field must be a valid email." |

`min`, `max`, `minLength` and `maxLength` may be FEEL expressions, evaluated for each field instance (`#L8605`, `#L8773-L8784`). `required` and `pattern` are plain values. Since form-js 1.26.0 every message goes through the `translate` service, so one small module changes the texts or the language ([Translate Form.js](/issues/translate-form-js)). The editor's **Validation** group writes these keys (upstream `@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L14251-L14361`).

There is nothing else. No hook for your own rules, no FEEL rule key. That is why the next lessons decorate this service.

## Three callers

| When | Who calls the validator | Fields | Upstream |
|---|---|---|---|
| a value changes | `form._update` | the changed field | `#L10109-L10138` |
| the first blur, or an imported value | `FormField`, through `viewerCommands` | that field, once | `#L2285-L2301`, `#L7655-L7692` |
| `submit()` or `validate()` | `form.validate` | every keyed field instance | `#L9978-L10012` |

All three write the same place in the form state: `errors[field.id]`, an **array** of messages (plus the row indexes inside a dynamic list). `FormField` reads that entry and passes it to the component as its `errors` prop (`#L2322-L2326`). When the value is fine again, 2.3.0 removes the entry (1.21.2 left the id in the object with the value `undefined`). There is no separate list of "submit errors". That is why the code message in the lab showed up while you typed.

## What `validate()` checks

Shortened from `#L9978-L10012`:

```js
validate() {
  const errors = {};
  formFieldInstanceRegistry.getAllKeyed().forEach((fieldInstance) => {
    const field = formFieldRegistry.get(fieldInstance.id);
    if (field.disabled) return;                          // static Disabled only
    const value = get(data, fieldInstance.valuePath);
    const fieldErrors = validator.validateFieldInstance(fieldInstance, value);
    if (fieldErrors.length) set(errors, [field.id, ...Object.values(fieldInstance.indexes || {})], fieldErrors);
  });
  this._setState({ errors });
  return errors;
}
```

So a field is checked on submit only if:

- **it has an instance.** A field rendered now has one. A field that `conditional.hide` hides renders `<Hidden>`, and the instance registry deletes hidden instances (`#L2316-L2320`, `#L9511-L9530`). In the lab, *Internal note* stopped blocking the Submit once it was hidden. (Clear *Visitors* and the note hides too: `visitors > 10` is then `null`, and Form.js runs Hide if as a FEEL unary test, where a `null` result counts as a match.)
- **its type is keyed** (`config.keyed`) (`#L9561-L9576`).
- **its schema has no `disabled: true`.** A lock from your own rule is not this flag, so a rule-disabled field is still checked ([lesson 34](/book/34-disabled-vs-read-only)).

`submit()` throws on a read-only or disabled form, fires `presubmit`, collects the data, calls `this.validate()` and fires `submit` with `{ data, errors, files }` (`#L9904-L9922`). It does **not** stop when there are errors. The host reads `errors` and decides.

## What article 10 gets wrong

- It says errors are keyed by the "full field element ID" in some cases and by the schema id in others. Every caller writes `errors[field.id]`, an array. A map keyed by `key` shows nothing, and a plain string in place of the array throws when the field renders its errors. See [A custom validation rule runs, but no error shows](/issues/custom-validation-errors-not-shown).
- It says replacing `form.validate` breaks Form.js's submit "which calls form.validate() through its own reference". `submit()` calls `this.validate()`, so an instance property replaces what submit uses. The real gap is the other way round: a patch on `validate` misses the two per-field callers. Lesson 50 uses a hook that all three callers pass through.

## What to remember

- One `validator` service, called on a change, on the first blur and on submit.
- Errors are arrays under `errors[field.id]`, and each component gets its own as the `errors` prop.
- `validate()` checks only rendered, keyed fields without the static `disabled` flag, and `submit()` returns the errors instead of stopping.

## Next

[50 · The merge-errors pattern](/book/50-the-merge-errors-pattern): add your own messages to the same list.
