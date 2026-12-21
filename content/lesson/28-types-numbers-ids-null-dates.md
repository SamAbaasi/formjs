---
id: lesson/28-types-numbers-ids-null-dates
title: "Types: numbers, IDs, null, dates"
kind: lesson
status: article-differs-source-wins
order: 28
part: 4
tracks: [feel]
minutes: 12
summary: "FEEL compares by type, and a number never equals a text. The source turned every number-like string into a number, so \"00123\" became 123; the Field Guide keeps IDs as text, keeps \"\" apart from null, and gives date fields real FEEL date-times."
keywords: [type coercion, coerceFormValue, legacyCoerce, "00123", "007", leading zeros, identifier, empty string, "null", date, time, date and time, datetime, temporal, utc_normalized, toBoolean]
sources:
  - type: article
    ref: "A4 FEEL context & coercion"
    note: "source wins (blueprint §8): only number-like strings were converted, in every field; \"true\"/\"false\" and empty strings were not converted; dates became feelin temporals, not JavaScript Date objects"
  - type: article
    ref: "A17 Replacing the datetime field"
    note: "matches the source: the custom picker stored YYYY-MM-DD HH:mm:ss; the context turns the space into T"
  - type: source
    ref: "src/formjs/extention/FeelContextProvider.js#L20-L62"
  - type: source
    ref: "src/formjs/feel/context.ts#L40-L73 (Field Guide)"
    note: "coerceFormValue (only number fields give numbers) and legacyCoerce (the source rule, kept for this lesson)"
  - type: test
    ref: "tests/unit/feelContext.test.ts#L92-L106 (Field Guide)"
  - type: source
    ref: "src/formjs/feel/temporal.ts#L20-L77 (Field Guide)"
  - type: source
    ref: "src/formjs/feel/engine.ts#L24-L31 (Field Guide)"
    note: "date and time() also accepts a value that is already a date-time"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L1438-L1446"
    note: "how Form.js writes a time: HH:mm, plus Z or an offset"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L1520-L1532"
    note: "how Form.js writes a date-time: YYYY-MM-DDTHH:mm plus the time part"
  - type: upstream
    ref: "feelin 4.6.0 (field-guide/node_modules): every result in this lesson was run on it"
  - type: decision
    ref: "Field Guide blueprint §5 (Flow C) and §10 (FEEL context: keep ids as text)"
related: [article/04-feel-context-type-coercion, article/17-replacing-datetime, reference/feel-context, reference/feel-traps, reference/validation, lesson/27-building-the-context, lesson/29-real-conditions-from-real-forms]
lab:
  type: feel
  expression: 'customer_ref = "00123"'
  context: { customer_ref: "00123", note: "", resolved_at: "2026-01-05T18:00Z", incident_started_at: "2026-01-05T09:30Z" }
steps:
  - title: "Compare an ID as text"
    text: 'The rule compares `customer_ref` with the text `"00123"`. The context holds the same text, so the result is `true`.'
  - title: "Do what the old context did"
    text: 'Click **edit as JSON** and change `customer_ref` to the number `123` (no quotes). This is what the source context did with `"00123"`. A number is never equal to a text, so the result is `null`.'
    check: { kind: feelResult, equals: null }
  - title: "Empty text is not null"
    text: 'Type `note = null`. In the context `note` is `""`, an empty text. The result is `false`.'
    check: { kind: feelResult, equals: false }
  - title: "Write a test for both"
    text: 'Type `note = null or note = ""`. Now an empty text and a missing value both give `true`.'
    check: { kind: feelExpression, includes: 'note = ""' }
  - title: "Compare two moments"
    text: 'Type `date and time(resolved_at) > date and time(incident_started_at)`. Both are Form.js date-time texts. The result is `true`.'
    check: { kind: feelExpression, includes: "date and time(resolved_at)" }
  - title: "See date() drop the time"
    text: 'Type `date(resolved_at) > date(incident_started_at)`. `date()` keeps only the day. Both are on 5 January, so the result is `false`, although the record was resolved later that day.'
    check: { kind: feelResult, equals: false }
---

# Types: numbers, IDs, null, dates

FEEL compares by type. `5 = "5"` is not `true` and not `false`: it is `null`. So the type each value has when it reaches the context decides whether a rule works. This lesson looks at the four types that cause trouble in forms.

## What you will do

- See an ID lose its leading zeros, and why that breaks a rule.
- Tell an empty text from `null`.
- Compare two date-times, and see `date()` drop the time.

## Numbers and IDs

Form.js stores a `number` field as a number and every text field as text. The question is what the context does with text that *looks* like a number.

**The source** turned every number-like string into a number, in every field (`src/formjs/extention/FeelContextProvider.js#L47-L62`):

```js
if (typeof value === 'string') {
  const numericValue = Number(value);
  return !Number.isNaN(numericValue) && value !== '' ? numericValue : value;
}
```

So a customer reference `"00123"` in a text field became `123`. The rule `customer_ref = "00123"` then compared a number with a text and got `null`, so it was off. The leading zeros are gone for good: `string(customer_ref)` gives `"123"`. `" "` (one space) became `0`, `"+100"` became `100`.

Article 4 says number strings *must* become numbers and that `"true"`/`"false"` become booleans. The source did the first (in all fields) and not the second.

**The Field Guide** changes the rule: only `number` fields give numbers; IDs, codes and phone numbers stay text (`src/formjs/feel/context.ts#L40-L61`). The old rule is kept as `legacyCoerce` for this lesson (`#L63-L73`), and a unit test pins both (`tests/unit/feelContext.test.ts#L92-L106`).

| Field and stored value | Source context | Field Guide context |
|---|---|---|
| `number`, `45` | `45` | `45` |
| `textfield`, `"00123"` | `123` | `"00123"` |
| `textfield`, `" "` | `0` | `" "` |
| `textfield`, `"true"` | `"true"` | `"true"` |

Form.js itself never converts, so with the source the extension's rules and Form.js could read the same value as two different types.

## Empty text and null

A field nobody touched is missing, which FEEL reads as `null`. A text field the user typed in and cleared can hold `""`. These are different values: `note = null` is `false` for `""`. Neither the source nor the Field Guide turns `""` into `null` (article 4 says it would).

- To mean "empty", test both: `note = null or note = ""`.
- `!=` against `null` is `true`: `x != "Yes"` is `true` when `x` is `null`. That is why hide rules are often written "hide when not Yes".
- In a boolean rule the Field Guide counts only `true`, `"true"` and non-zero numbers as on; `null` is off (`src/formjs/feel/engine.ts#L77-L82`).

## Dates

Form.js stores dates as text: `"2026-01-05"` for a date, `"09:30"` for a time, `"2026-01-05T09:30"` for a date-time, plus `Z` or an offset when the field asks for one (upstream `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L1438-L1446`, `#L1520-L1532`).

In the Form Logics context, date, time and date-time fields become **FEEL date and time values** (source `src/formjs/extention/FeelContextProvider.js#L20-L45`; Field Guide `src/formjs/feel/temporal.ts#L20-L51`). Then:

- `resolved_at > incident_started_at` compares two moments, not two texts;
- `resolved_at - incident_started_at` is a duration;
- a custom picker that stored `"2026-01-05 18:00:00"` (article 17) still works: the space is replaced by `T` first.

One catch: in plain FEEL, `date and time(x)` returns `null` when `x` is already a date-time. With the source context, `date and time(resolved_at)` therefore gave `null`, and rules built on it silently failed. The Field Guide's `date and time()` accepts both a text and a date-time (`src/formjs/feel/engine.ts#L24-L31`), so one rule works in Standard and in Extended mode.

`date(x)` keeps only the day. Use it to compare days, never moments (lesson 29). When Binding writes a date back into a field, it uses the Form.js format again (`src/formjs/feel/temporal.ts#L54-L77`).

## What to remember

- A number never equals a text in FEEL; the answer is `null`. Keep IDs as text and compare them as text.
- `""` is not `null`; test both when you mean "empty".
- Date fields reach Form Logics rules as FEEL date-times; `date and time(x)` works on both forms here, `date(x)` drops the time.

## Next

[29 · Real conditions from real forms](/book/29-real-conditions-from-real-forms): the patterns and traps found in production forms.
