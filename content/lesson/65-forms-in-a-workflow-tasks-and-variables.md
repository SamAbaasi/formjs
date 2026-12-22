---
id: lesson/65-forms-in-a-workflow-tasks-and-variables
title: "Forms in a workflow: tasks and variables"
kind: lesson
status: article-differs-source-wins
order: 65
part: 10
minutes: 12
summary: "In a process engine, a form belongs to a user task. The host opens it with the task's variables as data, and a valid submit completes the task with the values as variables. A field key is a variable name. Hidden and disabled fields are not submitted, and the host decides what an unsent value means for the engine."
keywords: [workflow, process engine, user task, form key, process variables, typed variables, importSchema, submit, complete task, variable names, field key, hidden fields, disabled, persistent, readOnly, completed step, Camunda, bpmn-io, gateway]
sources:
  - type: source
    ref: "src/pages/(record page)/shared/WorkflowForms/SharedFormComponents.tsx#L909-L957"
    note: "the host: parse the schema, take submitted or task variables, convert them, open completed steps read-only, importSchema"
  - type: source
    ref: "src/utils/formData.ts#L135-L263"
    note: "typed engine variables to form data: string, boolean, integer, double, date, json, object"
  - type: source
    ref: "src/utils/formData.ts#L125-L132"
    note: "arrays go back to the engine as a JSON-serialised list object"
  - type: source
    ref: "src/pages/(record page)/shared/WorkflowForms/SharedFormComponents.tsx#L1529-L1607"
    note: "submit: validate, upload files, restore and filter the values, then complete the task"
  - type: source
    ref: "src/pages/(record page)/shared/WorkflowForms/SharedFormComponents.tsx#L1275-L1318"
    note: "what to send for each field: live, last committed, empty or omitted"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9868-L9897"
    note: "importSchema(schema, data): the data is cloned and initialised per field"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9904-L9922"
    note: "submit(): throws on a read-only form, returns { data, errors, files }"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L2244-L2259"
    note: "a hidden field has no field instance"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9511-L9530"
    note: "syncInstance removes the instance of a hidden field"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9978-L10006"
    note: "validate() walks the keyed instances and skips disabled fields"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10176-L10196"
    note: "_getSubmitData() walks the same instances: no hidden, no disabled, no keys without a field"
  - type: article
    ref: "A23 The Full Architecture, Step 8 (File upload and submission)"
    note: "source wins: files are uploaded before the task is completed, not after"
  - type: sample
    ref: "src/samples/lessons/65-task-form.form.json (Field Guide lesson sample)"
related: [article/23-full-architecture, reference/schema-keys, reference/evaluator-persistent, reference/validation, issue/values-missing-at-submit, issue/read-only-form-still-changes, lesson/64-feeding-host-context-and-re-evaluating]
lab:
  type: studio
  sample: 65-task-form
  mode: standard
steps:
  - title: "The variables are the data"
    text: 'The lab opened the form the way a host does: `importSchema(schema, variables)`. *Visit*, *Site* and *Estimated cost* come from the task. The variable `requested_by` has no field: it stays in the data and is not shown.'
  - title: "Submit too early"
    text: 'Click **Submit**. *Decision* is required, so `submit()` returns an error and the host does not complete the task.'
    check: { kind: submitErrors, includes: decision }
  - title: "Reject the visit"
    text: 'In the preview, choose **Reject**. *Reason for the rejection* appears: its hide condition is `decision != "reject"`.'
    check: { kind: data, field: decision, equals: reject }
  - title: "Submit again"
    text: 'Click **Submit**. Now the reason is required too. It was not checked before, because a hidden field is not validated.'
    check: { kind: submitErrors, includes: rejection_reason }
  - title: "Complete the task"
    text: 'Type a reason. The red message goes away as you type: Form.js validates a field on every change. Click **Submit** again: no errors, and the host would now complete the task with `decision` and `rejection_reason` as variables.'
    check: { kind: submitErrors, excludes: rejection_reason }
---

# Forms in a workflow: tasks and variables

In a process engine such as Camunda (built on bpmn-io), a form is not a page of its own. It belongs to a **user task**: a step in a BPMN process that waits for a person. This lesson follows the data of one task form, from the engine into the form and back.

## What you will do

- Open a task form with the task's variables as its data.
- Submit it with errors, then without.
- See which values reach the engine, and what the host does with the rest.

## The round trip

```text
engine: user task waits ── variables ──▶ host: importSchema(schema, data)
                                           user edits, clicks Submit
engine: task completed ◀── variables ── host: submit() → { data, errors }
```

1. The task names its form (a form key or a linked form). The host loads that schema and the task's **variables**.
2. Engine variables are typed. The host turns them into plain form values first: a string stays a string, booleans and numbers are parsed, a date becomes `YYYY-MM-DD`, JSON and list objects are parsed (`src/utils/formData.ts#L135-L263`). Arrays go back the other way as a JSON list object (`#L125-L132`).
3. The host calls `importSchema(schema, data)`. A step that is already completed or skipped is opened read-only (`src/pages/(record page)/shared/WorkflowForms/SharedFormComponents.tsx#L909-L957`).
4. On Submit, Form.js returns `{ data, errors, files }`; a read-only form throws instead (upstream `@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9904-L9922`). With no errors, the host completes the task and sends the values as variables (`SharedFormComponents.tsx#L1529-L1607`).

## A key is a variable name

The field **key** is the contract between the form and the process. `decision` in this form is the variable the gateway after the task reads. Rename the key in the editor and the form still works, but the gateway reads a variable that is never set. Treat keys like an API: agree on them with the process designer, and do not rename them in a live process.

A variable without a field is kept in the form's data, because `importSchema` clones the data you pass (upstream `#L9868-L9882`). It is not sent back: `submit().data` only has values of keyed fields (`#L10176-L10196`). The engine keeps the variable anyway, so nothing is lost.

## What Form.js leaves out

A field whose hide condition is true has **no field instance** (upstream `#L2244-L2259`, `#L9511-L9530`). Validation and the submit data both walk the instances, and both also skip a disabled field (`#L9978-L10006`, `#L10176-L10196`). So:

| Field | Validated | In `submit().data` |
|---|---|---|
| visible, editable | yes | yes |
| read-only | yes | yes |
| disabled | no | no |
| hidden | no | no |

That is what you saw in the lab: the required reason was ignored while it was hidden.

## What a missing value means to the engine

"Not sent" is ambiguous for a process. The engine keeps the old value of a variable that is not in the completion. Sometimes that is right, sometimes the old value must be cleared. The source host decides per field before it completes the task (`SharedFormComponents.tsx#L1275-L1318`):

- visible: the live value;
- disabled, not persistent: omitted, so the engine keeps its value;
- hidden, persistent: the last committed value, from the variable history;
- hidden, not persistent: a typed empty value (`""`, `[]` or `null`), which clears the variable.

The persistent flag is the Form Logics key of lesson 43. Files are uploaded before the task is completed, so a failed upload leaves the step open (`#L1552-L1579`). Article 23 says the opposite; the source wins.

## What to remember

- The task's variables are the form's data, and a field key is a variable name: keep keys stable.
- Hidden and disabled fields are neither validated nor submitted; a variable with no field is kept in the data but not sent.
- Decide in the host what an unsent value means for the engine: keep the old value, resend it, or clear it.

## Next

[66 · Debugging with the event trace](/book/66-debugging-with-the-event-trace): what to look at when a rule does not run, or runs too often.
