---
id: reference/evaluator-readonly
title: Readonly evaluator
kind: reference
group: "Runtime evaluators"
group_order: 2
status: verified-against-source
summary: "ReadonlyEvaluator turns readonlyExpression (or a legacy readonly string starting with =, or readonly: true) into a per-field Map and fires readonly.states.changed for FieldLock; only the string \"true\" counts as true."
keywords: [readonlyExpression, readonly, ReadonlyEvaluator, readonly.states.changed, FieldLock, isFieldReadonly, legacy readonly expression, truthiness]
sources:
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/ReadonlyEvaluator.js#L1-L149"
  - type: source
    ref: "src/formjs/extention/evaluations.ts#L15-L42"
  - type: source
    ref: "src/formjs/extention/ReadonlyEntry/ReadonlyEntry.js#L1-L85"
  - type: source
    ref: "src/formjs/extention/ReadonlyEntry/PropertiesProvider.js#L1-L76"
  - type: source
    ref: "src/formjs/extention/FieldLock/FieldLock.ts#L1-L144"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer 1.21.2 dist/index.es.js#L1293-L1306"
    note: "form-js also evaluates a readonly string starting with = natively"
  - type: decision
    ref: "Field Guide blueprint §10 (fx, FEEL & evaluators)"
related: [reference/field-lock, reference/evaluator-disabled, reference/schema-keys, reference/fx-toggle-pattern, reference/feel-context, reference/feel-engine-and-fallbacks, reference/known-risks, article/08-five-evaluators-one-pattern, article/07-toggle-or-feel]
---

# Readonly evaluator

The Readonly evaluator decides, for every field, whether a rule makes it read-only. It is the shortest and cleanest evaluator in the source (149 lines), which makes it the best one to learn from. Like the Disabled evaluator, it only computes states; FieldLock applies them (`src/formjs/extention/FeelRuntimeEvaluator/ReadonlyEvaluator.js#L3-L4`, `src/formjs/extention/FieldLock/FieldLock.ts#L4`).

> Naming: domain identifiers from the source are renamed to neutral "record" words in this doc. The original names appear only in source ref paths. Refs without a file name below point to `ReadonlyEvaluator.js`.

## At a glance

| Item | Value |
|---|---|
| Service name | `readonlyEvaluator` (`src/formjs/extention/evaluations.ts#L21`, `#L34`) |
| Loaded in | the viewer only |
| File | `src/formjs/extention/FeelRuntimeEvaluator/ReadonlyEvaluator.js` (149 lines) |
| `$inject` | `['eventBus', 'form', 'feelContextProvider']` (`#L145-L149`) |
| Schema keys read | 1. `readonlyExpression` if non-empty; 2. legacy `readonly` that is a string starting with `=`; 3. `readonly === true`; 4. otherwise `false` (`#L52-L55`, `#L74-L86`) |
| Identifier | `component.key || component.id` (`#L47-L50`) |
| Events in | `form.init` (after 50 ms), `changed` (after 10 ms), `propertiesPanel.updated` (after 50 ms), all through `_scheduleEvaluation` (`#L13-L32`) |
| Events out | `readonly.states.changed` with `{ states }`, only when a state changed (`#L57-L68`) |
| Writes | an in-memory `Map` `_readonlyStates` only (`#L9`, `#L61`) |
| Public reads | `isFieldReadonly(id)`, `getReadonlyStates()` (`#L136-L142`) |
| Guards | `_initialized` and `_evaluating`, checked before scheduling and inside the timeout (`#L22-L32`); `_evaluating` is reset in `finally` (`#L69-L71`) |
| Truthiness | boolean as is; number `true` unless `0`; **only the string `"true"`** (trimmed, any case) is `true`; everything else is `false` (`#L127-L134`) |
| JS fallback | `new Function(...keys, "'use strict'; return (<expr>);")` at `#L107-L111`, used when FEEL throws **or** returns `null`/`undefined` (`#L95-L115`) |

## How a run works

1. `evaluateAll()` reads `form._state.schema` and stops if there is none (`#L34-L38`).
2. It walks **every** nested `components` array, not only groups. This is the only evaluator that also reaches fields inside dynamic lists and other containers (`#L118-L125`).
3. For each component with a key or id it picks the expression, evaluates it, and converts the result with `_interpretAsBoolean`. Without an expression it uses `readonly === true` (`#L46-L55`).
4. If any state differs from the stored one, it fires `readonly.states.changed` (`#L57-L68`).

## Evaluation pipeline

- `^=\s*` is stripped (`#L89`).
- The context is `feelContextProvider.buildContext(data, { form, includeSchemaFields: false })` (`#L90-L93`). See `reference/feel-context`.
- FEEL first; a `null` or `undefined` result, or an exception, falls through to JavaScript (`#L95-L104`).
- The JavaScript fallback has no inner `try`; an error is caught outside and gives `false` (`#L106-L115`).

## Legacy `readonly: "=…"`

- Upstream form-js lets `readonly` itself hold a FEEL expression and evaluates it natively (`@bpmn-io/form-js-viewer dist/index.es.js#L1293-L1306`).
- The source still reads such a string as the expression when `readonlyExpression` is empty (`#L80-L83`), and the panel entry still shows it (`src/formjs/extention/ReadonlyEntry/ReadonlyEntry.js#L54-L56`).
- So a legacy field can be evaluated twice: once natively by form-js and once by this evaluator.

## The panel side

- Entry id `readonlyExpression-<field.id>`, `FeelToggleSwitchEntry` with `feel: 'optional'`, label "Read only" (`src/formjs/extention/ReadonlyEntry/ReadonlyEntry.js#L19-L27`, `#L74-L85`).
- `setValue`: a value starting with `=` goes to `readonlyExpression` and `readonly` is set to `false`; otherwise `readonly = !!value` and `readonlyExpression` is removed (`#L61-L72`).
- The provider registers at priority 1000, removes the upstream entries `readonly` and `logic-readonly`, and `unshift`s into "Form Logics" (`src/formjs/extention/ReadonlyEntry/PropertiesProvider.js#L12`, `#L26-L28`, `#L67`).
- Type lists drift: the provider accepts 17 types including `gridfield` (`PropertiesProvider.js#L17-L21`), but the entry's `isDefaultVisible` list has 16 and leaves `gridfield` out (`ReadonlyEntry.js#L8-L12`, `#L26`).

## What happens with the state

- FieldLock subscribes to `readonly.states.changed` and reads `isFieldReadonly(key || id)` (`src/formjs/extention/FieldLock/FieldLock.ts#L4`, `#L83-L87`).
- If the whole form is read-only, FieldLock makes every field read-only and none disabled, whatever the rules say. See `reference/field-lock`.
- A read-only field is still submitted. The host filters only disabled and hidden fields (`src/pages/(new record)/components/StartProcessForm/index.tsx#L171-L196`).

## Known issues

- **Truthiness differs from every other evaluator.** `"yes"` is `false` here but `true` for Disabled, Hide, Persistent, Show latest value and Required (`#L127-L134`; compare `DisabledEvaluator.js#L231-L244`).
- **JavaScript fallback** on FEEL `null` or error (`#L106-L111`).
- **Different tree walk.** It recurses into all containers, while the other evaluators recurse only into groups (`#L118-L125`). Children of a dynamic list are keyed by their relative key, so one state covers all list items.
- **Dead listener.** `propertiesPanel.updated` never fires in the viewer (`#L19`).
- **Private API.** It reads `form._state` (`#L35`, `#L43`).

## In the Field Guide rebuild

Decisions from the blueprint (§10), not source facts:

- FEEL only; the fallback is removed.
- One truthiness rule shared by all evaluators.
- The legacy `readonly: "=…"` form is documented as native form-js behaviour; the custom key stays `readonlyExpression`.
- FieldLock and its rules are kept exactly.
