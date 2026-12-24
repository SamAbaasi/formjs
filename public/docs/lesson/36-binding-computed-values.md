---
id: lesson/36-binding-computed-values
title: "Binding: computed values"
kind: lesson
status: article-differs-source-wins
order: 36
part: 5
tracks: [fx]
minutes: 12
summary: "Binding (feelExpression) makes a normal, visible field a computed one: on every run its FEEL result is written into the field. Compare it with the Form.js expression field, see null clear the field and a failure write nothing, and learn why the user cannot keep their own text in a bound field."
keywords: [binding, feelExpression, computed value, BindingEvaluator, expression field, computeOn, Target value, includeSchemaFields, null clears, Latest Binding, value writers, run order, toFormValue, JavaScript fallback, new Function, incident-work-step]
sources:
  - type: article
    ref: "A8 Five evaluators, one pattern"
    note: "source wins (blueprint §8): 11 services, not 5; the source Binding also skips fields with a Latest Binding and ran JavaScript-looking text with new Function"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L136-L178"
    note: "the field loop: Latest Binding skip, failure (undefined) writes nothing"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L526-L569"
    note: "FEEL first; text that looks like a JavaScript function skips FEEL"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L607-L617"
    note: "evaluateJavaScript with new Function"
  - type: source
    ref: "src/formjs/extention/BindingEntry/BindingEntry.js#L1-L51"
  - type: source
    ref: "src/formjs/runtime/bindingEvaluators.ts#L27-L94 (Field Guide)"
    note: "toFormValue and BindingEvaluator"
  - type: source
    ref: "src/formjs/runtime/FormLogicsRuntime.ts#L26-L68 (Field Guide)"
    note: "value writers first, then one context for the boolean rules"
  - type: source
    ref: "src/formjs/editor/fxProperties.ts#L59-L66 (Field Guide)"
    note: "Binding is a FEEL-only entry on input fields"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L5301-L5347"
    note: "the Form.js expression field: computeOn change or presubmit, no UI"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L11987-L12038"
    note: "Target value and Compute on entries"
  - type: sample
    ref: "sample/incident-work-step"
related: [article/08-five-evaluators-one-pattern, reference/evaluator-binding, reference/feel-context, reference/schema-keys, sample/incident-work-step, lesson/27-building-the-context, lesson/28-types-numbers-ids-null-dates, lesson/35-hide-native-vs-custom-rule]
lab:
  type: studio
  sample: incident-work-step
  mode: extended
  select: last_restored_at
steps:
  - title: "Look at the Form.js way first"
    text: '*last_restored_at* is an **expression field**, a Form.js type. In General, **Target value** holds its FEEL and **Compute on** says when it runs. It has no input on screen.'
  - title: "Pick a visible field"
    text: 'Select *update_note*, the "Update note" text area. Users can see and edit it.'
    check: { kind: selected, field: update_note }
  - title: "Add a Binding"
    text: 'In **Form Logics**, type `"Work status: " + work_status` in **Binding**. Binding is FEEL only, so there is no switch.'
    check: { kind: schema, field: update_note, path: feelExpression, present: true }
  - title: "Null clears the field"
    text: 'In the preview, no work status is chosen yet. `"Work status: " + null` is `null`, and Binding writes `null`: the note is empty.'
  - title: "Choose a status"
    text: 'Set **Work status** to Verifying. The note becomes "Work status: verify". Binding uses the option value, not the label.'
    check: { kind: data, field: update_note, equals: "Work status: verify" }
  - title: "Try to type your own text"
    text: 'Type something in the note. As soon as the form changes, Binding writes its result again. A bound field is computed, not a default.'
  - title: "Remove the Binding"
    text: 'Clear the **Binding** box. The key is removed, and the note keeps its last value, now editable again.'
    check: { kind: schema, field: update_note, path: feelExpression, absent: true }
---

# Binding: computed values

A computed value is a value the form works out from other answers: a full name, a total, a duration. Form.js has one way to do this; Form Logics adds a second. This lesson puts them side by side and shows the rules Binding follows.

## What you will do

- Look at a Form.js expression field.
- Bind a visible text area to a FEEL expression.
- See what happens with `null`, and when the user types.

## Two ways to compute a value

| | Form.js expression field | Form Logics Binding |
|---|---|---|
| schema | `type: "expression"`, `expression`, `computeOn` | `feelExpression` on an input field |
| on screen | nothing (upstream `@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L5301-L5347`) | a normal field the user sees |
| runs | on `change` or only at `presubmit` | on every Form Logics run |
| context | form data | the full Form Logics context |
| runs in plain Form.js | yes | no |

The sample uses both. `last_restored_at` and `outage_minutes` are expression fields: hidden helpers whose values other rules and the text read. Use an expression field when the value only feeds the data. Use Binding when the user must **see** the computed value in a field, for example a read-only total.

## The rules of Binding

The Field Guide keeps the source rules (`src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L136-L178`; `src/formjs/runtime/bindingEvaluators.ts#L54-L94`):

- **The result is the value.** It is written whenever it differs from the field's value. What the user types is replaced on the next run. Make a bound field read-only, or users will think the form is broken.
- **`null` clears the field.** `if … then … else null` empties it on purpose.
- **A failure writes nothing.** An error leaves the field as it was, so a broken rule does not loop or wipe data.
- **A list keeps only its options.** A select or radio takes out a value that is not one of its options. After three tries the rule leaves it empty until something else changes (`src/formjs/runtime/refusedValues.ts`).
- **Latest Binding owns the field.** When a field has both, Binding skips it (`#L77`).
- **Every field name exists.** The context starts with each schema key as `null` (`includeSchemaFields`, `#L59-L61`), then fills in the real values (lesson 27).
- **Dates go back in Form.js formats.** A FEEL date-time result is written as `"2026-01-05T18:00"` or the field's format, not as an object (`toFormValue`, `#L27-L32`; lesson 28).

## Where Binding runs

Binding is a **value writer**. One scheduler runs the value writers first (Latest Binding, Binding, record auto-fill), then builds one context and runs the boolean rules on it (`src/formjs/runtime/FormLogicsRuntime.ts#L26-L68`). So a hide or required rule always sees the bound values of the same run. When a writer changes the data, Form.js fires `changed` again; the scheduler runs once more and stops when nothing changes.

The source let each evaluator start on its own timer after `changed`. Article 8 shows five evaluators; the source registered nine evaluators plus a context provider and a data provider.

## FEEL only

The source ran FEEL first, but text that started like a JavaScript function, such as `(() => { … })()`, skipped FEEL and ran with `new Function` (`src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L526-L569`, `#L607-L617`). Some real forms computed durations that way. In the Field Guide such text is a FEEL error, so it writes nothing. Write it in FEEL instead:

```feel
string(date and time(resolved_at) - date and time(incident_started_at))
```

## What to remember

- Binding (`feelExpression`) makes a visible field computed; the Form.js expression field computes a value with no UI.
- The FEEL result is written on every run: `null` clears, a failure writes nothing, user input does not survive.
- Value writers run first, so all boolean rules of a run see the bound values; expressions are FEEL only.

## Next

You finished the "Add an fx property" track. If you skipped "FEEL at runtime", start it now: [26 · FEEL in ten minutes](/book/26-feel-in-ten-minutes).
