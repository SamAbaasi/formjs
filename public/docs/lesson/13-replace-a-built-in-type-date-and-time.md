---
id: lesson/13-replace-a-built-in-type-date-and-time
title: "Replace a built-in type: date & time"
kind: lesson
status: article-differs-source-wins
order: 13
part: 2
tracks: [component]
minutes: 12
summary: "To replace a built-in, register your own component under the same type, datetime, with a config that spreads the built-in one. The replacement stores YYYY-MM-DD, HH:mm:ss and YYYY-MM-DD HH:mm:ss and reads the built-in's values; the built-in cannot read a date-time with a space, so the format change is one way. Required is read from validate.required, the key the panel writes."
keywords: [replace, override, datetime, subtype, date, time, stored format, YYYY-MM-DD, HH:mm:ss, YYYY-MM-DD HH:mm:ss, sanitizeValue, sanitizeDateTimePickerValue, Datetime.config, validate.required, field.required, native input, rsuite, compare lab]
sources:
  - type: article
    ref: "A17 Replacing a built-in field type (DateTime)"
    note: "source wins (blueprint §8): a replacement needs a config (form-js throws without one); form-js 1.21.2 has one datetime type with a subtype, no date or time types; the component read field.required, which the panel never writes"
  - type: source
    ref: "src/formjs/fields/datetime.ts#L1-L84 (Field Guide)"
    note: "the replacement: stored formats, toStored / toInput, validate.required, config spread from Datetime.config"
  - type: source
    ref: "src/formjs/fields/index.ts#L25-L66 (Field Guide)"
    note: "datetime registered under the built-in name, in the viewer and the editor"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L3099-L3120"
    note: "Datetime.config: type datetime, name 'Date time', emptyValue null, sanitizeValue, create with subtype date"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L1503-L1510"
    note: "isDateTimeInputInformationSufficient: a date-time must have a T"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L1564-L1577"
    note: "sanitizeDateTimePickerValue: a value it cannot read becomes null"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L1520-L1532"
    note: "serializeDateTime: the built-in writes YYYY-MM-DDTHH:mm"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L8692-L8697"
    note: "FieldFactory: a component without config throws 'has no config'"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L427-L431"
    note: "DATETIME_SUBTYPES: date, time, datetime"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L6533-L6538"
    note: "the built-in types: one datetime, no date or time type"
  - type: source
    ref: "src/formjs/fieldTypes/DateTime/render/DateTimeFieldRenderer.js#L176-L209"
    note: "the source's renderer: label star from validate.required; a config that replaces the built-in one (no emptyValue, no sanitizeValue)"
  - type: source
    ref: "src/formjs/fieldTypes/DateTime/render/index.js#L6"
    note: "the source registers datetime only"
  - type: source
    ref: "src/formjs/components/DateTime/DateTime.tsx#L28-L118"
    note: "the source's picker: field.required; strict HH:mm:ss / YYYY-MM-DD / YYYY-MM-DD HH:mm:ss checks; the stored formats"
  - type: sample
    ref: "src/samples/lessons/13-replace-datetime.form.json (Field Guide lesson sample)"
related: [article/17-replacing-datetime, reference/components, reference/feel-context, lesson/10-values-onchange-and-value-shape, lesson/12-wrap-dont-replace-extend-a-built-in, lesson/28-types-numbers-ids-null-dates]
lab:
  type: compare
  sample: 13-replace-datetime
  select: visit_at
steps:
  - title: "Built-in values, two pickers"
    text: 'Standard uses the built-in date and time field; Extended uses the replacement, on the same data. *Shift starts* was saved by the built-in as `"07:45"`. The replacement reads it and shows 07:45:00.'
  - title: "Set Visit at on Extended"
    text: 'On the **Extended** side, set *Visit at* to 15 March 2026, 10:00. It stores `"2026-03-15 10:00:00"`.'
    check: { kind: data, field: visit_at, equals: "2026-03-15 10:00:00" }
  - title: "Standard cannot read it"
    text: 'Look at **Standard**: *Visit at* stays empty. Click **Submit Standard** and **Submit Extended**: Standard sends `"visit_at": null`.'
  - title: "Required still works"
    text: 'On the **Extended** side, clear *Visit day*, then click **Submit Extended**. Form.js reports it: the field has `validate.required`.'
    check: { kind: submitErrors, includes: visit_day }
---

# Replace a built-in type: date & time

Lesson 12 wrapped a built-in and kept its UI. Sometimes the UI or the stored value itself must change. Then you **replace** the type: your own component, registered under the built-in's name. This lesson does it for `datetime` and shows what a format change costs.

## What you will do

- Store a date and time with the replacement.
- See that the built-in cannot read it back.
- Check that `required` still comes from the panel's key.

## Same type, own component

The Field Guide registers its own `DateTimeField` under the type `datetime`, in the viewer and in the editor (`src/formjs/fields/index.ts#L25-L66`). The last registration wins, so every `datetime` in every schema now uses it. The config starts from the built-in one (`src/formjs/fields/datetime.ts#L75-L84`):

```js
import { Datetime } from '@bpmn-io/form-js-viewer';

DateTimeField.config = {
  ...Datetime.config,          // type, keyed, group, emptyValue, create (subtype "date")
  name: 'Date & time',         // the Palette reads name first
  label: 'Date & time',
  sanitizeValue: ({ value, formField }) => toStored(kindOf(formField), toInput(kindOf(formField), value))
};
```

Spreading `Datetime.config` (upstream `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L3099-L3120`) keeps everything you do not change. The built-in panel entries (subtype, labels, "Disallow past dates") keep working too, because the schema keys stay the same. The original project wrote a new config instead, without `emptyValue` and without `sanitizeValue` (`src/formjs/fieldTypes/DateTime/render/DateTimeFieldRenderer.js#L192-L209`), so empty fields started as `undefined` and imported values were not cleaned.

## The stored formats

| `subtype` | Built-in writes | Replacement stores |
|---|---|---|
| `date` | `"2026-03-15"` | `"2026-03-15"` |
| `time` | `"10:00"` | `"10:00:00"` |
| `datetime` | `"2026-03-15T10:00"` | `"2026-03-15 10:00:00"` (a space) |

The replacement's formats are the original project's (`src/formjs/components/DateTime/DateTime.tsx#L80-L118`). The built-in writes a `T` and no seconds (`serializeDateTime`, `#L1520-L1532`).

The replacement **reads both**. `toInput` accepts its own strings and the built-in's, and `sanitizeValue` rewrites a built-in value into the stored format when a form is imported (`src/formjs/fields/datetime.ts#L26-L49`). That is how *Shift starts* shows `07:45:00`. The original picker accepted only its own exact formats (`DateTime.tsx#L30-L53`), so values saved by the built-in field showed as invalid.

## The change is one way

The built-in cannot read the replacement's date-time. Its `sanitizeValue` needs a `T` and returns `null` otherwise (`#L1503-L1510`, `#L1564-L1577`). In the lab, Standard imports `"2026-03-15 10:00:00"` and turns it into `null`.

In a real system this means: once forms save with the replacement, do not load that data with the built-in again (an older client, a second app, a rollback). It drops the value, and if it then saves, the value is gone. Pick the stored format once, before data exists. FEEL reads all these strings as dates and times in the Field Guide (lesson 28).

## Required comes from `validate.required`

The Properties Panel's **Required** writes `validate.required`, and form-js validates that key whatever renderer draws the field. The replacement reads the same key for the star and the input's `required` attribute (`src/formjs/fields/datetime.ts#L56`). The original picker read `field.required` (`DateTime.tsx#L28`), a key the panel never writes, so its required style never showed; only its label read `validate.required` (`DateTimeFieldRenderer.js#L176-L186`).

## What article 17 gets wrong

- "You don't need a config static property on your replacement renderer." You do: form-js throws `form field of type <datetime> has no config` without one (upstream `#L8692-L8697`), and the importer and the Palette read it. The original project's renderer has one.
- It registers `datetime`, `date` and `time`. form-js 1.21.2 has one type, `datetime`, with a `subtype` (`#L427-L431`, `#L6533-L6538`); the original project registers `datetime` only (`src/formjs/fieldTypes/DateTime/render/index.js#L6`).
- Its component reads `field.required`; the panel writes `validate.required`.

## What to remember

- Replace a type by registering your component under the same type name, with `...Builtin.config` plus your changes.
- A new stored format must read the old one; the old type will not read the new one, so the switch is one way.
- Read the keys the panel writes: `validate.required`, `subtype`, the label keys.

## Next

You finished the "Build a component" track. The original picker was a React component inside a Preact field; lesson 14 (optional, planned) will cover that. Until then, read [article 9, React inside Preact](/docs/article/09-react-inside-preact).
