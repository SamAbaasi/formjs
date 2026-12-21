---
id: reference/validation
title: Custom validation (datetime rules and grid rules)
kind: reference
group: "Architecture"
group_order: 3
status: verified-against-source
summary: How the source adds FEEL date/time rules and grid cell rules on top of form-js 1.21.2 validation - two evaluator/validator pairs, errors keyed by field id, a form.validate monkey-patch chain Grid(DateTime(original)), a changed-event filter that never filters, and the orphaned validators.
keywords: [validation, validation_rules, datetime validation, grid validation, form.validate, monkey-patch, errors, _setState, changed event, field.id, submit, regex, FEEL rule, date(), today(), now(), RequiredValidator, FeelValidator, ValidationRulesGroup, datetime.validation.changed]
sources:
  - type: test
    ref: "tests/unit/dateTimeValidation.test.ts (Field Guide)"
  - type: source
    ref: "src/formjs/extention/Validation/index.js#L1-L20"
  - type: source
    ref: "src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L1-L343"
  - type: source
    ref: "src/formjs/extention/Validation/DateTimeValidationValidator.js#L1-L112"
  - type: source
    ref: "src/formjs/extention/GridFieldValidation/GridFieldValidationModule.js#L1-L12"
  - type: source
    ref: "src/formjs/extention/GridFieldValidation/GridFieldValidationValidator.js#L1-L51"
  - type: source
    ref: "src/formjs/extention/GridFieldValidation/GridFieldValidationEvaluator.js#L1-L366"
  - type: source
    ref: "src/formjs/extention/Validation/DateTimeValidationPropertiesProvider.js#L9-L80"
  - type: source
    ref: "src/formjs/index.ts#L56-L74"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9553-L9575 (Form constructor fires form.init once)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9642-L9705 (submit and validate)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9800-L9844 (_update emits field.updated; _setState emits changed with the full state)"
  - type: upstream
    ref: "feelin@4.6.0 (a context function named date shadows the built-in date())"
  - type: article
    ref: "A10 Hooking Into form-js Validation"
  - type: decision
    ref: "Field Guide blueprint §9 (Components) and §8 (article corrections)"
related: [reference/events, reference/feel-context, reference/feel-engine-and-fallbacks, reference/evaluator-required, reference/components, reference/properties-panel-providers, reference/known-risks, reference/feel-traps, article/10-hooking-into-validation, article/17-replacing-datetime]
---

# Custom validation (datetime rules and grid rules)

form-js 1.21.2 validates each field with its built-in validator (`validate.required`, `min`, `pattern`, …). The source adds two kinds of rules on top: FEEL rules on date/time fields and regex rules on grid cells. Each kind is an evaluator (computes errors on change) plus a validator (patches `form.validate`).

Source identifiers are quoted as in the code, except that the domain word for the host's work item is written "record". Original names are in the source ref paths.

## At a glance

| | Date/time rules | Grid cell rules |
|---|---|---|
| Schema key | `validation_rules: [{ expression, message }]` on the field | `grid_config.validation_rules: [{ type, columns, regex, isRequired, referenceColumn, referenceValue, allowedPattern, message }]` |
| Field types | `datetime` (the list also has `date`, `time`) | `gridfield` |
| Language | FEEL only; a rule must start with `=` | JavaScript `RegExp` from the schema |
| Runs on | `form.init` (+50 ms), every `changed` (+10 ms), and inside `form.validate` (reads cached errors) | `form.init` (+50 ms), every `changed` (+10 ms), and inside `form.validate` (re-evaluates first) |
| Error shape | `errors[field.id] = [rule.message]` (first failing rule only) | `errors[field.id] = ["Grid has N validation error(s)"]` |
| Writes state | `form._setState({ errors })` | `form._setState({ errors })` |
| Module | `DateTimeValidationEvaluatorExtension` | `GridFieldValidationModule` |
| Sources | `src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L131-L246` | `src/formjs/extention/GridFieldValidation/GridFieldValidationEvaluator.js#L93-L196` |

Both modules are loaded by the viewer only (`src/formjs/index.ts#L69-L70`). The date/time rule editor is an editor module (`src/formjs/index.ts#L216`).

## How form-js validates (upstream facts)

- `form.validate()` walks the keyed field instances that are currently rendered, skips fields with `field.disabled`, runs the built-in validator, and sets `errors[field.id]` (plus indexes inside lists). It then calls `this._setState({ errors })` and returns the errors (upstream: `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9672-L9705`).
- `form.submit()` throws when the form is read-only or disabled, emits `presubmit`, calls `this.validate()`, then emits `submit` with `{ data, errors, files }` and returns it (upstream: `dist/index.es.js#L9642-L9659`).
- Because `submit()` calls `this.validate()`, replacing the instance property `form.validate` changes what `submit()` returns (upstream: `dist/index.es.js#L9651`).
- `form.init` fires once per `Form` instance, inside the constructor, after the injector exists and before any `importSchema` (upstream: `dist/index.es.js#L9553-L9575`).
- `changed` is emitted by `_setState` with the whole state `{ initialData, data, properties, errors, schema }`. It has **no `field`** (upstream: `dist/index.es.js#L9838-L9844`).
- A field edit emits `field.updated` with `{ fieldInstance, value }` (upstream: `dist/index.es.js#L9800-L9822`).

## Date/time rules

### Authoring (editor)

- Provider at priority 500 for `date`, `datetime`, `time`; only `datetime` is a real form-js type (`src/formjs/extention/Validation/DateTimeValidationPropertiesProvider.js#L7`, `#L16`).
- It finds the `validation` group or creates it after `form-logics` (`src/formjs/extention/Validation/DateTimeValidationPropertiesProvider.js#L31-L44`).
- Entries: `validation-rules-header-<key>` (an add button) and one `validation-rule-<key>-<i>` per rule (`src/formjs/extention/Validation/DateTimeValidationPropertiesProvider.js#L52-L71`).
- "Add" pushes `{ expression: '=', message: '' }` to `validation_rules` (`src/formjs/extention/Validation/ValidationRulesHeader.js#L13-L24`).
- Each rule has a FEEL entry `validation-expression-<key>-<i>` and a message field (`src/formjs/extention/Validation/ValidationRuleEntry.js#L115-L134`).

### Evaluation (viewer)

- Components: only `date`/`datetime`/`time` with a `key`; nested search goes into `group` only, so fields inside a dynamic list are never checked (`src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L113-L125`, `#L154-L156`).
- The value is `data[component.key]`, a top-level lookup (`src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L159-L161`).
- Empty values (`null`, `undefined`, `''`) are skipped; use `validate.required` for "must be filled" (`src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L167-L171`).
- A rule without a leading `=` is ignored (`src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L177-L179`).
- The first rule that returns exactly `false` sets `errors[field.id] = [message]` and stops. Any other result (`true`, `null`, a string) passes. A thrown error also fails the field, with `rule.message` or "Validation error" (`src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L181-L195`).
- The expression goes to the shared FEEL engine; there is no JavaScript fallback (`src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L248-L276`). See `reference/feel-engine-and-fallbacks`.

### The rule context

Built by `prepareContext` (`src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L303-L340`):

| Name | Value | Source |
|---|---|---|
| other date/time fields by key | converted to feelin temporals; non-date fields are left out | `#L281-L301`, `#L303-L311` |
| `value` | the field's own value as a temporal | `#L314` |
| `now()` | current date-time, or current time if the field holds a time | `#L315-L324` |
| `today()` | local date (not UTC) | `#L326-L328`, `#L35-L40` |
| `date(x)` | **overridden**: returns the full temporal, time kept | `#L330-L332` |
| `time(x)` | time temporal from `HH:mm…` strings | `#L334-L336` |

- Strings `YYYY-MM-DD HH:mm…` (the datetime field's own format) are turned into ISO with a `T` before parsing (`src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L9-L33`).
- The context is built with `includeSchemaFields: false` and `includeDefaultHelpers: false`, so the usual helpers and non-date fields are not there (`src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L306-L310`). See `reference/feel-context`.
- In feelin 4.6.0 a context function named `date` shadows the built-in (upstream: tested, `evaluate('date(a)', { a: 'x', date: () => 'OVERRIDDEN' })` returns `'OVERRIDDEN'`). So inside these rules `date(start) < date(end)` compares date **and time**. In other FEEL places the built-in `date()` drops the time; see `reference/feel-traps`.

### Change handling

- `form.init` sets `_initialized` and calls `evaluateAll()` after 50 ms (`src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L63-L66`).
- On `changed` it reads `event.field` and re-evaluates only "if a datetime field changed or if we can't determine the field" (`src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L69-L84`). `changed` never has `field` (upstream above), so the filter never filters: **every** state change schedules a full `evaluateAll()` after 10 ms.
- `_isDateTimeField` would rescan the whole schema each call, but is never reached (`src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L101-L111`).
- A `propertiesPanel.updated` listener exists; that event is an editor event, so it never fires in the viewer (`src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L86-L95`).
- Loop guard: `_evaluating` is true during `evaluateAll`, so the `changed` from its own `_setState` is skipped (`src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L70`, `#L137`, `#L242-L245`).
- Early exit when neither the errors nor any date/time value changed (JSON compare) (`src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L200-L214`).
- Merge: it deletes its own previous error for a field only if the stored error is still the same, adds the new ones, and calls `form._setState({ errors })` (`src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L219-L238`). So errors show while typing, not only on submit.

### The validator

- On `form.init` + 100 ms it wraps `form.validate`: call the original, then add `getValidationErrors()` per field id, merging arrays (`src/formjs/extention/Validation/DateTimeValidationValidator.js#L11-L13`, `#L31-L63`).
- The wrapper does **not** call `_setState` with the merged result. The original already set state with built-in errors only, so date/time errors would disappear from the UI if this were the only wrapper (`src/formjs/extention/Validation/DateTimeValidationValidator.js#L38-L61`; upstream `dist/index.es.js#L9699-L9701`).
- On `submit` it calls `form.validate()` again and sets the result as state (`src/formjs/extention/Validation/DateTimeValidationValidator.js#L22-L28`). So `validate` runs twice per submit.
- It listens for `datetime.validation.changed` and would call `_updateFormErrors`, but no code fires that event (`src/formjs/extention/Validation/DateTimeValidationValidator.js#L16-L19`; a search of `src/` finds only this listener).

## Grid cell rules

### Evaluation

- Module: evaluator + validator (`src/formjs/extention/GridFieldValidation/GridFieldValidationModule.js#L6-L10`). The evaluator injects `formFieldRegistry` and uses no FEEL (`src/formjs/extention/GridFieldValidation/GridFieldValidationEvaluator.js#L366`).
- Same listeners as the date/time evaluator, including the `field` filter that never filters (`src/formjs/extention/GridFieldValidation/GridFieldValidationEvaluator.js#L15-L48`).
- For each `gridfield` with a key and rules, the column-major value is turned into rows (`src/formjs/extention/GridFieldValidation/GridFieldValidationEvaluator.js#L119-L140`, `#L312-L355`).
- A rule applies to the columns named in its comma-separated `columns` (`src/formjs/extention/GridFieldValidation/GridFieldValidationEvaluator.js#L228-L232`).
- `type: 'regex'` (default): optional `isRequired`, then `new RegExp(rule.regex).test(value)` for non-empty cells (`src/formjs/extention/GridFieldValidation/GridFieldValidationEvaluator.js#L238-L262`).
- `type: 'conditional'`: when the cell in `referenceColumn` equals `referenceValue`, the cell must match `allowedPattern` (and be filled if `isRequired`) (`src/formjs/extention/GridFieldValidation/GridFieldValidationEvaluator.js#L264-L302`).
- An invalid pattern fails the cell with "Invalid validation pattern" (`src/formjs/extention/GridFieldValidation/GridFieldValidationEvaluator.js#L257-L260`).
- One message per grid: "Grid has N validation error(s)". A per-cell list is built but not used (`src/formjs/extention/GridFieldValidation/GridFieldValidationEvaluator.js#L159-L170`). The renderer shows per-cell errors itself (`src/formjs/fieldTypes/gridField/render/Gridfield.js#L101-L205`).
- State merge works like the date/time one (`src/formjs/extention/GridFieldValidation/GridFieldValidationEvaluator.js#L201-L221`).

### The validator

- On `form.init` + 100 ms it wraps `form.validate`: run `evaluator.evaluateAll()` first, then the original, merge, and **call `_setState({ errors: merged })`** (`src/formjs/extention/GridFieldValidation/GridFieldValidationValidator.js#L9-L11`, `#L22-L48`).

## The monkey-patch chain

- Both validators register a `form.init` listener with default priority, so they run in registration order. The date/time module loads first (`src/formjs/index.ts#L69-L70`), so its 100 ms timer fires first and it wraps first.
- Final chain: `form.validate = Grid(DateTime(original))`.
  1. The grid wrapper re-evaluates grids.
  2. It calls the date/time wrapper, which calls the original (sets built-in errors in state) and adds cached date/time errors.
  3. The grid wrapper adds grid errors and sets the full merged errors in state.
- Because the outer wrapper sets state, date/time errors do show after `validate()` — only thanks to the grid module.
- No stacking on re-import: `form.init` fires once per `Form` instance (upstream: `dist/index.es.js#L9572`). A new `Form` gets new services and a fresh `validate`.
- The patches assume `form.validate` exists 100 ms after construction. Calling `submit()` earlier uses the unpatched method.

## Things to know

- Errors use `errors[field.id]` with no indexes. Fields inside dynamic lists are not found anyway (see above).
- The custom evaluators do not skip hidden or disabled fields. form-js skips `field.disabled` and validates only rendered instances (upstream: `dist/index.es.js#L9680-L9692`). A hidden or disabled date/time or grid field can therefore still hold an error in `errors`.
- Schema regexes run as written: a slow pattern can block the page (`src/formjs/extention/GridFieldValidation/GridFieldValidationEvaluator.js#L253`, `#L289`). See `reference/known-risks`.
- Both evaluators read `form._state` and write with `form._setState`, which are private form-js APIs (`src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L222`, `#L238`).

## Orphaned validators

Not imported by any used module (a search for imports finds none):

| File | What it would do | Source |
|---|---|---|
| `FeelRuntimeEvaluator/RequiredValidator.js` | patches `form.validate` to add required errors from the Required evaluator; listens to `form.init`, `required.states.changed` and `submit` | `src/formjs/extention/FeelRuntimeEvaluator/RequiredValidator.js#L11-L25`, `#L130` |
| `FeelRuntimeEvaluator/FeelValidator.js` | patches `form.validate` with FEEL/JS rules, with `new Function` fallback | `src/formjs/extention/FeelRuntimeEvaluator/FeelValidator.js#L19-L40`, `#L204`, `#L238` |
| `Validation/ValidationRulesGroup.js` | an older rules group for the panel | `src/formjs/extention/Validation/ValidationRulesGroup.js#L1-L36` |
| `Validation/ValidationRulesEntry.js` | used only by the group above | `src/formjs/extention/Validation/ValidationRulesGroup.js#L6` |

The Required evaluator does fire `required.states.changed`, but nothing loads the listener (`src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L85`, `#L206`). Required is enforced through `validate.required` in the schema instead (see `reference/evaluator-required`).

## In the Field Guide rebuild

Decisions from the blueprint, not facts about the source:

- Part 7 "Validation" has four lessons: how form-js validates, the merge-errors pattern, date and time rules in FEEL, and grid cell validation (Field Guide blueprint §7).
- The article 10 correction: the validators it names are not registered; the real ones are the date/time and grid pairs (blueprint §8).
- The article 22 correction: the gate on `changed` never filters; the lesson measures it with a counter (blueprint §8).
- Date/time rules stay FEEL-only; the page shows a live error and a submit error with a custom message (blueprint §3, §10).
- Grid rules show red cells and one message per grid, as in the source (blueprint §10).
- Evaluators also walk dynamic lists, and the dynamic list page shows validation after a row is removed (blueprint §9, §10).
- The datetime field reads `validate.required` (blueprint §9).
- Orphaned validators are not rebuilt; they are listed once as dead code in the architecture lesson (blueprint §9).
- Open point for the rebuild (not decided in the blueprint): where the merged errors are written to state, and a guard for slow schema regexes.

### Date/time rules as built (2026-12-21)

The Field Guide port lives in `src/formjs/runtime/DateTimeValidationEvaluator.ts` (runtime) and `src/formjs/editor/validationRules.ts` (panel) of the Field Guide repository. Same schema key, `validation_rules: [{ expression, message }]`, so source forms load unchanged.

- **Kept:** a rule fails only on `false`; a rule that cannot run also shows its message; the first failing rule wins; empty fields are skipped; `value` is the field's own value; for a time-only field `now()` is the time of day.
- **One hook instead of three:** it decorates form-js's `validator.validateFieldInstance`. form-js calls that method when a field changes (`_update`) and on `validate()` / `submit()`, so rule errors travel with the built-in ones and need no `form.validate` patch, no timer and no second `validate()` on submit. This also fixes the bug above where date/time errors disappeared after `validate()` without the grid module.
- **Cross-field re-checks:** when *another* field changes (for example the start time), the Form Logics scheduler re-checks rules and shows or clears their errors (step 4 of its run).
- **Full context:** rules see every field and the record data, like every other rule, plus `value`. The source gave them only the date fields.
- **Hidden or disabled fields are not checked.**
- **Panel:** a "Validation rules" list for date and time fields, drawn by the panel's own `ListGroup` (add, collapse, delete), right after Form Logics. Each add, edit and delete is one undo step. The source drew its own header and rows with 260 lines of SCSS.
- Pinned by `tests/unit/dateTimeValidation.test.ts` (live and submit errors, cross-field, first rule wins, broken rule, Standard mode ignores rules) and two Playwright tests in `tests/e2e/form-logics.spec.ts`.
