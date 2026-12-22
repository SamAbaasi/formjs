---
id: issue/no-provider-in-editor
title: "Works in the viewer, but the editor says No provider for \"form\"!"
kind: issue
status: verified-against-source
order: 8
area: Registration & DI
symptom: "The form builder fails to start with Error: No provider for \"form\"! (Resolving: myFields -> form), or a panel entry throws No provider for \"debounceInput\"!, while the same code works in the viewer."
seen: "7 fix commits in one project; one came back after 9 months · no GitHub thread on this exact error was found"
summary: "The viewer and the editor are two injectors with different services: the editor has formEditor and debounce, but no form, validator or viewerCommands, and lookups are strict by default. Inject only what both have, ask for the rest with injector.get(name, false) or getService(name, false), and use the names form-js really registers."
keywords: ["No provider for", "No provider for \"form\"!", "No provider for \"debounceInput\"!", "Resolving:", formEditor, debounce, debounceInput, useService, usePropertiesPanelService, FormContext, getService, injector.get, strict, viewerCommands, validator, formFieldInstanceRegistry, editor canvas, stub, viewer vs editor]
sources:
  - type: community
    ref: "A report on another topic that quotes the editor bundle's export list, with useService and usePropertiesPanelService (bpmn-io/form-js#930, 2023)"
    url: "https://github.com/bpmn-io/form-js/issues/930"
  - type: community
    ref: "Official custom-components example: the renderer reads FormContext (bpmn-io/form-js-examples)"
    url: "https://github.com/bpmn-io/form-js-examples/tree/master/custom-components"
  - type: history
    ref: "Project history: 3 fix commits, 2025-12 to 2026-09"
    note: "a field module loaded into both injectors injected form; the dependency was removed, came back with a new feature nine months later, and was then replaced with a non-strict injector lookup"
  - type: history
    ref: "Project history: 4 fix commits, 2025-10 to 2026-08"
    note: "panel entries asked for a debounce service under a name another bpmn-io library uses; strict lookups threw before the fallback ran; 18 call sites were switched to the editor's debounce with strict off"
  - type: community
    ref: "bpmn-js-properties-panel source: its entries call useService('debounceInput') (bpmn-io/bpmn-js-properties-panel)"
    url: "https://github.com/bpmn-io/bpmn-js-properties-panel/blob/main/src/provider/bpmn/properties/IdProps.js"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9772-L9789, #L7513, #L9496-L9499 (the viewer injector gets config, form, the core module and your modules; viewerCommands, formFieldInstanceRegistry and validator are registered only here)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L14714-L14733 (the editor injector gets config, formEditor, the core module and your modules)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L2604-L2625, #L2828-L2830 (on the canvas getService('form') is a stub; debounce is registered as 'debounce')"
  - type: upstream
    ref: "didi@11.0.1 dist/index.js#L118-L127, #L136-L140 (strict false returns null; otherwise No provider for … (Resolving: …))"
  - type: source
    ref: "src/formjs/fields/core.ts#L25-L38 (useService, useInViewer), src/formjs/editor/entries.ts#L49-L51 (useDebounce) (Field Guide)"
related: [reference/modules-and-di, article/01-module-system, article/21-subclassing-form-and-editor, issue/missing-inject-after-minify, issue/field-type-not-registered]
---

# Works in the viewer, but the editor says No provider for "form"!

## What you see

- The viewer works. The builder throws as it starts: `Error: No provider for "form"! (Resolving: myFields -> form)`.
- A panel entry throws `No provider for "debounceInput"!`, or silently has no debounce.
- `import { useService } from '@bpmn-io/form-js-viewer'` gives `undefined`, or the bundler reports a missing export.

## Why it happens

`Form` and `FormEditor` each build their own didi injector. The viewer adds the service `form`. The editor adds `formEditor` and never `form`. A class that lists `'form'` in `$inject` and is loaded into both will throw in the editor, because didi resolves `$inject` strictly. In one production project the fix removed that dependency. Nine months later a new feature added it back, and the builder broke again.

Other names differ too:

- The editor's debounce service is called `debounce`. There is no `debounceInput` in form-js-editor 1.21.2. That name belongs to another bpmn-io library: the entries of bpmn-js-properties-panel call `useService('debounceInput')`.
- Viewer services such as `validator`, `viewerCommands` and `formFieldInstanceRegistry` do not exist in the editor.
- Lookups are strict by default, so `useService('debounceInput') ?? fallback` throws before `??` runs.

The hooks also differ by package. The viewer exports `FormContext`, but not its own `useService` hook. The editor exports `useService` (editor context) and `usePropertiesPanelService` (panel context). On the editor canvas, your renderer gets a `FormContext` whose `getService('form')` returns a stub with only `_getState()` (empty data, `disabled: true`). Every other name comes from the editor injector. So in a renderer, `getService('form', false)` is never `null`, and it cannot tell you where you are.

## The fix

Inject only what both injectors have. Ask for the rest without strict mode, and guard the `null`:

```js
class MyFields {
  constructor(formFields, injector) {
    formFields.register('myfield', MyField);
    this.form = injector.get('form', false);            // null in the editor
  }
}
MyFields.$inject = ['formFields', 'injector'];

// in a renderer (viewer and editor canvas)
const { getService } = useContext(FormContext);
const commands = getService('viewerCommands', false);  // null on the canvas

// in a properties panel entry
const debounce = usePropertiesPanelService('debounce', false) ?? ((fn) => fn);
```

Or split the modules: register renderers in both, and put every service that needs `form` in a viewer-only module.

## How to check

Create a `FormEditor` with the same `additionalModules` as your `Form`. It starts with no `No provider` error. Then search the `$inject` lists of shared modules for `'form'`.

## In this site

`useService` in `src/formjs/fields/core.ts` always asks with strict mode off. `useInViewer()` next to it tests for `formEditor`, because the canvas answers `form` with the stub. The class that registers the fields injects only `formFields`, and every class that needs `form` sits in a viewer-only module; see [Modules and dependency injection](/docs/reference/modules-and-di).

## Asked in the community

- [FormEditor.saveSchema is not a function](https://github.com/bpmn-io/form-js/issues/930) (closed)
