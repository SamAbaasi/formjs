---
id: lesson/40-fieldlock-form-static-and-rule-locks
title: "FieldLock: form, static and rule locks"
kind: lesson
status: verified-against-source
order: 40
part: 6
tracks: [evaluator]
minutes: 11
summary: "FieldLock wraps every registered field component and turns four reasons into one lock: a read-only form first, then the static flag OR the rule, so a rule can add a lock but never remove one. Groups are not locked, and a hide rule that Form.js cannot evaluate is drawn as a hidden marker in this form only."
keywords: [FieldLock, field wrapper, formFields.register, resolveFieldLock, isLockable, lockable types, container, group, dynamic list, static wins, rule lock, read-only form, no-op onChange, hidden marker, conditional.hide, record_status, states.changed, load last, listFieldTypes]
sources:
  - type: source
    ref: "src/formjs/extention/FieldLock/FieldLock.ts#L4-L144"
    note: "the source FieldLock: lock rule, lockable types, wrapper, guard; listens to the disabled and readonly events only"
  - type: source
    ref: "src/formjs/index.ts#L56-L74"
    note: "FieldLock is the last viewer module"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/HideEvaluator.js#L135-L182"
    note: "the source hid fields with style.display on an element found by document.querySelector"
  - type: source
    ref: "src/formjs/runtime/FieldLock.ts#L31-L113 (Field Guide)"
    note: "events, the wrapper for every type, the hidden marker, no-op handlers, the guard"
  - type: source
    ref: "src/formjs/runtime/lock.ts#L7-L31 (Field Guide)"
    note: "resolveFieldLock and isLockable"
  - type: source
    ref: "src/formjs/runtime/formAccess.ts#L69-L78 (Field Guide)"
    note: "listFieldTypes reads the private registry in one place"
  - type: source
    ref: "src/formjs/index.ts#L12-L14 (Field Guide)"
    note: "FieldLockModule last"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L2066-L2080"
    note: "FormField takes the component from formFields, works out readonly and disabled"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L2152-L2170"
    note: "form-js hides with its own condition; locked fields get no-op handlers"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L3153-L3157"
    note: "Group: palette group container"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L4594-L4599"
    note: "Dynamic list: also a container"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L7728-L7731"
    note: "the dynamic list's Add button uses readonly and disabled"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L6540-L6553"
    note: "FormFields: register() replaces a type"
  - type: sample
    ref: "src/samples/lessons/40-fieldlock-locks.form.json (Field Guide lesson sample)"
related: [reference/field-lock, reference/evaluator-disabled, reference/evaluator-readonly, reference/evaluator-hide, issue/disabled-readonly-no-effect, issue/read-only-form-still-changes, lesson/34-disabled-vs-read-only, lesson/38-anatomy-of-an-evaluator, lesson/41-required-at-runtime-and-validation]
lab:
  type: inspector
  sample: 40-fieldlock-locks
steps:
  - title: "A rule cannot unlock"
    text: '*Site code* has the static `readonly: true` and the rule `=status = "closed"`. The status is open, so the rule is off. The field is still read-only: static OR rule.'
  - title: "A rule on a group"
    text: 'Type **5000** in *Budget*. The group *Site access* and the radio *Escort* both have `disabledExpression: "=budget > 1000"`. *Escort* is disabled. *Gate code* is still editable: FieldLock does not lock a group.'
    check: { kind: state, field: escort, property: disabled, equals: true }
  - title: "Lock the value you typed"
    text: 'Tick *Budget approved*. *Budget* has `readonlyExpression: "=budget_approved"` and becomes read-only. Try to type in it: nothing changes.'
    check: { kind: state, field: budget, property: readonly, equals: true }
  - title: "Hide with a record key"
    text: 'Click **Status: closed**. This also sets the record''s own status. *Open items* has `conditional.hide: "=record_status = \"closed\""`. Form.js does not know `record_status` and would show the field; the Hide evaluator knows it, and FieldLock draws a hidden marker instead.'
    check: { kind: state, field: open_items, property: hidden, equals: true }
  - title: "The form wins"
    text: 'Switch to **Form read-only**. The disabled rule on *Escort* is still on, but in a read-only form nothing is disabled: every field is read-only.'
    check: { kind: state, field: escort, property: disabled, equals: false }
---

# FieldLock: form, static and rule locks

An evaluator only keeps states (lesson 38). Something has to turn "the rule says read-only" into a field the user cannot change. In Form Logics that is **FieldLock**: one viewer module that wraps every field component. This lesson looks at the wrapper: what it wraps, the order of the four lock reasons, and how it hides a field.

## What you will do

- See a static lock that a rule cannot remove.
- Put a rule on a group and on a field, and see which one locks.
- Hide a field with a rule that Form.js cannot evaluate, then make the whole form read-only.

## A wrapper around every field type

Form.js renders a field with the component it finds in `formFields` for the field's type, and passes it `readonly`, `disabled` and `onChange` (upstream `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L2066-L2080`, `#L2159-L2170`). `register()` simply replaces a type (`#L6540-L6553`). FieldLock uses that (`src/formjs/runtime/FieldLock.ts#L43-L51`):

```ts
for (const type of listFieldTypes(formFields, builtInFormFields)) {
  const component = formFields.get(type);
  if (!component || type === 'default') continue;
  formFields.register(type, this.wrap(component, isLockable(type, component.config)));
}
```

It wraps the types that exist when it starts, so it must be the **last** viewer module (Field Guide `src/formjs/index.ts#L12-L14`; the source did the same in its own `src/formjs/index.ts#L56-L74`). If you see [disabled or read-only rules that change nothing](/issues/disabled-readonly-no-effect), check this first. A field type registered after it is never locked. Form.js has no public list of types, so `listFieldTypes` reads the private registry, in one place (`src/formjs/runtime/formAccess.ts#L69-L78`).

## Four reasons, one answer

A field can be locked because:

1. the whole form is read-only;
2. its static `readonly` or `disabled` is set (Form.js already put these in the props);
3. a read-only rule is on;
4. a disabled rule is on.

```ts
if (formReadonly) return { readonly: true, disabled: false };
return { readonly: !!(readonly || ruleReadonly), disabled: !!(disabled || ruleDisabled) };
```

That is `resolveFieldLock` (`src/formjs/runtime/lock.ts#L23-L26`), the same rule as the source (`src/formjs/extention/FieldLock/FieldLock.ts#L35-L44`). The OR is why a rule cannot unlock. Inside the Read-only evaluator, the rule wins over the static flag, so its state is `false` (lesson 38). But Form.js passed `readonly: true` from the schema, and `true || false` is `true`. The fx toggle writes either the static key or the rule, never both (lesson 32). You meet *Site code* in hand-written or older schemas.

When a rule locks a field, the wrapper also passes `onChange`, `onBlur` and `onFocus` that do nothing (`src/formjs/runtime/FieldLock.ts#L83-L91`). Form.js does this for its own locks (`#L2164-L2166` upstream), but it decides before the wrapper runs, so it cannot see the rules. A custom component that ignores `readonly` still cannot write a value.

## What can be locked

`isLockable` (`src/formjs/runtime/lock.ts#L29-L31`) skips the palette groups `presentation` and `container`, unless the type is keyed. A group is a container (upstream `#L3153-L3157`), so a disabled rule on a group locks nothing. The Disabled evaluator still keeps a state for it (it keeps one for every key or id), and the inspector shows that state as "disabled". The fields inside are not touched: put the rule on each field. A dynamic list is a container too (`#L4594-L4599`), but `isLockable` names it: its **Add new** button reads the `readonly` and `disabled` props (`#L7728-L7731` upstream).

The source wrapped only the lockable types (`src/formjs/extention/FieldLock/FieldLock.ts#L70-L81`). The Field Guide wraps every type, because the wrapper also hides fields.

## Hidden by a rule

Form.js evaluates `conditional.hide` itself, but only with the form data (`#L2152-L2155` upstream). The Hide evaluator uses the full Form Logics context, so a rule may read a record key such as `record_status`. When it says hidden, the wrapper renders a hidden marker instead of the field (`src/formjs/runtime/FieldLock.ts#L77-L80`). It stays inside this form. The source set `style.display = "none"` on an element it found with `document.querySelector` (`src/formjs/extention/FeelRuntimeEvaluator/HideEvaluator.js#L135-L182`), which could match a field in another form on the same page.

The wrapper redraws a field on four events: `disabled`, `readonly`, `required` and `hidden` `.states.changed` (`src/formjs/runtime/FieldLock.ts#L31`, `#L68-L74`). The source listened to the first two (`src/formjs/extention/FieldLock/FieldLock.ts#L4`). The click guard for locked checkboxes, radios and file inputs is in lesson 34.

## What to remember

- FieldLock wraps every field type with `formFields.register`, so it must be the last viewer module.
- A read-only form wins; otherwise lock = static OR rule. A rule adds a lock, never removes one.
- Groups are not locked, dynamic lists are; a hide rule draws a hidden marker in this form only.

## Next

[41 · Required at runtime and validation](/book/41-required-at-runtime-and-validation): the one rule that does not go through FieldLock.
