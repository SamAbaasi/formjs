---
id: lesson/46-scoped-re-evaluation-for-big-forms
title: "Scoped re-evaluation for big forms"
kind: lesson
status: article-differs-source-wins
order: 46
part: 6
minutes: 12
summary: "A prefilled form fires one changed per field while it loads, and none of them changes the data. Gate a run on what really changed, skip the write when the result is the same, but never scope away a dependency: a date rule that reads Priority must run again when Priority changes."
keywords: [scoped re-evaluation, performance, big forms, changed, initial validation, field.updated, gate, snapshot, data diff, DateTimeValidationEvaluator, validation_rules, cross-field rule, context filtering, validateFieldInstance, _setState, errors, today()]
sources:
  - type: article
    ref: "A22 Scoped re-evaluation"
    note: "source wins (blueprint §8): the changed gate never gates (the payload has no field); there is no Set registry; filtering the context to date fields hid other fields from the rules"
  - type: source
    ref: "src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L68-L84"
    note: "the gate reads `field` from the changed payload, which has none, so every change runs the evaluator"
  - type: source
    ref: "src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L101-L111"
    note: "_isDateTimeField scans the schema on every call"
  - type: source
    ref: "src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L199-L214"
    note: "skip _setState when neither the errors nor the date values changed"
  - type: source
    ref: "src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L281-L301"
    note: "the rule context keeps only the date fields"
  - type: source
    ref: "src/formjs/runtime/DateTimeValidationEvaluator.ts#L72-L126 (Field Guide)"
    note: "the validator hook, one context for every rule plus value, re-checks after other changes, errors written only when a message changed"
  - type: source
    ref: "src/formjs/runtime/FormLogicsRuntime.ts#L36-L39 (Field Guide)"
    note: "the scheduler runs on every changed"
  - type: source
    ref: "src/book/build/evaluator.ts#L96-L111 (Field Guide)"
    note: "a gate on the data: a changed that did not change the data is not an edit"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L2121-L2127"
    note: "every field with an initial value validates itself once after it renders"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L7438-L7462"
    note: "that validation writes the errors with _setState, which emits changed"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9606-L9635"
    note: "importSchema itself sets the state once"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L2143-L2151"
    note: "field.updated carries field, indexes, fieldInstance and value"
  - type: test
    ref: "Field Guide measurement in the dev build: 50 prefilled text fields fire 52 changed events on import; with Form Logics the scheduler ran 52 times"
  - type: sample
    ref: "src/samples/lessons/46-cross-field-date-rule.form.json (Field Guide lesson sample)"
related: [article/22-scoped-re-evaluation, reference/validation, reference/events, issue/changed-setstate-loop, lesson/45-scheduling-guards-and-loops, lesson/47-groups-dynamic-lists-and-scope]
lab:
  type: compare
  sample: 46-cross-field-date-rule
  select: due_date
steps:
  - title: "The rule is shown at once"
    text: '*Due date* has a date rule: `=value >= today() or priority = "low"`. The date is in the past and Priority is High, so Extended shows the message under the field. Standard shows nothing: `validation_rules` is not a Form.js key.'
  - title: "Submit Extended"
    text: 'Click **Submit Extended**. One field has an error: Due date.'
    check: { kind: submitErrors, includes: due_date }
  - title: "Change another field"
    text: 'In Extended, set **Priority** to Low. The message goes away at once, and you did not touch the date. The rule reads Priority, so it ran again after a change to a field that is not a date.'
    check: { kind: data, field: priority, equals: low }
  - title: "Submit again"
    text: 'Click **Submit Extended** again. No errors.'
    check: { kind: submitErrors, excludes: due_date }
  - title: "A gate by field type"
    text: 'An evaluator gated on "a date field changed" would have kept the old message after Priority changed. The source also gave its date rules only the date fields, so `priority` was always null there and this rule could not work.'
---

# Scoped re-evaluation for big forms

Every evaluator so far runs over the whole schema after every `changed`. On a small form nobody notices. On a big, prefilled form it adds up, and the obvious fix, "only run when a relevant field changed", is easy to get wrong. This lesson measures first, then shows what a gate may skip and what it must not.

## What you will do

- Learn how many `changed` events a form really fires.
- See a date rule re-checked after a change to another field.
- See why a gate by field type, or a filtered context, breaks such a rule.

## Measure first

Article 22 says a 50-field form fires 50 `changed` events on load. That is right, but not for the reason it gives. `importSchema` sets the state **once** (upstream `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9606-L9635`). Then every field that has an initial value validates itself once after it renders (`#L2121-L2127`), and that validation writes the errors with `_setState`, which emits `changed` (`#L7438-L7462`).

Measured in this site's dev build: 50 prefilled text fields gave **52** `changed` events on import; with Form Logics loaded, the scheduler ran **52** times. Not one of those events changed the data. Count it yourself before you optimise:

```js
let changed = 0;
form.on('changed', () => { changed++; });   // a block body: a returned value would stop the event
await form.importSchema(schema, data);
```

## Gate 1: did the data change?

Most of those runs can be skipped by one comparison. Keep a snapshot of the data your last run saw; when `changed` arrives with the same data, return. The evaluator in the lab of lesson 48 does this (`src/book/build/evaluator.ts#L96-L111`):

```js
eventBus.on('changed', () => {
  const now = JSON.stringify(form._getState().data);
  if (now === this.seen) return;   // errors or validation only: not an edit
  this.run();                      // run() stores the new snapshot in this.seen
});
```

To know **which** field changed, listen to `field.updated`. It carries `field`, `indexes`, `fieldInstance` and `value` (`#L2143-L2151`). The `changed` payload is the whole form state and has no `field`.

That is where the source went wrong. Its date evaluator read `const { field } = event` from `changed` and ran when `!field || isDateTimeField(field.id)` (`src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L68-L84`). `field` is always undefined, so the gate never closed: every change ran it, on a timer. Article 22 also describes a `Set` of date keys; the source scans the whole schema on every call instead (`#L101-L111`). The third idea, skip `_setState` when nothing changed, is really there and works (`#L199-L214`).

## Gate 2: skip the write

Evaluating FEEL is cheap. A `_setState` is not: it re-renders the form and fires `changed` for everyone. So even when you cannot skip a run, skip the write. The Field Guide's date rules keep the message each field showed last and touch the errors only when that message changed (`src/formjs/runtime/DateTimeValidationEvaluator.ts#L105-L126`).

## What a gate must not skip

A rule can read any field. The lab's rule reads `value` and `priority`, so it must run again when Priority changes, although Priority is not a date. The Field Guide does two things:

- For the field's own change, it decorates Form.js's `validator.validateFieldInstance`, so the rule runs exactly where Form.js validates: on that field's edit and on submit (`#L72-L77`).
- After any other change, the scheduler calls `evaluateAll()`, which re-checks the rules and shows or clears their messages (`#L105-L126`). The scheduler itself runs on every `changed` (`src/formjs/runtime/FormLogicsRuntime.ts#L36-L39`); it is correct, not yet scoped.

The source filtered the rule context down to the date fields (`src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L281-L301`). That is article 22's "context filtering", and it is the real danger: `priority` was always null for a date rule, so this lab's rule could not be written there. If you scope, scope by the **names a rule reads**, never by field type.

## What to remember

- A prefilled form fires about one `changed` per field on load (initial validation), and none of them changes the data: gate on a data snapshot.
- Skip the write when the result is the same; a `_setState` costs a render and another `changed`.
- Never scope away a dependency: a rule must run again when any field it reads changes, whatever its type.

## Next

[47 · Groups, dynamic lists and scope](/book/47-groups-dynamic-lists-and-scope): which fields an evaluator sees, and which row a rule belongs to.
