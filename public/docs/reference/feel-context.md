---
id: reference/feel-context
title: FEEL context (FeelContextProvider)
kind: reference
group: "FEEL"
group_order: 0
status: verified-against-source
summary: How FeelContextProvider.buildContext turns form data and host record data into the FEEL context every evaluator uses — the build order, the type coercion ("007" becomes 7, dates become feelin temporals), the host keys, record/record_info, the now()/today() helpers, and the Field Guide fix.
keywords: [FeelContextProvider, buildContext, FEEL context, coercion, "007", leading zeros, feelin date, temporal, now, today, record_info, host context, record.context.set, getFeelVariables, includeSchemaFields]
sources:
  - type: source
    ref: "src/formjs/extention/FeelContextProvider.js#L1-L197"
  - type: source
    ref: "src/formjs/extention/FeelContextProvider.test.ts#L41-L263"
  - type: source
    ref: "src/formjs/extention/feelContextVariables.js#L1-L17"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L571-L576"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L198-L203"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/LatestBindingEvaluator.js#L235-L249"
  - type: source
    ref: "src/pages/(record detail)/shared/WorkflowForms/SharedFormComponents.tsx#L862-L892"
  - type: upstream
    ref: "feelin 4.x date() — checked with feelin 4.6.0 in field-guide/node_modules"
  - type: article
    ref: "A4 FEEL context & coercion"
    note: "source wins (blueprint §8): one central provider; dates become FEEL temporals; \"true\"/\"false\" and empty strings are not converted"
  - type: decision
    ref: "Field Guide blueprint §10 (FEEL context: kept, one fix)"
related: [reference/feel-engine-and-fallbacks, reference/events, reference/evaluator-binding, reference/evaluator-latest-binding, reference/feel-traps, reference/feel-examples, article/04-feel-context-type-coercion]
---

# FEEL context (FeelContextProvider)

Every runtime evaluator asks one DI service, `feelContextProvider`, to build its FEEL context. The service lives in `extention/FeelContextProvider.js` and is the first service in the evaluator module's `__init__`. `src/formjs/extention/FeelContextProvider.js#L86-L197`, `src/formjs/extention/evaluations.ts#L16-L17`

**Names.** The source uses a domain word for the host's records. This doc uses neutral names: `record_number`, `record_title`, `record_status`, `record_phases`, `assigned_groups`, the aliases `current_phases` and `assignees`, the objects `record` and `record_info`, and the event `record.context.set`. The original names are in the source ref paths and lines.

## At a glance

| Item | Value | Ref |
|---|---|---|
| Service | `feelContextProvider`, `$inject = ['eventBus']` | `src/formjs/extention/FeelContextProvider.js#L86-L93`, `#L197` |
| Main method | `buildContext(data = {}, { form, includeSchemaFields = false, includeDefaultHelpers = true })` | `src/formjs/extention/FeelContextProvider.js#L120-L126` |
| Host input | the last `record.context.set` payload, normalised | `src/formjs/extention/FeelContextProvider.js#L90-L92` |
| Host keys | 9 keys + 2 aliases | `src/formjs/extention/FeelContextProvider.js#L3-L18` |
| Editor hints | `getFeelVariables(variablesService)` | `src/formjs/extention/feelContextVariables.js#L3-L17` |
| Tests | 10 cases in `FeelContextProvider.test.ts` | `src/formjs/extention/FeelContextProvider.test.ts#L41-L263` |

## Build order (later steps win)

`buildContext` fills one plain object in this order. `src/formjs/extention/FeelContextProvider.js#L120-L185`

| Step | What is added | Rule | Ref |
|---|---|---|---|
| 0 | field types | a `key → type` map from every schema component, recursing into any `components` array | `src/formjs/extention/FeelContextProvider.js#L127-L134`, `#L187-L194` |
| 1 | schema keys → `null` | only when `includeSchemaFields` is true | `src/formjs/extention/FeelContextProvider.js#L136-L142` |
| 2 | host keys and aliases | each one **only if no schema field and no data key has that name** | `src/formjs/extention/FeelContextProvider.js#L144-L153` |
| 3 | form data, coerced by field type | every data key, including keys no field owns | `src/formjs/extention/FeelContextProvider.js#L155-L159` |
| 4 | `record_info` | `{ ...hostContext, ...data.record }` (the nested object, if it is a plain object) | `src/formjs/extention/FeelContextProvider.js#L161-L171` |
| 5 | `record` | same object as `record_info`, unless the form reserves the key `record` and `data.record` is empty | `src/formjs/extention/FeelContextProvider.js#L173-L175` |
| 6 | `now()`, `today()` | added last, when `includeDefaultHelpers` is true | `src/formjs/extention/FeelContextProvider.js#L177-L182` |

Consequences:

- **A form value hides a host value of the same name, even when the form value is `null`.** The key is "reserved" as soon as it exists in the schema or in the data. `src/formjs/extention/FeelContextProvider.js#L144-L153`; test `src/formjs/extention/FeelContextProvider.test.ts#L62-L68`
- When only the schema reserves the name, the top-level key is missing (`undefined`), but the host value is still at `record.<name>`. Test `src/formjs/extention/FeelContextProvider.test.ts#L70-L85`
- Custom data under `data.record` is merged over the host values, so autofill conditions can read both. Test `src/formjs/extention/FeelContextProvider.test.ts#L87-L97`
- **A field called `now` or `today` is shadowed** by the helper function, because helpers are written last. `src/formjs/extention/FeelContextProvider.js#L177-L182`

## Coercion of form values

`coerceFormValue(value, fieldType)` runs on every data value. `src/formjs/extention/FeelContextProvider.js#L47-L62`

| Field type | Raw value | Context value | Ref |
|---|---|---|---|
| any | `null` / `undefined` | `null` | `src/formjs/extention/FeelContextProvider.js#L48-L50`, `#L156-L158` |
| `date`, `datetime` | string starting `YYYY-MM-DD` | `feelin.date(value)`; a space between date and time is first replaced by `T` | `src/formjs/extention/FeelContextProvider.js#L29-L37` |
| `time` | string starting `HH:mm` | `feelin.date(null, value)` (a time on the date 1900-01-01) | `src/formjs/extention/FeelContextProvider.js#L39-L41` |
| `date`, `datetime`, `time` | `Date` object | `feelin.date(value.toISOString())` | `src/formjs/extention/FeelContextProvider.js#L25-L27` |
| `date`, `datetime`, `time` | `''` or any other shape | unchanged | `src/formjs/extention/FeelContextProvider.js#L21-L23`, `#L44` |
| any other type (or no field) | string where `Number(s)` is not `NaN` and `s !== ''` | **a JavaScript number** | `src/formjs/extention/FeelContextProvider.js#L56-L59` |
| any other type | other strings, booleans, arrays, objects | unchanged | `src/formjs/extention/FeelContextProvider.js#L61` |

Run against the real file (feelin 4.6.0), the numeric rule gives:

| Raw string | Context value | Why it matters |
|---|---|---|
| `"007"` | `7` | Leading zeros are lost. `code = "007"` is then a number/string comparison, which FEEL answers with `null`. |
| `" "` (a space) | `0` | `Number(" ")` is `0`, and the check is only `!== ''`. |
| `"1e3"` | `1000` | Exponent notation is read as a number. |
| `"0x1F"` | `31` | Hex strings become numbers. |
| `"Infinity"` | `Infinity` | Not a FEEL number. |
| `"true"`, `"false"` | unchanged strings | No boolean coercion. |
| `""` | `""` | Empty string is **not** turned into `null`. |

The type of a value depends on the field type found in the schema, so the same string can be coerced differently in two forms. `src/formjs/extention/FeelContextProvider.js#L130-L134`, `#L158`

A `textfield` holding an identifier such as `"00123"` therefore reaches FEEL as `123`. The `null` from a mixed comparison then sends boolean rules to the JavaScript fallback (see `reference/feel-engine-and-fallbacks`).

## Dates and the helpers

- Date values become feelin temporals (Luxon `DateTime` objects), not JS `Date` and not strings. FEEL can compare them, and `date < today()` is a real date comparison, not a string comparison. `src/formjs/extention/FeelContextProvider.js#L20-L45`; tests `src/formjs/extention/FeelContextProvider.test.ts#L99-L143`
- `now()` returns `feelin.date()`, the current date-time. `src/formjs/extention/FeelContextProvider.js#L178`
- `today()` returns `feelin.date("YYYY-MM-DD")` built from the **local** calendar date, which feelin reads as midnight UTC. `src/formjs/extention/FeelContextProvider.js#L79-L84`, `#L179-L181`
- Both helpers are plain JS functions in the context; feelin calls them as FEEL functions.

## Host context (`record.context.set`)

The host fires `record.context.set` with the record's general information. The provider keeps the last payload after normalising it. `src/formjs/extention/FeelContextProvider.js#L90-L118`; host `src/pages/(record detail)/shared/WorkflowForms/SharedFormComponents.tsx#L862-L869`

| Context key | From payload | Normalisation | Ref |
|---|---|---|---|
| `record_number`, `record_title`, `record_status` | same names | `?? null` | `src/formjs/extention/FeelContextProvider.js#L106-L108` |
| `record_phases` and alias `current_phases` | either name | same value in both | `src/formjs/extention/FeelContextProvider.js#L96`, `#L109`, `#L115` |
| `assigned_groups` and alias `assignees` | either name | a comma-separated string is split, trimmed and emptied of blanks; a single value becomes a one-item list | `src/formjs/extention/FeelContextProvider.js#L64-L77`, `#L97-L99`, `#L110`, `#L116` |
| `creator`, `creator_main_group`, `sla_status` | same names | `?? null` | `src/formjs/extention/FeelContextProvider.js#L111-L114` |
| `create_time` | same name | a FEEL temporal (`datetime` if the string contains `T`, else `date`) | `src/formjs/extention/FeelContextProvider.js#L100-L103`, `#L113` |

- Before the first event, every host key is `null`. `src/formjs/extention/FeelContextProvider.js#L88`, `#L151`
- The host also fires `record.variables.set` and then calls `evaluateAll()` on nine evaluators. The context provider itself does not listen to `record.variables.set`. `src/pages/(record detail)/shared/WorkflowForms/SharedFormComponents.tsx#L870-L892`

## Who calls it, and with which options

| Caller | `includeSchemaFields` | Extra layer | Ref |
|---|---|---|---|
| Binding | **true** (every schema key starts as `null`, mainly so the JS fallback does not hit a `ReferenceError`) | — | `src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L571-L576` |
| Disabled, Readonly, Required, Hide, Persistent, ShowLatestValue, RecordAutoFill | false | — | `src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L198-L203`, `src/formjs/extention/FeelRuntimeEvaluator/ReadonlyEvaluator.js#L90-L93` |
| LatestBinding | false | wraps the result with history values and the `latestOf` / `isSet` helpers from a host utility | `src/formjs/extention/FeelRuntimeEvaluator/LatestBindingEvaluator.js#L235-L249` |

DateTimeValidation builds its own, smaller context (see `reference/validation`). The conditional-options helper and the static dropdown also build their own context with numeric coercion only. `src/formjs/utils/conditionalRules.js#L125-L143`, `src/formjs/components/FormStaticSelectDropdown/FormStaticSelectDropdown.tsx#L57-L74`

## Editor autocomplete: `getFeelVariables`

`getFeelVariables(variablesService)` returns the form-js variable names plus the 9 host keys, de-duplicated, as `{ name }` objects. The 2 aliases are not offered. `src/formjs/extention/feelContextVariables.js#L3-L17`

- Used by the Disabled, Readonly, Required, Persistent, ShowLatestValue and Hide-if entries. `src/formjs/extention/DisabledEntry/DisabledEntry.js#L34-L40`, `src/formjs/extention/HideIfEntry/HideIfEntry.js#L32-L39`
- Binding and Latest Binding use form-js `useVariables()` only, so host keys are not suggested there. `src/formjs/extention/BindingEntry/BindingEntry.js#L37`, `src/formjs/extention/LatestBindingEntry/LatestBindingEntry.js#L38`

## Tests that pin this behaviour

| Behaviour | Ref |
|---|---|
| host keys reach FEEL, lists from a CSV string, `amount = 10` from `"10"` | `src/formjs/extention/FeelContextProvider.test.ts#L42-L60` |
| a form value (also `null`) overrides a colliding host key | `src/formjs/extention/FeelContextProvider.test.ts#L62-L68` |
| a schema key keeps the host value nested in `record` | `src/formjs/extention/FeelContextProvider.test.ts#L70-L85` |
| nested custom record data is preserved | `src/formjs/extention/FeelContextProvider.test.ts#L87-L97` |
| `create_time` is a comparable temporal; dates are not compared as strings | `src/formjs/extention/FeelContextProvider.test.ts#L99-L115` |
| date validation receives temporals; host keys reach every evaluator | `src/formjs/extention/FeelContextProvider.test.ts#L117-L171` |
| Binding writes date-time results as form strings; keeps a FEEL `null` | `src/formjs/extention/FeelContextProvider.test.ts#L173-L263` |

## In the Field Guide rebuild (decision)

- **Kept:** the order (host values only if no field has the name → form values by field type, dates as FEEL dates → record info → `now()`, `today()`). (Blueprint §10.)
- **Fixed:** number-like strings are no longer turned into numbers by default. Identifiers such as `"007"` or `"00123"` stay text; numbers come from `number` fields. The lesson "Types: numbers, IDs, null, dates" shows the before and after. Built in `src/formjs/feel/context.ts` (`coerceFormValue`; the old rule is kept as `legacyCoerce` for that lesson) and pinned by the unit test "keeps ids as text; only number fields give numbers" in `tests/unit/feelContext.test.ts`. (Blueprint §5 Flow C, §10.)
- Host values use the neutral `record.*` vocabulary and arrive through `record.context.set`. (Blueprint §12.)
- **Fixed:** `date and time(x)` also accepts a value that is already a FEEL date-time and returns it unchanged. Because datetime fields become FEEL date-times here, plain FEEL would return `null` for `date and time(resolved_at)`, so rules such as example E15 silently failed. Stock form-js keeps the same field as text, where `date and time(x)` is the right call; accepting both lets one rule work in Standard and Extended mode. Every other call (text, two arguments, `null`) goes to the feelin built-in unchanged. (Field Guide decision, 2026-12-21; pinned by the unit test "date and time() on a datetime field (E15)".)
