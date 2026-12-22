---
id: lesson/67-testing-extensions-with-vitest
title: "Testing extensions with Vitest"
kind: lesson
status: verified-against-source
order: 67
part: 10
minutes: 14
summary: "Test an extension in three layers: pure functions with plain inputs, a service with a fake event bus that behaves like the real one, and the real form-js viewer in jsdom. Vitest runs through the same Vite config, so it gets the same single Preact. Each lab step here is one test case: a value, the error path, and the loop."
keywords: [testing, Vitest, unit test, integration test, jsdom, vitest-environment, test doubles, fake event bus, priority, Form, importSchema, _setState, loop test, floating point, toBeCloseTo, tests/unit, evaluator kit, download]
sources:
  - type: test
    ref: "tests/unit/build.test.ts#L24-L36 (Field Guide)"
    note: "pure tests of the evaluator kit: one pass leaves VAT stale, a broken rule keeps or clears"
  - type: test
    ref: "tests/unit/viewer.integration.test.ts#L1-L31 (Field Guide)"
    note: "the real viewer in jsdom: mount, importSchema, a short tick, read the DOM and the data"
  - type: test
    ref: "tests/unit/helpers.ts#L16-L39 (Field Guide)"
    note: "a fake event bus with priorities, like the real one"
  - type: test
    ref: "src/formjs/extention/FieldLock/FieldLock.test.ts#L1-L22"
    note: "the production project tested its pure lock rule"
  - type: test
    ref: "src/formjs/extention/LatestBindingEvaluator.test.ts#L6-L16"
    note: "a fake bus without priorities or return values, unlike the real one"
  - type: source
    ref: "vite.config.ts#L49-L55 (Field Guide)"
    note: "the test block: include, environment, form-js and Preact inlined, the panel's ES module"
  - type: source
    ref: "src/book/build/evaluator.ts#L178-L253 (Field Guide)"
    note: "the evaluator file the lab exports"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L8457-L8483"
    note: "an error in a listener is logged and thrown again, so the loop surfaces as a rejected importSchema"
related: [lesson/45-scheduling-guards-and-loops, lesson/66-debugging-with-the-event-trace, issue/changed-setstate-loop, issue/duplicate-preact-hooks-crash]
lab:
  type: build
  kit: evaluator
steps:
  - title: "A value test"
    text: 'Set **Quantity** to 4 and **Unit price** to 2.5. Total is 10.00. Input and expected output: that is a test case.'
    check: { kind: data, field: total, equals: 10 }
  - title: "Break the rule"
    text: 'Replace the text in **Total =** with `quantity *`. The lab starts again; Total stays empty and a line names the field and the parser''s message. Keep or clear makes no difference here: there is no earlier Total to keep. That case needs a test with a previous value.'
    check: { kind: build, path: expression, equals: "quantity *" }
  - title: "Make it loop"
    text: 'Put back `quantity * price`, then set **Guard** to *none (always write)*. The lab stops a loop. In a test, the same mistake shows up as a rejected `importSchema`.'
    check: { kind: build, path: loopStopped, equals: true }
  - title: "Take the code home"
    text: 'Set Guard back, click **Files** and read `compute-evaluator.js`, then **Download files**. The tests below run against those files.'
---

# Testing extensions with Vitest

An extension lives inside someone else's library, so it breaks in quiet ways: after an upgrade, after a refactor, with one odd value. Tests catch that. This lesson sorts the tests into three layers and writes the ones the lab's evaluator needs.

## What you will do

- Turn three lab results into test cases: a value, the error path, the loop.
- Read how the Field Guide tests itself, in `tests/unit/*.test.ts`.
- Write a test for the evaluator you download.

## Three layers

| Layer | What you test | Needs | Example |
|---|---|---|---|
| pure | a function: rule in, value out | nothing | `tests/unit/build.test.ts#L24-L36` |
| service | one service with fakes for `eventBus` and `form` | a fake bus that behaves like the real one | `tests/unit/helpers.ts#L16-L39` |
| real viewer | the module inside `new Form()` | jsdom | `tests/unit/viewer.integration.test.ts#L1-L31` |

Start pure. Most of an evaluator is a function: build the context, evaluate, compare. The lab's `computePass` is tested with plain objects, no DOM (`build.test.ts#L27-L36`). The error path is one of those tests: with an earlier Total of 5, *keep* must give 5 and *clear* must give null (`#L32-L36`). The lab cannot show that case, because it starts again without a Total; a test can. The production project did the same for its lock rule (`src/formjs/extention/FieldLock/FieldLock.test.ts#L1-L22`).

Fakes are cheap but can lie. The production tests use a bus that ignores priorities and return values (`src/formjs/extention/LatestBindingEvaluator.test.ts#L6-L16`); the real bus runs higher priorities first and stops on a returned value (lesson 66). The Field Guide's fake sorts by priority like the real one (`tests/unit/helpers.ts#L16-L39`). When order matters, test with the real viewer.

## Vitest uses your Vite config

Vitest reads `vite.config.ts`, so the plugin that sends the panel's Preact imports to the root Preact also applies to tests. The test block adds three things (`vite.config.ts#L49-L55`): only `tests/unit/**` is collected, form-js and Preact are run through Vite (`server.deps.inline`), and the panel is loaded as an ES module. Without them, a test can load a second Preact and fail like [the duplicate Preact issue](/issues/duplicate-preact-hooks-crash). A file that needs the DOM starts with `// @vitest-environment jsdom`.

## A test for the downloaded evaluator

Put this next to the files from the lab (`npm i -D vitest jsdom`, then `npx vitest run`):

```js
// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { Form } from '@bpmn-io/form-js-viewer';
import { ComputeModule } from './index.js';
import schema from './example.form.json';

let form;
afterEach(() => form?.destroy());

async function mount(data) {
  const container = document.createElement('div');
  document.body.append(container);
  form = new Form({ container, additionalModules: [ComputeModule] });
  await form.importSchema(schema, data);
}

it('computes Total and VAT on import', async () => {
  await mount({ quantity: 2, price: 3.5 });
  expect(form._getState().data.total).toBe(7);
  expect(form._getState().data.vat).toBe(1.4); // 7 * 0.2 is 1.4000000000000001 before rounding
});

it('settles after an edit: one extra changed, no loop', async () => {
  await mount({ quantity: 2, price: 3.5 });
  let changed = 0;
  form.on('changed', () => { changed++; });   // braces: a returned value would stop the event
  form._setState({ data: { ...form._getState().data, quantity: 4 } }); // what typing does
  expect(form._getState().data.total).toBe(14);
  expect(changed).toBe(2);
});
```

The first test guards a number trap: FEEL numbers are JavaScript numbers here, and 7 × 0.2 is `1.4000000000000001`. The lab and the exported file both round each result to 6 decimals (`round`, in `src/book/build/evaluator.ts#L223-L242`), so `toBe(1.4)` holds. Delete the `round` call and this test fails: that is the point of writing it.

The second test is the loop test. With the guard removed, `importSchema` itself rejects: the bus logs `unhandled error in event listener` and throws the `RangeError` again (upstream `@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L8476-L8480`). Counting `changed` is the trace of lesson 66, written down.

These two tests were run against the lab's downloaded files with the Field Guide's own Vitest setup.

## What to remember

- Test pure functions first; use the real viewer in jsdom when event order matters.
- Run Vitest through the same Vite config, so tests and app share one Preact.
- Write the error path and the loop as tests: count `changed` per edit, and expect a clean `importSchema`.

## Next

[68 · The full architecture map](/book/68-the-full-architecture-map): every piece you have built, and how they connect.
