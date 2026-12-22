---
id: lesson/30-what-formjs-does-natively-with-feel
title: "What Form.js does natively with FEEL"
kind: lesson
status: verified-against-source
order: 30
part: 4
tracks: [feel]
minutes: 12
summary: "Form.js 1.21.2 already runs FEEL for Hide if, Read only, the expression field, options, validation limits and text templates, with the form data as context; Required and Disabled are plain switches. Knowing this tells you when you need an extension at all."
keywords: [Form.js, native FEEL, conditional.hide, readonly, expression field, computeOn, valuesExpression, validate.min, templating, "{{ }}", FeelExpressionLanguage, unary test, Standard mode, hidden fields not validated, required when visible]
sources:
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L6555-L6556"
    note: "EXPRESSION_PROPERTIES and TEMPLATE_PROPERTIES: every schema key Form.js reads as FEEL or as a template"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L228-L302"
    note: "FeelExpressionLanguage: isExpression, evaluate, evaluateUnaryTest; errors fire an error event and give null"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L316-L318"
    note: "a template is a text that starts with = or contains {{ }}"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L1293-L1306"
    note: "useReadonly: a FEEL readonly counts only when the result is exactly true"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L2079-L2082"
    note: "disabled is a plain flag; conditional.hide is a unary test"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L5119-L5165"
    note: "the expression field and computeOn"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9672-L9707"
    note: "validate(): only rendered (not hidden) keyed fields, disabled fields skipped"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9863-L9883"
    note: "_getSubmitData(): the same field instances, disabled fields skipped"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L9247-L9282"
    note: "syncInstance: a hidden field has no instance"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L10423-L10445"
    note: "Disabled: a ToggleSwitchEntry, no fx"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L12438-L12466"
    note: "Read only: a FeelToggleSwitchEntry with feel optional"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L12550-L12591"
    note: "Hide if: a FeelEntry with feel required, in the Condition group"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L13703-L13717"
    note: "Required: a CheckboxEntry in the Validation group"
  - type: sample
    ref: "sample/starter-service-request"
  - type: sample
    ref: "sample/field-visit-accept"
related: [reference/feel-engine-and-fallbacks, reference/schema-keys, reference/evaluator-hide, reference/feel-examples, sample/starter-service-request, sample/field-visit-accept, lesson/29-real-conditions-from-real-forms, lesson/32-fx-toggle-static-or-expression]
lab:
  type: studio
  sample: starter-service-request
  mode: standard
  select: minutes_spent
steps:
  - title: "Custom keys do nothing here"
    text: 'This is Standard mode: only official Form.js modules. *Resolution details* has a `requiredExpression`, and Priority is Critical, but Form.js does not know that key. Submit the preview: there is no error for the empty resolution.'
  - title: "Make Minutes spent required"
    text: '*Minutes spent* is selected. In the **Validation** group, tick **Required**. It is a plain checkbox: there is no fx button.'
    check: { kind: schema, field: minutes_spent, path: validate.required, equals: true }
  - title: "Hide it until the request is closed"
    text: 'In the **Condition** group, type `status != "closed"` in **Hide if**. This entry is FEEL only.'
    check: { kind: schema, field: minutes_spent, path: conditional.hide, equals: '=status != "closed"' }
  - title: "Hidden means not validated"
    text: 'In the preview, Status is Open, so the field is hidden. The check submits the form: Form.js does not validate a hidden field, so there is no error.'
    check: { kind: submitErrors, excludes: minutes_spent }
  - title: "Visible means required"
    text: 'Set **Status** to Closed in the preview. The field appears, it is empty, so now the submit reports "Field is required."'
    check: { kind: submitErrors, includes: minutes_spent }
  - title: "Read only takes FEEL natively"
    text: 'Select *Approver note*. In **General**, click **fx** next to **Read only** and type `status = "closed"`. With Status Closed, the preview shows the note read-only. Form.js did this itself.'
    check: { kind: schema, field: approver_note, path: readonly, equals: '=status = "closed"' }
---

# What Form.js does natively with FEEL

Before you write an extension, know what Form.js already does. Form.js 1.21.2 runs FEEL for more properties than most people think, and for fewer than most forms need. This lesson draws the line.

## What you will do

- Build "required, but only when visible" with Form.js alone.
- Make a field read-only with a native FEEL rule.

## Where Form.js reads FEEL

Form.js keeps one list of schema keys that may hold FEEL, and one list of keys that may hold templates (upstream `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L6555-L6556`). In short:

| What | Schema key | Kind | Panel |
|---|---|---|---|
| Hide a field | `conditional.hide` | FEEL only | Condition → Hide if |
| Read only | `readonly` | switch **or** FEEL (fx) | General → Read only |
| Computed value | `expression`, with `computeOn` `change` or `presubmit` | FEEL only | General → Target value (expression field) |
| Options | `valuesExpression` | FEEL | Options |
| Limits | `validate.min`, `max`, `minLength`, `maxLength` | number or FEEL | Validation |
| Text on screen | `label`, `description`, `text`, adorners, `alt`, `url`, `title`, … | `{{ }}` template or `=` | General, Appearance |

Two common properties are **not** on the list:

- **Required** is a checkbox in Validation that writes `validate.required: true` (editor `dist/index.es.js#L13703-L13717`).
- **Disabled** is a plain toggle (editor `#L10423-L10445`), and the viewer reads it as a plain flag (viewer `#L2079-L2080`).

There is also no way to compute the value of a *visible* input field, and no "keep this value when hidden".

## How Form.js runs it

- A value is FEEL when it is a string that starts with `=` (`#L228-L230`). Form.js cuts off the `=` and runs the rest with its own engine, @bpmn-io/feelin (`#L262-L277`).
- Hide if and a FEEL Read only run as **unary tests** (`#L287-L302`, `#L2081`, `#L1293-L1306`). A boolean expression gives its boolean, with one trap: a comparison with an **empty** field gives `null`, and a unary test counts `null` as a match. So Hide if `visitors > 10` hides the field while *Visitors* is empty (feelin 4.6.0: `unaryTest('visitors > 10', { visitors: null })` is `true`; lesson 49). Write `visitors != null and visitors > 10` when empty must mean "show".
- An error does not stop the form. Form.js fires an `error` event and uses `null` (`#L262-L302`). A `null` Hide if shows the field; a FEEL Read only counts only when the result is exactly `true` (`#L1303-L1305`).
- The context is the form data, with hidden fields' values removed (lesson 27). No host record, no type changes, dates as text.
- A template is a text that starts with `=` or contains `{{ }}` (`#L316-L318`), so `**Record {{record_number}}**` in a text field works when the data has `record_number`.

## Hidden fields are not validated

When Hide if is true, Form.js does not render the field and keeps no instance of it (`#L2152`, `#L9247-L9282`). `validate()` (`#L9672-L9707`) and the submitted data (`#L9863-L9883`) only use field instances. So a hidden field is not validated and not submitted.

That gives a native pattern: **`validate.required` plus Hide if = "required when visible"**. It is example E08, used by `sample/field-visit-accept`. The lab builds it on *Minutes spent*.

## Why an extension, then

The starter form also has `requiredExpression` and `readonlyExpression`. In Standard mode they do nothing: no module reads them. That is the gap the "Add an fx property" track fills:

- Required, Disabled, Persistent and Show latest value as FEEL rules;
- a computed value in a visible field (Binding);
- host values (`record.*`), typed numbers and dates, and `now()`/`today()` in every rule.

Read only already has FEEL in Form.js. The extension still adds its own key, `readonlyExpression`, so all five fx properties work the same way and use the same context.

## What to remember

- Form.js runs FEEL for Hide if, Read only, the expression field, options, limits and templates, with the form data as context.
- Required and Disabled are plain switches in Form.js; `requiredExpression` and friends need an extension.
- Hidden fields are not validated and not submitted, so `validate.required` plus Hide if already means "required when visible".

## Next

You finished the "FEEL at runtime" track. Continue with "Add an fx property": [32 · The fx toggle: static or expression](/book/32-fx-toggle-static-or-expression).
