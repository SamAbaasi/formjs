---
id: lesson/33-required-static-to-fx
title: "Required: from static to fx"
kind: lesson
status: article-differs-source-wins
order: 33
part: 5
tracks: [fx]
minutes: 12
summary: "Turn Required from a static switch (validate.required) into a FEEL rule (requiredExpression), watch the submit error follow the priority, and undo the switch in one step. At runtime the Required evaluator writes the result back into the viewer's copy of the schema, so Form.js validates it."
keywords: [required, validate.required, requiredExpression, fx, Flow B, RequiredEvaluator, runtime schema, submit errors, Field is required, undo, commandStack, legacy required, starter-service-request]
sources:
  - type: article
    ref: "A7 Toggle-or-FEEL"
    note: "source wins (blueprint §8): five dual-path properties; fx back to static turned leftover text into true; one switch was two editField calls"
  - type: source
    ref: "src/formjs/extention/RequiredEntry/RequiredEntry.js#L46-L89"
  - type: source
    ref: "src/formjs/extention/RequiredEntry/PropertiesProvider.js#L20-L36"
    note: "the source migrated legacy keys with editField while the panel was built"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L142-L199"
  - type: source
    ref: "src/formjs/editor/fxProperties.ts#L100-L119 (Field Guide)"
    note: "staticPatch rewrites the whole validate object; fxPatch"
  - type: source
    ref: "src/formjs/runtime/ruleEvaluators.ts#L113-L179 (Field Guide)"
    note: "RequiredEvaluator: precedence, hidden fields, writes validate.required into the runtime schema"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L13703-L13717"
    note: "the stock Required checkbox writes validate.required"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9672-L9707"
    note: "validate() reads validate.required from the viewer's field definitions"
  - type: sample
    ref: "sample/starter-service-request"
  - type: decision
    ref: "Field Guide blueprint §5 (Flow B: turn a static property into fx) and §10 (fx switching: two fixes)"
related: [article/07-toggle-or-feel, reference/fx-toggle-pattern, reference/evaluator-required, reference/validation, reference/schema-keys, sample/starter-service-request, lesson/32-fx-toggle-static-or-expression, lesson/34-disabled-vs-read-only]
lab:
  type: studio
  sample: starter-service-request
  mode: extended
  select: resolution
steps:
  - title: "Clear the finished rule"
    text: '*Resolution details* is selected. The starter already has the rule you will build. In **Form Logics**, click **fx** next to **Required** to go back to the switch. The text `priority = "critical"` is not `true`, so the switch comes back off.'
    check: { kind: schema, field: resolution, path: requiredExpression, absent: true }
  - title: "Switch Required on"
    text: 'Turn on the **Required** switch. The schema gets `validate.required: true`, the key Form.js itself reads.'
    check: { kind: schema, field: resolution, path: validate.required, equals: true }
  - title: "Static means always"
    text: 'In the preview, set **Priority** to Low. The resolution keeps its asterisk, and a submit still reports the empty field: a static switch does not look at the priority.'
    check: { kind: data, field: priority, equals: low }
  - title: "Click fx"
    text: 'Click **fx** next to Required. The box shows `true`, and `validate.required` is removed in the same step.'
    check: { kind: schema, field: resolution, path: validate.required, absent: true }
  - title: "Write the rule"
    text: 'Replace `true` with `priority = "critical"`.'
    check: { kind: schema, field: resolution, path: requiredExpression, equals: '=priority = "critical"' }
  - title: "Low priority: optional"
    text: 'Make sure **Priority** is Low in the preview. The asterisk is gone and the submit has no error for the resolution.'
    check: { kind: submitErrors, excludes: resolution }
  - title: "Critical priority: required"
    text: 'Set **Priority** to Critical. The asterisk comes back and the empty resolution is an error again.'
    check: { kind: submitErrors, includes: resolution }
  - title: "Undo the switch in one step"
    text: 'Press **Undo** (↶) until the expression box closes. Typing may have made one or two undo steps; the fx switch itself is one more. That last Undo puts back `validate.required: true` and removes `requiredExpression` together.'
    check: { kind: schema, field: resolution, path: validate.required, equals: true }
---

# Required: from static to fx

Required is the fx property that needs the most care. Its static key is nested inside `validate`, and Form.js validates it. A rule that Form.js does not know must still end up in Form.js validation. This lesson follows the whole way: from the panel to the submit error.

## What you will do

- Turn Required from a switch into a rule: "required when the priority is critical".
- Watch the submit error follow the priority.
- Undo the switch in one step.

## Where Required lives

| Form | Schema | Who reads it |
|---|---|---|
| static | `"validate": { "required": true }` | Form.js (its own Required checkbox writes it, editor `dist/index.es.js#L13703-L13717`) |
| rule | `"requiredExpression": "=priority = \"critical\""` | the Required evaluator |

When you click fx, the change looks like this:

```diff
- "validate": { "required": true }
+ "validate": {},
+ "requiredExpression": "=true"
```

`editField` sets top-level keys only, so the entry writes the whole `validate` object. Other keys in it, such as `minLength`, are kept (`src/formjs/editor/fxProperties.ts#L100-L107`; the source did the same, `src/formjs/extention/RequiredEntry/RequiredEntry.js#L58-L89`). The source made two `editField` calls per click; the Field Guide makes one, so one Undo reverts both keys (lesson 32).

## How the rule reaches Form.js

Form.js validates `validate.required` of the field definitions in the **viewer** (upstream `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9672-L9707`). It has never heard of `requiredExpression`. So the Required evaluator closes the gap (`src/formjs/runtime/ruleEvaluators.ts#L113-L179`):

1. It reads the rule first. Precedence: `requiredExpression`, then a legacy top-level `required: "=…"`, then `validate.required` (`true` or a message text), then a legacy `required: true` (`#L130-L138`).
2. It evaluates the rule with the shared context. Only `true`, `"true"` and non-zero numbers count as on.
3. It writes the result into the **viewer's copy** of the schema: `validate.required: true` when on, no `required` when off (`#L153-L175`). Form.js then draws the asterisk and reports "Field is required." on submit. The editor's schema does not change.

The source did the same write and then re-rendered the whole form with `_setState({ schema })` (`src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L178-L199`). The Field Guide changes three details:

- A field that a Hide rule hides is **not** required, so an invisible field cannot block the submit (`src/formjs/runtime/ruleEvaluators.ts#L140-L146`).
- When a field stops being required, it is validated again, so an old "Field is required." disappears (`#L170-L173`).
- The panel no longer edits the schema while it renders. The source's provider moved a legacy `required` into `validate` with `editField` every time the panel was built (`src/formjs/extention/RequiredEntry/PropertiesProvider.js#L20-L36`).

A rule must really say `true`. Article 7 notes that a rule giving a text such as `"A"` counted as on in the source; in the Field Guide it is off.

## Why the undo step matters

Undo is how authors explore. With two commands per click, one Undo in the source left the field half-switched: `requiredExpression` was gone, but `validate.required` was still missing, so the field was silently optional. With one command, Undo always lands on a state you saw before.

## What to remember

- Static Required is Form.js's own `validate.required`; the rule is `requiredExpression`; the panel writes the whole `validate` object.
- The Required evaluator writes each result into the viewer's copy of the schema, so Form.js shows the asterisk and the submit error.
- One fx click is one command: one Undo reverts both keys.

## Next

[34 · Disabled vs read-only](/book/34-disabled-vs-read-only): two locks that look alike and behave differently.
