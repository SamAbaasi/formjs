---
id: lesson/51-date-and-time-rules-in-feel
title: "Date & time rules in FEEL"
kind: lesson
status: article-differs-source-wins
order: 51
part: 7
minutes: 12
summary: "A date or time field can carry validation_rules: FEEL expressions that must not give false, each with a message. The field's own value is `value`; the rule sees the whole Form Logics context. A rule is checked with Form.js's own validator when its field changes, and again by the scheduler when another field changes. Empty, hidden and statically disabled fields are skipped, and a rule that gives null passes."
keywords: [validation_rules, date rule, time rule, datetime, FEEL, value, now(), today(), date(), time, cross-field, Validation rules group, Must be true, Error message, null passes, first failing rule, scoped re-evaluation, changed event, field filter, propertiesPanel.updated]
sources:
  - type: article
    ref: "A17 Replacing a built-in field type (DateTime)"
    note: "the stored formats and the link to the date/time validation pair"
  - type: article
    ref: "A22 Scoped re-evaluation"
    note: "source wins (blueprint §8): the gate on `changed` never filters, there is no Set of date keys, and propertiesPanel.updated never fires in the viewer"
  - type: source
    ref: "src/formjs/editor/validationRules.ts#L48-L76 (Field Guide)"
    note: "the two entries of a rule: Must be true (FEEL, with `value` offered) and Error message"
  - type: source
    ref: "src/formjs/editor/validationRules.ts#L79-L109 (Field Guide)"
    note: "the Validation rules list for date and time fields; Add writes =value <= now()"
  - type: source
    ref: "src/formjs/runtime/DateTimeValidationEvaluator.ts#L54-L57, #L81-L99 (Field Guide)"
    note: "the check: empty, disabled and hidden fields skipped; full context plus value; now() is the time of day for a time field; only false or a FEEL error fails; first failing rule wins"
  - type: source
    ref: "src/formjs/runtime/DateTimeValidationEvaluator.ts#L105-L126 (Field Guide)"
    note: "re-checks when another field changed"
  - type: source
    ref: "src/formjs/feel/temporal.ts#L37-L51 (Field Guide)"
    note: "date and time strings become FEEL dates and times"
  - type: source
    ref: "src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L69-L84"
    note: "the source's gate reads event.field, which `changed` never has, so every change re-evaluates"
  - type: source
    ref: "src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L86-L95"
    note: "a propertiesPanel.updated listener in the viewer, where that event never fires"
  - type: source
    ref: "src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L167-L195"
    note: "the source rules: empty skipped, a leading = required, result === false fails, a thrown error fails, first failing rule wins"
  - type: source
    ref: "src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L281-L340"
    note: "the source's rule context: only the date and time fields, no helpers from the provider, and an own date() that keeps the time"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10151-L10157"
    note: "_setState emits changed with the whole state, no field"
  - type: sample
    ref: "src/samples/lessons/51-datetime-rules.form.json (Field Guide lesson sample)"
related: [article/17-replacing-datetime, article/22-scoped-re-evaluation, reference/validation, reference/feel-context, issue/feel-context-types, lesson/28-types-numbers-ids-null-dates, lesson/50-the-merge-errors-pattern, lesson/52-grid-cell-validation]
lab:
  type: studio
  sample: 51-datetime-rules
  select: visit_day
steps:
  - title: "A rule that is already there"
    text: '*Ends at* has one rule: `=value > start_time`, with its own message. *Visit day* is selected and has none yet.'
  - title: "Add a rule"
    text: 'In the Properties Panel, open **Validation rules** and click **+** to add one. It starts as `value <= now()`.'
    check: { kind: schema, field: visit_day, path: validation_rules.0.expression, present: true }
  - title: "Write the rule"
    text: 'Open the new rule. In **Must be true**, replace the text with `value >= planned_day`. In **Error message**, type `Not before the planned day.`'
    check: { kind: schema, field: visit_day, path: validation_rules.0.expression, equals: "=value >= planned_day" }
  - title: "Break it"
    text: 'In the Preview, set *Visit day* to 13 March 2026, one day before the planned day. The message shows at once.'
    check: { kind: data, field: visit_day, equals: "2026-03-13" }
  - title: "Submit"
    text: 'Click **Submit**. The same message blocks the submit: the rule rides along with Form.js''s own validator.'
    check: { kind: submitErrors, includes: visit_day }
  - title: "Move the planned day"
    text: 'Set *Planned day* to 12 March 2026. The message under *Visit day* goes away, though you did not touch that field.'
    check: { kind: data, field: planned_day, equals: "2026-03-12" }
---

# Date & time rules in FEEL

"The end must be after the start", "not before the planned day", "not in the future": Form.js has no key for rules like these. The date and time field of the Field Guide has one, `validation_rules`, kept from the original project. This lesson writes a rule in the Properties Panel and watches when it runs.

## What you will do

- Add a rule to a date field and give it a message.
- Break it, submit, and fix it from another field.
- Learn which results fail a rule and which pass.

## The schema

```json
{
  "type": "datetime", "key": "end_time", "subtype": "time",
  "validation_rules": [
    { "expression": "=value > start_time", "message": "The end must be after the start." }
  ]
}
```

The **Validation rules** list appears for date and time fields, right after Form Logics. **+** adds `{ expression: "=value <= now()", message: "" }`; each rule has **Must be true** (FEEL) and **Error message** (`src/formjs/editor/validationRules.ts#L48-L109`). Each add, edit and delete is one undo step.

## How a rule is checked

`check()` runs for one field and its new value (`src/formjs/runtime/DateTimeValidationEvaluator.ts#L81-L99`):

1. No rules, an **empty** value, the static **Disabled** switch, or a field **hidden** by a Form Logics rule: nothing to check. "Must be filled" is the job of Required. A rule without its leading `=` is skipped.
2. The context is the same one every Form Logics rule sees (all fields, the record keys, `now()`, `today()`), plus `value`, the field's own value. In a time-only field, `now()` is the time of day.
3. The rules run in order. The first one that gives **`false`**, or that cannot be evaluated, fails the field with its message. Without a message you get `Rule 1 failed: …`.

So only `false` fails. `true` passes, and so does **`null`**. If *Starts at* is empty, `value > start_time` is `null` and *Ends at* passes. That is usually what you want: an empty start is Required's problem. If it is not, say so in the rule: `=start_time != null and value > start_time`.

## The types

Date and time strings become FEEL dates and times before the rule runs (`src/formjs/feel/temporal.ts#L37-L51`): `"2026-03-14"` is a date, `"08:00:00"` a time, `"2026-03-14 10:00:00"` a date and time. Compare like with like: a date with a date, a time with a time. A date compared with plain text is a FEEL error, so the rule fails with its message. Lesson 28 and [A FEEL rule returns null or false although the data looks right](/issues/feel-context-types) have the details.

## When a rule runs

| What changed | Who checks the rule | Source |
|---|---|---|
| the field itself (change, first blur, submit) | Form.js's validator, decorated (lesson 50) | `DateTimeValidationEvaluator.ts#L72-L77` |
| another field | the Form Logics scheduler, after the other rules | `DateTimeValidationEvaluator.ts#L105-L126` |

The second row is step 6 of the lab: *Planned day* changed, the scheduler checked *Visit day*'s rule again and cleared its message. It only writes the error map when a message changed.

## The source, and what article 22 gets wrong

The original evaluator ran on every `changed` event, 10 ms later. Article 22 says a gate let it run only when a date or time field changed:

```js
const { field } = event;
if (!field || this._isDateTimeField(field.id)) setTimeout(() => this.evaluateAll(), 10);
```

`changed` carries the whole form state and never a `field` (upstream `@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L10151-L10157`), so `!field` is always true and every change re-evaluated every rule (`src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L69-L84`). There is no `Set` of date keys, and the listener for `propertiesPanel.updated` never fires, because that is an editor event (`#L86-L95`). Only the "skip `_setState` when nothing changed" part works as described.

Two more source details differ from the Field Guide. Its rules saw only the date fields, so `=value > today() or priority = "low"` could not read `priority`. And it defined its own `date()` that kept the time, so `date(start) < date(end)` compared times too (`#L281-L340`). Here `date()` is FEEL's own and drops the time; compare the values directly instead.

## What to remember

- `validation_rules: [{ expression, message }]`; `value` is the field's own value, and the rest of the context is the usual one.
- Only `false` (or a broken rule) fails; `null` passes, and empty, hidden or statically disabled fields are not checked.
- The field's own changes go through Form.js's validator; changes of other fields are re-checked by the scheduler.

## Next

[52 · Grid cell validation](/book/52-grid-cell-validation): rules for every cell of a table.
