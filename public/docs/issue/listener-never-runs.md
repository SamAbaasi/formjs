---
id: issue/listener-never-runs
title: "An event listener never runs"
kind: issue
status: verified-against-source
order: 9
area: Event bus
symptom: "A field that should react to another field never updates: this._eventBus is undefined inside the renderer, or the listener waits for an event form-js never fires, such as form.rendered."
seen: "9 fix commits in one project over 3 months · 3 GitHub threads on events and their typings, none on this exact bug · 1 forum thread known only from a search excerpt"
summary: "The event bus is a service: get it with form.get('eventBus'), $inject or FormContext, never through this in a function component. And listen only to events that injector fires: form.init comes before the schema, import.done after it, form.rendered never, and panel events only in the editor."
keywords: [eventBus, "form.get('eventBus')", this._eventBus, undefined, FormContext, getService, useContext, changed, import.done, form.init, form.rendered, propertiesPanel.updated, formField.blur, formField.focus, formField.search, signal, custom event, priority, setTimeout, listener not called]
sources:
  - type: community
    ref: "Add events to form fields (forum.bpmn.io, about 2023)"
    url: "https://forum.bpmn.io/t/add-events-to-form-fields/9969"
    note: "unverified: read from a search excerpt only; secondary source, no claim on this page rests on it"
  - type: community
    ref: "Request for custom events from form fields (bpmn-io/form-js#8, 2021 to 2022, open)"
    url: "https://github.com/bpmn-io/form-js/issues/8"
  - type: community
    ref: "A button that emits an event (bpmn-io/form-js#1552, 2026, closed)"
    url: "https://github.com/bpmn-io/form-js/issues/1552"
    note: "closed by the signal button, listed in the form-js 2.3.0 CHANGELOG; not in 1.21.2"
  - type: community
    ref: "Form#on typings required a priority argument (bpmn-io/form-js#159, 2021, fixed 2022)"
    url: "https://github.com/bpmn-io/form-js/issues/159"
  - type: history
    ref: "Project history: 5 fix commits, 2025-10 to 2025-12"
    note: "wrappers registered as function components used this._eventBus, which was undefined, so they never subscribed; one class-level changed listener now hands the data to every mounted field"
  - type: history
    ref: "Project history: 4 fix commits, 2025-10 to 2026-01"
    note: "rules listened to form.rendered, which nothing fired for three months, and to editor-only events in the viewer; each rule also started with a 50 to 100 ms timer after form.init"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9834, #L9868-L9897, #L10156 (form.init fires in the constructor; importSchema sets state, then fires import.done; _setState fires changed)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L2292-L2306, #L4395, #L8228-L8237 (formField.blur, formField.focus and formField.search; on() takes an optional priority)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L6310-L6312 (propertiesPanel.updated is fired by the editor's panel)"
  - type: source
    ref: "src/formjs/fields/core.ts#L44-L56 (useFormData) (Field Guide)"
related: [reference/events, article/15-event-bus-communication-layer, issue/changed-setstate-loop, issue/no-provider-in-editor]
---

# An event listener never runs

## What you see

- A dependent field never reacts to its parent field, often only when it started hidden.
- A rule applies only after the first change, not when the form opens. Someone adds a loading screen or a `setTimeout` to hide the gap.
- A listener for `propertiesPanel.updated` or a drag event never fires in the viewer.

## Why it happens

**No bus at all.** A field renderer registered with `formFields.register(type, Component)` is a function component. Inside it, `this` is not your module, so `this._eventBus.on('changed', …)` either throws or never subscribes. In one production project, dependent dropdowns did nothing for weeks because of this. Five commits later, one class-level `changed` listener handed the data to every mounted field.

**An event nobody fires.** In 2.3.0 the viewer fires, among others:

- `form.init` in the constructor, before any schema is imported;
- `import.done` after `importSchema` has set the state;
- `changed` after every state change;
- `formField.focus`, `formField.blur` and `formField.search` from fields;
- `signal` when the user clicks a button with `action: 'signal'` (new in 2.3.0).

It never fires `form.rendered`. In the same project, rules listened to `form.rendered` for three months before anything fired it. Panel and drag events come only from the editor's injector, so a viewer listener for them waits forever. Every rule also started with a 50 to 100 ms timer after `form.init`, as a guess at when the state would be ready.

## The fix

Get the bus from the injector, at the right level:

```js
// 1. From outside
const eventBus = form.get('eventBus');
eventBus.on('import.done', () => { applyRules(form._getState()); });   // the schema is there now

// 2. In a module: inject it
class MyRules {
  constructor(eventBus) {
    eventBus.on('changed', ({ data }) => { this.update(data); });   // priority is optional
  }
}
MyRules.$inject = ['eventBus'];

// 3. In a renderer: read it from FormContext, and unsubscribe on unmount
function useFormData() {
  const { getService } = useContext(FormContext);
  const eventBus = getService('eventBus');
  const [data, setData] = useState(() => getService('form')._getState().data);
  useEffect(() => {
    const onChanged = (e) => setData(e.data);
    eventBus.on('changed', onChanged);
    return () => eventBus.off('changed', onChanged);
  }, [eventBus]);
  return data;
}
```

Keep the braces in the first two listeners. When a listener returns a value, the event bus stops the event, and the listeners after it never run. In our test on 2.3.0 a module with `eventBus.on('changed', () => 1)` left the form empty, because form-js's own renderer listens to `changed` too. Version 1.21.2 does the same.

If you need a "rendered" moment, fire your own event after `await form.importSchema(...)`, or listen to `import.done`. Do not guess with timers.

## How to check

Log inside the listener and open the form with data. The first log appears at import, before any user change.

## In this site

`useFormData` in `src/formjs/fields/core.ts` reads the bus from `FormContext` and removes its listener on unmount. Every event the extension uses is listed in [Events](/docs/reference/events).

## Asked in the community

- [Add events to form fields](https://forum.bpmn.io/t/add-events-to-form-fields/9969) (forum thread, state not checked)
- [Allow custom events to be thrown](https://github.com/bpmn-io/form-js/issues/8) (open)
- [Support a button action that emits an event instead of submitting or resetting](https://github.com/bpmn-io/form-js/issues/1552) (closed)
- [Typings for `Form#on` and `FormEditor#on` are incorrect](https://github.com/bpmn-io/form-js/issues/159) (closed)
