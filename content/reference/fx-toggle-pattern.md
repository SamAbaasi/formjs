---
id: reference/fx-toggle-pattern
title: The fx toggle pattern (static or FEEL)
kind: reference
group: "Properties Panel"
group_order: 1
status: verified-against-source
summary: How the five dual-path properties (disabled, readonly, required, persistent, showLatestValue) store a static boolean and a FEEL expression in two separate schema keys, how the fx switch moves between them, the "=false becomes true" edge case, and the two-edit switch the Field Guide merges into one undoable command.
keywords: [fx, toggle, FeelToggleSwitchEntry, FeelEntry, feel optional, feel required, getValue, setValue, editField, disabledExpression, readonlyExpression, requiredExpression, persistentExpression, showLatestValueExpression, validate.required, undo, commandStack]
sources:
  - type: source
    ref: "src/formjs/extention/DisabledEntry/DisabledEntry.js#L1-L86"
  - type: source
    ref: "src/formjs/extention/ReadonlyEntry/ReadonlyEntry.js#L1-L85"
  - type: source
    ref: "src/formjs/extention/RequiredEntry/RequiredEntry.js#L1-L103"
  - type: source
    ref: "src/formjs/extention/RequiredEntry/PropertiesProvider.js#L14-L36"
  - type: source
    ref: "src/formjs/extention/PersistentEntry/PersistentEntry.js#L1-L88"
  - type: source
    ref: "src/formjs/extention/ShowLatestValueEntry/ShowLatestValueEntry.js#L1-L77"
  - type: source
    ref: "src/formjs/extention/BindingEntry/BindingEntry.js#L1-L51"
  - type: source
    ref: "src/formjs/extention/HideIfEntry/HideIfEntry.js#L41-L77"
  - type: source
    ref: "src/formjs/extention/LatestBindingEntry/LatestBindingEntry.js#L15-L54"
  - type: source
    ref: "src/formjs/propertiesPanel.js#L2202-L2300"
  - type: source
    ref: "src/formjs/propertiesPanel.js#L2826-L2832"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L132-L199"
  - type: upstream
    ref: "@bpmn-io/form-js-editor 1.21.2 dist/index.es.js#L5186-L5196 (editFormField → one formField.edit command)"
  - type: upstream
    ref: "@bpmn-io/form-js-editor 1.21.2 dist/index.es.js#L4732-L4760 (EditFormFieldHandler)"
  - type: decision
    ref: "Field Guide blueprint §10 (fx switching: kept, two fixes)"
  - type: article
    ref: "A7 Toggle-or-FEEL"
    note: "source wins (blueprint §8): five dual-path properties, not four; read-only has its own expression key"
related: [reference/schema-keys, reference/evaluator-disabled, reference/evaluator-readonly, reference/evaluator-required, reference/evaluator-persistent, reference/evaluator-show-latest-value, reference/properties-panel-providers, reference/field-lock, article/07-toggle-or-feel]
---

# The fx toggle pattern (static or FEEL)

Five properties can be either a fixed switch or a FEEL expression. In the Properties Panel each shows one switch with an **fx** button. In the schema the two forms live in **two different keys**, and the expression wins when it is not empty.

This doc names source identifiers as written; none of them carries a domain word.

## At a glance

| Property | Static key | Expression key | Entry id | Ref |
|---|---|---|---|---|
| Disabled | `disabled` | `disabledExpression` | `disabledExpression-<field.id>` | `src/formjs/extention/DisabledEntry/DisabledEntry.js#L17-L25`, `#L42-L73` |
| Read only | `readonly` (also a legacy string `"=…"`) | `readonlyExpression` | `readonlyExpression-<field.id>` | `src/formjs/extention/ReadonlyEntry/ReadonlyEntry.js#L19-L27`, `#L46-L72` |
| Required | `validate.required` | `requiredExpression` | `requiredExpression-<field.id>` | `src/formjs/extention/RequiredEntry/RequiredEntry.js#L16-L24`, `#L46-L89` |
| Persistent | `persistent` | `persistentExpression` | `persistentExpression-<field.id>` | `src/formjs/extention/PersistentEntry/PersistentEntry.js#L19-L27`, `#L44-L75` |
| Show latest value | `showLatestValue` | `showLatestValueExpression` | `showLatestValueExpression-<field.id>` | `src/formjs/extention/ShowLatestValueEntry/ShowLatestValueEntry.js#L18-L26`, `#L43-L64` |

All five render `FeelToggleSwitchEntry` with `feel: 'optional'`, `isEdited: isFeelEntryEdited`, an `INPUTS` list for `isDefaultVisible`, and variables from `getFeelVariables`. `src/formjs/extention/DisabledEntry/DisabledEntry.js#L7-L11`, `#L23-L24`, `#L34-L40`, `#L75-L86`

## Two entry kinds

| | `FeelToggleSwitchEntry` with `feel: 'optional'` | `FeelEntry` with `feel: 'required'` |
|---|---|---|
| What the author sees | a toggle switch plus an fx button | an expression box only; the fx button does nothing |
| Used by | the five properties above | Binding (`feelExpression`), Latest Binding (`latestBindingExpression`), Hide if (`conditional.hide`) |
| Value written | boolean in the static key, or `"=…"` in the expression key | the expression string in one key |
| Ref | `src/formjs/propertiesPanel.js#L2826-L2832` | `src/formjs/extention/BindingEntry/BindingEntry.js#L39-L51`, `src/formjs/extention/LatestBindingEntry/LatestBindingEntry.js#L40-L53`, `src/formjs/extention/HideIfEntry/HideIfEntry.js#L65-L77` |

`FeelToggleSwitchEntry` is just `FeelEntry` with the toggle switch as its non-FEEL component. `src/formjs/propertiesPanel.js#L2826-L2832`

With `feel: 'required'`, FEEL is always active and the toggle handler returns early. `src/formjs/propertiesPanel.js#L2226`, `#L2252-L2255`

## getValue: what the panel shows

The entry shows the expression if it is a non-empty string, otherwise the static boolean (default `false`). `src/formjs/extention/DisabledEntry/DisabledEntry.js#L44-L52`

- Readonly also shows a legacy `readonly` string that starts with `=`. `src/formjs/extention/ReadonlyEntry/ReadonlyEntry.js#L48-L59`
- Required reads its static value from `validate.required`. `src/formjs/extention/RequiredEntry/RequiredEntry.js#L48-L56`

## setValue: what the panel writes

| Incoming value | Disabled, Persistent, ShowLatestValue | Readonly | Required | Ref |
|---|---|---|---|---|
| string starting with `=` | `xExpression = value.trim()`, then static key **= `false`** | `readonlyExpression = value.trim()`, then `readonly = false` (this also replaces a legacy `"=…"` string) | `requiredExpression = value.trim()`, then a copy of `validate` **without** `required` | `src/formjs/extention/DisabledEntry/DisabledEntry.js#L55-L63`, `src/formjs/extention/ReadonlyEntry/ReadonlyEntry.js#L61-L66`, `src/formjs/extention/RequiredEntry/RequiredEntry.js#L59-L71` |
| anything else | static key `= !!value`, then `xExpression = undefined` if it was a string | `readonly = !!value`, then `readonlyExpression = undefined` if defined | `validate` copy with `required: true` or without `required`, then `requiredExpression = undefined` if it was a string | `src/formjs/extention/DisabledEntry/DisabledEntry.js#L65-L72`, `src/formjs/extention/ReadonlyEntry/ReadonlyEntry.js#L68-L71`, `src/formjs/extention/RequiredEntry/RequiredEntry.js#L73-L88` |

Notes:

- Required edits the whole `validate` object, so other validation keys (`min`, `pattern`, …) are kept. `src/formjs/extention/RequiredEntry/RequiredEntry.js#L66-L68`, `#L75-L83`
- `editField(field, ['disabled'], v)` works because form-js turns a non-object `properties` argument into `{ [properties]: value }`; a one-item array becomes that key's name. A nested path like `['validate', 'required']` would not work this way, which is one reason Required writes `validate` whole (derived from upstream). Upstream `@bpmn-io/form-js-editor dist/index.es.js#L5186-L5196`

## What the vendored FeelEntry does on the fx button

The entry keeps a local value. `src/formjs/propertiesPanel.js#L2223-L2227`

| Action | Local value becomes | Sent to `setValue` | Ref |
|---|---|---|---|
| static → fx | `'=' + localValue` (boolean `true` becomes the string `"=true"`, `false` becomes `"=false"`) | the same string | `src/formjs/propertiesPanel.js#L2256-L2258` |
| fx → static | the text after `=` | that text | `src/formjs/propertiesPanel.js#L2259-L2262` |
| typing `''` or a bare `=` | — | `undefined` ("we don't commit empty FEEL expressions") | `src/formjs/propertiesPanel.js#L2246-L2251` |

Input is debounced before it reaches `setValue`. `src/formjs/propertiesPanel.js#L2245`

## Edge case: fx → static turns leftover text into `true`

Derived from the two tables above:

1. The author clicks fx on a static `false`. The schema gets `disabledExpression: "=false"`, `disabled: false`.
2. The author clicks fx again to go back. The entry sends the text after `=`, the string `"false"`.
3. `setValue("false")` does not start with `=`, so it writes `disabled = !!"false"`, which is **`true`**, and removes the expression.

The same happens with any expression text (`"a > 1"` → `true`), and in all five properties. An empty or bare `=` sends `undefined` and gives `false`. `src/formjs/propertiesPanel.js#L2259-L2262`; `src/formjs/extention/DisabledEntry/DisabledEntry.js#L65-L67`; `src/formjs/extention/RequiredEntry/RequiredEntry.js#L73-L83`

## Two edits, two undo steps

Every switch calls `editField` **twice** (expression key, then static key, or the other way round). `src/formjs/extention/DisabledEntry/DisabledEntry.js#L59-L61`, `#L67-L71`

Each `editField` is `modeling.editFormField`, which executes one `formField.edit` command on the editor's command stack. So one click makes two undo steps, and a single Undo leaves a half-switched field (for example the expression is still set while the static flag is back on). Upstream `@bpmn-io/form-js-editor dist/index.es.js#L5186-L5196`, `#L4732-L4760`

`editFormField` also accepts an object of several properties in one command, which is the hook for a single-step switch. Upstream `@bpmn-io/form-js-editor dist/index.es.js#L5186-L5196`

## Required: the special case

- The static flag is `validate.required`, not a top-level key. `src/formjs/extention/RequiredEntry/RequiredEntry.js#L40-L56`
- The Required provider **migrates legacy schemas while building the panel**: a boolean top-level `required` is moved into `validate.required` and deleted; a string `required: "=…"` makes it drop `validate.required`. These are `editField` calls inside `getGroups`, so opening the panel edits the schema. `src/formjs/extention/RequiredEntry/PropertiesProvider.js#L20-L36`
- At runtime the Required evaluator writes `validate.required` back into the **runtime schema copy** for each field (or deletes it), then calls `form._setState({ schema: { ...schema } })`, so form-js shows the asterisk and validates. `src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L178-L199`
- Its precedence: `requiredExpression` > legacy `required: "=…"` > `validate.required` (true or a message string) > legacy `required: true`. `src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L142-L170`, `#L232-L243`

## At runtime: the expression wins

Every evaluator checks for a non-empty expression first and uses the static key only when there is none. `src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L100-L123`, `src/formjs/extention/FeelRuntimeEvaluator/ReadonlyEvaluator.js#L52-L55`, `#L74-L86`. Per-property details are in the evaluator docs.

## In the Field Guide rebuild (decision)

- **Kept:** static → fx writes the expression and clears the static flag; fx → static deletes the expression. Separate static and expression keys, with the original key names, so the articles still match. (Blueprint §10; key names: §16 decision 1, suggested.)
- **Fix 1:** going back to static no longer turns leftover text such as `=false` into `true`. String booleans are normalised and other text resets to the previous static value or `false`.
- **Fix 2:** the switch is **one undoable command** (one `editFormField` call with both keys), not two separate edits.
- The Studio's Schema and Diff tabs show both keys change in one step. (Blueprint §5 Flow B.)
