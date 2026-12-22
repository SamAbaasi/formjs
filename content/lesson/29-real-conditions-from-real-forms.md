---
id: lesson/29-real-conditions-from-real-forms
title: "Real conditions from real forms"
kind: lesson
status: verified-against-source
order: 29
part: 4
tracks: [feel]
minutes: 12
summary: "How to read, test and fix a real FEEL condition: the patterns that production forms use again and again (E01–E18) and the traps people really fell into (not in, list equality, contains on a list, date(), option case), with one trap fixed in the playground."
keywords: [FEEL, real forms, examples, E01, E19, truth table, negative logic, hide, not in, list contains, some satisfies, date(), date and time, option value, trap linter, validateFeel]
sources:
  - type: review
    ref: "Forms review: 20 neutral teaching examples and their truth tables (Field Guide working notes)"
  - type: review
    ref: "Forms review: traps found in 2,908 expressions, with truth tables (Field Guide working notes)"
  - type: upstream
    ref: "feelin 4.6.0 and @bpmn-io/feelin 7.3.0 (field-guide/node_modules): the E19 cases run on both"
  - type: source
    ref: "src/formjs/tools.ts#L93-L233 (Field Guide)"
    note: "validateFeel, the trap linter of the playground"
  - type: sample
    ref: "sample/field-visit-accept"
  - type: sample
    ref: "sample/incident-work-step"
  - type: decision
    ref: "Field Guide blueprint §10 (real conditions used as teaching examples) and §11 (problems found in the real data)"
related: [reference/feel-examples, reference/feel-traps, reference/feel-context, sample/field-visit-accept, sample/incident-work-step, lesson/28-types-numbers-ids-null-dates, lesson/30-what-formjs-does-natively-with-feel]
lab:
  type: feel
  example: E19
steps:
  - title: "Type the rule as it was written"
    text: 'Type `request_type not in ("Modify Access", "New Account")`. This pattern was found in five hide rules of one live form. The linter already warns.'
    check: { kind: feelExpression, includes: "not in" }
  - title: "Test a value that should hide"
    text: 'Set `request_type` to `"Revoke All Access"`. It is not one of the two types, so the field should be hidden: the rule should say `true`. It says `false`.'
    check: { kind: feelResult, equals: false }
  - title: "Fix it"
    text: 'Type `not(request_type in ("Modify Access", "New Account"))`.'
    check: { kind: feelExpression, includes: "not(" }
  - title: "Test again"
    text: 'Keep `request_type` as `"Revoke All Access"`. The result is now `true`: the field hides.'
    check: { kind: feelResult, equals: true }
  - title: "Clean"
    text: 'The rule parses and the linter has no warning left. Try `"Modify Access"` too: the result is `false`, the field shows.'
    check: { kind: feelClean }
---

# Real conditions from real forms

The production forms behind this guide hold 2,908 FEEL expressions, 160 of them different. Twenty were picked and renamed into a neutral service-desk world: `reference/feel-examples`, ids E01 to E20. This lesson shows how to read such a condition, test it, and spot the traps that real people fell into.

## What you will do

- Learn a short method to check any condition.
- Fix a real trap (E19) in the playground.

## A method in four questions

1. **Which property is it?** A hide rule says when to *hide*, so "show only for Yes" is written `x != "Yes"` (E01). A required rule says when to *require*.
2. **What happens with nothing filled in?** Put `null` in the context. `x != "Yes"` gives `true` (hidden), `x > 1` gives `null`. Decide what you want before the user has answered.
3. **Is the value one item or a list?** A checklist or tag list gives a list. `=` compares the whole list.
4. **Does every text match an option value exactly?** Comparisons are case-sensitive, and they compare the option's `value`, not its label.

Then run a small truth table: empty, each option, and (for lists) two options at once. The playground does this for you.

## Patterns that come back

| Id | Pattern | Expression |
|---|---|---|
| E01 | hide unless Yes | `needs_system_access != "Yes"` |
| E02 | one radio switches a whole group | `action != "Resolve"` (on a group) |
| E03 | null-safe "No or nothing" | `needs_onsite_visit in ["No", null]` |
| E04 | not one of a list | `not(service_impact in ["Yes", "Low", "High"])` |
| E06 | a list contains an item | `requested_equipment = null or not(list contains(requested_equipment, "Laptop"))` |
| E08 | hide and required as a pair | hide `accept_assignment != "no"`, required `accept_assignment = "no"` |
| E13 | choose a value | `if action = "Resolve" then resolved_at else if action = "Restore Service" then restored_at else null` |
| E14 | a duration in minutes | `floor((date and time(last_restored_at) - date and time(incident_started_at)) / duration("PT1M"))` |

E08 is in `sample/field-visit-accept`, E02, E13 and E14 are in `sample/incident-work-step`. Notice E03 and E06: the `null` case is written out on purpose.

## Traps people really made

| Trap | Written in the forms | What goes wrong | Fix |
|---|---|---|---|
| `not in` (E19) | `request_type not in (...)` | names may contain spaces: `request_type not` is one unknown name, so the rule is always `false` | `not(request_type in (...))` |
| list equality (E09) | `decline_reasons = ["other"]` | true only when "other" is the **only** choice; with two choices `null` | `decline_reasons != null and list contains(decline_reasons, "other")` |
| `contains()` on a list (E10) | `contains(assigned_groups, "VENDOR_")` | `contains` is a text function; on a longer list it gives `null` | `assigned_groups != null and (some g in assigned_groups satisfies starts with(g, "VENDOR_"))` |
| `date()` (E15) | `date(resolved_at) > date(incident_started_at)` | keeps only the day; a same-day fix fails | `date and time(resolved_at) > date and time(incident_started_at)` |
| option case (E20) | `needs_monitoring_check != "yes"` | the option value is `"Yes"`, so the rule never matches | compare with the exact value |

Three more from `reference/feel-traps`: date maths written as JavaScript (it ran in the source only because of the JavaScript fallback), keys that start with a digit (`2g_site_count` is not a FEEL name), and a double `==` at the start.

E10 reads a host list, `assigned_groups` (its second name is `assignees`; see lesson 27).

## Why the linter helps

These traps parse without an error and give a plausible answer, so nobody notices. The playground runs the Field Guide's linter, `validateFeel` (`src/formjs/tools.ts#L93-L233`). It warns about `x not in (...)`, `x in [...] and …`, `not contains(...)`, `=` or `in` on a list field, text functions on a list, `date(x)`, unknown names, and texts that match no option (with a hint when only the case differs).

In the lab, the rule from E19 never hides anything: it is `false` for every request type. After the fix the truth table is right (cases from `reference/feel-examples`, run on feelin 4.6.0 and on @bpmn-io/feelin 7.3.0, the engine inside Form.js 2.3.0):

| `request_type` | As written | Fixed |
|---|---|---|
| `"Revoke All Access"` | `false` | `true` (hide) |
| `"Modify Access"` | `false` | `false` (show) |

## What to remember

- Ask four questions: which property, what about `null`, one item or a list, exact option values.
- Many traps parse fine and give a plausible answer; only a truth table shows them.
- Use `not(x in (...))`, `list contains(...)` and `date and time(...)`, and let the linter check the rest.

## Next

[30 · What Form.js does natively with FEEL](/book/30-what-formjs-does-natively-with-feel): which of these rules Form.js runs without any extension.
