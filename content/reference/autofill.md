---
id: reference/autofill
title: AutoFill (record AutoFill and API AutoFill)
kind: reference
group: "Runtime evaluators"
group_order: 10
status: verified-against-source
summary: The two AutoFill paths in the source - the RecordAutoFill evaluator (watch map, current_record / another_record behaviours, condition, populateOptions, cache keys, no in-flight dedupe or stale guard) and the host's API AutoFill hook (filterBy matched as the string '=' + key, loading shown by re-importing the schema, GET params, mapResult).
keywords: [autofill, record autofill, recordAutoFillLogic, autoFillLogic, current_record, another_record, watch map, cache, in-flight, stale response, race condition, populateOptions, filterBy, filterKey, mapResult, predefined_api_details, endpoint, loading, importSchema, useFormLogicEngine, record.context.set]
sources:
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L1-L1064"
  - type: source
    ref: "src/formjs/fieldTypes/common/propertiesPanel/(record auto-fill provider).js#L347-L1147"
  - type: source
    ref: "src/formjs/fieldTypes/common/propertiesPanel/AutoFillPropertiesProvider.js#L281-L661"
  - type: source
    ref: "src/formjs/logics/useFormLogicEngine.ts#L1-L235"
  - type: source
    ref: "src/utils/apiSchemaMapper.ts#L337-L355"
  - type: source
    ref: "src/formjs/extention/evaluations.ts#L15-L41"
  - type: source
    ref: "src/pages/(record detail)/shared/WorkflowForms/SharedFormComponents.tsx#L866-L890"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9553-L9575 (form.init fires once, in the constructor)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9606-L9636 (importSchema clears the form and resets data, errors and initialData)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9838-L9844 (changed carries the full state)"
  - type: article
    ref: "A20 Async AutoFill with caching"
    note: "article describes a dedupe and stale guard the source does not have"
  - type: decision
    ref: "Field Guide blueprint §7 Part 8 and §8 (article 20)"
related: [reference/evaluator-record-autofill, reference/events, reference/feel-context, reference/feel-engine-and-fallbacks, reference/properties-panel-providers, reference/components, reference/known-risks, article/20-async-autofill-caching, article/12-cascading-configuration-ui, article/19-form-logics-group]
---

# AutoFill (record AutoFill and API AutoFill)

The source fills fields automatically in two separate ways:

1. **RecordAutoFill**: a runtime evaluator. When a field that holds a reference to another record changes, it loads that record's process variables and copies one of them into the field.
2. **API AutoFill**: a React hook in the host. When a field changes, it calls a configured API with that value and copies one property of the first result into another field.

They share nothing: different schema keys, different panel entries, different code paths.

Source identifiers are quoted as in the code, except that the domain word for the host's work item is written "record" (so the schema key is shown as `recordAutoFillLogic`, behaviours as `current_record` / `another_record`, the event as `record.context.set`). Original names are in the source ref paths.

## At a glance

| | RecordAutoFill | API AutoFill |
|---|---|---|
| Schema key | `recordAutoFillLogic` | `autoFillLogic` |
| Field types | 17 input types (panel list) | `textfield`, `number`, `textarea`, `dropdown` |
| Panel group | Form Logics (push, priority 1000) | `general` (push, priority 500) |
| Runs in | evaluator service in the viewer | host React hook `useFormLogicEngine` |
| Trigger | `changed` → every key of `event.data` | `changed` → keys whose value differs from the last snapshot |
| Matches the source field by | watch key (`recordFieldKey` with a leading `=` stripped) | `filterBy === '=' + changedKey` (exact string) |
| Cache | yes, one `Map`, resolved values only | none |
| In-flight dedupe | no | no |
| Stale-response guard | no (changes during a fetch are dropped) | no |
| Writes with | `form._setState({ data })` | `form._getState()` + `form._setState(...)` |
| Sources | `src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L34-L250` | `src/formjs/logics/useFormLogicEngine.ts#L111-L233` |

## RecordAutoFill

### Schema

`recordAutoFillLogic` holds (`src/formjs/fieldTypes/common/propertiesPanel/(record auto-fill provider).js#L416-L470`):

| Key | Used by | Meaning |
|---|---|---|
| `behavior` | both | `current_record`, `another_record`, or empty (`#L676-L678`) |
| `condition` | both | FEEL; if set and falsy, nothing is filled |
| `currentRecordFieldName` | `current_record` | FEEL that returns a form-data key |
| `recordFieldKey` | `another_record` | the key of the field holding the other record's reference, written as `=key` |
| `recordType`, `recordTypeDetails` | `another_record` | picked in the panel from a host workflow list |
| `recordPhase`, `recordPhaseDetails` | `another_record` | picked in the panel |
| `fieldName` | `another_record` | the process variable to copy |
| `populateOptions` | `another_record`, dropdown/checklist/radio only | use the variable as the field's options instead of its value |

The panel resets dependants: changing `behavior` deletes the other behaviour's keys (and, for `current_record`, also `condition` and `populateOptions`); changing `recordType` clears phase and field name; changing `recordPhase` clears the field name (`src/formjs/fieldTypes/common/propertiesPanel/(record auto-fill provider).js#L429-L466`).

### Panel entries

Nine entries, all pushed into Form Logics (`src/formjs/fieldTypes/common/propertiesPanel/(record auto-fill provider).js#L487-L593`):

| Entry (id prefix in source) | Shown when | Source |
|---|---|---|
| section header | a behaviour is set | `#L641-L647` |
| behaviour select | always | `#L498-L502` |
| condition (FEEL) | a behaviour is set | `#L601-L609` |
| current field name (FEEL) | `current_record` | `#L697-L705` |
| record field key (FEEL) | `another_record` | `#L737-L745` |
| record type (fetched list) | `another_record` | `#L777-L830` |
| record phase (fetched list) | `another_record` and a type | `#L881-L890` |
| field name (fetched list) | `another_record` and a type | `#L997-L1007` |
| populate options (checkbox) | `another_record` and a dropdown/checklist/radio | `#L1089-L1098` |

Each entry component returns `null` before it calls its hooks; see `reference/known-risks`.

### Runtime flow

1. **Init.** On `form.init` the watch map is built after 50 ms (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L34-L37`). `form.init` fires once, in the `Form` constructor, before any schema import (upstream: `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9572`). If the host imports the schema more than 50 ms later, the map stays empty.
2. **Watch map.** Only fields with `behavior: another_record` and a `recordFieldKey` are added, keyed by that key with a leading `=` removed. It is a string strip, not a FEEL evaluation. Only `group` children are searched (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L101-L149`).
3. **Rebuild.** The map is rebuilt only on `propertiesPanel.updated`, an editor event, so in the viewer it is never rebuilt after a re-import (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L57-L62`).
4. **Trigger.** On every `changed` (unless `_evaluating`), all keys of `event.data` are treated as changed and `evaluateChangedFields` runs after 10 ms (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L42-L54`). `changed` carries the full state, so this is every data key, not the changed ones (upstream: `dist/index.es.js#L9838-L9844`).
5. **Reset.** For each watched key, if the extracted record reference differs from the last one seen, all dependants are set to `null` with `_setState` first (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L194-L209`, `#L162-L176`).
6. **Evaluate.** For a non-empty reference, every dependant is evaluated in parallel with `Promise.all` (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L212-L226`).
7. **Write.** Non-null results are merged into the *current* data and written with `_setState({ data })` (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L228-L240`).
8. **Release.** `_evaluating` is released **100 ms** after the evaluation settles (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L246-L248`).

Consequences:
- Steps 4–7 run on every change anywhere in the form, so dependants are filled again after each edit. A user edit to an auto-filled field is overwritten by the next change while the reference stays set.
- `changed` events that arrive while `_evaluating` is true (during the fetch and 100 ms after) are skipped, not queued. A reference changed during a fetch is picked up only on the next change.

### Reading the reference

- A string is used as is. An object gives its record id, uid or number property, in that order (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L255-L270`).
- A reference that is not already a process-instance id is resolved to one through a host lookup API; the result is cached under `uid_<ref>` (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L284-L321`).

### Per-field evaluation

`_evaluateRecordAutoFill` (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L386-L412`):

1. If `condition` is set, it must be truthy (`!!result`). Otherwise the field gets `null` (no update).
2. `current_record` → `_evaluateCurrentRecord`; `another_record` → `_evaluateAnotherRecord`.
3. Any error → `null`.

**The condition** (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L443-L503`):
- The context is the form data, plus the *current* record's fields (only where the form value is missing or `null`), plus each variable's `latest_value` (only if the name is free), plus the raw record and variables list under two extra keys.
- The current record id comes from the `record.context.set` event, then `form._options.externalData`, then form data (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L67-L99`). Neither form-js 1.21.2 nor `CustomForm` sets `_options`, so the second step always finds nothing (upstream: no `_options` in `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js`; `src/formjs/index.ts`).
- The full record is cached under `full_<id>` (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L417-L438`).
- A thrown error counts as false.

**`another_record`** (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L578-L664`):
- Requires `recordFieldKey`, `recordType`, `recordPhase` and `fieldName`, but only `fieldName` affects the result. Type and phase are not used to filter (`#L579-L585`).
- Loads the other record's variables, cached under the raw reference and under the uid (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L512-L544`). The payload is normalised from four response shapes to `{ data: { variables: [{ name, value }] } }` (`#L326-L381`).
- Finds the variable by `name === fieldName`. The marker `'!emptyString!'` becomes `''` (`#L612-L624`).
- With `populateOptions` on a dropdown, checklist or radio, it rewrites the field's options and returns `null` (`#L627-L638`).
- Otherwise it formats the value for the field type (`#L641`, `#L815-L952`). For a dropdown, a value that is not among the options is dropped (`#L644-L651`, `#L957-L985`).

**`current_record`** (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L557-L573`):
- Evaluates `currentRecordFieldName` to a key and returns `data[key]`.
- **Never runs.** The watch map holds only `another_record` fields, the evaluator has no `evaluateAll`, and the host's list of evaluators to run after the record context is set does not include this one (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L134`; `src/pages/(record detail)/shared/WorkflowForms/SharedFormComponents.tsx#L866-L890`).

### Value formatting

`_formatValueForComponent` (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L815-L952`):

| Field type | Result |
|---|---|
| `textfield`, `textarea` | string |
| `number` | `Number(value)` |
| `dropdown` | JSON-parsed arrays for multi, else the string |
| `select`, `radio`, `checkbox` | the value as is |
| `datetime` with `YYYY-MM-DD HH:mm:ss` input | parsed as local time, then `toISOString()`: date subtype → the UTC date part; datetime → a full ISO string with `Z`; time → local time string (`#L876-L911`) |
| `checklist`, `taglist`, `fileupload` | JSON-parsed array, else wrapped in an array |

The date path can move a date by one day in timezones east of UTC, and the datetime result is not the field's own `YYYY-MM-DD HH:mm:ss` format (see `reference/components`).

### Populate options

- Dropdown: sets `dropdown_config.static_values` and forces `data_source = 'manual'` (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L669-L701`).
- Checklist and radio: replace `values` with `{ label, value: String(v) }` (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L706-L767`).
- The live schema component is changed in place with `Object.assign` (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L784-L792`).
- Each fires `field.updated` with `{ field: component }` (`#L699`, `#L733`, `#L766`). In form-js 1.21.2 `field.updated` carries `{ fieldInstance, value }` and its only built-in listener resets the expression loop guard, so nothing re-renders for this (upstream: `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L6870-L6879`, `#L9800-L9822`). The new options appear at the next render.

### Cache

- One `Map` holds three kinds of entries: `uid_<ref>` → uid, `full_<id>` → full record, `<ref>` and `<uid>` → normalised variables (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L14`, `#L292`, `#L422`, `#L514`).
- Values are stored **after** `await`, so two requests for the same reference that start together both go to the network (no in-flight dedupe) (`#L306`, `#L430`, `#L534-L537`).
- Failures return `null` and are not cached, so a failing reference is requested again on every change.
- There is no expiry. `clearCache()` empties the map and the last-seen references; it is defined twice with the same body (`#L549-L552`, `#L1058-L1061`).

### FEEL

- Expressions go through `evaluateFeel`: FEEL first; if FEEL throws or returns `null`/`undefined`, the same text is run as JavaScript with `new Function` (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L991-L1021`, `#L1030-L1050`).
- The context comes from the shared provider with `includeSchemaFields: false` (`#L1023-L1028`). See `reference/feel-context`.

### Module

- Registered in the shared evaluator module (`src/formjs/extention/evaluations.ts#L27`, `#L40`). The separate one-service module file next to the evaluator is not imported (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator module).js#L5-L8`).
- `$inject`: `eventBus`, `form`, `feelContextProvider` (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L1064`).

## API AutoFill

### Schema and panel

`autoFillLogic` is written by the AutoFill provider (priority 500) into the `general` group of `textfield`, `number`, `textarea` and `dropdown` fields (`src/formjs/fieldTypes/common/propertiesPanel/AutoFillPropertiesProvider.js#L281-L307`):

| Entry (id) | Key | Notes | Source |
|---|---|---|---|
| `autofill-section-header-<id>` | — | heading | `#L344-L348` |
| `autofill-predefined-api-<fieldId>` | a predefined-API key ending in `_id`, stored next to `predefined_api_details` and `endpoint` | picking an API copies its record and endpoint and clears `mapResult` and `filterKey` | `#L350-L355`, `#L462-L477` |
| `autofill-map-result-<id>` | `mapResult` | a property of the API result | `#L362-L366` |
| `autofill-filter-key-<id>` | `filterKey` | the request parameter name; a searchable select | `#L373-L377`, `#L623-L634` |
| `autofill-filter-by-<id>` | `filterBy` | FEEL entry (`feel: 'optional'`) with variable hints, normally `=otherFieldKey` | `#L384-L388`, `#L640-L660` |

### Runtime flow

The hook is `useFormLogicEngine(form, schema)`, used by the host's form viewers (`src/formjs/logics/useFormLogicEngine.ts#L7`, `#L111-L233`):

1. **Diff.** On each `changed`, it compares `event.data` with its own previous snapshot and collects the keys whose value changed (`#L122-L127`).
2. **Match.** For each changed key it finds fields whose `autoFillLogic.filterBy` is exactly the string `'=' + key`. Spaces, other expressions or nested paths never match; `filterBy` is not evaluated as FEEL (`#L140-L165`).
3. **Clear.** Every matching field is cleared to its empty value, also when the new value is empty (`#L142-L147`). With a non-empty value it is cleared twice more (`#L169-L177`).
4. **Loading.** It turns the loading state on for each field, then waits 50 ms (`#L180-L185`).
5. **Fetch.** One GET per field, in parallel. The parameter name is `predefined_api_details.search_key`, else `filterKey`, else `search`. The params are `{ [name]: value, filter_type: 'exact' }`. The client comes from the host's `getApiClient(endpoint)`, falling back to axios (`#L188-L197`).
6. **Map.** `extractMappedValueFromResponse(data, mapResult, { fields, field_mappings, result_key })` takes the first result item, flattens it, and reads `mapResult` (flat key first, then a nested path) (`#L200-L208`; `src/utils/apiSchemaMapper.ts#L344-L355`).
7. **Write.** The value, or the empty value on a miss or error, is written with `_getState` / `_setState` (`src/formjs/logics/useFormLogicEngine.ts#L209-L211`, `#L22-L42`).
8. **Done.** Loading is turned off in `finally`, and all requests are awaited with `Promise.allSettled` (`#L212-L219`).

Other facts:
- Only `group` children are searched, and the hook uses the `schema` passed in, not the form's current schema (`src/formjs/logics/useFormLogicEngine.ts#L101-L108`, `#L118`).
- `logic.predefined_api_details.search_key` is read without optional chaining. A field with `filterBy` but no picked API throws inside the `try`, and the field is cleared (`#L190`).
- The empty value uses `field.isMulti` and the type names `attachment` and `imageuploader`, which are not the registered types (`fileupload`, `newImageView`). So for most fields it is `''` (`#L9-L20`).
- There is no cache and no stale guard. If the source value changes twice quickly, the slower response wins.

### How loading is shown

`setFieldLoading` (`src/formjs/logics/useFormLogicEngine.ts#L45-L99`):
- It changes the field's `description` to `Loading... <original>` and back. It keeps the original text in a ref (`#L45`, `#L74-L88`).
- It edits the component objects of the current schema in place. The schema copy is shallow (`#L72`, `#L48-L66`).
- Then it calls `form.importSchema(schema, currentData)` (`#L95`). In form-js 1.21.2 that clears the form, re-renders every field and resets `errors` to `{}` and `initialData` to the current data (upstream: `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9606-L9622`).
- So each fetch re-imports the whole form twice (on and off) per field. Validation errors vanish until they are computed again, and a later `form.reset()` returns to the data at the last re-import.
- On unmount the hook removes its listener and restores all descriptions (`src/formjs/logics/useFormLogicEngine.ts#L222-L231`).

### Host endpoints

The API list, the record lookup, the record history and the hierarchical lists all come from host services. In this reference they are described only as "a host API". The Field Guide replaces them with a mock adapter.

## In the Field Guide rebuild

Decisions from the blueprint, not facts about the source:

- Part 8 "Data & AutoFill" teaches data adapters and a mock API, what gets submitted, record AutoFill (watch, map, fill), cache, cancel and stale responses, and files (Field Guide blueprint §7).
- The article 20 correction: the source has no in-flight dedupe and no stale-response guard; the lab adds both (blueprint §8).
- The Data & AutoFill lab uses controlled delays to show why stale responses must be dropped, and how cache, retry and clear work. The mapping is the one used by the record picker (blueprint, screen S7).
- All endpoints become an in-browser mock API with controllable delay and errors (blueprint §3).
- A mock record-history provider stands in for the host's record services (blueprint §2).
- FEEL only: the JavaScript fallback in `evaluateFeel` is not rebuilt (blueprint §3, §10).
- Record AutoFill fills fields or options from the current or a related record; API AutoFill moves from a host hook into a DI module (blueprint §10).
