---
id: reference/evaluator-required
title: Required evaluator
kind: reference
group: "Runtime evaluators"
group_order: 1
status: verified-against-source
summary: "RequiredEvaluator evaluates requiredExpression (or legacy required \"=…\", validate.required, legacy required: true), writes validate.required back into the runtime schema, re-renders through form._setState({schema}), patches DOM attributes and fires required.states.changed."
keywords: [requiredExpression, validate.required, required, RequiredEvaluator, required.states.changed, schema mutation, aria-required, fjs-required, drag.start, submit]
sources:
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L1-L397"
  - type: source
    ref: "src/formjs/extention/evaluations.ts#L15-L42"
  - type: source
    ref: "src/formjs/extention/RequiredEntry/RequiredEntry.js#L40-L103"
  - type: source
    ref: "src/formjs/extention/RequiredEntry/PropertiesProvider.js#L1-L78"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/RequiredValidator.js#L16"
    note: "the only listener of required.states.changed; not registered anywhere"
  - type: source
    ref: "src/formjs/extention/FeelContextProvider.test.ts#L145-L171"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer 2.3.0 dist/index.es.js#L8884-L8905, #L8645-L8665, #L10055-L10060, #L10151-L10157"
    note: "schema in state = registry field objects; validator reads field.validate; readOnly lives in properties; _setState emits changed"
  - type: decision
    ref: "Field Guide blueprint §10 (fx, FEEL & evaluators)"
related: [reference/schema-keys, reference/fx-toggle-pattern, reference/validation, reference/evaluator-disabled, reference/feel-context, reference/feel-engine-and-fallbacks, reference/events, reference/known-risks, article/08-five-evaluators-one-pattern, article/07-toggle-or-feel]
---

# Required evaluator

The Required evaluator makes `required` dynamic. Unlike Disabled and Readonly, it does not hand its states to FieldLock. It **writes the result back into the runtime schema** (`validate.required`), asks form-js to re-render, and also patches DOM attributes as a backup (`src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L179-L209`).

> Naming: domain identifiers from the source are renamed to neutral "record" words in this doc. The original names appear only in source ref paths. Refs without a file name below point to `RequiredEvaluator.js`.

## At a glance

| Item | Value |
|---|---|
| Service name | `requiredEvaluator` (`src/formjs/extention/evaluations.ts#L22`, `#L35`) |
| Loaded in | the viewer only |
| File | `src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js` (397 lines) |
| `$inject` | `['eventBus', 'form', 'feelContextProvider']` (`#L397`) |
| Schema keys read | 1. `requiredExpression` if non-empty; 2. legacy top-level `required` string starting with `=`; 3. `validate.required` that is `true` **or a string message**; 4. legacy top-level `required === true`; 5. otherwise `false` (`#L136-L170`, `#L232-L243`) |
| Identifier | `component.key` only; keyless components are skipped (`#L133-L135`) |
| Events in | `form.init` (after 50 ms); `changed` and `propertiesPanel.updated` (after **50 ms**); `drag.start` / `drag.end` (re-run after 100 ms) / `drag.canceled`; `form.rendered` (DOM pass after 50 ms); `submit` (`#L31-L88`) |
| Events out | `required.states.changed {states}` after a changed run (`#L206-L208`) **and on every `submit`** (`#L83-L88`) |
| Writes | `component.validate.required` in `form._state.schema`, then `form._setState({ schema: { ...schema } })` (`#L179-L199`); DOM attributes (`#L324-L348`) |
| Public reads | `isFieldRequired(key)`, `getRequiredStates()`, `clearStates()` (`#L384-L394`) |
| Guards | `_initialized`, `_evaluating`, `_isDragging` with a `_pendingEvaluation` flag (`#L31-L64`, `#L105-L109`) |
| Truthiness | boolean as is; `"true"`/`"false"` strings; other non-empty strings `true`; number `true` unless `0`; **any other value uses `!!value`**, so objects and lists are `true` (`#L309-L322`) |
| JS fallback | `new Function(...keys, body)` at `#L299`, used when FEEL throws or returns `null`/`undefined` (`#L256-L270`) |

## How a run works

1. If a drag is in progress, the run is postponed (`#L105-L109`).
2. It walks components, recursing only into groups (`#L91-L103`).
3. For each keyed field it computes `isRequired` by the precedence above (`#L142-L170`).
4. Change detection counts a field as changed if its state differs **or has never been stored**, so the first run always counts as a change (`#L172-L176`).
5. It mutates the field object:
   - if the field has no `validate` object, one is created, even for fields with no rule at all (`#L180-L182`);
   - required → `validate.required` is set to the static string message if there is one, otherwise `true` (`#L184-L186`);
   - not required → `validate.required` is deleted (`#L187-L191`).
6. If anything changed it calls `form._setState({ schema: { ...schema } })`. The shallow clone makes form-js re-render; the field objects inside are the same (`#L195-L199`).
7. It schedules a DOM pass, unless it thinks the form is read-only (`#L201-L204`), and fires `required.states.changed` (`#L206-L208`).

## Why the schema write works

- In form-js, the importer creates field objects, adds them to the `formFieldRegistry`, and returns them as the schema that goes into state (`@bpmn-io/form-js-viewer dist/index.es.js#L8884-L8905`).
- The validator reads `field.validate` from that registry (`dist/index.es.js#L8645-L8665`).
- So changing `form._state.schema.components[i].validate.required` changes what the validator checks. This is upstream behaviour, not a public API.

## DOM backup

- For each stored state it finds the field element and sets or removes `required` and `aria-required` on its inputs, the `.fjs-required` class and `data-required` (`#L324-L348`).
- The element is found with `document.querySelector` over the **whole page**: first by an input id ending in `-<field id>`, then by `name`, then by scanning every `.fjs-form-field` (`#L350-L382`).

## The panel side

- Entry id `requiredExpression-<field.id>`, `FeelToggleSwitchEntry`, `feel: 'optional'`, label "Required" (`src/formjs/extention/RequiredEntry/RequiredEntry.js#L91-L102`).
- `setValue`: `=…` goes to `requiredExpression` and `validate.required` is deleted; a static value sets or deletes `validate.required` and removes `requiredExpression` (`#L58-L89`). Other `validate` keys are kept because the whole object is copied first.
- The provider (priority 1000) **migrates legacy data inside `getGroups`**: a boolean top-level `required` is moved into `validate.required`, and a top-level `required` string starting with `=` drops `validate.required`. These are `editField` calls made while the panel renders (`src/formjs/extention/RequiredEntry/PropertiesProvider.js#L9`, `#L20-L36`).
- It removes the upstream entries `required` and `logic-required` and `unshift`s into "Form Logics" (`PropertiesProvider.js#L38-L45`, `#L67`).

## Known issues

- **Wrong read-only path.** It reads `form._state.readOnly` (`#L128`). form-js keeps it in `form._state.properties.readOnly` (`@bpmn-io/form-js-viewer dist/index.es.js#L10055-L10060`), so this check is always `false`.
- **Schema mutation as a side effect.** Every keyed field gets an empty `validate` object (`#L180-L182`). A static string message is deleted for the session when a rule says "not required" (`#L187-L191`).
- **Re-render cascade.** `_setState` emits `changed` (`dist/index.es.js#L10151-L10157`). This evaluator ignores it because `_evaluating` is still `true`, but every other evaluator runs again.
- **Nobody listens.** `required.states.changed` is consumed only by `RequiredValidator.js`, which is not registered in any module (`src/formjs/extention/FeelRuntimeEvaluator/RequiredValidator.js#L16`; `evaluations.ts#L15-L42`).
- **Page-wide DOM lookups** collide when several forms are on one page (`#L359-L379`).
- **Editor-only listeners** (`drag.*`, `propertiesPanel.updated`) never fire in the viewer (`#L31-L75`).
- **JavaScript fallback** (`#L299`).

## In the Field Guide rebuild

Decisions from the blueprint (§10), not source facts:

- FEEL only; one truthiness rule.
- The read-only check uses `properties.readOnly`.
- Lookups are scoped to the form container, not the whole document.
- No extra re-render on every change.
- Lesson "Required at runtime and validation" shows the schema-write approach next to a cleaner one.
