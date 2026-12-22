---
id: lesson/26-feel-in-ten-minutes
title: "FEEL in ten minutes (feelin)"
kind: lesson
status: article-differs-source-wins
order: 26
part: 4
tracks: [feel]
minutes: 10
summary: "The small part of FEEL a form needs (comparisons, and/or/not, lists, if, paths) and the one rule that surprises everyone: unknown names and mixed types give null, not an error."
keywords: [FEEL, feelin, "@bpmn-io/feelin", expression, "=", null, unknown name, and, or, not, if then else, list contains, in, three-valued logic, FeelEngine, evaluateFeel, toBoolean]
sources:
  - type: article
    ref: "A3 FEEL at runtime"
    note: "source wins (blueprint §8): no base class; FeelEngine is a 53-line wrapper; unknown names are null, they do not throw; boolean rules re-ran null results as JavaScript"
  - type: source
    ref: "src/formjs/extention/FeelEngine.js#L1-L53"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L161-L196"
  - type: source
    ref: "src/formjs/feel/engine.ts#L36-L82 (Field Guide)"
    note: "the Field Guide's own engine: stripEquals, evaluateFeel, toBoolean"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L15"
    note: "Form.js imports its own engine, @bpmn-io/feelin"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L371-L386"
    note: "FeelExpressionLanguage.evaluate drops the leading = with expression.slice(1)"
  - type: upstream
    ref: "feelin 4.6.0 (field-guide/node_modules): every result in this lesson was run on it"
related: [article/03-feel-at-runtime, reference/feel-engine-and-fallbacks, reference/feel-context, reference/feel-examples, reference/feel-traps, lesson/27-building-the-context]
lab:
  type: feel
  expression: 'priority = "critical"'
  context: { priority: "critical", minutes_spent: 45 }
steps:
  - title: "Run the first rule"
    text: 'The playground holds `priority = "critical"` and a context where `priority` is `"critical"`. The result is `true`.'
  - title: "Change the context"
    text: 'In the context, set `priority` to `"low"`. The same rule now gives `false`.'
    check: { kind: feelResult, equals: false }
  - title: "Combine two tests"
    text: 'Type `priority = "low" and minutes_spent > 30`. Both parts are true, so the result is `true`.'
    check: { kind: feelExpression, includes: "minutes_spent > 30" }
  - title: "Return a value, not a yes/no"
    text: 'Type `if minutes_spent > 60 then "long" else "short"`. FEEL returns the text `"short"`.'
    check: { kind: feelResult, equals: "short" }
  - title: "Use a name that does not exist"
    text: 'Type `minutes > 30`. There is no `minutes` in the context. FEEL does not stop with an error: the name is `null`, and `null > 30` is `null`. The linter warns about the unknown name.'
    check: { kind: feelResult, equals: null }
  - title: "Guard against null"
    text: 'Type `minutes != null and minutes > 30`. The first part is `false`, and `false and null` is `false`, so you get a clean `false`.'
    check: { kind: feelExpression, includes: "minutes != null and minutes > 30" }
---

# FEEL in ten minutes (feelin)

FEEL is the expression language of DMN. Form.js uses it for conditions and computed values, and the Form Logics extension uses it for every rule. You only need a small part of it for forms. This lesson is that small part, plus one rule that surprises almost everyone: **a FEEL expression can answer `null`**.

## What you will do

- Run a few expressions in the playground against a small context.
- See what FEEL does with a name that does not exist.

## The shape of an expression

In a schema, a FEEL value is a string that starts with `=`:

```json
{ "key": "resolution", "requiredExpression": "=priority = \"critical\"" }
```

The first `=` only says "this is FEEL". The engine gets the text after it. Form.js cuts it off with `expression.slice(1)` (upstream `@bpmn-io/form-js-viewer@2.3.0 dist/index.es.js#L371-L386`), and the Field Guide removes exactly one `=` (`src/formjs/feel/engine.ts#L36-L39`). The second `=` in the example is the comparison. FEEL compares with **one** `=`, not `==`.

| You want | FEEL |
|---|---|
| equal, not equal | `status = "closed"`, `status != "closed"` |
| and, or | `priority = "high" or priority = "critical"` |
| not | `not(status = "closed")` (a function, with brackets) |
| one of a list | `priority in ["high", "critical"]` |
| a list has an item | `list contains(tags, "vpn")` |
| choose a value | `if minutes_spent > 60 then "long" else "short"` |
| text | `"Hi " + name`, `upper case(name)`, `string length(name)` |
| a value inside an object | `record.record_status` |

Text uses double quotes. Function names can contain spaces (`list contains`, `string length`, `date and time`). Remember this: it is the reason for the `not in` trap in lesson 29.

## null: the third answer

FEEL has three answers for a test: `true`, `false` and `null` ("I cannot tell"). All results below were run on feelin 4.6.0:

| Expression | Context | Result |
|---|---|---|
| `foo` | `{}` | `null` (unknown names are `null`, not an error) |
| `x = null` | `{}` | `true` |
| `x != "Yes"` | `{ x: null }` | `true` |
| `x > 1` | `{ x: null }` | `null` |
| `a = "5"` | `{ a: 5 }` | `null` (a number is never equal to a text) |
| `"Hi " + name` | `{ name: null }` | `null` |
| `a and b` | `{ a: true, b: null }` | `null` |
| `a and b` | `{ a: false, b: null }` | `false` |
| `a or b` | `{ a: true, b: null }` | `true` |

So a rule such as "required when …" can get `null`. What then?

- **The source** treated `null` as a failure. The boolean evaluators ran the same text again as JavaScript with `new Function` (`src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L161-L196`). Article 3 says `null` is a valid result and that unknown variables throw; the source shows neither is true.
- **The Field Guide** runs FEEL only. `evaluateFeel` never throws: an error comes back as an error, and `null` stays `null` (`src/formjs/feel/engine.ts#L50-L62`). A boolean rule then counts only `true`, `"true"` and non-zero numbers as on, so `null` means off (`src/formjs/feel/engine.ts#L77-L82`).

Write rules so that "not filled in yet" gives a clear `true` or `false`. The last lab step shows the usual guard: `x != null and …`.

## Two engines, one language

The extension calls the npm package **feelin**. The source wraps it in a 53-line file with two functions, `evaluate(type, expression, context)` and `parse(...)` (`src/formjs/extention/FeelEngine.js#L1-L53`). There is no shared base class, whatever article 3 says.

```js
import { evaluate } from 'feelin';

evaluate('priority = "critical"', { priority: 'critical' }); // true
evaluate('foo', {});                                        // null, not an error
```

Form.js does not use that package. It imports its own engine, **@bpmn-io/feelin** (upstream `dist/index.es.js#L15`). It is the same language, but not always the same result. Of the 82 test cases in `reference/feel-examples` and `reference/feel-traps`, 80 give the same answer on both; two date cases give `null` in Form.js 2.3.0 ([why](/issues/feel-dates-null-after-upgrade)). So a form with Form Logics runs two engines: Form.js runs its own keys, the extension runs its keys.

## What to remember

- In a schema, FEEL starts with `=`; inside it, compare with one `=` and quote text with double quotes.
- Unknown names and mixed types give `null`, not an error. Guard with `x != null and …`.
- The extension uses feelin, Form.js uses @bpmn-io/feelin; the Field Guide runs FEEL only and treats `null` as off.

## Next

[27 · Building the context](/book/27-building-the-context): where the names in an expression come from.
