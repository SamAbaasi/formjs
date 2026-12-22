---
id: lesson/34-disabled-vs-read-only
title: "Disabled vs read-only"
kind: lesson
status: article-differs-source-wins
order: 34
part: 5
tracks: [fx]
minutes: 12
summary: "Both locks stop the user from typing, but they are not the same: read-only keeps the value and submits it; Form.js drops a static disabled field from validation and from the data. A rule lock only locks the screen. FieldLock combines every reason with two rules: a read-only form wins, and a rule can add a lock but never remove one."
keywords: [disabled, read-only, readonly, disabledExpression, readonlyExpression, FieldLock, resolveFieldLock, form readOnly, submit data, validation, checkbox guard, radio, file input, lock rules, inspector]
sources:
  - type: article
    ref: "A7 Toggle-or-FEEL"
    note: "source wins (blueprint §8): read-only has its own readonlyExpression key"
  - type: article
    ref: "A8 Five evaluators, one pattern"
    note: "source wins: Disabled does not set the DOM attribute itself; the evaluators keep states and FieldLock passes them to the fields as props"
  - type: source
    ref: "src/formjs/extention/FieldLock/FieldLock.ts#L35-L44"
    note: "the source lock rule"
  - type: source
    ref: "src/formjs/runtime/lock.ts#L18-L31 (Field Guide)"
    note: "resolveFieldLock and isLockable"
  - type: source
    ref: "src/formjs/runtime/FieldLock.ts#L63-L113 (Field Guide)"
    note: "the field wrapper and the checkbox, radio and file guard"
  - type: source
    ref: "src/formjs/runtime/ruleEvaluators.ts#L16-L42 (Field Guide)"
    note: "Disabled and Readonly evaluators"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L2243-L2244"
    note: "disabled = !form readOnly && (form disabled || field.disabled)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L1444-L1457"
    note: "useReadonly: a read-only form wins"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9992-L9998"
    note: "validate() skips a field whose schema has disabled: true"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10186-L10191"
    note: "_getSubmitData() skips the same fields"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L10864"
    note: "Disabled tooltip: its data will not be submitted; it takes precedence over read-only"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L12955"
    note: "Read only tooltip: its data will still be submitted"
  - type: sample
    ref: "src/samples/lessons/34-disabled-vs-read-only.form.json (Field Guide lesson sample)"
related: [article/07-toggle-or-feel, article/08-five-evaluators-one-pattern, reference/field-lock, reference/evaluator-disabled, reference/evaluator-readonly, lesson/32-fx-toggle-static-or-expression, lesson/33-required-static-to-fx, lesson/35-hide-native-vs-custom-rule]
lab:
  type: inspector
  sample: 34-disabled-vs-read-only
steps:
  - title: "One field is always disabled"
    text: 'Status is Open. Only *Internal reference* is locked: its schema has the static `disabled: true`.'
  - title: "Close the request"
    text: 'Set **Status** to Closed. *Approver note* has the rule `readonlyExpression: "=status = \"closed\""`, so it becomes read-only. Its text is still easy to read.'
    check: { kind: state, field: approver_note, property: readonly, equals: true }
  - title: "The disabled rule"
    text: '*Cost center* has the same rule as `disabledExpression`. It becomes disabled: greyed out.'
    check: { kind: state, field: cost_center, property: disabled, equals: true }
  - title: "Try the checkbox"
    text: 'Click *Notify the requester*. A browser ignores `readonly` on a checkbox; FieldLock blocks the click itself, so the box does not change.'
    check: { kind: state, field: notify_requester, property: readonly, equals: true }
  - title: "A lock you cannot get out of"
    text: 'Set Status back to Open, clear *Cost center*, then set Status to Closed again. The field is locked, but Form.js still validates it: the submit reports "Field is required." on a field the user cannot edit.'
    check: { kind: submitErrors, includes: cost_center }
  - title: "Make the whole form read-only"
    text: 'Switch the form to **read-only**. Every field is now read-only, and none is disabled, not even *Internal reference*. The form-level setting wins.'
    check: { kind: state, field: cost_center, property: readonly, equals: true }
---

# Disabled vs read-only

Read-only and disabled both stop the user from changing a value. On screen they look almost the same. In the data they are very different. This lesson shows the difference and the rules FieldLock uses when several reasons lock one field.

## What you will do

- Lock fields with a rule and watch the effective state.
- See a locked field that still blocks the submit.
- See how a read-only form overrides every field.

## Two locks in Form.js

| | Read-only | Disabled (static) |
|---|---|---|
| user can change it | no | no |
| looks | normal text, not editable | greyed out |
| validated | yes | **no** |
| in the submitted data | **yes** | **no** |
| in a read-only form | read-only | read-only, not disabled |

The editor's own tooltips say it (upstream `@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L10864`, `#L12955`): disabled data "will not be submitted", read-only data "will still be submitted". Disabled wins over read-only. One more thing in the editor, since form-js 2.2.2: when you switch the static Read only on, the field loses its `validate` settings and its Validation group (`#L9249-L9250`). Undo brings them back, and a rule text in `readonly` does not remove them.

So pick by meaning. **Read-only**: "you may see this, it is part of the answer" (an approval note, a computed value). **Disabled**: "this does not apply now".

## A rule lock only locks the screen

Form.js skips disabled fields in `validate()` and in the submitted data, but it checks the **schema flag** `field.disabled` (upstream `@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9992-L9998`, `#L10186-L10191`). A `disabledExpression` does not change that flag. The evaluator only keeps a state, and FieldLock passes it to the field as a prop.

So when the rule disables *Cost center*:

- the input is disabled on screen;
- its value is **still submitted**;
- it is **still validated**. If it is required and empty, the submit fails on a field nobody can edit. The lab shows this.

If a rule-disabled field must not block the submit, pair it with a required rule that is off at the same time (lesson 33), or use a hide rule instead (lesson 35).

## How FieldLock decides

A field can be locked for four reasons: the whole form is read-only, its static `readonly` or `disabled`, a read-only rule, or a disabled rule. FieldLock wraps every input field and turns these into one state (`src/formjs/runtime/lock.ts#L23-L26`; the same rule as the source, `src/formjs/extention/FieldLock/FieldLock.ts#L35-L44`):

```ts
if (formReadonly) return { readonly: true, disabled: false };
return { readonly: !!(readonly || ruleReadonly), disabled: !!(disabled || ruleDisabled) };
```

Two rules follow from it:

1. **A read-only form wins.** Every field is read-only and nothing is disabled. This is the Form.js order too (viewer `#L2243-L2244`, `#L1451-L1453`).
2. **A rule can add a lock, never remove one.** Static `disabled: true` stays disabled even when a rule says `false`. To make a lock conditional, use the fx toggle so there is no static key (lesson 32).

The wrapper passes the result as `readonly` and `disabled` props. When the field is locked, it also replaces `onChange`, `onBlur` and `onFocus` with functions that do nothing (`src/formjs/runtime/FieldLock.ts#L83-L91`).

## The checkbox problem

Browsers ignore `readonly` on checkboxes and radio buttons: a click or the Space key still changes them. A file input still opens its picker. FieldLock adds one listener to the form's own container. It cancels a `click` or `change` on such an input inside a locked field (`src/formjs/runtime/FieldLock.ts#L97-L113`). Other forms on the page are not affected.

Article 8 says the Disabled evaluator sets the DOM attribute itself. In the source, and in the Field Guide, the evaluators only keep states; FieldLock and the field components do the rest.

## What to remember

- Read-only is still submitted and validated; Form.js drops a field from validation and data only for the static `disabled: true`.
- A disabled rule locks the screen, not the data: a required, empty, rule-disabled field still blocks the submit.
- FieldLock: a read-only form wins and nothing is disabled; otherwise a rule can add a lock but never remove one.

## Next

[35 · Hide: native condition vs custom rule](/book/35-hide-native-vs-custom-rule): one schema key, two engines.
