---
id: lesson/09-register-it-see-it-in-the-palette
title: "Register it, see it in the Palette"
kind: lesson
status: article-differs-source-wins
order: 9
part: 2
tracks: [component]
minutes: 10
summary: "A new type is registered by a module whose __init__ service calls formFields.register(type, Component). The editor and the viewer are two injectors with two registries, so both need the module; without it each fails the import with 'form field of type <x> not supported'. The Palette entry comes from the registered config."
keywords: [register, formFields.register, module, __init__, $inject, didi, additionalModules, FormEditor, Form, EditorFormFields, not supported, Palette, label, group, registration order]
sources:
  - type: article
    ref: "A2 Building your first custom field (four layers)"
    note: "source wins (blueprint §8): the article's render module also starts the grid's evaluator and validator, in the editor too; the source registers only the renderer there and loads validation in the viewer only"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L6533-L6553"
    note: "the built-in list and FormFields: register(type, formField) overwrites the map entry"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L8688-L8691"
    note: "FieldFactory: an unregistered type throws 'form field of type <x> not supported'"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L1217-L1224"
    note: "EditorFormFields: the editor's own registry"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L2822-L2837"
    note: "the editor's RenderModule and CoreModule: its own formFields, importer and fieldFactory"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L1571-L1574"
    note: "the Palette collects its entries once, from formFields, when it mounts; search filters that list (L1594-L1597)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L1694-L1709"
    note: "collectPaletteEntries: name || label, group, icon, iconUrl"
  - type: source
    ref: "src/book/build/rating.ts#L88-L92 (Field Guide)"
    note: "the lab's registration module"
  - type: source
    ref: "src/book/build/rating.ts#L114-L117 (Field Guide)"
    note: "the lab's 'Registered in' choice: which injector gets the module"
  - type: source
    ref: "src/formjs/fields/index.ts#L38-L66 (Field Guide)"
    note: "one module for the viewer, one for the editor; the editor gets the new types and the pure renderers"
  - type: source
    ref: "src/formjs/index.ts#L12-L14 (Field Guide)"
    note: "components first, the runtime next, FieldLock last"
  - type: source
    ref: "src/formjs/fieldTypes/gridField/render/index.js#L7-L19"
    note: "the source's render module: a class with $inject ['formFields'] in __init__"
  - type: source
    ref: "src/formjs/fieldTypes/ImageViewField/render/index.js#L5-L17"
    note: "a module loaded in both: the editor has no form service, so a hard dependency throws No provider for form"
  - type: source
    ref: "src/formjs/index.ts#L56-L74"
    note: "the source's viewer module list; the grid validation module is loaded here only (L70)"
  - type: source
    ref: "src/formjs/index.ts#L189-L220"
    note: "the source's editor module list: every render module again, plus the panel modules"
related: [article/02-custom-field-four-layers, article/01-module-system, reference/modules-and-di, reference/components, lesson/07-anatomy-of-a-field-config, lesson/08-write-a-preact-renderer, lesson/11-give-it-its-own-properties-group]
lab:
  type: build
steps:
  - title: "Find it in the Palette"
    text: 'Click **Palette**. *Rating* is under **Selection**, next to the built-in types.'
  - title: "Rename the entry"
    text: 'Set **Palette label** to `Score`. The lab registers the type again, and the Palette shows *Score*.'
    check: { kind: palette, includes: Score }
  - title: "Move it to another group"
    text: 'Set **Palette group** to *Input*. *Score* moves to the Input group.'
    check: { kind: build, path: group, equals: basic-input }
  - title: "Register it in the viewer only"
    text: 'Set **Registered in** to *Viewer only*. The editor cannot import the form: `form field of type <rating> not supported`.'
    check: { kind: labError, includes: "not supported" }
  - title: "Now in the editor only"
    text: 'Set **Registered in** to *Editor only*. The Palette and the canvas work, but the preview fails with the same error.'
    check: { kind: build, path: registerIn, equals: editor }
  - title: "Register it in both and use it"
    text: 'Set **Registered in** to *Editor and viewer*. Click **Preview** and click the 3rd star.'
    check: { kind: data, field: score, equals: 3 }
---

# Register it, see it in the Palette

A renderer with a config is only a function until Form.js knows about it. This lesson registers the Rating type, finds it in the Palette, and breaks the registration on purpose to see the error you get.

## What you will do

- Change the Palette entry from the config.
- Register the type in only one of the two places, and read the error.
- Register it in both and use it.

## A module that registers the type

Form.js is built from didi modules (lesson 4). A module is a plain object. Services named in `__init__` are created when the editor or viewer starts, and their dependencies come from `$inject`. The registration is one such service (`src/book/build/rating.ts#L88-L92`):

```js
class RegisterRating {
  static $inject = ['formFields'];
  constructor(formFields) { formFields.register('rating', Rating); }
}
export const RatingModule = {
  __init__: ['ratingField'],
  ratingField: ['type', RegisterRating]
};

new FormEditor({ container, additionalModules: [RatingModule] });
new Form({ container, additionalModules: [RatingModule] });
```

The original project's render modules have the same shape (`src/formjs/fieldTypes/gridField/render/index.js#L7-L19`).

`formFields.register(type, component)` only writes a map entry (upstream `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L6547-L6549`). The built-ins are registered first, in the constructor, so a later `register` with the same type **replaces** a built-in. Lesson 13 uses that.

## Two registries

The editor and the viewer are two separate injectors. The editor has its own `formFields` service (`EditorFormFields`, upstream `@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L1217-L1224`), its own importer and its own field factory (`#L2822-L2837`). Registering in one does not register in the other.

Both importers call `FieldFactory.create` for every component of the schema. A type that is not in the registry throws (upstream viewer `#L8688-L8691`):

```text
form field of type <rating> not supported
```

| Registered in | Editor (Palette, canvas, panel) | Viewer (the running form) |
|---|---|---|
| both | works | works |
| viewer only | import fails | works (in the lab it is not reached: the preview is built from the editor's schema) |
| editor only | works | import fails |

So the type goes into both module lists. The Field Guide has one module for each side (`src/formjs/fields/index.ts#L52-L66`); the original project repeats every render module in the editor's list (`src/formjs/index.ts#L189-L220`) and the viewer's (`#L56-L74`).

Keep the render module small: it is loaded on both sides. Article 2's grid render module also starts the grid's evaluator and validator. They inject `form`, and the editor has no `form` service, so didi throws `No provider for "form"!` and the editor does not start. The original project explains this in a comment and resolves `form` non-strictly where a module must load in both (`src/formjs/fieldTypes/ImageViewField/render/index.js#L5-L17`). Its grid render module registers only the renderer, and the grid validation module is in the viewer list only (`src/formjs/fieldTypes/gridField/render/index.js#L7-L19`, `src/formjs/index.ts#L70`).

## The Palette entry

The Palette lists every type in the editor's registry, except `default`. It collects the entries **once, when it mounts** (`#L1571-L1574`; the search box only filters that list), from each config: `name || label`, `group`, `icon`, `iconUrl` (`#L1694-L1709`). A module in `additionalModules` registers before the editor renders, so its type is always there. That is also why the lab builds a new editor when you change a choice.

## Where the module goes in the list

Later registrations win, so the order of `additionalModules` matters when two modules register the same type. The Field Guide loads its components first, the runtime next, and FieldLock last, because FieldLock wraps whatever is registered at that moment (`src/formjs/index.ts#L12-L14`; see lesson 34).

## What to remember

- Register a type with a module: a service in `__init__` with `$inject = ['formFields']` that calls `formFields.register(type, Component)`.
- The editor and the viewer each have their own registry; a type missing from one fails that side's import with "not supported".
- The Palette reads `name || label`, `group` and the icon from the config when the editor starts.

## Next

[10 · Values, onChange and value shape](/book/10-values-onchange-and-value-shape): what the value of a field looks like, type by type.
