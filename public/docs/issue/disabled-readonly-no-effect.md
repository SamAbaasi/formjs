---
id: issue/disabled-readonly-no-effect
title: "Disabled or read-only has no effect on a custom field"
kind: issue
status: verified-against-source
order: 17
area: Lock & visibility
symptom: "A field marked disabled or read-only still accepts input in your custom control, radio buttons and checkboxes still toggle, or a rule's lock disappears on a later render."
seen: "3 fix commits in one project over 13 months · 2 related GitHub issues"
summary: "form-js only works out disabled and readonly and swaps onChange for a no-op; your renderer must still put the attributes on its own inputs, and browsers ignore readonly on checkboxes and radios. Apply locks through the props form-js renders from, not by patching the DOM, and block clicks on locked checkbox, radio and file inputs."
keywords: [disabled, readonly, read only, read-only, custom renderer, onChange noop, checkbox, radio, checklist, file input, DOM patch, setAttribute, classList, re-render, lock lost, properties.readOnly, FieldLock, rule lock]
sources:
  - type: community
    ref: "Maintainer answers: setProperty sets the form-wide readOnly and disabled; change a field with editFormField (bpmn-io/form-js#740, 2023)"
    url: "https://github.com/bpmn-io/form-js/issues/740"
  - type: community
    ref: "The editor let you add validation to a read-only field (bpmn-io/form-js#1390, 2025 to 2026, fixed in 2.2.2)"
    url: "https://github.com/bpmn-io/form-js/issues/1390"
  - type: community
    ref: "A custom field wiring the disabled and readonly entries (forum.bpmn.io, about 2023 to 2024)"
    url: "https://forum.bpmn.io/t/create-custom-form-element-in-form-js/10261"
    note: "unverified: read from a search excerpt only; a secondary source, no claim on this page rests on it"
  - type: history
    ref: "Project history: 3 fix commits, 2025-10 to 2026-11"
    note: "rules set classes and attributes on the DOM, and the next Preact render removed them; a read-only rule missed radio and checklist inputs, whose ids end in -0, -1; the fix moved the result into the state form-js renders from and widened the selector"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L1444-L1458, #L2240-L2244 (useReadonly; a read-only form wins over disabled)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L2323-L2334 (the renderer gets disabled and readonly, and no-op onChange, onBlur, onFocus)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9995-L9998, #L10176-L10196 (validate and the submit data skip fields whose schema says disabled)"
  - type: source
    ref: "src/formjs/runtime/FieldLock.ts#L63-L113 (wrap and guardContainer) (Field Guide)"
  - type: source
    ref: "src/formjs/runtime/lock.ts#L18-L26 (resolveFieldLock) (Field Guide)"
related: [reference/field-lock, lesson/34-disabled-vs-read-only, reference/evaluator-disabled, reference/evaluator-readonly, issue/expression-in-static-flag, issue/read-only-form-still-changes]
---

# Disabled or read-only has no effect on a custom field

## What you see

- The schema says `disabled: true` or `readonly: true`, but your custom control still takes input. The text changes on screen, but the form data does not.
- A read-only radio group or checkbox still toggles with Space or an arrow key. In a custom control it toggles on click too. (The form-js stylesheet blocks the mouse on its own read-only checkboxes and radios, but not the keyboard.) The box changes on screen, the form data does not.
- Your own rule disables a field by adding a class or an attribute. It works, and a later change in the form removes it again.

## Why it happens

form-js works out the two locks and hands them to your renderer:

- `readonly` comes from `useReadonly`: `true` for a read-only form, or the field's `readonly`, which may be FEEL.
- `disabled` is `properties.disabled || field.disabled`, but only when the form is not read-only.
- When either is set, `onChange`, `onBlur` and `onFocus` are replaced with no-ops.

That is all. form-js does not touch your markup. If your `<input>` does not render `disabled` and `readonly`, it stays editable, and the no-op `onChange` only drops the value afterwards.

Browsers ignore `readonly` on checkboxes and radios: it applies to text inputs only. A read-only file input in a custom control also still opens its picker from its label. The built-in file picker does not have this problem: it renders `disabled`.

Patching the DOM from outside does not survive either. Preact writes the props that changed. A class you added is gone as soon as form-js changes the class of that element, for example to show an error. An attribute you added is gone when the field is mounted again, for example after hide and show. We ran both on 2.3.0. In one production project, a required rule applied only after extra typing for this reason, and a read-only rule missed radio and checklist inputs because their ids end in `-0`, `-1`. The fix moved the result into the state form-js renders from.

## The fix

Render the locks yourself, from props:

```js
function MyField({ field, value, disabled, readonly, onChange, domId, errors }) {
  return html`<input id=${domId} value=${value ?? ''} disabled=${disabled} readonly=${readonly}
    aria-invalid=${errors.length > 0} onInput=${(e) => onChange({ value: e.target.value })} />`;
}
```

For checkboxes, radios and file inputs, block the click on locked fields, scoped to this form's container. It relies on the `fjs-readonly` and `fjs-disabled` classes that form-js's own fields put on their root; a custom field must add them too.

```js
container.addEventListener('click', (event) => {
  const input = event.target.closest?.('input[type=checkbox], input[type=radio], input[type=file]');
  if (input && input.closest('.fjs-readonly, .fjs-disabled')) event.preventDefault();
}, true);
```

To lock a field from a rule, wrap the registered component and pass the new `readonly` or `disabled` (and no-op handlers) as props. Do not edit the DOM. Note that such a lock lives only in the props: form-js leaves a field out of validation and of the submit data only when its schema says `disabled`.

A read-only field is still validated on submit, on 2.3.0 too, when its schema has `validate`. Since 2.2.2 the editor helps here: when you set Read only to `true`, it removes `validate` from the field and hides the Validation group.

## How to check

Set `readonly: true` on one field of each type and `disabled: true` on another. Click, type, press Space and use the arrow keys on all of them: nothing changes. `submit().data` keeps the read-only values and leaves out the fields whose schema says `disabled: true`.

## In this site

FieldLock wraps every registered field and merges three sources: the form's read-only state, the field's own flags and the rules. A read-only form wins. It also guards checkbox, radio and file inputs; see [FieldLock](/docs/reference/field-lock) and [Disabled vs read-only](/book/34-disabled-vs-read-only).

## Asked in the community

- [Editing field with readonly property, v1.0.0](https://github.com/bpmn-io/form-js/issues/740) (closed)
- [Validations can be added to a read-only field](https://github.com/bpmn-io/form-js/issues/1390) (closed)
- [Create custom form element in form-js](https://forum.bpmn.io/t/create-custom-form-element-in-form-js/10261) (forum thread, state not checked)
- [Improve clarity on how the read-only and disabled input fields can be used](https://github.com/bpmn-io/form-js/issues/1401) (closed)
- [Disabled and read-only in forms](https://forum.camunda.io/t/disabled-and-read-only-in-forms/45856) (forum thread, state not checked)
