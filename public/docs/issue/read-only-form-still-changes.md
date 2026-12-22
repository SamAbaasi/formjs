---
id: issue/read-only-form-still-changes
title: "A read-only form still changes its values"
kind: issue
status: verified-against-source
order: 18
area: Lock & visibility
symptom: "A completed step opened with readOnly shows another value than the one submitted, a computed field recalculates, or a custom select is blank."
seen: "4 commits in one project over 13 months (3 fixes and 1 styling revert)"
summary: "properties.readOnly only changes what form-js passes to fields; your own evaluators and custom controls keep running on the old data. Check the form's readOnly property before you write data, and make read-only controls still show the labels of their value."
keywords: [readOnly, read-only form, properties.readOnly, completed step, history view, binding, latest value, recompute, recalculate, "form is read-only", setProperty, read-only dropdown blank, evaluator]
sources:
  - type: community
    ref: "form-js CHANGELOG 1.0.0, Breaking Changes: with the readOnly property, fields render as read-only, no longer as disabled (bpmn-io/form-js)"
    url: "https://github.com/bpmn-io/form-js/blob/develop/packages/form-js/CHANGELOG.md"
  - type: history
    ref: "Project history: 4 commits, 2025-10 to 2026-11"
    note: "a latest-value binding recomputed on a completed step and showed a later step's value; read-only dropdowns rendered empty; rules now return early when the form is read-only and avoid DOM changes there; one of the four commits only reverted read-only styling"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L1444-L1458, #L2243-L2244 (a read-only form makes every field readonly, never disabled)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L9904-L9910 (submit throws form is read-only when properties.readOnly or properties.disabled is set)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10055-L10060, #L10151-L10157 (setProperty goes through _setState, which fires changed)"
  - type: source
    ref: "src/formjs/runtime/bindingEvaluators.ts#L91-L93, #L130-L132 (Binding and Latest Binding write nothing on a read-only form) (Field Guide)"
  - type: source
    ref: "src/formjs/runtime/RecordAutoFillEvaluator.ts#L131-L133 (no lookups and no writes on a read-only form) (Field Guide)"
  - type: source
    ref: "src/formjs/runtime/lock.ts#L23-L26 (a read-only form wins over every other lock) (Field Guide)"
related: [reference/evaluator-latest-binding, lesson/34-disabled-vs-read-only, issue/disabled-readonly-no-effect, issue/changed-setstate-loop]
---

# A read-only form still changes its values

## What you see

- A step that was completed last week is opened read-only, to show what was submitted. A computed field shows a different value now.
- A field filled from history shows a value from a later step.
- A custom select is blank in the read-only view, although the data has its value.

## Why it happens

`properties.readOnly` is a rendering switch. In form-js 2.3.0 (and in 1.21.2):

- every field gets `readonly: true` from `useReadonly`, and `disabled` is forced to `false`;
- `onChange` becomes a no-op for every field;
- `submit()` throws `form is read-only` (also when `properties.disabled` is set).

One thing is new in 2.3.0: a signal button (`action: 'signal'`) still works on a read-only form and fires `signal`, without validation. Submit does not.

Nothing in that list stops **your** code. A binding evaluator that listens to `changed` still runs on import, still reads the live context (today's date, the latest history, the current host data) and still writes with `_setState`. `setProperty('readOnly', true)` itself goes through `_setState`, so it fires `changed` and starts your rules once more.

In one production project, a latest-value binding recomputed on completed steps and showed a later step's value. Read-only dropdowns rendered empty: the custom control had its own read-only code path, and it did not show the stored value. Three fixes over thirteen months added early returns to the rules, kept rules from changing the DOM in read-only mode, and made the dropdown show its value there.

## The fix

Check the form state before any write, in one place:

```js
class MyBinding {
  constructor(eventBus, form) {
    this.form = form;
    eventBus.on('changed', 100, () => this.evaluateAll());
  }
  evaluateAll() {
    const { properties = {} } = this.form._getState();
    if (properties.readOnly) return;            // a read-only form shows what was submitted
    // … compute and write only the keys that differ
  }
}
MyBinding.$inject = ['eventBus', 'form'];
```

Then check your custom controls in read-only mode. They should render the value, load the labels they need, and change nothing. A rule that only reads, such as "hide if", may keep running. A rule that writes data must not.

## How to check

Create the form with `properties: { readOnly: true }`, import a submitted record's data, wait a moment, and compare `form._getState().data` with the data you imported: they are equal. We ran this on 2.3.0: a rule without the check changed the data of the read-only form, and the class above did not.

## In this site

Every evaluator that writes data checks first: Binding, Latest Binding and the record auto-fill all return early on a read-only form, so a binding such as `=now()` cannot change a completed step. FieldLock gives a read-only form priority over every other lock. See [Latest Binding](/docs/reference/evaluator-latest-binding).
