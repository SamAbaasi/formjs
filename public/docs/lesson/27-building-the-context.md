---
id: lesson/27-building-the-context
title: "Building the context"
kind: lesson
status: article-differs-source-wins
order: 27
part: 4
tracks: [feel]
minutes: 10
summary: "Where the names in a rule come from: Form.js gives FEEL only the form data; the Form Logics context adds the host record, typed values and now()/today(), in a fixed order where a form field always wins."
keywords: [FEEL context, buildContext, FeelContextProvider, host context, record, record_info, record.context.set, record_status, now, today, includeSchemaFields, build order, shadowing, LocalExpressionContext]
sources:
  - type: article
    ref: "A4 FEEL context & coercion"
    note: "source wins (blueprint §8): one central provider, not one prepareContext per evaluator; host keys and record/record_info are not in the article"
  - type: source
    ref: "src/formjs/extention/FeelContextProvider.js#L120-L185"
  - type: source
    ref: "src/formjs/extention/FeelContextProvider.js#L86-L118"
  - type: source
    ref: "src/formjs/feel/context.ts#L20-L33 (Field Guide)"
    note: "host keys and aliases (neutral names)"
  - type: source
    ref: "src/formjs/feel/context.ts#L117-L176 (Field Guide)"
    note: "buildFeelContext and the FeelContextProvider service"
  - type: source
    ref: "src/formjs/runtime/FormLogicsRuntime.ts#L46-L68 (Field Guide)"
    note: "one context per run, shared by every boolean rule"
  - type: source
    ref: "src/formjs/runtime/recordHistory.ts#L33-L52 (Field Guide)"
    note: "the mock record the labs use"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L1011-L1020"
    note: "buildExpressionContext: data plus this, parent, i"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L1401-L1415"
    note: "useFilteredFormData: values of hidden fields removed, initial data added"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L6721-L6727"
related: [article/04-feel-context-type-coercion, reference/feel-context, reference/events, reference/evaluator-binding, lesson/26-feel-in-ten-minutes, lesson/28-types-numbers-ids-null-dates]
lab:
  type: feel
  expression: 'record.record_status = "open"'
  context: { priority: "critical", record: { record_status: "open", record_number: "REC-1001" } }
steps:
  - title: "Read a value inside record"
    text: 'The rule reads `record.record_status`. In the context it is `"open"`, so the result is `true`.'
  - title: "Change the host value"
    text: 'In the context, set `record.record_status` to `"closed"`. The result is `false`.'
    check: { kind: feelResult, equals: false }
  - title: "Read the same key at the top level"
    text: 'Type `record_status = "closed"`. The result is `false`: this small context has no top-level `record_status`, so it is `null`.'
  - title: "Copy the host key to the top level"
    text: 'Click **edit as JSON** and add `"record_status": "closed"` at the top level, next to `priority`. This is what the real context does with every host key. The result is `true`.'
    check: { kind: feelResult, equals: true }
  - title: "Let a form field take the name"
    text: 'Set the top-level `record_status` to `null` (its × button). This is a form field called `record_status` that nobody filled in yet: it wins over the host value. The result is `false` again.'
    check: { kind: feelResult, equals: false }
  - title: "Use the safe path"
    text: 'Type `record.record_status = "closed"`. The `record` object still has the host value, so the result is `true`.'
    check: { kind: feelResult, equals: true }
---

# Building the context

A FEEL expression can only read the names it is given. That object of names and values is the **context**. The same rule can be right in one context and wrong in another, so it is worth knowing exactly how the context is built.

## What you will do

- Read a value from the host record, at the top level and inside `record`.
- See a form field hide a host value that has the same name.

## What Form.js gives FEEL

Form.js builds its context from the form itself (upstream `@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L1401-L1415`, `#L6721-L6727`, `#L1011-L1020`):

- the form data without the values of hidden fields, laid over the data the form was opened with. So a hidden field falls back to its imported value, if it had one;
- `this`, `parent` and `i` for rows of a dynamic list.

Nothing else. Values are as Form.js stores them: text, numbers, lists, and dates as text. Form.js knows nothing about the record, case or task the form belongs to.

## What the Form Logics context adds

One service builds the context for every rule: `FeelContextProvider.buildContext` (source `src/formjs/extention/FeelContextProvider.js#L120-L185`, Field Guide `src/formjs/feel/context.ts#L117-L145`). Article 4 shows each evaluator preparing its own context; the source has one central provider, and the Field Guide keeps it.

It fills one object in this order. A later step overwrites an earlier one.

| Step | What is added | Rule |
|---|---|---|
| 0 | every schema key as `null` | only for Binding (`includeSchemaFields`) |
| 1 | host keys | only if **no form field and no data key** has the same name |
| 2 | form data | each value typed by its field (lesson 28) |
| 3 | `record` and `record_info` | the host values, merged with a nested `data.record` object |
| 4 | `now()`, `today()` | last |

The host keys are `record_number`, `record_title`, `record_status`, `record_phases`, `assigned_groups`, `creator`, `creator_main_group`, `create_time` and `sla_status`, plus two second names, `current_phases` and `assignees` (`src/formjs/feel/context.ts#L20-L33`). A missing host key is `null`, never "unknown".

The host sends them with the event `record.context.set` (`src/formjs/feel/context.ts#L155-L158`; source `src/formjs/extention/FeelContextProvider.js#L86-L118`). In the Field Guide a mock record sends it when the form starts, so the labs have a record `REC-1001` whose status is `"open"` (`src/formjs/runtime/recordHistory.ts#L33-L52`).

For the starter form, a rule sees something like this (shortened):

```json
{
  "record_number": "REC-1001",
  "record_status": "open",
  "assigned_groups": ["agent_a", "agent_b"],
  "request_type": "incident",
  "priority": "critical",
  "status": "open",
  "record": { "record_number": "REC-1001", "record_status": "open" }
}
```

`now` and `today` are there too, as functions. In the Studio (Extended mode) the **Context** tab shows the real one for the selected field.

## Three consequences

1. **A form field wins over a host key**, even when the field is empty. A field called `record_status` makes the top-level name mean the field, not the host value. The host value is still at `record.record_status`. So in rules, prefer `record.<key>` for host values.
2. **A field called `now` or `today` is lost**: the helper functions are added last and replace it.
3. **Binding sees every field.** Only Binding asks for step 0, so a field that has no value yet is `null` there, not missing. For FEEL this makes no difference (a missing name is `null` too); in the source it mainly kept the JavaScript fallback from failing.

## One context per run

In the source every evaluator built its own context on its own timer. In the Field Guide one scheduler first lets the value writers (Binding and friends) finish, then builds **one** context and gives it to every boolean rule, in a fixed order (`src/formjs/runtime/FormLogicsRuntime.ts#L46-L68`). All rules of one run see the same values.

## What to remember

- Form.js gives FEEL only the form data; the Form Logics context adds the host record and the helpers.
- A form field with the same name hides a host key at the top level; `record.<key>` always has the host value.
- The context is built in a fixed order, once per run, and shared by all rules.

## Next

[28 · Types: numbers, IDs, null, dates](/book/28-types-numbers-ids-null-dates): what type each value has once it is in the context.
