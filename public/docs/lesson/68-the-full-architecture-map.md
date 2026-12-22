---
id: lesson/68-the-full-architecture-map
title: "The full architecture map"
kind: lesson
status: article-differs-source-wins
order: 68
part: 10
minutes: 12
summary: "The whole system on one page: the editor writes a schema, the viewer runs it, the host feeds it and receives the data. Each layer is a list of didi modules: fields in both, panel providers in the editor, the runtime and FieldLock (last) in the viewer. One edit walks through every layer, and the lab follows it step by step."
keywords: [architecture, map, editor, viewer, host, modules, additionalModules, didi, formFields, Properties Panel provider, Form Logics, runtime, evaluators, FieldLock, validation, submit, subclass, CustomForm, CustomFormEditor, form.rendered, saveSchema, importSchema]
sources:
  - type: article
    ref: "A21 Subclassing Form and FormEditor"
    note: "source wins (blueprint §8): the editor loads renderers and panel providers only, the runtime evaluators come from one module, FieldLock is the last viewer module"
  - type: article
    ref: "A23 The Full Architecture"
    note: "source wins: nine evaluators plus the context provider, two registered validator pairs, FieldLock; no uploadPendingFiles"
  - type: source
    ref: "src/formjs/index.ts#L49-L90"
    note: "the source viewer subclass: its module list, the caller's modules, FieldLock last"
  - type: source
    ref: "src/formjs/index.ts#L106-L126"
    note: "importSchema fires form.rendered"
  - type: source
    ref: "src/formjs/index.ts#L183-L224"
    note: "the source editor subclass: renderers and panel providers, no evaluators"
  - type: source
    ref: "src/formjs/index.ts#L12-L14 (Field Guide)"
    note: "two module lists, no subclass; FieldLock last"
  - type: source
    ref: "src/formjs/fields/index.ts#L45-L66 (Field Guide)"
    note: "one fields module per side; the editor gets the new types and the pure renderers"
  - type: source
    ref: "src/formjs/editor/FormLogicsPropertiesProvider.ts#L27-L35 (Field Guide)"
    note: "the Form Logics panel provider, priority 500"
  - type: source
    ref: "src/formjs/runtime/index.ts#L23-L60 (Field Guide)"
    note: "the runtime module and the FieldLock module"
  - type: source
    ref: "src/formjs/runtime/FormLogicsRuntime.ts#L26-L68 (Field Guide)"
    note: "value writers, one context, boolean rules, date rules; then formLogics.evaluated"
  - type: source
    ref: "src/formjs/runtime/FieldLock.ts#L40-L48 (Field Guide)"
    note: "FieldLock re-registers every field type wrapped"
  - type: source
    ref: "src/lab/FormLab.ts#L46-L65 (Field Guide)"
    note: "the lab: one editor, one viewer; an editor change schedules a preview"
  - type: source
    ref: "src/lab/FormLab.ts#L135-L164 (Field Guide)"
    note: "the preview imports the editor's saved schema with the current data"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10078-L10095"
    note: "the injector: config, form, the core module, the default modules, then additionalModules"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9978-L10006"
    note: "validate() on submit"
  - type: sample
    ref: "sample/starter-service-request"
related: [article/21-subclassing-form-and-editor, article/23-full-architecture, reference/modules-and-di, reference/events, reference/field-lock, reference/properties-panel-providers, reference/components, lesson/64-feeding-host-context-and-re-evaluating]
lab:
  type: studio
  sample: starter-service-request
  mode: extended
steps:
  - title: "Editor: select a field"
    text: 'Pick *Approver note* in the field picker. Selection is an editor service; the Properties Panel listens to it and asks every provider for groups.'
    check: { kind: selected, field: approver_note }
  - title: "Panel: change the schema"
    text: 'In **Form Logics**, replace the **Read only** rule with `status = "open"`. The entry comes from the Form Logics provider; it writes `readonlyExpression` into the schema.'
    check: { kind: schema, field: approver_note, path: readonlyExpression, equals: '=status = "open"' }
  - title: "Viewer: the rule runs"
    text: 'Look at the preview: the note is read-only, because Status is Open. The lab re-imported the schema into the viewer, the runtime ran the Readonly evaluator, and FieldLock passed the lock to the input.'
    check: { kind: state, field: approver_note, property: readonly, equals: true }
  - title: "Runtime: one change, one run"
    text: 'In the preview, set **Status** to Closed. One `changed` event, one run of the rules: the note is editable again.'
    check: { kind: state, field: approver_note, property: readonly, equals: false }
  - title: "Validation: submit"
    text: 'Type `-5` in **Minutes spent** and click **Submit**. Form.js validates every field instance; the minimum of 0 fails.'
    check: { kind: submitErrors, includes: minutes_spent }
  - title: "Host: what leaves the form"
    text: 'With no errors, `submit()` returns the data, and the host completes its task (lesson 65). Nothing in the form talks to a server.'
---

# The full architecture map

Lessons 1 to 67 built the pieces one at a time. This lesson puts them on one map and follows a single edit through all of them. Use it to find where a new feature belongs, and where a bug can hide.

## What you will do

- Walk one change from the editor to the viewer to the host.
- See which module list each piece is in, and why the order matters.
- Compare the source's subclasses with the Field Guide's plain module lists.

## The map

```text
            EDITOR (FormEditor)                              VIEWER (Form)
  ┌──────────────────────────────────────┐        ┌──────────────────────────────────────────┐
  │ Palette · canvas · selection         │        │ formFields: built-ins + your types       │
  │ formFields: your types (pure render) │ schema │ Form Logics runtime                      │
  │ Properties Panel                     │──JSON─▶│   value writers → context → rules        │
  │   providers: field groups,           │        │ FieldLock (last: wraps every field)      │
  │   Form Logics group (fx entries)     │        │ validate() · submit()                    │
  └──────────────────────────────────────┘        └───────────────▲──────────────┬───────────┘
                                                                  │              │
                                     record.context.set, data, readOnly    { data, errors }
                                                                  │              ▼
                                                        HOST (your page: task, record, engine)
```

Each box is a list of didi modules (lesson 4). Form.js builds one injector per side from its config, the form itself, its core module, its default modules and then your `additionalModules` (upstream `@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10078-L10095`).

| Layer | Field Guide modules | Taught in |
|---|---|---|
| fields | `FieldsEditorModule`, `FieldsViewerModule` (`src/formjs/fields/index.ts#L45-L66`) | Part 2, Part 9 |
| panel | `FormLogicsEditorModule`, a provider at priority 500 (`src/formjs/editor/FormLogicsPropertiesProvider.ts#L27-L35`) | Part 3, Part 5 |
| runtime | `FormLogicsRuntimeModule`: the context provider, the record service, the evaluators and one scheduler (`src/formjs/runtime/index.ts#L23-L54`) | Parts 4, 6, 8 |
| lock | `FieldLockModule`, last (`src/formjs/runtime/index.ts#L56-L60`) | lesson 40 |
| validation | Form.js `validate()` plus the rule evaluators | Part 7 |
| host | your page; in the lab, a mock record service | lessons 64, 65 |

## One edit, every layer

The lab is one real editor and one real viewer. When the editor's schema changes, the lab saves it and imports it into the viewer with the current data (`src/lab/FormLab.ts#L65`, `#L135-L164`). The steps follow that path:

1. **Editor.** Selecting a field asks every panel provider for its groups.
2. **Panel.** An fx entry writes `readonlyExpression`; the schema is the only thing that crosses to the viewer.
3. **Viewer.** On import, and on every `changed`, the runtime runs the value writers, builds one FEEL context, then runs the rules: Hide first, then Disabled, Read-only, Required and the rest (`src/formjs/runtime/FormLogicsRuntime.ts#L26-L68`).
4. **Lock.** FieldLock registered a wrapper for every field type at start-up (`src/formjs/runtime/FieldLock.ts#L40-L48`). The wrapper reads the evaluators' states and passes `readonly` or `disabled` to the field.
5. **Validation.** `submit()` validates every field instance and returns `{ data, errors }` (upstream `#L9978-L10006`).
6. **Host.** The host decides what to do with the data.

## Order is architecture

Later registrations win, so the order of a module list is a design decision:

- fields first: they register types;
- the runtime next: it reads the schema, not the components;
- FieldLock last: it wraps whatever is registered at that moment (`src/formjs/index.ts#L12-L14`).

The editor never gets the runtime or FieldLock. The editor has no `form` service (lesson 9), and a designer must be able to type into a field that a rule would lock.

## Subclass or module lists?

Article 21 subclasses both classes. The source does too: `CustomForm` adds its module list with the caller's modules and FieldLock last (`src/formjs/index.ts#L49-L90`), and fires `form.rendered` after `importSchema` (`#L106-L126`); `CustomFormEditor` adds renderers and panel providers only, no evaluators (`#L183-L224`). Article 21 says the editor loads the evaluators for its preview; the source does not, and article 23 counts five evaluators where the source has nine plus a context provider.

The Field Guide keeps the plain `Form` and `FormEditor` and exports two arrays instead (`src/formjs/index.ts#L12-L14`). You get the same result without inheriting from internal classes, and the order is visible in one place. The "rendered" signal is not needed: Form.js fires `import.done`, and the runtime fires `formLogics.evaluated` after every run.

## What to remember

- Editor and viewer are two injectors; only the schema crosses between them, and only data and events cross to the host.
- Each layer is a module list: fields in both, panel providers in the editor, the runtime and FieldLock (last) in the viewer.
- To place a new feature, ask which layer owns it: a type, a panel entry, a runtime rule, or the host.

## Next

[69 · API AutoFill: from host hook to module](/book/69-api-autofill-from-host-hook-to-module): moving a feature from the host layer into the runtime layer.
