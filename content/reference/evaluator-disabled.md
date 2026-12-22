---
id: reference/evaluator-disabled
title: Disabled evaluator
kind: reference
group: "Runtime evaluators"
group_order: 3
status: verified-against-source
summary: "DisabledEvaluator turns disabledExpression (or the static disabled flag) into a per-field Map and fires disabled.states.changed; FieldLock applies it, and the host drops disabled fields on submit."
keywords: [disabledExpression, disabled, DisabledEvaluator, disabled.states.changed, FieldLock, isFieldDisabled, truthiness, new Function, JS fallback]
sources:
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L1-L259"
  - type: source
    ref: "src/formjs/extention/evaluations.ts#L15-L42"
  - type: source
    ref: "src/formjs/extention/DisabledEntry/DisabledEntry.js#L1-L87"
  - type: source
    ref: "src/formjs/extention/DisabledEntry/PropertiesProvider.js#L1-L79"
  - type: source
    ref: "src/formjs/extention/FieldLock/FieldLock.ts#L1-L144"
  - type: source
    ref: "src/formjs/extention/FeelContextProvider.test.ts#L145-L171"
    note: "original test: host keys reach this evaluator"
  - type: source
    ref: "src/pages/(new record)/components/StartProcessForm/index.tsx#L81-L200"
    note: "host app: submit filtering reads isFieldDisabled"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer 1.21.2 dist/index.es.js#L2078-L2080, #L9672-L9692"
    note: "native disabled precedence; validate() skips only schema-disabled fields"
  - type: upstream
    ref: "feelin 4.6.0 dist/index.esm.js#L1248"
    note: "probe: unknown names and comparisons with null evaluate to null"
  - type: decision
    ref: "Field Guide blueprint §10 (fx, FEEL & evaluators)"
related: [reference/field-lock, reference/schema-keys, reference/fx-toggle-pattern, reference/evaluator-readonly, reference/feel-context, reference/feel-engine-and-fallbacks, reference/events, reference/known-risks, article/08-five-evaluators-one-pattern, article/07-toggle-or-feel]
---

# Disabled evaluator

The Disabled evaluator decides, for every field, whether it is disabled. It only computes states: it keeps them in a `Map` and announces them with an event. It does not touch the DOM; FieldLock hands the states to the fields (`src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L5-L6`, `src/formjs/extention/FieldLock/FieldLock.ts#L4`).

> Naming: domain identifiers from the source are renamed to neutral "record" words in this doc. The original names appear only in source ref paths. Refs without a file name below point to `DisabledEvaluator.js`.

## At a glance

| Item | Value |
|---|---|
| Service name | `disabledEvaluator` (`src/formjs/extention/evaluations.ts#L20`, `#L33`) |
| Loaded in | the viewer (`CustomForm`) only, through the evaluations module (`src/formjs/extention/evaluations.ts#L15-L42`) |
| File | `src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js` (259 lines) |
| `$inject` | `['eventBus', 'form', 'feelContextProvider']` (`#L259`) |
| Schema keys read | 1. `disabledExpression` if it is a non-empty string; 2. `disabled === true`; 3. otherwise `false` (`#L100-L123`, `#L149-L159`) |
| Identifier | `component.key`, or `component.id` for keyless components such as groups (`#L92-L94`) |
| Events in | `form.init` (run after 50 ms), `changed` (after 10 ms), `propertiesPanel.updated` (after 50 ms) (`#L31-L51`) |
| Events out | `disabled.states.changed` with `{ states }`, only when at least one state changed (`#L136-L140`) |
| Writes | nothing in the form; an in-memory `Map` `_disabledStates` (`#L14`, `#L128`) |
| Public reads | `isFieldDisabled(id)`, `getDisabledStates()`, `clearStates()` (`#L246-L256`) |
| Guards | `_initialized` (set on `form.init`) and `_evaluating`, checked before scheduling and again inside the timeout (`#L38-L43`) |
| Truthiness | boolean as is; string `"true"`/`"false"` (trimmed, any case); any other non-empty string is `true`; number is `true` unless `0`; anything else is `false` (`#L231-L244`) |
| JS fallback | `new Function(...keys, body)` at `#L221`, used when FEEL throws **or** returns `null`/`undefined` (`#L174-L191`) |

## How a run works

1. `evaluateAll()` returns early if `form._state.schema` is missing (`#L70-L74`).
2. It reads the schema and data from the private `form._state` (`#L79-L80`).
3. It collects components, recursing **only into `type === 'group'`**. Fields inside a `dynamiclist` or any other container are not visited (`#L54-L68`).
4. For each component it applies the precedence above. An exception while evaluating gives `false` (`#L100-L123`).
5. It compares each new state with the previous one and sets the new state in the Map (`#L125-L128`).
6. If anything changed, it fires `disabled.states.changed` with the whole Map as a plain object (`#L136-L140`).

## Evaluation pipeline

- A leading `=` is stripped (`#L165-L169`).
- The context comes from `feelContextProvider.buildContext(data, { form, includeSchemaFields: false })`. So host keys and coerced form values are visible, but schema keys without data are not pre-set to `null` (`#L198-L203`). See `reference/feel-context`.
- FEEL runs first through `FeelEngine.evaluate('expression', …)`, a thin wrapper over feelin (`#L174-L188`, `src/formjs/extention/FeelEngine.js#L27-L36`).
- A FEEL result of `null` or `undefined` is treated as failure, and the same text is run as JavaScript (`#L182-L191`). In feelin an unknown name, or a comparison with `null`, evaluates to `null` (probe on feelin 4.6.0, `dist/index.esm.js#L1248`), so a typo or an empty field sends the expression to JavaScript.
- The JavaScript body is `'use strict'; try { return (<expr>) } catch { return false }`, with every context key passed as a parameter (`#L205-L229`).

## What happens with the state

- **FieldLock** listens to `disabled.states.changed` and reads `isFieldDisabled(key || id)` when it renders a field. A rule can only add a lock (`src/formjs/extention/FieldLock/FieldLock.ts#L4`, `#L83-L87`). See `reference/field-lock`.
- **The host** calls `form.get('disabledEvaluator').isFieldDisabled(...)` before submit and drops the data of disabled fields, and of fields in disabled groups (`src/pages/(new record)/components/StartProcessForm/index.tsx#L93-L107`, `#L171-L186`).
- Upstream form-js keeps its own rule: a read-only form disables nothing, and only the schema `disabled` flag counts natively (`@bpmn-io/form-js-viewer dist/index.es.js#L2078-L2080`).

## The panel side

- Entry id `disabledExpression-<field.id>`, a `FeelToggleSwitchEntry` with `feel: 'optional'`, label "Disabled" (`src/formjs/extention/DisabledEntry/DisabledEntry.js#L17-L25`, `#L75-L86`).
- `getValue` shows the expression when it is non-empty, otherwise the static boolean (`#L44-L52`).
- `setValue`: a value starting with `=` is written to `disabledExpression` and the static flag is set to `false`. Anything else becomes `disabled = !!value`, and `disabledExpression` is removed (`#L54-L73`). The two writes are two separate `editField` calls. See `reference/fx-toggle-pattern`.
- The provider registers at priority 1000, removes the upstream entries `disabled` and `logic-disabled` from every group, and `unshift`s its entry into the shared "Form Logics" group (`src/formjs/extention/DisabledEntry/PropertiesProvider.js#L13`, `#L24-L32`, `#L39-L68`).
- It applies to 17 types: `textfield`, `textarea`, `number`, `select`, `radio`, `checkbox`, `checklist`, `taglist`, `datetime`, `date`, `time`, `dropdown`, `datagrid`, `button`, `gridfield`, `fileupload`, `newImageView` (`#L18-L22`).

## Known issues

- **JavaScript runs schema text.** Any expression that FEEL rejects, or that FEEL answers with `null`, is executed as page JavaScript (`DisabledEvaluator.js#L182-L191`, `#L221`). FEEL `and`/`or` are syntax errors in JavaScript, so those expressions end as `false`.
- **Truthiness differs from Readonly.** Here a non-empty string such as `"no"` counts as `true`; the Readonly evaluator accepts only `"true"` (`#L231-L244`, `src/formjs/extention/FeelRuntimeEvaluator/ReadonlyEvaluator.js#L127-L134`).
- **Containers are skipped.** Only groups are walked (`#L62`).
- **A rule-disabled field is still validated.** Upstream `validate()` skips only fields whose schema `disabled` is `true` (`@bpmn-io/form-js-viewer dist/index.es.js#L9689-L9692`). This evaluator never writes the schema.
- **Dead listener.** `propertiesPanel.updated` is an editor event; it never fires on the viewer's bus (`#L45-L51`).
- **Deferral, not debounce.** Each `changed` schedules a new timeout; nothing is cancelled (`#L38-L43`).
- **Private API.** It reads `form._state` directly (`#L71`, `#L79-L80`).

## In the Field Guide rebuild

These are decisions from the blueprint (§10), not facts about the source:

- FEEL only: the JavaScript fallback is removed.
- One truthiness rule for every evaluator.
- Evaluators also walk dynamic lists, not only groups.
- The state contract stays: a Map of states, `disabled.states.changed`, and FieldLock applying the lock.
