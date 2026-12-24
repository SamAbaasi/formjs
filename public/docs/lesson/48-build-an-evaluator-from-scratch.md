---
id: lesson/48-build-an-evaluator-from-scratch
title: "Build an evaluator from scratch"
kind: lesson
status: verified-against-source
order: 48
part: 6
tracks: [evaluator]
minutes: 15
summary: "Build a whole evaluator from choices: your own schema key, a FEEL rule, what happens when the rule is broken, and the files to take home. The pattern is the one every evaluator in this site shares: a module, a changed listener, a walk over the schema, FEEL, a guarded write."
keywords: [build an evaluator, evaluator kit, schema key, _expression, FEEL, feelin, evaluate, broken rule, keep or clear, module, __init__, $inject, additionalModules, eventBus, changed, import.done, _getState, _setState, guard, download, zip, Properties Panel entry, FeelEntry]
sources:
  - type: source
    ref: "src/book/build/evaluator.ts#L46-L58 (Field Guide)"
    note: "the lab's form: Quantity, Unit price, VAT and Total, with <key>_expression on VAT and Total"
  - type: source
    ref: "src/book/build/evaluator.ts#L69-L83 (Field Guide)"
    note: "one pass: evaluate each field's rule; on an error keep or clear the value, and remember the first error"
  - type: source
    ref: "src/book/build/evaluator.ts#L90-L144 (Field Guide)"
    note: "the live evaluator registered in the lab's viewer"
  - type: source
    ref: "src/book/build/evaluator.ts#L147-L171 (Field Guide)"
    note: "the Properties Panel entry and its provider, so the rule can be edited in the editor"
  - type: source
    ref: "src/book/build/evaluator.ts#L179-L292 (Field Guide)"
    note: "the generated files: the evaluator, the module, an example form and a README"
  - type: source
    ref: "src/formjs/runtime/bindingEvaluators.ts#L72-L98 (Field Guide)"
    note: "Binding, the same idea in the real runtime: a failed evaluation writes nothing, only changed keys are written"
  - type: source
    ref: "src/formjs/runtime/formAccess.ts#L56-L62 (Field Guide)"
    note: "there is no public way to set data in form-js (checked in 2.3.0), so writes go through _setState"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L136-L178"
    note: "the source Binding loop, which the generated evaluator mirrors"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10151-L10157"
    note: "_setState always emits changed"
  - type: decision
    ref: "content/meta/lesson-format.md (the evaluator kit: choices, stats and checks)"
related: [lesson/45-scheduling-guards-and-loops, lesson/47-groups-dynamic-lists-and-scope, issue/changed-setstate-loop, reference/evaluator-binding, reference/modules-and-di, reference/feel-context, article/08-five-evaluators-one-pattern]
lab:
  type: build
  kit: evaluator
  start: { property: compute }
steps:
  - title: "Choose your schema key"
    text: 'Set **Schema key** to `amount`. The rule now lives under `amount_expression` on VAT and Total. Open **Canvas** and select *Total*: the Properties Panel shows it as *Computed value* in General.'
    check: { kind: build, path: property, equals: amount }
  - title: "Write your rule"
    text: 'Back in **Preview**, set **Total =** to `if quantity >= 10 then quantity * price * 0.9 else quantity * price`. Then set **Quantity** to 10: Total 31.5 (ten percent off), VAT 6.3.'
    check: { kind: data, field: total, equals: 31.5 }
  - title: "Break the rule"
    text: 'Set **Total =** to `quantity *`. The lab says *Broken rule: total: Incomplete <ArithmeticExpression>*. The form was rebuilt, so there was no last value to keep: Total is empty.'
    check: { kind: build, path: ruleError, equals: "total: Incomplete <ArithmeticExpression>" }
  - title: "Choose what a broken rule does"
    text: 'Set **On a broken rule** to *clear the value*. Look at the evaluator in **Files**: the `catch` now writes `null`.'
    check: { kind: build, path: onError, equals: clear }
  - title: "Fix it"
    text: 'Set **Total =** back to `quantity * price`. The broken-rule line goes away.'
    check: { kind: build, path: ruleError, equals: null }
  - title: "Take the files"
    text: 'In **Files**, read `amount-evaluator.js` and `index.js`, then click **Download files**. The zip holds the evaluator, its module, an example form and a README.'
---

# Build an evaluator from scratch

This is the end of the evaluator track: you build one. The lab's evaluator is small on purpose. It reads a FEEL rule from a schema key on each field and writes the result as the field's value, like Binding (lesson 36). You choose the key and the rule, see what a broken rule does, and download the files.

## What you will do

- Name your own schema key and see where the rule lives.
- Write a FEEL rule and watch the form compute it.
- Break the rule, decide what happens then, and fix it.
- Read and download the generated module.

## The form and the key

The lab's form has four number fields: Quantity, Unit price, VAT and Total (`src/book/build/evaluator.ts#L46-L58`). VAT and Total carry your key: with the key `amount`, the schema says

```json
{ "type": "number", "key": "total", "readonly": true, "amount_expression": "=quantity * price" }
```

Form.js ignores keys it does not know, so a custom key is the simplest way to give a field a rule. It travels with the schema, the editor keeps it, and only your evaluator reads it. Pick a name that cannot clash with a Form.js key or with another extension: `amount_expression` is safer than `expression`, which the Form.js expression field already uses. In the editor, the lab adds a FEEL entry for the key to the General group of number fields (`#L141-L165`), so a form author can edit the rule.

## The evaluator

The generated evaluator is the pattern every evaluator in this site shares (`#L173-L281`):

```js
export class AmountEvaluator {
  static $inject = ['eventBus', 'form'];
  constructor(eventBus, form) {
    this.form = form;
    eventBus.on('import.done', () => this.run());
    eventBus.on('changed', () => this.run());
  }
  run() {
    const { schema, data } = this.form._getState();
    const fields = allFields(schema.components || []);   // walk every components array (lesson 47)
    let next = data;
    for (let pass = 0; pass < 5; pass++) {               // until stable (lesson 45)
      const out = computePass(fields, next);
      if (sameValues(fields, out, next)) break;
      next = out;
    }
    if (sameValues(fields, next, data)) return;          // the guard (lesson 45)
    this.form._setState({ data: next });
  }
}
```

`computePass` evaluates each field's `amount_expression` with `feelin` against the data and puts the result into a copy. The write uses `_setState`, which is internal: Form.js 2.3.0 has no public way to set data from code (`src/formjs/runtime/formAccess.ts#L56-L62`), and `_setState` always emits `changed` (upstream `@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10151-L10157`). Without the guard this is [the loop issue](/issues/changed-setstate-loop). Pin your Form.js version and test after every upgrade.

`index.js` is the module, the thing you pass to Form.js:

```js
export const AmountModule = {
  __init__: ['amountEvaluator'],
  amountEvaluator: ['type', AmountEvaluator]
};
// new Form({ container, additionalModules: [AmountModule] })
```

`__init__` makes the injector create the service when the form starts, so its constructor can subscribe before the first import.

## When the rule is broken

A FEEL syntax error throws. The evaluator catches it per field, so one broken rule does not stop the others (`#L69-L83`). Then it has two choices:

| On a broken rule | Total shows | Good for |
|---|---|---|
| keep the last value | the old total, still submitted | values that may lag behind for a moment |
| clear the value | nothing (`null`) | values that must never be stale, such as money |

The real Binding keeps: a failed evaluation writes nothing, so a broken rule cannot wipe data or start a loop (`src/formjs/runtime/bindingEvaluators.ts#L72-L98`; the source did the same, `src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L136-L178`). Either way, report the error; the generated code logs it with the field key.

Not every mistake throws. FEEL names may contain spaces, so `quantity x price` is one unknown name and gives `null`, quietly. Test rules with real values, for example in the [FEEL playground](/feel).

## What to remember

- A custom schema key (`<name>_expression`) is enough to give a field a rule; choose a name nothing else uses.
- An evaluator is a module: `__init__` plus `$inject`, listeners for `import.done` and `changed`, a walk over the schema, FEEL, and a guarded `_setState`.
- Decide what a broken rule does, keep or clear, and always report it.

## Next

Part 7 starts with [49 · How Form.js validates](/book/49-how-formjs-validates). In the "Build an evaluator" track, the last stop is [66 · Debugging with the event trace](/book/66-debugging-with-the-event-trace).
