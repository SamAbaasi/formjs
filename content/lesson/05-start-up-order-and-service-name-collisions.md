---
id: lesson/05-start-up-order-and-service-name-collisions
title: "Start-up order and service name collisions"
kind: lesson
status: article-differs-source-wins
order: 5
part: 1
minutes: 10
summary: "didi loads every module into one table of names, then runs every __init__ in module order. Order never decides whether a dependency is found; it decides which of two same-named recipes wins, which field component a type name ends up with, and when each constructor runs. That is why FieldLock, which wraps the types registered so far, must come last."
keywords: [start-up order, module order, __init__, bootstrap, loadModule, service name collision, same name, imageViewPropertiesProvider, formFields.register, override, FieldLock last, wrap, listener order, priority, setTimeout, form.init, validate, Date & time]
sources:
  - type: article
    ref: "A1 The module system"
    note: "not in the article: the service-name collision between the two image modules"
  - type: article
    ref: "A10 Hooking into validation"
    note: "source wins (blueprint §8): didi resolves dependencies on demand, __init__ order only changes construction and listener order; the 100 ms delay after form.init is not needed, form is injected"
  - type: upstream
    ref: "didi 11.0.1 dist/index.js#L455-L473"
    note: "bootstrap: load all modules first, then run the initializers in order"
  - type: upstream
    ref: "didi 11.0.1 dist/index.js#L405-L426"
    note: "loadModule: providers[key] is overwritten by a later module with the same key"
  - type: upstream
    ref: "didi 11.0.1 dist/index.js#L163-L178"
    note: "a service that is not built yet is built when it is asked for, whatever its module position"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L6540-L6553"
    note: "FormFields registers the built-ins in its constructor; register() overwrites the entry"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L8272-L8300"
    note: "listeners: higher priority first, equal priority in registration order"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L9618-L9627"
    note: "the panel header shows the type's config.name, else its label"
  - type: source
    ref: "src/formjs/fieldTypes/ImageViewField/propertiesPanel/index.js#L4-L7"
    note: "first module that defines imageViewPropertiesProvider"
  - type: source
    ref: "src/formjs/fieldTypes/ImageViewFieldForm/propertiesPanel/index.js#L5-L8"
    note: "second module with the same service name, loaded later"
  - type: source
    ref: "src/formjs/index.ts#L203-L206"
    note: "the two modules in the editor's list, the image-form one second"
  - type: source
    ref: "src/formjs/index.ts#L72-L73"
    note: "the caller's modules, then FieldLock: last: it wraps every registered field"
  - type: source
    ref: "src/formjs/extention/FieldLock/FieldLock.ts#L62-L77"
    note: "FieldLock's constructor wraps the types registered at that moment"
  - type: source
    ref: "src/formjs/extention/Validation/DateTimeValidationValidator.js#L10-L13"
    note: "patches form.validate 100 ms after form.init"
  - type: source
    ref: "src/formjs/extention/Validation/DateTimeValidationValidator.js#L112"
    note: "$inject includes form"
  - type: source
    ref: "src/formjs/fields/index.ts#L25-L36 (Field Guide)"
    note: "the component map: datetime, radio, checklist, dynamiclist and html reuse built-in type names"
  - type: source
    ref: "src/formjs/fields/index.ts#L45-L66 (Field Guide)"
    note: "prefixed service names (fgRegisterFields); the editor module registers datetime too"
  - type: source
    ref: "src/formjs/runtime/FieldLock.ts#L40-L51 (Field Guide)"
    note: "the same wrap-what-is-registered constructor"
  - type: source
    ref: "src/formjs/index.ts#L12-L14 (Field Guide)"
    note: "the viewer list ends with FieldLockModule"
  - type: source
    ref: "src/formjs/runtime/FormLogicsRuntime.ts#L26-L39 (Field Guide)"
    note: "one scheduler, a fixed evaluator order, a changed listener at priority 100"
  - type: sample
    ref: "src/samples/lessons/05-start-up-order.form.json (Field Guide lesson sample)"
related: [article/01-module-system, article/10-hooking-into-validation, reference/modules-and-di, reference/field-lock, lesson/04-modules-and-dependency-injection, lesson/13-replace-a-built-in-type-date-and-time]
lab:
  type: studio
  sample: 05-start-up-order
  mode: extended
steps:
  - title: "One date type in the Palette"
    text: 'Click **Editor canvas**. Under **Input**, the Palette has *Date & time*, the Field Guide''s type. Form.js''s own *Date time* is gone: both are registered as `datetime`, and the later one replaced the first. Click **Preview** to go back.'
  - title: "Pick Visit day"
    text: 'In the **Field** list, pick *Visit day*. The panel header says **Date & time**: the editor reads the name from the component that `datetime` points to now.'
    check: { kind: selected, field: visit_day }
  - title: "Close the record"
    text: 'In the preview, set **Record status** to *Closed*. *Team*, a Dropdown+, turns read-only, and so do *Visit day* and *Summary*. The Readonly rule decided it; FieldLock passed it to each component.'
    check: { kind: state, field: team, property: readonly, equals: true }
  - title: "Open it again"
    text: 'Set **Record status** back to *Open*. All three fields are editable again.'
    check: { kind: state, field: team, property: readonly, equals: false }
---

# Start-up order and service name collisions

The order of `additionalModules` looks like it should matter a lot. Mostly it does not: didi finds a dependency wherever it is defined. But in three places order decides the outcome, and two of them fail without an error. This lesson is optional; read it when a service or a field type does not behave as registered.

## What you will do

- Find a built-in type that a later registration replaced.
- Lock a custom field with a rule, through FieldLock.
- See why FieldLock must be the last module.

## Load first, then init

didi starts in two passes (upstream `didi 11.0.1 dist/index.js#L455-L473`):

1. **Load.** Each module, in order, copies its names into one table of recipes (`#L405-L426`).
2. **Init.** Each module's `__init__` names are built, in the same order.

A service that is not built yet is built the moment something asks for it (`#L163-L178`). So a service in the first module can inject one from the last. Article 10 says `__init__` order matters for DI resolution; it does not. Order decides three other things.

## 1. The later recipe wins

Two modules that define the same service name do not fail. The later one replaces the earlier one in the table. In the production project, two image modules both define `imageViewPropertiesProvider` (`src/formjs/fieldTypes/ImageViewField/propertiesPanel/index.js#L4-L7`, `src/formjs/fieldTypes/ImageViewFieldForm/propertiesPanel/index.js#L5-L8`):

```js
const ImageListPanel = { __init__: ['imageViewPropertiesProvider'], imageViewPropertiesProvider: ['type', ListProvider] };
const ImageFormPanel = { __init__: ['imageViewPropertiesProvider'], imageViewPropertiesProvider: ['type', FormProvider] };

new FormEditor({ additionalModules: [ImageListPanel, ImageFormPanel] });
// one instance, of FormProvider; ListProvider is never built
```

The image-form module comes second (`src/formjs/index.ts#L203-L206`), so the image-list provider is never built and its entries never show (derived from the code above). No error, no warning. The Field Guide prefixes its own names to avoid this, for example `fgRegisterFields` (`src/formjs/fields/index.ts#L45-L66`).

## 2. The later field type wins

Field types are not didi names; they live in the `formFields` service. Its constructor registers the built-ins, and `register(type, component)` simply overwrites the entry (upstream `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L6540-L6553`). A module whose constructor registers `datetime` again replaces the built-in. The Field Guide does that on purpose for five types in the viewer (`src/formjs/fields/index.ts#L25-L36`), and for `datetime` and `dynamiclist` in the editor (`#L43`). That is the *Date & time* you saw in the Palette, and the panel header reads its `config.name` (upstream `@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L9618-L9627`).

## 3. FieldLock sees only what came before it

FieldLock gives every field its rule-based `readonly` and `disabled`. Its constructor walks the types registered **at that moment** and replaces each with a wrapper (`src/formjs/extention/FieldLock/FieldLock.ts#L62-L77`; Field Guide `src/formjs/runtime/FieldLock.ts#L40-L51`):

```js
constructor(formFields /* , … */) {
  for (const [type, component] of Object.entries(formFields._formFields)) {
    formFields.register(type, this.withLock(component));
  }
}
```

A type registered after this constructor ran is never wrapped. The Readonly rule still says "read-only", and the inspector tables agree, but the field stays editable. That is why the production project puts FieldLock after even the caller's modules (`src/formjs/index.ts#L72-L73`), and why the Field Guide's viewer list ends with it (`src/formjs/index.ts#L12-L14`). In the lab, *Team* is a Dropdown+, a new type from the fields module, and it locked because that module came first.

## Listener order and the 100 ms delay

Constructors in `__init__` run in module order, so their event listeners are registered in that order too. On one event, listeners with equal priority run in registration order (upstream viewer `#L8272-L8300`). Code that depends on that is fragile: moving a module changes it.

The production date validator has another kind of order bug. It patches `form.validate` in a timer, 100 ms after `form.init` (`src/formjs/extention/Validation/DateTimeValidationValidator.js#L10-L13`). Article 10 explains the delay with DI order. But `form` is in its `$inject` (`#L112`), and `form` exists before any `__init__` runs, so the patch can happen in the constructor. The timer only opens a window in which a fast submit is validated without the date rules.

The Field Guide has no start-up timers. One scheduler listens to `changed` at priority 100, below the default 1000, and runs the evaluators in a fixed order (`src/formjs/runtime/FormLogicsRuntime.ts#L26-L39`). The order is written down once, not implied by module positions.

## What to remember

- didi loads all modules, then inits them in order; any service can inject any other.
- The same service name or field type twice: the later one wins, silently. Prefix your service names.
- FieldLock wraps only the types registered before it: keep it the last viewer module.

## Next

[6 · Lifecycle events](/book/06-lifecycle-events): the events a form fires from `new Form()` to `destroy()`.
