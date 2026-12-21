---
id: reference/field-lock
title: FieldLock
kind: reference
group: "Runtime evaluators"
group_order: 0
status: verified-against-source
summary: FieldLock re-registers every editable field type with a wrapper that merges form read-only, the field's own flags and the Disabled/Readonly rule states into the real readonly/disabled props, and guards checkbox, radio and file inputs.
keywords: [FieldLock, resolveFieldLock, readonly, disabled, lock, formFields, wrapper, DOM guard, load order]
sources:
  - type: source
    ref: "src/formjs/extention/FieldLock/FieldLock.ts#L1-L144"
  - type: source
    ref: "src/formjs/extention/FieldLock/FieldLock.test.ts#L1-L22"
  - type: source
    ref: "src/formjs/index.ts#L56-L74"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L246-L248"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/ReadonlyEvaluator.js#L136-L138"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer 1.21.2 dist/index.es.js#L2076-L2080 (form read-only beats field disabled)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer 1.21.2 dist/index.es.js#L1293-L1306 (useReadonly)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer 1.21.2 dist/index.es.js#L6540-L6549 (FormFields.register overwrites a type)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer 1.21.2 dist/index.es.js#L9772-L9788 (config.renderer.container)"
  - type: decision
    ref: "Field Guide blueprint §10 (fx, FEEL & evaluators) — FieldLock (kept exactly)"
related: [reference/evaluator-disabled, reference/evaluator-readonly, reference/modules-and-di, reference/events, reference/fx-toggle-pattern, reference/schema-keys]
---

# FieldLock

FieldLock is the one place where a field's lock is decided. The Disabled and Readonly evaluators only compute states; FieldLock turns them into the `readonly` and `disabled` props that the field components render. It runs in the viewer only.

Source identifiers that carry a domain word are renamed in this doc set (to neutral "record" names; the original is in the source ref path). FieldLock has none, so every name below is the original.

## At a glance

| Item | Value | Ref |
|---|---|---|
| File | `extention/FieldLock/FieldLock.ts` (144 lines) | `src/formjs/extention/FieldLock/FieldLock.ts#L1-L144` |
| Module | `{ __init__: ['fieldLock'], fieldLock: ['type', FieldLock] }` | `src/formjs/extention/FieldLock/FieldLock.ts#L141-L144` |
| Injects | `formFields`, `form`, `eventBus`, `disabledEvaluator`, `readonlyEvaluator`, `config.renderer` | `src/formjs/extention/FieldLock/FieldLock.ts#L53-L60` |
| Listens to | `disabled.states.changed`, `readonly.states.changed` | `src/formjs/extention/FieldLock/FieldLock.ts#L4` |
| Loaded | Last in `CustomForm`'s `additionalModules`; not loaded in `CustomFormEditor` | `src/formjs/index.ts#L56-L74`, `src/formjs/index.ts#L189-L220` |
| Tests | `resolveFieldLock` truth table (3 cases) | `src/formjs/extention/FieldLock/FieldLock.test.ts#L4-L22` |

## The rule: `resolveFieldLock`

`resolveFieldLock({ formReadonly, readonly, disabled, ruleReadonly, ruleDisabled })` is a pure function. `src/formjs/extention/FieldLock/FieldLock.ts#L35-L44`

| Input | Output | Ref |
|---|---|---|
| `formReadonly` is truthy | `{ readonly: true, disabled: false }` | `src/formjs/extention/FieldLock/FieldLock.ts#L36-L38` |
| otherwise | `readonly = !!(readonly \|\| ruleReadonly)`, `disabled = !!(disabled \|\| ruleDisabled)` | `src/formjs/extention/FieldLock/FieldLock.ts#L40-L43` |

What this means:

1. **Rule 1.** When the whole form is read-only, every field is read-only and none is disabled, whatever the rules say. This copies form-js, where `disabled = !properties.readOnly && (…)`. `src/formjs/extention/FieldLock/FieldLock.ts#L33-L38`; upstream `@bpmn-io/form-js-viewer dist/index.es.js#L2079-L2080`
2. **Rule 2.** Otherwise a lock is the static flag OR the rule. `src/formjs/extention/FieldLock/FieldLock.ts#L40-L43`
3. A rule can **add** a lock. It can never **remove** a static one: `ruleReadonly: false` with `readonly: true` stays read-only. `src/formjs/extention/FieldLock/FieldLock.ts#L41-L42`
4. The static flags come from the props form-js already passes. For `readonly`, form-js has already evaluated a FEEL `readonly: "=…"` string itself (`useReadonly`), so a legacy expression in the static key counts on this side too. `src/formjs/extention/FieldLock/FieldLock.ts#L108-L109`; upstream `@bpmn-io/form-js-viewer dist/index.es.js#L1293-L1306`

The three test cases: no reason gives an open field; a flag or a rule locks; a readonly form is never "disabled", even with `ruleDisabled: true`. `src/formjs/extention/FieldLock/FieldLock.test.ts#L5-L21`

## Which field types are wrapped

In its constructor FieldLock walks the private registry `formFields._formFields` and re-registers each lockable type with a wrapper. `src/formjs/extention/FieldLock/FieldLock.ts#L70-L74`

A type is lockable when `type === 'dynamiclist' || config.keyed || !['presentation', 'container'].includes(config.group ?? '')`. `src/formjs/extention/FieldLock/FieldLock.ts#L7`, `src/formjs/extention/FieldLock/FieldLock.ts#L79-L81`

Applied to the form-js 1.21.2 built-ins plus the extension's types (derived from the rule and each type's `config`):

| Wrapped | Why | Not wrapped |
|---|---|---|
| `textfield`, `textarea`, `number`, `datetime`, `expression`, `filepicker`, `checkbox`, `checklist`, `radio`, `select`, `taglist` | keyed | `text`, `image`, `html`, `documentPreview`, `spacer`, `separator` (presentation, not keyed) |
| `dropdown`, `fileupload`, `newImageView`, `table` (the extension's `table` is keyed, group `selection`) | keyed | `group`, `iframe` (container, not keyed) |
| `dynamiclist` | named explicitly | |
| `button` (group `action`), `default` (the form root, group `null`) | group is not presentation/container | |

Refs: extension `table` config `src/formjs/fieldTypes/table/render/TableFieldRenderer.js#L612-L616`; dropdown `src/formjs/fieldTypes/dropdown/render/DropdownFieldRenderer.js#L551-L555`; attachment `src/formjs/fieldTypes/attachment/render/FileUploadFieldRenderer.js#L184-L190`; image list `src/formjs/fieldTypes/ImageViewField/render/ImageViewFieldRenderer.js#L220-L226`. The grid type spreads the built-in file picker config, so it is keyed too. `src/formjs/fieldTypes/gridField/render/Gridfield.js#L741-L742`

`formFields.register(type, …)` simply overwrites the entry for that type, which is why re-registering works. Upstream `@bpmn-io/form-js-viewer dist/index.es.js#L6547-L6549`

## The wrapper: `_withLock`

`_withLock(Component)` returns a Preact component `LockedField`. `src/formjs/extention/FieldLock/FieldLock.ts#L90-L118`

1. It uses `field.key || field.id` as the identifier. Groups and buttons have no key, so they use their id. `src/formjs/extention/FieldLock/FieldLock.ts#L92`
2. It holds a `useState` value only to force a redraw. `src/formjs/extention/FieldLock/FieldLock.ts#L93`
3. In `useEffect` it subscribes to both lock events and redraws with `JSON.stringify` of the current rule states. It unsubscribes on unmount. `src/formjs/extention/FieldLock/FieldLock.ts#L95-L102`
4. It reads the rules from the evaluators: `disabledEvaluator.isFieldDisabled(id)` and `readonlyEvaluator.isFieldReadonly(id)`. `src/formjs/extention/FieldLock/FieldLock.ts#L83-L88`; `src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L246-L248`; `src/formjs/extention/FeelRuntimeEvaluator/ReadonlyEvaluator.js#L136-L138`
5. It renders the original component with `{...props, ...resolveFieldLock({ formReadonly: form._getState().properties?.readOnly, readonly: props.readonly, disabled: props.disabled, ...rules })}`. `src/formjs/extention/FieldLock/FieldLock.ts#L104-L112`
6. It copies `LockedField.config = Component.config`, so the palette, the editor and FieldLock's own type check still see the original config. `src/formjs/extention/FieldLock/FieldLock.ts#L115`

Note (derived from upstream): form-js's own `FormField` wrapper replaces `onChange` with a no-op only for its own `disabled || readonly`. A lock that comes only from a rule therefore relies on the component honouring the `readonly`/`disabled` props, plus the DOM guard below. Upstream `@bpmn-io/form-js-viewer dist/index.es.js#L2157-L2167`

## Why it must load last

- FieldLock reads the registry once, in its constructor. A field type registered after that is not wrapped. `src/formjs/extention/FieldLock/FieldLock.ts#L50`, `src/formjs/extention/FieldLock/FieldLock.ts#L70-L74`
- `CustomForm` puts it after the built-in field modules, the evaluator modules and any `options.additionalModules`. `src/formjs/index.ts#L56-L74`
- didi runs each module's `__init__` in module order, so the last module's constructor runs after every field has registered. Upstream `didi 11 dist/index.js#L458-L470` (see `reference/modules-and-di`).

## The DOM guard: `_guardContainer`

Browsers ignore `readonly` on checkboxes, radios and file inputs. A click, Space or an arrow key still changes them, and a file label still opens the picker. `src/formjs/extention/FieldLock/FieldLock.ts#L120-L125`

- FieldLock adds capture-phase `click` and `change` listeners on the form container. `src/formjs/extention/FieldLock/FieldLock.ts#L136-L137`
- If the target matches `input:is([type="checkbox"], [type="radio"], [type="file"])` and sits inside `.fjs-form-field:is(.fjs-readonly, .fjs-disabled)`, it calls `preventDefault()` and `stopPropagation()`. `src/formjs/extention/FieldLock/FieldLock.ts#L9-L10`, `src/formjs/extention/FieldLock/FieldLock.ts#L127-L134`
- The container is `config.renderer.container`, the element form-js creates for this form, so the guard is scoped to one form (unlike the `document` lookups of Hide, Required and Persistent). `src/formjs/extention/FieldLock/FieldLock.ts#L59`, `src/formjs/extention/FieldLock/FieldLock.ts#L76`; upstream `@bpmn-io/form-js-viewer dist/index.es.js#L9779-L9788`

## What FieldLock does not do

- It does not hide fields and does not touch `required`. Those stay with their own evaluators. `src/formjs/extention/FieldLock/FieldLock.ts#L4`
- It does not change what is submitted. Dropping disabled fields at submit is done by host pages, outside `src/formjs`. `src/pages/CreateTicket/components/StartProcessForm/index.tsx#L85-L185`
- A lock is UI state, not a permission check. The server must validate. (Decision: blueprint §6 S3.)

## In the Field Guide rebuild (decision)

- FieldLock is **kept exactly**: rule 1, rule 2, "a rule adds a lock, never removes one", the checkbox/radio/file guard, and "load last". (Blueprint §10.)
- The "Why is this field locked?" inspector shows the same five inputs that `resolveFieldLock` takes. (Blueprint §5 Flow E, §6 S3.)
