---
id: reference/evaluator-show-latest-value
title: Show latest value evaluator
kind: reference
group: "Runtime evaluators"
group_order: 8
status: verified-against-source
summary: "ShowLatestValueEvaluator evaluates showLatestValueExpression (or showLatestValue: true) per keyed field, marks the DOM and fires showLatestValue.states.changed; the host pre-fills newly flagged fields from the record's latest variable values."
keywords: [showLatestValueExpression, showLatestValue, ShowLatestValueEvaluator, showLatestValue.states.changed, isFieldShowingLatestValue, record history, pre-fill]
sources:
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/ShowLatestValueEvaluator.js#L1-L295"
  - type: source
    ref: "src/formjs/extention/evaluations.ts#L15-L42"
  - type: source
    ref: "src/formjs/extention/ShowLatestValueEntry/ShowLatestValueEntry.js#L1-L77"
  - type: source
    ref: "src/formjs/extention/ShowLatestValueEntry/ShowLatestValuePropertiesProvider.js#L1-L67"
  - type: source
    ref: "src/pages/(record detail)/shared/WorkflowForms/SharedFormComponents.tsx#L355-L440, #L637-L722, #L742-L830"
    note: "host app: collects the states and pre-fills from latest values"
  - type: decision
    ref: "Field Guide blueprint §10 (fx, FEEL & evaluators)"
related: [reference/evaluator-persistent, reference/evaluator-latest-binding, reference/schema-keys, reference/fx-toggle-pattern, reference/feel-engine-and-fallbacks, reference/events, article/08-five-evaluators-one-pattern, article/07-toggle-or-feel]
---

# Show latest value evaluator

"Show latest value" means: when this step opens, fill the field with the latest value the record already has for it. Like Persistent, the evaluator only **signals**. It computes a state per field and marks the DOM; the host does the pre-fill (`src/formjs/extention/FeelRuntimeEvaluator/ShowLatestValueEvaluator.js#L92-L135`).

> Naming: domain identifiers from the source are renamed to neutral "record" words in this doc. The original names appear only in source ref paths. Refs without a file name below point to `ShowLatestValueEvaluator.js`.

## At a glance

| Item | Value |
|---|---|
| Service name | `showLatestValueEvaluator` (`src/formjs/extention/evaluations.ts#L25`, `#L38`) |
| Loaded in | the viewer only |
| File | `src/formjs/extention/FeelRuntimeEvaluator/ShowLatestValueEvaluator.js` (295 lines) |
| `$inject` | `['eventBus', 'form', 'feelContextProvider']` (`#L295`) |
| Schema keys read | 1. `showLatestValueExpression` if non-empty; 2. `showLatestValue === true`; 3. otherwise `false` (`#L100-L123`, `#L143-L153`) |
| Identifier | `component.key` only; groups and other keyless components are skipped (`#L93-L95`) |
| Events in | `form.init` (after 50 ms), `changed` (after 10 ms), `propertiesPanel.updated` (after 50 ms), `form.rendered` (DOM pass after 50 ms) (`#L29-L54`) |
| Events out | `showLatestValue.states.changed {states}` when any state changed (`#L130-L135`) |
| Writes | the `Map` `_showLatestValueStates`; DOM class `.fjs-show-latest-value` and `data-show-latest-value` (`#L155-L170`) |
| Public reads | `isFieldShowingLatestValue(key)`, `getShowLatestValueStates()`, `clearStates()` (`#L282-L292`) |
| Guards | `_initialized`, `_evaluating` (`#L36-L41`) |
| Truthiness | same as Disabled, Hide and Persistent (`#L267-L280`) |
| JS fallback | `new Function` at `#L257`, used when FEEL throws or returns `null`/`undefined` (`#L205-L231`) |

## How the host uses it

- On a workflow step the host collects the keys whose state is `true`, falling back to the static flag when the service is missing (`src/pages/(record detail)/shared/WorkflowForms/SharedFormComponents.tsx#L428-L439`).
- When a key **newly** becomes `true`, it looks up the record variable with that name and writes its `latest_value` into the form data through `form._setState` (`#L742-L830`, `#L637-L722`).
- Empty values and the engine's empty-string marker are not written (`#L686-L690`, `#L710-L716`).
- For a cell of a grid field, the whole grid value is restored from the grid's variable (`#L680-L706`).

## The panel side

- Entry id `showLatestValueExpression-<field.id>`, `FeelToggleSwitchEntry`, `feel: 'optional'`, label "Show Latest Value" (`src/formjs/extention/ShowLatestValueEntry/ShowLatestValueEntry.js#L18-L27`, `#L70-L73`).
- `setValue`: `=…` goes to `showLatestValueExpression` and `showLatestValue` becomes `false`; otherwise `showLatestValue = !!value` and the expression is removed (`#L53-L63`).
- The provider registers at priority 1000 and `push`es into "Form Logics" for 17 types (`src/formjs/extention/ShowLatestValueEntry/ShowLatestValuePropertiesProvider.js#L13`, `#L18-L22`, `#L58`).

## Known issues

- **No consumer of the event.** Nothing listens to `showLatestValue.states.changed`; the host polls the service.
- **Pre-fill lives in the host**, outside the DI module, so a form embedded elsewhere gets the state but no pre-fill.
- **Page-wide DOM lookups**, as in Persistent (`#L172-L203`).
- **JavaScript fallback** (`#L257`).
- **Dead listener**: `propertiesPanel.updated` (`#L44-L49`).

## In the Field Guide rebuild

Decisions from the blueprint (§10), not source facts:

- FEEL only; one truthiness rule; form-scoped lookups.
- The evaluator computes the state only, as in the source; nothing in the Field Guide pre-fills the field yet (no code reads `isFieldShowingLatestValue`). The Inspector shows the state; to fill a field from history today, use Latest Binding (`reference/evaluator-latest-binding`).
- Compare with `reference/evaluator-latest-binding`, which computes a value from history and writes it.
