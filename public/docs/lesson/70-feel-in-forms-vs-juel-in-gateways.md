---
id: lesson/70-feel-in-forms-vs-juel-in-gateways
title: "FEEL in forms vs JUEL in gateways"
kind: lesson
status: verified-against-source
order: 70
part: 10
minutes: 10
summary: "A form's rules are FEEL, run in the browser. A Camunda 7 engine writes gateway conditions in JUEL, ${...}, and runs them on the server; Camunda 8 uses FEEL there too. The same variable flows from one to the other, but the languages differ: = vs ==, and/or vs &&/||, double quotes only, no empty, and null that FEEL keeps and JUEL turns into false or an error."
keywords: [FEEL, JUEL, Java Unified Expression Language, gateway, condition expression, sequence flow, Camunda 7, Camunda 8, process engine, "==", "&&", "||", "not()", empty, null, unknown variable, Cannot resolve identifier, execution.getVariable, feelin, translation]
sources:
  - type: source
    ref: "src/formjs/index.ts#L146-L150"
    note: "the source talks to the engine's REST API (/task/{id}/attachment/create), the Camunda 7 interface"
  - type: source
    ref: "src/utils/formData.ts#L165-L254"
    note: "typed engine variables (String, Boolean, Integer, Double, Date, Json, Object): the Camunda 7 REST shape"
  - type: source
    ref: "src/formjs/feel/engine.ts#L50-L63 (Field Guide)"
    note: "the form's FEEL runs in the browser with feelin"
  - type: source
    ref: "src/feel/playground.ts#L150-L165 (Field Guide)"
    note: "the playground runs the expression and the linter"
  - type: upstream
    ref: "Camunda 7 docs: Expression Language (JUEL)"
    url: https://docs.camunda.org/manual/latest/user-guide/process-engine/expression-language/
    note: "conditions on sequence flows are ${...} expressions; names are resolved from the process variables"
  - type: upstream
    ref: "Camunda 8 docs: What is FEEL?"
    url: https://docs.camunda.io/docs/components/modeler/feel/what-is-feel/
    note: "Camunda 8 writes gateway conditions in FEEL, starting with ="
  - type: upstream
    ref: "feelin (the FEEL engine of the Field Guide), node_modules/feelin/dist/index.esm.js"
    note: "the FEEL results in this lesson (&& and single quotes fail to parse, == gives null, null comparisons give null) were run with it"
related: [lesson/26-feel-in-ten-minutes, lesson/28-types-numbers-ids-null-dates, lesson/65-forms-in-a-workflow-tasks-and-variables, reference/feel-traps, reference/feel-engine-and-fallbacks]
lab:
  type: feel
  expression: "amount > 1000 && priority == 'high'"
  context: { amount: 1500, priority: "high", approved: true, region: null }
steps:
  - title: "A gateway condition, pasted"
    text: 'The box holds the condition of a gateway, written for a Camunda 7 engine: `${amount > 1000 && priority == ''high''}` without the `${ }`. FEEL cannot parse it.'
  - title: "Write it in FEEL"
    text: 'Rewrite it as `amount > 1000 and priority = "high"`: `and` for `&&`, `=` for `==`, double quotes. The result is `true`.'
    check: { kind: feelResult, equals: true }
  - title: "The silent trap"
    text: 'Now change `=` back to `==`. No error, but the result is `null`: FEEL reads it as something else. In a form rule, `null` counts as false.'
    check: { kind: feelResult, equals: null }
  - title: "No empty in FEEL"
    text: 'JUEL has `${empty region}`. FEEL has no `empty`: write `region = null or region = ""`. The result is `true`.'
    check: { kind: feelExpression, includes: 'region = null or region = ""' }
  - title: "Not is a function"
    text: 'JUEL writes `${!approved}` or `${not approved}`. In FEEL, `not` is a function: type `not(approved)`. The result is `false`.'
    check: { kind: feelExpression, includes: "not(approved)" }
---

# FEEL in forms vs JUEL in gateways

The form decides what the user sees; the process decides what happens next. Both read the same variables, but they may not speak the same language. With a Camunda 7 engine, a gateway condition is JUEL. The source project talks to such an engine: its REST paths and its typed variables are the Camunda 7 ones (`src/formjs/index.ts#L146-L150`, `src/utils/formData.ts#L165-L254`). This lesson translates conditions from one language to the other and shows the traps in between.

## What you will do

- Translate a gateway condition from JUEL to FEEL.
- See an operator that FEEL accepts without an error and evaluates to `null`.
- Translate `empty` and `!`.

## Who runs what

| Where | Language | Runs in | Starts with |
|---|---|---|---|
| form rules (hide, fx properties, bindings) | FEEL | the browser, with feelin (`src/formjs/feel/engine.ts#L50-L63`) | `=` |
| gateway conditions, Camunda 7 | JUEL | the engine, on the server | `${` |
| gateway conditions, Camunda 8 | FEEL | the engine, on the server | `=` |

The variables are the bridge: the form submits `decision`, the task completes with it, the gateway reads it (lesson 65). A condition that is true in the form and false in the gateway is almost always a translation error.

## A translation table

| Meaning | JUEL | FEEL |
|---|---|---|
| equal, not equal | `==` or `eq`, `!=` or `ne` | `=`, `!=` |
| and, or | `&&` or `and`, `\|\|` or `or` | `and`, `or` |
| not | `!x` or `not x` | `not(x)` |
| text | `'high'` or `"high"` | `"high"` only |
| empty | `empty x` (null, `""` or an empty list) | `x = null or x = ""` (lists: `count(x) = 0`) |
| if / else | `a ? b : c` | `if a then b else c` |

In the lab, `&&` and single quotes are syntax errors. `==` is worse: feelin parses `priority == "high"` without an error and returns `null`. Use the playground's linter before you paste a rule into a form.

## Null and missing variables

The languages disagree most about values that are not there:

- **FEEL keeps null.** `region > 5` with `region` null is `null`, and so is `not(region > 5)`. A form rule treats anything that is not `true` as false. `region = null` is `true`.
- **JUEL turns null into false.** In the Unified Expression Language, a comparison with null is false, so `!(region > 5)` is **true**. The negation of the same condition gives opposite answers in the two languages.
- **A missing variable is not null in JUEL.** In FEEL a name that is not in the context is just `null`. A Camunda 7 engine resolves JUEL names from the process variables, and an unknown name is an error ("Cannot resolve identifier"), so completing the task fails and the task stays open. A field that was hidden, and therefore not submitted (lesson 65), may never create its variable. Give every variable a value before the gateway, or read it with `execution.getVariable('region')`, which returns null.

Types cross too: a number field submits a number, a radio a string, a checkbox a boolean. `approved` in the lab is a boolean, so FEEL needs no `= true`.

## What to remember

- Form rules are FEEL in the browser; Camunda 7 gateways are JUEL on the server; Camunda 8 gateways are FEEL on the server.
- Translate `==`, `&&`, `||`, `!`, single quotes and `empty`; `==` in FEEL fails silently with `null`.
- Null and missing variables behave differently: FEEL gives `null`, JUEL gives false, or an error for an unknown name.

## Next

[71 · Use it in your own project](/book/71-use-it-in-your-own-project): take a component or an evaluator out of the lab and into your app.
