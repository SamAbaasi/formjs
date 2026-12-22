---
id: sample/incident-work-step
title: "Incident · Work step"
kind: sample
status: verified-against-source
summary: "Work an incident in one of three modes (Update, Restore Service, Resolve): a radio switches whole groups, values are computed, dates are validated in order and hidden values are kept on submit."
keywords: ["sample", "incident", "mode switch", "group hide", "expression field", "duration", "date and time", "validation_rules", "persistentExpression", "host context"]
sources:
  - type: sample
    ref: "incident-work-step"
  - type: decision
    ref: "Field Guide blueprint §11 (Real samples)"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/PersistentEvaluator.js#L1-L298"
  - type: source
    ref: "src/formjs/extention/Validation/DateTimeValidationEvaluator.js#L1-L343"
  - type: upstream
    ref: "@bpmn-io/feelin 6.1.1 (the engine inside form-js-viewer 1.21.2): scenario tables run when this doc was generated"
related: [reference/feel-examples, reference/feel-traps, reference/validation, reference/evaluator-persistent, reference/evaluator-hide, reference/feel-context]
---

# Incident · Work step

The step where an engineer works an incident. The radio `action` picks a mode and each mode has its own group. Two stock `expression` fields compute the last restore time and the outage in minutes. Date/time rules check that restore and resolve times come after the start, and that a resolve time is not in the future. The header reads host values (the record number, title and service-level status).

- **Origin:** Rebuilt from a production form with every company, product and person name replaced.
- **Form id:** `INC_Work` · schemaVersion 19 · 14 components
- **Open it:** Studio, `/studio?sample=incident-work-step` · JSON in the site source, `src/samples/incident-work-step.form.json`
- **FEEL examples from this form:** E02, E12, E13, E14, E15, E17 in `reference/feel-examples`

## Fields

| Key | Type | Label |
|---|---|---|
| `action` | `radio` | What are you doing in this step? |
| `incident_started_at` | `datetime` | Incident started (date) |
| `Field_group_update` | `group` | Update |
| `work_status` | `select` | Work status (in "Update") |
| `update_note` | `textarea` | Update note (in "Update") |
| `Field_group_restore` | `group` | Service restored |
| `restored_at` | `datetime` | Service restored (date) (in "Service restored") |
| `Field_group_resolve` | `group` | Resolution |
| `resolved_at` | `datetime` | Resolved (date) (in "Resolution") |
| `solution` | `textarea` | Solution (in "Resolution") |
| `last_restored_at` | `expression` |  |
| `outage_minutes` | `expression` |  |

## Every logic rule

| Field | Property | Value | Runs in |
|---|---|---|---|
| `Field_record_header` (text) | `text` | `**Record {{record_number}}** — {{record_title}}   SLA: {{sla_status}}` | stock Form.js text template |
| `action` (radio) | `validate.required` | `true` | stock Form.js |
| `incident_started_at` (datetime) | `readonly` | `true` | stock Form.js |
| `Field_group_update` (group) | `conditional.hide` | `=action != "Update"` | stock Form.js (and the source's Hide evaluator) |
| `work_status` (select, in "Update") | `persistentExpression` | `=action != "Update" or (work_status != null and work_status != "")` | extension: Persistent evaluator (host keeps the value on submit) |
| `update_note` (textarea, in "Update") | `persistent` | `true` | extension: host keeps the value on submit |
| `Field_group_restore` (group) | `conditional.hide` | `=action != "Restore Service"` | stock Form.js (and the source's Hide evaluator) |
| `restored_at` (datetime, in "Service restored") | `validate.required` | `true` | stock Form.js |
| `restored_at` (datetime, in "Service restored") | `validation_rules` | `=date and time(restored_at) > date and time(incident_started_at) — "Restore time must be after the incident start time"` | extension: date/time validation pair |
| `Field_group_resolve` (group) | `conditional.hide` | `=action != "Resolve"` | stock Form.js (and the source's Hide evaluator) |
| `resolved_at` (datetime, in "Resolution") | `validate.required` | `true` | stock Form.js |
| `resolved_at` (datetime, in "Resolution") | `validation_rules` | `=date and time(resolved_at) > date and time(incident_started_at) — "Resolved time must be after the incident start time"` | extension: date/time validation pair |
| `resolved_at` (datetime, in "Resolution") | `validation_rules` | `=date and time(resolved_at) <= now() — "Resolved time cannot be in the future"` | extension: date/time validation pair |
| `solution` (textarea, in "Resolution") | `validate.required` | `true` | stock Form.js |
| `last_restored_at` (expression) | `expression` | `=if action = "Resolve" then resolved_at else if action = "Restore Service" then restored_at else null` | stock Form.js `expression` field (`computeOn: change`) |
| `outage_minutes` (expression) | `expression` | `=if incident_started_at = null or last_restored_at = null then null else { d: date and time(last_restored_at) - date and time(incident_started_at), m: if d / duration("PT1M") != null then floor(d / duration("PT1M")) else d.days * 1440 + d.hours * 60 + d.minutes }.m` | stock Form.js `expression` field (`computeOn: change`) |
| `Field_outage_text` (text) | `text` | `{{#if outage_minutes != null}}Outage so far: **{{outage_minutes}} minutes**{{/if}}` | stock Form.js text template |

## What the rules do

Each cell is the raw result of the rule for that data, run on the FEEL engine inside Form.js. For `hide`, `true` means hidden; for `required` / `readonly`, `true` means on; `persistent` `true` means the value is submitted even when hidden.

| Data | Field_group_update · hide | Field_group_restore · hide | Field_group_resolve · hide | work_status · persistent |
|---|---|---|---|---|
| `{"action":"Update","work_status":""}` | `false` | `true` | `true` | `false` |
| `{"action":"Update","work_status":"verify"}` | `false` | `true` | `true` | `true` |
| `{"action":"Restore Service"}` | `true` | `false` | `true` | `true` |
| `{"action":"Resolve"}` | `true` | `true` | `false` | `true` |

| Data | last_restored_at · expr | outage_minutes · expr |
|---|---|---|
| `{"action":"Restore Service","incident_started_at":"2026-01-01T08:00:00Z","restored_at":"2026-01-02T09:30:00Z","last_restored_at":"2026-01-02T09:30:00Z"}` | `"2026-01-02T09:30:00Z"` | `1530` |
| `{"action":"Update","incident_started_at":"2026-01-01T08:00:00Z","last_restored_at":null}` | `null` | `null` |

## Notes

- The groups have no key, so the table uses their ids (`Field_group_update` …). Hiding a group hides every field inside it.
- Datetime fields use `timeSerializingFormat: "utc_normalized"`, so stock Form.js passes ISO strings to FEEL. The rules wrap them with `date and time(...)`. The source's context provider instead turns date fields into FEEL temporals: there a direct comparison (`resolved_at > incident_started_at`) works, and `date and time(resolved_at)` gives `null` in plain FEEL. The Field Guide accepts both forms, so these rules run unchanged in Standard and Extended mode (see `reference/feel-context`).
- The outage is computed in FEEL with durations. In the production form this was a JavaScript function that only ran through the source's unsafe fallback (see `reference/feel-traps`, trap 6).
- In the second table, `last_restored_at` is given as input to show the outage rule on its own; in the running form the first expression field computes it.
- `validation_rules`, `persistentExpression` and `persistent` are extension keys; stock Form.js ignores them. Submit filtering (keep hidden values only when persistent) happens in the host, not in Form.js.
- The header reads host record data: `record_number`, `record_title` and `sla_status` (renamed from the production form's own key names; see `decision/naming-and-privacy`).
