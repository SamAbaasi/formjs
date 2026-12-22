---
id: reference/known-risks
title: Known risks and bugs in the source
kind: reference
group: "Architecture"
group_order: 4
status: verified-against-source
summary: Every known risk in the extension source - dynamic code execution, private form-js internals, 18 audited behaviour bugs (one of them wrong), innerHTML and regex issues, hooks after early returns, a service-name collision, AutoFill and validation side effects - each with its source ref and how the Field Guide rebuild handles it.
keywords: [risks, bugs, security, new Function, eval, XSS, CSP, unsafe-eval, private API, _state, _setState, _getState, _formFields, innerHTML, regex, ReDoS, hooks rules, early return, service name collision, document.querySelector, truthiness, numeric coercion, priority_mode, readonly table, timezone, dead code]
sources:
  - type: review
    ref: "Field Guide source audit, sections G1-G3 (claims re-checked against the code; corrections noted)"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L221"
  - type: source
    ref: "src/formjs/utils/conditionalRules.js#L1-L180"
  - type: source
    ref: "src/formjs/components/FormStaticTable/FormStaticTable.tsx#L185"
  - type: source
    ref: "src/formjs/extention/FeelContextProvider.js#L50-L183"
  - type: source
    ref: "src/formjs/fieldTypes/table/render/TableFieldRenderer.js#L136-L165"
  - type: source
    ref: "src/formjs/extention/GridFieldValidation/GridFieldValidationEvaluator.js#L227-L306"
  - type: source
    ref: "src/formjs/fieldTypes/common/propertiesPanel/(record auto-fill provider).js#L601-L1098"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9815-L9837 (form.init fires once per Form)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10151-L10157 (changed payload has no field)"
  - type: upstream
    ref: "didi@12.0.0 dist/index.js#L424-L489 (later service definition wins)"
  - type: decision
    ref: "Field Guide blueprint §3 (Decisions), §9 (Components), §10 (Behaviour we change on purpose)"
related: [reference/feel-engine-and-fallbacks, reference/feel-context, reference/feel-traps, reference/fx-toggle-pattern, reference/evaluator-binding, reference/evaluator-required, reference/evaluator-hide, reference/field-lock, reference/components, reference/validation, reference/autofill, reference/properties-panel-providers, reference/modules-and-di, reference/events, decision/not-in-v1, decision/licence]
---

# Known risks and bugs in the source

This page lists every known risk in the extension source and how the Field Guide rebuild deals with it. The source is shown as it is. Fixes happen only in the rebuild.

Source identifiers are quoted as in the code, except that the domain word for the host's work item is written "record". Original names are in the source ref paths.

Line numbers were re-checked against the source for this page unless the row says "per audit".

## At a glance

| Area | Count | Worst effect | Rebuild |
|---|---|---|---|
| Dynamic code (`new Function`, `eval`) | 12 live + 2 orphan sites | schema text runs as page JavaScript | FEEL only |
| Private form-js internals | dozens of sites (per audit) | breaks on a form-js upgrade | one small adapter module (audit proposal) |
| Behaviour bugs | 17 confirmed (1 audit claim wrong) | wrong options, empty tables, lost edits | fixed with before/after lessons |
| Markup and regex from config | 2 | injected markup, a frozen page | shown, then guarded |
| Panel code | 3 | hooks order, missing provider | rebuilt cleanly |
| Dead code | 10+ files | confusion | listed once, not rebuilt |

## 1. Dynamic code execution

When FEEL fails or returns `null`, most evaluators run the same text as JavaScript.

| Site | Live? | Source |
|---|---|---|
| Disabled evaluator | live | `src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L221` |
| Readonly evaluator | live | `src/formjs/extention/FeelRuntimeEvaluator/ReadonlyEvaluator.js#L107` |
| Required evaluator | live | `src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L299` |
| Hide evaluator | live | `src/formjs/extention/FeelRuntimeEvaluator/HideEvaluator.js#L237` |
| Persistent evaluator | live | `src/formjs/extention/FeelRuntimeEvaluator/PersistentEvaluator.js#L260` |
| Show-latest-value evaluator | live | `src/formjs/extention/FeelRuntimeEvaluator/ShowLatestValueEvaluator.js#L257` |
| Binding evaluator | live | `src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L617` |
| Latest-binding evaluator | live | `src/formjs/extention/FeelRuntimeEvaluator/LatestBindingEvaluator.js#L272` |
| RecordAutoFill evaluator | live | `src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L1045` |
| Conditional rules (radio, checklist) | live | `src/formjs/utils/conditionalRules.js#L169` |
| Static dropdown rules | live | `src/formjs/components/FormStaticSelectDropdown/FormStaticSelectDropdown.tsx#L98` |
| Static table rules (`return ${expr}`, no try/catch) | live | `src/formjs/components/FormStaticTable/FormStaticTable.tsx#L185` |
| Old FEEL validator | orphan | `src/formjs/extention/FeelRuntimeEvaluator/FeelValidator.js#L204` |
| Old logic engine (`eval`) | orphan | `src/formjs/logics/Useformlogicengine1.ts#L559` |

What this means:
- Text from a schema runs as page JavaScript. If schemas can come from untrusted people, that is script injection.
- A page with a Content Security Policy without `unsafe-eval` breaks these paths.
- FEEL and JavaScript read the same text differently. FEEL `and`/`or` are syntax errors in JavaScript; FEEL `=` is a comparison but a JavaScript assignment.

**Field Guide handles it by:** running FEEL only. The 12 JavaScript-evaluation sites are removed, and nothing a reader types or imports is run as JavaScript (blueprint §3, §10). The "FEEL only" lesson shows the fallback story as before/after (blueprint §7, Part 4). See `reference/feel-engine-and-fallbacks`.

## 2. Private form-js internals

form-js has no public `setData` or `setErrors` (checked in 1.21.2 and 2.3.0). The source reads and writes private fields:

| Internal | Used for | Examples |
|---|---|---|
| `form._state` (read) | schema, data, errors | `src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L222`, `src/formjs/extention/FeelRuntimeEvaluator/LatestBindingEvaluator.js#L95`, `src/formjs/fieldTypes/table/propertiesPanel/TablePropertiesProvider.js#L123-L124` |
| `form._setState` (write) | data, errors, even schema | `src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L250`, `src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L197`, `src/formjs/extention/GridFieldValidation/GridFieldValidationValidator.js#L45`, `src/formjs/logics/useFormLogicEngine.ts#L35` |
| `form._getState` | initial data, properties | `src/formjs/extention/FieldLock/FieldLock.ts#L107`, `src/formjs/fieldTypes/select/render/useFieldOptions.js#L23` |
| `formFields._formFields` | wrap every registered type | `src/formjs/extention/FieldLock/FieldLock.ts#L70` |
| `form._options.externalData` | current record id | `src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L75` — this field does not exist in form-js |
| `formEditor._schema` | list other fields in the panel | `src/formjs/fieldTypes/table/propertiesPanel/TablePropertiesProvider.js#L732` |
| `form.validate` replaced | add custom errors | `src/formjs/extention/Validation/DateTimeValidationValidator.js#L37-L61`, `src/formjs/extention/GridFieldValidation/GridFieldValidationValidator.js#L22-L48` |
| event-bus expandos | pending files and host context | `src/formjs/index.ts#L82-L89`, `src/formjs/components/FileUpload/FileUpload.tsx#L91-L106` |

The full list of lines is in the source audit (per audit).

**Field Guide handles it by:** keeping private access in one place. The audit proposes a small adapter (`getData`, `setData(patch)`, `setErrors(patch)`, `getSchema`) and a note that form-js has no public `setData`. This is an audit proposal, not yet a blueprint decision. The conformance suite catches drift (blueprint §3).

## 3. Behaviour bugs (audit list G3, re-checked)

| # | Bug | Source | Field Guide handles it by |
|---|---|---|---|
| 1 | Binding marks every rule-bearing dropdown, radio and checklist as changed on every run, so it calls `_setState` on every change | `src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L215-L251` | "no extra re-render on every change" (blueprint §10) |
| 2 | Each evaluator has its own `_interpretAsBoolean`, so truthiness differs per property | `src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L231`, `src/formjs/extention/FeelRuntimeEvaluator/ReadonlyEvaluator.js#L127`, `src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L309`, `src/formjs/extention/FeelRuntimeEvaluator/HideEvaluator.js#L247` | "one truthiness rule for all evaluators" (blueprint §10) |
| 3 | Switching fx → static turns leftover text such as `=false` into `true`, and the switch is two separate edits (per audit) | see `reference/fx-toggle-pattern` | fx switching fixes 1 and 2: no `true` from leftover text; one undoable command (blueprint §10) |
| 4 | Radio and checklist show **all** options when no rule matches; the static dropdown shows **none** | `src/formjs/utils/conditionalRules.js#L33`, `#L94`, `#L106`; `src/formjs/components/FormStaticSelectDropdown/FormStaticSelectDropdown.tsx#L148-L149`, `#L172-L174` | one "no rule matches" behaviour for all three (blueprint §9) |
| 5 | Binding pre-evaluates rules and merges the options of **all** matching rules, so `priority_mode` (first match wins) is ignored | `src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L275-L298` | "priority" mode really applied; shown as bug + fix (blueprint §8, §10) |
| 6 | API and modal tables and dropdowns skip fetching when disabled or read-only, so a read-only field shows no rows or label | `src/formjs/components/FormApiTable/FormApiTable.tsx#L128`, `src/formjs/components/FormMegaTable/FormMegaTable.tsx#L139`, `src/formjs/components/FormApiSingleSelectDropdown/FormApiSingleSelectDropdown.tsx#L112`, `src/formjs/components/FormApiMultiSelectDropdown/FormApiMultiSelectDropdown.tsx#L92` | read-only tables still load rows (blueprint §9) |
| 7 | Required reads `form._state.readOnly`, which does not exist (form-js keeps it in `properties.readOnly`); the datetime field reads `field.required` instead of `field.validate.required` | `src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L128`; `src/formjs/components/DateTime/DateTime.tsx#L28` | datetime reads `validate.required` (blueprint §9); the rebuilt evaluator reads public form properties |
| 8 | The Binding entry id is `feel-expression` for every field, not unique per field | `src/formjs/extention/BindingEntry/BindingEntry.js#L21` | ids with the field id in the rebuild |
| 9 | RecordAutoFill panel entries call hooks after an early `return null`, so the hook order changes when the behaviour changes | `src/formjs/fieldTypes/common/propertiesPanel/(record auto-fill provider).js#L608-L622`, `#L704-L718`, `#L744-L758`, `#L784-L790`, `#L889-L895`, `#L1006-L1011`, `#L1097-L1098` | entries rebuilt with hooks first, then the early return |
| 10 | Two editor modules define the same service `imageViewPropertiesProvider`; the later (`image`) one wins and the `newImageView` panel groups never appear | `src/formjs/fieldTypes/ImageViewField/propertiesPanel/index.js#L4-L7`, `src/formjs/fieldTypes/ImageViewFieldForm/propertiesPanel/index.js#L5-L8`; upstream `didi@12.0.0 dist/index.js#L424-L489` | unique service names; the "Start-up order and service name collisions" lesson (blueprint §7, Part 1) |
| 11 | `ImageViewFieldForm/render/index.js` is a copy of a provider class, not a renderer; as a viewer module it only registers a stray `$inject` provider | `src/formjs/fieldTypes/ImageViewFieldForm/render/index.js#L1-L46`, `src/formjs/index.ts#L65` | not rebuilt (dead code list, blueprint §9) |
| 12 | ~~`form.validate` patches stack on re-import~~ **Wrong.** `form.init` fires once per `Form` instance, in the constructor, so each validator patches once. The real chain is two wrappers, `Grid(DateTime(original))` | `src/formjs/extention/Validation/DateTimeValidationValidator.js#L11-L13`; upstream `@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9834` | the "merge-errors pattern" lesson shows the real chain (blueprint §7, Part 7); see `reference/validation` |
| 13 | The Binding evaluator adds a `document`-level `dropdown:labelSelected` listener in its constructor (once per form) and never removes it; every form on the page reacts to every event | `src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L38-L58` | listeners bound to the form's event bus and removed on destroy (article 15 correction, blueprint §8) |
| 14 | Hide, Required, Persistent and Show-latest-value find inputs with `document.querySelector`, which is not limited to the form; two forms on one page can collide | `src/formjs/extention/FeelRuntimeEvaluator/HideEvaluator.js#L161-L171`, `src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L359-L369`, `src/formjs/extention/FeelRuntimeEvaluator/PersistentEvaluator.js#L184-L194`, `src/formjs/extention/FeelRuntimeEvaluator/ShowLatestValueEvaluator.js#L181-L191` | "lookups scoped to the form, not the whole page" (blueprint §10) |
| 15 | Every number-like string becomes a number in the FEEL context (`"007"` → `7`) | `src/formjs/extention/FeelContextProvider.js#L56-L58` | identifiers stay text, and the lesson explains why (blueprint §10) |
| 16 | The `now()` and `today()` helpers are added after the form values, so they replace fields named `now` or `today` | `src/formjs/extention/FeelContextProvider.js#L177-L182` | documented in `reference/feel-context` and `reference/feel-traps` |
| 17 | The Required provider calls `editField` inside `getGroups` to migrate a legacy `required` flag, so opening the panel edits the schema | `src/formjs/extention/RequiredEntry/PropertiesProvider.js#L20-L36` | migration on import, not in the panel |
| 18 | Several FEEL-enabled config entries (table, attachment and image limits, filter keys) are never evaluated at runtime (per audit) | see the providers in `reference/properties-panel-providers` | static config entries in the rebuild unless a runtime evaluates them |

The audit listed Hide, Required and Persistent for #14. Show-latest-value does the same.

## 4. Markup and patterns from config

| Risk | Source | Field Guide handles it by |
|---|---|---|
| The table island writes error text with `container.innerHTML`, including `error.message` | `src/formjs/fieldTypes/table/render/TableFieldRenderer.js#L136-L165` | messages rendered as text nodes |
| The dropdown island writes its fixed configuration messages with `innerHTML` | `src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L189-L206` | same |
| Grid cell rules run `new RegExp(pattern)` on schema text; a slow pattern can freeze the page | `src/formjs/extention/GridFieldValidation/GridFieldValidationEvaluator.js#L253`, `#L289`; `src/formjs/fieldTypes/gridField/render/Gridfield.js#L101-L205` | open point: the blueprint keeps regex rules but does not yet name a guard |
| The `html` override takes content from form data | `src/formjs/fieldTypes/html/render/index.js#L40-L51` | built-in sanitiser kept; an unsafe-markup demo shows what is removed (blueprint §9) |
| Excel export writes cell values as they are (per audit) | `src/formjs/fieldTypes/gridField/render/Gridfield.js#L518-L550` | one shared Excel helper with a formula-injection guard on export (blueprint §9) |

## 5. AutoFill and validation side effects

| Risk | Source | Field Guide handles it by |
|---|---|---|
| RecordAutoFill and API AutoFill have no in-flight dedupe and no stale-response guard | `src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L306`, `#L534`; `src/formjs/logics/useFormLogicEngine.ts#L188-L219` | the lab adds both and shows the race with controlled delays (blueprint §8, screen S7) |
| RecordAutoFill re-fills dependants on every change, overwriting user edits; changes during a fetch are dropped | `src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L42-L54`, `#L181-L250` | shown in the Data & AutoFill lab; see `reference/autofill` |
| RecordAutoFill builds its watch map once, 50 ms after construction | `src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L34-L37`, `#L57-L62` | see `reference/autofill` |
| API AutoFill shows loading by changing `description` and re-importing the whole schema, which resets errors and `initialData` | `src/formjs/logics/useFormLogicEngine.ts#L68-L99`; upstream `@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9868-L9884` | API AutoFill moves into a DI module (blueprint §10) |
| AutoFill dates go through `toISOString()`, so a date can move by a day | `src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L876-L911` | dates as FEEL temporals; value format documented (blueprint §9, §10) |
| The `changed` filter in the validation evaluators never filters (no `field` in the payload) | `src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L69-L84`; upstream `dist/index.es.js#L10151-L10157` | measured with a counter in the lesson (blueprint §8, article 22) |
| Custom validation errors stay on hidden or disabled fields | `src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L154-L156`, `src/formjs/extention/GridFieldValidation/GridFieldValidationEvaluator.js#L119-L120` | see `reference/validation` |
| Evaluators search only `group` children, not dynamic lists | `src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L113-L125` | "evaluators also walk dynamic lists" (blueprint §9, §10) |

## 6. Host coupling, UI strings and locale

| Risk | Source | Field Guide handles it by |
|---|---|---|
| API-backed fields, record lookups and file upload call private host services | `src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L472-L547`, `src/formjs/index.ts#L139-L151` | in-browser mock API and small mock adapters (blueprint §2, §3) |
| The dropdown falls back to a hard-coded category id | `src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L529-L544` | mock data only (blueprint §9) |
| The upload handler reports results with `alert()` | `src/formjs/index.ts#L157-L177` | upload through a mock host adapter (blueprint §9) |
| The image list formats dates in a fixed IANA timezone and has non-English UI strings | `src/formjs/components/FormImageUploader/captureUtils.ts#L137-L155` | English UI strings, no fixed timezone, location only with consent (blueprint §9) |
| The datetime field uses the host's date picker | `src/formjs/components/DateTime/DateTime.tsx#L1-L3` | a neutral picker (blueprint §9) |
| The properties panel is a 4,420-line copy of the package | `src/formjs/propertiesPanel.js#L4419-L4420` | import the version the form-js editor depends on (blueprint §3) |

## 7. Dead code

Not loaded by `src/formjs/index.ts` or any used module:

- the old validators `RequiredValidator.js` and `FeelValidator.js`, and the panel files `ValidationRulesGroup.js` / `ValidationRulesEntry.js` (`src/formjs/extention/FeelRuntimeEvaluator/RequiredValidator.js#L130`, `src/formjs/extention/Validation/ValidationRulesGroup.js#L6`);
- the old logic engine `logics/Useformlogicengine1.ts` (`src/formjs/logics/Useformlogicengine1.ts#L559`);
- the separate RecordAutoFill evaluator module file (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator module).js#L5-L8`);
- three per-type AutoFill provider folders, the old grid provider and editor module, the unused table variants (see `reference/components`);
- the `datetime.validation.changed` listener, whose event is never fired (`src/formjs/extention/Validation/DateTimeValidationValidator.js#L16-L19`);
- `propertiesPanel.updated` listeners in viewer services (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L57-L62`);
- `isDefaultVisible` on custom entries (see `reference/properties-panel-providers`).

**Field Guide handles it by:** leaving orphaned files out and listing them once in the architecture lesson as "dead code we found" (blueprint §9).

## In the Field Guide rebuild

Decisions from the blueprint, not facts about the source:

- Behaviour changed on purpose, each with a before/after lesson: FEEL only (12 JavaScript-evaluation sites removed); one truthiness rule for all evaluators; lookups scoped to the form; "priority" option mode really applied; no extra re-render on every change; evaluators also walk dynamic lists (blueprint §10).
- FieldLock is kept exactly (blueprint §10).
- A conformance suite (the source's own tests plus the 82 FEEL truth-table cases) must pass on the rebuild (blueprint §3).
- The form-js licence stays visible: its watermark is kept in every embedded editor and viewer; MIT covers only the site's own code (blueprint §3; see `decision/licence`).
- Features that need a server or a sandbox wait (see `decision/not-in-v1`).
