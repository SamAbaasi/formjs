---
id: lesson/06-lifecycle-events
title: "Lifecycle events"
kind: lesson
status: article-differs-source-wins
order: 6
part: 1
minutes: 10
summary: "A viewer fires form.init inside its constructor, changed then import.done on every import, field.updated then changed on every value, presubmit, changed and submit on submit, reset then changed on reset, and form.destroy on destroy. changed carries the whole state and fires for everything; form.init reaches only services built at start-up."
keywords: [events, lifecycle, eventBus, form.init, import.done, changed, field.updated, presubmit, submit, reset, form.clear, form.destroy, diagram.destroy, attach, priority, debounce, form.rendered, formLogics.evaluated, listener, on, off, Events tab]
sources:
  - type: article
    ref: "A15 The event bus"
    note: "source wins (blueprint §8): event names are string literals in each file, not a shared registry; the article's list misses import.done and readonly.states.changed; the *.states.changed events have listeners (FieldLock)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9797-L9838"
    note: "the constructor builds the injector, then fires form.init, then attaches"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9584-L9633"
    note: "the Renderer renders on form.init; the app draws nothing until a schema is in the state"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9839-L9858"
    note: "clear(): diagram.clear, form.clear; destroy(): form.destroy, diagram.destroy"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9868-L9897"
    note: "importSchema: clear, _setState (changed), then import.done, also on error"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9904-L9929"
    note: "submit: presubmit, validate (changed), submit; reset: reset, then changed"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10109-L10139"
    note: "_update: field.updated with { field, indexes, fieldInstance, value }, then changed"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10151-L10157"
    note: "_setState fires changed with the whole state"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L1466-L1498"
    note: "useFlushDebounce: text, text area and number report a value 300 ms after the last key (config.debounce), or on blur"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L8228-L8255"
    note: "eventBus.on(events, priority = 1000, callback): one event or a list"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L8457-L8483"
    note: "a listener that returns a value stops the rest; false also prevents the default; a thrown error is logged and re-thrown"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L8177-L8186"
    note: "the event bus drops all listeners on diagram.destroy, at the lowest priority"
  - type: source
    ref: "src/formjs/index.ts#L106-L126"
    note: "the production CustomForm fires form.rendered after importSchema resolves"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L31-L51"
    note: "a production evaluator: form.init + setTimeout(50), changed + setTimeout(10), propertiesPanel.updated (never fired in a viewer)"
  - type: source
    ref: "src/formjs/runtime/FormLogicsRuntime.ts#L36-L39 (Field Guide)"
    note: "the Field Guide listens to changed at priority 100 and to the two host events"
  - type: source
    ref: "src/formjs/runtime/FormLogicsRuntime.ts#L66-L67 (Field Guide)"
    note: "formLogics.evaluated after each run"
  - type: source
    ref: "src/lab/FormLab.ts#L27-L28 (Field Guide)"
    note: "the events the Studio's Events tab logs"
  - type: source
    ref: "src/lab/FormLab.ts#L53-L67 (Field Guide)"
    note: "the lab logs the viewer from a module (`__init__`), so form.init is logged too"
  - type: sample
    ref: "src/samples/lessons/02-visit-report.form.json (Field Guide lesson sample)"
related: [article/15-event-bus-communication-layer, reference/events, issue/listener-never-runs, issue/changed-setstate-loop, lesson/02-embed-a-form-import-data-submit, lesson/04-modules-and-dependency-injection, lesson/07-anatomy-of-a-field-config]
lab:
  type: studio
  sample: 02-visit-report
  mode: standard
steps:
  - title: "Start-up"
    text: 'The lab created the viewer: `form.init` fired inside `new Form()`, before any schema. Then `importSchema` fired `changed` with the first state, and `import.done`.'
  - title: "Change a value"
    text: 'In the preview, replace *Site* with `South gate`. When you stop typing, the field reports the value: `field.updated`, then `changed`.'
    check: { kind: data, field: site, equals: "South gate" }
  - title: "Submit"
    text: 'Click **Submit**. Form.js fires `presubmit`, then `changed` (the errors are now in the state), then `submit` with `{ data, errors, files }`.'
    check: { kind: submitErrors, includes: outcome }
  - title: "Reset"
    text: 'Click **Reset values**: `reset`, then `changed`. *Site* is "North yard" again, the value of the last import.'
    check: { kind: data, field: site, equals: "North yard" }
  - title: "Change the schema"
    text: 'In the **Field** list, pick *Notes* and set its **Field label** to `Visit notes`. The editor fires its own `changed`, and the lab imports the new schema into the viewer: `form.clear`, `changed`, `import.done`, all over again.'
    check: { kind: schema, field: notes, path: label, equals: "Visit notes" }
  - title: "Watch them in a log"
    text: 'Click **Open in Studio**, then the **Events** tab, and repeat a few steps. The tab logs the viewer''s `import.done`, `changed` and `submit`, and the editor''s selection and panel events. Its first viewer line is `form.init`: the Studio listens from a module, which the injector creates inside `new Form()`, in time.'
---

# Lifecycle events

A form talks through its **event bus**. Form.js fires an event at every step of a form's life, and every extension in this book listens to some of them. Pick the wrong one and your code runs too early, too often, or never. This lesson lists them in the order they fire.

## What you will do

- Change a value, submit and reset, and name the events each step fires.
- Re-import a schema from the editor.
- Find out why one event never reaches a listener added from outside.

## From `new Form()` to `destroy()`

| Step | Events, in order | Payload | Ref (viewer) |
|---|---|---|---|
| `new Form()` | `form.init`, then `attach` if you gave a container | none | `#L9797-L9838` |
| `importSchema()` | `diagram.clear`, `form.clear`, `changed`, `import.done` | the state; `{ warnings }` or `{ error, warnings }` | `#L9839-L9845`, `#L9868-L9897` |
| a value changes | `field.updated`, `changed` | `{ field, value, fieldInstance, indexes }`; the state | `#L10109-L10139` |
| `submit()` | `presubmit`, `changed`, `submit` | `{ data, errors, files }` | `#L9904-L9922` |
| a click on a button with `action: 'signal'` (new in 2.3.0) | `signal` | `{ name, data, path }` | `#L9936-L9973` |
| `reset()` | `reset`, `changed` | the state | `#L9923-L9929` |
| `destroy()` | `form.destroy`, `diagram.destroy` | none | `#L9851-L9858` |

All refs are upstream `@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js`. Three rows hold surprises.

**`form.init` comes first, and early.** It fires inside the constructor, right after the injector is built (`#L9834`). There is no schema yet: the renderer draws nothing until a schema is in the state (`#L9584-L9633`). Only services built at start-up, from a module's `__init__` (lesson 4), are listening by then. A `form.on('form.init', …)` after `new Form()` never runs. That is why the Studio's **Events** tab never lists it: the lab subscribes after the constructor has returned (`src/lab/FormLab.ts#L53-L67`). For "the form is ready", listen to `import.done`.

**`changed` is for everything.** `_setState` fires it for every state change: import, each value, validation, submit, reset, `setProperty` (`#L10151-L10157`). It carries the whole state, `{ data, errors, properties, schema, initialData }`, with no field. To know which field changed, listen to `field.updated`. On an import, `changed` comes **before** `import.done`.

**Typing is debounced.** A text field, text area or number reports its value 300 ms after the last key, or when it loses focus (`#L1466-L1498`). `config.debounce` changes the delay: `new Form({ debounce: false })`.

## Listening

```js
form.on('field.updated', ({ field, value }) => console.log(field.key, value));
form.on('changed', 500, ({ data }) => preview(data));   // priority 500: after the default 1000
form.off('changed', handler);
```

`on` takes one event or a list, and an optional priority: higher runs first, the default is 1000 (`#L8228-L8255`). A listener that **returns** a value stops the listeners after it, and `false` also marks the event as prevented. A listener that throws is logged and the error is re-thrown, unless an `error` listener returns `false` (`#L8457-L8483`). So return nothing unless you mean it.

A `changed` listener that writes the state fires `changed` again. Without a guard it never stops: see [the loop issue](/issues/changed-setstate-loop).

To see `form.init` yourself, listen from a module:

```js
const EventLog = {
  __init__: ['eventLog'],
  eventLog: ['type', class {
    static $inject = ['eventBus'];
    constructor(eventBus) {
      eventBus.on(['form.init', 'import.done', 'field.updated', 'presubmit', 'submit', 'reset'],
        (event) => console.log(event.type));
    }
  }]
};

new Form({ container, additionalModules: [EventLog] });   // logs form.init
```

On `destroy()`, the event bus drops every listener (`#L8177-L8186`). Listeners you add elsewhere, such as on `document`, are yours to remove.

## Events an extension adds

The production `CustomForm` fires `form.rendered` after `importSchema` resolves (`src/formjs/index.ts#L106-L126`). Its evaluators start with timers instead: `form.init` plus 50 ms, `changed` plus 10 ms (`src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L31-L51`). The same file also listens to `propertiesPanel.updated`, an editor event that never fires in a viewer. Article 15 says the project's event names live in one shared registry; they are string literals in each file, and the article's list misses `import.done` and `readonly.states.changed`. The full list is in [the events reference](/docs/reference/events).

The Field Guide uses no start-up timers. One scheduler listens to `changed` at priority 100, after Form.js's own listeners (`src/formjs/runtime/FormLogicsRuntime.ts#L36-L39`), and fires `formLogics.evaluated` when its run is done (`#L66-L67`).

## What to remember

- `form.init` fires inside the constructor, before the schema: only `__init__` services hear it. Use `import.done` for "ready".
- `changed` fires for every state change and has no field; `field.updated` tells you which field.
- Every import fires `changed` before `import.done`; text values arrive after a 300 ms pause.

## Next

[7 · Anatomy of a field config](/book/07-anatomy-of-a-field-config): Part 2 starts, and you build your own field.
