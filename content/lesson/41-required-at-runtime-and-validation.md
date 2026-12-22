---
id: lesson/41-required-at-runtime-and-validation
title: "Required at runtime and validation"
kind: lesson
status: article-differs-source-wins
order: 41
part: 6
tracks: [evaluator]
minutes: 12
summary: "Form.js validates validate.required on its own runtime field objects. The Required evaluator writes its answer there, so Form.js validates the rule and draws the asterisk; the editor's schema never changes. The Field Guide adds two things: a field a rule hides is not required, and a field that stops being required is validated again. The source's RequiredValidator was never registered."
keywords: [required, requiredExpression, validate.required, RequiredEvaluator, runtime schema, formFieldRegistry, validator, Field is required., asterisk, hidden field blocks submit, stale error, updateFieldValidation, RequiredValidator, orphaned, _setState schema, compare, Standard, Extended]
sources:
  - type: article
    ref: "A8 Five evaluators, one pattern"
    note: "source wins (blueprint §8): RequiredValidator is not registered by any module, so nothing listens to required.states.changed"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L172-L209"
    note: "first run counts as a change; validate.required written on the runtime schema; _setState({ schema }) re-renders the whole form"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L324-L382"
    note: "DOM attributes on elements found with document.querySelector"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/RequiredValidator.js#L3-L46"
    note: "listens to required.states.changed and wraps form.validate"
  - type: source
    ref: "src/formjs/extention/evaluations.ts#L15-L41"
    note: "requiredValidator is not in the module"
  - type: source
    ref: "src/formjs/runtime/ruleEvaluators.ts#L113-L179 (Field Guide)"
    note: "RequiredEvaluator: imported static value, hidden by a rule, runtime schema write, stale error re-validated"
  - type: source
    ref: "src/formjs/runtime/FieldLock.ts#L31 (Field Guide)"
    note: "FieldLock redraws a field on required.states.changed"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L8601-L8652"
    note: "the importer clones the schema and registers its field objects"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L8415-L8438"
    note: "validateFieldInstance reads field.validate from the registry"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L8474-L8481"
    note: "validate.required gives \"Field is required.\""
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9672-L9706"
    note: "Form.validate(): every rendered keyed field instance"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L7409-L7429"
    note: "updateFieldValidation re-validates one field"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L1828-L1833"
    note: "the label draws the asterisk from the required prop"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L5298-L5305"
    note: "a field component reads field.validate.required"
  - type: sample
    ref: "src/samples/lessons/41-required-at-runtime.form.json (Field Guide lesson sample)"
related: [article/08-five-evaluators-one-pattern, reference/evaluator-required, reference/validation, reference/known-risks, issue/custom-validation-errors-not-shown, lesson/33-required-static-to-fx, lesson/38-anatomy-of-an-evaluator, lesson/39-one-pattern-nine-evaluators, lesson/40-fieldlock-form-static-and-rule-locks]
lab:
  type: compare
  sample: 41-required-at-runtime
  select: open_work
steps:
  - title: "One schema, two forms"
    text: 'Standard shows *Closing photo reference* with an asterisk: it has the static `validate.required`. Extended hides it. Its `conditional.hide` reads `record_status`, a record key only Form Logics knows, and the record is open.'
  - title: "Make a field required"
    text: 'In **Extended**, choose **Follow-up needed**. *What is still open?* has `requiredExpression: "=outcome = \"follow_up\""`. It gets an asterisk in Extended only.'
    check: { kind: state, field: open_work, property: required, equals: true, side: extended }
  - title: "Submit Extended"
    text: 'Click **Submit Extended**. Form.js reports an error for *What is still open?*. The hidden photo field is not required, so it does not block.'
    check: { kind: submitErrors, includes: open_work, excludes: closing_photo }
  - title: "Submit Standard"
    text: 'Click **Submit Standard**. It knows only the static key: it blocks on the photo field and ignores the rule.'
    check: { kind: submitErrors, includes: closing_photo, excludes: open_work }
  - title: "A stale error goes away"
    text: 'In **Extended**, choose **Completed**. The rule turns off, and the evaluator validates the field again: its error goes away at once, without a new submit.'
    check: { kind: state, field: open_work, property: required, equals: false, side: extended }
---

# Required at runtime and validation

Form.js validates one key: `validate.required`. A `requiredExpression` means nothing to it (lesson 30). The Required evaluator connects the two: it writes its answer into the field objects Form.js validates. This lesson shows where that write goes, and the two rules the Field Guide adds to it.

## What you will do

- Make a field required by a rule and submit both forms.
- See a field that only the Standard form asks for.
- Watch a stale "Field is required." go away.

## Where Form.js looks

When Form.js imports a schema, it clones it and registers each field object (upstream `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L8601-L8652`). The same objects are in the form state. The validator reads `field.validate` from that registry (`#L8415-L8438`), and `validate.required` gives "Field is required." (`#L8474-L8481`). The field components read the same key and pass it to their label, which draws the asterisk (`#L5298-L5305`, `#L1828-L1833`).

So the evaluator only has to change that key on the runtime copy (`src/formjs/runtime/ruleEvaluators.ts#L153-L175`, shortened):

```ts
const validate = { ...(c.validate || {}) };
if (state.value) {
  if (!validate.required) c.validate = { ...validate, required: true };
} else if ('required' in validate) {
  delete validate.required;
  c.validate = validate;
}
```

The editor's schema never changes, and nothing is saved. This is Form.js internals, not public API: pin the version and test after an upgrade. FieldLock redraws the field when `required.states.changed` fires (`src/formjs/runtime/FieldLock.ts#L31`), so the asterisk follows.

The source made the same write (`src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L179-L192`), then re-rendered the whole form with `form._setState({ schema: { ...schema } })` and also set DOM attributes on elements it found with `document.querySelector` (`#L195-L209`, `#L324-L382`). Its first run always counted as a change (`#L172-L176`). It also read `validate.required` back on the next run, after it had written or deleted it. The Field Guide remembers the value from the import instead (`ruleEvaluators.ts#L125-L133`), so "static" stays what the author wrote.

## Two rules the Field Guide adds

**A field a rule hides is not required** (`#L140-L146`). Form.js hides a field itself only when it can evaluate the condition with the form data. A hide rule that reads a record key hides the field through FieldLock (lesson 40). Form.js still has a field instance for it, and `validate()` checks every rendered keyed instance (`#L9672-L9706` upstream). Without this rule, the invisible *Closing photo reference* would block the submit with an error nobody can see or fix. In the source, Hide and Required did not know each other.

**A stale error is checked again** (`#L168-L173`). Form.js validates a field when its own value changes, on blur and on submit. It does not validate *What is still open?* when you change *Visit outcome*, even though that decides whether it is required. So when a field stops being required while it shows an error, the evaluator calls `viewerCommands.updateFieldValidation` for it (upstream `#L7409-L7429`), and the message goes away.

## The validator that never ran

Article 8 describes a `RequiredValidator` that listens to `required.states.changed`, wraps `form.validate()` and merges its own errors (`src/formjs/extention/FeelRuntimeEvaluator/RequiredValidator.js#L3-L46`). The file exists, but no module registers it (`src/formjs/extention/evaluations.ts#L15-L41`), so nothing listens. Required worked in the source only because of the schema write. The Field Guide has no such validator. For errors of your own, see [custom validation errors that are not shown](/issues/custom-validation-errors-not-shown) and the validation lessons (49, 50).

## What to remember

- Required writes `validate.required` into the runtime field objects that Form.js validates and draws; the editor's schema is unchanged.
- A field a rule hides is not required, and a field that stops being required is validated again.
- The source's `RequiredValidator` was never registered; the schema write did all the work.

## Next

[42 · Latest Binding: values from history](/book/42-latest-binding-values-from-history). On the "Build an evaluator" track, go on with [45 · Scheduling, guards and loops](/book/45-scheduling-guards-and-loops).
