---
id: lesson/54-what-actually-gets-submitted
title: "What actually gets submitted"
kind: lesson
status: verified-against-source
order: 54
part: 8
minutes: 11
summary: "form.submit() does not send the form data. It fires presubmit, then builds a new object from the keyed field instances, skipping fields with the static disabled flag, then validates and fires submit with { data, errors, files }. A field Form.js hides has no instance, so it is neither sent nor checked; keys with no field are dropped; a rule lock or a Form Logics hide changes neither. And submit() never stops on errors: the host decides."
keywords: [submit, form.submit, _getSubmitData, presubmit, submit event, data, errors, files, formFieldInstanceRegistry, getAllKeyed, valuePath, hidden field, conditional.hide, static disabled, disabledExpression, rule lock, extra data keys, legacy key, host filter, persistent, Standard, Extended, compare]
sources:
  - type: article
    ref: "A13 The conditional options algorithm"
    note: "an option a rule removes is cleared, so it is not submitted either"
  - type: article
    ref: "A15 The event bus as a communication layer"
    note: "presubmit and submit, and what a listener on each can still change"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9904-L9922"
    note: "submit(): read-only check, presubmit, _getSubmitData, validate, files, submit event, return"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10176-L10196"
    note: "_getSubmitData: keyed instances, static disabled skipped, values by valuePath"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9511-L9530"
    note: "a hidden field's instance is removed"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9978-L10012"
    note: "validate() walks the same instances and skips the same static disabled fields"
  - type: source
    ref: "src/formjs/runtime/FieldLock.ts#L76-L80 (Field Guide)"
    note: "a field hidden only by a Form Logics rule renders a hidden marker, so Form.js keeps its instance"
  - type: source
    ref: "src/formjs/fields/dropdown.ts#L168-L181 (Field Guide)"
    note: "a static option a rule removes, or a child of a changed parent, is cleared"
  - type: source
    ref: "src/formjs/extention/Validation/DateTimeValidationValidator.js#L22-L28"
    note: "the source re-validated in a submit listener, after submit() had already returned its errors"
  - type: source
    ref: "Host app of the production project (outside src/formjs): the start form's submit"
    note: "read the form state and filtered it with the evaluators' answers, instead of using submit() data"
  - type: sample
    ref: "src/samples/lessons/54-what-gets-submitted.form.json (Field Guide lesson sample)"
related: [reference/events, reference/validation, issue/values-missing-at-submit, lesson/34-disabled-vs-read-only, lesson/35-hide-native-vs-custom-rule, lesson/43-persistent-and-show-latest-value, lesson/49-how-formjs-validates]
lab:
  type: compare
  sample: 54-what-gets-submitted
  select: courier_note
steps:
  - title: "Same data, two forms"
    text: 'Both sides import the same data. It has a key no field owns, `legacy_flag`. *Courier note* reads the mock record: Standard shows it, Extended hides it (the record is open).'
  - title: "Submit both"
    text: 'Click **Submit** under both forms and compare what they send. Neither has `internal_ref` (static Disabled) or `legacy_flag` (no field). Extended still sends `courier_note`, though you cannot see it.'
    check: { kind: submitErrors, excludes: site_address }
  - title: "Empty a required field"
    text: 'On the **Extended** side, clear *Site address*.'
    check: { kind: data, field: site_address, equals: "" }
  - title: "Submit with an error"
    text: 'Click **Submit** under Extended. It reports "1 field with errors" and still returns the data, with the empty address in it. `submit()` does not stop.'
    check: { kind: submitErrors, includes: site_address }
  - title: "Go remote"
    text: 'Choose **Remote** on the Extended side. *Site address* hides on both sides; *Cost center* is locked by its rule on Extended.'
    check: { kind: state, field: cost_center, property: disabled, equals: true, side: extended }
  - title: "Submit again"
    text: 'Submit both again. No errors, and no `site_address`: a hidden field is not checked and not sent. `cost_center` is still sent on Extended: a rule lock is not the static flag.'
    check: { kind: submitErrors, excludes: site_address }
---

# What actually gets submitted

A form shows values, keeps values and sends values, and these are three different sets. The host does not get the form data. It gets what `form.submit()` builds. This lesson runs one form twice, Standard and Extended, and compares what each side sends.

## What you will do

- Submit the same data from both forms and read the JSON each one sends.
- Submit with an error, and see that the data still comes back.
- Hide and lock fields with a rule, and see which of them still leave the form.

## The submit, step by step

Upstream `@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9904-L9922`:

```js
submit() {
  if (properties.readOnly || properties.disabled) throw new Error('form is read-only');
  this._emit('presubmit');
  const data = this._getSubmitData();
  const errors = this.validate();
  const files = this.get('fileRegistry').getAllFiles();
  this._emit('submit', { data, errors, files });
  return { data, errors, files };
}
```

Two things follow from the order:

- **`presubmit` is the last chance to change the data.** A listener there can still write values, and they are sent. A listener on `submit` is too late. The source's date/time validator ran `validate()` again in a `submit` listener (`src/formjs/extention/Validation/DateTimeValidationValidator.js#L22-L28`). By then, `submit()` had already built its result with the old errors.
- **Errors do not stop anything.** `submit()` returns the data and the errors together. The host must look at `errors` and decide. In step 4 you saw the empty address sent with its error.

## What `_getSubmitData()` keeps

It does not copy the form data. It builds a new object from the field instances (`#L10176-L10196`):

```js
formFieldInstanceRegistry.getAllKeyed().forEach(({ id, valuePath }) => {
  if (formFieldRegistry.get(id).disabled) return;   // the static flag
  set(submitData, valuePath, get(formData, valuePath));
});
```

| In the data | Sent? | Why |
|---|---|---|
| a value of a shown, keyed field | yes | it has an instance |
| a field Form.js hides (`conditional.hide`) | **no** | no instance (`#L9511-L9530`) |
| a field with the static `disabled: true` | **no** | skipped by name |
| a key no field owns (`legacy_flag`) | **no** | nothing to read it |
| a field a Form Logics rule disables | yes | the rule locks the screen, not the schema flag |
| a field only a Form Logics rule hides | yes | FieldLock renders a hidden marker, so Form.js keeps the instance |
| a static option a rule removes, or a child of a changed parent | cleared before the submit | the field writes `null` (`src/formjs/fields/dropdown.ts#L168-L181`) |

`validate()` walks the same instances and skips the same flag (`#L9978-L10012`). So a field is sent exactly when it is checked. The only exceptions are your own decorators that skip more, as lessons 50–52 do for hidden fields.

The last two rows of the table are the ones that surprise people. In the lab, Extended hides *Courier note* by a rule that reads `record`, but still sends it. Form.js hides the same field on neither side, because it has no `record` (lesson 35). That is why the source host did not use `submit()` data at all. It read the form state and filtered it with the evaluators' answers: drop disabled and hidden fields, keep a hidden field that is persistent (lesson 43). If your host does that, it must also validate on its own terms. [A value is missing or undefined in the submitted data](/issues/values-missing-at-submit) lists the usual causes when a value you expected is not there.

## The shapes that leave

The values are sent as the fields store them, and not as you see them. A date is a string (`"2026-03-14"`), a Dropdown+ value is the option id (lesson 53), and an Attachment holds descriptions of pending files, not the files (lesson 57). `files` in the result is Form.js's own file registry, for its built-in file picker; custom fields keep their files elsewhere.

## What to remember

- `submit()` fires `presubmit`, builds the data from keyed field instances without the static `disabled` flag, validates them, and fires `submit`. It never stops on errors.
- Hidden by Form.js, statically disabled, or not a field: not sent. Rule-locked or rule-hidden: still sent.
- Change values in `presubmit`, not in `submit`; a host that filters by rules must build its own data.

## Next

[55 · Record AutoFill: watch, map, fill](/book/55-record-autofill-watch-map-fill): values that come from another record.
