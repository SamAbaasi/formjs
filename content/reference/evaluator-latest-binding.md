---
id: reference/evaluator-latest-binding
title: Latest Binding evaluator
kind: reference
group: "Runtime evaluators"
group_order: 7
status: verified-against-source
summary: "LatestBindingEvaluator computes a field from latestBindingExpression where referenced fields fall back to the record's latest non-empty history value; null or empty never clears, user edits are kept (dirty tracking), and read-only forms are never re-evaluated."
keywords: [latestBindingExpression, Latest Binding, LatestBindingEvaluator, latestOf, isSet, record history, record.variables.set, record.context.set, dirty tracking, _lastAuto, read-only step, import.done]
sources:
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/LatestBindingEvaluator.js#L1-L359"
  - type: source
    ref: "src/formjs/extention/evaluations.ts#L15-L42"
  - type: source
    ref: "src/utils/latestBinding.ts#L40-L247"
    note: "host app helpers: expression keys, context overlay, latestOf/isSet"
  - type: source
    ref: "src/utils/latestBinding.ts#L249-L325"
    note: "host app: submit rules for empty Latest Binding fields"
  - type: source
    ref: "src/formjs/extention/LatestBindingEntry/LatestBindingEntry.js#L1-L54"
  - type: source
    ref: "src/formjs/extention/LatestBindingEntry/LatestBindingPropertiesProvider.js#L1-L58"
  - type: source
    ref: "src/formjs/extention/LatestBindingEvaluator.test.ts#L1-L335"
    note: "original tests: never clears on else null; Binding skips owned fields; read-only guard"
  - type: source
    ref: "src/pages/(record detail)/shared/WorkflowForms/SharedFormComponents.tsx#L862-L892"
    note: "host app: fires the context and variables events, then calls evaluateAll()"
  - type: decision
    ref: "Field Guide blueprint §10 (fx, FEEL & evaluators)"
related: [reference/evaluator-binding, reference/evaluator-show-latest-value, reference/schema-keys, reference/feel-context, reference/feel-engine-and-fallbacks, reference/events, reference/feel-examples, article/08-five-evaluators-one-pattern, article/15-event-bus-communication-layer]
---

# Latest Binding evaluator

Latest Binding is Binding with memory. Its expression may reference fields that are empty in **this** step; those names resolve to the latest non-empty value the record has in its history. A `null` or empty result never clears the field, and a value the user typed is kept (`src/formjs/extention/FeelRuntimeEvaluator/LatestBindingEvaluator.js#L13-L17`, `#L120-L184`).

> Naming: domain identifiers from the source are renamed to neutral "record" words in this doc (`record.variables.set`, `record.context.set`, record variables). The original names appear only in source ref paths. Refs without a file name below point to `LatestBindingEvaluator.js`.

## At a glance

| Item | Value |
|---|---|
| Service name | `latestBindingEvaluator`, the first evaluator in `__init__` (`src/formjs/extention/evaluations.ts#L18`, `#L31`) |
| Loaded in | the viewer only |
| File | `src/formjs/extention/FeelRuntimeEvaluator/LatestBindingEvaluator.js` (359 lines) |
| `$inject` | `['eventBus', 'form', 'feelContextProvider']` (`#L359`) |
| Schema keys read | `latestBindingExpression` (non-empty, trimmed) on keyed fields (`#L104-L106`, `#L122`; `src/utils/latestBinding.ts#L61-L72`) |
| Events in | `form.init` (after 60 ms), `import.done` (after 80 ms), `record.variables.set` (stores the variables, then runs after 20 ms), `record.context.set` (after 20 ms), `changed` (after 10 ms) (`#L40-L69`) |
| Events out | none on the bus; writes go through `_setState` |
| Writes | `form._setState({ data: { ...data, ...updates } })` (`#L186-L193`) |
| Guards | skipped entirely when `form._state.properties.readOnly` is set (`#L90-L97`); `_initialized`, `_evaluating` (`#L64-L69`) |
| Truthiness | not used; results are values |
| JS fallback | `new Function(...keys, …)` at `#L272-L275`, used when FEEL throws **or returns `undefined`**; a FEEL `null` is kept (`#L251-L265`) |

## Ownership

- If a field has `latestBindingExpression`, Binding skips its `feelExpression` (`src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L141-L147`). A test checks this (`src/formjs/extention/LatestBindingEvaluator.test.ts#L80-L210`).

## The context

1. A base context from `buildContext(data, { form, includeSchemaFields: false })` (`#L239-L242`).
2. The host helper `buildLatestBindingContext` then builds `{ ...base, ...formData }` (`src/utils/latestBinding.ts#L184-L190`). Raw form data is spread **over** the coerced base, so for every key present in data, FEEL sees the raw form value, not the date or number made by the context provider.
3. Every name referenced in the expression gets the non-empty form value if there is one, otherwise the latest value from the record history, otherwise `null` (`src/utils/latestBinding.ts#L191-L200`).
4. Names are found with an identifier regex after string literals are removed, minus FEEL reserved words, live keys and helper names (`src/utils/latestBinding.ts#L74-L90`).
5. One **live key** always comes from the current form data, never from history: the mode field (`operation_mode` in the source) (`src/utils/latestBinding.ts#L41-L42`, `#L202-L205`).
6. Two helpers are added last, so a field with the same name is shadowed (`src/utils/latestBinding.ts#L207-L209`):
   - `latestOf(name)` — the last submitted non-empty value of a variable; `latestOf(name, [a, b])` restricts it to those values;
   - `isSet(name)` — the live form value is present. It exists because FEEL treats `"" != null` as true (`src/utils/latestBinding.ts#L215-L247`).

"Empty" means `undefined`, `null`, `''` or the engine's empty-string marker (`src/utils/latestBinding.ts#L52-L59`).

## The write rules

For each owned field (`#L120-L184`):

1. **Empty result:** never clear. If the field is also empty, write the newest non-empty value found in the history of any referenced key (`#L130-L157`, `#L201-L229`).
2. **Non-empty result:** normalise it; date fields get `YYYY-MM-DD HH:mm:ss`, `YYYY-MM-DD` or `HH:mm:ss` (`#L159`, `#L282-L356`).
3. **Dirty check:** if the current value is non-empty and differs from the last value this evaluator wrote (`_lastAuto`), the user edited it; keep it, unless the mode field changed since the last run (`#L113-L115`, `#L161-L169`).
4. Otherwise write when the value differs, and remember it as the last auto value (`#L171-L177`).

## The read-only guard

- A completed step is shown read-only. Re-evaluating it would answer with the record's **current** history, not the history at the time of that step, and rewrite what was submitted. So the evaluator does nothing when `properties.readOnly` is set (`#L90-L97`).
- Two test groups show the guard and what goes wrong without it (`src/formjs/extention/LatestBindingEvaluator.test.ts#L212-L245`, `#L247-L335`).

## Host side

- The host fires `record.context.set` and `record.variables.set` (variables with `name`, `latest_value`, `last_updated`, `history[{ value, time }]`), then calls `evaluateAll()` on nine services, Latest Binding first (`src/pages/(record detail)/shared/WorkflowForms/SharedFormComponents.tsx#L862-L892`).
- On submit, empty Latest Binding fields are left out, so the engine keeps the previous variable value (`src/utils/latestBinding.ts#L249-L268`).

## The panel side

- Entry id `latest-binding-expression-<field.id>`, a `FeelEntry` with `feel: 'required'`, label "Latest Binding", `inline: true`; the value is trimmed, and empty becomes `undefined` (`src/formjs/extention/LatestBindingEntry/LatestBindingEntry.js#L18-L32`, `#L40-L53`).
- Variables come from upstream `useVariables()` only (`#L38`).
- The provider registers at priority **750** and `unshift`s, so the entry sits at the top of "Form Logics", above Binding (500). Its comment explains that at 2000 it ran before the `general` group existed (`src/formjs/extention/LatestBindingEntry/LatestBindingPropertiesProvider.js#L8-L12`, `#L48`).

## Known issues

- **Coercion is undone.** Raw form data overrides the coerced base context (`src/utils/latestBinding.ts#L190`).
- **Dead code.** The first fallback loop does nothing and `_isLaterHistory()` always returns `false`; the real work is `_resolveFallbackLatest` (`#L137-L149`, `#L231-L233`).
- **Hard-coded mode key** in both the evaluator and the host helper (`#L113`; `src/utils/latestBinding.ts#L42`).
- **JavaScript fallback** (`#L272`).
- **Containers.** Only groups are walked (`#L72-L81`).
- **Host coupling.** The helpers live in the host app (`@/utils/latestBinding`), outside `src/formjs` (`#L4-L11`).

## In the Field Guide rebuild

Decisions from the blueprint (§10, §11), not source facts:

- FEEL only.
- A mock record-history provider replaces the host, so `latestOf` and `isSet` work in the lab.
- The neutral incident sample uses this pattern; see `reference/feel-examples` (E18).
