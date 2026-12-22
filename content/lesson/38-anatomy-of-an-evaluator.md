---
id: lesson/38-anatomy-of-an-evaluator
title: "Anatomy of an evaluator"
kind: lesson
status: article-differs-source-wins
order: 38
part: 6
tracks: [evaluator]
minutes: 10
summary: "An evaluator reads one schema key on every field, evaluates it with one FEEL context, keeps a state per field and fires an event when a state changes; something else applies the state. Open one in the inspector: a rule that turns on, a rule that wins over the static switch, a rule inside a group and a broken rule."
keywords: [evaluator, anatomy, BooleanRuleEvaluator, RuleState, readStatic, readExpression, computeState, evaluateAll, states.changed, toBoolean, truthiness, expression wins over static, broken rule, allComponents, groups, setTimeout, _evaluating, inspector]
sources:
  - type: article
    ref: "A8 Five evaluators, one pattern"
    note: "source wins (blueprint §8): no DOM write for disabled; an uncancelled setTimeout, not a debounce; nine evaluators, not five"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L31-L51"
    note: "form.init + setTimeout(50), changed + setTimeout(10), the _evaluating flag"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L54-L68"
    note: "the walk only goes into groups"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L100-L140"
    note: "expression first, static second; fire disabled.states.changed when a state changed"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L231-L248"
    note: "truthiness: any non-empty string except \"false\" is true; isFieldDisabled"
  - type: source
    ref: "src/formjs/extention/FeelRuntimeEvaluator/RequiredEvaluator.js#L309-L322"
    note: "Required's truthiness ends in !!value"
  - type: source
    ref: "src/formjs/runtime/BooleanRuleEvaluator.ts#L27-L140 (Field Guide)"
    note: "RuleState, computeState, evaluateAll, the event"
  - type: source
    ref: "src/formjs/runtime/ruleEvaluators.ts#L20-L26 (Field Guide)"
    note: "DisabledEvaluator: two read methods"
  - type: source
    ref: "src/formjs/runtime/schema.ts#L11-L22 (Field Guide)"
    note: "allComponents walks every components list"
  - type: source
    ref: "src/formjs/feel/engine.ts#L50-L82 (Field Guide)"
    note: "evaluateFeel never throws; toBoolean"
  - type: source
    ref: "src/formjs/runtime/FormLogicsRuntime.ts#L36-L68 (Field Guide)"
    note: "the scheduler calls evaluateAll(context)"
  - type: source
    ref: "src/formjs/explain.ts#L63-L120 (Field Guide)"
    note: "how the inspector turns a RuleState into a row"
  - type: sample
    ref: "src/samples/lessons/38-evaluator-anatomy.form.json (Field Guide lesson sample)"
related: [article/08-five-evaluators-one-pattern, reference/evaluator-disabled, reference/evaluator-required, reference/evaluator-readonly, reference/feel-engine-and-fallbacks, reference/events, issue/rules-skip-nested-fields, lesson/39-one-pattern-nine-evaluators, lesson/40-fieldlock-form-static-and-rule-locks]
lab:
  type: inspector
  sample: 38-evaluator-anatomy
steps:
  - title: "Read one row"
    text: 'The table is the memory of three evaluators: Read-only, Disabled and Required. One row is one field and one property. *Site contact* has the rule `=visitors > 10`. With no visitors the result is `null`, so the rule is off.'
  - title: "Make the rule true"
    text: 'Type **12** in *Expected visitors*. The Required evaluator runs again, the result is `true`, and *Site contact* is required.'
    check: { kind: state, field: site_contact, property: required, equals: true }
  - title: "A rule wins over the switch"
    text: '*Security note* has the static Required switch on and the rule `=escort_needed`. Inside the evaluator the rule wins, so the note is optional. Tick *Visitors need an escort*: now it is required.'
    check: { kind: state, field: security_note, property: required, equals: true }
  - title: "A field inside a group"
    text: '*Gate pass number* is inside the group *Access* and has `disabledExpression: "=visitors >= 50"`. Type **60** in *Expected visitors*. The evaluator walks into the group, and the field is disabled.'
    check: { kind: state, field: gate_pass, property: disabled, equals: true }
  - title: "A broken rule is off"
    text: '*Parking spaces* has `readonlyExpression: "=visitors >"`, a syntax error. Its Result is "error" and the field stays editable: an evaluation error counts as off.'
---

# Anatomy of an evaluator

An **evaluator** is a small viewer service. It reads one schema key on every field, evaluates it with FEEL and remembers the answer per field. Form Logics has nine of them (lesson 39), and the six that answer yes or no are built the same way. This lesson opens one and names its parts.

## What you will do

- Read an evaluator's memory in the inspector: one row per field.
- Make a rule true and watch its state change.
- See a rule win over a static switch, a rule inside a group and a broken rule.

## Five parts

| Part | What it does | In the Field Guide |
|---|---|---|
| 1. Read the keys | the static flag and the FEEL key of one property, e.g. `disabled` and `disabledExpression` | `readStatic`, `readExpression` (`src/formjs/runtime/ruleEvaluators.ts#L20-L26`) |
| 2. Walk the schema | every component, also inside groups and dynamic lists | `allComponents` (`src/formjs/runtime/schema.ts#L11-L22`) |
| 3. Evaluate | the FEEL rule against one context, then one truthiness rule | `computeState` (`src/formjs/runtime/BooleanRuleEvaluator.ts#L81-L90`) |
| 4. Keep the states | a `Map` of states; fire `<property>.states.changed` only when one changed | `evaluateAll` (`#L92-L115`) |
| 5. Let others apply it | FieldLock locks and hides, Required writes the runtime schema, the host reads the rest | lessons 40, 41, 43 |

So a whole evaluator, once the shared base class exists, is two read methods:

```ts
export class DisabledEvaluator extends BooleanRuleEvaluator {
  readonly property = 'disabled';            // fires "disabled.states.changed"
  protected readStatic(c) { return c.disabled === true; }
  protected readExpression(c) { return expressionAt(c, 'disabledExpression'); }
}
```

And this is how one field's state is worked out (`BooleanRuleEvaluator.ts#L81-L90`, shortened):

```ts
if (!expression) return { ...base, value: staticValue };
const outcome = evaluateFeel(expression, context);   // never throws
return outcome.ok
  ? { ...base, result: outcome.value, value: toBoolean(outcome.value) }
  : { ...base, result: null, error: outcome.error, value: false };
```

## The row is the state

Each state keeps the static flag, the expression, the raw result, any error and the final `value` (`#L27-L42`). The inspector shows exactly these: **Static**, **Rule (fx)**, **Result** and **Effective** (`src/formjs/explain.ts#L63-L120`). For read-only and disabled, Effective also goes through FieldLock, which combines the state with the static flag and the form mode (lesson 40).

## Three rules inside every evaluator

- **An expression wins over the static flag.** With a rule, the static switch is ignored inside the evaluator. *Security note* shows it: Required is on, the rule says `false`, the note is optional. (For locks, FieldLock adds the static flag back. That is lesson 40.)
- **Only true is on.** `toBoolean` accepts `true`, the text `"true"` and non-zero numbers. `null`, `"yes"` and lists are off (`src/formjs/feel/engine.ts#L77-L82`). The source had a rule per evaluator: Disabled took any non-empty text except `"false"` as true (`src/formjs/extention/FeelRuntimeEvaluator/DisabledEvaluator.js#L231-L244`), and Required ended with `!!value`, so a list was true (`RequiredEvaluator.js#L309-L322`).
- **A broken rule is off.** `evaluateFeel` catches the error and the state is `false`, with the error kept for the inspector. The source returned `false` too, but only after it ran the text again as JavaScript (lesson 31).

## Who calls it

In the source, each evaluator wired itself: `form.init` plus `setTimeout(50)`, `changed` plus `setTimeout(10)`, and an `_evaluating` flag against re-entry (`DisabledEvaluator.js#L31-L51`). Article 8 calls this a debounce. It is a deferral: no timer is ever cancelled. Article 8 also says Disabled sets the `disabled` attribute on the DOM. It does not: it only keeps states and fires `disabled.states.changed` (`#L136-L140`).

The Field Guide evaluators do not listen to anything. One scheduler calls `evaluateAll(context)` on each of them after every change, in a fixed order, with one shared context (`src/formjs/runtime/FormLogicsRuntime.ts#L36-L68`). Lesson 45 explains that order and the loops it avoids.

One more difference: the source walked only into `group` components (`DisabledEvaluator.js#L54-L68`), so a rule on a field inside a dynamic list never ran ([rules that skip nested fields](/issues/rules-skip-nested-fields)). `allComponents` walks every `components` list.

## What to remember

- An evaluator reads two keys, walks the schema, evaluates with one context, keeps one state per field and fires an event when a state changed. It does not touch the DOM.
- Inside an evaluator the expression wins over the static flag, only `true` counts as on, and a broken rule is off.
- In the Field Guide a scheduler calls the evaluators; in the source each one ran on its own timer.

## Next

[39 · One pattern, nine evaluators](/book/39-one-pattern-nine-evaluators): all nine side by side, and the order they run in. On the "Build an evaluator" track, go on with [40 · FieldLock: form, static and rule locks](/book/40-fieldlock-form-static-and-rule-locks).
