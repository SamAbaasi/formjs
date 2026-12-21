---
id: sample/starter-service-request
title: "Starter · Service request"
kind: sample
status: verified-against-source
summary: "The small synthetic form used in the first lessons and the Studio: a required-when-critical text area and a read-only-when-closed note, both as fx rules."
keywords: ["sample", "starter", "service request", "requiredExpression", "readonlyExpression", "fx", "Studio"]
sources:
  - type: sample
    ref: "starter-service-request"
  - type: decision
    ref: "Field Guide blueprint §11 (Real samples)"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L1-L396"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/ReadonlyEvaluator.js#L1-L149"
  - type: upstream
    ref: "@bpmn-io/feelin 6.1.1 (the engine inside form-js-viewer 1.21.2): scenario tables run when this doc was generated"
related: [reference/evaluator-required, reference/evaluator-readonly, reference/field-lock, reference/fx-toggle-pattern, guide/curriculum]
---

# Starter · Service request

A service request with a type, a priority and a status. Two fields have fx rules: the resolution is required only when the priority is critical, and the approver note becomes read-only once the request is closed. It is the form behind Flow B ("Turn a static property into fx") and the Studio mock-up.

- **Origin:** Synthetic: written for the Field Guide, not taken from a production form.
- **Form id:** `starter_service_request` · schemaVersion 18 · 7 components
- **Open it:** Studio, `/studio?sample=starter-service-request` · JSON in the site source, `src/samples/starter-service-request.form.json`

## Fields

| Key | Type | Label |
|---|---|---|
| `request_type` | `select` | Request type |
| `priority` | `radio` | Priority |
| `status` | `select` | Status |
| `resolution` | `textarea` | Resolution details |
| `f_approval` | `group` | Approval |
| `approver_note` | `textfield` | Approver note (in "Approval") |
| `minutes_spent` | `number` | Minutes spent |

## Every logic rule

| Field | Property | Value | Runs in |
|---|---|---|---|
| `resolution` (textarea) | `requiredExpression` | `=priority = "critical"` | extension: Required evaluator |
| `approver_note` (textfield, in "Approval") | `readonlyExpression` | `=status = "closed"` | extension: Readonly evaluator + FieldLock |
| `minutes_spent` (number) | `validate.min` | `0` | stock Form.js |

## What the rules do

Each cell is the raw result of the rule for that data, run on the FEEL engine inside Form.js. For `hide`, `true` means hidden; for `required` / `readonly`, `true` means on; `persistent` `true` means the value is submitted even when hidden.

| Data | resolution · required | approver_note · readonly |
|---|---|---|
| `{"priority":"critical","status":"open"}` | `true` | `false` |
| `{"priority":"low","status":"open"}` | `false` | `false` |
| `{"priority":"low","status":"closed"}` | `false` | `true` |

## Notes

- Both rules use the extension's expression keys (`requiredExpression`, `readonlyExpression`). Stock Form.js ignores them; in the Field Guide's Extended mode the Required and Readonly evaluators run them, and FieldLock applies the read-only state.
- The approver note sits inside a group. The source's evaluators recurse into groups, so the rule is found.
- Defaults (`defaultValue`) make the rule true on first load: priority starts as "critical", so the resolution starts as required.
