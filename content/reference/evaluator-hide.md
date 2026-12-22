---
id: reference/evaluator-hide
title: Hide evaluator
kind: reference
group: "Runtime evaluators"
group_order: 4
status: verified-against-source
summary: "HideEvaluator re-evaluates the upstream conditional.hide key with the extension's FEEL context, hides matching field elements with display:none and fires hidden.states.changed; form-js also evaluates the same key natively, so hide runs twice."
keywords: [conditional.hide, hide, HideEvaluator, hidden.states.changed, isFieldHidden, Hide if, native condition, display none, fjs-hidden, persistent]
sources:
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/HideEvaluator.js#L1-L275"
  - type: source
    ref: "src/formjs/extention/evaluations.ts#L15-L42"
  - type: source
    ref: "src/formjs/extention/HideIfEntry/HideIfEntry.js#L1-L77"
  - type: source
    ref: "src/formjs/extention/HideIfEntry/HideIfPropertiesProvider.js#L1-L76"
  - type: source
    ref: "src/formjs/utils/constants.js#L1-L9"
  - type: source
    ref: "src/formjs/index.ts#L105-L118"
    note: "CustomForm fires form.rendered after importSchema"
  - type: source
    ref: "src/pages/(new record)/components/StartProcessForm/index.tsx#L81-L200"
    note: "host app: hidden fields are dropped on submit unless persistent"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer 1.21.2 dist/index.es.js#L1239-L1243, #L2081-L2082, #L6693"
    note: "native conditional.hide evaluation with the local (scoped) expression context"
  - type: decision
    ref: "Field Guide blueprint §3 (Two FEEL engines) and §10"
related: [reference/evaluator-persistent, reference/schema-keys, reference/feel-context, reference/feel-engine-and-fallbacks, reference/events, reference/known-risks, reference/feel-examples, reference/feel-traps, article/08-five-evaluators-one-pattern, article/19-form-logics-group]
---

# Hide evaluator

The Hide evaluator reads the **upstream** key `conditional.hide`, the same key form-js evaluates natively. It evaluates it a second time with the extension's FEEL context (host keys included), hides the matching DOM elements with `display: none`, and publishes the states so the host can filter submitted data (`src/formjs/extention/FeelRuntimeEvaluator/HideEvaluator.js#L101-L127`, `#L135-L150`).

> Naming: domain identifiers from the source are renamed to neutral "record" words in this doc. The original names appear only in source ref paths. Refs without a file name below point to `HideEvaluator.js`.

## At a glance

| Item | Value |
|---|---|
| Service name | `hideEvaluator` (`src/formjs/extention/evaluations.ts#L26`, `#L39`) |
| Loaded in | the viewer only |
| File | `src/formjs/extention/FeelRuntimeEvaluator/HideEvaluator.js` (275 lines) |
| `$inject` | `['eventBus', 'form', 'feelContextProvider']` (`#L275`) |
| Schema keys read | `conditional.hide` only. No expression → `false` (`#L98-L114`) |
| Identifier | `component.key || component.id`, so groups get a state too (`#L94-L96`) |
| Events in | `form.init` (after 50 ms), `changed` (after 10 ms), `propertiesPanel.updated` (after 50 ms), `form.rendered` (DOM pass after 50 ms) (`#L29-L54`) |
| Events out | `hidden.states.changed {states}` when any state changed (`#L122-L127`) |
| Writes | the `Map` `_hiddenStates`; the DOM: `style.display = 'none'` and `.fjs-hidden`, inside `requestAnimationFrame` (`#L135-L150`) |
| Public reads | `isFieldHidden(id)`, `getHiddenStates()`, `clearStates()` (`#L262-L272`) |
| Guards | `_initialized`, `_evaluating` (`#L36-L41`) |
| Truthiness | same as Disabled: booleans; `"true"`/`"false"`; any other non-empty string `true`; numbers `true` unless `0`; anything else `false` (`#L247-L260`) |
| JS fallback | `new Function(...keys, body)` at `#L237`, used when FEEL throws or returns `null`/`undefined` (`#L196-L208`) |

## Two engines, one key

- form-js evaluates `conditional.hide` itself for every field, with its own FEEL engine and the **local** expression context, which knows about dynamic-list items (`@bpmn-io/form-js-viewer dist/index.es.js#L2081-L2082`, `#L1239-L1243`).
- This evaluator uses `feelContextProvider.buildContext(data, { form, includeSchemaFields: false })`, a **global** context that adds host keys and coerces values (`#L215-L220`). See `reference/feel-context`.
- The two can disagree. Example: an expression that reads a host key sees `null` natively but a value here. Another: a FEEL `null` result **hides** the field natively, because Form.js runs the rule as a unary test and `null` counts as a match (upstream `#L287-L302`; run in Chrome on 1.21.2 and 2.3.0: `=minutes > 5` hides the field while `minutes` is empty). Here it triggers the JavaScript fallback.
- The DOM write from this evaluator and the native render both act on the same field.

## DOM lookup

- `_findFieldElement` turns a key into the component id, then searches the **whole document** for an `input`, `select` or `textarea` whose id ends with `-<id>`, then by `name`, then by scanning all `.fjs-form-field` elements (`#L152-L183`).
- The match is `closest('.fjs-form-field')` of that input (`#L164`, `#L169`).
- A group has no own input with that id suffix, so a hidden group is not found here; only the native form-js hide affects it.

## What the host does with it

- At submit the host reads `isFieldHidden(...)` and drops hidden fields, and fields of hidden groups, **unless** the field (or group) is persistent (`src/pages/(new record)/components/StartProcessForm/index.tsx#L109-L112`, `#L171-L196`).
- That is why `reference/evaluator-persistent` exists.

## The panel side

- Entry id `hideIfExpression-<field.id>`, a plain `FeelEntry` with `feel: 'required'`, label "Hide if" (`src/formjs/extention/HideIfEntry/HideIfEntry.js#L14-L22`, `#L65-L77`).
- `setValue` writes `{ ...field.conditional, hide }`; an empty value deletes `hide`, and an empty `conditional` object is removed (`#L45-L63`).
- The provider (priority 1000) removes the **whole upstream `condition` group** and the entries `hide`, `conditional-hide`, `hideExpression`, then `push`es its entry to the end of "Form Logics" (`src/formjs/extention/HideIfEntry/HideIfPropertiesProvider.js#L13`, `#L19-L31`, `#L66-L67`).
- Supported types come from the shared 28-type `SUPPORTED_TYPES` list in `utils/constants.js`; HideIf is the only provider that uses it (`HideIfPropertiesProvider.js#L3`, `#L34`; `src/formjs/utils/constants.js#L1-L9`).

## Known issues

- **Hide is evaluated twice** with two contexts and two rule sets (above).
- **Page-wide DOM lookups** (`#L161-L179`): several forms on one page can hide each other's fields.
- **Groups and containers.** Only groups are walked (`#L64`), and hidden groups are never found in the DOM.
- **JavaScript fallback** (`#L237`).
- **No consumer of the event.** Nothing in `src/formjs` listens to `hidden.states.changed`; the host polls `isFieldHidden()` instead.
- **Dead listener**: `propertiesPanel.updated` (`#L44-L49`).

## In the Field Guide rebuild

Decisions from the blueprint (§3, §10), not source facts:

- Hide is still evaluated **twice**, as in the source: Form.js evaluates `conditional.hide` with the form data (`@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L2081`), and `HideEvaluator` evaluates it again with the full Form Logics context (`src/formjs/runtime/ruleEvaluators.ts`, class `HideEvaluator`). The blueprint planned a single evaluation; it is not built. When the two disagree (a rule that reads a host key, such as `record_status`), FieldLock hides the field but Form.js still counts it as shown: its value stays in the submitted data and Form.js still validates it. Lesson 35 and the compare lab show the two answers side by side.
- FEEL only; one truthiness rule, with one exception: a `null` Hide rule hides the field, as in Form.js; lookups scoped to the form.
- Hide rules in the samples are "negative logic": they say when to hide, not when to show. See `reference/feel-examples` and `reference/feel-traps`.
