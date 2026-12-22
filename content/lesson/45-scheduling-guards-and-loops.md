---
id: lesson/45-scheduling-guards-and-loops
title: "Scheduling, guards and loops"
kind: lesson
status: article-differs-source-wins
order: 45
part: 6
tracks: [evaluator]
minutes: 12
summary: "When an evaluator runs decides whether it is correct. Run it on changed, and its own write fires changed again: without a guard that is a loop. Write only real differences, compute until the values are stable, and run every rule from one scheduler in a fixed order instead of one timer per evaluator."
keywords: [scheduling, changed, import.done, form.init, _setState, loop, guard, re-entry, setTimeout, deferral, debounce, _evaluating, one pass, until stable, schema order, FormLogicsRuntime, MAX_ROUNDS, value writers, priority, event bus, returnValue, evaluator kit]
sources:
  - type: article
    ref: "A8 Five evaluators, one pattern"
    note: "source wins (blueprint §8): the article calls the timers a debounce; they are uncancelled setTimeout calls (a deferral), and propertiesPanel.updated never fires in a viewer"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/ReadonlyEvaluator.js#L13-L32"
    note: "form.init + setTimeout(50); changed + setTimeout(10), never cancelled; _evaluating checked before and inside the timer"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L50-L64"
    note: "Required waits 50 ms after changed"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/LatestBindingEvaluator.js#L40-L69"
    note: "60 ms after form.init, 80 ms after import.done, 20 ms after the host events, 10 ms after changed"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L21-L35"
    note: "Binding's own changed listener, skipped while _evaluating is true"
  - type: source
    ref: "src/formjs/extention/evaluations.ts#L15-L29"
    note: "the module order, which does not decide the run order once every evaluator defers its work"
  - type: source
    ref: "src/formjs/runtime/FormLogicsRuntime.ts#L26-L68 (Field Guide)"
    note: "one scheduler: changed at priority 100, re-entry flag, value writers first, one context, boolean rules in a fixed order, at most 6 rounds"
  - type: source
    ref: "src/formjs/runtime/ruleEvaluators.ts#L140-L146 (Field Guide)"
    note: "Required reads the Hide state of the same run, so Hide must run first"
  - type: source
    ref: "src/book/build/evaluator.ts#L90-L144 (Field Guide)"
    note: "the lab's evaluator: trigger, guard, passes, and the stop after 25 runs"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9838-L9844"
    note: "_setState merges the state and always emits changed"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9803-L9826"
    note: "a user edit (_update) validates, fires field.updated, then calls _setState"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L7836"
    note: "the event bus default priority is 1000"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L8228-L8254"
    note: "a listener that returns a value stops the event for every listener after it"
related: [article/08-five-evaluators-one-pattern, issue/changed-setstate-loop, reference/events, lesson/46-scoped-re-evaluation-for-big-forms, lesson/48-build-an-evaluator-from-scratch]
lab:
  type: build
  kit: evaluator
  start: { trigger: import, guard: none, passes: one }
steps:
  - title: "It ran once"
    text: 'Total shows 7 and VAT is empty (step 4 says why). **Runs on** is *import only*: the evaluator ran once, when the form was imported. Change **Quantity** to 3: Total does not follow, because nothing listens to `changed`.'
  - title: "Listen to changed"
    text: 'Set **Runs on** to *import and every change*. The red line appears: the evaluator writes the value, the write fires `changed`, and `changed` runs the evaluator again. The lab stopped it after 25 runs.'
    check: { kind: build, path: trigger, equals: changed }
  - title: "Add the guard"
    text: 'Set **Guard** to *write only when a value changed*. The loop is gone: the second run finds nothing new and writes nothing.'
    check: { kind: build, path: guard, equals: equal }
  - title: "One pass, in schema order"
    text: 'Set **Quantity** to 4. Total is 14 and VAT 2.8, but the status line says **3 runs · 2 writes · 1 pass**. VAT comes before Total, so the first pass used the old Total; your own write fired `changed`, and the next run fixed VAT.'
    check: { kind: data, field: total, equals: 14 }
  - title: "Until nothing changes"
    text: 'Set **Passes** to *until nothing changes*. The lab rebuilds the form with Quantity 2.'
    check: { kind: build, path: passes, equals: stable }
  - title: "One write"
    text: 'Set **Quantity** to 5. Total 17.5, VAT 3.5, and the status line says **2 runs · 1 write · 3 passes**: the evaluator did the extra work in memory and wrote once.'
    check: { kind: data, field: total, equals: 17.5 }
---

# Scheduling, guards and loops

An evaluator is correct only if it runs at the right moments: after the form is imported, after every change, and never forever. This lesson is about the *when*. You will make a loop on purpose, stop it with a guard, and see why "compute until stable, then write once" beats "write, and let the next event fix it".

## What you will do

- See an evaluator that runs only at import.
- Run it on `changed` without a guard, and watch the loop.
- Compare one pass in schema order with passes until nothing changes.

## Why a write runs you again

In Form.js 1.21.2 every state change ends in `_setState`, and `_setState` **always** emits `changed` with the whole state (upstream `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9838-L9844`). A user edit goes through `_update`, which validates the field, fires `field.updated` and then calls `_setState` too (`#L9803-L9826`). So an evaluator that listens to `changed` and writes a value with `_setState` causes the next `changed` itself:

```text
user edit → changed → run → _setState({ data }) → changed → run → _setState → …
```

The lab's evaluator does exactly that (`src/book/build/evaluator.ts#L102-L138`). With no guard it writes every time, so the chain never ends. In a real app the page freezes or the stack overflows; the lab counts the runs and stops at 25. This is one of the most common bugs in Form.js extensions: see [the loop issue](/issues/changed-setstate-loop).

## The guard: write only real differences

The fix is not a flag, it is a comparison. Compute the new values, compare them with the current ones, and call `_setState` only when one differs:

```js
const next = computeValues(data);
if (sameValues(next, data)) return;   // the guard
form._setState({ data: next });       // fires changed once more; that run writes nothing
```

The write still fires `changed`, so the evaluator runs once more. That run finds nothing new, writes nothing, and the chain ends. A second rule: never write a failed evaluation. A FEEL `null` is an answer; an `undefined` from an error is not, and writing it also counts as a change.

## One pass or until stable

In the lab, VAT is `total * 0.2`, and VAT comes **before** Total in the schema. With one pass in schema order, VAT reads the Total of the previous run. The form still ends right, because your own write fires `changed` and the next run fixes VAT. But that costs a second write: a second render, and a second `changed` for every other listener on the bus.

With *until nothing changes*, the evaluator repeats its pass in memory until no value moves (at most 5 passes), then writes once. Same result, one write. Prefer this whenever rules read values that other rules compute.

## The source: one timer per evaluator

In the source, each of the nine evaluators subscribed to the events itself and deferred its work with `setTimeout`: 50 ms after `form.init`, 10 ms after `changed` (`src/formjs/extention/FeelRuntimeEvaluator/ReadonlyEvaluator.js#L13-L32`), 50 ms for Required (`RequiredEvaluator.js#L50-L64`), 60, 80, 20 and 10 ms for Latest Binding (`LatestBindingEvaluator.js#L40-L69`). Each one had an `_evaluating` flag.

Article 8 calls this a debounce. It is not: no timer is ever cancelled, so five quick keystrokes schedule five runs of every evaluator. The flag only covers the synchronous part of a run. Binding's own write fires `changed` while its flag is up, so Binding ignores it (`BindingEvaluator.js#L21-L35`), but the eight other evaluators each schedule another run. And nothing fixes the order: each evaluator runs when its timer fires, on whatever data is there at that moment. The module order in `evaluations.ts` (`#L15-L29`) does not help once every run is deferred. The article also listens to `propertiesPanel.updated`; that is an editor event and never fires on a viewer's bus.

## The Field Guide: one scheduler

The Field Guide's evaluators do not listen to anything. One service, `FormLogicsRuntime`, runs them all (`src/formjs/runtime/FormLogicsRuntime.ts#L36-L68`):

```ts
eventBus.on('changed', 100, () => this.run());   // after Form.js's own listeners (default 1000)

run() {
  if (this.running) { this.again = true; return; }   // a write during the run: one more round
  this.running = true;
  try {
    let rounds = 0;
    do {
      this.again = false;
      for (const name of VALUE_WRITERS) this.service(name)?.evaluateAll();  // Latest Binding, Binding, auto-fill
      const context = this.contextProvider.buildContext(this.access.getData(), { schema: this.access.getSchema() });
      for (const name of BOOLEAN_RULES) this.service(name)?.evaluateAll(context); // Hide first
      this.service('dateTimeValidationEvaluator')?.evaluateAll();
    } while (this.again && ++rounds < MAX_ROUNDS);   // at most 6 rounds
  } finally { this.running = false; }
}
```

The order is fixed, so it can carry meaning: value writers first, so every boolean rule sees the computed values of the same run; Hide before Required, because Required reads Hide's state and drops "required" from a hidden field (`src/formjs/runtime/ruleEvaluators.ts#L140-L146`). Each writer returns only the keys that differ, so the round after a write changes nothing and the loop ends.

One trap on this bus: a listener that **returns a value** stops the event for every listener after it (`@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L8228-L8254`). `eventBus.on('changed', () => count++)` returns a number, so a lower-priority scheduler never runs. Use a block body.

## What to remember

- `_setState` always emits `changed`: an evaluator that writes on `changed` runs itself again. Write only real differences, and never write a failure.
- Compute until the values are stable, then write once; one pass in schema order works only by paying for extra writes.
- One scheduler with a fixed order beats one timer per evaluator: no races, and rules can depend on each other.

## Next

[46 · Scoped re-evaluation for big forms](/book/46-scoped-re-evaluation-for-big-forms): how often `changed` really fires, and what a gate may skip. In the "Build an evaluator" track, go on with [48 · Build an evaluator from scratch](/book/48-build-an-evaluator-from-scratch).
