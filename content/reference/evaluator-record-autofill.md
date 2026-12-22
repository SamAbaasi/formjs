---
id: reference/evaluator-record-autofill
title: Record AutoFill evaluator
kind: reference
group: "Runtime evaluators"
group_order: 9
status: verified-against-source
summary: "The Record AutoFill evaluator watches a record-picker field, resets dependent fields when the picked record changes, fetches that record's variables (cached), checks an optional FEEL condition and writes one variable per field, or rewrites the options of a dropdown, radio or checklist."
keywords: [recordAutoFillLogic, RecordAutoFill, record autofill, another_record, current_record, recordFieldKey, fieldName, populateOptions, condition, watch map, cache, stale response, field.updated, record.context.set]
sources:
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L1-L1064"
  - type: source
    ref: "src/formjs/extention/evaluations.ts#L10, #L27, #L40"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator module).js#L1-L7"
    note: "a second module for the same service; nothing imports it"
  - type: source
    ref: "src/formjs/fieldTypes/common/propertiesPanel/(record auto-fill provider).js#L340-L640, #L660-L1147"
  - type: source
    ref: "src/pages/(record detail)/shared/WorkflowForms/SharedFormComponents.tsx#L862-L892"
    note: "host app: fires the record context; this evaluator is not in the re-evaluation list"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer 2.3.0 dist/index.es.js#L10151-L10157"
    note: "changed carries the whole form state, so event.data holds every key"
  - type: decision
    ref: "Field Guide blueprint §10 (Record AutoFill row) and §12 (naming)"
related: [reference/autofill, reference/schema-keys, reference/feel-context, reference/feel-engine-and-fallbacks, reference/events, reference/properties-panel-providers, reference/known-risks, article/20-async-autofill-caching, article/19-form-logics-group, article/15-event-bus-communication-layer]
---

# Record AutoFill evaluator

The Record AutoFill evaluator fills fields from **another record**. A picker field holds a record reference. When it changes, the evaluator clears the dependent fields, fetches that record's variables, checks an optional FEEL condition, and writes one variable into each dependent field. For a dropdown, radio or checklist it can instead replace the options (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L181-L250`, `#L578-L664`).

> Naming: the source uses a domain word for the record everywhere. This doc uses neutral names: config key `recordAutoFillLogic`, behaviours `current_record` / `another_record`, sub-keys `recordFieldKey`, `recordType`, `recordPhase`, `currentRecordFieldName`, event `record.context.set`. Each is the source name with that one word replaced. The original names appear only in source ref paths. Refs without a file name below point to the evaluator file. API addresses are described, not quoted.

## At a glance

| Item | Value |
|---|---|
| Service name | the record autofill evaluator, last in `__init__` (`src/formjs/extention/evaluations.ts#L27`, `#L40`) |
| Loaded in | the viewer only |
| File | `src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js` (1,064 lines) |
| `$inject` | `['eventBus', 'form', 'feelContextProvider']` (`#L1064`) |
| Schema key read | `recordAutoFillLogic` on keyed fields: `behavior`, `condition`, `currentRecordFieldName`, `recordFieldKey`, `recordType`, `recordPhase`, `fieldName`, `populateOptions` (`#L132-L147`, `#L386-L405`, `#L557-L586`) |
| Events in | `form.init` → build the watch map after 50 ms (`#L33-L37`); `record.context.set` → store the payload (`#L38-L40`); `changed` → evaluate after 10 ms (`#L41-L54`); `propertiesPanel.updated` → rebuild the watch map (`#L56-L62`) |
| Events out | `field.updated { field }` after options are rewritten (`#L699`, `#L733`, `#L766`) |
| Writes | form data through `form._setState` (`#L170-L173`, `#L236-L240`); the schema's options for `populateOptions` (`#L689-L696`, `#L726-L730`, `#L759-L763`, `#L784-L792`) |
| Guards | `_initialized`; `_evaluating`, released **100 ms** after the async run settles (`#L43`, `#L244-L249`) |
| Truthiness | the condition passes when `!!result` (`#L494-L497`) |
| JS fallback | `new Function(...keys, body)` at `#L1045`, used when FEEL throws or returns `null`/`undefined` (`#L1004-L1016`) |
| Network | a host API client for record lookups and the BPMN engine's history endpoint (`#L3`, `#L299-L301`, `#L426`, `#L523-L529`) |

## The watch map

- On `form.init` (and `propertiesPanel.updated`) every keyed field with `behavior: 'another_record'` and a `recordFieldKey` is added to a `Map` from the picker key to its dependent fields. A leading `=` on the picker key is stripped; it is not evaluated as FEEL (`#L118-L149`).
- On `changed`, the handler passes `Object.keys(event.data)` as the "changed" keys (`#L45-L53`). Form-js emits `changed` with the whole state (`@bpmn-io/form-js-viewer dist/index.es.js#L10151-L10157`), so that is **every** data key, and every watched picker is checked on every change.

## One run (`evaluateChangedFields`)

For each watched picker key (`#L192-L221`):

1. Extract the record reference: a string, or the object's id, uid or number property (`#L255-L270`).
2. If it differs from the reference seen last time, set every dependent field to `null` with an immediate `_setState`, and remember the new reference (`#L197-L209`, `#L162-L176`).
3. If there is a reference, evaluate every dependent field (`#L211-L216`).
4. Wait for all of them with `Promise.all`, then write every non-null result in one `_setState` (`#L223-L241`).

## One field (`another_record`)

1. **Condition** (optional). The current record id comes from the `record.context.set` payload, then `form._options.externalData`, then form data (`#L67-L99`). The full current record is fetched once and cached (`#L417-L438`). The condition context is form data, plus the record's own fields where the form has no value, plus its variables' latest values where the form has no key, plus the nested `record` and `variables` objects. That object goes through `buildContext` (`#L443-L503`, `#L1023-L1028`).
2. **Config check.** `recordFieldKey`, `recordType`, `recordPhase` and `fieldName` must all be set (`#L579-L586`). Type and phase are only checked for presence.
3. **Fetch.** A record number that is not shaped like a process-instance UUID is first resolved to the instance id through a lookup endpoint (cache key `uid_<ref>`) (`#L275-L321`). Then the engine's variable history is fetched and normalised to `{ data: { variables: [{ name, value }] } }`; four response shapes are accepted (`#L326-L381`, `#L512-L544`).
4. **Pick** the variable named `fieldName`. The engine's empty-string marker becomes `''` (`#L614-L624`).
5. **Options or value.**
   - With `populateOptions` on a dropdown, checklist or radio, the value (array, JSON string or scalar) becomes options with Title-Case labels. They are written into the schema object (`dropdown_config.static_values` with `data_source = 'manual'`, or `values`), and `field.updated` is fired. No value is written (`#L626-L638`, `#L669-L792`).
   - Otherwise the value is formatted for the field type (`#L815-L952`): numbers parsed; multi-select and list fields get arrays from arrays, JSON or comma-separated text; single-select gets a string; `fileupload` gets an array or `[]`.
   - For a manual dropdown the value must be one of the static options, otherwise nothing is written (`#L643-L651`, `#L957-L985`).

## `current_record`

- The current-record method evaluates `currentRecordFieldName` as FEEL to get a field name and returns that key from the **current form data** (`#L557-L573`).
- At runtime this path is not reached. Only `another_record` fields enter the watch map (`#L135`), and fields are evaluated only as dependents of a watched key (`#L192-L216`). The evaluator has no `evaluateAll()`, and the host's re-evaluation list does not include it (`src/pages/(record detail)/shared/WorkflowForms/SharedFormComponents.tsx#L874-L891`).

## The cache

- One `Map` with three kinds of keys: the raw reference (variables), `full_<id>` (the current record), `uid_<ref>` (number → instance id) (`#L14`, `#L293-L296`, `#L419-L423`, `#L513-L515`, `#L534-L537`).
- It stores resolved values, not in-flight promises, so two quick picks fetch twice. There is no stale-response guard: an older answer that arrives last can still be written. Entries never expire; `clearCache()` empties it (`#L549-L552`, defined a second time at `#L1058-L1061`).

## The panel side

- Provider at priority 1000; it `push`es its entries into "Form Logics" for 17 types (`src/formjs/fieldTypes/common/propertiesPanel/(record auto-fill provider).js#L354`, `#L360-L370`, `#L401`).
- Entry ids end in `-autofill-<part>-<field id>`, unique per field (`#L489-L590`).
- Changing a setting resets the ones below it: a new behaviour clears the other behaviour's keys (and `condition` when switching to `current_record`), a new type clears phase and field, a new phase clears the field (`#L420-L469`).
- The condition is a `FeelEntry` with `feel: 'required'`, label "Condition (If)" (`#L600-L635`).
- Type, phase and field pickers load lists from the host workflow-engine API (`#L799`, `#L911`, `#L1024`).

## Known issues

- **Every change re-checks every picker** because all data keys are passed as changed (`#L46-L47`).
- **No in-flight dedupe and no stale guard** (above).
- **Unreachable `current_record` mode** (above).
- **Date values become UTC ISO strings.** A `YYYY-MM-DD HH:mm:ss` value is parsed as local time and returned with `toISOString()`, which can move the date and does not match the date field's own format (`#L883-L895`).
- **Schema mutation** for options, plus an editor event name (`field.updated`) reused in the viewer (`#L689-L699`).
- **Hooks after an early `return null`** in the panel entries, for example the condition entry returns before `useService` (`src/formjs/fieldTypes/common/propertiesPanel/(record auto-fill provider).js#L607-L612`).
- **Debug logging is on** (`_debug = true`) (`#L20`).
- **JavaScript fallback** (`#L1045`).
- **Duplicate module.** A second module file registers the same service again; nothing imports it (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator module).js#L1-L7`).

## In the Field Guide rebuild

Decisions from the blueprint (§10, §12), not source facts:

- The feature is renamed Record AutoFill (`recordAutoFillLogic`, `RecordAutoFillEvaluator`).
- All requests go to an in-browser mock API with controllable delay and errors.
- The lab adds in-flight dedupe and a stale-response guard ("only the latest selection may write"), shown on a request timeline.
- FEEL only. For the separate API AutoFill in the host hook, see `reference/autofill`.
