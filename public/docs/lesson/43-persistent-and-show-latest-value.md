---
id: lesson/43-persistent-and-show-latest-value
title: "Persistent and Show latest value"
kind: lesson
status: article-differs-source-wins
order: 43
part: 6
minutes: 10
summary: "Persistent and Show latest value change nothing on screen: each evaluator only computes a state and fires an event. The host reads Persistent when it builds the submitted data (a hidden field's value is kept), and Show latest value when it pre-fills a field from the record history. Form.js itself drops a hidden field from submit()."
keywords: [persistent, persistentExpression, PersistentEvaluator, isFieldPersistent, persistent.states.changed, showLatestValue, showLatestValueExpression, ShowLatestValueEvaluator, isFieldShowingLatestValue, showLatestValue.states.changed, signal, host, hidden field, submit data, _getSubmitData, pre-fill, latest_value, record history, Runtime state]
sources:
  - type: article
    ref: "A8 Five evaluators, one pattern"
    note: "source wins (blueprint §8): the article says Persistent keeps values across resets or re-opens; in the source the host keeps the values of hidden fields at submit. Show latest value is not in the article"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/PersistentEvaluator.js#L94-L138"
    note: "key or id, expression before the static flag, persistent.states.changed when a state changed"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/PersistentEvaluator.js#L158-L173"
    note: "the DOM marks .fjs-persistent and data-persistent"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/PersistentEvaluator.js#L208-L262"
    note: "FEEL first; JavaScript with new Function when FEEL throws or gives null"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/ShowLatestValueEvaluator.js#L92-L135"
    note: "keyed fields only; showLatestValue.states.changed"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/ShowLatestValueEvaluator.js#L155-L170"
    note: "the DOM marks .fjs-show-latest-value"
  - type: source
    ref: "Host app of the production project (outside src/formjs): the start form's submit filter"
    note: "reads the form state, drops disabled fields and hidden fields that are not persistent, also by group"
  - type: source
    ref: "Host app of the production project (outside src/formjs): the workflow step's state collection"
    note: "when a key newly shows the latest value, copies the record variable's latest_value into the data; empty values are skipped"
  - type: source
    ref: "src/formjs/runtime/ruleEvaluators.ts#L65-L92 (Field Guide)"
    note: "PersistentEvaluator and ShowLatestValueEvaluator: states only, no DOM"
  - type: source
    ref: "src/formjs/runtime/BooleanRuleEvaluator.ts#L81-L115 (Field Guide)"
    note: "expression wins over the static flag, an error is false, the event fires only on a change"
  - type: source
    ref: "src/formjs/editor/fxProperties.ts#L42-L45 (Field Guide)"
    note: "the two fx entries; Persistent also on group and dynamiclist"
  - type: source
    ref: "src/formjs/explain.ts#L105-L109 (Field Guide)"
    note: "the Studio's Runtime state tab: kept at submit / not kept"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L2245-L2259"
    note: "a hidden field syncs its instance with hidden: true"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9511-L9545"
    note: "syncInstance: a hidden field has no instance"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10176-L10196"
    note: "_getSubmitData: only keyed instances, minus static disabled"
  - type: sample
    ref: "src/samples/lessons/43-persistent-show-latest.form.json (Field Guide lesson sample)"
related: [article/08-five-evaluators-one-pattern, reference/evaluator-persistent, reference/evaluator-show-latest-value, reference/evaluator-hide, reference/evaluator-latest-binding, reference/fx-toggle-pattern, reference/events, lesson/35-hide-native-vs-custom-rule, lesson/42-latest-binding-values-from-history, lesson/44-conditional-options-priority-vs-merge]
lab:
  type: studio
  sample: 43-persistent-show-latest
  mode: extended
  select: visit_type
steps:
  - title: "Pick the field that can hide"
    text: 'Pick *Site access notes* in the field picker. It has a note already, and `conditional.hide: "=visit_type != \"onsite\""`.'
    check: { kind: selected, field: site_notes }
  - title: "Switch Persistent on"
    text: 'In **Form Logics**, turn on **Persistent**. The preview does not change: Persistent shows nothing.'
    check: { kind: schema, field: site_notes, path: persistent, equals: true }
  - title: "Hide the field"
    text: 'In the preview, set **Visit type** to *Remote*. *Site access notes* is hidden.'
    check: { kind: state, field: site_notes, property: hidden, equals: true }
  - title: "Where the value is now"
    text: 'The note is still in the form data, but Form.js will not submit it. To see both, click **Open in Studio** at the end of the lesson. The **Runtime state** tab says *kept at submit*. Press **Submit**, then open **Output**: the live values have `site_notes`, `form.submit()` does not. Only a host that reads the state keeps the value.'
  - title: "Switch Show latest value on"
    text: 'Pick *Minutes spent* and turn on **Show latest value**. The field stays empty, although the history has `minutes_spent` = 25: the Field Guide has no host that copies it. Compare Latest Binding (lesson 42), which computes the value itself.'
    check: { kind: schema, field: minutes_spent, path: showLatestValue, equals: true }
---

# Persistent and Show latest value

Most Form Logics rules change the form: they lock, require, hide or fill a field. Two rules change nothing at all. Persistent and Show latest value only compute a yes or no for each field. Something else, the **host** app that embeds the form, reads that answer and acts on it. This lesson shows both and what the host has to do.

## What you will do

- Mark a field as persistent, then hide it.
- See where its value goes, and where it does not.
- Mark a field to show the latest value, and see why nothing happens.

## Two signals

| | Persistent | Show latest value |
|---|---|---|
| schema | `persistent: true` or `persistentExpression` | `showLatestValue: true` or `showLatestValueExpression` |
| applies to | input fields, and groups and dynamic lists (key or id) | keyed input fields only |
| event when a state changes | `persistent.states.changed` | `showLatestValue.states.changed` |
| read it with | `isFieldPersistent(id)` | `isFieldShowingLatestValue(key)` |
| what the host does | keeps the value of a hidden field when it submits | fills the field from the record history |

Both are fx properties: a switch, or a FEEL rule after a click on **fx** (lesson 32). A rule wins over the switch, and a failed rule counts as off (`src/formjs/runtime/BooleanRuleEvaluator.ts#L81-L90`). The event fires only when some state changed (`#L108-L113`). In the source nothing listened to either event: the host asked the services when it needed the answer.

The Field Guide keeps the states and nothing else (`src/formjs/runtime/ruleEvaluators.ts#L65-L92`). No file applies them; only the Studio's **Runtime state** tab shows Persistent, as *kept at submit* or *not kept* (`src/formjs/explain.ts#L105-L109`).

## Why Persistent exists

Form.js has two places for a value. The form **data** keeps every value. `form.submit()` builds a new object from the field **instances**, and a field that Form.js hides has no instance (upstream `@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L2245-L2259`, `#L9511-L9545`, `#L10176-L10196`). So in the lab the note is still in the data, but it is not submitted.

Sometimes that is wrong. A workflow may hide a section in this step but must not lose what an earlier step put there. The source host therefore did not use `form.submit()` data. It read the form state and filtered it itself, with the evaluators' answers:

- a disabled field, or a field in a disabled group: dropped;
- a hidden field, or a field in a hidden group: dropped, **unless it is persistent** (the group, or the field);
- everything else: kept.

A host filter of the same shape, for the Field Guide services (top-level fields only; the source also walked groups):

```js
function dataToSubmit(form) {
  const data = form._getState().data; // private: the form data, hidden values included
  const off = form.get('disabledEvaluator');
  const hide = form.get('hideEvaluator');
  const keep = form.get('persistentEvaluator');
  return Object.fromEntries(Object.entries(data).filter(([key]) =>
    !off.isFieldDisabled(key) && (!hide.isFieldHidden(key) || keep.isFieldPersistent(key))));
}
```

`hideEvaluator` reads the same `conditional.hide` key as Form.js, but with the full Form Logics context (lesson 35). Where the two could disagree, test the rule in both modes.

## Show latest value

Show latest value is a request to the host: "when this field turns on, copy in the last value the record has for it". The source host collected the keys whose state was true. When a key **became** true, it looked up the record variable with the same name and wrote its `latest_value` into the form data with `_setState`. Empty values were skipped.

So the copy happens once, in the host, and only by name. Latest Binding (lesson 42) is the module version of the same need: it runs on every change, inside the form, and can compute the value from several names. If you write a new form, prefer Latest Binding; read Show latest value when you work with forms that already use it.

## What changed from the source and the article

- **No DOM marks.** The source evaluators added `.fjs-persistent` and `data-persistent`, or `.fjs-show-latest-value`, to elements found by a page-wide lookup (`src/formjs/extention/FeelRuntimeEvaluator/PersistentEvaluator.js#L158-L173`; `ShowLatestValueEvaluator.js#L155-L170`). The Field Guide writes nothing to the DOM; ask the service.
- **FEEL only.** The source ran the text again as JavaScript when FEEL threw or gave `null` (`PersistentEvaluator.js#L219-L231`, `#L245-L262`).
- **The meaning.** Article 8 says Persistent keeps a value "across form resets or re-opens". In the source, the host used it for one thing: keep a hidden field's value in the submitted data. Show latest value is not in the article.

## What to remember

- Persistent and Show latest value only compute a state and fire an event; the host reads them.
- Form.js leaves a hidden field out of `submit()`; a host that wants to keep it must build the data from the form state, with `isFieldPersistent()`.
- Show latest value asks the host to copy a field's last value once; Latest Binding computes it inside the form.

## Next

[44 · Conditional options: priority vs merge](/book/44-conditional-options-priority-vs-merge): rules that pick which options a field offers.
