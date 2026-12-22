---
id: lesson/35-hide-native-vs-custom-rule
title: "Hide: native condition vs custom rule"
kind: lesson
status: verified-against-source
order: 35
part: 5
tracks: [fx]
minutes: 12
summary: "Hide if is one schema key, conditional.hide, read by two engines: Form.js with the form data, and the Form Logics Hide evaluator with the full context. Either can hide a field, neither can show it again, and the two kinds of hiding treat the field's value differently."
keywords: [hide, Hide if, conditional.hide, HideEvaluator, native condition, custom rule, compare, Standard, Extended, record_status, negative logic, hidden value, submit data, required when hidden, fl-rule-hidden, Condition group]
sources:
  - type: article
    ref: "A8 Five evaluators, one pattern"
    note: "matches the source on hide: the source set style.display on elements found with document.querySelector; the Field Guide changed this"
  - type: article
    ref: "A19 One Form Logics group"
    note: "the source has nine contributors to the group; Hide if is one of them"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/HideEvaluator.js#L95-L183"
    note: "the source: evaluate conditional.hide, then style.display on page-wide lookups"
  - type: source
    ref: "src/formjs/extention/HideIfEntry/HideIfEntry.js#L41-L77"
  - type: source
    ref: "src/formjs/runtime/ruleEvaluators.ts#L44-L63 (Field Guide)"
    note: "HideEvaluator: the same key, the full Form Logics context, no DOM writes"
  - type: source
    ref: "src/formjs/runtime/FieldLock.ts#L76-L80 (Field Guide)"
    note: "a field hidden by the rule renders only a hidden marker"
  - type: source
    ref: "src/formjs/runtime/ruleEvaluators.ts#L140-L146 (Field Guide)"
    note: "a field hidden by the rule is not required"
  - type: source
    ref: "src/formjs/editor/FormLogicsPropertiesProvider.ts#L22-L25 (Field Guide)"
    note: "Form Logics replaces the upstream Condition group; its Hide if writes the same key"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L2245"
    note: "conditional.hide is a unary test on the Form.js context"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L2316"
    note: "a field hidden by Form.js is not rendered"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L1401-L1415"
    note: "values of fields hidden by Form.js are removed from the data"
  - type: upstream
    ref: "@bpmn-io/form-js-editor@2.3.0 dist/index.es.js#L13032-L13087"
    note: "the upstream Hide if entry (Condition group)"
  - type: sample
    ref: "src/samples/lessons/35-hide-native-vs-custom-rule.form.json (Field Guide lesson sample)"
  - type: decision
    ref: "Field Guide blueprint §10 (hide: no DOM writes, scoped to the form)"
related: [article/08-five-evaluators-one-pattern, article/19-form-logics-group, reference/evaluator-hide, reference/feel-context, reference/schema-keys, lesson/27-building-the-context, lesson/30-what-formjs-does-natively-with-feel, lesson/34-disabled-vs-read-only, lesson/36-binding-computed-values]
lab:
  type: compare
  sample: 35-hide-native-vs-custom-rule
  select: closure_summary
steps:
  - title: "Same key, two answers"
    text: '*Closure summary* has `conditional.hide: "=record_status = \"open\""`. **Standard** shows it: Form.js has no `record_status`, so the test is `null = "open"`, which is `false`. **Extended** hides it: the mock record is open.'
  - title: "A rule both engines agree on"
    text: 'Choose **Yes** for "Is a follow-up needed?". *Follow-up owner* has `follow_up != "yes"`. It reads a form field, so both sides now show it.'
    check: { kind: state, field: follow_up_owner, property: hidden, equals: false }
  - title: "Compare the submitted data"
    text: 'Submit both sides with the follow-up answer back on **No**. Neither side sends `follow_up_owner`: Form.js hid it. The Extended side still sends `closure_summary`: only the rule hid it, and Form.js still counts the field.'
---

# Hide: native condition vs custom rule

Hide if is the one Form Logics rule that Form.js also runs itself. Both use the same schema key, `conditional.hide`. In Extended mode they both run, each with its own context. This lesson shows when they agree, when they do not, and what each kind of hiding does to the field's value.

## What you will do

- Open a form side by side: Standard (Form.js only) and Extended (with Form Logics).
- Find a rule the two engines read differently.
- Compare what each side submits.

## One key, two engines

```json
{ "key": "closure_summary", "conditional": { "hide": "=record_status = \"open\"" } }
```

| | Form.js | Form Logics Hide evaluator |
|---|---|---|
| reads | `conditional.hide` (viewer `#L2245`) | the same key (`src/formjs/runtime/ruleEvaluators.ts#L56-L63`) |
| context | form data only (lesson 27) | host keys, `record`, typed values, `now()` |
| when hidden | not rendered (`#L2316`) | FieldLock renders a hidden marker (`src/formjs/runtime/FieldLock.ts#L76-L80`) |
| value | left out of the FEEL context and the submit | **kept** in both |
| validation | none | none for Required; other checks still run |

A field is hidden when **either** engine says so. Neither can show a field the other hides. So the Form Logics rule can only add hiding.

In the editor, Form Logics removes the upstream Condition group and puts its own **Hide if** in the Form Logics group (`src/formjs/editor/FormLogicsPropertiesProvider.ts#L22-L25`). It writes the same key, so a schema made with it still works in plain Form.js, as far as the form data allows.

## Where they differ

A rule that only reads form fields gives the same answer in both engines. A rule that reads a name only Form Logics knows does not. In Form.js an unknown name is `null`:

| Rule | Standard (`record_status` is `null`) | Extended (record is open) |
|---|---|---|
| `record_status = "open"` | `false`, shown | `true`, hidden |
| `record_status != "closed"` | `true`, **hidden** | `true`, hidden |

The second row is the trap of negative logic (lesson 29): with an unknown name, `!=` is `true`, so plain Form.js hides the field for good. Prefer rules that leave the field visible when the name is missing (an `=` test does), and check every hide rule in the compare lab.

## What hiding does to the value

When **Form.js** hides a field, the field has no instance. Its value leaves the FEEL context, the validation and the submitted data (viewer `#L1401-L1415`; lesson 30). One exception, run on 2.3.0: if the form was opened with a value for that field, other rules and texts read that first value while the field is hidden. The submit still leaves it out.

When **only the rule** hides a field, Form.js still renders its field wrapper, so the field still counts:

- its value stays in the data and **is submitted**;
- Required is dropped: the Required evaluator does not require a field that a rule hides (`src/formjs/runtime/ruleEvaluators.ts#L140-L146`);
- other checks, such as a minimum length, still run on the value.

If a value must not leave the form while hidden, make sure Form.js can hide it too: base the rule on form fields, or copy the host value into a field first (lesson 36).

## What changed from the source

The source evaluator found the field with `document.querySelector` and set `style.display = 'none'` on it (`src/formjs/extention/FeelRuntimeEvaluator/HideEvaluator.js#L135-L183`). Those lookups searched the whole page, so with two forms on one page a rule could hide a field of the other form. The Field Guide writes nothing to the DOM: FieldLock renders a marker inside this form, and one CSS rule hides its column (`src/formjs/formLogics.css`).

## What to remember

- Hide if is one key, `conditional.hide`, run by Form.js with the form data and by Form Logics with the full context; either can hide, neither can un-hide.
- With a name Form.js does not know, `=` gives "shown" and `!=` gives "hidden": test hide rules in both modes.
- Hidden by Form.js means gone from data and validation; hidden only by the rule means not required, but still submitted.

## Next

[36 · Binding: computed values](/book/36-binding-computed-values): write a value into a field with FEEL.
