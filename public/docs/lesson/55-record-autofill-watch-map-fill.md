---
id: lesson/55-record-autofill-watch-map-fill
title: "Record AutoFill: watch, map, fill"
kind: lesson
status: article-differs-source-wins
order: 55
part: 8
tracks: [data]
minutes: 12
summary: "Record AutoFill copies a value from a record into a field. Current record fills an empty field once from the record the form belongs to. Another record watches a field that holds a record id: when the id changes, the dependent fields are cleared, the record is looked up, and the mapped field of that record is written. The source watched every key on every change and never ran Current record; the Field Guide keeps the watch-clear-fetch-fill order."
keywords: [record auto-fill, recordAutoFill, current_record, another_record, currentRecordFieldName, recordFieldKey, fieldName, condition, populateOptions, watch map, dependent fields, clear first, lookup, findRecord, RecordHistory, record.context.set, recordAutoFill.done, isBusy, read-only form, Form Logics group]
sources:
  - type: article
    ref: "A20 Async AutoFill With Caching"
    note: "source wins (blueprint §8): the changed handler passes every data key; current_record never runs; the cache holds resolved values, not promises"
  - type: source
    ref: "src/formjs/runtime/RecordAutoFillEvaluator.ts#L43-L50 (Field Guide)"
    note: "the schema key recordAutoFill and its parts"
  - type: source
    ref: "src/formjs/runtime/RecordAutoFillEvaluator.ts#L131-L176 (Field Guide)"
    note: "evaluateAll: no lookups on a read-only form; current_record fills an empty field once; another_record clears on a new id, checks the condition, starts a lookup"
  - type: source
    ref: "src/formjs/runtime/RecordAutoFillEvaluator.ts#L178-L199 (Field Guide)"
    note: "fetchAndFill: cached lookup, the picker check after the wait, options or value, recordAutoFill.done"
  - type: source
    ref: "src/formjs/runtime/RecordAutoFillEvaluator.ts#L54-L81 (Field Guide)"
    note: "formatForField: the record value in the shape of the target field"
  - type: source
    ref: "src/formjs/runtime/recordHistory.ts#L33-L52, #L95-L102 (Field Guide)"
    note: "the mock records: the current record REC-1001 and one other, REC-0999; findRecord"
  - type: source
    ref: "src/formjs/editor/entries.ts#L98-L151 (Field Guide)"
    note: "the panel: Record auto-fill, Auto-fill only if, Record field, Record picked in field, Field of that record, Use the value as options"
  - type: source
    ref: "src/formjs/editor/fxProperties.ts#L148-L157 (Field Guide)"
    note: "changing the behaviour drops the settings of the other behaviour"
  - type: source
    ref: "src/formjs/runtime/FormLogicsRuntime.ts#L46-L62 (Field Guide)"
    note: "record auto-fill is a value writer: the first step of each scheduler round"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L33-L62"
    note: "the source: watch map 50 ms after form.init; every key of the data passed as changed; rebuild only on an editor event"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L118-L149"
    note: "only another-record fields enter the watch map"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L162-L176, #L181-L250"
    note: "clear the dependents with _setState, look them all up, write once; the guard is released 100 ms later"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L386-L412"
    note: "the condition is checked per field before the lookup"
  - type: sample
    ref: "src/samples/lessons/55-record-autofill.form.json (Field Guide lesson sample)"
related: [article/20-async-autofill-caching, reference/autofill, reference/evaluator-record-autofill, issue/read-only-form-still-changes, lesson/42-latest-binding-values-from-history, lesson/56-cache-cancel-and-stale-responses, lesson/69-api-autofill-from-host-hook-to-module]
lab:
  type: studio
  sample: 55-record-autofill
  select: related_status
steps:
  - title: "A field that filled itself"
    text: '*This record* shows "Printer offline on floor 2". It has **Current record** with the record field `record_title`: on load, an empty field is filled once from the record the form belongs to.'
  - title: "Map a second field"
    text: '*Status of that record* is selected. In **Form Logics**, set **Record auto-fill** to **Another record**, **Record picked in field** to *Related record*, and type `record_status` in **Field of that record**.'
    check: { kind: schema, field: related_status, path: recordAutoFill, equals: { behavior: another_record, recordFieldKey: related_record, fieldName: record_status } }
  - title: "Pick a record"
    text: 'In the Preview, type `REC-0999` into *Related record*. Both mapped fields fill from that record: its resolution, and its status, **Closed** (the select stores `closed`).'
    check: { kind: data, field: related_status, equals: "closed" }
  - title: "Pick a record that does not exist"
    text: 'Change it to `REC-1000`. Both fields are cleared first; the mock history has no such record, so nothing comes back.'
    check: { kind: data, field: related_resolution, equals: null }
  - title: "Back to the first record"
    text: 'Change it back to `REC-0999`. The values come back; this time the lookup is answered from the cache.'
    check: { kind: data, field: related_resolution, equals: "Replaced the toner." }
---

# Record AutoFill: watch, map, fill

A form often belongs to a record (a request, a case), and some answers are already in it, or in a record the user points to. Record AutoFill copies them in. This lesson configures it in the Properties Panel and follows one value from the record id to the field.

## What you will do

- See a field filled from the current record on load.
- Map a field to another record, picked by id in the form.
- Change the id, and watch the dependents clear and fill again.

## The schema

```json
"recordAutoFill": {
  "behavior": "another_record",
  "recordFieldKey": "related_record",
  "fieldName": "record_status",
  "condition": "=record.record_status = \"open\""
}
```

| Part | Panel entry | Meaning |
|---|---|---|
| `behavior` | Record auto-fill | `current_record` or `another_record` |
| `currentRecordFieldName` | Record field | current record: which field to copy (a name, or FEEL that gives one) |
| `recordFieldKey` | Record picked in field | another record: the form field that holds the record id |
| `fieldName` | Field of that record | another record: which field of that record to copy |
| `condition` | Auto-fill only if | FEEL; fill only when it is true |
| `populateOptions` | Use the value as options | for selects, radios, checklists and tag lists: the value becomes the options |

The entries are in the **Form Logics** group (`src/formjs/editor/entries.ts#L98-L151`). Changing the behaviour drops the settings of the other one (`src/formjs/editor/fxProperties.ts#L148-L157`).

## Watch, clear, fetch, fill

The evaluator is a **value writer** of the Form Logics scheduler: after every change it runs in the first step of each round, with Latest Binding and Binding (`src/formjs/runtime/FormLogicsRuntime.ts#L46-L62`). Its sync part (`src/formjs/runtime/RecordAutoFillEvaluator.ts#L131-L176`):

1. **Watch.** For each field with `another_record`, read the id in its picker field and compare it with the id it saw last time.
2. **Clear.** A different id: clear the field first. Its old value belonged to the old record. You saw this in step 4. Clearing writes `null`, or `''` for a text field: a Form.js text field given `null` (run on 2.3.0) keeps showing its old text (the data is right, the screen is not), while a select and a text area show `null` as empty.
3. **Check.** No id, no field name, or a condition that is not true: stop here, and look again after the next change.
4. **Fetch.** Start the lookup once per id and field name, so a mapping finished after the id was typed still fills; the answer is cached per id (step 5).

The async part writes when the answer comes (`#L178-L199`). It first checks that the picker **still** holds the same id: the user may have typed another while the lookup ran. Then it reads the field of that record and turns it into the shape of the target (`formatForField`, `#L54-L81`): a number for a number field, a list for a checklist, a string for a select. With `populateOptions`, it writes the field's options instead of its value. Last, it fires `recordAutoFill.done`.

**Current record** is simpler: if the field is empty, copy the record's field once, and never overwrite what the user typed (`#L140-L150`). A read-only form shows a finished step, so neither behaviour runs there: no lookups, no writes (`#L133`; see [A read-only form still changes its values](/issues/read-only-form-still-changes)).

The records come from a mock service with the current record `REC-1001` and one other, `REC-0999` (`src/formjs/runtime/recordHistory.ts#L33-L52`). In a real app, `findRecord` would call the host's API (`#L95-L102`).

## The source

The original evaluator had the same idea and a different engine:

- **The watch map** was built once, 50 ms after `form.init`, from the schema of that moment. It was rebuilt only on `propertiesPanel.updated`, an editor event the viewer never sees (`src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L33-L62`).
- **Only another-record fields** entered the map (`#L118-L149`). `current_record` had code, but the code was never reached.
- **Every change looked like a change of every key.** The `changed` listener passed `Object.keys(event.data)`, the whole form, as "changed keys" (`#L42-L54`). While a picker held an id, its dependents were looked up and written again on every change, so a user's edit of a filled field did not survive the next change (`#L192-L241`).
- **Clear, then wait for all.** A new id cleared the dependents with its own `_setState`, looked them all up with `Promise.all`, and wrote once (`#L162-L176`, `#L181-L250`). The condition was checked per field before its lookup (`#L386-L412`).
- **A guard that drops changes.** `_evaluating` stayed set until 100 ms after the lookups finished. A change in that window was ignored, so a record picked while a lookup ran did not fill (`#L244-L249`).

Article 20 says the handler passes the keys that changed and that `current_record` fills on load; both are not so in the source. Lesson 56 looks at its cache.

## What to remember

- Current record fills an empty field once; Another record watches a picker field and maps one field of the picked record.
- Order matters: watch the id, clear the dependents, check, fetch, and check the id again before you write.
- Format the value for the target field, and do nothing on a read-only form.

## Next

[56 · Cache, cancel and stale responses](/book/56-cache-cancel-and-stale-responses): what happens when answers are slow, repeated or late.
