---
id: sample/change-request-scoping
title: "Change request · Scoping"
kind: sample
status: verified-against-source
summary: "Scope a change request: service line × change type decide which uploads are needed, the equipment list drives count fields, impact details appear only when the service is affected, and a dynamic list scopes a rule to its row."
keywords: ["sample", "change request", "not in", "De Morgan", "list contains", "taglist", "dynamiclist", "this", "item scope"]
sources:
  - type: sample
    ref: "change-request-scoping"
  - type: decision
    ref: "Field Guide blueprint §11 (Real samples)"
  - type: upstream
    ref: "@bpmn-io/feelin 6.1.1 (the engine inside form-js-viewer 1.21.2): scenario tables run when this doc was generated"
related: [reference/feel-examples, reference/feel-traps, reference/evaluator-hide, reference/components]
---

# Change request · Scoping

A change request form. The site-survey upload is needed only for some service lines and some change types. Impact fields appear only when the change affects the service. The equipment tag list decides whether laptop and tool questions appear. A dynamic list of affected items asks for a replacement serial only on rows whose action is "Replace".

- **Origin:** Rebuilt from a production form with every company, product and person name replaced. The dynamic-list rule with `this` is a synthetic addition.
- **Form id:** `CR_Create` · schemaVersion 19 · 13 components
- **Open it:** Studio, `/studio?sample=change-request-scoping` · JSON in the site source, `src/samples/change-request-scoping.form.json`
- **FEEL examples from this form:** E04, E05, E06 in `reference/feel-examples`

## Fields

| Key | Type | Label |
|---|---|---|
| `service_line` | `select` | Service line |
| `change_type` | `select` | Change type |
| `site_survey_document` | `filepicker` | Site survey document |
| `service_impact` | `select` | Service impact |
| `impact_start_time` | `datetime` | Impact starts (date) |
| `affected_user_count` | `number` | Affected users (approx.) |
| `requested_equipment` | `taglist` | Equipment you will bring on site |
| `laptop_count` | `number` | Number of laptops |
| `tools_description` | `textfield` | Which tools? |
| `affected_items` | `dynamiclist` | Affected items |
| `item_name` | `textfield` | Item (in "Affected items") |
| `item_action` | `select` | Action (in "Affected items") |
| `replacement_serial` | `textfield` | Replacement serial number (in "Affected items") |

## Every logic rule

| Field | Property | Value | Runs in |
|---|---|---|---|
| `service_line` (select) | `validate.required` | `true` | stock Form.js |
| `change_type` (select) | `validate.required` | `true` | stock Form.js |
| `site_survey_document` (filepicker) | `conditional.hide` | `=not(service_line in ["Network", "Wireless", "Hosting"]) or not(change_type in ["Relocation", "Go-Live: Upgrade", "Go-Live: New Site"])` | stock Form.js (and the source's Hide evaluator) |
| `service_impact` (select) | `validate.required` | `true` | stock Form.js |
| `impact_start_time` (datetime) | `conditional.hide` | `=not(service_impact in ["Yes", "Low", "High"])` | stock Form.js (and the source's Hide evaluator) |
| `impact_start_time` (datetime) | `validate.required` | `true` | stock Form.js |
| `affected_user_count` (number) | `conditional.hide` | `=not(service_impact in ["Yes", "Low", "High"])` | stock Form.js (and the source's Hide evaluator) |
| `laptop_count` (number) | `conditional.hide` | `=requested_equipment = null or not(list contains(requested_equipment, "Laptop"))` | stock Form.js (and the source's Hide evaluator) |
| `laptop_count` (number) | `validate.required` | `true` | stock Form.js |
| `laptop_count` (number) | `validate.min` | `1` | stock Form.js |
| `tools_description` (textfield) | `conditional.hide` | `=requested_equipment = null or not(list contains(requested_equipment, "Tools"))` | stock Form.js (and the source's Hide evaluator) |
| `affected_items` (dynamiclist) | `conditional.hide` | `=not(service_line in ["Network", "Wireless"]) or change_type != "Optimization"` | stock Form.js (and the source's Hide evaluator) |
| `item_name` (textfield, in "Affected items") | `validate.required` | `true` | stock Form.js |
| `replacement_serial` (textfield, in "Affected items") | `conditional.hide` | `=this.item_action != "Replace"` | stock Form.js (and the source's Hide evaluator) |
| `replacement_serial` (textfield, in "Affected items") | `validate.required` | `true` | stock Form.js |

## What the rules do

Each cell is the raw result of the rule for that data, run on the FEEL engine inside Form.js. For `hide`, `true` means hidden; for `required` / `readonly`, `true` means on; `persistent` `true` means the value is submitted even when hidden.

| Data | site_survey_document · hide | impact_start_time · hide | laptop_count · hide | affected_items · hide |
|---|---|---|---|---|
| `{"service_line":"Network","change_type":"Relocation","service_impact":"No","requested_equipment":["Laptop"]}` | `false` | `true` | `false` | `true` |
| `{"service_line":"Desktop","change_type":"Relocation","service_impact":"High","requested_equipment":null}` | `true` | `false` | `true` | `true` |
| `{"service_line":"Wireless","change_type":"Optimization","service_impact":"Low","requested_equipment":["Tools"]}` | `true` | `false` | `true` | `false` |

## Notes

- "Show only if A and B" is written as a hide rule `not(A) or not(B)` (De Morgan). Read it as: hide when the service line is outside the list, or the change type is outside its list.
- Use `not(x in [...])`, never `x not in [...]`, which FEEL reads as an unknown name (see `reference/feel-traps`, trap 1).
- A tag list value is a list: test it with `list contains(...)` and guard `null` first.
- The `this.item_action` rule is synthetic: no production form uses `this`. It is the native Form.js way to scope a rule to one row. The source's evaluators recurse only into groups, not dynamic lists, so a custom rule there would be skipped (see `reference/known-risks`). Check `this`/`parent` support on your Form.js version.
- All rules here are stock Form.js keys; the form works without the extension.
