---
id: lesson/31-feel-only-the-javascript-fallback-story
title: "FEEL only: the JavaScript fallback story"
kind: lesson
status: article-differs-source-wins
order: 31
part: 4
tracks: [feel]
minutes: 12
summary: "The source tried FEEL first and, when FEEL threw or returned null, ran the same text again as JavaScript. JavaScript rules seemed to work, FEEL rules that returned null changed meaning, and schema text ran as page code. The Field Guide runs FEEL only. Learn to read the result of a JavaScript habit in FEEL, and to port it."
keywords: [FEEL only, JavaScript fallback, new Function, eval, FeelEngine, feelin, null, SyntaxError, "==", "===", "!==", "&&", assignment, truthiness, _interpretAsBoolean, IIFE, Binding, CSP, unsafe-eval, port to FEEL, duration]
sources:
  - type: article
    ref: "A3 FEEL at runtime"
    note: "source wins (blueprint §8): the boolean rules re-ran a FEEL null or error as JavaScript; Binding and Latest Binding fell back on an error; there is no shared base class"
  - type: source
    ref: "src/formjs/extention/FeelEngine.js#L1-L53"
    note: "a thin wrapper over feelin's evaluate and parse"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L174-L191"
    note: "FEEL first; a null, undefined or thrown result goes to JavaScript"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L205-L229"
    note: "new Function(...keys, 'use strict'; return (expression)), errors give false"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L231-L244"
    note: "any non-empty text other than \"false\" counts as true"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/ReadonlyEvaluator.js#L95-L134"
    note: "the same fallback; only the text \"true\" counts as true"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L539-L569"
    note: "text that starts like a JavaScript function skips FEEL; a FEEL null is kept"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/BindingEvaluator.js#L607-L634"
    note: "the Binding fallback: new Function with one const per context key"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/LatestBindingEvaluator.js#L251-L280"
    note: "falls back when FEEL throws or returns undefined"
  - type: test
    ref: "src/formjs/extention/BindingEvaluator.date.test.ts#L44-L93"
    note: "the source's test of a JavaScript IIFE that computes a duration"
  - type: source
    ref: "src/formjs/feel/engine.ts#L1-L11 (Field Guide)"
    note: "FEEL only: an error is reported as an error and null stays null"
  - type: source
    ref: "src/formjs/feel/engine.ts#L46-L62 (Field Guide)"
    note: "evaluateFeel never throws and never runs JavaScript"
  - type: source
    ref: "src/formjs/feel/engine.ts#L69-L82 (Field Guide)"
    note: "one truthiness rule for every boolean rule"
  - type: source
    ref: "src/formjs/runtime/BooleanRuleEvaluator.ts#L81-L90 (Field Guide)"
    note: "a rule with an error is off"
  - type: source
    ref: "src/formjs/runtime/bindingEvaluators.ts#L48-L50 (Field Guide)"
    note: "Binding: a JavaScript-looking text is now a FEEL error"
  - type: source
    ref: "src/formjs/runtime/bindingEvaluators.ts#L78-L86 (Field Guide)"
    note: "a failed evaluation writes nothing"
  - type: upstream
    ref: "@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L262-L276"
    note: "Form.js itself is FEEL only: an error fires `error` and gives null"
  - type: upstream
    ref: "feelin 4.6.0 (field-guide/node_modules): every result in this lesson was run on it"
    note: "`a == b` and `a === b` give null; `a !== b` gives true; `&&`, `||`, `!x` and `? :` throw"
  - type: decision
    ref: "Field Guide blueprint §3 (FEEL only) and §10 (behaviour we change on purpose)"
related: [article/03-feel-at-runtime, reference/feel-engine-and-fallbacks, reference/feel-traps, reference/feel-context, reference/evaluator-binding, reference/evaluator-disabled, lesson/26-feel-in-ten-minutes, lesson/28-types-numbers-ids-null-dates, lesson/29-real-conditions-from-real-forms, lesson/36-binding-computed-values]
lab:
  type: feel
  expression: 'status == "closed" && priority == "high"'
  context: { status: "closed", priority: "high", minutes_spent: 45, started_at: "2026-01-05T10:00", ended_at: "2026-01-05T12:30" }
steps:
  - title: "JavaScript in a FEEL box"
    text: 'The box holds a rule written in JavaScript. FEEL cannot read `&&`, so the result is an error. The source caught that error and ran the same text as JavaScript, where it is `true`. Here a rule with an error is off.'
  - title: "Swap && for and"
    text: 'Type `status == "closed" and priority == "high"`. No error now, but the result is `null`: FEEL reads `==` as `=` followed by the test `= "closed"`, and a text never equals a test. The trap list under the box warns about it.'
    check: { kind: feelResult, equals: null }
  - title: "Write it in FEEL"
    text: 'Type `status = "closed" and priority = "high"`. The result is `true`.'
    check: { kind: feelResult, equals: true }
  - title: "A null the source sent to JavaScript"
    text: 'Type `minutes_spent = "45"`. A number never equals a text, so the result is `null`. Set **Used as** to Disabled: null counts as false. In the source this null went to JavaScript, where `=` is an assignment.'
    check: { kind: feelResult, equals: null }
  - title: "The JavaScript habit that is always true"
    text: 'Type `status !== "closed"`. Status *is* closed, yet the result is `true`: FEEL reads `!=` and then the test `= "closed"`. Write `status != "closed"` in FEEL.'
    check: { kind: feelResult, equals: true }
  - title: "Port a JavaScript Binding"
    text: 'The source let a Binding hold a JavaScript function that computed a duration. In FEEL: `floor((date and time(ended_at) - date and time(started_at)) / duration("PT1M"))`. The result is `150` minutes.'
    check: { kind: feelResult, equals: 150 }
---

# FEEL only: the JavaScript fallback story

Article 3 says that a FEEL `null` is a valid answer and that nothing is handed to JavaScript. The source did something else: when FEEL failed, it ran the rule again as JavaScript. This lesson tells that story, shows what it hid, and what changes when the Field Guide runs FEEL only.

## What you will do

- Run JavaScript habits through FEEL and read the result: an error, `null`, or a wrong `true`.
- See which of them the source quietly "fixed" with JavaScript, and which it broke.
- Port a JavaScript Binding to FEEL.

## FEEL first, then JavaScript

`FeelEngine.js` is a thin wrapper over feelin (`src/formjs/extention/FeelEngine.js#L1-L53`). Each evaluator called it itself, and most of them kept a second path. Disabled, shortened (`src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L174-L191`, `#L205-L229`):

```js
const result = feelEngine.evaluate('expression', expression, context);
if (result !== null && result !== undefined) return result;
// FEEL threw, or gave null: run the same text as JavaScript
const fn = new Function(...Object.keys(context), `'use strict'; return (${expression});`);
return fn(...Object.values(context));
```

The six boolean rules (Disabled, Read only, Required, Hide, Persistent, Show latest value) fell back on an error **and** on a `null`. Binding kept a FEEL `null` and fell back only on an error, or skipped FEEL when the text started like a JavaScript function (`BindingEvaluator.js#L539-L569`). Latest Binding fell back on an error or `undefined` (`LatestBindingEvaluator.js#L251-L280`). The full list of sites is in the reference on the engine and its fallbacks.

## Why it seemed to work

A rule in pure JavaScript (`&&`, `===`, an arrow function) makes FEEL throw. The source then ran it as JavaScript, and it gave the expected answer. So authors could write JavaScript in a FEEL box and never notice. The source even has a test for a Binding that computes a duration with a JavaScript function (`src/formjs/extention/BindingEvaluator.date.test.ts#L44-L93`).

## Where it went wrong

The fallback also ran on a `null`, and a `null` is often the right FEEL answer: "I cannot compare these". Run as JavaScript, the same text meant something else:

| FEEL text | What JavaScript did with it | Result in the source |
|---|---|---|
| `a = "x" and b = "y"` | `and` is a syntax error | off (`false`) |
| `minutes_spent = "45"` (FEEL: `null`) | `=` is an **assignment**; it returns `"45"` | Disabled: on, whenever the field had a value |
| the same rule as Read only | returns `"45"` | off: Read only accepted only the text `"true"` |

Disabled read any non-empty text except `"false"` as true (`DisabledEvaluator.js#L231-L244`); Read only read only `"true"` (`ReadonlyEvaluator.js#L127-L134`). One rule, two meanings. And every fallback ran schema text as page code with `new Function`. A schema from someone else could run any script, and a page with a strict Content-Security-Policy cannot allow it.

## FEEL only

The Field Guide removes every fallback (`src/formjs/feel/engine.ts#L1-L11`):

- `evaluateFeel()` never throws and never runs JavaScript. It returns `{ ok: true, value }` or `{ ok: false, error }` (`#L46-L62`).
- A boolean rule with an error is **off** (`src/formjs/runtime/BooleanRuleEvaluator.ts#L86-L89`). A Binding with an error **writes nothing** (`src/formjs/runtime/bindingEvaluators.ts#L82-L83`); text that looks like a JavaScript function is just a FEEL error now (`#L48-L50`).
- `null` stays `null`, and one truthiness rule decides for every rule: `true`, the text `"true"` and non-zero numbers are on (`engine.ts#L69-L82`).

Form.js does the same for its own expressions: an error fires `error` and gives `null` (upstream `@bpmn-io/form-js-viewer@1.21.2 dist/index.es.js#L262-L276`).

## JavaScript habits in FEEL

With the fallback gone, a JavaScript habit shows what FEEL really does with it. Some throw, which is the easy case: the playground shows an error. The dangerous ones parse:

| JavaScript | FEEL result | Write instead |
|---|---|---|
| `a && b`, `a \|\| b`, `!a`, `a ? b : c` | error | `a and b`, `a or b`, `not(a)`, `if a then b else c` |
| `a == "x"`, `a === "x"` | `null`, no error | `a = "x"` |
| `a !== "x"` | `true`, for every `a` | `a != "x"` |
| `a.length`, `a.includes("x")` | `null` | `string length(a)`, `contains(a, "x")` |

FEEL does not reject `==` or `!==`: they parse, as a comparison with a unary test on its right. The Field Guide's trap linter now warns on `==`, `===` and `!==` (`js-equality`, in `src/formjs/tools.ts`), and so does the FEEL lab; still, search old schemas for them. Checked with feelin 4.6.0.

## Port a JavaScript Binding

A Binding that computed a duration in JavaScript becomes one FEEL expression. Subtracting two date-times gives a duration; dividing by one minute gives a number:

```feel
floor((date and time(ended_at) - date and time(started_at)) / duration("PT1M"))
```

Lesson 36 shows how a Binding writes such a value into a field.

## What to remember

- The source re-ran a failing or `null` FEEL rule as JavaScript: JavaScript rules seemed fine, FEEL rules could change meaning, and schema text ran as page code.
- The Field Guide is FEEL only: an error is off (Binding writes nothing), `null` stays `null`, one truthiness rule.
- `==` and `===` give `null` and `!==` gives `true` in FEEL, without an error. Write `=` and `!=`.

## Next

[32 · The fx toggle: static or expression](/book/32-fx-toggle-static-or-expression): the switch in the Properties Panel that turns a static flag into a FEEL rule.
