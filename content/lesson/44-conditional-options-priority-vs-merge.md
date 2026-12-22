---
id: lesson/44-conditional-options-priority-vs-merge
title: "Conditional options: priority vs merge"
kind: lesson
status: article-differs-source-wins
order: 44
part: 6
minutes: 11
summary: "Option rules show only some options of a radio, checklist or Dropdown+ while a FEEL condition is true. In priority mode the first rule that matches decides; in merge mode every matching rule adds its options, so a catch-all rule is always merged. A chosen option that disappears is cleared by Form.js. The source merged at runtime even in priority mode."
keywords: [conditional options, option rules, conditional_rules, visible_options, priority_mode, priority mode, merge mode, first matching rule wins, catch-all rule, radio_config, checklist_config, dropdown_config, applyOptionRules, applyConditionalRules, _conditional_visible_options, useCleanupSingleSelectValue, useCleanupMultiSelectValue, compare]
sources:
  - type: article
    ref: "A13 The conditional options algorithm: priority mode vs merge mode"
    note: "source wins (blueprint §8): Binding merged every matching rule into the data and the radio and checklist used that first, so priority mode was ignored at runtime"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L268-L315"
    note: "every matching rule merged into <key>_conditional_visible_options and <key>_conditional_matched"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L225-L252"
    note: "hasChanges is set for every radio and checklist with rules, so each run writes the data again"
  - type: source
    ref: "src/formjs/utils/conditionalRules.js#L17-L47"
    note: "the pre-evaluated result is used before the priority logic; no match shows all options"
  - type: source
    ref: "src/formjs/fieldTypes/radio/render/index.js#L41-L54"
    note: "the radio reads priority_mode and passes it on"
  - type: source
    ref: "src/formjs/components/FormStaticSelectDropdown/FormStaticSelectDropdown.tsx#L111-L182"
    note: "the static dropdown's own copy: priority honoured, no match shows none"
  - type: source
    ref: "src/formjs/fields/optionRules.ts#L1-L47 (Field Guide)"
    note: "applyOptionRules: in order, first match or every match, no match shows none"
  - type: source
    ref: "src/formjs/fields/choice.ts#L23-L44 (Field Guide)"
    note: "radio and checklist wrappers read priority_mode (default true)"
  - type: source
    ref: "src/formjs/fields/dropdown.ts#L97 (Field Guide)"
    note: "Dropdown+ uses the same function for static options"
  - type: source
    ref: "src/formjs/fields/panel.ts#L153-L178 (Field Guide)"
    note: "the Option rules list and the First matching rule wins checkbox"
  - type: source
    ref: "src/formjs/fields/core.ts#L60-L73 (Field Guide)"
    note: "conditions run with the Form Logics context and one truthiness rule"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L1677-L1726"
    note: "the cleanup hooks: a value that is not among the options is removed"
  - type: sample
    ref: "src/samples/lessons/44-option-rules-priority-merge.form.json (Field Guide lesson sample)"
related: [article/13-conditional-options-algorithm, reference/components, reference/schema-keys, reference/evaluator-binding, lesson/12-wrap-dont-replace-extend-a-built-in, lesson/43-persistent-and-show-latest-value]
lab:
  type: compare
  sample: 44-option-rules-priority-merge
  select: crew_all
steps:
  - title: "One rule matches"
    text: 'An office, during the day. Only the last rule, `true`, matches, so both Extended crew fields offer *Day team*. **Standard** ignores the rules and offers all four.'
  - title: "Two rules match"
    text: 'Set **Site type** to *Data center*. The data center rule comes before the catch-all, so both fields offer *Day team* and *Cooling specialist*. Same answer in both modes.'
    check: { kind: data, field: site_type, equals: datacenter }
  - title: "Three rules match"
    text: 'Tick **Work after hours**. Now every rule matches. *First matching rule* offers only the after-hours crew, *Night team* and *Security escort*. *Every matching rule* offers all four.'
    check: { kind: data, field: after_hours, equals: true }
  - title: "Choose an option only the merge gives"
    text: 'In *Crew · every matching rule* (Extended), tick only **Cooling specialist**.'
    check: { kind: data, field: crew_all, equals: ["cooling"] }
  - title: "Take its rule away"
    text: 'Set **Site type** back to *Office*. The data center rule stops matching, *Cooling specialist* goes, and Form.js removes it from the value: `crew_all` is `[]`. *Day team* is still offered at night: in merge mode the catch-all rule is always added.'
    check: { kind: data, field: crew_all, equals: [] }
---

# Conditional options: priority vs merge

A choice field often needs a shorter list in some cases: only the crews that work at night, only the actions that fit a category. Option rules do this with FEEL. When more than one rule is true at the same time, there are two ways to combine them. This lesson runs both on the same rules, side by side.

## What you will do

- Make one, two, then three rules true, and compare the two modes.
- See what a catch-all rule does in each mode.
- Watch Form.js clear a choice whose option went away.

## The rules

Radio, checklist and Dropdown+ (static options) use the same shape, in `radio_config`, `checklist_config` or `dropdown_config`:

```json
"checklist_config": {
  "priority_mode": false,
  "conditional_rules": [
    { "condition": "=after_hours = true", "visible_options": ["night_team", "escort"] },
    { "condition": "=site_type = \"datacenter\"", "visible_options": ["day_team", "cooling"] },
    { "condition": "=true", "visible_options": ["day_team"] }
  ]
}
```

The rules are checked in order. A rule with an empty condition is skipped, and a condition that fails counts as false (`src/formjs/fields/optionRules.ts#L28-L47`). Conditions run with the full Form Logics context, so they can read host keys too (`src/formjs/fields/core.ts#L60-L73`). The wrapper passes the built-in field a shorter `values` list (`src/formjs/fields/choice.ts#L23-L44`; lesson 12).

## Two ways to combine

- **Priority** (`priority_mode` missing or `true`): the **first** rule that matches decides; the rules after it are not read.
- **Merge** (`priority_mode: false`): **every** rule that matches adds its options; the list is their union, in the field's own order.

The lab's two crew fields have the same three rules, one in each mode:

| Answers | Rules that match | First matching rule | Every matching rule |
|---|---|---|---|
| office, day | 3 | Day team | Day team |
| data center, day | 2, 3 | Day team, Cooling | Day team, Cooling |
| data center, after hours | 1, 2, 3 | Night team, Escort | all four |
| office, after hours | 1, 3 | Night team, Escort | Day team, Night team, Escort |

Pick by meaning. Priority fits "one case applies": the rules are a list of cases with a default at the end. Merge fits "several things add up", like roles or permissions.

## The catch-all rule

In priority mode, a last rule with the condition `true` is the default: it counts only when nothing before it matched. In merge mode the same rule matches **every time**, so its options are always in the list. That is the last row of the table: *Day team* is offered at night. In merge mode, write the default as its own case (for example `=after_hours = false`), or leave its options out.

Without any matching rule the field shows no option and says so (lesson 12). In priority mode a catch-all prevents that; in merge mode it is often clearer to give every rule its own condition.

## A choice that goes away

When a rule removes the option the user chose, the value would point at an option that is not there. Form.js handles it: the built-in radio and checklist run cleanup hooks that set a single value to `null` and drop the missing values from a list (upstream `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L1677-L1726`). The wrapper only changes the list, so this comes for free. The last step shows it: `["cooling"]` becomes `[]`.

## In the Properties Panel

The Studio shows an **Option rules** group for these fields: one item per rule, with a FEEL **When** box and a checkbox for each option. Once a rule exists, a **Rule matching** group adds **First matching rule wins** (`src/formjs/fields/panel.ts#L153-L178`, `#L229-L233`); for Dropdown+ the same checkbox sits in its **Options** group. Unticking it writes `priority_mode: false`.

## What the source did

Article 13 describes both modes, and the renderers read the flag (`src/formjs/fieldTypes/radio/render/index.js#L41-L54`). But at runtime the source Binding evaluator also ran every radio and checklist rule. It merged **all** matches into two extra data keys, `<key>_conditional_visible_options` and `<key>_conditional_matched` (`src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L268-L315`). The shared filter used those keys first, before its own priority logic (`src/formjs/utils/conditionalRules.js#L23-L45`). So after Binding's first run, on load, radio and checklist always merged, whatever the switch said. In the lab, both fields would have shown the right-hand column.

Two more differences:

- **No match.** The source radio and checklist then showed **all** options (`conditionalRules.js#L33-L36`); the static dropdown had its own copy, which honoured priority and showed **none** (`src/formjs/components/FormStaticSelectDropdown/FormStaticSelectDropdown.tsx#L111-L182`). The Field Guide shows none, with a note, in all three.
- **Extra renders.** Binding marked a change for every field with rules on every run, so each edit wrote the data once more (`BindingEvaluator.js#L225-L252`). In the Field Guide the rules run inside the field and write nothing.

## What to remember

- Priority: the first matching rule decides. Merge: every matching rule adds its options.
- A catch-all `true` rule is a default in priority mode, but always part of the list in merge mode.
- When an option goes away, Form.js clears the choice; the source ignored priority mode for radio and checklist.

## Next

[45 · Scheduling, guards and loops](/book/45-scheduling-guards-and-loops): when the evaluators run, and how a rule that writes data can run forever.
