---
id: issue/feel-context-types
title: "A FEEL rule returns null or false although the data looks right"
kind: issue
status: verified-against-source
order: 10
area: FEEL
symptom: "date and time(start) gives null, due < today() is false for every date, or code = \"00123\" gives null, although the form data looks right."
seen: "5 fix commits in one project over 10 months · each case re-run on feelin 4.6.0 and @bpmn-io/feelin 7.3.0"
summary: "FEEL compares values by type: text is not a date, a number never equals a text, and an unknown name is null rather than an error. Build one context that turns date fields into FEEL temporals and keeps ids as text, and treat a null result as an answer, not as a failure."
keywords: [FEEL, feelin, null, false, "date and time", "today()", "now()", temporal, Luxon, string, number, "00123", leading zeros, type coercion, context, unknown variable, NO_VARIABLE_FOUND, JavaScript fallback, new Function, space instead of T]
sources:
  - type: history
    ref: "Project history: 5 fix commits, 2025-10 to 2026-08"
    note: "a wrong engine import made every rule fall back to JavaScript; date fields held text with a space instead of T; now() gave a JS Date; a FEEL null was treated as failure; FEEL dates were written back into text fields; finally one shared, injected context provider for all rules"
  - type: upstream
    ref: "feelin@4.6.0 and @bpmn-io/feelin@7.3.0 evaluate(), run for this page: date and time(\"2026-01-01 10:00:00\") → null; \"2026-01-01\" > today() → false; 123 = \"00123\" → null; missing > 5 → null (@bpmn-io/feelin also returns warnings, INVALID_ARGUMENTS for the first and NO_VARIABLE_FOUND for the last; feelin 4.6.0 returns the bare value, with no warnings)"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L1011-L1021 (buildExpressionContext: form-js gives FEEL the form data as it is)"
  - type: source
    ref: "src/formjs/feel/context.ts#L40-L61 (coerceFormValue) (Field Guide)"
  - type: source
    ref: "src/formjs/feel/engine.ts#L46-L62 (evaluateFeel: FEEL only, null stays null) (Field Guide)"
related: [reference/feel-context, reference/feel-traps, reference/feel-engine-and-fallbacks, lesson/27-building-the-context, lesson/28-types-numbers-ids-null-dates, article/04-feel-context-type-coercion]
---

# A FEEL rule returns null or false although the data looks right

## What you see

- `=date and time(start) > now()` is `null` for a field that clearly holds `2026-01-01 10:00:00`.
- `=due < today()` is `false` for every date you try.
- `=code = "00123"` is `null`, though the field shows `00123`.
- `=if approved then amount else null` "fails", and some fallback code runs instead.

## Why it happens

FEEL has types, and it compares only values of the same type. These results come from both feelin builds installed here (feelin 4.6.0, and @bpmn-io/feelin 7.3.0, which form-js 2.3.0 uses); the values agree:

| Expression | Context | Result |
|---|---|---|
| `date and time(a)` | `a: "2026-01-01 10:00:00"` | `null`: the parser needs `T`; @bpmn-io/feelin 7 adds an `INVALID_ARGUMENTS` warning |
| `a > today()` | `a: "2026-01-01"` | `false`: text is not a date |
| `code = "00123"` | `code: 123` | `null`: number versus text |
| `missing > 5` | `{}` | `null`; @bpmn-io/feelin adds a `NO_VARIABLE_FOUND` warning |

The two builds differ in one way: `evaluate` from feelin 4.6.0 returns the value itself, and `evaluate` from @bpmn-io/feelin returns `{ value, warnings }`. Version 6.1.1, which form-js 1.21.2 uses, gives the same values, but no warning for the text with a space.

form-js passes the form data to FEEL as it is, so a date field is text. Code that "helps" by turning every number-like text into a number breaks ids with leading zeros.

In one production project, five fixes over ten months came from this. The engine import was wrong, so every rule silently ran as JavaScript. Date fields held a space instead of `T`. `now()` returned a JavaScript `Date`. A FEEL `null` counted as failure, which started a JavaScript fallback. FEEL dates were written back into text fields. Each rule also built its own context, until one shared provider was injected into all of them.

## The fix

Use one context builder for every rule, and one evaluate function that keeps `null`:

```js
import { evaluate } from 'feelin';   // 4.x returns the value; @bpmn-io/feelin returns { value, warnings }

function toFeel(value, field) {
  if (value == null) return null;
  if (field?.type === 'datetime' && typeof value === 'string') {
    const text = value.replace(' ', 'T');
    const call = field.subtype === 'date' ? 'date(v)' : field.subtype === 'time' ? 'time(v)' : 'date and time(v)';
    return evaluate(call, { v: text });                                 // a FEEL temporal
  }
  if (field?.type === 'number' && typeof value === 'string' && value.trim() !== '') return Number(value);
  return value;                                                         // ids stay text
}

function run(expression, context) {
  try { return { ok: true, value: evaluate(expression.replace(/^=/, ''), context) }; } // null is an answer
  catch (error) { return { ok: false, error }; }                       // only a throw is a failure
}
```

When you write a FEEL date back into a date field, turn it into the text format the field stores. No JavaScript fallback: it runs schema text as code and hides FEEL mistakes.

## How to check

Evaluate `=due < today()` with yesterday's date: `true`. With `code: "00123"` in the data, `=code = "00123"` is `true`.

## In this site

`coerceFormValue` in `src/formjs/feel/context.ts` makes date fields temporals and only number fields numbers. Try the cases above in the [FEEL playground](/feel), and read [Types: numbers, IDs, null, dates](/book/28-types-numbers-ids-null-dates).
