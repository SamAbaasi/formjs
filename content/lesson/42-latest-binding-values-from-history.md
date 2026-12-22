---
id: lesson/42-latest-binding-values-from-history
title: "Latest Binding: values from history"
kind: lesson
status: verified-against-source
order: 42
part: 6
minutes: 10
summary: "Latest Binding is Binding with memory: a field name that is empty in this step resolves to the newest non-empty value in the record history. It never clears a field, keeps what the user types until a live key changes, and does nothing on a read-only form."
keywords: [Latest Binding, latestBindingExpression, LatestBindingEvaluator, record history, record.variables.set, latestOf, isSet, live key, action, dirty tracking, never clears, read-only step, value writer, RecordHistory, mock history]
sources:
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/LatestBindingEvaluator.js#L87-L198"
    note: "evaluateAll: read-only guard, mode key, never clear, keep user edits"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/LatestBindingEvaluator.js#L40-L69"
    note: "five listeners, each with its own timer (10 to 80 ms)"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/LatestBindingEvaluator.js#L235-L280"
    note: "FEEL first; JavaScript with new Function when FEEL throws or returns undefined"
  - type: source
    ref: "src/utils/latestBinding.ts#L41-L42"
    note: "host helper next to src/formjs: one hard-coded live key"
  - type: source
    ref: "src/utils/latestBinding.ts#L184-L243"
    note: "host helper: the context overlay and the helpers latestOf and isSet"
  - type: source
    ref: "src/utils/latestBinding.ts#L245-L269"
    note: "host helper: empty Latest Binding fields are left out of the submit"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L141-L147"
    note: "Binding skips a field that has a Latest Binding"
  - type: source
    ref: "src/formjs/runtime/bindingEvaluators.ts#L101-L177 (Field Guide)"
    note: "LatestBindingEvaluator: read-only guard, live keys, never clear, user edits"
  - type: source
    ref: "src/formjs/runtime/latestBinding.ts#L25-L119 (Field Guide)"
    note: "live keys, names in the expression, newest history value, latestOf and isSet, the context"
  - type: source
    ref: "src/formjs/runtime/recordHistory.ts#L32-L107 (Field Guide)"
    note: "the mock record history and the events it fires on form.init"
  - type: source
    ref: "src/formjs/runtime/FormLogicsRuntime.ts#L26-L68 (Field Guide)"
    note: "Latest Binding is the first value writer of every run"
  - type: sample
    ref: "src/samples/lessons/42-latest-binding.form.json (Field Guide lesson sample)"
related: [reference/evaluator-latest-binding, reference/evaluator-binding, reference/evaluator-show-latest-value, reference/feel-context, reference/events, reference/schema-keys, lesson/36-binding-computed-values, lesson/27-building-the-context, lesson/43-persistent-and-show-latest-value]
lab:
  type: studio
  sample: 42-latest-binding
  mode: extended
  select: resolution
steps:
  - title: "An empty field with a past"
    text: '*Resolution* is empty in this step. The record history (a mock in the Field Guide) has an earlier answer for `resolution`: "Restarted the print spooler.", written in the step *Fix*.'
  - title: "Add a Latest binding"
    text: 'In **Form Logics**, type `resolution` in **Latest binding**. It is FEEL only, so there is no switch.'
    check: { kind: schema, field: resolution, path: latestBindingExpression, present: true }
  - title: "The history fills the field"
    text: 'In the preview, *Resolution* now reads "Restarted the print spooler.". The name `resolution` is empty in the form, so it resolved to the newest value in the history.'
    check: { kind: data, field: resolution, equals: "Restarted the print spooler." }
  - title: "Type over it"
    text: 'Select the text in *Resolution* and type `Cleared the print queue.` over it. Your text stays: the name `resolution` now has a form value, so the rule gives your own text back. (Delete everything first and the history value returns at once: an empty field is filled again.)'
    check: { kind: data, field: resolution, equals: "Cleared the print queue." }
  - title: "Ask the history directly"
    text: 'Replace the Latest binding with `latestOf("resolution")`. It gives the history value even when the form has one. Your text still stays: the evaluator sees that you edited the field and keeps the edit.'
    check: { kind: schema, field: resolution, path: latestBindingExpression, equals: '=latestOf("resolution")' }
  - title: "Change the live key"
    text: 'Choose **Reopen the record**. `action` is a live key: when it changes, the rule wins again and replaces your edit with the history value.'
    check: { kind: data, field: resolution, equals: "Restarted the print spooler." }
---

# Latest Binding: values from history

A workflow shows many forms for one record, one per step. A later step often needs an answer that an earlier step gave. Its own form starts empty, so a plain Binding sees `null`. Latest Binding reads the record history instead. This lesson shows how a name finds its value, and the three rules that make the field safe to edit.

## What you will do

- Bind an empty field to its own name and watch the history fill it.
- Type over the value, ask the history with `latestOf`, then change a live key.
- Learn what never happens: a clear, and a run on a read-only form.

## Binding with memory

| | Binding (`feelExpression`, lesson 36) | Latest Binding (`latestBindingExpression`) |
|---|---|---|
| a name in the expression | the form value, or `null` | the form value if it is not empty, else the newest history value, else `null` |
| result `null` or `""` | clears the field | **never clears**; an empty field takes the newest history value of the names |
| the user types | replaced on the next run | **kept**, until a live key changes |
| read-only form | does nothing | does nothing |
| both on one field | skipped | **owns the field** |

The Field Guide keeps the source rules (`src/formjs/extention/FeelRuntimeEvaluator/LatestBindingEvaluator.js#L87-L198`; `src/formjs/runtime/bindingEvaluators.ts#L101-L177`). Binding skips a field with a Latest Binding (`BindingEvaluator.js#L141-L147`; Field Guide `bindingEvaluators.ts#L80`).

## How a name finds its value

The context for one expression is built in layers (`src/formjs/runtime/latestBinding.ts#L104-L119`, the same order as the source helper `src/utils/latestBinding.ts#L184-L212`):

1. the normal Form Logics context (lesson 27), then the raw form data over it. So here FEEL sees form values as the form stores them, for example a date as text, as in the source;
2. every name in the expression whose form value is empty gets the **newest** non-empty value from the history, by time (`latestBinding.ts#L58-L68`). Names are found with a regular expression, after string literals, FEEL words and helper names are removed (`#L36-L42`);
3. the **live keys** always come from the form, never from history. The default is `action` (`#L25`);
4. two helpers, last, so no field can shadow them (`#L81-L97`).

| Helper | Gives |
|---|---|
| `latestOf("resolution")` | the last non-empty value in the history, even when the form has one |
| `latestOf("work_status", ["fixed", "verified"])` | the last time it was one of these values |
| `isSet("resolution")` | `true` when the form's own value is not empty |

```feel
if isSet("resolution") then resolution else latestOf("resolution")
```

`isSet` exists because FEEL says `"" != null` is `true`, so a plain null test lets an empty text through.

The history arrives on the event bus. The host fires `record.variables.set` with a list of variables (`name`, `history: [{ value, time, step_id }]`, or `latest_value` and `last_updated`). In the Field Guide a mock `RecordHistory` service fires it on `form.init` (`src/formjs/runtime/recordHistory.ts#L67-L107`). Its data is a small neutral record (`#L32-L52`).

## The three safety rules

**Never clear.** An empty result writes nothing. If the field is empty too, it takes the newest history value of the names the expression uses (`bindingEvaluators.ts#L153-L163`). So a field bound with Latest Binding is never emptied by the rule. That is also why deleting your text in the lab brings the history value back.

**Keep the user's edit.** The evaluator remembers the last value it wrote. When the field holds something else, and is not empty, the user changed it, and the rule leaves it alone (`#L166-L168`). One thing overrides that: a change of a live key. In the lab, `action` changes from nothing to *Reopen*, so the computed value is written again (`#L139-L141`).

That is why the lab switches to `latestOf("resolution")` first. With the plain name, the rule reads the field's own form value as soon as it is not empty, so its result is your text, and a live key change writes nothing new. A Latest Binding that reads its own field fills a gap; one that uses `latestOf` or other fields can take the value back.

**Never on a read-only form.** A completed step is shown read-only. Running the rule there would answer with today's history, not the history of that step, and rewrite what the user submitted back then. So the evaluator returns at once (`#L130-L132`; source `#L90-L97`, with a comment that explains it).

## Where it runs

Latest Binding is the first **value writer** of every Form Logics run, before Binding and record auto-fill (`src/formjs/runtime/FormLogicsRuntime.ts#L26`, `#L57`). The boolean rules of the same run see its result. The source started it from five listeners, each with its own timer between 10 and 80 ms (`LatestBindingEvaluator.js#L40-L69`).

## What changed from the source

- **FEEL only.** The source tried JavaScript with `new Function` when FEEL threw **or returned `undefined`** (`LatestBindingEvaluator.js#L251-L280`). In the Field Guide a failed rule writes nothing (lesson 31).
- **Live keys are a setting.** The source hard-coded one mode field of its domain (`src/utils/latestBinding.ts#L41-L42`; `LatestBindingEvaluator.js#L113-L115`). Here `liveKeys` is a list on the service, `['action']` by default.
- **Every container.** The source walked groups only (`LatestBindingEvaluator.js#L72-L81`); the Field Guide walks every nested `components` list.
- **Submit is the host's job.** The source host left empty Latest Binding fields out of the submitted data, so the workflow engine kept the previous value (`src/utils/latestBinding.ts#L245-L269`). The Field Guide has no host; keep this in mind when you embed it.

## What to remember

- In `latestBindingExpression`, a name that is empty in the form resolves to the newest history value; `latestOf` and `isSet` give you control.
- It never clears a field, and it keeps a user's edit until a live key such as `action` changes.
- It does nothing on a read-only form, so a completed step keeps the value it submitted.

## Next

[43 · Persistent and Show latest value](/book/43-persistent-and-show-latest-value): two rules that only send a signal to the host.
