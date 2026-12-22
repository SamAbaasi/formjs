---
id: reference/evaluator-binding
title: Binding evaluator
kind: reference
group: "Runtime evaluators"
group_order: 6
status: verified-against-source
summary: "BindingEvaluator computes field values from feelExpression, evaluates FEEL-valued dropdown config keys and conditional option rules, and writes all results into form data (including hidden side keys) with form._setState; a FEEL null is kept and written, JavaScript runs only when FEEL throws or the text looks like a JS function."
keywords: [feelExpression, Binding, BindingEvaluator, computed value, _binding_options, _conditional_visible_options, _conditional_matched, _label, binding_value, conditional_rules, priority_mode, dropdown:labelSelected, _looksLikeJavaScript, includeSchemaFields]
sources:
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L1-L637"
  - type: source
    ref: "src/formjs/extention/evaluations.ts#L15-L42"
  - type: source
    ref: "src/formjs/extention/BindingEntry/BindingEntry.js#L1-L52"
  - type: source
    ref: "src/formjs/extention/BindingEntry/PropertiesProvider.js#L1-L61"
  - type: source
    ref: "src/formjs/extention/FeelContextProvider.js#L120-L185"
  - type: source
    ref: "src/formjs/utils/conditionalRules.js#L17-L46"
  - type: source
    ref: "src/formjs/fieldTypes/radio/render/index.js#L46-L53"
  - type: source
    ref: "src/formjs/components/FormApiSingleSelectDropdown/FormApiSingleSelectDropdown.tsx#L347"
  - type: source
    ref: "src/formjs/extention/FeelContextProvider.test.ts#L173-L262"
    note: "original tests: datetime results become form strings; FEEL null is kept without JS"
  - type: source
    ref: "src/formjs/extention/BindingEvaluator.date.test.ts#L44-L146"
    note: "original tests: JS IIFE with unsafe keys; failed results not written; parenthesised FEEL stays FEEL"
  - type: source
    ref: "src/formjs/extention/LatestBindingEvaluator.test.ts#L80-L210"
    note: "original test: Binding skips fields owned by Latest Binding"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer 2.3.0 dist/index.es.js#L10151-L10157"
    note: "_setState always emits changed"
  - type: decision
    ref: "Field Guide blueprint §10 (fx, FEEL & evaluators)"
related: [reference/evaluator-latest-binding, reference/schema-keys, reference/feel-context, reference/feel-engine-and-fallbacks, reference/events, reference/components, reference/known-risks, reference/feel-examples, article/08-five-evaluators-one-pattern, article/13-conditional-options-algorithm, article/03-feel-at-runtime]
---

# Binding evaluator

The Binding evaluator is the one that **writes data**. It computes field values from `feelExpression`, turns FEEL-valued dropdown settings into data keys, evaluates conditional option rules, and stores everything in form data with `form._setState({ data })` (`src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L77-L258`).

> Naming: domain identifiers from the source are renamed to neutral "record" words in this doc. The original names appear only in source ref paths. Refs without a file name below point to `BindingEvaluator.js`.

## At a glance

| Item | Value |
|---|---|
| Service name | `bindingEvaluator` (`src/formjs/extention/evaluations.ts#L19`, `#L32`) |
| Loaded in | the viewer only |
| File | `src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js` (637 lines) |
| `$inject` | `['eventBus', 'form', 'feelContextProvider']` (`#L637`) |
| Schema keys read | `feelExpression` on keyed fields, skipped when `latestBindingExpression` is set (`#L91`, `#L141-L147`); `dropdown_config` keys `hierarchical_parent_field_key`, `source_field_key`, `predefined_parent_field_key`, `predefined_filter_key` when they start with `=` (`#L186-L210`, `#L510-L524`); `dropdown_config.conditional_rules`, `radio_config.conditional_rules`, `checklist_config.conditional_rules` (`#L100-L122`) |
| Events in | `form.init` (after 50 ms), `changed` (after 10 ms) (`#L21-L35`); a DOM `document` listener for `dropdown:labelSelected` (`#L37-L58`). No `propertiesPanel.updated` listener |
| Events out | none on the bus; every write goes through `_setState`, which emits `changed` |
| Writes | form data: `key`, `${key}_binding_options`, `${key}_${configKey}`, `${key}_conditional_visible_options`, `${key}_conditional_matched`, `${key}_label` (see below) |
| Guards | `_initialized`, `_evaluating` (`#L26-L35`, `#L83`, `#L255-L257`) |
| Truthiness | none for values; a conditional rule matches when `!!result` (`#L283-L284`) |
| JS fallback | `new Function('__ctx__', prelude + body)` at `#L617-L627`, used **only** when FEEL throws, or without FEEL when the text looks like a JS function (`#L539-L549`, `#L556-L569`) |

## The context

- `buildContext(data, { form, includeSchemaFields: true })` (`#L571-L576`).
- Binding is the only evaluator that sets `includeSchemaFields`. Every schema key starts as `null`, then data overwrites it (`src/formjs/extention/FeelContextProvider.js#L136-L142`, `#L155-L159`). This mostly keeps the JavaScript fallback from throwing a ReferenceError.

## Field values (`feelExpression`)

- Result `undefined` means "evaluation failed" and is **not written** (`#L164-L167`).
- Any other result, `null` included, is written when it differs from the current value with `!==` (`#L169-L174`). So a bound field is effectively computed: a user edit is overwritten on the next run, and `else null` clears the field.
- Results for `datetime`, `date` and `time` fields are turned into the strings the date field expects: `YYYY-MM-DD HH:mm:ss`, `YYYY-MM-DD` or `HH:mm:ss` (space, not `T`) (`#L369-L450`).
- The original tests check both rules: a datetime FEEL result is stored as a form string, and a successful FEEL `null` is written without calling JavaScript (`src/formjs/extention/FeelContextProvider.test.ts#L173-L262`).

## Dropdown with `data_source: 'binding_value'`

- The result becomes the **options**, not the value (`#L153-L162`).
- It is normalised to `[{ label, value }]`: arrays, JSON strings, scalars and objects with `label`/`name`/`value` are accepted; empty items and duplicate values are dropped (`#L455-L507`).
- The options go to `${key}_binding_options` (`#L323-L333`).
- Selections that are no longer valid are pruned: filtered for multi-select, set to `null` for single-select (`#L335-L360`).

## FEEL-valued dropdown settings

- A setting such as `hierarchical_parent_field_key: "=region"` is evaluated and stored as `${key}_hierarchical_parent_field_key` in data (`#L193-L210`).
- A search of `src/formjs` and the host pages finds no reader of these `${key}_<setting>` data keys outside this file, so they are written but unused.

## Conditional option rules

- Rules are `{ condition, visible_options }` (`#L268-L294`).
- **All** matching rules are merged into one set; there is no first-match mode here (`#L286-L290`).
- Results go to `${key}_conditional_visible_options` (array) and `${key}_conditional_matched` (boolean) (`#L296-L314`).
- Radio and checklist renderers call `applyConditionalRules`, which uses these side keys first, before its own priority logic (`src/formjs/utils/conditionalRules.js#L23-L46`, `src/formjs/fieldTypes/radio/render/index.js#L46-L53`). So the `priority_mode` setting is ignored at runtime.
- When no rule matches, the renderers show all options (`conditionalRules.js#L33-L36`). See `article/13-conditional-options-algorithm`.

## Label sync

- The API single-select dropdown dispatches a DOM `CustomEvent('dropdown:labelSelected')` on `document` (`src/formjs/components/FormApiSingleSelectDropdown/FormApiSingleSelectDropdown.tsx#L347`).
- Binding listens on `document` and writes `{ [fieldKey]: value, [fieldKey + '_label']: label }` (`#L38-L57`).
- The listener is added in the constructor of every form instance and never removed.

## The JavaScript route

- `_looksLikeJavaScript` is true for text starting with `(()`, `(function`, `(async`, `function`, `async function`, `async ()` or `async(`; such text skips FEEL (`#L556-L569`). Bare `( … )` and `{ … }` stay FEEL; a test checks this (`src/formjs/extention/BindingEvaluator.date.test.ts#L127-L145`).
- The JS context keeps only identifier-safe keys and turns temporals and `Date`s into datetime strings (`#L583-L605`).
- Each key is declared with `const k = __ctx__["k"]`, so keys that are not valid parameter names cannot break `new Function` (`#L607-L629`).
- A thrown error inside returns `undefined`, which is not written (`#L621-L626`, `src/formjs/extention/BindingEvaluator.date.test.ts#L95-L125`).

## The panel side

- Entry id is the fixed string `feel-expression`, **not unique per field** (`src/formjs/extention/BindingEntry/BindingEntry.js#L19-L30`).
- It is a `FeelEntry` with `feel: 'required'`, label "Binding", `inline: true` (`#L39-L51`).
- Variables come from upstream `useVariables()` only, so host keys are not suggested (`#L37`).
- The provider (`FeelExpressionPropertiesProvider`) registers at priority 500 and `push`es to the end of "Form Logics" (`src/formjs/extention/BindingEntry/PropertiesProvider.js#L8`, `#L42-L49`).
- Type lists drift: the provider accepts 17 types including `button` (`PropertiesProvider.js#L16-L20`), the entry's `isDefaultVisible` list has 16 without `button` (`BindingEntry.js#L7-L11`).

## Known issues

- **Redundant writes.** `hasChanges = true` is set for every rule-bearing component on every run, even when nothing changed (`#L222`, `#L234`, `#L246`). Each run then calls `_setState`, which emits `changed` (`@bpmn-io/form-js-viewer dist/index.es.js#L10151-L10157`). Binding ignores its own event, but every other evaluator runs again.
- **Priority mode is bypassed** (above).
- **Global, leaking DOM listener** for label sync (`#L38-L58`).
- **Computed, not defaulted.** A bound value overwrites user input on every change (`#L169-L174`).
- **JavaScript fallback** (`#L617`).
- **Containers.** Only groups are walked (`#L62-L75`).

## In the Field Guide rebuild

Decisions from the blueprint (§10), not source facts:

- FEEL only. JavaScript bindings are rewritten in FEEL; durations replace the JS date maths (see `reference/feel-examples`, E14).
- "Priority" option mode is really applied; no extra re-render on every change.
- The side-key convention is taught in the "What actually gets submitted" lesson.
