---
id: issue/changed-setstate-loop
title: "A changed listener that writes state runs forever"
kind: issue
status: verified-against-source
order: 4
area: Event bus
symptom: "The page freezes or re-renders without end after a rule, binding or validator calls form._setState inside a changed listener."
seen: "7 fix commits in one project over 9 months, in 5 different evaluators · 3 GitHub issues about setting data"
summary: "form._setState always emits changed, and so does every user edit, so a changed listener that writes data or errors triggers itself again. Write only real differences, guard against re-entry, cap the rounds, and never write a failed (undefined) result."
keywords: [changed, _setState, infinite loop, freeze, re-render loop, re-entry, guard, setData, importSchema, ExpressionLoopPreventer, "Maximum call stack size exceeded", _update, field.updated, computed field, binding, errors flicker]
sources:
  - type: history
    ref: "Project history: 7 fix commits, 2025-11 to 2026-08"
    note: "re-entry flags in each evaluator; new errors or values compared with the previous ones before writing; re-evaluation only when relevant fields change; an undefined (failed) result no longer written into data; timers to defer the work"
  - type: community
    ref: "No public API to set form data (bpmn-io/form-js#39, 2021, open)"
    url: "https://github.com/bpmn-io/form-js/issues/39"
  - type: community
    ref: "A reply calls _setState and _update internals and advises against them (bpmn-io/form-js#740, 2023)"
    url: "https://github.com/bpmn-io/form-js/issues/740"
  - type: community
    ref: "importSchema loses typed data; the advice is to supply all data up front and filter with FEEL (bpmn-io/form-js#1345, 2025, open)"
    url: "https://github.com/bpmn-io/form-js/issues/1345"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10151-L10157 (_setState merges, then emits changed with the whole state)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10109-L10137 (_update: a user edit validates, fires field.updated, then calls _setState)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L7086-L7121 (ExpressionLoopPreventer: form-js guards its own expression fields)"
  - type: source
    ref: "src/formjs/runtime/FormLogicsRuntime.ts#L36-L68 (Field Guide)"
  - type: source
    ref: "src/formjs/runtime/bindingEvaluators.ts#L72-L98 (only changed keys are written) (Field Guide)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L1830-L1853 (useCleanupSingleSelectValue: a value that is not an option becomes null)"
  - type: source
    ref: "src/formjs/runtime/refusedValues.ts#L1-L52 (Field Guide)"
related: [reference/events, article/08-five-evaluators-one-pattern, article/22-scoped-re-evaluation, issue/listener-never-runs, issue/custom-validation-errors-not-shown]
---

# A changed listener that writes state runs forever

## What you see

- The tab freezes, or the form re-renders all the time.
- Validation messages flicker. A computed field fights the user's typing.
- If the write is synchronous, `_setState` throws `RangeError: Maximum call stack size exceeded`, and the console shows `unhandled error in event listener` lines. A test run on 2.3.0 reproduced this. One project's history only says "infinite loop" and "infinite re-rendering", so a write behind a timer may freeze the tab instead.

## Why it happens

In form-js 2.3.0, `_setState(state)` merges the new state and then **always** emits `changed` with the whole state. A user edit goes through `_update`, which validates the field, fires `field.updated` and calls `_setState` too. So any `changed` listener that calls `_setState`, to write a computed value, push errors or re-render a schema, triggers itself.

There is no public "set data" call: form-js#39 has been open since 2021, and a reply in form-js#740 calls `_setState` and `_update` internals. `importSchema` is no way out either, because it resets the typed data (form-js#1345). So extensions use `_setState` anyway.

In one production project, five evaluators hit this over nine months: binding, required, date validation, grid validation and record auto-fill. Each fix added a flag, a comparison or a timer. One more cause: a failed evaluation returned `undefined`, and writing `undefined` into data also counts as a change.

form-js has the same problem inside. Its `ExpressionLoopPreventer` makes sure each expression field is computed only once per cycle.

## The fix

1. **Write only differences.** Compare with the current value and skip equal ones. Then the second `changed` writes nothing, and the loop ends.
2. **Guard re-entry.** If your own write fires `changed` while you run, ask for one more round instead of recursing.
3. **Cap the rounds.**
4. **Never write a failure.** A FEEL `null` is an answer. `undefined` from a failed evaluation is not.
5. **Do not argue with a list.** A select, radio, checklist or tag list takes out a value that is not one of its options. A rule that writes `"high"` into a list with only *Low* and *Medium* starts a loop that points 1 to 3 do not stop: the value differs each time. Stop after a few tries, until something else in the form changes.

```js
class Rules {
  constructor(eventBus, form) {
    this.form = form;
    this.running = false;
    this.again = false;
    eventBus.on('changed', 100, () => this.run()); // low priority: form-js listeners first
  }
  run() {
    if (this.running) { this.again = true; return; }
    this.running = true;
    try {
      let rounds = 0;
      do {
        this.again = false;
        const data = this.form._getState().data;
        const updates = computeUpdates(data); // only keys whose value differs; failures skipped
        if (Object.keys(updates).length) this.form._setState({ data: { ...data, ...updates } });
      } while (this.again && ++rounds < 6);
    } finally {
      this.running = false;
    }
  }
}
Rules.$inject = ['eventBus', 'form'];
```

## How to check

Count the runs: put a counter in the listener and type one character. It should run once or twice, not hundreds of times. With the class above, one typed character gave two runs on 2.3.0: one that wrote, and one that found nothing to write.

## In this site

`FormLogicsRuntime` runs every rule from one `changed` listener with this guard and fires `formLogics.evaluated` when a run is done. The binding evaluators return only the keys that differ, and `RefusedValues` stops a rule after a list has taken the same value out three times. Try a binding in the [Logic lab](/logic).

## Asked in the community

- [Make it possible to change form data after first render](https://github.com/bpmn-io/form-js/issues/39) (open)
- [Editing field with readonly property, v1.0.0](https://github.com/bpmn-io/form-js/issues/740) (closed)
- [Injecting formfield options dynamically](https://github.com/bpmn-io/form-js/issues/1345) (open)
