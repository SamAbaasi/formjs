---
id: reference/evaluator-persistent
title: Persistent evaluator
kind: reference
group: "Runtime evaluators"
group_order: 5
status: verified-against-source
summary: "PersistentEvaluator evaluates persistentExpression (or persistent: true) per field or group, marks the DOM with .fjs-persistent and fires persistent.states.changed; the host reads isFieldPersistent() at submit to keep the data of hidden fields."
keywords: [persistentExpression, persistent, PersistentEvaluator, persistent.states.changed, isFieldPersistent, hidden field submit, signal-only evaluator]
sources:
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/PersistentEvaluator.js#L1-L299"
  - type: source
    ref: "src/formjs/extention/evaluations.ts#L15-L42"
  - type: source
    ref: "src/formjs/extention/PersistentEntry/PersistentEntry.js#L1-L88"
  - type: source
    ref: "src/formjs/extention/PersistentEntry/PersistentPropertiesProvider.js#L1-L68"
  - type: source
    ref: "src/pages/(new record)/components/StartProcessForm/index.tsx#L81-L200"
    note: "host app: hidden + persistent fields are still submitted"
  - type: source
    ref: "src/pages/(record detail)/shared/WorkflowForms/SharedFormComponents.tsx#L355-L440"
    note: "host app: workflow steps collect the same states"
  - type: decision
    ref: "Field Guide blueprint §10 (fx, FEEL & evaluators)"
related: [reference/evaluator-hide, reference/evaluator-show-latest-value, reference/schema-keys, reference/fx-toggle-pattern, reference/feel-engine-and-fallbacks, reference/events, reference/feel-examples, article/08-five-evaluators-one-pattern, article/07-toggle-or-feel]
---

# Persistent evaluator

"Persistent" means: keep and submit this field's value even when the field is hidden. Form-js has no such key, so the evaluator only **signals**. It computes a state per field, marks the DOM, and the host uses the state when it builds the submitted data (`src/formjs/extention/FeelRuntimeEvaluator/PersistentEvaluator.js#L94-L138`; `src/pages/(new record)/components/StartProcessForm/index.tsx#L171-L196`).

> Naming: domain identifiers from the source are renamed to neutral "record" words in this doc. The original names appear only in source ref paths. Refs without a file name below point to `PersistentEvaluator.js`.

## At a glance

| Item | Value |
|---|---|
| Service name | `persistentEvaluator` (`src/formjs/extention/evaluations.ts#L24`, `#L37`) |
| Loaded in | the viewer only |
| File | `src/formjs/extention/FeelRuntimeEvaluator/PersistentEvaluator.js` (299 lines) |
| `$inject` | `['eventBus', 'form', 'feelContextProvider']` (`#L299`) |
| Schema keys read | 1. `persistentExpression` if non-empty; 2. `persistent === true`; 3. otherwise `false` (`#L103-L126`, `#L146-L156`) |
| Identifier | `component.key || component.id`, so a group can be persistent (`#L95-L97`) |
| Events in | `form.init` (after 50 ms), `changed` (after 10 ms), `propertiesPanel.updated` (after 50 ms), `form.rendered` (DOM pass after 50 ms) (`#L29-L54`) |
| Events out | `persistent.states.changed {states}` when any state changed (`#L133-L138`) |
| Writes | the `Map` `_persistentStates`; DOM class `.fjs-persistent` and `data-persistent="true"` (`#L158-L173`) |
| Public reads | `isFieldPersistent(id)`, `getPersistentStates()`, `clearStates()` (`#L285-L296`) |
| Guards | `_initialized`, `_evaluating` (`#L36-L41`) |
| Truthiness | same as Disabled and Hide (`#L270-L283`) |
| JS fallback | `new Function` at `#L260`, used when FEEL throws or returns `null`/`undefined` (`#L219-L231`) |

## How the host uses it

- Start form: the host collects `disabled`, `hidden` and `persistent` lists through `form.get('<name>Evaluator')` (`src/pages/(new record)/components/StartProcessForm/index.tsx#L81-L124`).
- It then builds the submit data (`#L126-L200`):
  - fields in a disabled group, and disabled fields, are dropped;
  - fields in a hidden group are dropped unless that group is persistent;
  - hidden fields are dropped unless they are persistent;
  - everything else is kept.
- Workflow steps collect the same states, keyed by key, id and data path (`src/pages/(record detail)/shared/WorkflowForms/SharedFormComponents.tsx#L355-L440`).

## The panel side

- Entry id `persistentExpression-<field.id>`, `FeelToggleSwitchEntry`, `feel: 'optional'`, label "Persistent" (`src/formjs/extention/PersistentEntry/PersistentEntry.js#L19-L27`, `#L81-L84`).
- `setValue`: `=…` goes to `persistentExpression` and `persistent` becomes `false`; otherwise `persistent = !!value` and the expression is removed (`#L58-L75`).
- The provider registers at priority 1000 and `push`es into "Form Logics" (`src/formjs/extention/PersistentEntry/PersistentPropertiesProvider.js#L12`, `#L59`).
- It is the only fx provider that also accepts `group` and `dynamiclist` (19 types) (`PersistentPropertiesProvider.js#L17-L23`).

## Example

The neutral incident sample keeps the work status when it is hidden, except in Update mode when it is empty:

```
persistentExpression: =action != "Update" or (work_status != null and work_status != "")
```

See `reference/feel-examples` (E17).

## Known issues

- **Dynamic lists are accepted in the panel but not evaluated.** The provider offers the entry on `dynamiclist` (`PersistentPropertiesProvider.js#L22`), but the walk recurses only into groups (`#L64`). The list itself is still evaluated as a component.
- **No consumer of the event.** Nothing listens to `persistent.states.changed`; the host polls `isFieldPersistent()`.
- **Page-wide DOM lookups** (`#L175-L206`).
- **JavaScript fallback** (`#L260`).
- **Dead listener**: `propertiesPanel.updated` (`#L44-L49`).

## In the Field Guide rebuild

Decisions from the blueprint (§10), not source facts:

- FEEL only; one truthiness rule; form-scoped lookups.
- The "what actually gets submitted" lesson shows the host filter (disabled → dropped, hidden → dropped unless persistent) with a data inspector.
