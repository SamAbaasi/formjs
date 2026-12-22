---
id: lesson/64-feeding-host-context-and-re-evaluating
title: "Feeding host context and re-evaluating"
kind: lesson
status: article-differs-source-wins
order: 64
part: 10
minutes: 10
summary: "Some values a rule needs are not in the form: the record's status, its number, who created it. The host page sends them on the form's event bus with record.context.set. Storing them is not enough: the rules must run again. In the source the host called evaluateAll on nine services by hand; in the Field Guide the runtime re-runs on the event itself."
keywords: [host context, record.context.set, record.variables.set, eventBus.fire, FeelContextProvider, re-evaluate, evaluateAll, record_status, host keys, form field wins, RecordHistory, FormLogicsRuntime, inspector, re-import]
sources:
  - type: article
    ref: "A15 Using the Form-JS Event Bus as an Application Communication Layer, Use 3 (passing context from outside the form)"
    note: "source wins (blueprint §8): the host sends the record's general keys flat, not { record_id, record_data }; the FEEL context provider and Latest Binding listen too, not only the auto-fill evaluator; and the boolean evaluators do not re-run on the event"
  - type: article
    ref: "A23 The Full Architecture, Step 4 (External context)"
    note: "source wins: the context is sent before the first import, and again with a manual re-evaluation for a form that already exists"
  - type: source
    ref: "src/pages/(record page)/shared/WorkflowForms/SharedFormComponents.tsx#L850-L893"
    note: "the host builds the general keys, fires the context and variables events, and with reEvaluate calls evaluateAll on nine services"
  - type: source
    ref: "src/pages/(record page)/shared/WorkflowForms/SharedFormComponents.tsx#L894-L923"
    note: "an existing form gets the events plus the re-evaluation; a new form gets them before importSchema (L957), without it"
  - type: source
    ref: "src/formjs/extention/FeelContextProvider.js#L86-L93"
    note: "the source provider only stores the context"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/ReadonlyEvaluator.js#L13-L19"
    note: "Readonly runs on form.init, changed and propertiesPanel.updated, not on the context event"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/LatestBindingEvaluator.js#L49-L62"
    note: "Latest Binding re-runs 20 ms after either host event"
  - type: source
    ref: "src/formjs/feel/context.ts#L125-L137 (Field Guide)"
    note: "host keys only where no field or data key has the name; record and record_info"
  - type: source
    ref: "src/formjs/feel/context.ts#L151-L167 (Field Guide)"
    note: "FeelContextProvider stores the normalised host context"
  - type: source
    ref: "src/formjs/runtime/FormLogicsRuntime.ts#L36-L39 (Field Guide)"
    note: "the runtime runs on changed and on both host events, at priority 100"
  - type: source
    ref: "src/formjs/runtime/recordHistory.ts#L67-L107 (Field Guide)"
    note: "the mock host: publishes on form.init and on load()"
  - type: source
    ref: "src/formjs/logicLab.tsx#L105-L114 (Field Guide)"
    note: "the inspector's Status buttons: load a new record context, then re-import the form with the same status"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L8134-L8183"
    note: "EventBus.fire: listeners run at once, in priority order"
  - type: sample
    ref: "src/samples/lessons/64-host-context.form.json (Field Guide lesson sample)"
related: [article/15-event-bus-communication-layer, article/23-full-architecture, reference/events, reference/feel-context, lesson/27-building-the-context, lesson/34-disabled-vs-read-only]
lab:
  type: inspector
  sample: 64-host-context
steps:
  - title: "Two rules, two sources"
    text: '*Approver note* has the rule `status = "closed"`: `status` is a field of this form. *Closing note* has `record_status = "closed"`: no field has that key, so the value comes from the host. The last field shows it with a Binding: open.'
  - title: "Close it in the form"
    text: 'In the form, set the **Status** field to Closed. *Approver note* becomes read-only. *Closing note* stays editable: the host still says the record is open.'
    check: { kind: state, field: approver_note, property: readonly, equals: true }
  - title: "Close it from the host"
    text: 'Now click **Status: closed** in the bar above the form. That button is the host: it sends a new record context. The rules run again, *Closing note* locks, and the Binding shows closed.'
    check: { kind: state, field: closing_note, property: readonly, equals: true }
  - title: "Reopen from the host"
    text: 'Click **Status: open**. The host sends the context again, and *Closing note* is editable again. No value in the form had to change for the rule to run.'
    check: { kind: state, field: closing_note, property: readonly, equals: false }
---

# Feeding host context and re-evaluating

A form often needs facts it does not ask for: the record's status, its number, its creator, the groups working on it. The page that shows the form (the **host**) knows them. This lesson shows how the host hands them in, and why a rule only sees them after it runs again.

## What you will do

- Compare a rule that reads a form field with one that reads a host key.
- Send a new host context and watch the rules run again.
- See what the source did by hand, and what the Field Guide does instead.

## The host talks through the event bus

Every form has its own `eventBus`. The host fires a custom event on it, and services inside the form listen. The source host builds the record's general keys and fires two events after it creates a form (`src/pages/(record page)/shared/WorkflowForms/SharedFormComponents.tsx#L850-L873`):

```js
const eventBus = form.get('eventBus');
eventBus.fire('record.context.set', { record_status: 'open', creator: 'agent_c', create_time: '2026-01-05T09:00:00Z' });
eventBus.fire('record.variables.set', { variables }); // the process variables, for Latest Binding
```

Why the bus and not a constructor option? The services are created by the injector, before the host has the record, and each form has its own bus, so two forms on one page do not mix their records. `fire` calls every listener at once, in priority order (upstream `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L8134-L8183`).

## Storing is not re-evaluating

In the source, the FEEL context provider listens and **stores** the keys, nothing more (`src/formjs/extention/FeelContextProvider.js#L86-L93`). The rule evaluators do not listen to the event. Readonly, for example, runs on `form.init`, `changed` and an editor event (`src/formjs/extention/FeelRuntimeEvaluator/ReadonlyEvaluator.js#L13-L19`). Only Latest Binding re-runs, 20 ms after either event (`LatestBindingEvaluator.js#L49-L62`).

So the host did the rest by hand. For a form that already existed, it fired both events and then called `evaluateAll()` on nine services by name (`SharedFormComponents.tsx#L874-L892`, `#L896-L898`). A new form got the events before `importSchema` (`#L923`, `#L957`), and the evaluators' runs after the import read the stored keys. The list is a contract nobody checks: a new evaluator that is not added to it keeps its old result when the record changes.

The Field Guide moves that duty into the form. One runtime listens to `changed` **and** to both host events, at priority 100 (`src/formjs/runtime/FormLogicsRuntime.ts#L36-L39`). The context provider listens at the default priority 1000, so it stores the new keys first (`src/formjs/feel/context.ts#L151-L167`); then the runtime runs every value writer and every rule on the new context. The host only fires the event.

```js
// Field Guide: this is all the host does
form.get('eventBus').fire('record.context.set', { context: { record_status: 'closed' } });
```

## A form field wins over a host key

A host key enters the FEEL context only when no field and no data key has the same name (`src/formjs/feel/context.ts#L125-L128`). That is why the sample's form field is called `status` and the host key `record_status`. With a field called `record_status`, the host value would never be seen. The whole host record is also there as `record` and `record_info` (`#L133-L137`), so `record.record_status` works too.

## What the lab does

The lab has no real host. A mock record service plays it: it publishes its record on `form.init` and whenever `load()` is called (`src/formjs/runtime/recordHistory.ts#L67-L107`). The **Status** buttons call `load()` with a new `record_status`, and then re-import the form with the same status in the `status` field (`src/formjs/logicLab.tsx#L105-L114`). That is why both notes are locked after "Status: closed". The step before shows the difference: the form field alone locks only *Approver note*.

The source's host also sends the record id. Record auto-fill uses it as the "current record". See [lesson 27](/book/27-building-the-context) for every host key and the order in which the context is built.

## What to remember

- The host sends facts with `eventBus.fire('record.context.set', …)` on the form's own bus; a field with the same key hides the host value.
- Storing the context does not run any rule. Something must re-evaluate: in the source the host called `evaluateAll()` by hand, in the Field Guide the runtime listens to the event.
- Fire the context before the first import, and again whenever the record changes; never write host facts into the form data.

## Next

[65 · Forms in a workflow: tasks and variables](/book/65-forms-in-a-workflow-tasks-and-variables): where the data of a task form comes from, and where it goes.
