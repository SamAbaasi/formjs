---
id: lesson/50-the-merge-errors-pattern
title: "The merge-errors pattern"
kind: lesson
status: article-differs-source-wins
order: 50
part: 7
minutes: 12
summary: "Your own rules must put their messages where Form.js puts its own: errors[field.id], on every change and on submit. The source wrapped form.validate and merged error maps; the Field Guide decorates validator.validateFieldInstance and appends to the field's array, so the messages travel with Form.js's own. Two decorators chain by construction order: DateTime(Grid(original))."
keywords: [merge errors, merge-errors pattern, form.validate, wrap, decorate, validateFieldInstance, validator service, bind, monkey-patch, chain, construction order, __init__, _setState errors, re-entry guard, cross-field rule, evaluateAll, DateTimeValidationValidator, GridFieldValidationValidator, GridValidation, "Field is required.", "At least 1 row"]
sources:
  - type: article
    ref: "A10 Hooking Into Form Validation Without Breaking It"
    note: "source wins (blueprint §8): FeelValidatorModule and RequiredModule do not exist; the registered pairs are date/time and grid; the 100 ms delay is not needed; a decorator on the validator needs no re-entry guard"
  - type: source
    ref: "src/formjs/extention/Validation/DateTimeValidationValidator.js#L11-L13, #L22-L28, #L39-L61"
    note: "the source's date/time wrapper: form.init + 100 ms, merges cached errors, returns without _setState; on submit it validates again and sets state"
  - type: source
    ref: "src/formjs/extention/GridFieldValidation/GridFieldValidationValidator.js#L9-L11, #L22-L48"
    note: "the grid wrapper re-evaluates, merges and calls _setState with the merged map"
  - type: source
    ref: "src/formjs/index.ts#L69-L70"
    note: "date/time module before the grid module: form.validate = Grid(DateTime(original))"
  - type: source
    ref: "src/formjs/runtime/DateTimeValidationEvaluator.ts#L72-L77 (Field Guide)"
    note: "the date/time decorator on validator.validateFieldInstance"
  - type: source
    ref: "src/formjs/runtime/DateTimeValidationEvaluator.ts#L105-L126 (Field Guide)"
    note: "cross-field re-check: shows or clears a rule error when another field changed"
  - type: source
    ref: "src/formjs/fields/grid.ts#L199-L223 (Field Guide)"
    note: "the grid decorator: minimum rows and one message for the cells"
  - type: source
    ref: "src/formjs/fields/index.ts#L53-L59 (Field Guide)"
  - type: source
    ref: "src/formjs/runtime/index.ts#L23-L39 (Field Guide)"
  - type: source
    ref: "src/formjs/index.ts#L13-L14 (Field Guide)"
    note: "the fields module loads before the runtime: the date/time decorator wraps the grid decorator"
  - type: source
    ref: "src/formjs/runtime/FormLogicsRuntime.ts#L55-L62 (Field Guide)"
    note: "the scheduler calls the date/time re-check last, after the rules"
  - type: upstream
    ref: "didi@12.0.0 dist/index.js#L156-L200"
    note: "a service is created when it is first asked for, so __init__ order does not matter for injection"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9978-L10012"
    note: "validate() sets errors with _setState before it returns"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9904-L9922"
    note: "submit() calls this.validate()"
  - type: sample
    ref: "src/samples/lessons/50-merge-errors.form.json (Field Guide lesson sample)"
related: [article/10-hooking-into-validation, reference/validation, issue/custom-validation-errors-not-shown, issue/changed-setstate-loop, lesson/49-how-formjs-validates, lesson/51-date-and-time-rules-in-feel, lesson/52-grid-cell-validation]
lab:
  type: studio
  sample: 50-merge-errors
steps:
  - title: "Two custom validators, one form"
    text: '*Visit ends* has a date and time rule: `=value > visit_start`. *Parts used* is a grid with cell rules and at least one row; it is also required.'
  - title: "Submit"
    text: 'Click **Submit**. Under *Parts used* you see two messages: "Field is required." from Form.js and "At least 1 row" from the grid validator. Both are in one array, `errors.f_parts`.'
    check: { kind: submitErrors, includes: parts }
  - title: "End before the start"
    text: 'Set *Visit ends* to 14 March 2026, 08:00. The rule message shows at once, without a Submit: the change called the validator, and the decorator added the message.'
    check: { kind: data, field: visit_end, equals: "2026-03-14 08:00:00" }
  - title: "Move the other field"
    text: 'Set *Visit starts* to 14 March 2026, 07:00. The message under *Visit ends* goes away, although you did not touch that field: the Form Logics scheduler checked its rule again.'
    check: { kind: data, field: visit_start, equals: "2026-03-14 07:00:00" }
  - title: "Fix the grid and submit"
    text: 'In *Parts used*, click **+ Add row**, type `Filter` as the item and `2` as the quantity. Click **Submit**: no errors are left.'
    check: { kind: submitErrors, excludes: parts }
---

# The merge-errors pattern

Lesson 49 showed one checker and three callers. Form.js has no hook for your own rules. To add one, your message must land where Form.js puts its own, `errors[field.id]`, on every change and on submit. This lesson compares the two ways to do it and shows two of them working on one form.

## What you will do

- See a Form.js message and a custom message in the same list.
- See a custom message appear and go away without a Submit.
- Learn why the order of two wrappers is the order of their construction.

## The source: wrap `form.validate`

Article 10 and the original project wrap the form's `validate` method and merge two error maps. The date and time validator, shortened (`src/formjs/extention/Validation/DateTimeValidationValidator.js#L11-L13`, `#L39-L61`):

```js
eventBus.on('form.init', () => { setTimeout(() => {
  const originalValidate = form.validate.bind(form);
  form.validate = () => {
    const merged = { ...(originalValidate() || {}) };
    for (const [id, err] of Object.entries(evaluator.getValidationErrors())) {
      merged[id] = merged[id] ? [...[].concat(merged[id]), ...err] : err;
    }
    return merged;                               // no _setState here
  };
}, 100); });
```

Three things go wrong with this shape:

1. **It reaches only one caller.** A wrapper on `validate` runs on submit. The change and blur callers never call it. So each source evaluator also wrote errors with `_setState` on every `changed` event, to get live messages.
2. **The wrapper does not show what it returns.** The original `validate()` already called `_setState({ errors })` with the built-in errors only (upstream `@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9978-L10012`). The date/time wrapper returns the merged map but does not set it. The messages reached the screen through side doors: the grid wrapper, loaded after it (`src/formjs/index.ts#L69-L70`), calls `_setState` with its own merge (`src/formjs/extention/GridFieldValidation/GridFieldValidationValidator.js#L22-L48`), and the date/time validator listens to `submit`, runs `validate()` a second time and sets that result (`DateTimeValidationValidator.js#L22-L28`).
3. **A timer.** The 100 ms after `form.init` guesses when `validate` exists. It is a method of the injected `form`, so it exists in the constructor.

## The Field Guide: decorate the validator

All three callers go through `validator.validateFieldInstance`. Decorate that, and your message travels with Form.js's own (`src/formjs/runtime/DateTimeValidationEvaluator.ts#L72-L77`):

```ts
const original = validator.validateFieldInstance.bind(validator);
validator.validateFieldInstance = (instance, value) => {
  const errors = original(instance, value) || [];
  const message = this.check(instance, value);        // computed now, never cached
  return message && !errors.includes(message) ? [...errors, message] : errors;
};
```

The pattern in four rules:

- Call the original first, with `bind`, and keep its messages.
- Return a **new** array; never change the one you got.
- Add a message only once.
- Compute it now, from the value you are given. A cached result was the cause of one of the source's grid fixes.

The grid does the same in its own decorator: it adds "At least N rows" and one "N cells to fix" message (`src/formjs/fields/grid.ts#L199-L223`). That is the second message you saw under *Parts used*.

## Who wraps whom

Each decorator wraps whatever `validateFieldInstance` is when its constructor runs. The fields module, with the grid decorator, loads before the Form Logics runtime, with the date/time decorator (`src/formjs/index.ts#L13-L14`, `src/formjs/fields/index.ts#L53-L59`, `src/formjs/runtime/index.ts#L23-L39`). So the chain is:

```text
validateFieldInstance = DateTime( Grid( original ) )
```

Article 10 says `__init__` order matters for dependency injection. It does not: didi creates a service when it is first asked for. It does matter here, for a different reason: it decides who wraps whom. As long as each decorator only appends, the order changes only the order of the messages.

## A rule that reads another field

The validator runs for the field that changed. *Visit ends* reads *Visit starts*, so a change of the start must check the end again. The date/time evaluator does that after every change, from the Form Logics scheduler, as its last step (`src/formjs/runtime/FormLogicsRuntime.ts#L55-L62`). It compares each rule's message with the one it showed last time and writes the error map once, only when something changed (`src/formjs/runtime/DateTimeValidationEvaluator.ts#L105-L126`). That is why step 4 cleared the message. A listener that writes on every `changed` without that comparison runs forever: see [A changed listener that writes state runs forever](/issues/changed-setstate-loop).

Article 10's re-entry guard (`_validating`) exists because its wrappers call `form.validate()` from event listeners. A decorator on the validator never calls `validate()`, so it needs no guard.

## What article 10 gets wrong

- `FeelValidatorModule` and `RequiredModule` do not exist; nothing registers `FeelValidator` or `RequiredValidator`. The registered pairs are date/time and grid.
- The 100 ms delay is not needed: `form` is injected.
- Merging maps after `validate()` is not enough when the wrapper does not set the state.

## What to remember

- Hook the `validator` service, not `form.validate`: change, blur and submit all call it.
- Append to the field's array: call the original, return a new array, no duplicates, no cache.
- Decorators chain in construction order; a rule that reads another field needs its own re-check.

## Next

[51 · Date & time rules in FEEL](/book/51-date-and-time-rules-in-feel): write such a rule yourself in the Properties Panel.
