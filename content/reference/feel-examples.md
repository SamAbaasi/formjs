---
id: reference/feel-examples
title: "FEEL examples from real forms (20, neutral)"
kind: reference
group: "FEEL"
group_order: 2
status: verified-against-source
summary: "Twenty FEEL conditions taken from production forms and renamed: expression, property, plain English and a truth table run on feelin, from simple hide rules to history-aware bindings."
keywords: ["FEEL", "examples", "conditional.hide", "requiredExpression", "readonly", "binding", "persistentExpression", "latestBindingExpression", "conditional_rules", "validation_rules", "truth table", "list contains", "some satisfies", "date and time", "duration"]
sources:
  - type: review
    ref: "Forms review: 20 neutral teaching examples and their truth tables (Field Guide working notes)"
  - type: decision
    ref: "Field Guide blueprint §10 (Real conditions used as teaching examples)"
  - type: upstream
    ref: "feelin 4.6.0 (field-guide/node_modules): every case below run when this doc was generated"
  - type: upstream
    ref: "@bpmn-io/feelin 6.1.1 (the engine inside form-js-viewer 1.21.2): same cases, same results"
  - type: sample
    ref: "sample/incident-work-step"
  - type: sample
    ref: "sample/change-request-scoping"
  - type: sample
    ref: "sample/notification-recipients"
  - type: sample
    ref: "sample/field-visit-accept"
related: [reference/feel-traps, reference/feel-context, reference/feel-engine-and-fallbacks, reference/schema-keys, reference/evaluator-hide, reference/evaluator-required, reference/evaluator-binding, reference/evaluator-latest-binding, reference/validation, sample/field-visit-accept, sample/incident-work-step, sample/change-request-scoping, sample/notification-recipients]
---

# FEEL examples from real forms (20, neutral)

The production forms behind this guide hold 2,908 FEEL expressions (160 distinct). Twenty were picked, from easy (level 1) to hard (level 4), and renamed into a neutral service-desk world. Each one below has its property, its expression, what it means, and a truth table. Every case was run with feelin 4.6.0 and with @bpmn-io/feelin 6.1.1 (the engine inside form-js-viewer 1.21.2) when this doc was built: 80/80 cases pass on feelin 4.6.0 and 80/80 on @bpmn-io/feelin 6.1.1. On @bpmn-io/feelin 7.3.0, the engine inside form-js 2.3.0, two date cases give `null` ([issue](/issues/feel-dates-null-after-upgrade)); the two trap-only cases (digit key, double =) bring the full test file to 82.

How to read the tables:
- The schema stores expressions with a leading `=`. The engine gets the text without it.
- "Input" is the FEEL context. A missing key and `null` behave the same.
- Results are FEEL values written as JSON. `null` means "unknown": a boolean evaluator in the source then runs a JavaScript fallback; the Field Guide treats it as false (see `reference/feel-engine-and-fallbacks`).
- Host keys (marked HOST) come from the host application, not from form fields. Public names follow the naming rules: `record_number`, `assigned_groups` (see `decision/naming-and-privacy`).

For the mistakes found in the forms, see `reference/feel-traps`.

## Overview

| Id | Level | Pattern | Property |
|---|---|---|---|
| E01 | 1 | single inequality (negative logic) | conditional.hide |
| E02 | 1 | mode switch | conditional.hide (on a group) |
| E03 | 1 | null-safe list membership | conditional.hide |
| E04 | 2 | not(x in [...]) | conditional.hide |
| E05 | 2 | or of negations (De Morgan) | conditional.hide |
| E06 | 2 | multi-select contains + null guard | conditional.hide |
| E07 | 2 | "at least one of three" | requiredExpression (custom) |
| E08 | 2 | hide/required pair | conditional.hide + required |
| E09 | 2 | TRAP: list equality on a multi-select | requiredExpression / hide |
| E10 | 3 | host-context list + quantifier | readonly / requiredExpression / disabledExpression |
| E11 | 2 | host-context scalar | readonly |
| E12 | 1 | plain context reference | binding (feelExpression) / text template |
| E13 | 3 | if / else-if chain | binding / expression field |
| E14 | 3 | date-time arithmetic (replaces a JavaScript IIFE) | binding / expression field |
| E15 | 3 | date ordering | validation_rules (custom) |
| E16 | 3 | options depend on other fields | dropdown_config.conditional_rules (custom) |
| E17 | 4 | keep hidden values conditionally | persistentExpression (custom) |
| E18 | 4 | history-aware binding with custom FEEL functions | latestBindingExpression (custom) |
| E19 | 2 | TRAP: "x not in (...)" | conditional.hide |
| E20 | 1 | TRAP: option value case / drift | conditional.hide |
| Bonus | 3 | item scope (synthetic) | conditional.hide (dynamic list child) |

## E01 · single inequality (negative logic)

| | |
|---|---|
| Level | 1 |
| Property | `conditional.hide` on a `textfield` field (`access_account_name`) |
| Expression | `=needs_system_access != "Yes"` |
| Reads | needs_system_access (select: No/Yes) |
| Plain English | Show the account field only when the requester says they need system access. |
| What it teaches | hide is negative logic: "show when Yes" is written "hide when not Yes"; an empty value also hides. |

Test cases (truth table; the expression is evaluated without the leading `=`):

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E01` | `{"needs_system_access":"Yes"}` | `false` | `false` |
| `E01` | `{"needs_system_access":"No"}` | `true` | `true` |
| `E01` | `{"needs_system_access":null}` | `true` | `true` |

## E02 · mode switch

| | |
|---|---|
| Level | 1 |
| Property | `conditional.hide` (on a group) on a `group` field (group "Resolution") |
| Expression | `=action != "Resolve"` |
| Reads | action (radio: Update / Restore Service / Resolve) |
| Plain English | One radio picks which section of the form is visible. |
| Sample | `sample/incident-work-step` |

Test cases (truth table; the expression is evaluated without the leading `=`):

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E02` | `{"action":"Resolve"}` | `false` | `false` |
| `E02` | `{"action":"Update"}` | `true` | `true` |

## E03 · null-safe list membership

| | |
|---|---|
| Level | 1 |
| Property | `conditional.hide` on a `textfield` field (`technician_name`) |
| Expression | `=needs_onsite_visit in ["No", null]` |
| Reads | needs_onsite_visit (select: No/Yes) |
| Plain English | Hide technician details until "Yes" is chosen, including before anything is chosen. |

Test cases (truth table; the expression is evaluated without the leading `=`):

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E03` | `{"needs_onsite_visit":null}` | `true` | `true` |
| `E03` | `{"needs_onsite_visit":"No"}` | `true` | `true` |
| `E03` | `{"needs_onsite_visit":"Yes"}` | `false` | `false` |

## E04 · not(x in [...])

| | |
|---|---|
| Level | 2 |
| Property | `conditional.hide` on a `datetime / number` field (`impact_start_time, affected_user_count`) |
| Expression | `=not(service_impact in ["Yes", "Low", "High"])` |
| Reads | service_impact (select) |
| Plain English | Impact details appear only when the change affects the service. |
| Sample | `sample/change-request-scoping` |

Test cases (truth table; the expression is evaluated without the leading `=`):

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E04` | `{"service_impact":"No"}` | `true` | `true` |
| `E04` | `{"service_impact":null}` | `true` | `true` |
| `E04` | `{"service_impact":"Low"}` | `false` | `false` |

## E05 · or of negations (De Morgan)

| | |
|---|---|
| Level | 2 |
| Property | `conditional.hide` on a `filepicker` field (`site_survey_document`) |
| Expression | `=not(service_line in ["Network", "Wireless", "Hosting"]) or not(change_type in ["Relocation", "Go-Live: Upgrade", "Go-Live: New Site"])` |
| Reads | service_line; change_type |
| Plain English | Show the survey upload only when the service line is in list A AND the change type is in list B. |
| Sample | `sample/change-request-scoping` |

Test cases (truth table; the expression is evaluated without the leading `=`):

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E05` | `{"service_line":"Network","change_type":"Relocation"}` | `false` | `false` |
| `E05` | `{"service_line":"Network","change_type":"Optimization"}` | `true` | `true` |
| `E05` | `{"service_line":"Desktop","change_type":"Relocation"}` | `true` | `true` |
| `E05` | `{}` | `true` | `true` |

## E06 · multi-select contains + null guard

| | |
|---|---|
| Level | 2 |
| Property | `conditional.hide` on a `number` field (`laptop_count`) |
| Expression | `=requested_equipment = null or not(list contains(requested_equipment, "Laptop"))` |
| Also seen | `=not("Laptop" in requested_equipment) or requested_equipment = null` |
| Reads | requested_equipment (taglist -> list) |
| Plain English | Ask for the number of laptops only if "Laptop" is among the selected equipment. |
| Sample | `sample/change-request-scoping` |

Test cases (truth table; the expression is evaluated without the leading `=`):

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E06-original` | `{"requested_equipment":null}` | `true` | `true` |
| `E06-original` | `{"requested_equipment":["Tools"]}` | `true` | `true` |
| `E06-original` | `{"requested_equipment":["Tools","Laptop"]}` | `false` | `false` |
| `E06` | `{"requested_equipment":null}` | `true` | `true` |
| `E06` | `{"requested_equipment":[]}` | `true` | `true` |
| `E06` | `{"requested_equipment":["Tools"]}` | `true` | `true` |
| `E06` | `{"requested_equipment":["Tools","Laptop"]}` | `false` | `false` |

## E07 · "at least one of three"

| | |
|---|---|
| Level | 2 |
| Property | `requiredExpression` (custom) on a `taglist` field (`recipient_users`) |
| Expression | `=(recipient_groups = null or count(recipient_groups) = 0) and (email_addresses = null or email_addresses = "")` |
| Reads | recipient_groups (list); email_addresses (text) |
| Plain English | At least one recipient channel must be filled; each field references the other two. |
| Sample | `sample/notification-recipients` |

Test cases (truth table; the expression is evaluated without the leading `=`):

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E07` | `{"recipient_groups":null,"email_addresses":null}` | `true` | `true` |
| `E07` | `{"recipient_groups":[],"email_addresses":""}` | `true` | `true` |
| `E07` | `{"recipient_groups":["ops"],"email_addresses":null}` | `false` | `false` |
| `E07` | `{"recipient_groups":null,"email_addresses":"someone@example.com"}` | `false` | `false` |

The review's test file used a phone channel as the third field; it is renamed `email_addresses` here to match `sample/notification-recipients`, and the cases were run with the new name.

## E08 · hide/required pair

| | |
|---|---|
| Level | 2 |
| Property | `conditional.hide` + required on a `checklist` field (`decline_reasons`) |
| Expression | `hide: =accept_assignment != "no"`<br>`requiredExpression: =accept_assignment = "no"` |
| Reads | accept_assignment (radio yes/no) |
| Plain English | Reasons are shown and required only when the technician declines. |
| What it teaches | Stock Form.js does not validate hidden fields, so hide + validate.required already gives "required when visible" (verify on your version). |
| Sample | `sample/field-visit-accept` |

Test cases (truth table; the expression is evaluated without the leading `=`):

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E08-hide` | `{"accept_assignment":"yes"}` | `true` | `true` |
| `E08-hide` | `{"accept_assignment":"no"}` | `false` | `false` |
| `E08-hide` | `{"accept_assignment":null}` | `false` | `false` |
| `E08-required` | `{"accept_assignment":"no"}` | `true` | `true` |
| `E08-required` | `{"accept_assignment":"yes"}` | `false` | `false` |
| `E08-required` | `{"accept_assignment":null}` | `false` | `false` |

The neutral test file checks the required rule and the text template `accept_assignment = "yes"` (case `E08-hide`), not the hide rule itself. The hide rule, run for this doc:

| Input | feelin 4.6.0 |
|---|---|
| `{"accept_assignment":"yes"}` | `true` |
| `{"accept_assignment":"no"}` | `false` |
| `{"accept_assignment":null}` | `true` |

So the reasons are hidden before anything is chosen, and shown only for "no".

## E09 · TRAP: list equality on a multi-select

| | |
|---|---|
| Level | 2 |
| Property | `requiredExpression` / hide on a `textarea` field (`decline_comment`) |
| Expression | `=decline_reasons != null and list contains(decline_reasons, "other")` |
| Seen in the forms (buggy) | `=decline_reasons = ["other"]` |
| Plain English | Require a comment when "Other" is among the reasons. |
| What it teaches | The buggy form is true only when "Other" is the only selection. |
| Sample | `sample/field-visit-accept` |

Test cases (truth table; the expression is evaluated without the leading `=`):

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E09-original` | `{"decline_reasons":["Other"]}` | `true` | `true` |
| `E09-original` | `{"decline_reasons":["Busy","Other"]}` | `null` | `null` |
| `E09-original` | `{"decline_reasons":null}` | `false` | `false` |
| `E09` | `{"decline_reasons":["Other"]}` | `true` | `true` |
| `E09` | `{"decline_reasons":["Busy","Other"]}` | `true` | `true` |
| `E09` | `{"decline_reasons":["Busy"]}` | `false` | `false` |
| `E09` | `{"decline_reasons":null}` | `false` | `false` |

## E10 · host-context list + quantifier

| | |
|---|---|
| Level | 3 |
| Property | `readonly` / requiredExpression / disabledExpression on a `textarea` field (`message`) |
| Expression | `=assigned_groups != null and (some g in assigned_groups satisfies starts with(g, "VENDOR_"))` |
| Seen in the forms (buggy) | `=contains(assigned_groups, "VENDOR_")`<br>`=not contains(assigned_groups, "VENDOR_")` |
| Reads | assigned_groups (HOST: list of currently assigned groups) |
| Plain English | Lock the field while any assigned group is an external vendor group. |
| What it teaches | contains() on a list only works for a single-element list; "not contains" is parsed as a function name. |
| Sample | `sample/notification-recipients` |

Test cases (truth table; the expression is evaluated without the leading `=`):

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E10-original` | `{"assigned_groups":["VENDOR_A"]}` | `true` | `true` |
| `E10-original` | `{"assigned_groups":["SERVICE_DESK","VENDOR_A"]}` | `null` | `null` |
| `E10-not-contains` | `{"assigned_groups":["SERVICE_DESK"]}` | `null` | `null` |
| `E10` | `{"assigned_groups":["SERVICE_DESK","VENDOR_A"]}` | `true` | `true` |
| `E10` | `{"assigned_groups":["SERVICE_DESK"]}` | `false` | `false` |
| `E10` | `{"assigned_groups":[]}` | `false` | `false` |
| `E10` | `{"assigned_groups":null}` | `false` | `false` |

In `sample/notification-recipients` this host key is still spelled `current_processors` and the rule sits in the legacy `readonly: "=…"` slot.

## E11 · host-context scalar

| | |
|---|---|
| Level | 2 |
| Property | `readonly` on a `textfield` field (`customer_reference`) |
| Expression | `=creator_main_group = "service_desk"` |
| Reads | creator_main_group (HOST) |
| Plain English | Lock the customer reference when the record was created by the service desk. |
| Sample | `sample/notification-recipients` |

Test cases (truth table; the expression is evaluated without the leading `=`):

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E11` | `{"creator_main_group":"service_desk"}` | `true` | `true` |
| `E11` | `{"creator_main_group":"network_ops"}` | `false` | `false` |

## E12 · plain context reference

| | |
|---|---|
| Level | 1 |
| Property | `binding` (feelExpression) / text template on a `textfield / text` field |
| Expression | `=record_number` |
| Stock alternative | `{{record_number}} in a text component` |
| Reads | record_number (HOST) |
| Plain English | Display record metadata provided by the host. |
| Sample | `sample/incident-work-step` |

Test cases (truth table; the expression is evaluated without the leading `=`):

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E12` | `{"record_number":"INC-1042"}` | `"INC-1042"` | `"INC-1042"` |

In `sample/incident-work-step` the host key is still spelled `record_number`, and the header uses it in a text template.

## E13 · if / else-if chain

| | |
|---|---|
| Level | 3 |
| Property | `binding` / expression field on a `expression` field (`last_restored_at`) |
| Expression | `=if action = "Resolve" then resolved_at else if action = "Restore Service" then restored_at else null` |
| Plain English | The last restore time is the resolve time when resolving, the restore time when restoring, and empty otherwise. |
| Sample | `sample/incident-work-step` |

Test cases (truth table; the expression is evaluated without the leading `=`):

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E13` | `{"action":"Resolve","resolved_at":"2026-01-02T10:00:00Z","restored_at":"2026-01-02T09:00:00Z"}` | `"2026-01-02T10:00:00Z"` | `"2026-01-02T10:00:00Z"` |
| `E13` | `{"action":"Restore Service","resolved_at":null,"restored_at":"2026-01-02T09:00:00Z"}` | `"2026-01-02T09:00:00Z"` | `"2026-01-02T09:00:00Z"` |
| `E13` | `{"action":"Update"}` | `null` | `null` |

## E14 · date-time arithmetic (replaces a JavaScript IIFE)

| | |
|---|---|
| Level | 3 |
| Property | `binding` / expression field on a `expression` field (`outage_duration / outage_minutes`) |
| Expression | `=if incident_started_at = null or last_restored_at = null then "" else string(date and time(last_restored_at) - date and time(incident_started_at))`<br>`=if incident_started_at = null or last_restored_at = null then null else floor((date and time(last_restored_at) - date and time(incident_started_at)) / duration("PT1M"))` |
| Host variant | =string(last_restored_at - incident_started_at)  (when the host pre-converts datetimes) |
| Plain English | Outage length between start and restore. |
| What it teaches | Never put JavaScript in an fx field; FEEL has durations. |
| Engine | The minutes version divides two durations. In Form.js' own properties since 2.1.0 this gives `null`; the sample form uses a version that works on both engines (`issue/feel-dates-null-after-upgrade`). |
| Sample | `sample/incident-work-step` |

Test cases (truth table; the expression is evaluated without the leading `=`):

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E14-string` | `{"incident_started_at":"2026-01-01T08:00:00Z","last_restored_at":"2026-01-02T09:30:00Z"}` | `"P1DT1H30M"` | `"P1DT1H30M"` |
| `E14-string` | `{"incident_started_at":null,"last_restored_at":"2026-01-02T09:30:00Z"}` | `""` | `""` |
| `E14-minutes` | `{"incident_started_at":"2026-01-01T08:00:00Z","last_restored_at":"2026-01-02T09:30:00Z"}` | `1530` | `1530` |

## E15 · date ordering

| | |
|---|---|
| Level | 3 |
| Property | `validation_rules` (custom) on a `datetime` field |
| Expression | `=date and time(resolved_at) > date and time(incident_started_at)`<br>`=date and time(incident_started_at) <= now()` |
| Seen in the forms (buggy) | `=date(resolved_at) > date(incident_started_at)` |
| Host variant | `=resolved_at > incident_started_at` |
| Plain English | The resolve time must come after the incident start, and the start must not be in the future. |
| What it teaches | date() drops the time, so a same-day resolution fails. |
| Sample | `sample/incident-work-step` |

Test cases (truth table; the expression is evaluated without the leading `=`):

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E15-original` | `{"resolved_at":"2026-01-01T18:00:00Z","incident_started_at":"2026-01-01T08:00:00Z"}` | `false` | `false` |
| `E15` | `{"resolved_at":"2026-01-01T18:00:00Z","incident_started_at":"2026-01-01T08:00:00Z"}` | `true` | `true` |
| `E15` | `{"resolved_at":"2026-01-01T07:00:00Z","incident_started_at":"2026-01-01T08:00:00Z"}` | `false` | `false` |
| `E15-not-future` | `{"incident_started_at":"2026-01-01T08:00:00Z"}` | `true` | `true` |
| `E15-not-future` | `{"incident_started_at":"2099-01-01T08:00:00Z"}` | `false` | `false` |

## E16 · options depend on other fields

| | |
|---|---|
| Level | 3 |
| Property | `dropdown_config.conditional_rules` (custom) on a `dropdown` field (`site_access_type`) |
| Rules | `=region = "multi_region"` → ["None"]<br>`=areas != null and (some a in areas satisfies a in ["Capital Area", "South Area"])` → ["Branch Site","Data Center","Partner Site"]<br>`=areas != null and count(areas) > 0` → ["Branch Site","Data Center"] |
| Seen in the forms (buggy) | `=areas in ["Capital Area", "South Area"]` |
| Plain English | Which site access types are offered depends on the region and on the selected areas. |
| What it teaches | First matching rule wins (priority mode); when no rule matches, no option is offered. |

Test cases (truth table; the expression is evaluated without the leading `=`):

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E16-r1` | `{"region":"multi_region"}` | `true` | `true` |
| `E16-r1` | `{"region":"R1"}` | `false` | `false` |
| `E16-r2-original` | `{"areas":["Capital Area"]}` | `true` | `true` |
| `E16-r2-original` | `{"areas":["Capital Area","North Area"]}` | `false` | `false` |
| `E16-r2` | `{"areas":["Capital Area","North Area"]}` | `true` | `true` |
| `E16-r2` | `{"areas":["North Area"]}` | `false` | `false` |
| `E16-r2` | `{"areas":null}` | `false` | `false` |
| `E16-r3` | `{"areas":["North Area"]}` | `true` | `true` |
| `E16-r3` | `{"areas":null}` | `false` | `false` |
| `E16-r3` | `{"areas":[]}` | `false` | `false` |

Source behaviour differs: the Binding evaluator merges **all** matching rules, so "first match wins" (priority mode) is ignored at runtime, and the static dropdown shows no options when no rule matches (`src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L286-L290`, `src/formjs/utils/conditionalRules.js#L17-L47`). The Field Guide applies priority mode, and when no rule matches it shows no options in the dropdown, radio and checklist alike, with a note saying why (`src/formjs/fields/optionRules.ts (Field Guide)`, header). To offer something by default, add a last rule with the condition `true`. See `reference/evaluator-binding`.

## E17 · keep hidden values conditionally

| | |
|---|---|
| Level | 4 |
| Property | `persistentExpression` (custom) on a `select` field (`work_status`) |
| Expression | `=action != "Update" or (work_status != null and work_status != "")` |
| Plain English | Submit the value even when hidden, except in Update mode when it is empty. |
| Sample | `sample/incident-work-step` |

Test cases (truth table; the expression is evaluated without the leading `=`):

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E17` | `{"action":"Resolve","work_status":null}` | `true` | `true` |
| `E17` | `{"action":"Update","work_status":""}` | `false` | `false` |
| `E17` | `{"action":"Update","work_status":"verify"}` | `true` | `true` |

## E18 · history-aware binding with custom FEEL functions

| | |
|---|---|
| Level | 4 |
| Property | `latestBindingExpression` (custom) on a `datetime` field (`last_restored_at`) |
| Expression | `=if action = "Resolve" and isSet("resolved_at") and resolved_at != latestOf("resolved_at") then resolved_at else if action = "Restore Service" and isSet("restored_at") and restored_at != latestOf("restored_at") then restored_at else if latestOf("action", ["Resolve", "Restore Service"]) = "Resolve" then latestOf("resolved_at") else latestOf("restored_at")` |
| Reads | action; resolved_at; restored_at; isSet() / latestOf() (HOST functions) |
| Plain English | Show the restore or resolve time entered in this step if it changed; otherwise take the latest value from the record's history. |
| What it teaches | Register custom FEEL functions with parenthesised params: (key) => ..., not key => ... |

Not part of the 82 cases: `isSet` and `latestOf` are host functions over the record history, so this rule is checked by a separate history test in the forms review and by the source's own Latest Binding tests (`src/formjs/extention/LatestBindingEvaluator.test.ts#L1-L335`). See `reference/evaluator-latest-binding`.

## E19 · TRAP: "x not in (...)"

| | |
|---|---|
| Level | 2 |
| Property | `conditional.hide` on a `select` field |
| Expression | `=not(request_type in ("Modify Access", "New Account"))` |
| Seen in the forms (buggy) | `=request_type not in ("Modify Access", "New Account")` |
| Plain English | Show the field only for "Modify Access" and "New Account" requests. |
| What it teaches | FEEL names may contain spaces: "request_type not" becomes one unknown variable, so the condition is always false. |

Test cases (truth table; the expression is evaluated without the leading `=`):

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E19-original` | `{"request_type":"Revoke All Access"}` | `false` | `false` |
| `E19-original` | `{"request_type":"Modify Access"}` | `false` | `false` |
| `E19` | `{"request_type":"Revoke All Access"}` | `true` | `true` |
| `E19` | `{"request_type":"Modify Access"}` | `false` | `false` |

## E20 · TRAP: option value case / drift

| | |
|---|---|
| Level | 1 |
| Property | `conditional.hide` on a `textarea` field |
| Expression | `=needs_monitoring_check != "Yes"` |
| Seen in the forms (buggy) | `=needs_monitoring_check != "yes"` |
| Plain English | Show the follow-up field only when a monitoring check is needed. |
| What it teaches | Compare against the values of the options exactly; comparisons are case-sensitive. |

Test cases (truth table; the expression is evaluated without the leading `=`):

| Case | Input | Expected | feelin 4.6.0 |
|---|---|---|---|
| `E20-original` | `{"needs_monitoring_check":"Yes"}` | `true` | `true` |
| `E20` | `{"needs_monitoring_check":"Yes"}` | `false` | `false` |
| `E20` | `{"needs_monitoring_check":"No"}` | `true` | `true` |

## Bonus · item scope (synthetic)

| | |
|---|---|
| Level | 3 |
| Property | `conditional.hide` (dynamic list child) on a `textfield` field (`affected_items[].replacement_serial`) |
| Expression | `=this.item_action != "Replace"` |
| Plain English | Ask for a replacement serial number only on rows whose action is "Replace". |
| What it teaches | Not from the corpus; verify this/parent support for your Form.js version. |
| Sample | `sample/change-request-scoping` |

Synthetic: no production form uses `this`. It shows the native Form.js way to scope a rule to one row of a dynamic list. The source's evaluators do not walk dynamic lists (they recurse into groups), so test it on your Form.js version first. See `reference/known-risks`.
