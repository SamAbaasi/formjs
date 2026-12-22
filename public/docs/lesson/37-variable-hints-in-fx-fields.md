---
id: lesson/37-variable-hints-in-fx-fields
title: "Variable hints in fx fields"
kind: lesson
status: verified-against-source
order: 37
part: 5
tracks: [fx]
minutes: 10
summary: "While you type in an fx box, a list suggests names. Form.js builds it from the form's keys and from the names its own expressions read, typos included; Form Logics adds the record keys and helpers its rules can read. In the source, the rule boxes got only the record keys and the Binding boxes only the form's names."
keywords: [variable hints, autocomplete, completion, useVariables, getSchemaVariables, feelVariableNames, useFeelVariables, FeelEntry, FeelToggleSwitchEntry, variables prop, feel-editor, record keys, record_status, typo, dynamic list, path, debounce]
sources:
  - type: source
    ref: "src/formjs/editor/entries.ts#L44-L47 (Field Guide)"
    note: "useFeelVariables: Form.js' useVariables() plus feelVariableNames()"
  - type: source
    ref: "src/formjs/editor/entries.ts#L55-L94 (Field Guide)"
    note: "the fx entries and the FEEL-only entries pass the same list as `variables`"
  - type: source
    ref: "src/formjs/feel/context.ts#L19-L36 (Field Guide)"
    note: "RECORD_KEYS, their aliases and the now() / today() helpers"
  - type: source
    ref: "src/formjs/feel/context.ts#L178-L181 (Field Guide)"
    note: "feelVariableNames: the schema's names, the record keys, record, record_info, now, today"
  - type: source
    ref: "src/formjs/extention/feelContextVariables.js#L3-L17"
    note: "the source list: the names a `variables` service returns, plus the host keys"
  - type: source
    ref: "src/formjs/extention/DisabledEntry/DisabledEntry.js#L34-L40"
    note: "the rule entries asked for a `variables` service (Readonly, Required, Persistent, Show latest value and Hide if did the same)"
  - type: source
    ref: "src/formjs/extention/HideIfEntry/HideIfEntry.js#L32-L39"
  - type: source
    ref: "src/formjs/extention/BindingEntry/BindingEntry.js#L36-L37"
    note: "Binding (and Latest Binding, LatestBindingEntry.js#L38) used useVariables() only"
  - type: source
    ref: "src/formjs/extention/FeelContextProvider.js#L3-L18"
    note: "the host keys the source added to the hints"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L6766-L6767"
    note: "EXPRESSION_PROPERTIES and TEMPLATE_PROPERTIES: the Form.js keys whose names are collected"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L6803-L6875"
    note: "getSchemaVariables: keyed fields, valuesKey, names read by expressions; a pathed list gives only its path"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L6279-L6283"
    note: "useVariables() in the Properties Panel"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L823-L833"
    note: "the editor's useService in 1.21.2: its default context returns nothing"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L9799-L9806"
    note: "in 1.21.2 the Properties Panel is rendered in a root of its own, outside the editor's context"
  - type: upstream
    ref: "@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L2790-L2795"
    note: "a new `variables` list is passed to the open FEEL editor"
  - type: upstream
    ref: "@bpmn-io/feel-editor@2.8.1 dist/index.es.js#L1113-L1119"
    note: "autocompletion over the variables and the FEEL built-ins"
  - type: test
    ref: "tests/e2e/walkthroughs-b.spec.ts (Field Guide): lesson 37"
    note: "every list in this lesson was read from the real Properties Panel"
  - type: sample
    ref: "src/samples/lessons/37-variable-hints.form.json (Field Guide lesson sample)"
related: [reference/fx-toggle-pattern, reference/feel-context, reference/properties-panel-providers, reference/feel-traps, lesson/27-building-the-context, lesson/32-fx-toggle-static-or-expression, lesson/33-required-static-to-fx, lesson/36-binding-computed-values, lesson/38-anatomy-of-an-evaluator]
lab:
  type: studio
  sample: 37-variable-hints
  mode: extended
  select: approver_note
steps:
  - title: "Ask for a hint"
    text: 'Approver note is selected. In **Form Logics → Read only**, click **fx** and delete `false`. Type `st`: a list opens with FEEL functions and the field `status`. Pick `status` (arrow keys and Enter, or a click), then finish the rule: `status = "closed"`.'
    check: { kind: schema, field: approver_note, path: readonlyExpression, equals: '=status = "closed"' }
  - title: "A name that is not a field"
    text: 'Add ` or record_status = "closed"` at the end. While you type `record_`, the list shows the record keys: `record_info`, `record_number`, `record_status`… Form Logics adds them, because its rules can read them.'
    check: { kind: schema, field: approver_note, path: readonlyExpression, equals: '=status = "closed" or record_status = "closed"' }
  - title: "Make a typo on purpose"
    text: 'Pick *Resolution details* in the field picker. In **Hide if**, type `staus = "open"` (with the typo).'
    check: { kind: schema, field: resolution, path: conditional.hide, equals: '=staus = "open"' }
  - title: "The typo is now a hint"
    text: 'In **Required**, click **fx**, delete `false` and type `sta`. The list offers `staus` next to `status`: Form.js collects every name its own keys read. Pick `status` and finish: `status = "closed"`.'
    check: { kind: schema, field: resolution, path: requiredExpression, equals: '=status = "closed"' }
  - title: "Fix the typo"
    text: 'Change **Hide if** to `status = "open"`. Type `sta` in any fx box: `staus` is gone. In the preview, *Resolution details* is hidden while Status is Open.'
    check: { kind: schema, field: resolution, path: conditional.hide, equals: '=status = "open"' }
  - title: "Rows of a list"
    text: 'Type `visit` in an fx box. The list offers `visits`, the path of the *Site visits* list, but not `visit_note`, the key inside its rows.'
---

# Variable hints in fx fields

When you click **fx** and start typing, the Properties Panel suggests names. The list looks like a list of your fields, but it is not quite that. This lesson shows where each name comes from, which names are missing, and how a typo gets in.

## What you will do

- Write two rules with the help of the hint list.
- See the record keys that only Form Logics offers.
- Put a typo into the list, then take it out again.

## The list is a prop

Every FEEL box in the panel is a small FEEL editor (`@bpmn-io/feel-editor`). It completes two kinds of words: the FEEL built-in functions, and the names it gets in its `variables` prop (`@bpmn-io/feel-editor@2.8.1 dist/index.es.js#L1113-L1119`). Type `st` and you see both: `starts with(string, match)` next to your field `status`.

So the question is what each entry passes as `variables`. A box only suggests what its entry gives it.

## What Form.js puts in the list

Form.js' own boxes call `useVariables()`, which reads the editor's schema with `getSchemaVariables()` (upstream `@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L6279-L6283`; `@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L6803-L6875`). It collects:

- the key of every keyed field (only the part before the first dot);
- the `valuesKey` of option fields;
- **every name that a Form.js expression reads**: `conditional.hide`, `readonly`, `label`, `text`, `expression` and the other keys in `EXPRESSION_PROPERTIES` (`#L6766`).

The last point is how a typo becomes a hint. Form.js cannot tell a field it does not know from a typo: `staus` in a Hide if rule is "a variable the form reads", so it is offered in every box from then on.

Two more gaps follow from the same code:

- **Form Logics keys are not read.** `requiredExpression`, `disabledExpression` and the others are not in `EXPRESSION_PROPERTIES`. A name you use only there never shows up.
- **A dynamic list gives only its path.** For a list with a `path`, the walk stops at the path: you get `visits`, not `visit_note` (`#L6853-L6866`). Outside the list, a rule reads the whole list, for example `count(visits) > 0`.

## What Form Logics adds

The Field Guide passes one list to every Form Logics box (`src/formjs/editor/entries.ts#L44-L47`):

```ts
export function useFeelVariables() {
  const names = useVariables() || [];
  return useMemo(() => feelVariableNames(names).map((name) => ({ name })), [names.join('|')]);
}
```

`feelVariableNames()` adds the record keys, `record`, `record_info`, `now` and `today` (`src/formjs/feel/context.ts#L178-L181`). These are names the Form Logics context really has (lesson 27). Form.js' own boxes, such as the **Field label** fx, do not get them, and that is right: Form.js evaluates a label with the form data only, so `record_status` would be null there.

When the schema changes, the entry builds a new list and the panel hands it to the open editor (`@bpmn-io/properties-panel@3.62.0 dist/index.esm.js#L2790-L2795`). That is why the typo appears, and goes away, without a reload.

## What the source did

The source had two kinds of entries with two different lists:

- The rule entries (Disabled, Read only, Required, Persistent, Show latest value, Hide if) called `useService('variables')` and added the host keys (`src/formjs/extention/DisabledEntry/DisabledEntry.js#L34-L40`; `src/formjs/extention/feelContextVariables.js#L3-L17`). Form.js registers no `variables` service. In 1.21.2, the version the source uses, `useService` reads a context the panel is not rendered in, so it returned nothing (`@bpmn-io/form-js-editor@1.21.2 dist/index.es.js#L823-L833`, `#L9799-L9806`). These boxes suggested **only the host keys**, never a field. In 2.3.0 the same call throws `No provider for "variables"!`, so an old extension that does this breaks on the upgrade. Call `useVariables()` instead.
- Binding and Latest Binding called `useVariables()` (`src/formjs/extention/BindingEntry/BindingEntry.js#L36-L37`). They suggested **only the form's names**, never a host key.

The Field Guide gives every Form Logics box the same list: the form's names and the record keys.

## Hints are only hints

- The list closes when the panel saves your text, a moment after you stop typing. Type another letter to open it again.
- Nothing stops you from typing a name that is not in the list. FEEL reads an unknown name as `null` (lesson 26), and the panel does not warn you. The [FEEL playground](/feel) does: its linter flags a name that is not a field or a known key.

## What to remember

- The hint list is the `variables` prop of each FEEL box, plus the FEEL built-ins.
- Form.js lists keys and every name its own expressions read, typos included; it skips Form Logics keys and the keys inside a dynamic list.
- Form Logics boxes add the record keys and helpers; in the source, rule boxes had only those and Binding boxes had none of them.

## Next

[38 · Anatomy of an evaluator](/book/38-anatomy-of-an-evaluator): what runs these rules when the form is filled in.
