---
id: lesson/66-debugging-with-the-event-trace
title: "Debugging with the event trace"
kind: lesson
status: verified-against-source
order: 66
part: 10
tracks: [evaluator]
minutes: 12
summary: "When a rule misbehaves, count what happens for one edit: how many times the evaluator ran, how many times it wrote, how many passes it needed. Too many runs is a loop, one run per write is wasted work, zero runs is a missing listener. Log the event bus to see it, and know the two bus rules that hide bugs: a returned value stops the event, and form.init fires before you can listen."
keywords: [debugging, event trace, eventBus, fire, changed, runs, writes, passes, loop, guard, stopPropagation, return value, form.init, listener never runs, console, Studio Events tab, formLogics.evaluated, evaluator kit]
sources:
  - type: source
    ref: "src/book/build/evaluator.ts#L38-L41 (Field Guide)"
    note: "the stats of one edit: runs, writes, passes, loop stopped, rule error; the loop limit"
  - type: source
    ref: "src/book/build/evaluator.ts#L96-L144 (Field Guide)"
    note: "an edit starts a fresh count; each changed inside the evaluator's own write is one more run"
  - type: source
    ref: "src/book/labs.tsx#L482-L487 (Field Guide)"
    note: "the status line and the loop alert"
  - type: source
    ref: "src/formjs/runtime/FormLogicsRuntime.ts#L45-L68 (Field Guide)"
    note: "the Form Logics runtime counts its runs and fires formLogics.evaluated"
  - type: source
    ref: "src/lab/FormLab.ts#L27-L28 (Field Guide)"
    note: "the events the Studio's Events tab logs"
  - type: source
    ref: "src/lab/FormLab.ts#L53-L67 (Field Guide)"
    note: "the viewer log listens from a module, so form.init is logged"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L8134-L8147"
    note: "fire(type, data): returns at once when the event has no listener"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L8228-L8254"
    note: "a listener's return value stops propagation; an error is logged as 'unhandled error in event listener' and thrown again"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9570-L9572"
    note: "form.init fires inside the Form constructor"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L7999-L8008"
    note: "on(events, priority, callback): a higher priority runs first"
  - type: decision
    ref: "Field Guide blueprint §6 S1 (Form Studio: every state change shows in the event log)"
related: [reference/events, issue/changed-setstate-loop, issue/listener-never-runs, lesson/64-feeding-host-context-and-re-evaluating]
lab:
  type: build
  kit: evaluator
  start: { guard: none, passes: one }
steps:
  - title: "Read the trace"
    text: 'The lab opens broken. The status line says what one import cost: 26 runs, 25 writes. The alert says the lab stopped a loop. A healthy evaluator needs about two runs per edit.'
  - title: "Turn the guard on"
    text: 'Set **Guard** to *write only when a value changed*. The loop is gone. The import now costs 3 runs and 2 writes.'
    check: { kind: build, path: guard, equals: equal }
  - title: "Trace one edit"
    text: 'Set **Quantity** to 3. Total becomes 10.50 and VAT 2.10, but the line says 3 runs and 2 writes. With one pass, VAT is computed before Total, so a second write and a third run fix it.'
    check: { kind: data, field: total, equals: 10.5 }
  - title: "Do the work in one run"
    text: 'Set **Passes** to *until nothing changes*. The lab starts again from Quantity 2. Now 2 runs, 1 write, 3 passes: the passes happen inside the first run, and the second run finds nothing to do.'
    check: { kind: build, path: passes, equals: stable }
  - title: "Zero runs is a clue too"
    text: 'Set **Runs on** to *import only*. The import now costs 1 run: its write still fires `changed`, but no listener of this evaluator hears it.'
    check: { kind: build, path: trigger, equals: import }
  - title: "Edit and watch nothing happen"
    text: 'Set **Quantity** to 5. Total stays 7.00 and the status line does not move: no listener for `changed`, so no run.'
    check: { kind: data, field: quantity, equals: 5 }
---

# Debugging with the event trace

Evaluator bugs rarely throw. A total is one edit behind, the page gets slow, a rule simply never fires. The way in is the same each time: take **one** user action and count what the event bus did because of it. This lesson reads such a count, the status line of the evaluator kit, and shows how to get the same trace from any form.

## What you will do

- Read a trace of a loop, and of wasted runs.
- Fix both with a choice, and see the numbers change.
- See what a missing listener looks like: nothing.

## Three numbers per edit

The lab's evaluator counts, for the last edit: **runs** (how often its `changed` listener ran), **writes** (how often it called `_setState`), and **passes** (how often it walked the fields inside one run) (`src/book/build/evaluator.ts#L38-L41`, `#L96-L144`). An edit starts a fresh count; every `changed` that its own write causes adds one run.

| Trace for one edit | What it means |
|---|---|
| 2 runs · 1 write | healthy: the write fires `changed`, the second run finds nothing to change |
| runs grow with writes until a limit | a loop: every run writes, every write runs again ([the loop issue](/issues/changed-setstate-loop)) |
| 3 runs · 2 writes | wasted work: each missing pass costs a whole `changed` round, with every listener and a re-render |
| no run at all | no listener for the event that happened ([the listener issue](/issues/listener-never-runs)) |

The lab stops a loop after 25 runs and says so (`src/book/labs.tsx#L482-L487`). A real form has no such stop: the stack overflows or the tab freezes.

## Get a trace from any form

Log every event, whether or not anyone listens. `fire` returns at once when an event has no listener (upstream `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L8134-L8147`), so wrap it rather than adding listeners:

```js
const bus = form.get('eventBus');
const fire = bus.fire.bind(bus);
bus.fire = (type, data) => {
  console.debug('[form]', typeof type === 'string' ? type : type.type);
  return fire(type, data);
};
```

To count one event, add a listener with a high priority, so it runs before the others (`#L7999-L8008`): `bus.on('changed', 10000, () => console.count('changed'))`. The Field Guide's runtime already counts its own runs and fires `formLogics.evaluated` with `{ runs }` after each one (`src/formjs/runtime/FormLogicsRuntime.ts#L45-L68`). The Studio's **Events** tab logs `import.done`, `changed` and `submit` of the preview, and the editor's selection and panel events (`src/lab/FormLab.ts#L27-L28`).

## Two bus rules that hide bugs

**A returned value stops the event.** If a listener returns anything but `undefined`, the bus stops propagation; `false` also prevents the default (upstream `#L8228-L8246`). Listeners after it never run. An arrow function returns its body:

```js
eventBus.on('changed', () => this.run());      // if run() returns a value, later listeners are skipped
eventBus.on('changed', () => { this.run(); }); // safe
```

**`form.init` fires inside the constructor** (`#L9570-L9572`). A listener added after `new Form()` never sees it. Services that are created by the injector are in time; host code is not. The Studio had this very bug: it subscribed after creating the viewer, so its Events tab never showed `form.init`. It now listens from a small module, and the first viewer line is `form.init` (`src/lab/FormLab.ts#L53-L67`).

An error in a listener is caught, logged as `unhandled error in event listener` and thrown again (`#L8247-L8251`). Search the console for that text first.

## What to remember

- Debug one action at a time: count runs, writes and passes, then compare with "2 runs, 1 write".
- Growing runs is a loop, extra runs are missing passes, zero runs is a missing or late listener.
- Wrap `eventBus.fire` to see every event; never return a value from a listener; listen to `form.init` only from a service.

## Next

You finished the "Build an evaluator" track. Next in this part: [67 · Testing extensions with Vitest](/book/67-testing-extensions-with-vitest), to turn these traces into tests.
