---
id: reference/modules-and-di
title: Modules and dependency injection (didi)
kind: reference
group: "Architecture"
group_order: 0
status: verified-against-source
summary: How the extension plugs into form-js through didi modules — $inject, __init__, module order in CustomForm and CustomFormEditor, the evaluator start order, why FieldLock loads last, the imageViewPropertiesProvider name collision, and which module files are never loaded.
keywords: [didi, dependency injection, module, $inject, __init__, additionalModules, CustomForm, CustomFormEditor, service name collision, imageViewPropertiesProvider, orphan modules, load order, registerProvider priority]
sources:
  - type: source
    ref: "src/formjs/index.ts#L1-L265"
  - type: source
    ref: "src/formjs/extention/evaluations.ts#L1-L41"
  - type: source
    ref: "src/formjs/extention/index.tsx#L1-L27"
  - type: source
    ref: "src/formjs/extention/Validation/index.js#L1-L17"
  - type: source
    ref: "src/formjs/extention/FieldLock/FieldLock.ts#L141-L144"
  - type: source
    ref: "src/formjs/fieldTypes/ImageViewField/propertiesPanel/index.js#L1-L7"
  - type: source
    ref: "src/formjs/fieldTypes/ImageViewFieldForm/propertiesPanel/index.js#L1-L8"
  - type: source
    ref: "src/formjs/fieldTypes/ImageViewFieldForm/render/index.js#L1-L46"
  - type: upstream
    ref: "didi 12.0.0 dist/index.js#L382-L489 (loadModule overwrites, bootstrap loads all then inits)"
  - type: upstream
    ref: "didi 12.0.0 dist/index.js#L83-L106, #L205-L227 ($inject or parsed argument names)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer 2.3.0 dist/index.es.js#L10078-L10094, #L10162-L10164 (injector and default modules)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor 2.3.0 dist/index.es.js#L15400-L15421, #L15449-L15451"
  - type: upstream
    ref: "@bpmn-io/form-js-editor 2.3.0 dist/index.es.js#L6330-L6342, #L10207, #L10231-L10251 (provider priority)"
  - type: article
    ref: "A1 The module system"
    note: "source wins (blueprint §8): a higher panel priority runs first; a missing $inject makes didi parse argument names, it does not silently give undefined"
  - type: article
    ref: "A21 Subclassing Form/FormEditor"
    note: "source wins (blueprint §8): evaluators run only in the viewer; FieldLock is missing from the article"
  - type: decision
    ref: "Field Guide blueprint §3 (Properties Panel version; Preact + React on one page) and §9 (Not rebuilt)"
related: [reference/field-lock, reference/events, reference/properties-panel-providers, reference/components, reference/known-risks, article/01-module-system, article/21-subclassing-form-and-editor, article/23-full-architecture]
---

# Modules and dependency injection (didi)

form-js builds every `Form` and `FormEditor` from **didi** modules. The extension adds its renderers, properties providers and evaluators as more modules, through `additionalModules`. Two subclasses, `CustomForm` (viewer) and `CustomFormEditor` (editor), fix the module list. `src/formjs/index.ts#L49-L77`, `src/formjs/index.ts#L183-L223`

**Names.** The record autofill modules are called RecordAutoFill here; their source names are in the ref paths.

## At a glance

| Fact | Ref |
|---|---|
| A module is a plain object: `{ __init__: [names], name: ['type', Class] }`. | `src/formjs/extention/evaluations.ts#L15-L41` |
| A class names its dependencies in a static `$inject` array, e.g. `['formFields', 'form', 'eventBus', 'disabledEvaluator', 'readonlyEvaluator', 'config.renderer']`. | `src/formjs/extention/FieldLock/FieldLock.ts#L53-L60` |
| The viewer gets renderers + evaluators + FieldLock; the editor gets renderers + properties providers. **No evaluator runs in the editor.** | `src/formjs/index.ts#L56-L74`, `src/formjs/index.ts#L189-L220` |
| FieldLock is the last viewer module, after the user's own modules. | `src/formjs/index.ts#L72-L73` |
| Two editor modules define the same service name; the later one wins. | `src/formjs/index.ts#L204-L206` |

## didi basics (upstream, didi 12.0.0)

| Rule | What it means here | Ref |
|---|---|---|
| `['type', Class]` builds one instance on first `get`. `['value', x]` stores `x`. | Every evaluator is one instance per form. | upstream `didi dist/index.js#L425-L444` |
| Dependencies come from `$inject`; without it, didi parses the constructor's argument names. | Parsing breaks after minification, so every class sets `$inject`. | upstream `didi dist/index.js#L83-L106`, `#L220-L227` |
| A dotted name such as `config.renderer` resolves the service, then the property. | FieldLock gets the form's container this way. | upstream `didi dist/index.js#L150-L160` |
| `get(name, false)` returns `undefined` for a missing service instead of throwing (`null` in didi 11, which form-js 1.21.2 uses). | The host calls `form.get?.(name, false)?.evaluateAll?.()`. | upstream `didi dist/index.js#L119-L126`; `src/pages/(record detail)/shared/WorkflowForms/SharedFormComponents.tsx#L874-L891` |
| `loadModule` writes `providers[key]` for each key; **a later module with the same key overwrites the earlier one**. | See the collision below. | upstream `didi dist/index.js#L425-L444` |
| `bootstrap` loads **all** modules first, then runs every module's `__init__` in module order. | Constructors in `__init__` run in the order of the `additionalModules` array. | upstream `didi dist/index.js#L475-L489`, `#L342-L357` |
| A module object listed twice is loaded once. | — | upstream `didi dist/index.js#L455-L468` |
| A circular dependency throws. | — | upstream `didi dist/index.js#L167-L170` |

form-js 2.3.0 passes `[{ config }, { form }, TranslateModule, CoreModule, ...modules, ...additionalModules]` to didi (1.21.2 has no `TranslateModule`). `config.renderer.container` is the form's own DOM element. The viewer's default `modules` are expression language, expression field, markdown, viewer commands and repeat render. Upstream `@bpmn-io/form-js-viewer dist/index.es.js#L10078-L10094`, `#L10162-L10164`

The editor does the same with `formEditor` instead of `form`, and its defaults include modeling, dragging, selection, palette and the properties panel. Upstream `@bpmn-io/form-js-editor dist/index.es.js#L15400-L15421`, `#L15449-L15451`

## CustomForm (viewer) module order

`src/formjs/index.ts#L56-L74`

| # | Module | Registers | Ref |
|---|---|---|---|
| 1 | grid render | `gridField` → type `gridfield` | `src/formjs/fieldTypes/gridField/render/index.js#L9-L18` |
| 2 | dropdown render | `dropdownField` → `dropdown` | `src/formjs/fieldTypes/dropdown/render/index.js#L70-L80` |
| 3 | select render | `selectFieldModule` → overrides built-in `select` and `taglist` | `src/formjs/fieldTypes/select/render/index.js#L12-L29` |
| 4 | radio render | `customRadioField` → overrides `radio` | `src/formjs/fieldTypes/radio/render/index.js#L86-L94` |
| 5 | checklist render | `customChecklistField` → overrides `checklist` | `src/formjs/fieldTypes/checklist/render/index.js#L84-L92` |
| 6 | attachment render | `fileUploadField` → `fileupload` | `src/formjs/fieldTypes/attachment/render/index.js#L59-L67` |
| 7 | date-time render | `datetimeField` → overrides `datetime` | `src/formjs/fieldTypes/DateTime/render/index.js#L6-L14` |
| 8 | image list render | `imageViewField` → `newImageView` | `src/formjs/fieldTypes/ImageViewField/render/index.js#L70-L78` |
| 9 | image-form "render" | nothing useful (see below) | `src/formjs/fieldTypes/ImageViewFieldForm/render/index.js#L8-L46` |
| 10 | html render | `customHtmlField` → overrides `html` | `src/formjs/fieldTypes/html/render/index.js#L62-L70` |
| 11 | dynamic list render | `customDynamicListField` → overrides `dynamiclist` | `src/formjs/fieldTypes/dynamicList/render/index.js#L123-L131` |
| 12 | **evaluators** | 11 services (next table) | `src/formjs/extention/evaluations.ts#L15-L41` |
| 13 | date-time validation | `dateTimeValidationEvaluator`, `dateTimeValidationValidator` | `src/formjs/extention/Validation/index.js#L15-L17` |
| 14 | grid validation | grid validation evaluator + validator | `src/formjs/extention/GridFieldValidation/GridFieldValidationModule.js#L7-L9` |
| 15 | table render | `tableField` → overrides `table` | `src/formjs/fieldTypes/table/render/index.js#L68-L76` |
| 16 | `options.additionalModules` | the caller's modules | `src/formjs/index.ts#L72` |
| 17 | **FieldLock** | `fieldLock` | `src/formjs/extention/FieldLock/FieldLock.ts#L141-L144` |

The constructor also creates the `eventBus._pendingFilesRef` expando, and `importSchema` fires `form.rendered` (see `reference/events`). `src/formjs/index.ts#L82-L89`, `src/formjs/index.ts#L106-L126`

## Evaluator start order (`evaluations.ts`)

`__init__` builds the services in this order. `src/formjs/extention/evaluations.ts#L16-L29`

1. `feelContextProvider` (first, so every evaluator can inject it)
2. `latestBindingEvaluator`
3. `bindingEvaluator`
4. `disabledEvaluator`
5. `readonlyEvaluator`
6. `requiredEvaluator`
7. `formDataProvider` (registered, but no code reads it)
8. `persistentEvaluator`
9. `showLatestValueEvaluator`
10. `hideEvaluator`
11. the RecordAutoFill evaluator

The grid validation evaluator is commented out here and registered by its own module instead. `src/formjs/extention/evaluations.ts#L13`, `#L28`, `#L41`

Each constructor subscribes to its events, so listeners are registered in this same order, and on one event (equal priority) LatestBinding's handler runs before Binding's, and Binding's before Disabled's. Most handlers only start a `setTimeout`, so the delays (10–80 ms) decide when the real work runs (see `reference/events`). Upstream `@bpmn-io/form-js-viewer dist/index.es.js#L9834`, `#L8501-L8529`

## Why FieldLock loads last

FieldLock re-registers every lockable field type with a wrapper, once, in its constructor. A type registered after it would not be wrapped. So it comes after the field modules, the evaluators and the caller's modules, and the source marks this with the comment "last: it wraps every registered field". `src/formjs/index.ts#L73`; `src/formjs/extention/FieldLock/FieldLock.ts#L70-L74`. Details in `reference/field-lock`.

## CustomFormEditor (editor) module order

`src/formjs/index.ts#L189-L220`

1. Render + panel pairs: grid, dropdown (with the select render), radio, checklist, attachment, date-time, image list (`#L203-L204`), image form (`#L205-L206`).
2. `autoFillPropertiesProvider` (API AutoFill), `tabTitlePropertiesProvider`. `src/formjs/index.ts#L207-L208`
3. Render + panel pairs: table, html, dynamic list. `src/formjs/index.ts#L209-L214`
4. The Form Logics providers module (`extention/index.tsx`): latest binding, binding, disabled, required, readonly, show latest value, persistent. `src/formjs/index.ts#L215`; `src/formjs/extention/index.tsx#L11-L19`
5. `dateTimeValidationPropertiesProvider`, `hideIfPropertiesProvider`, the RecordAutoFill provider, then the caller's modules. `src/formjs/index.ts#L216-L219`

### Provider priority

Module order decides construction; the **priority** passed to `registerProvider` decides the order in which providers edit the panel groups.

- A provider registers a listener on `propertiesPanel.getProviders` with its priority (default 1000). Higher priority runs first; the panel then applies providers in that order, each one receiving the groups built so far. Upstream `@bpmn-io/form-js-editor dist/index.es.js#L10207`, `#L10231-L10251`, `#L6330-L6342`
- So the form-js default provider (1000, loaded with the editor's own modules) runs first and creates `general`. Extension providers at 1000 (Disabled, Readonly, Required, Persistent, ShowLatestValue, Hide if, RecordAutoFill) run next, then Latest Binding at 750, then the 500s (Binding, field-type panels, validation, tab title, API AutoFill). `src/formjs/extention/LatestBindingEntry/LatestBindingPropertiesProvider.js#L7-L12`, `src/formjs/extention/BindingEntry/PropertiesProvider.js#L8`
- The source comment explains why Latest Binding moved from 2000 to 750: at 2000 it ran before `general` existed. `src/formjs/extention/LatestBindingEntry/LatestBindingPropertiesProvider.js#L7-L11`

## The service-name collision

- The image-list panel module and the image-form panel module both define the service name `imageViewPropertiesProvider`. `src/formjs/fieldTypes/ImageViewField/propertiesPanel/index.js#L4-L7`, `src/formjs/fieldTypes/ImageViewFieldForm/propertiesPanel/index.js#L5-L8`
- The image-form module is loaded later (`#L206` after `#L204`), so its class wins for **both** `__init__` entries. `src/formjs/index.ts#L204-L206`; upstream `didi dist/index.js#L405-L424`, `#L455-L470`
- Result (derived): the image-list provider class (`ImageViewField/propertiesPanel/ImageViewPropertiesProvider.js`, priority 500, with the image-size and file-limit entries) is never built, so those entries never show in the editor. `src/formjs/fieldTypes/ImageViewField/propertiesPanel/ImageViewPropertiesProvider.js#L13-L48`
- Separately, `ImageViewFieldForm/render/index.js` exports a **properties provider class**, not a module, and it is passed to both `CustomForm` and `CustomFormEditor`. didi reads only the class's own keys (`$inject`), so it registers nothing usable (derived). `src/formjs/fieldTypes/ImageViewFieldForm/render/index.js#L8-L10`, `#L44-L46`; `src/formjs/index.ts#L65`, `#L205`

## Orphaned modules and services

No file imports these (checked by search), or they are registered but never read.

| File | What it is | Ref |
|---|---|---|
| `fieldTypes/{number,textarea,textfield}/propertiesPanel/index.js` | per-type autofill provider modules | `src/formjs/fieldTypes/number/propertiesPanel/index.js#L6-L7` |
| `fieldTypes/gridField/render/GridFieldEditorModule.js` + `render/GridFieldPropertiesProvider.js` | an older grid panel module | `src/formjs/fieldTypes/gridField/render/GridFieldEditorModule.js#L18-L19` |
| `extention/FeelRuntimeEvaluator/(record auto-fill evaluator module).js` | a second registration of the RecordAutoFill evaluator | `src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator module).js#L6-L7` |
| `RequiredValidator.js`, `FeelValidator.js` | validators, never registered | `src/formjs/extention/FeelRuntimeEvaluator/RequiredValidator.js#L11-L19`, `src/formjs/extention/FeelRuntimeEvaluator/FeelValidator.js#L19-L28` |
| `utils/ConditionChecker.js`, `utils/schemaSerializer.js` | helpers with no importer | `src/formjs/utils/ConditionChecker.js#L63-L100` |
| `fieldTypes/common/render/AutoFillFieldRenderer.js` | the only reader of `<key>_label` | `src/formjs/fieldTypes/common/render/AutoFillFieldRenderer.js#L94` |
| `logics/Useformlogicengine1.ts` | an older logic engine (uses `eval`) | `src/formjs/logics/Useformlogicengine1.ts#L559` |
| `extention/Validation/ValidationRulesGroup.js` | a validation group (its entry file is used only by it) | `src/formjs/extention/Validation/ValidationRulesGroup.js#L1` |
| `formDataProvider` | registered in `evaluations.ts`, no consumer | `src/formjs/extention/evaluations.ts#L23`, `#L36` |

## In the Field Guide rebuild (decision)

- Same didi pattern and the same order rules: context provider first, FieldLock last. (Blueprint §10 "FieldLock (kept exactly)".)
- Each lab loads only the modules its lesson needs. (Blueprint §3 "Learning first".)
- The editor imports the real `@bpmn-io/properties-panel` that the form-js editor depends on, not the copied 4,420-line file. (Blueprint §3 "Properties Panel version".)
- One Preact instance is shared by form-js and every custom renderer; React only inside islands. (Blueprint §3 "Preact + React on one page".)
- Orphaned files are not rebuilt; they are listed once as "dead code we found". The duplicate service name is not repeated. (Blueprint §9 "Not rebuilt".)
