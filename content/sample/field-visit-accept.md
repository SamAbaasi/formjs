---
id: sample/field-visit-accept
title: "Field visit · Accept assignment"
kind: sample
status: verified-against-source
summary: "A technician accepts or declines a dispatched job; decline reasons are shown and required only on \"no\", and a comment is required when \"other\" is among them. Teaches the hide + required pair and the list trap."
keywords: ["sample", "field visit", "hide", "requiredExpression", "checklist", "list contains", "hide + required pair"]
sources:
  - type: sample
    ref: "field-visit-accept"
  - type: decision
    ref: "Field Guide blueprint §11 (Real samples)"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L1-L396"
  - type: upstream
    ref: "@bpmn-io/feelin 6.1.1 (the engine inside form-js-viewer 1.21.2): scenario tables run when this doc was generated"
related: [reference/feel-examples, reference/feel-traps, reference/evaluator-hide, reference/evaluator-required]
---

# Field visit · Accept assignment

A radio asks whether the technician accepts the assignment. Declining shows a checklist of reasons; choosing "other" among them shows a free-text comment. Each conditional field has a hide rule and a matching required rule.

- **Origin:** Rebuilt from a production form with every company, product and person name replaced.
- **Form id:** `FV_Accept_Assignment` · schemaVersion 19 · 5 components
- **Open it:** Studio, `/studio?sample=field-visit-accept` · JSON in the site source, `src/samples/field-visit-accept.form.json`
- **FEEL examples from this form:** E08, E09 in `reference/feel-examples`

## Fields

| Key | Type | Label |
|---|---|---|
| `accept_assignment` | `radio` | Do you accept this assignment? |
| `decline_reasons` | `checklist` | Why are you declining? |
| `decline_comment` | `textarea` | Please describe the reason |

## Every logic rule

| Field | Property | Value | Runs in |
|---|---|---|---|
| `accept_assignment` (radio) | `validate.required` | `true` | stock Form.js |
| `decline_reasons` (checklist) | `conditional.hide` | `=accept_assignment != "no"` | stock Form.js (and the source's Hide evaluator) |
| `decline_reasons` (checklist) | `validate.required` | `true` | stock Form.js |
| `decline_reasons` (checklist) | `requiredExpression` | `=accept_assignment = "no"` | extension: Required evaluator |
| `decline_comment` (textarea) | `conditional.hide` | `=decline_reasons = null or not(list contains(decline_reasons, "other"))` | stock Form.js (and the source's Hide evaluator) |
| `decline_comment` (textarea) | `validate.required` | `true` | stock Form.js |
| `decline_comment` (textarea) | `requiredExpression` | `=decline_reasons != null and list contains(decline_reasons, "other")` | extension: Required evaluator |
| `Field_summary` (text) | `text` | `{{#if accept_assignment = "yes"}}Thanks — the job is now yours.{{/if}}` | stock Form.js text template |

## What the rules do

Each cell is the raw result of the rule for that data, run on the FEEL engine inside Form.js. For `hide`, `true` means hidden; for `required` / `readonly`, `true` means on; `persistent` `true` means the value is submitted even when hidden.

| Data | decline_reasons · hide | decline_reasons · required | decline_comment · hide | decline_comment · required |
|---|---|---|---|---|
| `{"accept_assignment":null}` | `true` | `false` | `true` | `false` |
| `{"accept_assignment":"yes"}` | `true` | `false` | `true` | `false` |
| `{"accept_assignment":"no","decline_reasons":["busy"]}` | `false` | `true` | `true` | `false` |
| `{"accept_assignment":"no","decline_reasons":["busy","other"]}` | `false` | `true` | `false` | `true` |

## Notes

- Stock Form.js does not validate hidden fields, so `conditional.hide` plus `validate.required` already gives "required only when visible". The `requiredExpression` rules show the same logic for hosts that ship the Required extension.
- The fields keep both `validate.required: true` and a `requiredExpression`. In the source the expression wins when it is not empty, and the panel switch would normally clear one of the two keys (see `reference/fx-toggle-pattern`).
- The comment rule uses `list contains(decline_reasons, "other")`. Comparing the list with `= ["other"]` is true only when "other" is the only reason (see `reference/feel-traps`, trap 2).
- The summary text uses a stock template: `{{#if accept_assignment = "yes"}}…{{/if}}`.
