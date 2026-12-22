---
id: lesson/01-editor-viewer-and-why-we-extend-them
title: "Editor, viewer and why we extend them"
kind: lesson
status: article-differs-source-wins
order: 1
part: 1
minutes: 9
summary: "Form.js is two classes that share one thing, the schema: the FormEditor writes it (Palette, canvas, Properties Panel), the Form viewer runs it with data. Each builds its own injector from its own module list, so an extension adds modules to one or both. The production project fixed its lists in two subclasses; the Field Guide passes two module lists."
keywords: [FormEditor, Form, editor, viewer, schema, saveSchema, importSchema, additionalModules, injector, subclass, CustomForm, CustomFormEditor, editorModules, viewerModules, FieldLock, preview, form.rendered, requiredExpression]
sources:
  - type: article
    ref: "A21 Subclassing Form and FormEditor"
    note: "source wins (blueprint §8): the editor loads renderers and properties providers only, no evaluators; the builder preview is a separate viewer; FieldLock, missing from the article, is the last viewer module"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10078-L10095"
    note: "Form._createInjector: [config, form, TranslateModule, CoreModule, ...modules, ...additionalModules]"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10162-L10164"
    note: "the viewer's own modules: expression language, expression field, markdown, viewer commands, repeat render"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L15400-L15419"
    note: "FormEditor._createInjector: the same pattern, with formEditor instead of form"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L15449-L15451"
    note: "the editor's own modules: modeling, editor actions, keyboard, dragging, selection, palette, expression language, markdown, properties panel, render injection, repeat render"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L15323-L15335"
    note: "saveSchema() returns getSchema(): the exported schema"
  - type: source
    ref: "src/formjs/index.ts#L49-L90"
    note: "CustomForm: a fixed module list, then the caller's modules, then FieldLock"
  - type: source
    ref: "src/formjs/index.ts#L106-L126"
    note: "CustomForm.importSchema fires form.rendered after the import and sets isRendered"
  - type: source
    ref: "src/formjs/index.ts#L139-L151"
    note: "an upload helper for task attachments, the one real method the subclass adds"
  - type: source
    ref: "src/formjs/index.ts#L183-L224"
    note: "CustomFormEditor: field renderers and properties providers, no evaluator"
  - type: source
    ref: "src/pages/form/formBuilder/components/FormPreview.tsx#L70-L73"
    note: "the builder's preview is a second viewer (CustomForm), not part of the editor"
  - type: source
    ref: "src/formjs/index.ts#L12-L14 (Field Guide)"
    note: "editorModules and viewerModules: components in both, the runtime and FieldLock in the viewer only"
  - type: source
    ref: "src/lab/FormLab.ts#L43-L75 (Field Guide)"
    note: "the lab: one FormEditor, one Form, each with its own additionalModules"
  - type: source
    ref: "src/lab/FormLab.ts#L135-L164 (Field Guide)"
    note: "the editor's changed event re-imports the editor's schema into the viewer, with the current data"
  - type: sample
    ref: "sample/starter-service-request"
related: [article/21-subclassing-form-and-editor, reference/modules-and-di, reference/field-lock, issue/no-provider-in-editor, issue/field-type-not-registered, sample/starter-service-request, lesson/02-embed-a-form-import-data-submit, lesson/04-modules-and-dependency-injection]
lab:
  type: studio
  sample: starter-service-request
  mode: extended
steps:
  - title: "Pick a field in the editor"
    text: 'In the **Field** list, pick *Minutes spent*. The list selects the field in the **editor**. The Properties Panel on the left belongs to the editor too.'
    check: { kind: selected, field: minutes_spent }
  - title: "Change its label"
    text: 'In **General**, set **Field label** to `Time spent (minutes)`. The editor writes `label` into its schema. A moment later the preview shows the new label: the viewer imported the new schema.'
    check: { kind: schema, field: minutes_spent, path: label, equals: "Time spent (minutes)" }
  - title: "Type a value in the viewer"
    text: 'In the preview, type `30` in *Time spent (minutes)*. The value is in the **viewer''s** data, not in the schema.'
    check: { kind: data, field: minutes_spent, equals: 30 }
  - title: "Watch a rule run"
    text: 'In the preview, set **Priority** to *Low*. *Resolution details* loses its asterisk. Its schema has `requiredExpression: "=priority = \"critical\""`, and a Form Logics module in the viewer evaluates it.'
    check: { kind: state, field: resolution, property: required, equals: false }
  - title: "The editor runs no rules"
    text: 'Click **Editor canvas**. *Resolution details* never has an asterisk there, whatever the priority: the editor only shows the schema. Its module list has no evaluator. Click **Preview** to go back.'
---

# Editor, viewer and why we extend them

Form.js ships two classes that look alike: `FormEditor`, which builds a form, and `Form`, which runs it. They share code, but at runtime they share only one thing: the **schema**, a JSON object. Every extension in this book adds code to one of them, or to both. So first: which one does what?

## What you will do

- Change a field in the editor and watch the viewer pick it up.
- Type a value and see where it is kept.
- Watch a rule that only the viewer runs.

## Two classes, one schema

| | `FormEditor` (`@bpmn-io/form-js-editor`) | `Form` (`@bpmn-io/form-js-viewer`) |
|---|---|---|
| Job | build the form | run the form |
| Takes | a schema | a schema and data |
| Gives back | `saveSchema()`: the schema | `submit()`: data and errors |
| Screen | Palette, canvas, Properties Panel | the fields |

The lab beside this lesson is one of each. The editor's `changed` event makes the lab export the schema and import it into the viewer, with the data the viewer already has (`src/lab/FormLab.ts#L135-L164`):

```js
const editor = new FormEditor({ container: canvas, propertiesPanel: { parent: panel },
  additionalModules: editorModules });
const form = new Form({ container: preview, additionalModules: viewerModules });

await editor.importSchema(schema);
editor.on('changed', () => { form.importSchema(editor.saveSchema(), data); }); // the lab waits 120 ms
```

That is the whole connection. Your label change went editor → schema → viewer. Your `30` stayed in the viewer's data: the schema has no values.

## Two injectors

Each constructor builds its own **injector** (a service container, lesson 4) from a module list. The viewer uses `[config, form, TranslateModule, CoreModule, ...modules, ...additionalModules]` (upstream `@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10078-L10095`). The editor does the same with `formEditor` in place of `form` (upstream `@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L15400-L15419`). Their own `modules` differ too. The editor brings modeling, dragging, selection, the Palette and the Properties Panel (`#L15449-L15451`). The viewer brings the expression language, markdown, viewer commands and repeat render (upstream viewer `#L10162-L10164`).

Three things follow:

- A field type registered only in the viewer is unknown to the editor: it fails with `form field of type <x> not supported` ([the issue](/issues/field-type-not-registered)).
- A service lives in one injector only. The editor has `formEditor`, but no `form` and no `validator` ([the issue](/issues/no-provider-in-editor)).
- Code runs where its module is loaded. The Field Guide loads its rule evaluators in the viewer only (`src/formjs/index.ts#L12-L14`). That is why the canvas never shows the asterisk.

## Why extend them

Form.js knows the built-in field types and the built-in properties. A real project needs more: its own field types, more properties in the panel, rules evaluated while the user types. Each of those is a module you add.

The production project put its module lists in two subclasses (`src/formjs/index.ts#L49-L90`, `#L183-L224`), shortened:

```js
class CustomForm extends Form {
  constructor(options = {}) {
    super({ ...options, additionalModules: [
      /* 15 field and rule modules */
      ...(options.additionalModules || []),
      FieldLockModule               // last: it wraps every registered field
    ] });
  }
  async importSchema(schema, data) {
    const result = await super.importSchema(schema, data);
    this.get('eventBus').fire('form.rendered', { form: this });
    return result;
  }
}
```

The subclasses add three things: a fixed module order, a `form.rendered` event after each import (`#L106-L126`), and one helper method that uploads a file as a task attachment (`#L139-L151`). Form.js already fires `import.done` at the same point, so the new event adds little. The fixed order matters more: FieldLock must come after every module that registers a field (lesson 5).

The Field Guide does not subclass. It exports two lists and passes them in (`src/formjs/index.ts#L12-L14`):

```js
export const editorModules = [FieldsEditorModule, FormLogicsEditorModule];
export const viewerModules = [FieldsViewerModule, FormLogicsRuntimeModule, FieldLockModule];
```

Our advice: pass module lists. Subclass only to add a method, or to make sure no caller can put a module after FieldLock.

Article 21 says the editor loads the evaluators for its preview. In the source it does not: `CustomFormEditor` loads only field renderers and properties providers (`src/formjs/index.ts#L189-L220`). The form builder's preview is a second viewer, a separate `CustomForm` (`src/pages/form/formBuilder/components/FormPreview.tsx#L70-L73`). That is the layout of this lab too: one editor and one viewer.

## What to remember

- The editor writes a schema; the viewer runs a schema with data. The schema is all they share.
- Each has its own injector, built from its own module list. Register a field type in both; register rules in the viewer.
- Extend with `additionalModules`. Subclass only to add a method or to fix the module order.

## Next

[2 · Embed a form: import, data, submit](/book/02-embed-a-form-import-data-submit): the viewer on its own, the way a host page uses it.
