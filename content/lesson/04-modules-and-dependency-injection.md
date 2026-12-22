---
id: lesson/04-modules-and-dependency-injection
title: "Modules and dependency injection"
kind: lesson
status: article-differs-source-wins
order: 4
part: 1
minutes: 11
summary: "A module is a plain object: names mapped to how to build them, plus __init__, the names to build at start-up. didi builds one instance per name and injector, the first time it is asked for, with the services its $inject names. Services in __init__ are built inside the Form constructor, so their constructors are where an extension subscribes to events."
keywords: [module, didi, dependency injection, injector, $inject, __init__, type, factory, value, additionalModules, eventBus, form, config, config.renderer, injector.get, form.get, strict, singleton, minification, service name, evaluator, constructor]
sources:
  - type: article
    ref: "A1 The module system"
    note: "source wins (blueprint §8): a class without $inject has its argument names parsed (it breaks after minification), it does not silently get undefined; the form-js viewer is built on didi and its own event bus, not on diagram-js"
  - type: upstream
    ref: "didi 12.0.0 dist/index.js#L350-L356"
    note: "the three recipes: factory (call it), type (new it), value (keep it)"
  - type: upstream
    ref: "didi 12.0.0 dist/index.js#L222-L227"
    note: "dependencies come from fn.$inject, else from parseAnnotations"
  - type: upstream
    ref: "didi 12.0.0 dist/index.js#L83-L106"
    note: "parseAnnotations reads the constructor's argument names from its source text"
  - type: upstream
    ref: "didi 12.0.0 dist/index.js#L156-L203"
    note: "get: a dotted name resolves the first part, then the property; one instance per name, built on first use; unknown names go to the parent"
  - type: upstream
    ref: "didi 12.0.0 dist/index.js#L122-L140"
    note: "get(name, false) returns null for a missing service; the injector itself is the service 'injector'"
  - type: upstream
    ref: "didi 12.0.0 dist/index.js#L425-L446"
    note: "loadModule writes providers[key] for each key: a later module with the same name replaces the earlier one"
  - type: upstream
    ref: "didi 12.0.0 dist/index.js#L362-L377"
    note: "createInitializer: __init__ entries are resolved eagerly"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L14"
    note: "the viewer imports its Injector from didi"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9747-L9764"
    note: "RenderModule and CoreModule: eventBus, importer, fieldFactory, formFieldRegistry, formFieldInstanceRegistry, pathRegistry, formLayouter, validator, formFields, renderer, fileRegistry"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L7079-L7084"
    note: "ExpressionLanguageModule: expressionLanguage, templating, conditionChecker"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10078-L10095"
    note: "the options become the config value; form is the Form itself"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L665-L669"
    note: "createInjector: new Injector(modules), then init(), before the constructor fires form.init"
  - type: source
    ref: "src/formjs/extention/evaluations.ts#L15-L41"
    note: "the production evaluator module: 11 services in __init__"
  - type: source
    ref: "src/formjs/extention/FieldLock/FieldLock.ts#L52-L60"
    note: "a $inject list with a dotted name, config.renderer"
  - type: source
    ref: "src/book/build/evaluator.ts#L86-L112 (Field Guide)"
    note: "the lab's live evaluator: $inject, and the constructor subscribes to import.done and, for 'every change', to changed"
  - type: source
    ref: "src/book/build/evaluator.ts#L168-L171 (Field Guide)"
    note: "the module objects the lab passes to the viewer and the editor"
  - type: source
    ref: "src/formjs/fields/index.ts#L45-L59 (Field Guide)"
    note: "a service that only registers field types in its constructor"
related: [article/01-module-system, reference/modules-and-di, issue/missing-inject-after-minify, issue/no-provider-in-editor, lesson/01-editor-viewer-and-why-we-extend-them, lesson/05-start-up-order-and-service-name-collisions, lesson/06-lifecycle-events]
lab:
  type: build
  kit: evaluator
steps:
  - title: "Read the module"
    text: 'Click **Files** and open `index.js`: the whole module is one object. Then open `compute-evaluator.js`: the class names what it needs in `static $inject`, and its constructor subscribes to two events. Click **Preview** to go back.'
  - title: "Change Quantity"
    text: 'Set **Quantity** to `4`. **Total** becomes `14`. The service the module built at start-up heard `changed` and wrote the result.'
    check: { kind: data, field: total, equals: 14 }
  - title: "Build it without the changed listener"
    text: 'Set **Runs on** to *import only*. The lab builds a new form with a new class: its constructor now subscribes to `import.done` only. Total starts at `7` again: the service still ran once, on import.'
    check: { kind: build, path: trigger, equals: import }
  - title: "Change Quantity again"
    text: 'Set **Quantity** to `5`. Total stays `7`. The service exists, but nothing calls it: its constructor never subscribed to `changed`.'
    check: { kind: data, field: quantity, equals: 5 }
---

# Modules and dependency injection

Every part of Form.js is a **service**: the event bus, the importer, the validator, the renderer. Services are created by **didi**, a small dependency injection library. You extend Form.js by giving didi more services, in **modules**. This lesson reads one real module and changes what its service does when it is built.

## What you will do

- Read a module and the class it registers.
- Watch the service react to an edit.
- Build it again without its `changed` listener.

The lab is the evaluator kit: a small service that computes *Total* from *Quantity* and *Unit price*. You will build your own in lesson 48. Here only its wiring matters.

## A module is an object

This is the lab's module, as the **Files** view shows it:

```js
export const ComputeModule = {
  __init__: ['computeEvaluator'],               // build these at start-up
  computeEvaluator: ['type', ComputeEvaluator]   // a name, and how to build it
};

new Form({ container, additionalModules: [ComputeModule] });
```

Each key except `__init__` (and `__depends__`) names a service. Its value says how to build it (upstream `didi 12.0.0 dist/index.js#L350-L356`):

| Recipe | didi does |
|---|---|
| `['type', Class]` | `new Class(...dependencies)` |
| `['factory', fn]` | `fn(...dependencies)`, and keeps the result |
| `['value', x]` | keeps `x` as it is |

The production project's evaluator module has eleven services, all in `__init__` (`src/formjs/extention/evaluations.ts#L15-L41`). The Field Guide's fields module has a service that does nothing but register field types in its constructor (`src/formjs/fields/index.ts#L45-L59`).

## `$inject` names the arguments

```js
class ComputeEvaluator {
  static $inject = ['eventBus', 'form'];
  constructor(eventBus, form) {
    this.form = form;
    eventBus.on('import.done', () => this.run());
    eventBus.on('changed', () => this.run());   // gone with "import only"
  }
}
```

didi reads `$inject` and passes those services in that order (`#L222-L227`). Without `$inject`, it reads the argument names from the constructor's source text (`#L83-L106`). That works in development. A minifier renames `eventBus` to `e`, and the production build fails with `No provider for "e"!` ([the issue](/issues/missing-inject-after-minify)).

Article 1 says a missing `$inject` silently gives `undefined`. It does not: it works until the code is minified. Set `$inject` on every class you register.

What you can ask for in a viewer:

| Name | What it is | Ref |
|---|---|---|
| `eventBus`, `importer`, `fieldFactory`, `formFieldRegistry`, `formFieldInstanceRegistry`, `pathRegistry`, `formLayouter`, `validator` | the core | upstream `@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9754-L9764` |
| `formFields`, `renderer`, `fileRegistry` | field types and rendering | `#L9747-L9752` |
| `expressionLanguage`, `templating`, `conditionChecker` | FEEL | `#L7079-L7084` |
| `translate` | turns a message template into text; replace it to translate the form (since form-js 1.26.0) | `#L45-L57` |
| `form`, `config` | the Form itself, and the options you passed | `#L10078-L10095` |
| `injector` | didi itself | didi `#L140` |

A dotted name reaches into a service: FieldLock asks for `config.renderer` to get the form's container (`src/formjs/extention/FieldLock/FieldLock.ts#L52-L60`; didi `#L156-L183`). The editor has a different list (lesson 1).

## When a service is built

- didi builds **one instance per name** in each injector, the first time something asks for it (`#L185-L200`). Two forms on a page have two event buses and two evaluators.
- Names in `__init__` are asked for at start-up (`#L362-L377`). That happens inside `new Form()`, before the constructor fires `form.init` (upstream viewer `#L665-L669`). So a constructor is the place to subscribe to events.
- A service in no `__init__` is built only when another service injects it, or when you call `form.get('name')`. `form.get('name', false)` returns `undefined` (`null` in form-js 1.21.2, with didi 11) instead of throwing when the name is unknown (didi `#L122-L140`).

That is what the lab showed. With *import only*, the class was still built at start-up and ran once, on `import.done`. Your edit fired `changed` as before, but this service was not listening (`src/book/build/evaluator.ts#L86-L112`).

## Same name, later wins

didi copies each module's keys into one table, in order. A later module with the same name **replaces** the earlier one (`#L425-L446`). That lets you replace a built-in service on purpose, and it lets two modules collide by accident. Lesson 5 shows both.

Article 1 also says Form.js is built on diagram-js. The viewer imports its injector from didi (upstream viewer `#L14`) and ships its own event bus. Version 2.3.0 lists `diagram-js` in its dependencies, but its bundle imports nothing from it; only the type files do. In the production project, only some renderers borrow a small `html` helper from diagram-js.

## What to remember

- A module maps names to recipes (`type`, `factory`, `value`); `__init__` lists the ones to build at start-up.
- Always set `static $inject`; parsed argument names break after minification.
- One instance per name per injector, built on first use; a later module with the same name replaces the earlier one.

## Next

[5 · Start-up order and service name collisions](/book/05-start-up-order-and-service-name-collisions): what the order of modules changes, and what it does not.
