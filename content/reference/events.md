---
id: reference/events
title: Events (event bus and DOM)
kind: reference
group: "Architecture"
group_order: 1
status: verified-against-source
summary: Every event the extension listens to or fires — form-js built-ins (form.init, import.done, changed, submit, field.updated), the custom *.states.changed events, the host's record.context.set / record.variables.set, the one DOM CustomEvent, editor-only events that never fire in the viewer, and the expando properties stored on the event bus.
keywords: [eventBus, events, form.init, import.done, changed, submit, field.updated, form.rendered, propertiesPanel.updated, disabled.states.changed, readonly.states.changed, record.context.set, record.variables.set, CustomEvent, dropdown:labelSelected, _pendingFilesRef, _nativeContext, debounce, setTimeout]
sources:
  - type: source
    ref: "src/formjs/index.ts#L76-L134"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L30-L140"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L30-L90"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L20-L58"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/LatestBindingEvaluator.js#L38-L70"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L32-L60"
  - type: source
    ref: "src/formjs/extention/FieldLock/FieldLock.ts#L4"
  - type: source
    ref: "src/formjs/components/FormApiSingleSelectDropdown/FormApiSingleSelectDropdown.tsx#L346-L356"
  - type: source
    ref: "src/pages/(record detail)/shared/WorkflowForms/SharedFormComponents.tsx#L862-L932"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer 2.3.0 dist/index.es.js#L9825-L9834 (form.init fires in the constructor)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer 2.3.0 dist/index.es.js#L9874-L9897 (importSchema → changed, then import.done)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer 2.3.0 dist/index.es.js#L10151-L10157 (changed carries the whole state, no field)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer 2.3.0 dist/index.es.js#L10109-L10138 (field.updated payload)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer 2.3.0 dist/index.es.js#L8501-L8529 (listener priority)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor 2.3.0 dist/index.es.js#L6310 (propertiesPanel.updated, editor only)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor 2.3.0 dist/index.es.js#L6728-L6771 (drag.start / drag.end / drag.cancel)"
  - type: article
    ref: "A15 Event bus"
    note: "source wins (blueprint §8): two custom events are missing from the article's list; one global DOM event is never cleaned up"
  - type: decision
    ref: "Field Guide blueprint §10 (fx, FEEL & evaluators) and §12 (host integration vocabulary)"
related: [reference/modules-and-di, reference/feel-context, reference/field-lock, reference/evaluator-disabled, reference/evaluator-readonly, reference/evaluator-required, reference/evaluator-binding, reference/evaluator-latest-binding, reference/evaluator-record-autofill, reference/known-risks, article/15-event-bus-communication-layer]
---

# Events (event bus and DOM)

form-js gives every form one `eventBus` service (from diagram-js). The extension's evaluators use it in three ways: they **listen** to form-js events to know when to re-run, they **fire** their own `*.states.changed` events, and they accept data from the host page through two custom events.

**Names.** The host events are called `record.context.set` and `record.variables.set` here, and the evaluator RecordAutoFill. The source uses a domain word in their place; the original names are at the ref lines.

## At a glance

| Event | Fired by | Main listeners | Ref |
|---|---|---|---|
| `form.init` | form-js, in the `Form` constructor | almost every evaluator (timed first run) | upstream `@bpmn-io/form-js-viewer dist/index.es.js#L9834` |
| `import.done` | form-js `importSchema` | LatestBinding | upstream `dist/index.es.js#L9874-L9897`; `src/formjs/extention/FeelRuntimeEvaluator/LatestBindingEvaluator.js#L45` |
| `changed` | form-js `_setState` (every state change) | all evaluators, several field wrappers | upstream `dist/index.es.js#L10151-L10157` |
| `form.rendered` | the extension's `CustomForm.importSchema` | Required, Hide, Persistent, ShowLatestValue | `src/formjs/index.ts#L106-L126` |
| `submit` | form-js `submit()` | Required, DateTimeValidation validator | upstream `dist/index.es.js#L9904-L9922` |
| `disabled.states.changed`, `readonly.states.changed` | Disabled, Readonly | FieldLock | `src/formjs/extention/FieldLock/FieldLock.ts#L4` |
| `record.context.set` | host page | FeelContextProvider, LatestBinding, RecordAutoFill | `src/pages/(record detail)/shared/WorkflowForms/SharedFormComponents.tsx#L866-L869` |
| `record.variables.set` | host page | LatestBinding | `src/pages/(record detail)/shared/WorkflowForms/SharedFormComponents.tsx#L870-L872` |
| `dropdown:labelSelected` (DOM) | API single-select dropdown | Binding (on `document`) | `src/formjs/components/FormApiSingleSelectDropdown/FormApiSingleSelectDropdown.tsx#L346-L356` |

## form-js events the extension relies on

| Event | When (upstream 2.3.0) | Payload | Ref |
|---|---|---|---|
| `form.init` | At the end of the `Form` constructor, **before any schema is imported**. Evaluators therefore wait with `setTimeout`. | none | upstream `@bpmn-io/form-js-viewer dist/index.es.js#L9825-L9834` |
| `changed` | Every `_setState` call, including the one inside `importSchema` and every keystroke. | the **whole state** `{ initialData, data, properties, errors, schema }`, **no `field` key** | upstream `dist/index.es.js#L10151-L10157` |
| `import.done` | After `importSchema` set the state (also on error, with `error`). | `{ warnings }` or `{ error, warnings }` | upstream `dist/index.es.js#L9874-L9897` |
| `submit` | `form.submit()`, after `presubmit`; throws if the form is read-only. | `{ data, errors }` | upstream `dist/index.es.js#L9905-L9921` |
| `signal` | A click on a button with `action: 'signal'` (new in 2.3.0; the extension does not use it). | `{ name, data, path }` | upstream `dist/index.es.js#L9936-L9973` |
| `field.updated` | `_update` after a field value changes. | `{ field, indexes, fieldInstance, value }` | upstream `dist/index.es.js#L10109-L10138` |

Listener order: a higher priority runs first; equal priority keeps the order of registration (default 1000). No extension listener sets a priority. Upstream `@bpmn-io/form-js-viewer dist/index.es.js#L8501-L8529`

## Who listens, with which delay

All delays are `setTimeout` in milliseconds. "pp.updated" is `propertiesPanel.updated`.

| Service | `form.init` | `changed` | other | Ref |
|---|---|---|---|---|
| Disabled | 50 | 10 | pp.updated 50 | `src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L32-L50` |
| Readonly | yes | 10 | pp.updated 50 | `src/formjs/extention/FeelRuntimeEvaluator/ReadonlyEvaluator.js#L13-L19` |
| Required | yes | **50** | `drag.start`, `drag.end`, `drag.canceled`, pp.updated, `form.rendered`, `submit` | `src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L32-L90` |
| Hide | yes | 10 | pp.updated, `form.rendered` | `src/formjs/extention/FeelRuntimeEvaluator/HideEvaluator.js#L30-L58` |
| Persistent | yes | 10 | pp.updated, `form.rendered` | `src/formjs/extention/FeelRuntimeEvaluator/PersistentEvaluator.js#L30-L58` |
| ShowLatestValue | yes | 10 | pp.updated, `form.rendered` | `src/formjs/extention/FeelRuntimeEvaluator/ShowLatestValueEvaluator.js#L30-L58` |
| Binding | yes | 10 | DOM `dropdown:labelSelected` | `src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L21-L58` |
| LatestBinding | 60 | 10 | `import.done` 80, `record.variables.set` 20, `record.context.set` 20 | `src/formjs/extention/FeelRuntimeEvaluator/LatestBindingEvaluator.js#L40-L70` |
| RecordAutoFill | 50 (builds its watch map) | yes, checks **all** data keys | `record.context.set`, pp.updated | `src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L34-L60` |
| DateTimeValidation evaluator | 50 | gated on `event.field` | pp.updated | `src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L63-L90` |
| DateTimeValidation validator | yes | — | `datetime.validation.changed`, `submit` | `src/formjs/extention/Validation/DateTimeValidationValidator.js#L11-L25` |
| Grid validation evaluator / validator | yes | yes | pp.updated | `src/formjs/extention/GridFieldValidation/GridFieldValidationEvaluator.js#L15-L42`, `src/formjs/extention/GridFieldValidation/GridFieldValidationValidator.js#L9` |
| FormDataProvider | — | yes | — | `src/formjs/extention/FormDataProvider.js#L12` |
| FieldLock (per rendered field) | — | — | `disabled.states.changed`, `readonly.states.changed` | `src/formjs/extention/FieldLock/FieldLock.ts#L95-L102` |

Notes:

- **The date-validation gate never filters.** It skips work unless `!field || isDateTimeField(field.id)`, but `changed` has no `field`, so it re-runs on every change. `src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L69-L80`; upstream `dist/index.es.js#L10151-L10157`
- **RecordAutoFill treats every data key as changed** on each `changed` event, because it reads `Object.keys(event.data)`. `src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L42-L52`
- **Nothing unsubscribes.** Evaluators never call `off`, and `CustomForm.destroy` only calls the base `destroy`. `src/formjs/index.ts#L131-L134`
- Field wrappers also listen to `changed`: dropdown (`#L13`, plus `form.init` `#L27`), table (`#L12`, `#L26`), radio, checklist, html (on/off inside the component), attachment, image list. `src/formjs/fieldTypes/dropdown/render/index.js#L13-L30`, `src/formjs/fieldTypes/radio/render/index.js#L13-L37`, `src/formjs/fieldTypes/ImageViewField/render/index.js#L29-L54`
- The host hook `useFormLogicEngine` adds its own `changed` handler for `autoFillLogic` and removes it on cleanup. `src/formjs/logics/useFormLogicEngine.ts#L116-L226`

## Events the extension fires

| Event | Emitter | Payload | Listener | Ref |
|---|---|---|---|---|
| `form.rendered` | `CustomForm.importSchema` (viewer), `CustomFormEditor.importSchema` (editor) | `{ form }` | Required, Hide, Persistent, ShowLatestValue | `src/formjs/index.ts#L106-L126`, `src/formjs/index.ts#L245` |
| `disabled.states.changed` | Disabled | the states | FieldLock | `src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L137` |
| `readonly.states.changed` | Readonly | the states | FieldLock | `src/formjs/extention/FeelRuntimeEvaluator/ReadonlyEvaluator.js#L65` |
| `required.states.changed` | Required (after evaluation and on `submit`) | the states | only the orphan `RequiredValidator` | `src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L83-L88`, `#L206`; `src/formjs/extention/FeelRuntimeEvaluator/RequiredValidator.js#L16` |
| `hidden.states.changed` | Hide | the states | none | `src/formjs/extention/FeelRuntimeEvaluator/HideEvaluator.js#L124` |
| `persistent.states.changed` | Persistent | the states | none | `src/formjs/extention/FeelRuntimeEvaluator/PersistentEvaluator.js#L135` |
| `showLatestValue.states.changed` | ShowLatestValue | the states | none | `src/formjs/extention/FeelRuntimeEvaluator/ShowLatestValueEvaluator.js#L132` |
| `field.updated` | RecordAutoFill, after it fills the choices of a dropdown, checklist or radio | `{ field }` only (not the upstream shape) | form-js internals | `src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L699`, `#L733`, `#L766` |
| `propertiesPanel.getSchema` | table properties provider | — | none | `src/formjs/fieldTypes/table/propertiesPanel/TablePropertiesProvider.js#L745` |
| `conditionChecker.remove`, `error` | `utils/ConditionChecker.js` (an orphan file) | — | — | `src/formjs/utils/ConditionChecker.js#L63-L100` |
| `changed` | orphan `Useformlogicengine1.ts` | — | — | `src/formjs/logics/Useformlogicengine1.ts#L528` |

Hide, Persistent and ShowLatestValue fire their events but nobody listens. They show their effect by editing the DOM directly with `document.querySelector`. `src/formjs/extention/FeelRuntimeEvaluator/HideEvaluator.js#L135-L183`

## Host events

The host detail page, after creating each form, does this in order. `src/pages/(record detail)/shared/WorkflowForms/SharedFormComponents.tsx#L862-L892`

1. Fires `record.context.set` with the record id and its general information (see `reference/feel-context` for the keys).
2. Fires `record.variables.set` with `{ variables }` from the process.
3. Calls `form.get(name, false)?.evaluateAll?.()` on nine services: latestBinding, binding, dateTimeValidation, disabled, hide, persistent, readonly, required, showLatestValue.

Listeners: FeelContextProvider stores the context (`src/formjs/extention/FeelContextProvider.js#L90-L92`); LatestBinding stores the variables and re-runs after 20 ms on either event (`src/formjs/extention/FeelRuntimeEvaluator/LatestBindingEvaluator.js#L49-L63`); RecordAutoFill re-runs on the context event (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L38-L41`).

## The one DOM CustomEvent

- The API single-select dropdown dispatches `new CustomEvent('dropdown:labelSelected', { detail: { fieldKey, value, label }, bubbles: true })` on **`document`** when the user picks an option. `src/formjs/components/FormApiSingleSelectDropdown/FormApiSingleSelectDropdown.tsx#L346-L356`
- Each `BindingEvaluator` adds a `document` listener in its constructor that writes `data[fieldKey] = value` and `data[fieldKey + '_label'] = label` through `form._setState`. `src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L36-L58`
- The listener is never removed. With two forms on one page, a pick in one form is written into **every** form's data (derived: the event carries no form id).

## Events that never fire in the viewer

| Event | Why | Ref |
|---|---|---|
| `propertiesPanel.updated` | fired only by the editor's properties panel; the evaluators are loaded only in the viewer | upstream `@bpmn-io/form-js-editor dist/index.es.js#L6310`; `src/formjs/index.ts#L56-L74`, `#L189-L220` |
| `drag.start`, `drag.end` | fired only by the editor's drag-and-drop | upstream `@bpmn-io/form-js-editor dist/index.es.js#L6735-L6746` |
| `drag.canceled` | fired nowhere: form-js fires `drag.cancel` | upstream `@bpmn-io/form-js-editor dist/index.es.js#L6768`; `src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L44` |
| `datetime.validation.changed` | no emitter in the code base | `src/formjs/extention/Validation/DateTimeValidationValidator.js#L16` |

## Expandos on the event bus

Some components need to share state that is not a DI service, so they hang it on the `eventBus` object.

| Property | Set by | Read by | Ref |
|---|---|---|---|
| `_pendingFilesRef` (`{ current: Map }`, files picked but not yet uploaded) | `CustomForm` constructor; again by the attachment and image-list render modules if missing; the host page | `FileUpload`, `FormImageUploader` | `src/formjs/index.ts#L82-L89`, `src/formjs/fieldTypes/attachment/render/index.js#L11-L15`, `src/formjs/fieldTypes/ImageViewField/render/index.js#L21-L25`, `src/formjs/components/FileUpload/FileUpload.tsx#L91-L104`, `src/formjs/components/FormImageUploader/FormImageUploader.tsx#L156-L181` |
| `_nativeContext` (record id and task id for uploads) | the host page only | `FileUpload`, `FormImageUploader` | `src/pages/(record detail)/shared/WorkflowForms/SharedFormComponents.tsx#L927-L932`, `src/formjs/components/FileUpload/FileUpload.tsx#L312`, `src/formjs/components/FormImageUploader/FormImageUploader.tsx#L327` |

## In the Field Guide rebuild (decision)

- Host data arrives through `record.context.set` and `record.variables.set` with neutral keys, so the site can feed sample records. (Blueprint §12.)
- Evaluators stay event-driven, but each subscription is removed on `destroy`, and no listener is added on `document`. Lookups are scoped to the form's own container. (Blueprint §10 "Behaviour we change on purpose".)
- Every state change shows in the Studio's event log, so a reader can watch `changed` → evaluator → `*.states.changed` → FieldLock. (Blueprint §6 S1, Form Studio.)
