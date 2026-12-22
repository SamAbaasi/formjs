---
id: issue/missing-inject-after-minify
title: "No provider for \"e\"! only in the production build"
kind: issue
status: verified-against-source
order: 14
area: Registration & DI
symptom: "npm run dev works, but the minified build throws Error: No provider for \"e\"! (Resolving: myField -> e), or asks for formFields2."
seen: "2 GitHub issues, 2022 to 2024 · 1 forum thread known only from a search excerpt · the official example still has a class without $inject"
summary: "Without a $inject array, didi reads the constructor's parameter names, and minifiers or bundlers rename them. Give every class you register in a module an explicit $inject list; renderers are components, so they need none."
keywords: ["No provider for \"e\"!", "No provider for \"formFields2\"!", "Resolving:", $inject, static $inject, didi, minify, minifier, terser, esbuild, production build, parameter names, fileUploadField, validator, works in dev]
sources:
  - type: community
    ref: "No provider for \"e\" after a production build: first in form-js's own Validator, fixed in 0.7.1; 2024 follow-ups for a custom field (bpmn-io/form-js#240, 2022, closed)"
    url: "https://github.com/bpmn-io/form-js/issues/240"
  - type: community
    ref: "The official example in production mode: rangeField -> e; a user answers with a $inject line (bpmn-io/form-js-examples#11, 2024, closed)"
    url: "https://github.com/bpmn-io/form-js-examples/issues/11"
  - type: community
    ref: "Properties panel cannot be extended, quotes the formFields2 error (forum.bpmn.io, about 2024)"
    url: "https://forum.bpmn.io/t/formjs-properties-panel-cannot-be-extended/10917"
    note: "unverified: read from a search excerpt only; the only source for the formFields2 variant"
  - type: community
    ref: "Official custom-components example, render/index.js: CustomFormFields has no $inject (bpmn-io/form-js-examples, default branch read 2026-12)"
    url: "https://github.com/bpmn-io/form-js-examples/blob/master/custom-components/app/extension/render/index.js"
  - type: history
    ref: "Project history: no fix commit"
    note: "two renderer components carried a $inject list, which has no effect"
  - type: upstream
    ref: "didi@12.0.0 dist/index.js#L83-L105 (parseAnnotations reads parameter names from the function's source text)"
  - type: upstream
    ref: "didi@12.0.0 dist/index.js#L222 (const inject = fn.$inject || parseAnnotations(fn))"
  - type: upstream
    ref: "didi@12.0.0 dist/index.js#L124-L133, #L142-L146 (the error text, reproduced here with form-js-viewer 2.3.0 in a bundle minified by esbuild)"
  - type: source
    ref: "src/formjs/fields/index.ts#L45-L50 (registerFields: static $inject on the registering class) (Field Guide)"
related: [reference/modules-and-di, article/01-module-system, issue/no-provider-in-editor, issue/field-type-not-registered]
---

# No provider for "e"! only in the production build

## What you see

- Everything works with the dev server.
- The production build throws when the form is created, or on import or submit, depending on when your class is first needed: `Error: No provider for "e"! (Resolving: myField -> e)`. Reports name `rangeField -> e`, `fileUploadField -> e` and `validator -> e`.
- One forum thread, known here only from a search excerpt, shows a variant that asks for `formFields2`.

## Why it happens

form-js builds its services with **didi**. When didi creates a class, it takes the dependency names from `fn.$inject`. If there is none, it reads the constructor's **parameter names** from the function's source text.

```js
class MyField { constructor(formFields) { /* … */ } }   // didi asks for "formFields"
// after minification:
class a { constructor(e) { /* … */ } }                  // didi asks for "e"
```

Minifiers rename parameters to short names. A bundler does the same to avoid a name clash, even without minification. We bundled such a class with esbuild and form-js 2.3.0, next to a module that has a variable called `formFields`. The parameter became `formFields3`, and the viewer threw `No provider for "formFields3"!`. That is how a variant such as `formFields2` can arise. didi then asks for a service that does not exist. The same bundle, minified, gives exactly `No provider for "e"! (Resolving: myField -> e)`.

One case is silent in 2.3.0. didi 12 treats a parameter with a default value as optional. So `constructor(e = null)` without `$inject` gets `null` and no error, and your class fails later. didi 11 in 1.21.2 throws there.

The official custom-components example still registers its `CustomFormFields` class without `$inject` (read on its default branch, December 2026). Its webpack config runs in development mode, so it never minifies. Code copied from it works in development and breaks in production (form-js-examples#11). form-js had the same bug in its own `Validator`; version 0.7.1 fixed it by declaring the dependencies (form-js#240).

The opposite mistake also appears: one production project put a `$inject` list on renderer components. That does nothing. Renderers are components that form-js renders, not services that didi creates.

## The fix

Give every class that a module registers an explicit list, in the same order as the constructor's parameters:

```js
class MyFields {
  constructor(formFields, eventBus) {
    formFields.register('myfield', MyField);
  }
}
MyFields.$inject = ['formFields', 'eventBus'];

class MyPropertiesProvider {
  static $inject = ['propertiesPanel'];          // the class-field form works too
  constructor(propertiesPanel) {
    propertiesPanel.registerProvider(this, 500);
  }
}

export const MyModule = {
  __init__: ['myFields', 'myPropertiesProvider'],
  myFields: ['type', MyFields],
  myPropertiesProvider: ['type', MyPropertiesProvider]
};
```

In the same minified bundle, a class with a `$inject` list worked in the viewer and in the editor, and a class with `static $inject` worked in the editor.

## How to check

Build with minification and open the built app. The form imports and submits with no `No provider` error. To catch it earlier, search your modules for `['type', X]` entries whose class has no `$inject`.

## In this site

The class that registers the Field Guide components declares `static $inject = ['formFields']`, and so does every service in the runtime and editor modules; see [Modules and dependency injection](/docs/reference/modules-and-di).

## Asked in the community

- [Formjs Viewer: Error in production build - onSubmit and onChange](https://github.com/bpmn-io/form-js/issues/240) (closed)
- [Can't build custom components in production mode](https://github.com/bpmn-io/form-js-examples/issues/11) (closed)
- [Form-js properties panel cannot be extended](https://forum.bpmn.io/t/formjs-properties-panel-cannot-be-extended/10917) (forum thread, state not checked)
