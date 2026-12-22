---
id: lesson/12-wrap-dont-replace-extend-a-built-in
title: "Wrap, don't replace: extend a built-in"
kind: lesson
status: verified-against-source
order: 12
part: 2
tracks: [component]
minutes: 12
summary: "To add behaviour to a built-in type, register a small wrapper under the same type that renders the built-in as a child with a changed field. The built-in keeps its markup, validation, config and cleanup; the wrapper only filters the radio's options with FEEL rules, and memoizes the field it passes."
keywords: [wrap, wrapper, override, built-in, Radio, Checklist, radio_config, checklist_config, conditional_rules, visible_options, priority_mode, option rules, useMemo, useOptionsAsync, cleanup, no rule matches, formFields.register, config copy]
sources:
  - type: source
    ref: "src/formjs/fields/choice.ts#L1-L44 (Field Guide)"
    note: "withOptionRules: the wrapper, the memoized field, the note when no rule matches"
  - type: source
    ref: "src/formjs/fields/optionRules.ts#L1-L47 (Field Guide)"
    note: "applyOptionRules: rules in order, priority mode or merge, no match shows none"
  - type: source
    ref: "src/formjs/fields/core.ts#L44-L56 (Field Guide)"
    note: "useFormData: the form data, re-read on each changed event, one listener per field"
  - type: source
    ref: "src/formjs/fields/index.ts#L25-L43 (Field Guide)"
    note: "radio and checklist registered under the built-in names in the viewer; the editor keeps form-js's own"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L4017-L4130"
    note: "the built-in Radio and its config"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L950-L985"
    note: "useOptionsAsync: options memoized on field.values"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L1677-L1700"
    note: "useCleanupSingleSelectValue: a value that is not among the options is set to null"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L6547-L6549"
    note: "register overwrites the map entry: the later registration wins"
  - type: source
    ref: "src/formjs/fieldTypes/radio/render/index.js#L7-L95"
    note: "the source's radio wrapper: calls Radio(...) as a plain function, clears a hidden value itself after setTimeout(0)"
  - type: source
    ref: "src/formjs/utils/conditionalRules.js#L33-L106"
    note: "the source shows all options when no rule matches"
  - type: source
    ref: "src/formjs/components/FormStaticSelectDropdown/FormStaticSelectDropdown.tsx#L113-L180"
    note: "the source's dropdown shows no options when no rule matches"
  - type: decision
    ref: "Field Guide blueprint §9 (same no-rule-matches behaviour for dropdown, radio and checklist)"
  - type: sample
    ref: "src/samples/lessons/12-wrap-radio-rules.form.json (Field Guide lesson sample)"
related: [reference/components, article/13-conditional-options-algorithm, article/17-replacing-datetime, lesson/09-register-it-see-it-in-the-palette, lesson/13-replace-a-built-in-type-date-and-time]
lab:
  type: compare
  sample: 12-wrap-radio-rules
  select: urgency
steps:
  - title: "Same field, two option lists"
    text: 'Category is *Hardware*. **Standard** shows the four urgencies. **Extended** shows only Normal, High and Outage: the rule for hardware.'
  - title: "Switch to Software"
    text: 'Set **Category** to *Software*, on either side. Extended now shows Low, Normal and High.'
    check: { kind: data, field: category, equals: software }
  - title: "Pick Low"
    text: 'On the **Extended** side, pick *Low*.'
    check: { kind: data, field: urgency, equals: low }
  - title: "Back to Hardware"
    text: 'Set **Category** to *Hardware* again. Low is not an option any more, so the built-in Radio clears the value. Both sides now have no urgency.'
    check: { kind: data, field: urgency, equals: null }
  - title: "No rule matches"
    text: 'Set **Category** to *Access*. No rule matches, so Extended shows no options and says so.'
    check: { kind: data, field: category, equals: access }
  - title: "Submit Extended"
    text: 'Click **Submit Extended**. Urgency is required, and the user has nothing to pick.'
    check: { kind: submitErrors, includes: urgency }
---

# Wrap, don't replace: extend a built-in

Sometimes a built-in field is right and needs one more thing. Here: a radio group whose options depend on another answer. Rewriting the radio would mean rewriting its markup, keyboard handling, validation and value rules. A **wrapper** keeps all of that and changes only what goes in.

## What you will do

- See the same radio with and without option rules.
- Watch a hidden answer being cleared.
- Find the case where no rule matches.

## The wrapper

The Field Guide registers a wrapper under the built-in name `radio` (`src/formjs/fields/choice.ts#L23-L43`, shortened):

```js
import { Radio } from '@bpmn-io/form-js-viewer';

function RadioWithRules(props) {
  const { field } = props;
  const cfg = field.radio_config || {};
  const data = useFormData();               // the form data, re-read on "changed"
  const feel = useFeel();
  const outcome = applyOptionRules(field.values, cfg.conditional_rules,
    (condition) => feelTrue(feel, condition, data), cfg.priority_mode !== false);
  const key = outcome.options.map((o) => String(o.value)).join('|');
  const shown = useMemo(() => ({ ...field, values: outcome.options }), [field, key]);
  return html`<${Radio} ...${props} field=${shown} />`;
}
RadioWithRules.config = Radio.config;      // same type, Palette entry, emptyValue, sanitizeValue

formFields.register('radio', RadioWithRules); // later than the built-in, so it wins
```

Three choices make it a good wrapper:

1. **Same config.** `RadioWithRules.config = Radio.config`. The schema, the Palette entry, the empty value and `sanitizeValue` stay form-js's own (upstream `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L4119-L4130`). Only the viewer gets the wrapper; the editor keeps the built-in, because option rules need form data, which the editor canvas does not have (`src/formjs/fields/index.ts#L38-L43`).
2. **The built-in is a child component.** `<${Radio} …>` gives the built-in its own hooks and its own place in the tree. The original project called it as a plain function, `Radio({ ...props, field: modifiedField, formData })` (`src/formjs/fieldTypes/radio/render/index.js#L77`). Then the built-in's hooks run in the wrapper's hook slots, and they break as soon as the wrapper adds a hook after the call or returns early before it.
3. **A stable field.** The built-in Radio memoizes its options on `field.values` (`useOptionsAsync`, `#L950-L985`). A new field object on every render means new options on every render, and its cleanup effect runs every time. `useMemo` keyed on the visible values passes the same object while the options stay the same.

## Who clears a hidden answer

When *Low* disappears, the value `low` is not among the options. The built-in Radio already handles that: `useCleanupSingleSelectValue` sets a value that is not an option to `null` (`#L1677-L1700`). The wrapper does nothing extra (`src/formjs/fields/choice.ts#L7-L8`).

The original wrapper cleared the value itself, after `setTimeout(0)`, with `props.onChange({ field: props.field.key, value: undefined })` (`src/formjs/fieldTypes/radio/render/index.js#L56-L66`). It passed the key string where form-js passes the field object, and `undefined` where form-js uses `null`.

## When no rule matches

Rules are checked in order. In priority mode (the default) the first rule that is true decides; with `priority_mode: false` every true rule adds its options (`src/formjs/fields/optionRules.ts#L28-L47`). A rule with an empty condition is skipped, and a condition that fails counts as false.

If rules exist and **none** matches, the Field Guide shows no options and a note: "No options for the current answers." (`#L44`; `src/formjs/fields/choice.ts#L37`). The original project showed **all** options in that case for radio and checklist (`src/formjs/utils/conditionalRules.js#L33-L106`), but none in its dropdown (`src/formjs/components/FormStaticSelectDropdown/FormStaticSelectDropdown.tsx#L148-L176`). The Field Guide uses one rule for all three (blueprint §9).

The lab shows the risk: a required radio with no options blocks the submit, and the user cannot fix it. Give every rule list a last rule that always matches:

```json
{ "condition": "=true", "visible_options": ["low", "normal", "high", "outage"] }
```

## Wrap or replace?

Wrap when the built-in's UI and value are right and you only change its inputs: the options, a label, a limit. Replace when the UI or the stored value must change; lesson 13 does that for date and time.

## What to remember

- A wrapper registers under the built-in's type, copies its `config`, and renders the built-in as a child with a changed `field`.
- Pass a memoized field: the built-in memoizes on it, and a new object each render reruns its effects.
- With rules and no match, the Field Guide shows no options; add a last `=true` rule as the default.

## Next

[13 · Replace a built-in type: date & time](/book/13-replace-a-built-in-type-date-and-time): when wrapping is not enough.
