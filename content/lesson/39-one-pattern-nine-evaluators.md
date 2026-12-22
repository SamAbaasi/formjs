---
id: lesson/39-one-pattern-nine-evaluators
title: "One pattern, nine evaluators"
kind: lesson
status: article-differs-source-wins
order: 39
part: 6
minutes: 11
summary: "The source registers nine evaluators, not five: three write values (Latest Binding, Binding, Record auto-fill) and six keep yes/no states (Hide, Disabled, Read-only, Required, Persistent, Show latest value). In the source each ran on its own timer; in the Field Guide one scheduler runs the writers first, then every rule on one context, Hide before Required."
keywords: [evaluators, nine evaluators, evaluations.ts, value writers, boolean rules, Binding, Latest Binding, Record auto-fill, Hide, Disabled, Readonly, Required, Persistent, Show latest value, FormLogicsRuntime, scheduler, run order, setTimeout, formDataProvider, FieldLock, module list]
sources:
  - type: article
    ref: "A8 Five evaluators, one pattern"
    note: "source wins (blueprint §8): nine evaluators plus a context provider and a data provider"
  - type: article
    ref: "A23 The full architecture"
    note: "source wins: the article lists seven; Read-only, Latest Binding, Show latest value, FieldLock and the context provider are missing"
  - type: source
    ref: "src/formjs/extention/evaluations.ts#L15-L41"
    note: "11 services: the FEEL context provider, nine evaluators, a data provider"
  - type: source
    ref: "src/formjs/index.ts#L56-L74"
    note: "the viewer module list: date/time and grid validation separate, FieldLock last"
  - type: source
    ref: "src/formjs/extention/FormDataProvider.js#L4-L15"
    note: "a data provider that only notifies subscribers"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L21-L34"
    note: "form.init + 50 ms, changed + 10 ms"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/LatestBindingEvaluator.js#L40-L68"
    note: "form.init + 60 ms, import.done + 80 ms, host events + 20 ms, changed + 10 ms"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/HideEvaluator.js#L30-L48"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L56-L64"
    note: "changed + 50 ms"
  - type: source
    ref: "src/formjs/runtime/index.ts#L23-L60 (Field Guide)"
    note: "the Form Logics module and FieldLock"
  - type: source
    ref: "src/formjs/runtime/FormLogicsRuntime.ts#L26-L68 (Field Guide)"
    note: "writers, one context, the rules in order, date validation; repeated until the data settles"
  - type: source
    ref: "src/formjs/runtime/ruleEvaluators.ts#L140-L146 (Field Guide)"
    note: "Required skips a field the Hide rule hides"
  - type: source
    ref: "src/formjs/runtime/bindingEvaluators.ts#L57-L99 (Field Guide)"
    note: "Binding writes through formAccess.setData"
  - type: sample
    ref: "src/samples/lessons/39-nine-evaluators.form.json (Field Guide lesson sample)"
related: [article/08-five-evaluators-one-pattern, article/23-full-architecture, reference/evaluator-binding, reference/evaluator-latest-binding, reference/evaluator-record-autofill, reference/evaluator-hide, reference/evaluator-persistent, reference/evaluator-show-latest-value, reference/modules-and-di, lesson/38-anatomy-of-an-evaluator, lesson/40-fieldlock-form-static-and-rule-locks]
lab:
  type: inspector
  sample: 39-nine-evaluators
steps:
  - title: "A value that came from history"
    text: '*Last fix on this record* was filled when the form opened. Its Latest Binding `=resolution` found the value in the record history: Latest Binding is a value writer. The table shows three of the yes/no evaluators: Read-only, Disabled and Required.'
  - title: "Binding writes a value"
    text: 'Type **4** in *Crew size*. *Crew hours* has the Binding `=crew_size * 8`, so it becomes 32.'
    check: { kind: data, field: crew_hours, equals: 32 }
  - title: "A rule reads the written value"
    text: '*Supervisor* is now required. Its rule `=crew_hours > 24` read the value Binding wrote in the same run.'
    check: { kind: state, field: supervisor, property: required, equals: true }
  - title: "Hide decides before Required"
    text: '*Parts used* has `requiredExpression: "=crew_size > 2"`, true now, but its row says optional: it is hidden by `visit_type != "repair"`. Choose **Repair**: the field shows and is required.'
    check: { kind: state, field: parts_used, property: required, equals: true }
  - title: "Rules with nothing on screen"
    text: 'Persistent and Show latest value keep states too, but nothing on screen changes: the host reads them, at submit and at load (lesson 43).'
---

# One pattern, nine evaluators

Article 8 shows five evaluators and article 23 lists seven. The source registers nine, next to a FEEL context provider and a data provider (`src/formjs/extention/evaluations.ts#L15-L41`). This lesson puts all nine in one table, sorts them into two kinds and shows why the order they run in matters.

## What you will do

- See which evaluators write values and which only keep a state.
- Watch a rule read a value another evaluator wrote in the same run.
- See Hide decide before Required.

## The nine

| Evaluator | Schema key | Kind | Who applies the result |
|---|---|---|---|
| Latest Binding | `latestBindingExpression` | writes a value | form data (lesson 42) |
| Binding | `feelExpression` | writes a value | form data (lesson 36) |
| Record auto-fill | `recordAutoFill` | writes a value | form data or a field's options (lesson 55) |
| Hide | `conditional.hide` | yes/no | FieldLock hides the field (lesson 35) |
| Disabled | `disabled`, `disabledExpression` | yes/no | FieldLock (lesson 34) |
| Read-only | `readonly`, `readonlyExpression` | yes/no | FieldLock (lesson 40) |
| Required | `validate.required`, `requiredExpression` | yes/no | the runtime schema copy (lesson 41) |
| Persistent | `persistent`, `persistentExpression` | yes/no | the host, at submit (lesson 43) |
| Show latest value | `showLatestValue`, `showLatestValueExpression` | yes/no | the host, when it loads the form (lesson 43) |

Around them, the source had the FEEL context provider (lesson 27) and a data provider that only told subscribers about `changed` and had none (`src/formjs/extention/FormDataProvider.js#L4-L15`). Date/time validation, grid validation and FieldLock were separate modules in the viewer's list, FieldLock last (`src/formjs/index.ts#L56-L74`).

The Field Guide module has the nine plus `formAccess` (the one place that touches private Form.js API), `feelContextProvider`, `recordHistory` (a mock host), date/time validation and `formLogics`, the scheduler. FieldLock is its own module, loaded last (`src/formjs/runtime/index.ts#L23-L60`). The data provider is gone.

## Two kinds

A **value writer** changes the form data, through `formAccess.setData` (`src/formjs/runtime/bindingEvaluators.ts#L91-L98`). That fires `changed` again, so a write starts another round. A **yes/no rule** only changes its own states and fires `<property>.states.changed`. The six rules share one base class (lesson 38); the writers each have their own code, because what they write differs.

## The order

In the source, each evaluator subscribed to `changed` with its own timer: 10 ms for most of them (`src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L21-L34`, `HideEvaluator.js#L30-L48`), 50 ms for Required (`RequiredEvaluator.js#L56-L64`), and Latest Binding also ran 60 ms after `form.init` and 80 ms after `import.done` (`LatestBindingEvaluator.js#L40-L68`). The order came from timers. Every write by Binding started a new round of timers for all of them.

The Field Guide has one scheduler (`src/formjs/runtime/FormLogicsRuntime.ts#L26-L68`):

```text
1. value writers:  Latest Binding, Binding, Record auto-fill
2. one FEEL context, from the data the writers left
3. yes/no rules:   Hide, Disabled, Read-only, Required, Persistent, Show latest value
4. date/time validation
   (again while a write asked for another round, at most 6 times)
```

Two things follow, and the lab shows both:

- **A rule sees the value written in the same run.** *Supervisor* is required when `crew_hours > 24`, and `crew_hours` is computed by Binding. The rule never sees an old value.
- **Hide comes before Required.** Required asks Hide first and does not require a field that a rule hides (`src/formjs/runtime/ruleEvaluators.ts#L140-L146`), so a field the user cannot see never blocks the submit. In the source, the two did not know each other.

## What to remember

- Nine evaluators: three write values, six keep yes/no states, and other parts apply those states.
- The source ran each evaluator on its own timer; the Field Guide runs them in a fixed order from one scheduler.
- Writers first, then one context for every rule; Hide before Required.

## Next

[40 · FieldLock: form, static and rule locks](/book/40-fieldlock-form-static-and-rule-locks): the part that turns a lock state into a field the user cannot change.
